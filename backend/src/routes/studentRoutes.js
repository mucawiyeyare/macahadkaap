import express from 'express';
import { body } from 'express-validator';
import User from '../models/User.js';
import Student from '../models/Student.js';
import PromotionRecord from '../models/PromotionRecord.js';
import Invoice from '../models/Invoice.js';
import Payment from '../models/Payment.js';
import Result from '../models/Result.js';
import Attendance from '../models/Attendance.js';
import { protect, authorize, getTeacherAssignedClassIds } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/errorHandler.js';
import { generateStudentId } from '../utils/idGenerator.js';
import { deleteStudentsByIds, getStudentDeleteImpact } from '../services/deleteService.js';

const router = express.Router();

// GET /api/students
router.get(
  '/',
  protect,
  authorize('admin', 'teacher'),
  asyncHandler(async (req, res) => {
    const { classId, academicYearId, status, search } = req.query;
    const filter = {};

    if (req.user.role === 'teacher') {
      const assignedClassIds = getTeacherAssignedClassIds(req.teacher);
      if (classId) {
        if (!assignedClassIds.includes(classId)) {
          return res.status(403).json({ message: 'You are not assigned to this Mustawa.' });
        }
        filter.currentClass = classId;
      } else {
        filter.currentClass = { $in: assignedClassIds };
      }
    } else if (classId && classId !== 'all') {
      filter.currentClass = classId;
    }

    if (academicYearId && academicYearId !== 'all') {
      filter.currentAcademicYear = academicYearId;
    }
    if (status && status !== 'all') {
      filter.status = status;
    }

    let students = await Student.find(filter)
      .populate('user', 'fullName email phone isActive lastLogin')
      .populate('currentClass', 'name code level isFinalClass tuitionFee')
      .populate('currentAcademicYear', 'name isCurrent status')
      .populate('academicHistory.class', 'name code')
      .populate('academicHistory.promotedToClass', 'name code')
      .populate('academicHistory.academicYear', 'name')
      .sort({ studentId: 1 });

    if (search) {
      const q = search.toLowerCase();
      students = students.filter(
        (s) =>
          s.studentId.toLowerCase().includes(q) ||
          s.user?.fullName?.toLowerCase().includes(q) ||
          s.user?.email?.toLowerCase().includes(q) ||
          s.guardianName?.toLowerCase().includes(q) ||
          s.guardianPhone?.toLowerCase().includes(q)
      );
    }

    res.json(students);
  })
);

// GET /api/students/me (Student personal profile & academic record)
router.get(
  '/me',
  protect,
  authorize('student'),
  asyncHandler(async (req, res) => {
    const student = await Student.findOne({ user: req.user._id })
      .populate('user', 'fullName email phone isActive lastLogin')
      .populate('currentClass', 'name code level isFinalClass tuitionFee')
      .populate('currentAcademicYear', 'name startDate endDate isCurrent status')
      .populate('academicHistory.class', 'name code level')
      .populate('academicHistory.promotedToClass', 'name code level')
      .populate('academicHistory.academicYear', 'name');

    if (!student) {
      return res.status(404).json({ message: 'Student profile not found.' });
    }

    const promotions = await PromotionRecord.find({ student: student._id })
      .populate('fromClass', 'name code')
      .populate('toClass', 'name code')
      .populate('academicYear', 'name')
      .sort({ executedAt: -1 });

    res.json({ student, promotions });
  })
);

// POST /api/students/bulk-delete (Admin deletes multiple students + accounts + linked records)
router.post(
  '/bulk-delete',
  protect,
  authorize('admin'),
  [body('studentIds').isArray({ min: 1 }).withMessage('Select at least one student to delete')],
  validateRequest,
  asyncHandler(async (req, res) => {
    const summary = await deleteStudentsByIds(req.body.studentIds);
    if (summary.deletedStudentsCount === 0) {
      return res.status(404).json({ message: 'No matching students found to delete.' });
    }
    res.json({
      message: `${summary.deletedStudentsCount} student(s) and all related records deleted successfully.`,
      summary,
    });
  })
);

