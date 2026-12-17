import mongoose from 'mongoose';
import tenantPlugin from '../tenant/plugin.js';
import { EXAM_TYPES } from '../constants/examTypes.js';

const examinationSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Examination title is required'],
      trim: true,
    },
    type: {
      type: String,
      enum: EXAM_TYPES,
      required: [true, 'Examination type is required'],
    },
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
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
    },
    examDate: {
      type: Date,
      required: [true, 'Exam date is required'],
    },
    startTime: {
      type: String,
      default: '08:30',
      trim: true,
    },
    durationMinutes: {
      type: Number,
      default: 90,
      min: 15,
    },
    room: {
      type: String,
      default: 'Main Hall',
      trim: true,
    },
    maxMarks: {
      type: Number,
      required: [true, 'Maximum marks are required'],
      min: 1,
    },
    passMarks: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ['scheduled', 'ongoing', 'completed', 'published'],
      default: 'scheduled',
    },
    isPublished: {
      type: Boolean,
      default: false,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    publishedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

examinationSchema.index(
  { type: 1, academicYear: 1, class: 1, subject: 1 },
  { unique: true }
);

examinationSchema.plugin(tenantPlugin);

const Examination = mongoose.model('Examination', examinationSchema);
export default Examination;
