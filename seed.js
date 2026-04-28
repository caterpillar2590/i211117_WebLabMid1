/**
 * seed.js — Populate MongoDB with sample Relief Ops data
 * Usage: node seed.js
 */

require('dotenv').config();
const mongoose  = require('mongoose');
const Task      = require('./models/Task');
const Volunteer = require('./models/Volunteer');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/relief-ops';

// ── Sample Volunteers ──────────────────────────────────────
const volunteerSeeds = [
  { name: 'Alex Rivera',  email: 'alex@relief.org',   skills: ['First Aid', 'Logistics'] },
  { name: 'Sam Torres',   email: 'sam@relief.org',    skills: ['Medical', 'Search & Rescue'] },
  { name: 'Jordan Kim',   email: 'jordan@relief.org', skills: ['Engineering', 'Logistics'] },
  { name: 'Maya Patel',   email: 'maya@relief.org',   skills: ['First Aid', 'Medical'] },
  { name: 'Chris Nguyen', email: 'chris@relief.org',  skills: ['Search & Rescue'] },
];

// ── Sample Tasks (assignedVolunteers filled after volunteers are inserted) ─
const taskSeeds = [
  {
    title: 'Medical Triage — Sector 4',
    description: 'Set up emergency medical triage station at Sector 4 community hall.',
    priority: 'critical',
    status: 'active',
    minVolunteers: 3,
    requiredSkills: ['Medical', 'First Aid'],
  },
  {
    title: 'Supply Distribution Hub',
    description: 'Coordinate incoming food and water supply deliveries at the central distribution point.',
    priority: 'high',
    status: 'pending',
    minVolunteers: 2,
    requiredSkills: ['Logistics'],
  },
  {
    title: 'Bridge Structural Assessment',
    description: 'Assess flood-damaged bridge on Route 7 for structural safety before civilian access.',
    priority: 'high',
    status: 'pending',
    minVolunteers: 2,
    requiredSkills: ['Engineering'],
  },
  {
    title: 'Missing Persons Search — North Grid',
    description: 'Coordinate search teams across the northern residential grid. Report to command at 0800.',
    priority: 'critical',
    status: 'pending',
    minVolunteers: 5,
    requiredSkills: ['Search & Rescue', 'First Aid'],
  },
  {
    title: 'Shelter Registration',
    description: '',
    priority: 'medium',
    status: 'pending',
    minVolunteers: 1,
    requiredSkills: ['Logistics'],
  },
  {
    title: 'Evacuation Route Clearance',
    description: 'Clear debris from primary evacuation route on Highway 12.',
    priority: 'high',
    status: 'pending',
    minVolunteers: 4,
    requiredSkills: ['Engineering', 'Logistics'],
  },
  {
    title: 'First Aid Station Setup',
    description: 'Deploy portable first aid station near flood barrier zone.',
    priority: 'medium',
    status: 'completed',
    minVolunteers: 2,
    requiredSkills: ['First Aid'],
  },
  {
    title: 'Generator Fuel Run',
    description: '',
    priority: 'low',
    status: 'pending',
    minVolunteers: 1,
    requiredSkills: [],
  },
];

// ── Seed function ──────────────────────────────────────────
async function seed() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('✅  Connected to MongoDB:', MONGO_URI);

    // Clear existing data
    await Task.deleteMany({});
    await Volunteer.deleteMany({});
    console.log('🗑   Cleared existing tasks and volunteers');

    // Insert volunteers
    const insertedVols = await Volunteer.insertMany(volunteerSeeds);
    console.log(`👤  Inserted ${insertedVols.length} volunteers`);

    // Build a name → ObjectId map for easy lookup
    const volMap = {};
    insertedVols.forEach(v => { volMap[v.name] = v._id; });

    // Assign Alex Rivera to the Medical Triage task
    taskSeeds[0].assignedVolunteers = [volMap['Alex Rivera']];

    // Insert tasks
    const insertedTasks = await Task.insertMany(taskSeeds);
    console.log(`📋  Inserted ${insertedTasks.length} tasks`);

    // Update Alex's availability and assignedTasks
    await Volunteer.findByIdAndUpdate(volMap['Alex Rivera'], {
      availability: 'on-task',
      assignedTasks: [insertedTasks[0]._id],
    });
    console.log('🔗  Linked Alex Rivera → Medical Triage task');

    console.log('\n🚀  Seed complete. Database is ready.');
    process.exit(0);
  } catch (err) {
    console.error('❌  Seed failed:', err.message);
    process.exit(1);
  }
}

seed();