// GET /api/students/:id/profile (Full in-page student detail profile)
router.get(
  '/:id/profile',
  protect,
  authorize('admin', 'teacher'),
  asyncHandler(async (req, res) => {
    const student = await Student.findById(req.params.id)
      .populate('user', 'fullName email phone isActive lastLogin')
      .populate('currentClass', 'name code level isFinalClass tuitionFee')
      .populate('currentAcademicYear', 'name isCurrent status')
      .populate('graduationYear', 'name')
      .populate('academicHistory.class', 'name code level')
      .populate('academicHistory.promotedToClass', 'name code level')
      .populate('academicHistory.academicYear', 'name');

    if (!student) {
      return res.status(404).json({ message: 'Student not found.' });
    }

    const [invoices, payments, results, attendance, promotions] = await Promise.all([
      Invoice.find({ studentId: student._id }).sort({ createdAt: -1 }),
      Payment.find({ studentId: student._id })
        .populate('invoiceId', 'invoiceNumber title month monthOrTerm')
        .populate('recordedBy', 'fullName')
        .sort({ paymentDate: -1, createdAt: -1 }),
      Result.find({ student: student._id })
        .populate('subject', 'name code')
        .populate('class', 'name')
        .populate('examination', 'title type examDate')
        .populate('academicYear', 'name')
        .sort({ createdAt: -1 })
        .limit(60),
      Attendance.find({ student: student._id })
        .populate('class', 'name')
        .sort({ date: -1 })
        .limit(90),
      PromotionRecord.find({ student: student._id })
        .populate('fromClass', 'name code')
        .populate('toClass', 'name code')
        .populate('academicYear', 'name')
        .sort({ executedAt: -1 }),
    ]);

    const totalBilled = invoices.reduce((s, i) => s + (Number(i.totalAmount) || 0), 0);
    const totalPaid = payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const totalBalance = invoices.reduce((s, i) => s + (Number(i.balance) || 0), 0);
    const unpaidCount = invoices.filter((i) => (i.balance || 0) > 0).length;

    const presentDays = attendance.filter((a) => a.status === 'present').length;
    const absentDays = attendance.filter((a) => a.status === 'absent').length;
    const lateDays = attendance.filter((a) => a.status === 'late').length;
    const excusedDays = attendance.filter((a) => a.status === 'excused').length;
    const attendanceTotal = attendance.length;
    const attendanceRate =
      attendanceTotal > 0 ? Number((((presentDays + lateDays) / attendanceTotal) * 100).toFixed(1)) : 0;

    const averagePercentage =
      results.length > 0
        ? Number((results.reduce((s, r) => s + (Number(r.percentage) || 0), 0) / results.length).toFixed(1))
        : 0;

    res.json({
      student,
      invoices,
      payments,
      results,
      attendance,
      promotions,
      stats: {
        totalBilled,
        totalPaid,
        totalBalance,
        unpaidCount,
        attendanceTotal,
        presentDays,
        absentDays,
        lateDays,
        excusedDays,
        attendanceRate,
        resultsCount: results.length,
        averagePercentage,
        promotionsCount: promotions.length,
      },
    });
  })
);

// GET /api/students/:id/delete-impact
router.get(
  '/:id/delete-impact',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const impact = await getStudentDeleteImpact(req.params.id);
    if (!impact) return res.status(404).json({ message: 'Student not found.' });
    res.json(impact);
  })
);

// GET /api/students/:id
router.get(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const student = await Student.findById(req.params.id)
      .populate('user', 'fullName email phone isActive lastLogin')
      .populate('currentClass', 'name code level isFinalClass tuitionFee')
      .populate('currentAcademicYear', 'name isCurrent status')
      .populate('academicHistory.class', 'name code')
      .populate('academicHistory.promotedToClass', 'name code')
      .populate('academicHistory.academicYear', 'name');

    if (!student) return res.status(404).json({ message: 'Student not found.' });

    if (req.user.role === 'student' && student.user?._id?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    if (req.user.role === 'teacher') {
      const assignedClassIds = getTeacherAssignedClassIds(req.teacher);
      if (!assignedClassIds.includes(student.currentClass?._id?.toString())) {
        return res.status(403).json({ message: 'Student is not in your assigned Mustawas.' });
      }
    }

    const promotions = await PromotionRecord.find({ student: student._id })
      .populate('fromClass', 'name code')
      .populate('toClass', 'name code')
      .populate('academicYear', 'name')
      .sort({ executedAt: -1 });

    res.json({ student, promotions });
  })
);

