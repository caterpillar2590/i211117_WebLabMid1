const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      minlength: [5, 'Title must be at least 5 characters'],
      trim: true,
    },

    description: {
      type: String,
      default: '',
      maxlength: [200, 'Description cannot exceed 200 characters'],
      trim: true,
    },

    priority: {
      type: String,
      required: [true, 'Priority is required'],
      enum: {
        values: ['low', 'medium', 'high', 'critical'],
        message: 'Priority must be one of: low, medium, high, critical',
      },
      default: 'medium',
    },

    status: {
      type: String,
      required: true,
      enum: {
        values: ['pending', 'active', 'completed'],
        message: 'Status must be one of: pending, active, completed',
      },
      default: 'pending',
    },

    minVolunteers: {
      type: Number,
      default: 1,
      min: [1, 'Minimum volunteers must be at least 1'],
    },

    requiredSkills: {
      type: [String],
      enum: {
        values: ['First Aid', 'Medical', 'Logistics', 'Engineering', 'Search & Rescue'],
        message: '{VALUE} is not a recognised skill',
      },
      default: [],
    },

    // Array of Volunteer ObjectIds
    assignedVolunteers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Volunteer',
      },
    ],
  },
  {
    timestamps: true, // adds createdAt, updatedAt
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual: how many volunteers are currently assigned
taskSchema.virtual('assignedCount').get(function () {
  return this.assignedVolunteers.length;
});

module.exports = mongoose.model('Task', taskSchema);
