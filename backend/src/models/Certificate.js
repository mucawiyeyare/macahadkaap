import mongoose from 'mongoose';
import tenantPlugin from '../tenant/plugin.js';

const certificateSchema = new mongoose.Schema(
  {
    certificateNumber: {
      type: String,
      required: true,
      trim: true,
    },
    verificationCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
    },
    promotionRecord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PromotionRecord',
      default: null,
    },
    academicYear: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true,
    },
    graduatingClass: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      required: true,
    },
    institutionName: {
      type: String,
      default: 'MachadKaab Institute',
      trim: true,
    },
    graduationDate: {
      type: Date,
      default: Date.now,
    },
    studentName: {
      type: String,
      required: true,
      trim: true,
    },
    studentCode: {
      type: String,
      required: true,
      trim: true,
    },
    finalPercentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    finalGrade: {
      type: String,
      required: true,
      trim: true,
    },
    honors: {
      type: String,
      default: 'In Good Standing',
      trim: true,
    },
    status: {
      type: String,
      enum: ['issued', 'revoked'],
      default: 'issued',
    },
    issuedAt: {
      type: Date,
      default: Date.now,
    },
    issuedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

// Prevent duplicate certificates for the same student graduating from the same class/year
certificateSchema.index(
  { student: 1, academicYear: 1, graduatingClass: 1 },
  { unique: true }
);

certificateSchema.statics.resolveHonors = function resolveHonors(percentage) {
  const pct = Number(percentage) || 0;
  if (pct >= 90) return 'With High Distinction';
  if (pct >= 80) return 'With Distinction';
  if (pct >= 70) return 'With Merit';
  return 'In Good Standing';
};

certificateSchema.plugin(tenantPlugin);
certificateSchema.index({ institute: 1, certificateNumber: 1 }, { unique: true });

const Certificate = mongoose.model('Certificate', certificateSchema);
export default Certificate;
