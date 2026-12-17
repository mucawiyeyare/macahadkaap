import mongoose from 'mongoose';
import { INSTITUTE_ID, PAYMENT_METHODS } from '../constants/finance.js';

const ref = (name, required = false) => ({
  type: mongoose.Schema.Types.ObjectId,
  ref: name,
  required,
  default: required ? undefined : null,
});

const schema = new mongoose.Schema(
  {
    instituteId: { type: String, default: INSTITUTE_ID, index: true },
    studentId: ref('Student', true),
    invoiceId: ref('Invoice', true),
    // Shared by the payments taken together on one printed receipt.
    groupNumber: { type: String, default: '' },
    receiptNumber: { type: String, required: true, unique: true },
    amount: { type: Number, required: true, min: 0.01 },
    method: { type: String, enum: PAYMENT_METHODS, default: 'EVC Plus / Zaad / Sahal' },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'EVC Plus / Zaad / Sahal' },
    reference: { type: String, default: '', trim: true },
    paymentDate: { type: Date, default: Date.now },
    receivedBy: { type: String, default: '', trim: true },
    recordedBy: ref('User'),
    notes: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

schema.index({ studentId: 1, paymentDate: -1 });

export default mongoose.model('Payment', schema, 'finance_payments');
