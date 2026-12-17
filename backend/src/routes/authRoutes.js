import express from 'express';
import jwt from 'jsonwebtoken';
import { body } from 'express-validator';
import User from '../models/User.js';
import Teacher from '../models/Teacher.js';
import Student from '../models/Student.js';
import Institute from '../models/Institute.js';
import { runUnscoped, runWithTenant } from '../tenant/context.js';
import { protect, authorize } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/errorHandler.js';

const router = express.Router();

const signToken = (userId) =>
  jwt.sign(
    { id: userId },
    process.env.JWT_SECRET || 'machadkaab_ims_jwt_secret_key_2026_secure',
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );

// POST /api/auth/login
router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Please enter a valid email address'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const user = await runUnscoped(() => User.findOne({ email: email.toLowerCase().trim() }).select('+password'));

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Your account is deactivated. Please contact Admin.' });
    }

    let institute = null;
    if (user.role !== 'super_admin') {
      institute = await Institute.findById(user.institute);
      if (!institute?.isActive) {
        return res.status(403).json({ message: 'Your institute is not active. Contact the system owner.' });
      }
    }

    user.lastLogin = new Date();
    await runUnscoped(() => user.save({ validateBeforeSave: false }));

    let profile = null;
    if (user.role === 'teacher') {
      profile = await runWithTenant(institute, () =>
        Teacher.findOne({ user: user._id })
          .populate('assignments.class', 'name code level isFinalClass')
          .populate('assignments.subject', 'name code')
          .populate('assignments.academicYear', 'name isCurrent')
      );
    } else if (user.role === 'student') {
      profile = await runWithTenant(institute, () =>
        Student.findOne({ user: user._id })
          .populate('currentClass', 'name code level isFinalClass tuitionFee')
          .populate('currentAcademicYear', 'name isCurrent status')
      );
    }

    const token = signToken(user._id);

    res.json({
      token,
      user: { ...user.toSafeJSON(), institute },
      profile,
    });
  })
);

// GET /api/auth/me
router.get(
  '/me',
  protect,
  asyncHandler(async (req, res) => {
    const profile =
      req.user.role === 'teacher'
        ? req.teacher
        : req.user.role === 'student'
        ? req.student
        : null;

    res.json({
      user: { ...req.user.toSafeJSON(), institute: req.institute || null },
      profile,
    });
  })
);

// PUT /api/auth/profile
router.put(
  '/profile',
  protect,
  [body('fullName').optional().trim().notEmpty().withMessage('Full name cannot be empty')],
  validateRequest,
  asyncHandler(async (req, res) => {
    const { fullName, phone } = req.body;
    if (fullName !== undefined) req.user.fullName = fullName.trim();
    if (phone !== undefined) req.user.phone = phone.trim();
    await (req.institute ? req.user.save() : runUnscoped(() => req.user.save()));
    res.json({
      message: 'Profile updated successfully',
      user: { ...req.user.toSafeJSON(), institute: req.institute || null },
    });
  })
);

// PUT /api/auth/change-password
router.put(
  '/change-password',
  protect,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword')
      .isLength({ min: 6 })
      .withMessage('New password must be at least 6 characters'),
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    // Scoped by the signed-in user's own id, so safe without an institute filter.
    const user = await runUnscoped(() => User.findById(req.user._id).select('+password'));
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }
    user.password = newPassword;
    await runUnscoped(() => user.save());
    res.json({ message: 'Password updated successfully.' });
  })
);

// GET /api/auth/users (Admin only — System Users Management)
router.get(
  '/users',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const { role, search, status } = req.query;
    const filter = {};
    if (role && role !== 'all') filter.role = role;
    if (status === 'active') filter.isActive = true;
    if (status === 'inactive') filter.isActive = false;
    if (search) {
      filter.$or = [
        { fullName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
      ];
    }
    const users = await User.find(filter).sort({ createdAt: -1 });
    res.json(users);
  })
);

// POST /api/auth/users (Admin creates new Admin user)
router.post(
  '/users',
  protect,
  authorize('admin'),
  [
    body('fullName').trim().notEmpty().withMessage('Full name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('role').optional().isIn(['admin', 'accountant']).withMessage('Use Students or Teachers pages for student/teacher creation'),
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    const { fullName, email, password, phone, role } = req.body;
    const user = await User.create({
      fullName,
      email: email.toLowerCase().trim(),
      password,
      role: role === 'accountant' ? 'accountant' : 'admin',
      phone: phone || '',
    });
    res.status(201).json(user.toSafeJSON());
  })
);

// PUT /api/auth/users/:id  (change a user's details; staff can also switch role)
router.put(
  '/users/:id',
  protect,
  authorize('admin'),
  [
    body('fullName').trim().notEmpty().withMessage('Full name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('role').optional().isIn(['admin', 'accountant', 'teacher', 'student']).withMessage('Unknown role'),
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    const { fullName, email, phone, role } = req.body;

    if (role && role !== user.role) {
      // Teachers and students carry their own records, so their role is fixed.
      const staff = ['admin', 'accountant'];
      if (!staff.includes(user.role) || !staff.includes(role)) {
        return res.status(400).json({ message: 'Only Admin and Accountant roles can be switched.' });
      }
      if (user._id.equals(req.user._id)) {
        return res.status(400).json({ message: 'You cannot change your own role.' });
      }
      user.role = role;
    }
    user.fullName = fullName.trim();
    user.email = email.toLowerCase().trim();
    if (phone !== undefined) user.phone = String(phone).trim();
    await user.save();
    res.json(user.toSafeJSON());
  })
);

// PUT /api/auth/users/:id/toggle-finance  (grant or remove the finance permission)
router.put(
  '/users/:id/toggle-finance',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    if (user.role !== 'teacher') {
      return res.status(400).json({ message: 'The finance permission can only be granted to teachers.' });
    }
    const has = user.permissions.includes('finance');
    user.permissions = has ? [] : ['finance'];
    await user.save({ validateBeforeSave: false });
    res.json({ message: `Finance access ${has ? 'removed' : 'granted'}.`, user: user.toSafeJSON() });
  })
);

// PUT /api/auth/users/:id/toggle-status
router.put(
  '/users/:id/toggle-status',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot deactivate your own admin account.' });
    }
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    user.isActive = !user.isActive;
    await user.save({ validateBeforeSave: false });
    res.json({ message: `User ${user.isActive ? 'activated' : 'deactivated'}`, user: user.toSafeJSON() });
  })
);

// PUT /api/auth/users/:id/reset-password
router.put(
  '/users/:id/reset-password',
  protect,
  authorize('admin'),
  [body('newPassword').isLength({ min: 6 }).withMessage('Password must be at least 6 characters')],
  validateRequest,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id).select('+password');
    if (!user) return res.status(404).json({ message: 'User not found.' });
    user.password = req.body.newPassword;
    await user.save();
    res.json({ message: 'Password reset successfully.' });
  })
);

export default router;
