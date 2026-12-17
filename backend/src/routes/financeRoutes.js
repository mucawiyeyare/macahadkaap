import express from 'express';
import { body } from 'express-validator';
import FeeCategory from '../models/FeeCategory.js';
import Invoice from '../models/Invoice.js';
import Payment from '../models/Payment.js';
import Expense from '../models/Expense.js';
import Payroll from '../models/Payroll.js';
import Student from '../models/Student.js';
import Teacher from '../models/Teacher.js';
import ClassModel from '../models/Class.js';
import Announcement from '../models/Announcement.js';
import { protect, authorizeFinance } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/errorHandler.js';
import { createInvoice, applyPayment } from '../services/financeService.js';
import {
  FEE_FREQUENCIES,
  PAYMENT_METHODS,
  EXPENSE_CATEGORIES,
  DEFAULT_FEE_CATEGORIES,
  money,
} from '../constants/finance.js';

const router = express.Router();
router.use(protect, authorizeFinance);

const isAmount = body('amount').isFloat({ gt: 0 }).withMessage('Amount must be above 0');
const isMethod = body('method').isIn(PAYMENT_METHODS).withMessage('Choose a payment method');

const studentFields = {
  path: 'studentId',
  select: 'studentId currentClass user guardianName guardianPhone',
  populate: [
    { path: 'user', select: 'fullName phone' },
    { path: 'currentClass', select: 'name' },
  ],
};
const teacherFields = {
  path: 'teacherId',
  select: 'employeeId monthlySalary user',
  populate: { path: 'user', select: 'fullName' },
};
const byName = { path: 'recordedBy', select: 'fullName' };
const invoiceSummaryFields = 'invoiceNumber title month monthOrTerm items baseAmount discountAmount totalAmount paidAmount balance status';

// Service errors carry their own HTTP status.
const handle = (fn) =>
  asyncHandler(async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      if (err.status) return res.status(err.status).json({ message: err.message });
      if (err.code === 11000) return res.status(409).json({ message: 'That name or number already exists.' });
      throw err;
    }
  });

const notifyStudent = async (studentId, payment, invoice, userId) => {
  const student = await Student.findById(studentId).select('user');
  if (!student?.user) return;
  await Announcement.create({
    title: `Fee Receipt ${payment.receiptNumber}`,
    message: `Received $${payment.amount} by ${payment.paymentMethod || payment.method}. Remaining balance on ${invoice.invoiceNumber}: $${invoice.balance}.`,
    type: 'fee',
    targetRole: 'student',
    targetUser: student.user,
    createdBy: userId,
  });
};

// Normalize legacy invoices/payments so the frontend always has consistent fields.
const normalizeInvoice = (inv) => {
  const obj = inv.toObject ? inv.toObject() : { ...inv };
  const period = obj.monthOrTerm || obj.month || '';
  const title = obj.title || (obj.items || []).map((i) => i.title).join(', ') || `Fiiga (${period})`;
  const baseAmount = obj.baseAmount > 0 ? obj.baseAmount : money((obj.totalAmount || 0) + (obj.discountAmount || 0));
  return {
    ...obj,
    title,
    monthOrTerm: period,
    month: period,
    baseAmount,
    discountAmount: obj.discountAmount || 0,
  };
};

const normalizePayment = (pay) => {
  const obj = pay.toObject ? pay.toObject() : { ...pay };
  const paymentMethod = obj.paymentMethod || obj.method || 'Cash';
  const receivedBy = obj.receivedBy || obj.recordedBy?.fullName || 'Admin';
  const invoiceId = obj.invoiceId && typeof obj.invoiceId === 'object' ? normalizeInvoice(obj.invoiceId) : obj.invoiceId;
  return {
    ...obj,
    method: paymentMethod,
    paymentMethod,
    receivedBy,
    invoiceId,
  };
};

