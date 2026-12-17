import express from 'express';
import mongoose from 'mongoose';
import { body } from 'express-validator';
import Examination from '../models/Examination.js';
import Result from '../models/Result.js';
import Student from '../models/Student.js';
import Attendance from '../models/Attendance.js';
import PromotionRecord from '../models/PromotionRecord.js';
import GradingRule from '../models/GradingRule.js';
import AcademicYear from '../models/AcademicYear.js';
import ClassModel from '../models/Class.js';
import ActivityLog from '../models/ActivityLog.js';
import { protect, authorize, isTeacherAssigned, getTeacherAssignedClassIds } from '../middleware/auth.js';
import { finalizeIfFinalsComplete } from '../services/promotionService.js';
import { buildResultCards } from '../services/cardService.js';
import { getClassSubjects } from '../services/examService.js';
import { EXAM_TYPES, EXAM_TYPE_LABELS, RESULT_CARDS, defaultMaxMarksFor } from '../constants/examTypes.js';
import { asyncHandler, validateRequest } from '../middleware/errorHandler.js';

const router = express.Router();

// GET /api/results/entry-options?academicYearId=
// Mustawas and their assigned subjects the current user may record marks for.
router.get(
  '/entry-options',
  protect,
  authorize('admin', 'teacher'),
  asyncHandler(async (req, res) => {
    const { academicYearId } = req.query;
    if (!mongoose.isValidObjectId(academicYearId)) {
      return res.status(400).json({ message: 'Select an academic year.' });
    }
    const classes = await ClassModel.find({ isActive: true }).sort({ level: 1 });
    const options = [];
    for (const cls of classes) {
      let subjects = await getClassSubjects(academicYearId, cls._id);
      if (req.user.role === 'teacher') {
        subjects = subjects.filter((s) => isTeacherAssigned(req.teacher, cls._id, s._id));
        if (subjects.length === 0) continue;
      }
      options.push({
        _id: cls._id,
        name: cls.name,
        subjects: subjects.map((s) => ({ _id: s._id, name: s.name })),
      });
    }
    res.json(options);
  })
);

// GET /api/results/combined?card=first|second&academicYearId=&classId=&subjectId=
// One result card's two examinations for every student of a Mustawa in one subject.
router.get(
  '/combined',
  protect,
  authorize('admin', 'teacher'),
  asyncHandler(async (req, res) => {
    const { academicYearId, classId, subjectId } = req.query;
    const card = RESULT_CARDS.find((c) => c.key === (req.query.card || 'first'));
    if (!card || ![academicYearId, classId, subjectId].every((id) => mongoose.isValidObjectId(id))) {
      return res.status(400).json({ message: 'Select an academic year, Mustawa and subject.' });
    }
    if (req.user.role === 'teacher' && !isTeacherAssigned(req.teacher, classId, subjectId)) {
      return res.status(403).json({ message: 'You are not assigned to this Mustawa and subject.' });
    }

    const [typeA, typeB] = card.types;
    const scope = { academicYear: academicYearId, class: classId, subject: subjectId };
    const [exams, results, rule] = await Promise.all([
      Examination.find({ ...scope, type: { $in: card.types } }),
      Result.find({ ...scope, examType: { $in: card.types } }),
      GradingRule.getActiveRule(),
    ]);

    // Everyone who belonged to this Mustawa in that year: current members, students
    // since promoted (academic history) and anyone holding marks for it.
    const students = await Student.find({
      $or: [
        { currentClass: classId, currentAcademicYear: academicYearId, status: 'active' },
        { academicHistory: { $elemMatch: { academicYear: academicYearId, class: classId } } },
        { _id: { $in: results.map((r) => r.student) } },
      ],
    })
      .populate('user', 'fullName')
      .sort({ studentId: 1 });

    const fallback = defaultMaxMarksFor;
    const examInfo = card.types.map((type) => {
      const exam = exams.find((e) => e.type === type);
      return {
        type,
        label: EXAM_TYPE_LABELS[type],
        examId: exam?._id || null,
        maxMarks: exam?.maxMarks ?? fallback(type, rule),
        isPublished: Boolean(exam?.isPublished),
        canEdit: Boolean(exam) && (req.user.role === 'admin' || !exam.isPublished),
      };
    });
    const totalMax = examInfo[0].maxMarks + examInfo[1].maxMarks;
    const marks = new Map(results.map((r) => [`${r.student}|${r.examType}`, r.marksObtained]));

    const rows = students.map((s) => {
      const first = marks.get(`${s._id}|${typeA}`) ?? null;
      const second = marks.get(`${s._id}|${typeB}`) ?? null;
      return {
        _id: s._id,
        studentId: s.studentId,
        fullName: s.user?.fullName || 'Unknown',
        marks: [first, second],
      };
    });

    res.json({
      title: card.title,
      exams: examInfo,
      totalMax,
      passPercentage: rule.passPercentage,
      rows,
    });
  })
);

