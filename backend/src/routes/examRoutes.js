import express from 'express';
import { body } from 'express-validator';
import Examination from '../models/Examination.js';
import Result from '../models/Result.js';
import Subject from '../models/Subject.js';
import Student from '../models/Student.js';
import GradingRule from '../models/GradingRule.js';
import Announcement from '../models/Announcement.js';
import { protect, authorize } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/errorHandler.js';
import ClassSubject from '../models/ClassSubject.js';
import ClassModel from '../models/Class.js';
import { createExamsForClass } from '../services/examService.js';
import { billExamFeeForClass } from '../services/financeService.js';
import { EXAM_TYPES, EXAM_TYPE_LABELS, defaultMaxMarksFor } from '../constants/examTypes.js';
import { executeClassPromotion } from '../services/promotionService.js';

const router = express.Router();

// Once a Mustawa's Finals are out the year is decided, so students must also see the
// earlier exams behind that decision. Releases every earlier exam that has marks.
const releaseEarlierExams = async (classId, academicYearId, userId) => {
  const earlier = await Examination.find({
    class: classId,
    academicYear: academicYearId,
    type: { $ne: 'final' },
    isPublished: false,
  }).select('_id');
  const ids = await Result.distinct('examination', { examination: { $in: earlier.map((e) => e._id) } });
  if (ids.length === 0) return 0;
  await Examination.updateMany(
    { _id: { $in: ids } },
    { $set: { isPublished: true, status: 'published', publishedAt: new Date(), publishedBy: userId } }
  );
  await Result.updateMany({ examination: { $in: ids } }, { $set: { isPublished: true } });
  return ids.length;
};

// GET /api/exams
router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const { academicYearId, classId, subjectId, type, status } = req.query;
    const filter = {};

    if (academicYearId && academicYearId !== 'all') filter.academicYear = academicYearId;
    if (classId && classId !== 'all') filter.class = classId;
    if (subjectId && subjectId !== 'all') filter.subject = subjectId;
    if (type && type !== 'all') filter.type = type;
    if (status && status !== 'all') filter.status = status;

    if (req.user.role === 'teacher' && req.teacher) {
      const orClauses = (req.teacher.assignments || []).map((a) => ({
        class: a.class?._id || a.class,
        subject: a.subject?._id || a.subject,
      }));
      for (const c of req.teacher.assignedClassIds || []) {
        if (c) orClauses.push({ class: c._id || c });
      }
      if (orClauses.length === 0) return res.json([]);
      filter.$or = orClauses;
    } else if (req.user.role === 'student' && req.student) {
      // Students see exams for their current class OR any class they have results in
      const pastClassIds = await Result.distinct('class', {
        student: req.student._id,
      });
      const allowedClasses = [
        req.student.currentClass?._id || req.student.currentClass,
        ...pastClassIds,
      ];
      if (!filter.class) {
        filter.class = { $in: allowedClasses };
      }
    }

    const exams = await Examination.find(filter)
      .populate('academicYear', 'name isCurrent status')
      .populate('class', 'name code level isFinalClass')
      .populate('subject', 'name code')
      .populate('publishedBy', 'fullName')
      .sort({ examDate: 1, type: 1 });

    // Attach result entry counts
    const examIds = exams.map((e) => e._id);
    const resultCounts = await Result.aggregate([
      { $match: { examination: { $in: examIds } } },
      { $group: { _id: '$examination', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(resultCounts.map((r) => [r._id.toString(), r.count]));

    const enriched = exams.map((e) => {
      const obj = e.toObject();
      obj.resultsEntered = countMap.get(e._id.toString()) || 0;
      return obj;
    });

    res.json(enriched);
  })
);

// POST /api/exams (Admin creates a single Midterm or Final examination)
router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('title').trim().notEmpty().withMessage('Exam title is required'),
    body('type').isIn(EXAM_TYPES).withMessage('Type must be monthly1, midterm, monthly2 or final'),
    body('academicYear').notEmpty().withMessage('Academic year is required'),
    body('class').notEmpty().withMessage('Class is required'),
    body('subject').notEmpty().withMessage('Subject is required'),
    body('examDate').isISO8601().withMessage('Valid exam date is required'),
    body('maxMarks').optional().isFloat({ min: 1 }).withMessage('Max marks must be positive'),
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    const rule = await GradingRule.getActiveRule();
    const {
      title,
      type,
      academicYear,
      class: classId,
      subject,
      examDate,
      startTime,
      durationMinutes,
      room,
      maxMarks,
      passMarks,
    } = req.body;

    const resolvedMax =
      Number(maxMarks) ||
      defaultMaxMarksFor(type, rule);
    const resolvedPass =
      passMarks !== undefined && passMarks !== ''
        ? Number(passMarks)
        : Math.round((resolvedMax * rule.passPercentage) / 100);

    const exam = await Examination.create({
      title,
      type,
      academicYear,
      class: classId,
      subject,
      examDate,
      startTime: startTime || '08:30',
      durationMinutes: Number(durationMinutes) || (type === 'final' ? 120 : type === 'midterm' ? 90 : 60),
      room: room || 'Main Hall',
      maxMarks: resolvedMax,
      passMarks: resolvedPass,
      status: 'scheduled',
      createdBy: req.user._id,
    });

    await billExamFeeForClass({ classId, type, dueDate: examDate });

    const populated = await Examination.findById(exam._id)
      .populate('academicYear', 'name')
      .populate('class', 'name code level isFinalClass')
      .populate('subject', 'name code');

    res.status(201).json(populated);
  })
);

