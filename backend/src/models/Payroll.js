import mongoose from 'mongoose';
import { INSTITUTE_ID } from '../constants/finance.js';

const ref = (name, required = false) => ({
  type: mongoose.Schema.Types.ObjectId,
  ref: name,
  required,
  default: required ? undefined : null,
});

const schema = new mongoose.Schema(
  {
    instituteId: { type: String, default: INSTITUTE_ID, index: true },
    teacherId: ref('Teacher', true),
    month: { type: String, required: true, match: /^\d{4}-\d{2}(-\d{2})?$/ },
    baseSalary: { type: Number, required: true, min: 0 },
    bonus: { type: Number, default: 0, min: 0 },
    deductions: { type: Number, default: 0, min: 0 },
    netSalary: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['paid', 'pending'], default: 'paid' },
    paidDate: { type: Date, default: null },
    notes: { type: String, default: '', trim: true },
    recordedBy: ref('User'),
  },
  { timestamps: true }
);

export default mongoose.model('Payroll', schema);