// GET /api/results/my-terms  (student: the Mustawa / academic year pairs they belong or belonged to)
router.get(
  '/my-terms',
  protect,
  authorize('student'),
  asyncHandler(async (req, res) => {
    const student = req.student;
    if (!student) return res.status(404).json({ message: 'Student profile not found.' });
    const id = (ref) => String(ref?._id || ref);
    const marked = await Result.find({ student: student._id }).select('academicYear class');
    const pairs = new Map();
    for (const item of [
      { academicYear: student.currentAcademicYear, class: student.currentClass },
      ...(student.academicHistory || []),
      ...marked,
    ]) {
      if (item.academicYear && item.class) {
        pairs.set(`${id(item.academicYear)}|${id(item.class)}`, [id(item.academicYear), id(item.class)]);
      }
    }
    const [years, classes] = await Promise.all([AcademicYear.find(), ClassModel.find()]);
    const terms = [...pairs.values()]
      .map(([yearId, classId]) => {
        const year = years.find((y) => id(y) === yearId);
        const cls = classes.find((c) => id(c) === classId);
        return year && cls
          ? { academicYearId: yearId, yearName: year.name, classId, className: cls.name, level: cls.level }
          : null;
      })
      .filter(Boolean)
      .sort((a, b) => b.yearName.localeCompare(a.yearName) || b.level - a.level);
    res.json(terms);
  })
);

// GET /api/results/my-result?academicYearId=&classId=&card=first|second
// The signed-in student's published card plus their position. No other student's marks are returned.
router.get(
  '/my-result',
  protect,
  authorize('student'),
  asyncHandler(async (req, res) => {
    const { academicYearId, classId } = req.query;
    const card = RESULT_CARDS.find((c) => c.key === req.query.card);
    if (!req.student) return res.status(404).json({ message: 'Student profile not found.' });
    if (!card || ![academicYearId, classId].every((v) => mongoose.isValidObjectId(v))) {
      return res.status(400).json({ message: 'Select a Mustawa and an examination.' });
    }
    const rule = await GradingRule.getActiveRule();
    const cards = await buildResultCards({
      studentId: req.student._id,
      classId,
      academicYearId,
      rule,
    });
    const mine = cards.find((c) => c.key === card.key);

    // Rank everyone whose card is complete from published marks; equal percentages share a position.
    let position = null;
    let rankedCount = 0;
    if (mine.complete) {
      const results = await Result.find({
        class: classId,
        academicYear: academicYearId,
        examType: { $in: card.types },
      }).select('student subject examType marksObtained maxMarks');
      const byStudent = new Map();
      for (const r of results) {
        const key = String(r.student);
        if (!byStudent.has(key)) byStudent.set(key, new Map());
        byStudent.get(key).set(`${r.subject}|${r.examType}`, r);
      }
      const needed = mine.subjects.flatMap((sub) => card.types.map((t) => `${sub.subjectId}|${t}`));
      const percentages = [];
      for (const marks of byStudent.values()) {
        if (!needed.every((k) => marks.has(k))) continue;
        const got = needed.reduce((n, k) => n + marks.get(k).marksObtained, 0);
        const max = needed.reduce((n, k) => n + marks.get(k).maxMarks, 0);
        percentages.push(Number(((got / max) * 100).toFixed(2)));
      }
      rankedCount = percentages.length;
      position = 1 + percentages.filter((p) => p > mine.percentage).length;
    }

    const { missing, ...rest } = mine;
    res.json({ ...rest, missingCount: missing.length, position, rankedCount, passPercentage: rule.passPercentage });
  })
);

