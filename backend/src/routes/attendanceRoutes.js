import express from 'express';
import { body } from 'express-validator';
import Attendance from '../models/Attendance.js';
import Student from '../models/Student.js';
import AcademicYear from '../models/AcademicYear.js';
import { protect, authorize, getTeacherAssignedClassIds, isTeacherAssigned } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/errorHandler.js';

const router = express.Router();

const normalizeUTCDate = (dateInput) => {
  const d = new Date(dateInput);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

// GET /api/attendance
router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const { classId, studentId, date, fromDate, toDate, academicYearId } = req.query;
    const filter = {};

    if (req.user.role === 'student') {
      if (!req.student) return res.status(404).json({ message: 'Student profile not found.' });
      filter.student = req.student._id;
    } else if (req.user.role === 'teacher') {
      const assignedIds = getTeacherAssignedClassIds(req.teacher);
      if (classId) {
        if (!assignedIds.includes(classId)) {
          return res.status(403).json({ message: 'You are not assigned to this Mustawa.' });
        }
        filter.class = classId;
      } else {
        filter.class = { $in: assignedIds };
      }
      if (studentId) filter.student = studentId;
    } else {
      if (classId && classId !== 'all') filter.class = classId;
      if (studentId) filter.student = studentId;
    }

    if (academicYearId && academicYearId !== 'all') filter.academicYear = academicYearId;
    if (date) {
      filter.date = normalizeUTCDate(date);
    } else if (fromDate || toDate) {
      filter.date = {};
      if (fromDate) filter.date.$gte = normalizeUTCDate(fromDate);
      if (toDate) filter.date.$lte = normalizeUTCDate(toDate);
    }

    const records = await Attendance.find(filter)
      .populate({
        path: 'student',
        select: 'studentId currentClass',
        populate: { path: 'user', select: 'fullName email' },
      })
      .populate('class', 'name code')
      .populate('subject', 'name code')
      .populate('recordedBy', 'fullName role')
      .sort({ date: -1, createdAt: -1 });

    // Compute summary counts
    const summary = {
      total: records.length,
      present: records.filter((r) => r.status === 'present').length,
      absent: records.filter((r) => r.status === 'absent').length,
      late: records.filter((r) => r.status === 'late').length,
      excused: records.filter((r) => r.status === 'excused').length,
    };
    summary.attendanceRate =
      summary.total > 0
        ? Number((((summary.present + summary.late) / summary.total) * 100).toFixed(1))
        : 0;

    res.json({ records, summary });
  })
);

// POST /api/attendance/bulk (Admin or assigned Teacher marks daily attendance for a class)
router.post(
  '/bulk',
  protect,
  authorize('admin', 'teacher'),
  [
    body('classId').notEmpty().withMessage('Class ID is required'),
    body('date').isISO8601().withMessage('Valid date is required'),
    body('records').isArray({ min: 1 }).withMessage('Attendance records are required'),
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    const { classId, academicYearId, subjectId, date, records } = req.body;

    if (req.user.role === 'teacher' && !isTeacherAssigned(req.teacher, classId)) {
      return res.status(403).json({ message: 'You are not assigned to record attendance for this Mustawa.' });
    }

    let yearId = academicYearId;
    if (!yearId) {
      const current = await AcademicYear.findOne({ isCurrent: true });
      yearId = current?._id;
    }
    if (!yearId) {
      return res.status(400).json({ message: 'Academic year is required.' });
    }

    const normalizedDate = normalizeUTCDate(date);
    const ops = [];

    for (const item of records) {
      if (!item.studentId || !['present', 'absent', 'late', 'excused'].includes(item.status)) {
        continue;
      }
      ops.push({
        updateOne: {
          filter: { student: item.studentId, class: classId, date: normalizedDate },
          update: {
            $set: {
              academicYear: yearId,
              subject: subjectId || null,
              status: item.status,
              remarks: item.remarks || '',
              recordedBy: req.user._id,
            },
          },
          upsert: true,
        },
      });
    }

    if (ops.length === 0) {
      return res.status(400).json({ message: 'No valid attendance entries provided.' });
    }

    await Attendance.bulkWrite(ops);

    const saved = await Attendance.find({ class: classId, date: normalizedDate })
      .populate({
        path: 'student',
        select: 'studentId',
        populate: { path: 'user', select: 'fullName' },
      })
      .populate('class', 'name code');

    res.status(201).json({
      message: `Attendance saved for ${ops.length} student(s).`,
      records: saved,
    });
  })
);

// GET /api/attendance/class-sheet (Returns all active students in a class with any existing attendance for a date)
router.get(
  '/class-sheet',
  protect,
  authorize('admin', 'teacher'),
  asyncHandler(async (req, res) => {
    const { classId, date } = req.query;
    if (!classId || !date) {
      return res.status(400).json({ message: 'classId and date are required.' });
    }

    if (req.user.role === 'teacher' && !isTeacherAssigned(req.teacher, classId)) {
      return res.status(403).json({ message: 'You are not assigned to this Mustawa.' });
    }

    const normalizedDate = normalizeUTCDate(date);

    const [students, existing] = await Promise.all([
      Student.find({ currentClass: classId, status: 'active' })
        .populate('user', 'fullName email')
        .sort({ studentId: 1 }),
      Attendance.find({ class: classId, date: normalizedDate }),
    ]);

    const existingMap = new Map(existing.map((a) => [a.student.toString(), a]));

    const sheet = students.map((s) => {
      const record = existingMap.get(s._id.toString());
      return {
        studentId: s._id,
        studentCode: s.studentId,
        fullName: s.user?.fullName || 'Unknown',
        status: record?.status || 'present',
        remarks: record?.remarks || '',
        alreadyMarked: Boolean(record),
      };
    });

    res.json({ date: normalizedDate, classId, sheet });
  })
);

export default router;
