import express from 'express';
import { body } from 'express-validator';
import Announcement from '../models/Announcement.js';
import { protect, authorize } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/errorHandler.js';

const router = express.Router();

// GET /api/announcements
router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    let filter = {};
    if (req.user.role === 'admin') {
      filter = {};
    } else if (req.user.role === 'teacher') {
      filter = {
        $or: [
          { targetUser: req.user._id },
          { targetUser: null, targetRole: { $in: ['all', 'teacher'] } },
        ],
      };
    } else if (req.user.role === 'student') {
      const classId = req.student?.currentClass?._id || req.student?.currentClass;
      filter = {
        $or: [
          { targetUser: req.user._id },
          {
            targetUser: null,
            targetRole: { $in: ['all', 'student'] },
            $or: [{ targetClass: null }, { targetClass: classId }],
          },
        ],
      };
    }

    const announcements = await Announcement.find(filter)
      .populate('createdBy', 'fullName role')
      .populate('targetClass', 'name code')
      .sort({ isPinned: -1, createdAt: -1 })
      .limit(100);

    const enriched = announcements.map((a) => {
      const obj = a.toObject();
      obj.isRead = a.readBy.some((id) => id.toString() === req.user._id.toString());
      return obj;
    });

    const unreadCount = enriched.filter((a) => !a.isRead).length;
    res.json({ announcements: enriched, unreadCount });
  })
);

// POST /api/announcements (Admin or Teacher)
router.post(
  '/',
  protect,
  authorize('admin', 'teacher'),
  [
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('message').trim().notEmpty().withMessage('Message is required'),
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    const { title, message, type, targetRole, targetClass, isPinned } = req.body;
    const announcement = await Announcement.create({
      title,
      message,
      type: type || 'general',
      targetRole: req.user.role === 'teacher' ? 'student' : targetRole || 'all',
      targetClass: targetClass || null,
      isPinned: req.user.role === 'admin' ? Boolean(isPinned) : false,
      createdBy: req.user._id,
      readBy: [req.user._id],
    });

    const populated = await Announcement.findById(announcement._id)
      .populate('createdBy', 'fullName role')
      .populate('targetClass', 'name code');

    res.status(201).json(populated);
  })
);

// PUT /api/announcements/:id/read
router.put(
  '/:id/read',
  protect,
  asyncHandler(async (req, res) => {
    await Announcement.findByIdAndUpdate(req.params.id, {
      $addToSet: { readBy: req.user._id },
    });
    res.json({ message: 'Marked as read.' });
  })
);

// DELETE /api/announcements/:id
router.delete(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const deleted = await Announcement.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Announcement not found.' });
    res.json({ message: 'Announcement deleted.' });
  })
);

export default router;