// GET /api/results/ranking?academicYearId=&classId=&card=first|second|all
// Every student of a Mustawa ranked by percentage. Incomplete results are not ranked.
router.get(
  '/ranking',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const { academicYearId, classId } = req.query;
    const wanted = req.query.card || 'all';
    const defs = RESULT_CARDS.filter((c) => wanted === 'all' || c.key === wanted);
    if (!defs.length || ![academicYearId, classId].every((v) => mongoose.isValidObjectId(v))) {
      return res.status(400).json({ message: 'Select an academic year and Mustawa.' });
    }

    const rule = await GradingRule.getActiveRule();
    const marked = await Result.distinct('student', { academicYear: academicYearId, class: classId });
    const students = await Student.find({
      $or: [
        { currentClass: classId, currentAcademicYear: academicYearId, status: 'active' },
        { academicHistory: { $elemMatch: { academicYear: academicYearId, class: classId } } },
        { _id: { $in: marked } },
      ],
    }).populate('user', 'fullName');

    const subjects = new Map();
    const rows = await Promise.all(
      students.map(async (s) => {
        const all = await buildResultCards({ studentId: s._id, classId, academicYearId, rule });
        const cards = all.filter((c) => defs.some((d) => d.key === c.key));
        const complete = cards.every((c) => c.complete);
        const scores = {};
        for (const card of cards) {
          for (const sub of card.subjects) {
            const id = String(sub.subjectId);
            subjects.set(id, sub.subjectName);
            const entry = scores[id] || { got: 0, max: 0, complete: true };
            entry.complete = entry.complete && sub.complete;
            entry.got += sub.combined || 0;
            entry.max += sub.combinedMax || 0;
            scores[id] = entry;
          }
        }
        const total = complete ? cards.reduce((n, c) => n + c.totalObtained, 0) : null;
        const max = complete ? cards.reduce((n, c) => n + c.totalMax, 0) : null;
        const percentage = complete && max > 0 ? Number(((total / max) * 100).toFixed(2)) : null;
        return {
          _id: s._id,
          studentId: s.studentId,
          fullName: s.user?.fullName || 'Unknown',
          scores: Object.fromEntries(
            Object.entries(scores).map(([id, v]) => [id, v.complete ? Number(v.got.toFixed(2)) : null])
          ),
          total: total === null ? null : Number(total.toFixed(2)),
          max,
          percentage,
          grade: percentage === null ? null : rule.resolveGrade(percentage).grade,
          status: percentage === null ? 'INCOMPLETE' : percentage >= rule.passPercentage ? 'PASS' : 'FAIL',
        };
      })
    );

    // Best first; equal percentages share a position; incomplete students go last.
    rows.sort((a, b) => (b.percentage ?? -1) - (a.percentage ?? -1) || a.fullName.localeCompare(b.fullName));
    for (const row of rows) {
      row.position =
        row.percentage === null ? null : 1 + rows.filter((r) => (r.percentage ?? -1) > row.percentage).length;
    }

    res.json({
      subjects: [...subjects].map(([_id, name]) => ({ _id, name })).sort((a, b) => a.name.localeCompare(b.name)),
      rows,
    });
  })
);

