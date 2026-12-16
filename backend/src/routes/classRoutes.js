import express from 'express';
import { body } from 'express-validator';
import ClassModel from '../models/Class.js';
import Student from '../models/Student.js';
import Subject from '../models/Subject.js';
import { protect, authorize, getTeacherAssignedClassIds } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/errorHandler.js';
import { getClassDeleteImpact, deleteClassWithCleanup } from '../services/deleteService.js';

const router = express.Router();

// GET /api/classes
router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.user.role === 'teacher') {
      const assignedIds = getTeacherAssignedClassIds(req.teacher);
      filter._id = { $in: assignedIds };
    }

    const classes = await ClassModel.find(filter)
      .populate('nextClass', 'name code level')
      .sort({ level: 1 });

    // Attach student counts & subject counts
    const [activeCounts, totalCounts, subjects] = await Promise.all([
      Student.aggregate([
        { $match: { status: 'active', currentClass: { $ne: null } } },
        { $group: { _id: '$currentClass', count: { $sum: 1 } } },
      ]),
      Student.aggregate([
        { $match: { currentClass: { $ne: null } } },
        { $group: { _id: '$currentClass', count: { $sum: 1 } } },
      ]),
      Subject.find({ isActive: true }).select('name code classes'),
    ]);

    const activeMap = new Map(
      activeCounts.filter((c) => c._id).map((c) => [c._id.toString(), c.count])
    );
    const totalMap = new Map(
      totalCounts.filter((c) => c._id).map((c) => [c._id.toString(), c.count])
    );
    const enriched = classes.map((cls) => {
      const obj = cls.toObject();
      obj.studentCount = activeMap.get(cls._id.toString()) || 0;
      obj.totalStudentCount = totalMap.get(cls._id.toString()) || 0;
      obj.subjects = subjects.filter((s) =>
        s.classes.some((cId) => cId.toString() === cls._id.toString())
      );
      return obj;
    });

    res.json(enriched);
  })
);

// POST /api/classes
router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('name').trim().notEmpty().withMessage('Mustawa name is required'),
    body('code').trim().notEmpty().withMessage('Class code is required'),
    body('level').isInt({ min: 1 }).withMessage('Class level must be a positive integer'),
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    const {
      name,
      code,
      level,
      section,
      capacity,
      isFinalClass,
      nextClass,
      tuitionFee,
      description,
    } = req.body;

    const created = await ClassModel.create({
      name,
      code: code.toUpperCase().trim(),
      level: Number(level),
      section: section || 'A',
      capacity: Number(capacity) || 40,
      isFinalClass: Boolean(isFinalClass),
      nextClass: isFinalClass ? null : nextClass || null,
      tuitionFee: Number(tuitionFee) || 150,
      description: description || '',
    });

    const populated = await ClassModel.findById(created._id).populate('nextClass', 'name code level');
    res.status(201).json(populated);
  })
);

// PUT /api/classes/:id
router.put(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const cls = await ClassModel.findById(req.params.id);
    if (!cls) return res.status(404).json({ message: 'Mustawa not found.' });

    const {
      name,
      code,
      level,
      section,
      capacity,
      isFinalClass,
      nextClass,
      tuitionFee,
      description,
      isActive,
    } = req.body;

    if (name !== undefined) cls.name = name;
    if (code !== undefined) cls.code = code.toUpperCase().trim();
    if (level !== undefined) cls.level = Number(level);
    if (section !== undefined) cls.section = section;
    if (capacity !== undefined) cls.capacity = Number(capacity);
    if (isFinalClass !== undefined) cls.isFinalClass = Boolean(isFinalClass);
    if (nextClass !== undefined) cls.nextClass = cls.isFinalClass ? null : nextClass || null;
    if (tuitionFee !== undefined) cls.tuitionFee = Number(tuitionFee);
    if (description !== undefined) cls.description = description;
    if (isActive !== undefined) cls.isActive = Boolean(isActive);

    await cls.save();
    const populated = await ClassModel.findById(cls._id).populate('nextClass', 'name code level');
    res.json(populated);
  })
);

// GET /api/classes/:id/delete-impact
router.get(
  '/:id/delete-impact',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const impact = await getClassDeleteImpact(req.params.id);
    if (!impact) return res.status(404).json({ message: 'Mustawa not found.' });
    res.json(impact);
  })
);

// DELETE /api/classes/:id
router.delete(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const studentAction = req.query.studentAction || req.body?.studentAction || 'delete';
    const reassignToClassId = req.query.reassignToClassId || req.body?.reassignToClassId || null;
    const result = await deleteClassWithCleanup(req.params.id, {
      studentAction,
      reassignToClassId,
    });
    res.json(result);
  })
);

export default router;
