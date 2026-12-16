import express from 'express';
import { body } from 'express-validator';
import ClassSubject from '../models/ClassSubject.js';
import Subject from '../models/Subject.js';
import AcademicYear from '../models/AcademicYear.js';
import { protect, authorize } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/errorHandler.js';
import { copySubjectConfiguration } from '../services/promotionService.js';

const router = express.Router();

// GET /api/class-subjects?academicYearId=&classId=
router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const { academicYearId, classId } = req.query;
    const filter = {};
    if (academicYearId) filter.academicYear = academicYearId;
    if (classId) filter.class = classId;
    const items = await ClassSubject.find(filter)
      .populate('subject', 'name code creditHours isActive')
      .populate('class', 'name code level')
      .populate('academicYear', 'name')
      .sort({ createdAt: 1 });
    res.json(items);
  })
);

// POST /api/class-subjects  { academicYear, class, subject }
router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('academicYear').notEmpty().withMessage('Academic year is required'),
    body('class').notEmpty().withMessage('Mustawa is required'),
    body('subject').notEmpty().withMessage('Subject is required'),
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    const { academicYear, class: classId, subject } = req.body;
    if (!(await Subject.exists({ _id: subject }))) {
      return res.status(404).json({ message: 'Subject not found.' });
    }
    try {
      const item = await ClassSubject.create({ academicYear, class: classId, subject });
      res.status(201).json(item);
    } catch (err) {
      if (err.code === 11000) {
        return res.status(409).json({
          message: 'This subject is already assigned to this Mustawa for the selected academic year.',
        });
      }
      throw err;
    }
  })
);

// POST /api/class-subjects/copy  { fromYear, toYear }  (adds missing assignments only)
router.post(
  '/copy',
  protect,
  authorize('admin'),
  [body('fromYear').notEmpty(), body('toYear').notEmpty()],
  validateRequest,
  asyncHandler(async (req, res) => {
    const { fromYear, toYear } = req.body;
    if (fromYear === toYear) return res.status(400).json({ message: 'Choose two different years.' });
    const [a, b] = await Promise.all([AcademicYear.findById(fromYear), AcademicYear.findById(toYear)]);
    if (!a || !b) return res.status(404).json({ message: 'Academic year not found.' });
    const added = await copySubjectConfiguration(fromYear, toYear);
    res.json({ message: `Copied ${added} subject assignment(s) from ${a.name} to ${b.name}.`, added });
  })
);

// DELETE /api/class-subjects/:id
router.delete(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const item = await ClassSubject.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Assignment not found.' });
    const Examination = (await import('../models/Examination.js')).default;
    const used = await Examination.exists({
      academicYear: item.academicYear,
      class: item.class,
      subject: item.subject,
    });
    if (used) {
      return res.status(400).json({
        message: 'Examinations already exist for this subject in this year, so it cannot be removed.',
      });
    }
    await item.deleteOne();
    res.json({ message: 'Subject removed from this Mustawa for the selected year.' });
  })
);

export default router;
