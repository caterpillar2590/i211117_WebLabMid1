const Task      = require('./models/Task');
const Volunteer = require('./models/Volunteer');

/**
 * getDashboardStats()
 * Returns the four counters shown in the portal header:
 *   activeTasks, criticalTasks, totalVolunteers, completedTasks
 *
 * Uses MongoDB aggregation pipelines so everything is computed
 * server-side in a single round-trip per collection.
 */
async function getDashboardStats() {
  // ── Task aggregation ──────────────────────────────────────
  // Group by status AND priority in one pass
  const taskAgg = await Task.aggregate([
    {
      $facet: {
        byStatus: [
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ],
        byPriority: [
          { $group: { _id: '$priority', count: { $sum: 1 } } },
        ],
        total: [
          { $count: 'count' },
        ],
      },
    },
  ]);

  // ── Volunteer aggregation ─────────────────────────────────
  const volAgg = await Volunteer.aggregate([
    {
      $facet: {
        total: [{ $count: 'count' }],
        byAvailability: [
          { $group: { _id: '$availability', count: { $sum: 1 } } },
        ],
      },
    },
  ]);

  // ── Flatten results ───────────────────────────────────────
  const taskResult = taskAgg[0];
  const volResult  = volAgg[0];

  // Status map  { pending: N, active: N, completed: N }
  const statusMap = {};
  (taskResult.byStatus || []).forEach(({ _id, count }) => {
    statusMap[_id] = count;
  });

  // Priority map  { low: N, medium: N, high: N, critical: N }
  const priorityMap = {};
  (taskResult.byPriority || []).forEach(({ _id, count }) => {
    priorityMap[_id] = count;
  });

  // Availability map  { available: N, 'on-task': N }
  const availMap = {};
  (volResult.byAvailability || []).forEach(({ _id, count }) => {
    availMap[_id] = count;
  });

  return {
    tasks: {
      total:     taskResult.total[0]?.count    ?? 0,
      pending:   statusMap['pending']           ?? 0,
      active:    statusMap['active']            ?? 0,
      completed: statusMap['completed']         ?? 0,
      // priority breakdown
      low:       priorityMap['low']             ?? 0,
      medium:    priorityMap['medium']          ?? 0,
      high:      priorityMap['high']            ?? 0,
      critical:  priorityMap['critical']        ?? 0,
    },
    volunteers: {
      total:     volResult.total[0]?.count      ?? 0,
      available: availMap['available']          ?? 0,
      onTask:    availMap['on-task']            ?? 0,
    },
    // Convenience aliases matching the frontend stat counters
    dashboard: {
      activeTasks:      statusMap['active']    ?? 0,
      criticalTasks:    priorityMap['critical'] ?? 0,
      totalVolunteers:  volResult.total[0]?.count ?? 0,
      completedTasks:   statusMap['completed'] ?? 0,
    },
  };
}

/**
 * getVolunteerSkillBreakdown()
 * Returns how many volunteers hold each skill — useful for
 * matching supply against task requirements.
 */
async function getVolunteerSkillBreakdown() {
  return Volunteer.aggregate([
    { $unwind: '$skills' },
    { $group: { _id: '$skills', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $project: { skill: '$_id', count: 1, _id: 0 } },
  ]);
}

/**
 * getTasksByPriorityAndStatus()
 * 2-D breakdown: for each priority level show how many tasks
 * are in each status. Useful for a heatmap / matrix view.
 */
async function getTasksByPriorityAndStatus() {
  const rows = await Task.aggregate([
    {
      $group: {
        _id: { priority: '$priority', status: '$status' },
        count: { $sum: 1 },
      },
    },
    { $sort: { '_id.priority': 1, '_id.status': 1 } },
  ]);

  // Re-shape into { critical: { pending: N, active: N, completed: N }, ... }
  const matrix = {};
  rows.forEach(({ _id: { priority, status }, count }) => {
    if (!matrix[priority]) matrix[priority] = {};
    matrix[priority][status] = count;
  });

  return matrix;
}

module.exports = {
  getDashboardStats,
  getVolunteerSkillBreakdown,
  getTasksByPriorityAndStatus,
};
