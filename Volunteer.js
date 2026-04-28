const mongoose = require('mongoose');

const volunteerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },

    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },

    skills: {
      type: [String],
      enum: {
        values: ['First Aid', 'Medical', 'Logistics', 'Engineering', 'Search & Rescue'],
        message: '{VALUE} is not a recognised skill',
      },
      default: [],
    },

    // availability mirrors the frontend status logic
    availability: {
      type: String,
      enum: {
        values: ['available', 'on-task'],
        message: 'Availability must be either: available, on-task',
      },
      default: 'available',
    },

    // Tasks this volunteer is currently assigned to
    assignedTasks: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Task',
      },
    ],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual: is the volunteer currently on a task?
volunteerSchema.virtual('isOnTask').get(function () {
  return this.availability === 'on-task';
});

module.exports = mongoose.model('Volunteer', volunteerSchema);
