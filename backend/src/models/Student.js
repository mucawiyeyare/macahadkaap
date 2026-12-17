import mongoose from 'mongoose';
import tenantPlugin from '../tenant/plugin.js';

const academicHistorySchema = new mongoose.Schema(
  {
    academicYear: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true,
    },
    class: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      required: true,
    },
    percentage: {
      type: Number,
      default: null,
    },
    grade: {
      type: String,
      default: '',
    },
    outcome: {
      type: String,
      enum: ['enrolled', 'promoted', 'failed', 'graduated'],
      default: 'enrolled',
    },
    promotedToClass: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      default: null,
    },
    recordedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const studentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    studentId: {
      type: String,
      required: true,
      trim: true,
    },
    gender: {
      type: String,
      enum: ['male', 'female'],
      default: 'male',
    },
    dateOfBirth: {
      type: Date,
      default: null,
    },
    guardianName: {
      type: String,
      required: [true, 'Guardian name is required'],
      trim: true,
    },
    guardianPhone: {
      type: String,
      required: [true, 'Guardian phone is required'],
      trim: true,
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    currentClass: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      required: [true, 'Current class is required'],
    },
    currentAcademicYear: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: [true, 'Current academic year is required'],
    },
    enrollmentDate: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['active', 'graduated', 'suspended', 'withdrawn'],
      default: 'active',
    },
    graduationYear: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      default: null,
    },
    graduatedAt: {
      type: Date,
      default: null,
    },
    discountType: {
      type: String,
      enum: ['none', 'fixed', 'percent'],
      default: 'none',
    },
    discountValue: {
      type: Number,
      default: 0,
      min: 0,
    },
    discountReason: {
      type: String,
      trim: true,
      default: '',
    },
    academicHistory: [academicHistorySchema],
  },
  { timestamps: true }
);

studentSchema.index({ currentClass: 1, currentAcademicYear: 1, status: 1 });

studentSchema.plugin(tenantPlugin);
studentSchema.index({ institute: 1, studentId: 1 }, { unique: true });

const Student = mongoose.model('Student', studentSchema);
export default Student;
