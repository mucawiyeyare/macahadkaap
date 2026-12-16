import express from 'express';
import { body } from 'express-validator';
import User from '../models/User.js';
import Teacher from '../models/Teacher.js';
import Student from '../models/Student.js';
import { protect, authorize } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/errorHandler.js';
import { generateTeacherId } from '../utils/idGenerator.js';

const router = express.Router();

// GET /api/teachers/my-assignments (Teacher portal)
router.get(
  '/my-assignments',
  protect,
  authorize('teacher'),
  asyncHandler(async (req, res) => {
    const teacher = await Teacher.findOne({ user: req.user._id })
      .populate('user', 'fullName email phone')
      .populate('assignments.class', 'name code level isFinalClass')
      .populate('assignments.subject', 'name code creditHours')
      .populate('assignments.academicYear', 'name isCurrent status');

    if (!teacher) {
      return res.status(404).json({ message: 'Teacher profile not found.' });
    }

    const classIds = [
      ...new Set(teacher.assignments.map((a) => a.class?._id?.toString()).filter(Boolean)),
    ];

    const counts = await Student.aggregate([
      { $match: { status: 'active', currentClass: { $ne: null } } },
      { $group: { _id: '$currentClass', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.filter((c) => c._id).map((c) => [c._id.toString(), c.count]));

    const assignmentsWithCounts = teacher.assignments.map((a) => ({
      _id: a._id,
      class: a.class,
      subject: a.subject,
      academicYear: a.academicYear,
      studentCount: countMap.get(a.class?._id?.toString()) || 0,
    }));

    res.json({
      teacher,
      assignedClassCount: classIds.length,
      assignments: assignmentsWithCounts,
    });
  })
);

// GET /api/teachers (Admin)
router.get(
  '/',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const { search, status } = req.query;
    const filter = {};
    if (status && status !== 'all') filter.status = status;

    let teachers = await Teacher.find(filter)
      .populate('user', 'fullName email phone isActive lastLogin')
      .populate('assignments.class', 'name code level')
      .populate('assignments.subject', 'name code')
      .populate('assignments.academicYear', 'name isCurrent')
      .sort({ employeeId: 1 });

    if (search) {
      const q = search.toLowerCase();
      teachers = teachers.filter(
        (t) =>
          t.employeeId.toLowerCase().includes(q) ||
          t.user?.fullName?.toLowerCase().includes(q) ||
          t.user?.email?.toLowerCase().includes(q) ||
          t.specialization?.toLowerCase().includes(q)
      );
    }

    res.json(teachers);
  })
);

// POST /api/teachers (Admin)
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
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    const {
      fullName,
      email,
      password,
      phone,
      gender,
      qualification,
      specialization,
      address,
      assignments,
    } = req.body;

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'A user with this email already exists.' });
    }

    const user = await User.create({
      fullName,
      email: email.toLowerCase().trim(),
      password: password || 'Password123!',
      role: 'teacher',
      phone: phone || '',
    });

    try {
      const employeeId = await generateTeacherId();
      const teacher = await Teacher.create({
        user: user._id,
        employeeId,
        gender: gender || 'male',
        qualification: qualification || '',
        specialization: specialization || '',
        monthlySalary: Math.max(0, Number(req.body.monthlySalary) || 0),
        address: address || '',
        assignments: Array.isArray(assignments) ? assignments : [],
      });

      const populated = await Teacher.findById(teacher._id)
        .populate('user', 'fullName email phone isActive')
        .populate('assignments.class', 'name code level')
        .populate('assignments.subject', 'name code')
        .populate('assignments.academicYear', 'name isCurrent');

      res.status(201).json(populated);
    } catch (err) {
      await User.findByIdAndDelete(user._id);
      throw err;
    }
  })
);

// PUT /api/teachers/:id (Admin)
router.put(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const teacher = await Teacher.findById(req.params.id);
    if (!teacher) return res.status(404).json({ message: 'Teacher not found.' });

    const {
      fullName,
      email,
      phone,
      isActive,
      gender,
      qualification,
      specialization,
      address,
      status,
      assignments,
    } = req.body;

    const user = await User.findById(teacher.user);
    if (user) {
      if (fullName !== undefined) user.fullName = fullName;
      if (email !== undefined) user.email = email.toLowerCase().trim();
      if (phone !== undefined) user.phone = phone;
      if (isActive !== undefined) user.isActive = Boolean(isActive);
      await user.save();
    }

    if (gender !== undefined) teacher.gender = gender;
    if (qualification !== undefined) teacher.qualification = qualification;
    if (specialization !== undefined) teacher.specialization = specialization;
    if (req.body.monthlySalary !== undefined) teacher.monthlySalary = Math.max(0, Number(req.body.monthlySalary) || 0);
    if (address !== undefined) teacher.address = address;
    if (status !== undefined) teacher.status = status;
    if (Array.isArray(assignments)) teacher.assignments = assignments;

    await teacher.save();

    const populated = await Teacher.findById(teacher._id)
      .populate('user', 'fullName email phone isActive')
      .populate('assignments.class', 'name code level')
      .populate('assignments.subject', 'name code')
      .populate('assignments.academicYear', 'name isCurrent');

    res.json(populated);
  })
);

// PUT /api/teachers/:id/assignments (Admin assigns classes & subjects)
router.put(
  '/:id/assignments',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const teacher = await Teacher.findById(req.params.id);
    if (!teacher) return res.status(404).json({ message: 'Teacher not found.' });

    const { assignments } = req.body;
    if (!Array.isArray(assignments)) {
      return res.status(400).json({ message: 'Assignments must be an array.' });
    }

    // Deduplicate assignments by class+subject+academicYear
    const seen = new Set();
    const cleaned = [];
    for (const a of assignments) {
      if (!a.class || !a.subject || !a.academicYear) continue;
      const key = `${a.class}_${a.subject}_${a.academicYear}`;
      if (!seen.has(key)) {
        seen.add(key);
        cleaned.push({ class: a.class, subject: a.subject, academicYear: a.academicYear });
      }
    }

    teacher.assignments = cleaned;
    await teacher.save();

    const populated = await Teacher.findById(teacher._id)
      .populate('user', 'fullName email phone isActive')
      .populate('assignments.class', 'name code level')
      .populate('assignments.subject', 'name code')
      .populate('assignments.academicYear', 'name isCurrent');

    res.json(populated);
  })
);

// DELETE /api/teachers/:id (Admin)
router.delete(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const teacher = await Teacher.findById(req.params.id);
    if (!teacher) return res.status(404).json({ message: 'Teacher not found.' });

    await Promise.all([
      User.findByIdAndDelete(teacher.user),
      Teacher.findByIdAndDelete(teacher._id),
    ]);

    res.json({ message: 'Teacher deleted successfully.' });
  })
);

export default router;