// POST /api/exams/bulk-create
// Creates the chosen exam type for every subject assigned to each selected Mustawa.
// classIds may be omitted / "all" to cover every active Mustawa at once.
router.post(
  '/bulk-create',
  protect,
  authorize('admin'),
  [
    body('academicYearId').notEmpty().withMessage('Academic year is required'),
    body('type').isIn(EXAM_TYPES).withMessage('Type must be monthly1, midterm, monthly2 or final'),
    body('examDate').isISO8601().withMessage('Valid exam date is required'),
    body('maxMarks').optional().isFloat({ min: 1 }).withMessage('Total marks must be positive'),
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    const { academicYearId, type, examDate, maxMarks, classIds } = req.body;
    const rule = await GradingRule.getActiveRule();
    const resolvedMax = Number(maxMarks) || defaultMaxMarksFor(type, rule);

    const filter = { isActive: true };
    if (Array.isArray(classIds) && classIds.length > 0 && !classIds.includes('all')) {
      filter._id = { $in: classIds };
    }
    const classes = await ClassModel.find(filter).sort({ level: 1 });
    if (classes.length === 0) return res.status(404).json({ message: 'No Mustawa found.' });

    const perClass = [];
    for (const cls of classes) {
      perClass.push(
        await createExamsForClass({
          academicYearId,
          cls,
          type,
          examDate,
          maxMarks: resolvedMax,
          passPercentage: rule.passPercentage,
          createdBy: req.user._id,
        })
      );
    }

    const createdCount = perClass.reduce((n, c) => n + c.createdCount, 0);
    const skippedCount = perClass.reduce((n, c) => n + c.skippedSubjects.length, 0);
    const billedCount = perClass.reduce((n, c) => n + (c.examFeeBilled || 0), 0);
    const noSubjects = perClass.filter((c) => c.subjectCount === 0).map((c) => c.className);
    if (createdCount === 0 && skippedCount > 0) {
      return res.status(409).json({
        message: `${EXAM_TYPE_LABELS[type]} is already created for this academic year. Each year has one of each of the four exams.`,
      });
    }
    res.status(201).json({
      message:
        `Created ${createdCount} ${EXAM_TYPE_LABELS[type]} record(s) across ${classes.length} Mustawa(s)` +
        `${billedCount ? ` • Exam fee billed to ${billedCount} student(s)` : ''}` +
        `${skippedCount ? `; ${skippedCount} already existed and were skipped` : ''}` +
        `${noSubjects.length ? `. No subjects assigned for: ${noSubjects.join(', ')}` : '.'}`,
      createdCount,
      billedCount,
      skippedCount,
      noSubjects,
      perClass,
    });
  })
);

