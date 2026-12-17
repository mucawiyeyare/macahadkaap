import mongoose from 'mongoose';
import tenantPlugin from '../tenant/plugin.js';

const academicYearSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Academic year name is required (e.g. 2025-2026)'],
      trim: true,
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
    },
    isCurrent: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['upcoming', 'active', 'completed'],
      default: 'active',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

academicYearSchema.index({ startDate: 1 });

academicYearSchema.plugin(tenantPlugin);
academicYearSchema.index({ institute: 1, name: 1 }, { unique: true });

const AcademicYear = mongoose.model('AcademicYear', academicYearSchema);
export default AcademicYear;
