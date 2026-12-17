import mongoose from 'mongoose';
import tenantPlugin from '../tenant/plugin.js';

const changeItemSchema = new mongoose.Schema(
  {
    studentName: { type: String, default: '' },
    studentCode: { type: String, default: '' },
    from: { type: String, default: '' },
    to: { type: String, default: '' },
  },
  { _id: false }
);

const activityLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ['attendance_edit', 'mark_edit'],
      required: true,
      index: true,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Teacher',
      default: null,
      index: true,
    },
    class: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      default: null,
    },
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      default: null,
    },
    examination: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Examination',
      default: null,
    },
    date: {
      type: String,
      default: '',
    },
    reason: {
      type: String,
      required: true,
      trim: true,
    },
    changes: [changeItemSchema],
  },
  { timestamps: true }
);

activityLogSchema.index({ createdAt: -1 });

activityLogSchema.plugin(tenantPlugin);

export default mongoose.model('ActivityLog', activityLogSchema);