// POST /api/exams/generate-class-exams (Admin bulk creates Midterm or Final for all subjects of a class)
router.post(
  '/generate-class-exams',
  protect,
  authorize('admin'),
  [
    body('classId').notEmpty().withMessage('Class is required'),
    body('academicYearId').notEmpty().withMessage('Academic year is required'),
    body('type').isIn(EXAM_TYPES).withMessage('Type must be monthly1, midterm, monthly2 or final'),
    body('startDate').isISO8601().withMessage('Valid start date is required'),
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    const { classId, academicYearId, type, startDate, maxMarks, room } = req.body;
    const rule = await GradingRule.getActiveRule();
    // Prefer the subjects configured for this Mustawa in this academic year;
    // fall back to the legacy Subject.classes mapping if none are configured.
    const assignments = await ClassSubject.find({ academicYear: academicYearId, class: classId }).select('subject');
    const subjects = assignments.length
      ? await Subject.find({ _id: { $in: assignments.map((a) => a.subject) }, isActive: true }).sort({ name: 1 })
      : await Subject.find({ classes: classId, isActive: true }).sort({ name: 1 });

    if (subjects.length === 0) {
      return res.status(400).json({ message: 'No active subjects are assigned to this Mustawa.' });
    }

    const resolvedMax =
      Number(maxMarks) ||
      defaultMaxMarksFor(type, rule);
    const resolvedPass = Math.round((resolvedMax * rule.passPercentage) / 100);

    const created = [];
    const skipped = [];
    const baseDate = new Date(startDate);

    for (let i = 0; i < subjects.length; i++) {
      const subj = subjects[i];
      const existing = await Examination.findOne({
        type,
        academicYear: academicYearId,
        class: classId,
        subject: subj._id,
      });

      if (existing) {
        skipped.push(subj.name);
        continue;
      }

      const examDate = new Date(baseDate.getTime() + i * 24 * 60 * 60 * 1000);
      const exam = await Examination.create({
        title: `${subj.name} — ${EXAM_TYPE_LABELS[type]}`,
        type,
        academicYear: academicYearId,
        class: classId,
        subject: subj._id,
        examDate,
        startTime: '08:30',
        durationMinutes: type === 'final' ? 120 : type === 'midterm' ? 90 : 60,
        room: room || 'Main Hall',
        maxMarks: resolvedMax,
        passMarks: resolvedPass,
        status: 'scheduled',
        createdBy: req.user._id,
      });
      created.push(exam);
    }

    res.status(201).json({
      message: `Scheduled ${created.length} exam(s)${skipped.length ? `, skipped ${skipped.length} existing` : ''}.`,
      createdCount: created.length,
      skippedSubjects: skipped,
    });
  })
);

// PUT /api/exams/:id
router.put(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const exam = await Examination.findById(req.params.id);
    if (!exam) return res.status(404).json({ message: 'Examination not found.' });

    const { title, examDate, startTime, durationMinutes, room, maxMarks, passMarks, status } =
      req.body;

    if (title !== undefined) exam.title = title;
    if (examDate !== undefined) exam.examDate = examDate;
    if (startTime !== undefined) exam.startTime = startTime;
    if (durationMinutes !== undefined) exam.durationMinutes = Number(durationMinutes);
    if (room !== undefined) exam.room = room;
    if (maxMarks !== undefined) {
      const newMax = Number(maxMarks);
      if (!(newMax > 0)) return res.status(400).json({ message: 'Total marks must be positive.' });
      const over = await Result.exists({ examination: exam._id, marksObtained: { $gt: newMax } });
      if (over) {
        return res.status(400).json({
          message: 'Cannot lower total marks below marks already recorded for students.',
        });
      }
      exam.maxMarks = newMax;
    }
    if (passMarks !== undefined) exam.passMarks = Number(passMarks);
    if (status !== undefined && ['scheduled', 'ongoing', 'completed', 'published'].includes(status)) {
      exam.status = status;
    }

    await exam.save();

    const populated = await Examination.findById(exam._id)
      .populate('academicYear', 'name')
      .populate('class', 'name code level isFinalClass')
      .populate('subject', 'name code');

    res.json(populated);
  })
);

// PUT /api/exams/:id/publish (Admin publishes an individual exam; if all class Finals are published, auto-promotes!)
router.put(
  '/:id/publish',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const exam = await Examination.findById(req.params.id)
      .populate('class', 'name code level isFinalClass')
      .populate('subject', 'name code')
      .populate('academicYear', 'name');

    if (!exam) return res.status(404).json({ message: 'Examination not found.' });

    const resultsCount = await Result.countDocuments({ examination: exam._id });
    if (resultsCount === 0) {
      return res.status(400).json({
        message: 'Cannot publish an examination with no marks entered yet.',
      });
    }

    exam.isPublished = true;
    exam.status = 'published';
    exam.publishedAt = new Date();
    exam.publishedBy = req.user._id;
    await exam.save();

    await Result.updateMany({ examination: exam._id }, { $set: { isPublished: true } });

    let promotionSummary = null;
    if (exam.type === 'final' && exam.class?._id && exam.academicYear?._id) {
      const rule = await GradingRule.getActiveRule();
      const unpublishedFinals = await Examination.countDocuments({
        class: exam.class._id,
        academicYear: exam.academicYear._id,
        type: 'final',
        isPublished: false,
      });

      if (unpublishedFinals === 0) {
        await releaseEarlierExams(exam.class._id, exam.academicYear._id, req.user._id);
      }

    }

    res.json({
      message: `${exam.title} published successfully.${
        promotionSummary?.executed
          ? ` Automatic evaluation ran: ${promotionSummary.promotedCount} promoted, ${promotionSummary.graduatedCount} graduate(s)${
              promotionSummary.certificatesIssuedCount
                ? ` (${promotionSummary.certificatesIssuedCount} graduation certificate(s) prepared)`
                : ''
            }, ${promotionSummary.failedCount} retained.`
          : ''
      }`,
      exam,
      promotionSummary,
    });
  })
);

