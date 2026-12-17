import mongoose from 'mongoose';
import tenantPlugin from '../tenant/plugin.js';

// Subject offering for one Mustawa (Class) in one Academic Year.
// Lets subjects be configured separately per year while history stays untouched.
const classSubjectSchema = new mongoose.Schema(
  {
    academicYear: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicYear', required: true },
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
  },
  { timestamps: true }
);

// Prevents duplicate subject assignments.
classSubjectSchema.index({ academicYear: 1, class: 1, subject: 1 }, { unique: true });

classSubjectSchema.plugin(tenantPlugin);

const ClassSubject = mongoose.model('ClassSubject', classSubjectSchema);
export default ClassSubject;
