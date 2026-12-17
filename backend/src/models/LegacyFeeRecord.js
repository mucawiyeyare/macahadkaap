import mongoose from 'mongoose';
import tenantPlugin from '../tenant/plugin.js';

const paymentSchema = new mongoose.Schema(
  {
    receiptNumber: {
      type: String,
      required: true,
      trim: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
    },
    class: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      required: true,
    },
    academicYear: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true,
    },
    feeType: {
      type: String,
      enum: ['tuition', 'registration', 'examination', 'library', 'other'],
      default: 'tuition',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    amountDue: {
      type: Number,
      required: true,
      min: 0,
    },
    amountPaid: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    balance: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['paid', 'partial', 'unpaid', 'overdue'],
      default: 'unpaid',
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'evc_plus', 'zaad', 'bank_transfer', 'card', 'other'],
      default: 'cash',
    },
    dueDate: {
      type: Date,
      default: null,
    },
    paidDate: {
      type: Date,
      default: null,
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

paymentSchema.pre('validate', function computePaymentStatus(next) {
  const due = Number(this.amountDue) || 0;
  const paid = Number(this.amountPaid) || 0;
  this.balance = Math.max(0, Number((due - paid).toFixed(2)));
  if (paid >= due && due > 0) {
    this.status = 'paid';
    if (!this.paidDate) this.paidDate = new Date();
  } else if (paid > 0 && paid < due) {
    this.status = 'partial';
    if (!this.paidDate) this.paidDate = new Date();
  } else if (this.dueDate && new Date(this.dueDate) < new Date() && paid === 0) {
    this.status = 'overdue';
  } else if (this.status !== 'overdue') {
    this.status = 'unpaid';
  }
  next();
});

paymentSchema.index({ student: 1, academicYear: 1 });

paymentSchema.plugin(tenantPlugin);
paymentSchema.index({ institute: 1, receiptNumber: 1 }, { unique: true });

const LegacyFeeRecord = mongoose.model('LegacyFeeRecord', paymentSchema, 'payments');
export default LegacyFeeRecord;
