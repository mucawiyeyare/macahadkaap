import mongoose from 'mongoose';
import tenantPlugin from '../tenant/plugin.js';

const teacherAssignmentSchema = new mongoose.Schema(
  {
    class: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      required: true,
    },
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
    },
    academicYear: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true,
    },
  },
  { _id: true }
);

const teacherSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    employeeId: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      default: 'Ustaad',
      trim: true,
    },
    gender: {
      type: String,
      enum: ['male', 'female'],
      default: 'male',
    },
    qualification: {
      type: String,
      trim: true,
      default: 'Ijaazah & Sharia Degree',
    },
    specialization: {
      type: String,
      trim: true,
      default: 'Fiqh & Sharia',
    },
    monthlySalary: { type: Number, default: 0, min: 0 },
    hireDate: {
      type: Date,
      default: Date.now,
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    assignedClassIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Class',
      },
    ],
    assignedSubjectIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Subject',
      },
    ],
    assignments: [teacherAssignmentSchema],
    status: {
      type: String,
      enum: ['active', 'on_leave', 'inactive'],
      default: 'active',
    },
  },
  { timestamps: true }
);

teacherSchema.index({ 'assignments.class': 1, 'assignments.subject': 1 });

teacherSchema.plugin(tenantPlugin);
teacherSchema.index({ institute: 1, employeeId: 1 }, { unique: true });

const Teacher = mongoose.model('Teacher', teacherSchema);
export default Teacher;
