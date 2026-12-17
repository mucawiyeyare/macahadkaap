import mongoose from 'mongoose';
import tenantPlugin from '../tenant/plugin.js';
import { FEE_FREQUENCIES } from '../constants/finance.js';

const ref = (name, required = false) => ({
  type: mongoose.Schema.Types.ObjectId,
  ref: name,
  required,
  default: required ? undefined : null,
});

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    frequency: { type: String, enum: FEE_FREQUENCIES, default: 'monthly' },
    description: { type: String, default: '', trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

schema.index({ institute: 1, name: 1 }, { unique: true });

schema.plugin(tenantPlugin);

export default mongoose.model('FeeCategory', schema);
