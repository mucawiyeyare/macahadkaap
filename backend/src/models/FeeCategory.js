import mongoose from 'mongoose';
import { INSTITUTE_ID, FEE_FREQUENCIES } from '../constants/finance.js';

const ref = (name, required = false) => ({
  type: mongoose.Schema.Types.ObjectId,
  ref: name,
  required,
  default: required ? undefined : null,
});

const schema = new mongoose.Schema(
  {
    instituteId: { type: String, default: INSTITUTE_ID, index: true },
    name: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    frequency: { type: String, enum: FEE_FREQUENCIES, default: 'monthly' },
    description: { type: String, default: '', trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

schema.index({ instituteId: 1, name: 1 }, { unique: true });

export default mongoose.model('FeeCategory', schema);