// GET /api/institute/finance (and /api/finance)
router.get(
  '/',
  handle(async (_req, res) => {
    // Auto-seed default fee categories if none exist.
    const existingCategoryCount = await FeeCategory.countDocuments();
    if (existingCategoryCount === 0) {
      await FeeCategory.insertMany(DEFAULT_FEE_CATEGORIES);
    }

    const [feeCategories, rawInvoices, rawPayments, expenses, payrolls, students, teachers, classes] = await Promise.all([
      FeeCategory.find().sort({ createdAt: 1, name: 1 }),
      Invoice.find().populate(studentFields).sort({ createdAt: -1 }),
      Payment.find()
        .populate(studentFields)
        .populate(byName)
        .populate('invoiceId', invoiceSummaryFields)
        .sort({ paymentDate: -1, createdAt: -1 }),
      Expense.find().populate(byName).sort({ date: -1, createdAt: -1 }),
      Payroll.find().populate(teacherFields).populate(byName).sort({ paidDate: -1, createdAt: -1 }),
      Student.find({ status: 'active' })
        .select('studentId currentClass user guardianName guardianPhone discountType discountValue discountReason')
        .populate('user', 'fullName phone')
        .populate('currentClass', 'name'),
      Teacher.find().select('employeeId monthlySalary user status').populate('user', 'fullName'),
      ClassModel.find({ isActive: true }).select('name level').sort({ level: 1 }),
    ]);

    const invoices = rawInvoices.map(normalizeInvoice);
    const payments = rawPayments.map(normalizePayment);

    const sum = (list, key) => money(list.reduce((n, x) => n + (Number(x[key]) || 0), 0));
    const totalIncome = sum(payments, 'amount');
    const totalExpenses = sum(expenses, 'amount');
    const totalPayroll = sum(payrolls.filter((p) => p.status === 'paid'), 'netSalary');

    res.json({
      feeCategories,
      categories: feeCategories,
      invoices,
      payments,
      expenses,
      payrolls,
      students,
      teachers,
      classes,
      summary: {
        totalIncome,
        totalExpenses,
        totalPayroll,
        netSurplus: money(totalIncome - totalExpenses - totalPayroll),
        outstanding: sum(invoices, 'balance'),
      },
    });
  })
);

// ---- Fee categories
const categoryCreateRules = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('amount').isFloat({ min: 0 }).withMessage('Amount must be 0 or more'),
  body('frequency').optional().isIn(FEE_FREQUENCIES).withMessage('Choose a frequency'),
];

router.post(
  '/fee-categories',
  categoryCreateRules,
  validateRequest,
  handle(async (req, res) => {
    const { name, amount, frequency = 'monthly', description = '', isActive = true } = req.body;
    const item = await FeeCategory.create({
      name: String(name).trim(),
      amount: money(amount),
      frequency,
      description: String(description || '').trim(),
      isActive: isActive !== false,
    });
    res.status(201).json(item);
  })
);

router.put(
  '/fee-categories/:id',
  [
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
    body('amount').optional().isFloat({ min: 0 }).withMessage('Amount must be 0 or more'),
    body('frequency').optional().isIn(FEE_FREQUENCIES).withMessage('Choose a frequency'),
  ],
  validateRequest,
  handle(async (req, res) => {
    const updates = {};
    if (req.body.name !== undefined) updates.name = String(req.body.name).trim();
    if (req.body.amount !== undefined) updates.amount = money(req.body.amount);
    if (req.body.frequency !== undefined) updates.frequency = req.body.frequency;
    if (req.body.description !== undefined) updates.description = String(req.body.description || '').trim();
    if (req.body.isActive !== undefined) updates.isActive = Boolean(req.body.isActive);

    const item = await FeeCategory.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!item) return res.status(404).json({ message: 'Fee category not found.' });
    res.json(item);
  })
);

router.delete(
  '/fee-categories/:id',
  handle(async (req, res) => {
    const item = await FeeCategory.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ message: 'Fee category not found.' });
    res.json({ message: 'Fee category deleted.' });
  })
);

// ---- Student Standing Discounts (auto-applied on payment)
router.put(
  '/student-discount/:studentId',
  [
    body('discountType').isIn(['none', 'fixed', 'percent']).withMessage('Choose a discount type'),
    body('discountValue').isFloat({ min: 0 }).withMessage('Discount value must be 0 or more'),
  ],
  validateRequest,
  handle(async (req, res) => {
    const { discountType, discountValue, discountReason = '' } = req.body;
    const val = money(discountValue);
    if (discountType === 'percent' && val > 100) {
      return res.status(400).json({ message: 'Percentage discount cannot exceed 100%.' });
    }
    const effectiveType = val <= 0 ? 'none' : discountType;
    const student = await Student.findByIdAndUpdate(
      req.params.studentId,
      {
        discountType: effectiveType,
        discountValue: effectiveType === 'none' ? 0 : val,
        discountReason: effectiveType === 'none' ? '' : String(discountReason || '').trim(),
      },
      { new: true }
    )
      .select('studentId currentClass user guardianName guardianPhone discountType discountValue discountReason')
      .populate('user', 'fullName phone')
      .populate('currentClass', 'name');

    if (!student) return res.status(404).json({ message: 'Student not found.' });
    res.json(student);
  })
);

router.delete(
  '/student-discount/:studentId',
  handle(async (req, res) => {
    const student = await Student.findByIdAndUpdate(
      req.params.studentId,
      { discountType: 'none', discountValue: 0, discountReason: '' },
      { new: true }
    );
    if (!student) return res.status(404).json({ message: 'Student not found.' });
    res.json({ message: 'Student discount removed.' });
  })
);

