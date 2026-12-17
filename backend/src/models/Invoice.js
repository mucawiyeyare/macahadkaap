import mongoose from 'mongoose';
import tenantPlugin from '../tenant/plugin.js';

const ref = (name, required = false) => ({
  type: mongoose.Schema.Types.ObjectId,
  ref: name,
  required,
  default: required ? undefined : null,
});

const schema = new mongoose.Schema(
  {
    studentId: ref('Student', true),
    invoiceNumber: { type: String, required: true },
    title: { type: String, default: '', trim: true },
    monthOrTerm: { type: String, default: '', trim: true },
    month: { type: String, default: '', trim: true },
    items: [
      {
        _id: false,
        title: { type: String, required: true, trim: true },
        amount: { type: Number, required: true, min: 0 },
      },
    ],
    baseAmount: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    balance: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['unpaid', 'partial', 'paid'], default: 'unpaid' },
    dueDate: { type: Date, default: null },
    issueDate: { type: Date, default: Date.now },
    notes: { type: String, default: '', trim: true },
    legacyId: { type: mongoose.Schema.Types.ObjectId },
  },
  { timestamps: true }
);

schema.index({ studentId: 1, month: 1 });
schema.index({ studentId: 1, monthOrTerm: 1 });
schema.index({ legacyId: 1 }, { unique: true, sparse: true });

schema.plugin(tenantPlugin);
schema.index({ institute: 1, invoiceNumber: 1 }, { unique: true });

export default mongoose.model('Invoice', schema);
