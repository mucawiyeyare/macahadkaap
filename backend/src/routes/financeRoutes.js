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
import { FEE_FREQUENCIES, PAYMENT_METHODS, EXPENSE_CATEGORIES, money } from '../constants/finance.js';

const router = express.Router();
router.use(protect, authorizeFinance);

const isMonth = body('month').matches(/^\d{4}-(0[1-9]|1[0-2])$/).withMessage('Month must be YYYY-MM');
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
const teacherFields = { path: 'teacherId', select: 'employeeId user', populate: { path: 'user', select: 'fullName' } };
const byName = { path: 'recordedBy', select: 'fullName' };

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
    message: `Received $${payment.amount} by ${payment.method}. Remaining balance on ${invoice.invoiceNumber}: $${invoice.balance}.`,
    type: 'fee',
    targetRole: 'student',
    targetUser: student.user,
    createdBy: userId,
  });
};

// GET /api/institute/finance
router.get(
  '/',
  handle(async (_req, res) => {
    const [categories, invoices, payments, expenses, payrolls, students, teachers, classes] = await Promise.all([
      FeeCategory.find().sort({ name: 1 }),
      Invoice.find().populate(studentFields).sort({ createdAt: -1 }),
      Payment.find()
        .populate(studentFields)
        .populate(byName)
        .populate('invoiceId', 'invoiceNumber month items totalAmount balance')
        .sort({ paymentDate: -1, createdAt: -1 }),
      Expense.find().populate(byName).sort({ date: -1, createdAt: -1 }),
      Payroll.find().populate(teacherFields).populate(byName).sort({ paidDate: -1, createdAt: -1 }),
      // Pick-lists, so finance staff need no access to the academic endpoints.
      Student.find({ status: 'active' })
        .select('studentId currentClass user guardianName guardianPhone')
        .populate('user', 'fullName phone')
        .populate('currentClass', 'name'),
      Teacher.find().select('employeeId monthlySalary user status').populate('user', 'fullName'),
      ClassModel.find({ isActive: true }).select('name level').sort({ level: 1 }),
    ]);
    const sum = (list, key) => money(list.reduce((n, x) => n + x[key], 0));
    const totalIncome = sum(payments, 'amount');
    const totalExpenses = sum(expenses, 'amount');
    const totalPayroll = sum(payrolls.filter((p) => p.status === 'paid'), 'netSalary');
    res.json({
      categories,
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
const categoryRules = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('amount').isFloat({ min: 0 }).withMessage('Amount must be 0 or more'),
  body('frequency').isIn(FEE_FREQUENCIES).withMessage('Choose a frequency'),
];
const categoryData = ({ name, amount, frequency, description, isActive }) => ({
  name,
  amount: money(amount),
  frequency,
  description: description || '',
  isActive: isActive !== false,
});

router.post(
  '/fee-categories',
  categoryRules,
  validateRequest,
  handle(async (req, res) => res.status(201).json(await FeeCategory.create(categoryData(req.body))))
);
router.put(
  '/fee-categories/:id',
  categoryRules,
  validateRequest,
  handle(async (req, res) => {
    const item = await FeeCategory.findByIdAndUpdate(req.params.id, categoryData(req.body), {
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
    // Invoices keep their own copy of the title and amount, so history is unaffected.
    const item = await FeeCategory.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ message: 'Fee category not found.' });
    res.json({ message: 'Fee category deleted.' });
  })
);

// ---- Invoices: one student (studentId) or a whole Mustawa (classId)
router.post(
  '/invoices',
  [isMonth, body('items').isArray({ min: 1 }).withMessage('Add at least one fee item')],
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
      await createInvoice({ studentId: s._id, month, items, dueDate, notes });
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

// ---- Payments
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
      reference,
      paymentDate,
      notes,
      userId: req.user._id,
    });
    await notifyStudent(invoice.studentId, payment, invoice, req.user._id);
    res.status(201).json({ payment, invoice });
  })
);

router.post(
  '/direct-payment',
  [body('studentId').isMongoId().withMessage('Choose a student'), isMonth, isAmount, isMethod],
  validateRequest,
  handle(async (req, res) => {
    const { studentId, categoryId, month, amount, method, reference, paymentDate, notes } = req.body;
    if (!(await Student.exists({ _id: studentId }))) return res.status(404).json({ message: 'Student not found.' });
    const category = categoryId ? await FeeCategory.findById(categoryId) : null;
    if (categoryId && !category) return res.status(404).json({ message: 'Fee category not found.' });
    const title = category?.name || String(req.body.title || '').trim();
    if (!title) return res.status(400).json({ message: 'Choose a fee or enter a title.' });

    let invoice = await Invoice.findOne({ studentId, month, 'items.title': title });
    if (!invoice) {
      const fee = category?.amount || money(amount);
      // Check before creating, so a rejected payment leaves no stray bill behind.
      if (money(amount) > fee) return res.status(400).json({ message: `Amount exceeds the fee of $${fee}.` });
      invoice = await createInvoice({ studentId, month, items: [{ title, amount: fee }] });
    }
    const result = await applyPayment({
      invoiceId: invoice._id,
      amount,
      method,
      reference,
      paymentDate,
      notes,
      userId: req.user._id,
    });
    await notifyStudent(studentId, result.payment, result.invoice, req.user._id);
    res.status(201).json(result);
  })
);

