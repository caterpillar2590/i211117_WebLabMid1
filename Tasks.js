const express  = require('express');
const mongoose = require('mongoose');
const router   = express.Router();
const Task      = require('../models/Task');
const Volunteer = require('../models/Volunteer');

// ─────────────────────────────────────────
// Helper: standard error sender
// ─────────────────────────────────────────
function sendError(res, status, message, details = null) {
  const body = { success: false, message };
  if (details) body.details = details;
  return res.status(status).json(body);
}

// ─────────────────────────────────────────
// GET /api/tasks
// Returns all tasks, optionally filtered by priority or status.
// Query params: ?priority=critical  ?status=pending  ?search=text
// ─────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const filter = {};

    if (req.query.priority) filter.priority = req.query.priority;
    if (req.query.status)   filter.status   = req.query.status;
    if (req.query.search) {
      filter.title = { $regex: req.query.search, $options: 'i' };
    }

    const tasks = await Task.find(filter)
      .populate('assignedVolunteers', 'name email availability skills')
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, count: tasks.length, data: tasks });
  } catch (err) {
    return sendError(res, 500, 'Failed to retrieve tasks', err.message);
  }
});

// ─────────────────────────────────────────
// GET /api/tasks/:id
// Returns a single task by ID
// ─────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return sendError(res, 400, 'Invalid task ID');
    }

    const task = await Task.findById(req.params.id)
      .populate('assignedVolunteers', 'name email availability skills');

    if (!task) return sendError(res, 404, 'Task not found');

    return res.status(200).json({ success: true, data: task });
  } catch (err) {
    return sendError(res, 500, 'Failed to retrieve task', err.message);
  }
});

// ─────────────────────────────────────────
// POST /api/tasks
// Create a new task
// Body: { title, description, priority, status, minVolunteers, requiredSkills }
// ─────────────────────────────────────────
router.post('/', async (req, res) => {
  try {
    const { title, description, priority, status, minVolunteers, requiredSkills } = req.body;

    const task = await Task.create({
      title,
      description,
      priority,
      status,
      minVolunteers,
      requiredSkills,
    });

    return res.status(201).json({ success: true, data: task });
  } catch (err) {
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map(e => e.message);
      return sendError(res, 422, 'Validation failed', messages);
    }
    return sendError(res, 500, 'Failed to create task', err.message);
  }
});

// ─────────────────────────────────────────
// PATCH /api/tasks/:id/status
// Cycle or explicitly set a task's status.
// Body: { status: 'pending' | 'active' | 'completed' }
//   OR send no body to auto-cycle: pending→active→completed
// ─────────────────────────────────────────
router.patch('/:id/status', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return sendError(res, 400, 'Invalid task ID');
    }

    const task = await Task.findById(req.params.id);
    if (!task) return sendError(res, 404, 'Task not found');

    if (req.body.status) {
      // Explicit status set
      const allowed = ['pending', 'active', 'completed'];
      if (!allowed.includes(req.body.status)) {
        return sendError(res, 422, `Status must be one of: ${allowed.join(', ')}`);
      }
      task.status = req.body.status;
    } else {
      // Auto-cycle
      const cycle = { pending: 'active', active: 'completed', completed: 'completed' };
      task.status = cycle[task.status];
    }

    await task.save();
    await task.populate('assignedVolunteers', 'name email availability skills');

    return res.status(200).json({ success: true, data: task });
  } catch (err) {
    return sendError(res, 500, 'Failed to update status', err.message);
  }
});

// ─────────────────────────────────────────
// POST /api/tasks/:id/assign
// Assign a volunteer to a task.
// Body: { volunteerId }
// Rules:
//   - volunteer must exist and be 'available'
//   - volunteer must not already be assigned to this task
//   - marks volunteer as 'on-task' and adds task to volunteer.assignedTasks
// ─────────────────────────────────────────
router.post('/:id/assign', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return sendError(res, 400, 'Invalid task ID');
    }

    const { volunteerId } = req.body;
    if (!volunteerId) return sendError(res, 400, 'volunteerId is required');
    if (!mongoose.isValidObjectId(volunteerId)) {
      return sendError(res, 400, 'Invalid volunteerId');
    }

    const task      = await Task.findById(req.params.id);
    const volunteer = await Volunteer.findById(volunteerId);

    if (!task)      return sendError(res, 404, 'Task not found');
    if (!volunteer) return sendError(res, 404, 'Volunteer not found');

    if (volunteer.availability !== 'available') {
      return sendError(res, 409, `${volunteer.name} is already on a task`);
    }

    if (task.assignedVolunteers.map(String).includes(String(volunteer._id))) {
      return sendError(res, 409, `${volunteer.name} is already assigned to this task`);
    }

    // Perform both updates atomically enough for our use-case
    task.assignedVolunteers.push(volunteer._id);
    volunteer.availability  = 'on-task';
    volunteer.assignedTasks.push(task._id);

    await Promise.all([task.save(), volunteer.save()]);
    await task.populate('assignedVolunteers', 'name email availability skills');

    return res.status(200).json({ success: true, data: task });
  } catch (err) {
    return sendError(res, 500, 'Failed to assign volunteer', err.message);
  }
});

// ─────────────────────────────────────────
// DELETE /api/tasks/:id
// Remove a task; also frees any assigned volunteers back to 'available'
// ─────────────────────────────────────────
router.delete('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return sendError(res, 400, 'Invalid task ID');
    }

    const task = await Task.findById(req.params.id);
    if (!task) return sendError(res, 404, 'Task not found');

    // Free all assigned volunteers
    if (task.assignedVolunteers.length > 0) {
      await Volunteer.updateMany(
        { _id: { $in: task.assignedVolunteers } },
        {
          $set:  { availability: 'available' },
          $pull: { assignedTasks: task._id },
        }
      );
    }

    await task.deleteOne();

    return res.status(200).json({ success: true, message: 'Task deleted successfully' });
  } catch (err) {
    return sendError(res, 500, 'Failed to delete task', err.message);
  }
});

module.exports = router;