// ---- Direct Student Payment & Receipt (Core flow)
router.post(
  '/direct-payment',
  [
    body('studentId').isMongoId().withMessage('Choose a student'),
    isAmount,
    body('discountAmount').optional().isFloat({ min: 0 }).withMessage('Discount must be 0 or more'),
  ],
  validateRequest,
  handle(async (req, res) => {
    const {
      studentId,
      invoiceId,
      feeType = 'monthly',
      title,
      monthOrTerm,
      month,
      baseAmount,
      amount,
      discountAmount = 0,
      paymentMethod,
      method,
      paymentDate,
      notes,
    } = req.body;

    if (!(await Student.exists({ _id: studentId }))) {
      return res.status(404).json({ message: 'Student not found.' });
    }

    const resolvedMethod = paymentMethod || method || 'EVC Plus / Zaad / Sahal';
    if (!PAYMENT_METHODS.includes(resolvedMethod)) {
      return res.status(400).json({ message: 'Invalid payment method.' });
    }

    const payAmount = money(amount);
    const discount = Math.max(0, money(discountAmount));
    const period = String(monthOrTerm || month || new Date().toISOString().slice(0, 7)).trim();
    const resolvedTitle =
      String(title || '').trim() ||
      (feeType === 'exam' ? `Fiiga Imtixaanka (${period})` : `Fiiga Bisha (${period})`);

    let invoice = null;
    if (invoiceId) {
      invoice = await Invoice.findOne({ _id: invoiceId, studentId });
      if (!invoice) return res.status(404).json({ message: 'Invoice not found.' });

      // Apply updated discount if provided and invoice still has room
      const invBase = invoice.baseAmount > 0 ? invoice.baseAmount : money(invoice.totalAmount + (invoice.discountAmount || 0));
      if (discount !== (invoice.discountAmount || 0) && discount <= invBase) {
        const nextTotal = Math.max(0, money(invBase - discount));
        const nextBalance = Math.max(0, money(nextTotal - invoice.paidAmount));
        if (payAmount <= nextBalance) {
          invoice.baseAmount = invBase;
          invoice.discountAmount = discount;
          invoice.totalAmount = nextTotal;
          invoice.balance = nextBalance;
          invoice.status = nextBalance === 0 ? 'paid' : invoice.paidAmount > 0 ? 'partial' : 'unpaid';
          await invoice.save();
        }
      }
    } else {
      // Check if an open invoice already exists for this student & period
      invoice = await Invoice.findOne({
        studentId,
        $or: [{ monthOrTerm: period }, { month: period }],
      });

      if (invoice && invoice.balance <= 0) {
        return res.status(400).json({ message: `Biilka (${period}) horey ayaa loo wada bixiyay.` });
      }

      if (!invoice) {
        const standardBase = baseAmount !== undefined && baseAmount !== null && Number(baseAmount) > 0
          ? money(baseAmount)
          : money(payAmount + discount);
        const cappedDiscount = Math.min(discount, standardBase);
        const totalDue = Math.max(0, money(standardBase - cappedDiscount));
        if (payAmount > totalDue) {
          return res.status(400).json({ message: `Lacagta la bixinayo ($${payAmount}) kama badnaan karto haraaga ($${totalDue}).` });
        }
        invoice = await createInvoice({
          studentId,
          title: resolvedTitle,
          monthOrTerm: period,
          baseAmount: standardBase,
          discountAmount: cappedDiscount,
          notes,
        });
      }
    }

    const result = await applyPayment({
      invoiceId: invoice._id,
      amount: payAmount,
      paymentMethod: resolvedMethod,
      method: resolvedMethod,
      paymentDate: paymentDate || new Date(),
      notes,
      userId: req.user._id,
      receivedBy: req.user.fullName,
    });

    await notifyStudent(studentId, result.payment, result.invoice, req.user._id);

    const populatedPayment = await Payment.findById(result.payment._id)
      .populate(studentFields)
      .populate(byName)
      .populate('invoiceId', invoiceSummaryFields);

    const populatedInvoice = await Invoice.findById(result.invoice._id).populate(studentFields);

    res.status(201).json({
      payment: normalizePayment(populatedPayment),
      invoice: normalizeInvoice(populatedInvoice),
    });
  })
);