// One visit, several fees (e.g. Dec, Feb and an exam fee) on one printed receipt.
// Each line is either an existing bill {invoiceId} or a fee for a month {categoryId, month}.
router.post(
  '/collect',
  [
    body('studentId').isMongoId().withMessage('Choose a student'),
    body('lines').isArray({ min: 1, max: 36 }).withMessage('Choose at least one fee'),
    isMethod,
  ],
  validateRequest,
  handle(async (req, res) => {
    const { studentId, lines, method, reference, paymentDate, notes } = req.body;
    if (!(await Student.exists({ _id: studentId }))) return res.status(404).json({ message: 'Student not found.' });

    // Check every line before writing anything, so one bad line records nothing.
    const plan = [];
    const seen = new Set();
    for (const line of lines) {
      let invoice = null;
      let category = null;
      let month = line.month;
      if (line.invoiceId) {
        invoice = await Invoice.findOne({ _id: line.invoiceId, studentId });
        if (!invoice) return res.status(404).json({ message: 'Bill not found.' });
        month = invoice.month;
      } else {
        category = await FeeCategory.findById(line.categoryId);
        if (!category) return res.status(404).json({ message: 'Fee not found.' });
        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return res.status(400).json({ message: 'Choose a month.' });
        invoice = await Invoice.findOne({ studentId, month, 'items.title': category.name });
      }
      const title = category?.name || invoice.items.map((i) => i.title).join(', ');
      const due = invoice ? invoice.balance : category.amount;
      const amount = money(line.amount);
      const key = invoice ? String(invoice._id) : `${category._id}|${month}`;
      if (seen.has(key)) return res.status(400).json({ message: `${title} (${month}) is listed twice.` });
      seen.add(key);
      if (due <= 0) return res.status(400).json({ message: `${title} (${month}) is already paid.` });
      if (!(amount > 0) || amount > due) {
        return res.status(400).json({ message: `${title} (${month}): enter an amount up to $${due}.` });
      }
      plan.push({ invoice, title, month, due, amount });
    }

    const payments = [];
    for (const p of plan) {
      const invoice =
        p.invoice ||
        (await createInvoice({ studentId, month: p.month, items: [{ title: p.title, amount: p.due }] }));
      const result = await applyPayment({
        invoiceId: invoice._id,
        amount: p.amount,
        method,
        reference,
        paymentDate,
        notes,
        userId: req.user._id,
        groupNumber: payments[0]?.receiptNumber,
      });
      payments.push(result.payment);
    }

    const total = money(plan.reduce((n, p) => n + p.amount, 0));
    const student = await Student.findById(studentId).select('user');
    await Announcement.create({
      title: `Fee Receipt ${payments[0].receiptNumber}`,
      message: `Received $${total} by ${method} for ${plan.map((p) => `${p.title} (${p.month})`).join(', ')}.`,
      type: 'fee',
      targetRole: 'student',
      targetUser: student.user,
      createdBy: req.user._id,
    });
    res.status(201).json({ groupNumber: payments[0].receiptNumber, payments, total });
  })
);

// ---- Expenses
router.post(
  '/expenses',
  [
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('category').isIn(EXPENSE_CATEGORIES).withMessage('Choose a category'),
    isAmount,
  ],
  validateRequest,
  handle(async (req, res) => {
    const { title, category, amount, date, notes } = req.body;
    const expense = await Expense.create({
      title,
      category,
      amount: money(amount),
      date: date || new Date(),
      notes,
      recordedBy: req.user._id,
    });
    res.status(201).json(expense);
  })
);
router.delete(
  '/expenses/:id',
  handle(async (req, res) => {
    if (!(await Expense.findByIdAndDelete(req.params.id))) return res.status(404).json({ message: 'Expense not found.' });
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
    const { teacherId, month, status } = req.body;
    if (!(await Teacher.exists({ _id: teacherId }))) return res.status(404).json({ message: 'Teacher not found.' });
    const baseSalary = money(req.body.baseSalary);
    const bonus = money(req.body.bonus);
    const deductions = money(req.body.deductions);
    const netSalary = money(baseSalary + bonus - deductions);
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
      paidDate: paid ? (month.length === 10 ? month : new Date()) : null,
      recordedBy: req.user._id,
    });
    res.status(201).json(record);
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