// POST /api/exams/publish-class-results (Admin publishes ALL Midterm or Final exams for a class & year)
router.post(
  '/publish-class-results',
  protect,
  authorize('admin'),
  [
    body('classId').notEmpty().withMessage('Class is required'),
    body('academicYearId').notEmpty().withMessage('Academic year is required'),
    body('type').isIn(EXAM_TYPES).withMessage('Type must be monthly1, midterm, monthly2 or final'),
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    const { classId, academicYearId, type, targetAcademicYearId } = req.body;

    const exams = await Examination.find({
      class: classId,
      academicYear: academicYearId,
      type,
    })
      .populate('class', 'name code level isFinalClass')
      .populate('academicYear', 'name');

    if (exams.length === 0) {
      return res.status(404).json({
        message: `No ${type} examinations found for the selected Mustawa and academic year.`,
      });
    }

    const examIds = exams.map((e) => e._id);
    const totalResults = await Result.countDocuments({ examination: { $in: examIds } });
    if (totalResults === 0) {
      return res.status(400).json({
        message: `Cannot publish: no student marks have been entered for these ${type} examinations yet.`,
      });
    }

    const now = new Date();
    await Examination.updateMany(
      { _id: { $in: examIds } },
      {
        $set: {
          isPublished: true,
          status: 'published',
          publishedAt: now,
          publishedBy: req.user._id,
        },
      }
    );

    const resultUpdate = await Result.updateMany(
      { examination: { $in: examIds } },
      { $set: { isPublished: true } }
    );

    const className = exams[0].class?.name || 'Class';
    const yearName = exams[0].academicYear?.name || '';

    let promotionSummary = null;
    if (type === 'final') {
      await releaseEarlierExams(classId, academicYearId, req.user._id);
    }

    // Create class-level announcement
    await Announcement.create({
      title: `${className} ${EXAM_TYPE_LABELS[type]} Results Published (${yearName})`,
      message:
        type === 'final' && promotionSummary?.executed
          ? `Final examination results for ${className} (${yearName}) are now published. Automatic evaluation completed: ${promotionSummary.promotedCount} promoted, ${promotionSummary.graduatedCount} graduate(s)${
              promotionSummary.certificatesIssuedCount
                ? ` with ${promotionSummary.certificatesIssuedCount} official Graduation Certificate(s) automatically prepared`
                : ''
            }, and ${promotionSummary.failedCount} retained.`
          : `${EXAM_TYPE_LABELS[type]} results for ${className} (${yearName}) have been published. Students can now view results and print report cards.`,
      type: type === 'final' ? 'promotion' : 'result',
      targetRole: 'all',
      targetClass: classId,
      createdBy: req.user._id,
    });

    res.json({
      message: `Published ${exams.length} ${type} examination(s) and ${resultUpdate.modifiedCount || totalResults} student result record(s).`,
      publishedExamsCount: exams.length,
      totalResultsCount: totalResults,
      promotionSummary,
    });
  })
);

// Deleting an exam also removes its marks. Promotion records already made are kept as history.
const deleteExams = async (ids) => {
  await Result.deleteMany({ examination: { $in: ids } });
  const res = await Examination.deleteMany({ _id: { $in: ids } });
  return res.deletedCount;
};

// DELETE /api/exams  { examIds }  (one exam across several subjects)
router.delete(
  '/',
  protect,
  authorize('admin'),
  [body('examIds').isArray({ min: 1 }).withMessage('Select the exams to delete')],
  validateRequest,
  asyncHandler(async (req, res) => {
    const count = await deleteExams(req.body.examIds);
    res.json({ message: `Deleted ${count} exam record(s) and their marks.`, deletedCount: count });
  })
);

// DELETE /api/exams/:id
router.delete(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const exam = await Examination.findById(req.params.id);
    if (!exam) return res.status(404).json({ message: 'Examination not found.' });
    await deleteExams([exam._id]);
    res.json({ message: 'Examination and its marks deleted.' });
  })
);

export default router;