// POST /api/students (Admin creates student + user account + unique ID)
router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('fullName').trim().notEmpty().withMessage('Full name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('password')
      .optional()
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters'),
    body('guardianName').trim().notEmpty().withMessage('Guardian name is required'),
    body('guardianPhone').trim().notEmpty().withMessage('Guardian phone is required'),
    body('currentClass').notEmpty().withMessage('Class is required'),
    body('currentAcademicYear').notEmpty().withMessage('Academic year is required'),
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    const {
      fullName,
      email,
      password,
      phone,
      gender,
      dateOfBirth,
      guardianName,
      guardianPhone,
      address,
      currentClass,
      currentAcademicYear,
    } = req.body;

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return res.status(409).json({ message: 'A user with this email already exists.' });
    }

    const user = await User.create({
      fullName,
      email: email.toLowerCase().trim(),
      password: password || 'Password123!',
      role: 'student',
      phone: phone || guardianPhone,
    });

    try {
      const studentId = await generateStudentId();
      const student = await Student.create({
        user: user._id,
        studentId,
        gender: gender || 'male',
        dateOfBirth: dateOfBirth || null,
        guardianName,
        guardianPhone,
        address: address || '',
        currentClass,
        currentAcademicYear,
        academicHistory: [
          {
            academicYear: currentAcademicYear,
            class: currentClass,
            outcome: 'enrolled',
            recordedAt: new Date(),
          },
        ],
      });

      const populated = await Student.findById(student._id)
        .populate('user', 'fullName email phone isActive')
        .populate('currentClass', 'name code level isFinalClass')
        .populate('currentAcademicYear', 'name isCurrent status');

      res.status(201).json(populated);
    } catch (err) {
      await User.findByIdAndDelete(user._id);
      throw err;
    }
  })
);

// PUT /api/students/:id
router.put(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json({ message: 'Student not found.' });

    const {
      fullName,
      email,
      phone,
      isActive,
      gender,
      dateOfBirth,
      guardianName,
      guardianPhone,
      address,
      currentClass,
      currentAcademicYear,
      status,
    } = req.body;

    const user = await User.findById(student.user);
    if (user) {
      if (fullName !== undefined) user.fullName = fullName;
      if (email !== undefined) user.email = email.toLowerCase().trim();
      if (phone !== undefined) user.phone = phone;
      if (isActive !== undefined) user.isActive = Boolean(isActive);
      await user.save();
    }

    if (gender !== undefined) student.gender = gender;
    if (dateOfBirth !== undefined) student.dateOfBirth = dateOfBirth || null;
    if (guardianName !== undefined) student.guardianName = guardianName;
    if (guardianPhone !== undefined) student.guardianPhone = guardianPhone;
    if (address !== undefined) student.address = address;
    if (currentClass !== undefined) student.currentClass = currentClass;
    if (currentAcademicYear !== undefined) student.currentAcademicYear = currentAcademicYear;
    if (status !== undefined) student.status = status;

    await student.save();

    const populated = await Student.findById(student._id)
      .populate('user', 'fullName email phone isActive')
      .populate('currentClass', 'name code level isFinalClass')
      .populate('currentAcademicYear', 'name isCurrent status');

    res.json(populated);
  })
);

// DELETE /api/students/:id
router.delete(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const student = await Student.findById(req.params.id).populate('user', 'fullName');
    if (!student) return res.status(404).json({ message: 'Student not found.' });

    const summary = await deleteStudentsByIds([student._id]);

    res.json({
      message: `Student ${student.user?.fullName || student.studentId} and related academic records deleted successfully.`,
      summary,
    });
  })
);

export default router;
