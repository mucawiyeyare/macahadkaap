import mongoose from 'mongoose';
import tenantPlugin from '../tenant/plugin.js';

const subjectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Subject name is required'],
      trim: true,
    },
    code: {
      type: String,
      required: [true, 'Subject code is required'],
      uppercase: true,
      trim: true,
    },
    classes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Class',
      },
    ],
    creditHours: {
      type: Number,
      default: 3,
      min: 1,
      max: 12,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

subjectSchema.plugin(tenantPlugin);
subjectSchema.index({ institute: 1, code: 1 }, { unique: true });

const Subject = mongoose.model('Subject', subjectSchema);
export default Subject;
