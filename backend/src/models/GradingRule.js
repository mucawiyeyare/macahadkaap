import mongoose from 'mongoose';
import tenantPlugin from '../tenant/plugin.js';

const gradeBandSchema = new mongoose.Schema(
  {
    grade: { type: String, required: true, trim: true },
    minPercentage: { type: Number, required: true, min: 0, max: 100 },
    maxPercentage: { type: Number, required: true, min: 0, max: 100 },
    gpa: { type: Number, default: 0 },
    remark: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const gradingRuleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      default: 'MachadKaab Standard Grading & Promotion Policy',
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    passPercentage: {
      type: Number,
      default: 50,
      min: 0,
      max: 100,
    },
    // Marks distribution. Card 1 = monthly1 + midterm and Card 2 = monthly2 + final;
    // each pair must add up to 100.
    defaultMonthly1MaxMarks: { type: Number, default: 30, min: 1 },
    defaultMidtermMaxMarks: { type: Number, default: 70, min: 1 },
    defaultMonthly2MaxMarks: { type: Number, default: 30, min: 1 },
    defaultFinalMaxMarks: { type: Number, default: 70, min: 1 },
    autoPromoteOnFinalPublish: {
      type: Boolean,
      default: true,
    },
    gradeScale: {
      type: [gradeBandSchema],
      default: [
        { grade: 'A+', minPercentage: 90, maxPercentage: 100, gpa: 4.0, remark: 'Distinction' },
        { grade: 'A', minPercentage: 80, maxPercentage: 89.99, gpa: 3.7, remark: 'Excellent' },
        { grade: 'B', minPercentage: 70, maxPercentage: 79.99, gpa: 3.0, remark: 'Very Good' },
        { grade: 'C', minPercentage: 60, maxPercentage: 69.99, gpa: 2.3, remark: 'Good' },
        { grade: 'D', minPercentage: 50, maxPercentage: 59.99, gpa: 2.0, remark: 'Pass' },
        { grade: 'F', minPercentage: 0, maxPercentage: 49.99, gpa: 0.0, remark: 'Fail' },
      ],
    },
  },
  { timestamps: true }
);

gradingRuleSchema.statics.getActiveRule = async function getActiveRule() {
  let rule = await this.findOne({ isActive: true });
  if (!rule) {
    rule = await this.create({});
  }
  // Legacy rules (e.g. 40/60) do not satisfy the two-card 100% distribution: reset them.
  if (!rule.hasValidDistribution()) {
    rule.defaultMonthly1MaxMarks = 30;
    rule.defaultMidtermMaxMarks = 70;
    rule.defaultMonthly2MaxMarks = 30;
    rule.defaultFinalMaxMarks = 70;
    await rule.save();
  }
  return rule;
};

gradingRuleSchema.methods.hasValidDistribution = function hasValidDistribution() {
  return (
    this.defaultMonthly1MaxMarks + this.defaultMidtermMaxMarks === 100 &&
    this.defaultMonthly2MaxMarks + this.defaultFinalMaxMarks === 100
  );
};

gradingRuleSchema.methods.resolveGrade = function resolveGrade(percentage) {
  const pct = Number(percentage) || 0;
  const sorted = [...this.gradeScale].sort((a, b) => b.minPercentage - a.minPercentage);
  for (const band of sorted) {
    if (pct >= band.minPercentage) {
      return { grade: band.grade, gpa: band.gpa, remark: band.remark };
    }
  }
  return { grade: 'F', gpa: 0, remark: 'Fail' };
};

gradingRuleSchema.plugin(tenantPlugin);

const GradingRule = mongoose.model('GradingRule', gradingRuleSchema);
export default GradingRule;
