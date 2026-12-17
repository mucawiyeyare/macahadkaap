import mongoose from 'mongoose';
import { INSTITUTE_ID, EXPENSE_CATEGORIES } from '../constants/finance.js';

const ref = (name, required = false) => ({
  type: mongoose.Schema.Types.ObjectId,
  ref: name,
  required,
  default: required ? undefined : null,
});

const schema = new mongoose.Schema(
  {
    instituteId: { type: String, default: INSTITUTE_ID, index: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, enum: EXPENSE_CATEGORIES, default: 'Utilities' },
    amount: { type: Number, required: true, min: 0.01 },
    date: { type: Date, default: Date.now },
    paidTo: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
    recordedBy: ref('User'),
  },
  { timestamps: true }
);

export default mongoose.model('Expense', schema);
