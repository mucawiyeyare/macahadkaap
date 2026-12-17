import mongoose from 'mongoose';
import tenantPlugin from '../tenant/plugin.js';

const announcementSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Announcement title is required'],
      trim: true,
      maxlength: 200,
    },
    message: {
      type: String,
      required: [true, 'Announcement message is required'],
      trim: true,
    },
    type: {
      type: String,
      enum: ['general', 'exam', 'result', 'promotion', 'fee', 'attendance', 'urgent'],
      default: 'general',
    },
    targetRole: {
      type: String,
      enum: ['all', 'admin', 'teacher', 'student'],
      default: 'all',
    },
    targetClass: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      default: null,
    },
    targetUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    readBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    isPinned: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

announcementSchema.index({ targetRole: 1, targetClass: 1, targetUser: 1, createdAt: -1 });

announcementSchema.plugin(tenantPlugin);

const Announcement = mongoose.model('Announcement', announcementSchema);
export default Announcement;
