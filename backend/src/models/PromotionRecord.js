import mongoose from 'mongoose';
import tenantPlugin from '../tenant/plugin.js';

const subjectBreakdownSchema = new mongoose.Schema(
  {
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject' },
    subjectName: { type: String, required: true },
    subjectCode: { type: String, default: '' },
    monthly1Marks: { type: Number, default: 0 },
    monthly1Max: { type: Number, default: 0 },
    midtermMarks: { type: Number, default: 0 },
    midtermMax: { type: Number, default: 0 },
    monthly2Marks: { type: Number, default: 0 },
    monthly2Max: { type: Number, default: 0 },
    finalMarks: { type: Number, default: 0 },
    finalMax: { type: Number, default: 0 },
    combinedTotal: { type: Number, default: 0 },
    combinedMax: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    grade: { type: String, default: 'F' },
  },
  { _id: false }
);

const promotionRecordSchema = new mongoose.Schema(
  {
    batchId: {
      type: String,
      required: true,
      index: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
    },
    academicYear: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true,
    },
    targetAcademicYear: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      default: null,
    },
    fromClass: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      required: true,
    },
    toClass: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      default: null,
    },
    monthly1Obtained: { type: Number, default: 0 },
    monthly1Max: { type: Number, default: 0 },
    monthly2Obtained: { type: Number, default: 0 },
    monthly2Max: { type: Number, default: 0 },
    midtermObtained: { type: Number, default: 0 },
    midtermMax: { type: Number, default: 0 },
    finalObtained: { type: Number, default: 0 },
    finalMax: { type: Number, default: 0 },
    totalObtained: { type: Number, required: true },
    totalMax: { type: Number, required: true },
    combinedPercentage: { type: Number, required: true },
    grade: { type: String, required: true },
    passThreshold: { type: Number, required: true, default: 50 },
    outcome: {
      type: String,
      enum: ['promoted', 'failed', 'graduated'],
      required: true,
    },
    subjectBreakdown: [subjectBreakdownSchema],
    executedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    triggerType: {
      type: String,
      enum: ['automatic_on_publish', 'manual_batch'],
      default: 'automatic_on_publish',
    },
    executedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Prevent duplicate promotions for the same student in the same academic year and class
promotionRecordSchema.index(
  { student: 1, academicYear: 1, fromClass: 1 },
  { unique: true }
);

promotionRecordSchema.plugin(tenantPlugin);

const PromotionRecord = mongoose.model('PromotionRecord', promotionRecordSchema);
export default PromotionRecord;
