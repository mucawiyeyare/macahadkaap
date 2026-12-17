import express from 'express';
import ActivityLog from '../models/ActivityLog.js';
import { protect, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = express.Router();

// GET /api/audit-logs (Admin sees all teacher edit logs & reasons)
router.get(
  '/',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const { action, classId, teacherId, limit = 60 } = req.query;
    const filter = {};
    if (action && action !== 'all') filter.action = action;
    if (classId && classId !== 'all') filter.class = classId;
    if (teacherId && teacherId !== 'all') filter.teacher = teacherId;

    const logs = await ActivityLog.find(filter)
      .populate('actor', 'fullName email role')
      .populate('class', 'name code')
      .populate('subject', 'name code')
      .populate('examination', 'title type maxMarks')
      .sort({ createdAt: -1 })
      .limit(Math.min(Number(limit) || 60, 200));

    res.json(logs);
  })
);

export default router;
