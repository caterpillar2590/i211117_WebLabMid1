const express  = require('express');
const mongoose = require('mongoose');
const router   = express.Router();
const Volunteer = require('../models/Volunteer');
const Task      = require('../models/Task');

function sendError(res, status, message, details = null) {
  const body = { success: false, message };
  if (details) body.details = details;
  return res.status(status).json(body);
}

// ─────────────────────────────────────────
// GET /api/volunteers
// Returns all volunteers, optionally filtered by availability or skill.
// Query params: ?availability=available  ?skill=Medical
// ─────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const filter = {};

    if (req.query.availability) filter.availability = req.query.availability;
    if (req.query.skill)        filter.skills = req.query.skill;

    const volunteers = await Volunteer.find(filter)
      .populate('assignedTasks', 'title priority status')
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, count: volunteers.length, data: volunteers });
  } catch (err) {
    return sendError(res, 500, 'Failed to retrieve volunteers', err.message);
  }
});

// ─────────────────────────────────────────
// GET /api/volunteers/:id
// ─────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return sendError(res, 400, 'Invalid volunteer ID');
    }

    const volunteer = await Volunteer.findById(req.params.id)
      .populate('assignedTasks', 'title priority status');

    if (!volunteer) return sendError(res, 404, 'Volunteer not found');

    return res.status(200).json({ success: true, data: volunteer });
  } catch (err) {
    return sendError(res, 500, 'Failed to retrieve volunteer', err.message);
  }
});

// ─────────────────────────────────────────
// POST /api/volunteers
// Register a new volunteer
// Body: { name, email, skills }
// ─────────────────────────────────────────
router.post('/', async (req, res) => {
  try {
    const { name, email, skills } = req.body;

    const volunteer = await Volunteer.create({ name, email, skills });

    return res.status(201).json({ success: true, data: volunteer });
  } catch (err) {
    if (err.code === 11000) {
      return sendError(res, 409, 'A volunteer with that email already exists');
    }
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map(e => e.message);
      return sendError(res, 422, 'Validation failed', messages);
    }
    return sendError(res, 500, 'Failed to register volunteer', err.message);
  }
});

// ─────────────────────────────────────────
// PATCH /api/volunteers/:id
// Update volunteer details (name, email, skills)
// Does NOT allow changing availability directly — that is managed via task assignment
// ─────────────────────────────────────────
router.patch('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return sendError(res, 400, 'Invalid volunteer ID');
    }

    const allowed = ['name', 'email', 'skills'];
    const updates = {};
    allowed.forEach(field => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    if (Object.keys(updates).length === 0) {
      return sendError(res, 400, 'No valid fields provided for update');
    }

    const volunteer = await Volunteer.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).populate('assignedTasks', 'title priority status');

    if (!volunteer) return sendError(res, 404, 'Volunteer not found');

    return res.status(200).json({ success: true, data: volunteer });
  } catch (err) {
    if (err.code === 11000) {
      return sendError(res, 409, 'A volunteer with that email already exists');
    }
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map(e => e.message);
      return sendError(res, 422, 'Validation failed', messages);
    }
    return sendError(res, 500, 'Failed to update volunteer', err.message);
  }
});

// ─────────────────────────────────────────
// DELETE /api/volunteers/:id
// Remove volunteer; removes them from any tasks they are assigned to
// ─────────────────────────────────────────
router.delete('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return sendError(res, 400, 'Invalid volunteer ID');
    }

    const volunteer = await Volunteer.findById(req.params.id);
    if (!volunteer) return sendError(res, 404, 'Volunteer not found');

    // Remove this volunteer from all tasks they are assigned to
    if (volunteer.assignedTasks.length > 0) {
      await Task.updateMany(
        { _id: { $in: volunteer.assignedTasks } },
        { $pull: { assignedVolunteers: volunteer._id } }
      );
    }

    await volunteer.deleteOne();

    return res.status(200).json({ success: true, message: 'Volunteer removed successfully' });
  } catch (err) {
    return sendError(res, 500, 'Failed to delete volunteer', err.message);
  }
});

module.exports = router;