// GET /api/results
router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const { examId, classId, subjectId, academicYearId, studentId, examType } = req.query;
    const filter = {};

    if (examId) filter.examination = examId;
    if (academicYearId && academicYearId !== 'all') filter.academicYear = academicYearId;
    if (examType && examType !== 'all') filter.examType = examType;

    if (req.user.role === 'student') {
      if (!req.student) return res.status(404).json({ message: 'Student profile not found.' });
      filter.student = req.student._id;
      if (classId && classId !== 'all') filter.class = classId;
      if (subjectId && subjectId !== 'all') filter.subject = subjectId;
    } else if (req.user.role === 'teacher') {
      const pairs = (req.teacher?.assignments || []).map((a) => ({
        class: a.class?._id || a.class,
        subject: a.subject?._id || a.subject,
      }));
      if (pairs.length === 0) return res.json([]);
      filter.$or = pairs;
      if (classId && classId !== 'all') filter.class = classId;
      if (subjectId && subjectId !== 'all') filter.subject = subjectId;
      if (studentId) filter.student = studentId;
    } else {
      if (classId && classId !== 'all') filter.class = classId;
      if (subjectId && subjectId !== 'all') filter.subject = subjectId;
      if (studentId) filter.student = studentId;
    }

    const results = await Result.find(filter)
      .populate('examination', 'title type examDate isPublished status')
      .populate({
        path: 'student',
        select: 'studentId currentClass status',
        populate: { path: 'user', select: 'fullName email' },
      })
      .populate('class', 'name code level')
      .populate('subject', 'name code')
      .populate('academicYear', 'name')
      .sort({ createdAt: -1 });

    res.json(results);
  })
);

// GET /api/results/exam/:examId/entry-sheet (Admin or assigned Teacher)
router.get(
  '/exam/:examId/entry-sheet',
  protect,
  authorize('admin', 'teacher'),
  asyncHandler(async (req, res) => {
    const exam = await Examination.findById(req.params.examId)
      .populate('class', 'name code level isFinalClass')
      .populate('subject', 'name code')
      .populate('academicYear', 'name');

    if (!exam) return res.status(404).json({ message: 'Examination not found.' });

    if (
      req.user.role === 'teacher' &&
      !isTeacherAssigned(req.teacher, exam.class._id, exam.subject._id)
    ) {
      return res.status(403).json({
        message: 'You are not assigned to enter marks for this Mustawa and subject.',
      });
    }

    const existingResults = await Result.find({ examination: exam._id });
    const existingMap = new Map(existingResults.map((r) => [r.student.toString(), r]));
    const existingStudentIds = existingResults.map((r) => r.student);

    // Include students currently enrolled in this class for this academic year OR who already have a result for this exam
    const students = await Student.find({
      $or: [
        { currentClass: exam.class._id, status: 'active' },
        { _id: { $in: existingStudentIds } },
      ],
    })
      .populate('user', 'fullName email')
      .sort({ studentId: 1 });

    const rule = await GradingRule.getActiveRule();

    const rows = students.map((s) => {
      const r = existingMap.get(s._id.toString());
      return {
        studentId: s._id,
        studentCode: s.studentId,
        fullName: s.user?.fullName || 'Unknown',
        status: s.status,
        marksObtained: r ? r.marksObtained : '',
        maxMarks: exam.maxMarks,
        percentage: r ? r.percentage : null,
        grade: r ? r.grade : '',
        remark: r ? r.remark : '',
        resultId: r?._id || null,
      };
    });

    res.json({
      exam,
      passPercentage: rule.passPercentage,
      gradeScale: rule.gradeScale,
      hasExistingMarks: existingResults.length > 0,
      rows,
    });
  })
);