// ---- Legacy Invoices & Payments endpoints (kept for compatibility)
router.post(
  '/invoices',
  [body('month').notEmpty().withMessage('Period is required'), body('items').isArray({ min: 1 }).withMessage('Add at least one fee item')],
  validateRequest,
  handle(async (req, res) => {
    const { studentId, classId, month, items, dueDate, notes } = req.body;
    if (!studentId && !classId) return res.status(400).json({ message: 'Choose a student or a Mustawa.' });
    const students = await Student.find(
      studentId ? { _id: studentId } : { currentClass: classId, status: 'active' }
    ).select('_id');
    if (!students.length) return res.status(404).json({ message: 'No active students found.' });

    const titles = items.map((i) => String(i.title || '').trim());
    const existing = await Invoice.find({
      month,
      studentId: { $in: students.map((s) => s._id) },
      'items.title': { $in: titles },
    }).select('studentId');
    const billed = new Set(existing.map((i) => String(i.studentId)));

    let created = 0;
    for (const s of students) {
      if (billed.has(String(s._id))) continue;
      await createInvoice({ studentId: s._id, month, monthOrTerm: month, items, dueDate, notes });
      created += 1;
    }
    if (!created) return res.status(409).json({ message: `Already billed for ${month}.` });
    res.status(201).json({
      message: `Created ${created} invoice(s)${billed.size ? `, skipped ${billed.size} already billed` : ''}.`,
      created,
      skipped: billed.size,
    });
  })
);

router.post(
  '/payments',
  [body('invoiceId').isMongoId().withMessage('Choose an invoice'), isAmount, isMethod],
  validateRequest,
  handle(async (req, res) => {
    const { invoiceId, amount, method, reference, paymentDate, notes } = req.body;
    const { invoice, payment } = await applyPayment({
      invoiceId,
      amount,
      method,
      paymentMethod: method,
      reference,
      paymentDate,
      notes,
      userId: req.user._id,
      receivedBy: req.user.fullName,
    });
    await notifyStudent(invoice.studentId, payment, invoice, req.user._id);
    res.status(201).json({ payment, invoice });
  })
);

// ---- Expenses
router.post(
  '/expenses',
  [
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('category').optional().isIn(EXPENSE_CATEGORIES).withMessage('Choose a category'),
    isAmount,
  ],
  validateRequest,
  handle(async (req, res) => {
    const { title, category = 'Other', amount, date, paidTo, notes = '' } = req.body;
    const expense = await Expense.create({
      title: String(title).trim(),
      category,
      amount: money(amount),
      date: date || new Date(),
      paidTo: String(paidTo || '').trim() || req.user.fullName,
      notes: String(notes || '').trim(),
      recordedBy: req.user._id,
    });
    const populated = await Expense.findById(expense._id).populate(byName);
    res.status(201).json(populated);
  })
);

router.delete(
  '/expenses/:id',
  handle(async (req, res) => {
    if (!(await Expense.findByIdAndDelete(req.params.id))) {
      return res.status(404).json({ message: 'Expense not found.' });
    }
    res.json({ message: 'Expense deleted.' });
  })
);

// ---- Payroll
router.post(
  '/payroll',
  [
    body('teacherId').isMongoId().withMessage('Choose a teacher'),
    body('month').matches(/^\d{4}-(0[1-9]|1[0-2])(-\d{2})?$/).withMessage('Date is required'),
    body('baseSalary').isFloat({ min: 0 }).withMessage('Base salary must be 0 or more'),
    body('bonus').optional().isFloat({ min: 0 }).withMessage('Bonus must be 0 or more'),
    body('deductions').optional().isFloat({ min: 0 }).withMessage('Deductions must be 0 or more'),
  ],
  validateRequest,
  handle(async (req, res) => {
    const { teacherId, month, status, notes = '' } = req.body;
    if (!(await Teacher.exists({ _id: teacherId }))) {
      return res.status(404).json({ message: 'Teacher not found.' });
    }
    const baseSalary = money(req.body.baseSalary);
    const bonus = money(req.body.bonus || 0);
    const deductions = money(req.body.deductions || 0);
    const netSalary = Math.max(0, money(baseSalary + bonus - deductions));
    if (netSalary <= 0) return res.status(400).json({ message: 'Net salary must be above 0.' });
    const paid = status !== 'pending';
    const record = await Payroll.create({
      teacherId,
      month,
      baseSalary,
      bonus,
      deductions,
      netSalary,
      status: paid ? 'paid' : 'pending',
      paidDate: paid ? (month.length === 10 ? new Date(month) : new Date()) : null,
      notes: String(notes || '').trim(),
      recordedBy: req.user._id,
    });
    const populated = await Payroll.findById(record._id).populate(teacherFields).populate(byName);
    res.status(201).json(populated);
  })
);

router.delete(
  '/payroll/:id',
  handle(async (req, res) => {
    if (!(await Payroll.findByIdAndDelete(req.params.id))) {
      return res.status(404).json({ message: 'Payroll record not found.' });
    }
    res.json({ message: 'Payroll record deleted.' });
  })
);

export default router;
