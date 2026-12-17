import express from 'express';
import { body } from 'express-validator';
import Institute from '../models/Institute.js';
import User from '../models/User.js';
import Student from '../models/Student.js';
import Teacher from '../models/Teacher.js';
import { protect, authorize } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/errorHandler.js';
import { runUnscoped } from '../tenant/context.js';

const router = express.Router();
router.use(protect, authorize('super_admin'));

// Everything here works across institutes, so each handler runs unscoped.
const unscoped = (fn) => asyncHandler((req, res) => runUnscoped(() => fn(req, res)));
const notFound = (res, what) => res.status(404).json({ message: `${what} not found.` });
const FIELDS = ['name', 'arabicName', 'code', 'address', 'phone', 'email', 'motto'];
const STAFF_ROLES = ['admin', 'accountant'];
const password = (field) => body(field).isLength({ min: 6 }).withMessage('Password must be at least 6 characters');
const personRules = (prefix = '') => [
  body(`${prefix}fullName`).trim().notEmpty().withMessage('Full name is required'),
  body(`${prefix}email`).isEmail().withMessage('Valid email is required'),
  password(`${prefix}password`),
];
const emailTaken = async (email) => Boolean(await User.exists({ email: email.toLowerCase().trim() }));

router.get(
  '/',
  unscoped(async (_req, res) => {
    const count = (Model, match = {}) =>
      Model.aggregate([{ $match: match }, { $group: { _id: '$institute', n: { $sum: 1 } } }]).then(
        (rows) => new Map(rows.map((r) => [String(r._id), r.n]))
      );
    const [institutes, admins, students, teachers] = await Promise.all([
      Institute.find().sort({ createdAt: 1 }).lean(),
      count(User, { role: 'admin' }),
      count(Student, { status: 'active' }),
      count(Teacher),
    ]);
    res.json(
      institutes.map((i) => ({
        ...i,
        admins: admins.get(String(i._id)) || 0,
        students: students.get(String(i._id)) || 0,
        teachers: teachers.get(String(i._id)) || 0,
      }))
    );
  })
);

// Create an institute together with its first admin.
router.post(
  '/',
  [
    body('name').trim().notEmpty().withMessage('Institute name is required'),
    body('code').trim().isAlphanumeric().isLength({ min: 2, max: 8 }).withMessage('Code must be 2 to 8 letters or numbers'),
    ...personRules('admin.'),
  ],
  validateRequest,
  unscoped(async (req, res) => {
    const { admin } = req.body;
    if (await emailTaken(admin.email)) return res.status(409).json({ message: 'That admin email is already in use.' });
    const institute = await Institute.create(Object.fromEntries(FIELDS.map((f) => [f, req.body[f] || undefined])));
    try {
      await User.create({
        fullName: admin.fullName,
        email: admin.email,
        password: admin.password,
        phone: admin.phone || '',
        role: 'admin',
        institute: institute._id,
      });
    } catch (err) {
      await institute.deleteOne();
      throw err;
    }
    res.status(201).json(institute);
  })
);

router.put(
  '/:id',
  unscoped(async (req, res) => {
    const institute = await Institute.findById(req.params.id);
    if (!institute) return notFound(res, 'Institute');
    for (const field of [...FIELDS, 'isActive']) {
      if (req.body[field] !== undefined) institute[field] = req.body[field];
    }
    await institute.save();
    res.json(institute);
  })
);

router.get(
  '/:id/users',
  unscoped(async (req, res) => {
    res.json(await User.find({ institute: req.params.id }).sort({ role: 1, fullName: 1 }));
  })
);

router.post(
  '/:id/users',
  [...personRules(), body('role').isIn(STAFF_ROLES).withMessage('Role must be admin or accountant')],
  validateRequest,
  unscoped(async (req, res) => {
    const institute = await Institute.findById(req.params.id);
    if (!institute) return notFound(res, 'Institute');
    const { fullName, email, phone, role } = req.body;
    if (await emailTaken(email)) return res.status(409).json({ message: 'That email is already in use.' });
    const user = await User.create({
      fullName,
      email,
      password: req.body.password,
      phone: phone || '',
      role,
      institute: institute._id,
    });
    res.status(201).json(user.toSafeJSON());
  })
);

const findMember = (req) => User.findOne({ _id: req.params.userId, institute: req.params.id }).select('+password');

router.put(
  '/:id/users/:userId/toggle-status',
  unscoped(async (req, res) => {
    const user = await findMember(req);
    if (!user) return notFound(res, 'User');
    user.isActive = !user.isActive;
    await user.save({ validateBeforeSave: false });
    res.json(user.toSafeJSON());
  })
);

router.put(
  '/:id/users/:userId/reset-password',
  [password('newPassword')],
  validateRequest,
  unscoped(async (req, res) => {
    const user = await findMember(req);
    if (!user) return notFound(res, 'User');
    user.password = req.body.newPassword;
    await user.save();
    res.json({ message: 'Password reset successfully.' });
  })
);

export default router;
