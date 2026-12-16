import Invoice from '../models/Invoice.js';
import Payment from '../models/Payment.js';
import Student from '../models/Student.js';
import LegacyFeeRecord from '../models/LegacyFeeRecord.js';
import { getNextSequence } from '../models/Counter.js';
import { generateReceiptNumber } from '../utils/idGenerator.js';
import { money } from '../constants/finance.js';

export class FinanceError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export const nextInvoiceNumber = async () => {
  const year = new Date().getFullYear();
  const seq = await getNextSequence(`invoice_${year}`);
  return `INV-${year}-${String(seq).padStart(4, '0')}`;
};

export const createInvoice = async ({ studentId, month, items, dueDate, notes }) => {
  const clean = items.map((i) => ({ title: String(i.title || '').trim(), amount: money(i.amount) }));
  const total = money(clean.reduce((n, i) => n + i.amount, 0));
  if (!clean.length || clean.some((i) => !i.title || i.amount < 0) || total <= 0) {
    throw new FinanceError('An invoice needs at least one titled item with an amount above 0.');
  }
  return Invoice.create({
    studentId,
    month,
    items: clean,
    totalAmount: total,
    balance: total,
    dueDate: dueDate || null,
    notes: notes || '',
    invoiceNumber: await nextInvoiceNumber(),
  });
};

/**
 * Take a payment against an invoice. The balance check and update happen in one
 * database operation so two simultaneous receipts cannot overpay it.
 */
export const applyPayment = async ({ invoiceId, amount, method, reference, paymentDate, notes, userId, groupNumber }) => {
  const value = money(amount);
  if (!(value > 0)) throw new FinanceError('Amount must be above 0.');

  const invoice = await Invoice.findOneAndUpdate(
    { _id: invoiceId, balance: { $gte: value } },
    [
      { $set: { paidAmount: { $round: [{ $add: ['$paidAmount', value] }, 2] } } },
      { $set: { balance: { $round: [{ $subtract: ['$totalAmount', '$paidAmount'] }, 2] } } },
      { $set: { status: { $cond: [{ $lte: ['$balance', 0] }, 'paid', 'partial'] } } },
    ],
    { new: true }
  );
  if (!invoice) {
    const existing = await Invoice.findById(invoiceId);
    if (!existing) throw new FinanceError('Invoice not found.', 404);
    throw new FinanceError(`Amount exceeds the remaining balance of $${existing.balance}.`);
  }

  const receiptNumber = await generateReceiptNumber();
  const payment = await Payment.create({
    studentId: invoice.studentId,
    invoiceId: invoice._id,
    receiptNumber,
    groupNumber: groupNumber || receiptNumber,
    amount: value,
    method,
    reference: reference || '',
    paymentDate: paymentDate || new Date(),
    notes: notes || '',
    recordedBy: userId,
  });
  return { invoice, payment };
};

// The old single-record shape, still used by the student fee page and dashboards.
export const getFeeRecords = async (filter = {}) => {
  const invoices = await Invoice.find(filter)
    .populate({
      path: 'studentId',
      select: 'currentClass currentAcademicYear',
      populate: { path: 'currentAcademicYear', select: 'name' },
    })
    .sort({ createdAt: -1 });
  const payments = await Payment.find({ invoiceId: { $in: invoices.map((i) => i._id) } }).sort({ paymentDate: 1 });
  const latest = new Map(payments.map((p) => [String(p.invoiceId), p]));
  const now = new Date();

  return invoices.map((inv) => {
    const last = latest.get(String(inv._id));
    const overdue = inv.status === 'unpaid' && inv.dueDate && inv.dueDate < now;
    return {
      _id: inv._id,
      receiptNumber: last?.receiptNumber || inv.invoiceNumber,
      description: `${inv.items.map((i) => i.title).join(', ')} (${inv.month})`,
      feeType: 'tuition',
      class: inv.studentId?.currentClass,
      academicYear: inv.studentId?.currentAcademicYear || null,
      amountDue: inv.totalAmount,
      amountPaid: inv.paidAmount,
      balance: inv.balance,
      status: overdue ? 'overdue' : inv.status,
      paymentMethod: last?.method || '',
      dueDate: inv.dueDate,
      paidDate: last?.paymentDate || null,
      createdAt: inv.createdAt,
      updatedAt: inv.updatedAt,
    };
  });
};

/**
 * Copy records from the old combined payments collection into invoices + receipts.
 * Additive and repeatable: the old documents are never changed or removed.
 */
export const migrateLegacyFeeRecords = async () => {
  const methods = { cash: 'Cash', evc_plus: 'EVC Plus', zaad: 'ZAAD', bank_transfer: 'Bank Transfer' };
  const done = new Set((await Invoice.distinct('legacyId')).map(String));
  let copied = 0;
  for (const old of await LegacyFeeRecord.find().lean()) {
    const total = money(old.amountDue);
    if (done.has(String(old._id)) || total <= 0 || !(await Student.exists({ _id: old.student }))) continue;
    const paid = Math.min(money(old.amountPaid), total);
    const invoice = await Invoice.create({
      studentId: old.student,
      invoiceNumber: await nextInvoiceNumber(),
      month: new Date(old.createdAt || Date.now()).toISOString().slice(0, 7),
      items: [{ title: old.description || `${old.feeType || 'Tuition'} fee`, amount: total }],
      totalAmount: total,
      paidAmount: paid,
      balance: money(total - paid),
      status: paid >= total ? 'paid' : paid > 0 ? 'partial' : 'unpaid',
      dueDate: old.dueDate || null,
      issueDate: old.createdAt || new Date(),
      legacyId: old._id,
    });
    if (paid > 0) {
      await Payment.create({
        studentId: old.student,
        invoiceId: invoice._id,
        receiptNumber: old.receiptNumber,
        amount: paid,
        method: methods[old.paymentMethod] || 'Cash',
        paymentDate: old.paidDate || old.createdAt || new Date(),
        recordedBy: old.recordedBy || null,
        notes: methods[old.paymentMethod] ? '' : `Original method: ${old.paymentMethod}`,
      });
    }
    copied += 1;
  }
  if (copied) console.log(`Finance: copied ${copied} earlier fee record(s) into invoices and receipts.`);
  return copied;
};
