import express from 'express';
import { body } from 'express-validator';
import PromotionRecord from '../models/PromotionRecord.js';
import { protect, authorize } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/errorHandler.js';
import { previewClassPromotion, executeClassPromotion } from '../services/promotionService.js';

const router = express.Router();

// GET /api/promotions (Admin monitors all promotion records & reports)
router.get(
  '/',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const { academicYearId, fromClassId, outcome, search } = req.query;
    const filter = {};

    if (academicYearId && academicYearId !== 'all') filter.academicYear = academicYearId;
    if (fromClassId && fromClassId !== 'all') filter.fromClass = fromClassId;
    if (outcome && outcome !== 'all') filter.outcome = outcome;

    let records = await PromotionRecord.find(filter)
      .populate({
        path: 'student',
        select: 'studentId status currentClass',
        populate: [
          { path: 'user', select: 'fullName email' },
          { path: 'currentClass', select: 'name code' },
        ],
      })
      .populate('academicYear', 'name')
      .populate('targetAcademicYear', 'name')
      .populate('fromClass', 'name code level isFinalClass')
      .populate('toClass', 'name code level')
      .populate('executedBy', 'fullName')
      .sort({ executedAt: -1 });

    if (search) {
      const q = search.toLowerCase();
      records = records.filter(
        (r) =>
          r.student?.studentId?.toLowerCase().includes(q) ||
          r.student?.user?.fullName?.toLowerCase().includes(q) ||
          r.fromClass?.name?.toLowerCase().includes(q) ||
          r.toClass?.name?.toLowerCase().includes(q) ||
          r.batchId?.toLowerCase().includes(q)
      );
    }

    const total = records.length;
    const promoted = records.filter((r) => r.outcome === 'promoted').length;
    const failed = records.filter((r) => r.outcome === 'failed').length;
    const graduated = records.filter((r) => r.outcome === 'graduated').length;
    const passedTotal = promoted + graduated;
    const passRate = total > 0 ? Number(((passedTotal / total) * 100).toFixed(1)) : 0;

    res.json({
      records,
      summary: { total, promoted, failed, graduated, passRate },
    });
  })
);

// GET /api/promotions/my-history (Student views own promotion history)
router.get(
  '/my-history',
  protect,
  authorize('student'),
  asyncHandler(async (req, res) => {
    if (!req.student) return res.status(404).json({ message: 'Student profile not found.' });
    const records = await PromotionRecord.find({ student: req.student._id })
      .populate('academicYear', 'name')
      .populate('targetAcademicYear', 'name')
      .populate('fromClass', 'name code level isFinalClass')
      .populate('toClass', 'name code level')
      .sort({ executedAt: -1 });
    res.json(records);
  })
);

// GET /api/promotions/preview (Admin previews promotion calculations before or after publish)
router.get(
  '/preview',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const { classId, academicYearId } = req.query;
    if (!classId || !academicYearId) {
      return res.status(400).json({ message: 'classId and academicYearId are required.' });
    }
    const preview = await previewClassPromotion({ classId, academicYearId });
    res.json(preview);
  })
);

// POST /api/promotions/execute (Admin runs idempotent batch promotion if needed)
router.post(
  '/execute',
  protect,
  authorize('admin'),
  [
    body('classId').notEmpty().withMessage('classId is required'),
    body('academicYearId').notEmpty().withMessage('academicYearId is required'),
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    const { classId, academicYearId, targetAcademicYearId } = req.body;
    const summary = await executeClassPromotion({
      classId,
      academicYearId,
      targetAcademicYearId: targetAcademicYearId || null,
      executedBy: req.user._id,
      triggerType: 'manual_batch',
    });
    res.json(summary);
  })
);

export default router;
