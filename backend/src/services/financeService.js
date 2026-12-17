import Invoice from '../models/Invoice.js';
import Payment from '../models/Payment.js';
import Student from '../models/Student.js';
import FeeCategory from '../models/FeeCategory.js';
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

export const EXAM_PERIOD_LABELS = {
  monthly1: 'Imtixaanka Bisha 1aad (Monthly 1)',
  midterm: 'Imtixaanka Dhexe (Midterm)',
  monthly2: 'Imtixaanka Bisha 2aad (Monthly 2)',
  final: 'Imtixaanka Fiinaalaha (Final)',
};

/**
 * Automatically bill the Exam Fee (deyn) to every active student in a Mustawa
 * when an examination is created. Idempotent per (student, exam period).
 */
export const billExamFeeForClass = async ({ classId, type, dueDate }) => {
  const periodLabel = EXAM_PERIOD_LABELS[type];
  if (!periodLabel || !classId) return { billedCount: 0, amount: 0 };

  const examCat = await FeeCategory.findOne({
    isActive: { $ne: false },
    $or: [{ frequency: { $in: ['term', 'exam_fee'] } }, { name: /imtixaan|exam/i }],
  });
  const feeAmount = money(examCat?.amount ?? 4);
  if (!(feeAmount > 0)) return { billedCount: 0, amount: 0 };

  const students = await Student.find({ currentClass: classId, status: 'active' }).select('_id');
  if (students.length === 0) return { billedCount: 0, amount: feeAmount };

  const studentIds = students.map((s) => s._id);
  const existing = await Invoice.find({
    studentId: { $in: studentIds },
    $or: [{ monthOrTerm: periodLabel }, { month: periodLabel }],
  }).select('studentId');
  const alreadyBilled = new Set(existing.map((i) => String(i.studentId)));

  let billedCount = 0;
  for (const s of students) {
    if (alreadyBilled.has(String(s._id))) continue;
    await createInvoice({
      studentId: s._id,
      title: `Fiiga ${periodLabel}`,
      monthOrTerm: periodLabel,
      baseAmount: feeAmount,
      discountAmount: 0,
      dueDate: dueDate || null,
    });
    billedCount += 1;
  }

  return { billedCount, amount: feeAmount, periodLabel };
};

export const nextInvoiceNumber = async () => {
  const year = new Date().getFullYear();
  const seq = await getNextSequence(`invoice_${year}`);
  return `INV-${year}-${String(seq).padStart(4, '0')}`;
};

export const createInvoice = async ({
  studentId,
  title,
  monthOrTerm,
  month,
  items,
  baseAmount,
  discountAmount = 0,
  dueDate,
  notes,
}) => {
  const period = String(monthOrTerm || month || new Date().toISOString().slice(0, 7)).trim();
  const discount = Math.max(0, money(discountAmount));

  let cleanItems = Array.isArray(items)
    ? items.map((i) => ({ title: String(i.title || '').trim(), amount: money(i.amount) }))
    : [];

  let base = baseAmount !== undefined && baseAmount !== null ? money(baseAmount) : 0;
  let resolvedTitle = String(title || '').trim();

  if (cleanItems.length > 0) {
    if (!base) base = money(cleanItems.reduce((n, i) => n + i.amount, 0));
    if (!resolvedTitle) resolvedTitle = cleanItems.map((i) => i.title).join(', ');
  } else {
    if (!resolvedTitle) resolvedTitle = `Fiiga (${period})`;
    cleanItems = [{ title: resolvedTitle, amount: base }];
  }

  const total = Math.max(0, money(base - discount));
  if (!resolvedTitle || base <= 0) {
    throw new FinanceError('An invoice needs a title and a base amount above 0.');
  }

  return Invoice.create({
    studentId,
    title: resolvedTitle,
    monthOrTerm: period,
    month: period,
    items: cleanItems,
    baseAmount: base,
    discountAmount: Math.min(discount, base),
    totalAmount: total,
    paidAmount: 0,
    balance: total,
    status: total === 0 ? 'paid' : 'unpaid',
    dueDate: dueDate || null,
    notes: notes || '',
    invoiceNumber: await nextInvoiceNumber(),
  });
};

/**
 * Take a payment against an invoice. The balance check and update happen in one
 * database operation so two simultaneous receipts cannot overpay it.
 */
export const applyPayment = async ({
  invoiceId,
  amount,
  method,
  paymentMethod,
  reference,
  paymentDate,
  notes,
  userId,
  receivedBy,
  groupNumber,
}) => {
  const value = money(amount);
  if (!(value > 0)) throw new FinanceError('Amount must be above 0.');

  const resolvedMethod = paymentMethod || method || 'EVC Plus / Zaad / Sahal';

  const invoice = await Invoice.findOneAndUpdate(
    { _id: invoiceId, balance: { $gte: value } },
    [
      { $set: { paidAmount: { $round: [{ $add: ['$paidAmount', value] }, 2] } } },
      { $set: { balance: { $max: [0, { $round: [{ $subtract: ['$totalAmount', '$paidAmount'] }, 2] }] } } },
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
    method: resolvedMethod,
    paymentMethod: resolvedMethod,
    reference: reference || '',
    paymentDate: paymentDate || new Date(),
    receivedBy: receivedBy || '',
    notes: notes || '',
    recordedBy: userId || null,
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
    const itemTitle = inv.title || inv.items.map((i) => i.title).join(', ');
    const period = inv.monthOrTerm || inv.month;
    return {
      _id: inv._id,
      receiptNumber: last?.receiptNumber || inv.invoiceNumber,
      description: period && !itemTitle.includes(period) ? `${itemTitle} (${period})` : itemTitle,
      feeType: 'tuition',
      class: inv.studentId?.currentClass,
      academicYear: inv.studentId?.currentAcademicYear || null,
      amountDue: inv.totalAmount,
      amountPaid: inv.paidAmount,
      balance: inv.balance,
      status: overdue ? 'overdue' : inv.status,
      paymentMethod: last?.paymentMethod || last?.method || '',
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
  const methods = {
    cash: 'Cash',
    evc_plus: 'EVC Plus / Zaad / Sahal',
    zaad: 'EVC Plus / Zaad / Sahal',
    bank_transfer: 'Bank Transfer',
  };
  const done = new Set((await Invoice.distinct('legacyId')).map(String));
  let copied = 0;
  for (const old of await LegacyFeeRecord.find().lean()) {
    const total = money(old.amountDue);
    if (done.has(String(old._id)) || total <= 0 || !(await Student.exists({ _id: old.student }))) continue;
    const paid = Math.min(money(old.amountPaid), total);
    const period = new Date(old.createdAt || Date.now()).toISOString().slice(0, 7);
    const title = old.description || `${old.feeType || 'Tuition'} fee`;
    const invoice = await Invoice.create({
      studentId: old.student,
      invoiceNumber: await nextInvoiceNumber(),
      title,
      monthOrTerm: period,
      month: period,
      items: [{ title, amount: total }],
      baseAmount: total,
      discountAmount: 0,
      totalAmount: total,
      paidAmount: paid,
      balance: money(total - paid),
      status: paid >= total ? 'paid' : paid > 0 ? 'partial' : 'unpaid',
      dueDate: old.dueDate || null,
      issueDate: old.createdAt || new Date(),
      legacyId: old._id,
    });
    if (paid > 0) {
      const resolvedMethod = methods[old.paymentMethod] || 'Cash';
      await Payment.create({
        studentId: old.student,
        invoiceId: invoice._id,
        receiptNumber: old.receiptNumber,
        amount: paid,
        method: resolvedMethod,
        paymentMethod: resolvedMethod,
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
