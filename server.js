/**
 * server.js — Relief Ops API
 * Connects to MongoDB via Mongoose and exposes REST endpoints.
 *
 * Start:  node server.js
 * Dev:    nodemon server.js
 */

require('dotenv').config();

const express    = require('express');
const mongoose   = require('mongoose');
const cors       = require('cors');

const taskRoutes      = require('./routes/Tasks');
const volunteerRoutes = require('./routes/Volunteers');
const {
  getDashboardStats,
  getVolunteerSkillBreakdown,
  getTasksByPriorityAndStatus,
} = require('./stats.aggregate');

// ════════════════════════════════════════
// CONFIG
// ════════════════════════════════════════
const PORT      = process.env.PORT      || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/relief-ops';

// ════════════════════════════════════════
// APP SETUP
// ════════════════════════════════════════
const app = express();

// ── Middleware ──
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Request logger (dev-friendly) ──
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}]  ${req.method}  ${req.originalUrl}`);
  next();
});

// ════════════════════════════════════════
// ROUTES
// ════════════════════════════════════════
app.use('/api/tasks',      taskRoutes);
app.use('/api/volunteers', volunteerRoutes);

// ── Stats endpoint ──────────────────────
// GET /api/stats
// Returns dashboard counters + breakdowns from aggregation pipeline
app.get('/api/stats', async (req, res) => {
  try {
    const [dashboard, skillBreakdown, priorityStatusMatrix] = await Promise.all([
      getDashboardStats(),
      getVolunteerSkillBreakdown(),
      getTasksByPriorityAndStatus(),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        ...dashboard,
        skillBreakdown,
        priorityStatusMatrix,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to compute stats', details: err.message });
  }
});

// ── Health check ────────────────────────
app.get('/health', (_req, res) => {
  const state = mongoose.connection.readyState;
  const dbStatus = ['disconnected', 'connected', 'connecting', 'disconnecting'][state] || 'unknown';
  res.status(200).json({
    status: 'ok',
    db: dbStatus,
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// ── 404 catch-all ───────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
});

// ── Global error handler ────────────────
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ success: false, message: 'Internal server error', details: err.message });
});

// ════════════════════════════════════════
// DATABASE + START
// ════════════════════════════════════════
mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log(`✅  MongoDB connected: ${MONGO_URI}`);
    app.listen(PORT, () => {
      console.log(`🚀  Relief Ops API running on http://localhost:${PORT}`);
      console.log(`\n📌  Endpoints:`);
      console.log(`    GET     /api/tasks`);
      console.log(`    POST    /api/tasks`);
      console.log(`    PATCH   /api/tasks/:id/status`);
      console.log(`    DELETE  /api/tasks/:id`);
      console.log(`    POST    /api/tasks/:id/assign`);
      console.log(`    GET     /api/volunteers`);
      console.log(`    POST    /api/volunteers`);
      console.log(`    PATCH   /api/volunteers/:id`);
      console.log(`    DELETE  /api/volunteers/:id`);
      console.log(`    GET     /api/stats`);
      console.log(`    GET     /health\n`);
    });
  })
  .catch(err => {
    console.error('❌  MongoDB connection failed:', err.message);
    process.exit(1);
  });

// Graceful shutdown
process.on('SIGINT', async () => {
  await mongoose.connection.close();
  console.log('\n🛑  MongoDB disconnected. Server shut down.');
  process.exit(0);
});
