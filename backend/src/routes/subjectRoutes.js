import express from 'express';
import { body } from 'express-validator';
import Subject from '../models/Subject.js';
import Examination from '../models/Examination.js';
import { protect, authorize } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/errorHandler.js';

const router = express.Router();

// GET /api/subjects
router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const { classId } = req.query;
    const filter = {};
    if (classId) filter.classes = classId;

    if (req.user.role === 'teacher' && req.teacher) {
      const assignedSubjectIds = req.teacher.assignments
        .filter((a) => !classId || (a.class?._id || a.class).toString() === classId)
        .map((a) => a.subject?._id || a.subject);
      filter._id = { $in: assignedSubjectIds };
    }

    const subjects = await Subject.find(filter)
      .populate('classes', 'name code level')
      .sort({ name: 1 });

    res.json(subjects);
  })
);

// POST /api/subjects
router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('name').trim().notEmpty().withMessage('Subject name is required'),
    body('code').trim().notEmpty().withMessage('Subject code is required'),
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    const { name, code, classes, creditHours, description } = req.body;
    const subject = await Subject.create({
      name,
      code: code.toUpperCase().trim(),
      classes: Array.isArray(classes) ? classes : [],
      creditHours: Number(creditHours) || 3,
      description: description || '',
    });
    const populated = await Subject.findById(subject._id).populate('classes', 'name code level');
    res.status(201).json(populated);
  })
);

// PUT /api/subjects/:id
router.put(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const subject = await Subject.findById(req.params.id);
    if (!subject) return res.status(404).json({ message: 'Subject not found.' });

    const { name, code, classes, creditHours, description, isActive } = req.body;
    if (name !== undefined) subject.name = name;
    if (code !== undefined) subject.code = code.toUpperCase().trim();
    if (Array.isArray(classes)) subject.classes = classes;
    if (creditHours !== undefined) subject.creditHours = Number(creditHours);
    if (description !== undefined) subject.description = description;
    if (isActive !== undefined) subject.isActive = Boolean(isActive);

    await subject.save();
    const populated = await Subject.findById(subject._id).populate('classes', 'name code level');
    res.json(populated);
  })
);

// DELETE /api/subjects/:id
router.delete(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const examCount = await Examination.countDocuments({ subject: req.params.id });
    if (examCount > 0) {
      return res.status(400).json({
        message: 'Cannot delete subject because it has linked examinations.',
      });
    }
    const deleted = await Subject.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Subject not found.' });
    res.json({ message: 'Subject deleted successfully.' });
  })
);

export default router;