// POST /api/results/exam/:examId/bulk (Admin or assigned Teacher saves marks)
router.post(
  '/exam/:examId/bulk',
  protect,
  authorize('admin', 'teacher'),
  [body('entries').isArray({ min: 1 }).withMessage('Marks entries are required')],
  validateRequest,
  asyncHandler(async (req, res) => {
    const exam = await Examination.findById(req.params.examId);
    if (!exam) return res.status(404).json({ message: 'Examination not found.' });

    if (req.user.role === 'teacher') {
      if (!isTeacherAssigned(req.teacher, exam.class, exam.subject)) {
        return res.status(403).json({
          message: 'Access denied: you are not assigned to this Mustawa and subject.',
        });
      }
      if (exam.isPublished) {
        return res.status(403).json({
          message: 'Marks cannot be modified by teachers after results are published.',
        });
      }
    }

    const rule = await GradingRule.getActiveRule();
    const { entries, editReason = '' } = req.body;
    const trimmedReason = String(editReason || '').trim();

    // Detect if any previously saved marks are being modified
    const existingResults = await Result.find({ examination: exam._id }).populate({
      path: 'student',
      select: 'studentId user',
      populate: { path: 'user', select: 'fullName' },
    });
    const existingMap = new Map(existingResults.map((r) => [String(r.student?._id || r.student), r]));
    const markChanges = [];
    for (const item of entries) {
      if (item.marksObtained === '' || item.marksObtained === null || item.marksObtained === undefined) continue;
      const oldRec = existingMap.get(String(item.studentId));
      const nextMarks = Number(item.marksObtained);
      if (oldRec && !Number.isNaN(nextMarks) && Number(oldRec.marksObtained) !== nextMarks) {
        markChanges.push({
          studentName: oldRec.student?.user?.fullName || 'Arday',
          studentCode: oldRec.student?.studentId || '',
          from: String(oldRec.marksObtained),
          to: String(nextMarks),
        });
      }
    }

    if (markChanges.length > 0 && req.user.role === 'teacher' && trimmedReason.length < 3) {
      return res.status(400).json({
        message: 'Fadlan geli sababta aad u beddelayso dhibcaha ardayda (ugu yaraan 3 xaraf).',
      });
    }

    const saved = [];

    for (const item of entries) {
      if (item.marksObtained === '' || item.marksObtained === null || item.marksObtained === undefined) {
        continue;
      }
      const marks = Number(item.marksObtained);
      if (Number.isNaN(marks) || marks < 0 || marks > exam.maxMarks) {
        return res.status(400).json({
          message: `Invalid marks (${item.marksObtained}). Marks must be between 0 and ${exam.maxMarks}.`,
        });
      }

      const percentage = Number(((marks / exam.maxMarks) * 100).toFixed(2));
      const { grade, remark } = rule.resolveGrade(percentage);

      const doc = await Result.findOneAndUpdate(
        { examination: exam._id, student: item.studentId },
        {
          $set: {
            academicYear: exam.academicYear,
            class: exam.class,
            subject: exam.subject,
            examType: exam.type,
            marksObtained: marks,
            maxMarks: exam.maxMarks,
            percentage,
            grade,
            remark: item.remark || remark,
            isPublished: true, // students see marks as soon as they are saved
            enteredBy: req.user._id,
          },
        },
        { new: true, upsert: true }
      );
      saved.push(doc);
    }

    if (saved.length > 0 && exam.status === 'scheduled') {
      exam.status = 'completed';
      await exam.save();
    }

    if (markChanges.length > 0 && trimmedReason) {
      await ActivityLog.create({
        action: 'mark_edit',
        actor: req.user._id,
        teacher: req.teacher?._id || null,
        class: exam.class,
        subject: exam.subject,
        examination: exam._id,
        reason: trimmedReason,
        changes: markChanges,
      });
    }

    // Once every Final mark is in: lock marks, create the next year and promote.
    const promotion = saved.length
      ? await finalizeIfFinalsComplete({
          classId: exam.class,
          academicYearId: exam.academicYear,
          userId: req.user._id,
        })
      : null;

    res.json({
      message: `Saved marks for ${saved.length} student(s).`,
      savedCount: saved.length,
      promotion: promotion?.executed
        ? {
            promotedCount: promotion.promotedCount,
            graduatedCount: promotion.graduatedCount,
            failedCount: promotion.failedCount,
            incompleteCount: promotion.incompleteCount,
            nextAcademicYear: promotion.nextAcademicYear?.name || null,
            nextAcademicYearCreated: promotion.nextAcademicYearCreated,
          }
        : null,
    });
  })
);

