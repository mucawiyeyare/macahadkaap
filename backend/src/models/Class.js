import mongoose from 'mongoose';
import tenantPlugin from '../tenant/plugin.js';

const classSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Class name is required'],
      trim: true,
    },
    code: {
      type: String,
      required: [true, 'Class code is required'],
      uppercase: true,
      trim: true,
    },
    level: {
      type: Number,
      required: [true, 'Class level (numeric order) is required'],
      min: 1,
    },
    section: {
      type: String,
      trim: true,
      default: 'A',
    },
    capacity: {
      type: Number,
      default: 40,
      min: 1,
    },
    isFinalClass: {
      type: Boolean,
      default: false,
    },
    nextClass: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      default: null,
    },
    tuitionFee: {
      type: Number,
      default: 150,
      min: 0,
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

classSchema.plugin(tenantPlugin);
classSchema.index({ institute: 1, name: 1 }, { unique: true });
classSchema.index({ institute: 1, code: 1 }, { unique: true });
classSchema.index({ institute: 1, level: 1 }, { unique: true });

const ClassModel = mongoose.model('Class', classSchema);
export default ClassModel;
