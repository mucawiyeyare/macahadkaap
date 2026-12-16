import express from 'express';
import { body } from 'express-validator';
import AcademicYear from '../models/AcademicYear.js';
import Student from '../models/Student.js';
import Examination from '../models/Examination.js';
import { protect, authorize } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/errorHandler.js';
import {
  getAcademicYearDeleteImpact,
  deleteAcademicYearWithCleanup,
} from '../services/deleteService.js';

const router = express.Router();

// GET /api/academic-years
router.get(
  '/',
  protect,
  asyncHandler(async (_req, res) => {
    const [years, studentCounts, examCounts] = await Promise.all([
      AcademicYear.find().sort({ startDate: -1 }),
      Student.aggregate([
        { $match: { currentAcademicYear: { $ne: null } } },
        { $group: { _id: '$currentAcademicYear', count: { $sum: 1 } } },
      ]),
      Examination.aggregate([
        { $match: { academicYear: { $ne: null } } },
        { $group: { _id: '$academicYear', count: { $sum: 1 } } },
      ]),
    ]);

    const studentMap = new Map(
      studentCounts.filter((c) => c._id).map((c) => [c._id.toString(), c.count])
    );
    const examMap = new Map(
      examCounts.filter((c) => c._id).map((c) => [c._id.toString(), c.count])
    );

    const enriched = years.map((yr) => {
      const obj = yr.toObject();
      obj.studentCount = studentMap.get(yr._id.toString()) || 0;
      obj.examCount = examMap.get(yr._id.toString()) || 0;
      return obj;
    });

    res.json(enriched);
  })
);

// POST /api/academic-years
router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('name').trim().notEmpty().withMessage('Academic year name is required'),
    body('startDate').isISO8601().withMessage('Valid start date is required'),
    body('endDate').isISO8601().withMessage('Valid end date is required'),
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    const { name, startDate, endDate, isCurrent, status, description } = req.body;
    if (new Date(endDate) <= new Date(startDate)) {
      return res.status(400).json({ message: 'End date must be after start date.' });
    }
    if (isCurrent) {
      await AcademicYear.updateMany({}, { isCurrent: false });
    }
    const year = await AcademicYear.create({
      name,
      startDate,
      endDate,
      isCurrent: Boolean(isCurrent),
      status: status || (isCurrent ? 'active' : 'upcoming'),
      description: description || '',
    });
    res.status(201).json(year);
  })
);

// PUT /api/academic-years/:id
router.put(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const year = await AcademicYear.findById(req.params.id);
    if (!year) return res.status(404).json({ message: 'Academic year not found.' });

    const { name, startDate, endDate, isCurrent, status, description } = req.body;
    if (isCurrent) {
      await AcademicYear.updateMany({ _id: { $ne: year._id } }, { isCurrent: false });
    }

    if (name !== undefined) year.name = name;
    if (startDate !== undefined) year.startDate = startDate;
    if (endDate !== undefined) year.endDate = endDate;
    if (isCurrent !== undefined) year.isCurrent = Boolean(isCurrent);
    if (status !== undefined) year.status = status;
    if (description !== undefined) year.description = description;

    await year.save();
    res.json(year);
  })
);

// GET /api/academic-years/:id/delete-impact
router.get(
  '/:id/delete-impact',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const impact = await getAcademicYearDeleteImpact(req.params.id);
    if (!impact) return res.status(404).json({ message: 'Academic year not found.' });
    res.json(impact);
  })
);

// DELETE /api/academic-years/:id
router.delete(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const studentAction = req.query.studentAction || req.body?.studentAction || 'delete';
    const reassignToYearId = req.query.reassignToYearId || req.body?.reassignToYearId || null;
    const result = await deleteAcademicYearWithCleanup(req.params.id, {
      studentAction,
      reassignToYearId,
    });
    res.json(result);
  })
);

export default router;