// GET /api/results/report-card/:studentId (Printable Academic Report Card)
router.get(
  '/report-card/:studentId',
  protect,
  asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    const { academicYearId, classId } = req.query;

    const student = await Student.findById(studentId)
      .populate('user', 'fullName email phone')
      .populate('currentClass', 'name code level isFinalClass')
      .populate('currentAcademicYear', 'name startDate endDate');

    if (!student) return res.status(404).json({ message: 'Student not found.' });

    // RBAC checks
    if (req.user.role === 'student' && student.user._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only view your own report card.' });
    }
    if (req.user.role === 'teacher') {
      const assignedClassIds = getTeacherAssignedClassIds(req.teacher);
      const studentClassId = student.currentClass?._id?.toString();
      if (!assignedClassIds.includes(studentClassId) && (!classId || !assignedClassIds.includes(classId))) {
        return res.status(403).json({ message: 'Student is outside your assigned Mustawas.' });
      }
    }

    // Determine which academic year & class to render report card for
    const resultFilter = { student: student._id };

    const availableResults = await Result.find(resultFilter)
      .populate('academicYear', 'name startDate endDate')
      .populate('class', 'name code level isFinalClass')
      .populate('subject', 'name code creditHours')
      .sort({ createdAt: -1 });

    // Available academic year / class combinations for dropdown switcher
    const termMap = new Map();
    for (const r of availableResults) {
      if (!r.academicYear || !r.class) continue;
      const key = `${r.academicYear._id}_${r.class._id}`;
      if (!termMap.has(key)) {
        termMap.set(key, {
          academicYearId: r.academicYear._id,
          academicYearName: r.academicYear.name,
          classId: r.class._id,
          className: r.class.name,
        });
      }
    }
    const availableTerms = Array.from(termMap.values());

    let selectedYearId = academicYearId;
    let selectedClassId = classId;

    if (!selectedYearId && availableTerms.length > 0) {
      selectedYearId = availableTerms[0].academicYearId.toString();
      selectedClassId = selectedClassId || availableTerms[0].classId.toString();
    } else if (!selectedYearId) {
      selectedYearId = student.currentAcademicYear?._id?.toString();
      selectedClassId = selectedClassId || student.currentClass?._id?.toString();
    }

    const filteredResults = availableResults.filter((r) => {
      if (!r.academicYear || !r.class || !r.subject) return false;
      const matchYear = r.academicYear._id.toString() === selectedYearId?.toString();
      const matchClass = selectedClassId
        ? r.class._id.toString() === selectedClassId.toString()
        : true;
      return matchYear && matchClass;
    });

    const rule = await GradingRule.getActiveRule();
    const subjectMap = new Map();
    const totals = {};
    for (const t of EXAM_TYPES) totals[t] = { obtained: 0, max: 0 };

    for (const r of filteredResults) {
      if (!totals[r.examType]) continue;
      const sId = r.subject._id.toString();
      if (!subjectMap.has(sId)) {
        const base = {
          subjectId: r.subject._id,
          subjectName: r.subject.name,
          subjectCode: r.subject.code,
          creditHours: r.subject.creditHours || 3,
          combinedTotal: 0,
          combinedMax: 0,
          percentage: 0,
          grade: '-',
          remark: '',
        };
        for (const t of EXAM_TYPES) {
          base[`${t}Marks`] = null;
          base[`${t}Max`] = 0;
        }
        subjectMap.set(sId, base);
      }
      const entry = subjectMap.get(sId);
      entry[`${r.examType}Marks`] = r.marksObtained;
      entry[`${r.examType}Max`] = r.maxMarks;
      totals[r.examType].obtained += r.marksObtained;
      totals[r.examType].max += r.maxMarks;
    }

    const subjects = Array.from(subjectMap.values()).map((s) => {
      const combinedTotal = Number(EXAM_TYPES.reduce((n, t) => n + (s[`${t}Marks`] || 0), 0).toFixed(2));
      const combinedMax = Number(EXAM_TYPES.reduce((n, t) => n + (s[`${t}Max`] || 0), 0).toFixed(2));
      const percentage = combinedMax > 0 ? Number(((combinedTotal / combinedMax) * 100).toFixed(2)) : 0;
      const resolved = rule.resolveGrade(percentage);
      return { ...s, combinedTotal, combinedMax, percentage, grade: resolved.grade, remark: resolved.remark };
    });

    const r2 = (n) => Number(n.toFixed(2));
    const cards =
      selectedYearId && selectedClassId
        ? await buildResultCards({
            studentId: student._id,
            classId: selectedClassId,
            academicYearId: selectedYearId,
            rule,
          })
        : [];
    const monthly1Obtained = r2(totals.monthly1.obtained);
    const monthly1Max = r2(totals.monthly1.max);
    const monthly2Obtained = r2(totals.monthly2.obtained);
    const monthly2Max = r2(totals.monthly2.max);
    const midtermObtained = r2(totals.midterm.obtained);
    const midtermMax = r2(totals.midterm.max);
    const finalObtained = r2(totals.final.obtained);
    const finalMax = r2(totals.final.max);
    const totalObtained = r2(EXAM_TYPES.reduce((n, t) => n + totals[t].obtained, 0));
    const totalMax = r2(EXAM_TYPES.reduce((n, t) => n + totals[t].max, 0));
    const combinedPercentage = totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(2)) : 0;
    const overallGrade = totalMax > 0 ? rule.resolveGrade(combinedPercentage) : { grade: '-', gpa: 0, remark: 'Pending' };

    const [academicYearDoc, classDoc, promotionRecord, attendanceRecords] = await Promise.all([
      selectedYearId ? AcademicYear.findById(selectedYearId) : null,
      selectedClassId ? ClassModel.findById(selectedClassId) : null,
      selectedYearId && selectedClassId
        ? PromotionRecord.findOne({
            student: student._id,
            academicYear: selectedYearId,
            fromClass: selectedClassId,
          })
            .populate('fromClass', 'name code')
            .populate('toClass', 'name code')
        : null,
      Attendance.find({
        student: student._id,
        ...(selectedYearId ? { academicYear: selectedYearId } : {}),
      }),
    ]);

    const attTotal = attendanceRecords.length;
    const attPresent = attendanceRecords.filter((a) => a.status === 'present').length;
    const attLate = attendanceRecords.filter((a) => a.status === 'late').length;
    const attAbsent = attendanceRecords.filter((a) => a.status === 'absent').length;
    const attExcused = attendanceRecords.filter((a) => a.status === 'excused').length;

    res.json({
      institute: {
        name: 'MachadKaab Institute',
        tagline: 'Excellence in Academic & Professional Education',
        address: 'Mogadishu, Somalia',
        email: 'registrar@machadkaab.edu',
      },
      student: {
        _id: student._id,
        studentId: student.studentId,
        fullName: student.user?.fullName,
        email: student.user?.email,
        gender: student.gender,
        guardianName: student.guardianName,
        guardianPhone: student.guardianPhone,
        status: student.status,
        currentClass: student.currentClass,
      },
      term: {
        academicYear: academicYearDoc || student.currentAcademicYear,
        class: classDoc || student.currentClass,
      },
      availableTerms,
      cards,
      subjects,
      summary: {
        monthly1Obtained,
        monthly1Max,
        midtermObtained,
        midtermMax,
        monthly2Obtained,
        monthly2Max,
        finalObtained,
        finalMax,
        totalObtained,
        totalMax,
        combinedPercentage,
        grade: overallGrade.grade,
        gpa: overallGrade.gpa,
        remark: overallGrade.remark,
        passThreshold: rule.passPercentage,
        resultStatus:
          totalMax === 0
            ? 'PENDING'
            : combinedPercentage >= rule.passPercentage
            ? 'PASS'
            : 'FAIL',
      },
      promotion: promotionRecord,
      attendance: {
        totalDays: attTotal,
        present: attPresent,
        late: attLate,
        absent: attAbsent,
        excused: attExcused,
        rate: attTotal > 0 ? Number((((attPresent + attLate) / attTotal) * 100).toFixed(1)) : 0,
      },
      gradeScale: rule.gradeScale,
      generatedAt: new Date(),
    });
  })
);

export default router;
