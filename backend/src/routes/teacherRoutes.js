import express from 'express';
import { body } from 'express-validator';
import User from '../models/User.js';
import Teacher from '../models/Teacher.js';
import Student from '../models/Student.js';
import Attendance from '../models/Attendance.js';
import Result from '../models/Result.js';
import Payroll from '../models/Payroll.js';
import ActivityLog from '../models/ActivityLog.js';
import { protect, authorize } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/errorHandler.js';
import { generateTeacherId } from '../utils/idGenerator.js';

const router = express.Router();

const populateTeacher = (query) =>
  query
    .populate('user', 'fullName email phone isActive lastLogin')
    .populate('assignedClassIds', 'name code level')
    .populate('assignedSubjectIds', 'name code')
    .populate('assignments.class', 'name code level')
    .populate('assignments.subject', 'name code')
    .populate('assignments.academicYear', 'name isCurrent');

const formatTeacher = (t) => {
  const obj = t.toObject ? t.toObject() : { ...t };
  const classMap = new Map();
  (obj.assignedClassIds || []).forEach((c) => {
    if (c && c._id) classMap.set(String(c._id), c);
  });
  (obj.assignments || []).forEach((a) => {
    if (a.class && a.class._id) classMap.set(String(a.class._id), a.class);
  });

  const subjectMap = new Map();
  (obj.assignedSubjectIds || []).forEach((s) => {
    if (s && s._id) subjectMap.set(String(s._id), s);
  });
  (obj.assignments || []).forEach((a) => {
    if (a.subject && a.subject._id) subjectMap.set(String(a.subject._id), a.subject);
  });

  return {
    ...obj,
    teacherCode: obj.employeeId,
    fullName: obj.user?.fullName || '',
    email: obj.user?.email || '',
    phone: obj.user?.phone || '',
    title: obj.title || (obj.gender === 'female' ? 'Ustaadah' : 'Ustaad'),
    classCount: classMap.size,
    subjectCount: subjectMap.size,
    slotCount: (obj.assignments || []).length,
  };
};

// GET /api/teachers/my-assignments (Teacher portal)
router.get(
  '/my-assignments',
  protect,
  authorize('teacher'),
  asyncHandler(async (req, res) => {
    const teacher = await Teacher.findOne({ user: req.user._id })
      .populate('user', 'fullName email phone')
      .populate('assignments.class', 'name code level isFinalClass')
      .populate('assignments.subject', 'name code creditHours')
      .populate('assignments.academicYear', 'name isCurrent status');

    if (!teacher) {
      return res.status(404).json({ message: 'Teacher profile not found.' });
    }

    const classIds = [
      ...new Set(teacher.assignments.map((a) => a.class?._id?.toString()).filter(Boolean)),
    ];

    const counts = await Student.aggregate([
      { $match: { status: 'active', currentClass: { $ne: null } } },
      { $group: { _id: '$currentClass', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.filter((c) => c._id).map((c) => [c._id.toString(), c.count]));

    const assignmentsWithCounts = teacher.assignments.map((a) => ({
      _id: a._id,
      class: a.class,
      subject: a.subject,
      academicYear: a.academicYear,
      studentCount: countMap.get(a.class?._id?.toString()) || 0,
    }));

    res.json({
      teacher,
      assignedClassCount: classIds.length,
      assignments: assignmentsWithCounts,
    });
  })
);

// GET /api/teachers (Admin)
router.get(
  '/',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const { search, status } = req.query;
    const filter = {};
    if (status && status !== 'all') filter.status = status;

    let teachers = await populateTeacher(Teacher.find(filter)).sort({ createdAt: -1 });
    let formatted = teachers.map(formatTeacher);

    if (search) {
      const q = search.toLowerCase();
      formatted = formatted.filter(
        (t) =>
          t.employeeId.toLowerCase().includes(q) ||
          t.fullName.toLowerCase().includes(q) ||
          t.title.toLowerCase().includes(q) ||
          t.email.toLowerCase().includes(q) ||
          t.phone.toLowerCase().includes(q) ||
          (t.specialization || '').toLowerCase().includes(q) ||
          (t.qualification || '').toLowerCase().includes(q)
      );
    }

    res.json(formatted);
  })
);

// GET /api/teachers/:id/profile (Full Teacher Profile & Activity Aggregation)
router.get(
  '/:id/profile',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const teacherDoc = await populateTeacher(Teacher.findById(req.params.id));
    if (!teacherDoc) return res.status(404).json({ message: 'Teacher not found.' });

    const teacher = formatTeacher(teacherDoc);
    const userId = teacherDoc.user?._id || teacherDoc.user;

    // 1. Unique merged classes with role tag
    const classMap = new Map();
    (teacherDoc.assignedClassIds || []).forEach((c) => {
      if (c && c._id) {
        classMap.set(String(c._id), {
          _id: c._id,
          name: c.name,
          code: c.code,
          level: c.level,
          role: 'Assigned',
        });
      }
    });
    (teacherDoc.assignments || []).forEach((a) => {
      if (a.class && a.class._id) {
        const key = String(a.class._id);
        if (classMap.has(key)) {
          const existing = classMap.get(key);
          if (!existing.role.includes('Subject')) existing.role = 'Assigned & Subject';
        } else {
          classMap.set(key, {
            _id: a.class._id,
            name: a.class.name,
            code: a.class.code,
            level: a.class.level,
            role: 'Subject Teacher',
          });
        }
      }
    });
    const classes = [...classMap.values()];
    const classIds = classes.map((c) => c._id);

    // 2. Unique merged subjects
    const subjectMap = new Map();
    (teacherDoc.assignedSubjectIds || []).forEach((s) => {
      if (s && s._id) subjectMap.set(String(s._id), s.toObject ? s.toObject() : s);
    });
    (teacherDoc.assignments || []).forEach((a) => {
      if (a.subject && a.subject._id) {
        subjectMap.set(String(a.subject._id), a.subject.toObject ? a.subject.toObject() : a.subject);
      }
    });
    const subjects = [...subjectMap.values()];

    // 3. Parallel queries for students, attendance, results, payrolls
    const [totalStudentsTaught, attendanceDocs, examResultsDocs, examResultsRecordedCount, payrolls, auditLogs] =
      await Promise.all([
        classIds.length
          ? Student.countDocuments({ currentClass: { $in: classIds }, status: 'active' })
          : Promise.resolve(0),
        userId
          ? Attendance.find({ recordedBy: userId })
              .populate({
                path: 'student',
                select: 'studentId user',
                populate: { path: 'user', select: 'fullName' },
              })
              .populate('class', 'name')
              .sort({ date: -1 })
              .limit(400)
          : Promise.resolve([]),
        userId
          ? Result.find({ enteredBy: userId })
              .populate({
                path: 'student',
                select: 'studentId user',
                populate: { path: 'user', select: 'fullName' },
              })
              .populate('class', 'name')
              .populate('subject', 'name code')
              .populate('examination', 'title type')
              .sort({ createdAt: -1 })
              .limit(40)
          : Promise.resolve([]),
        userId ? Result.countDocuments({ enteredBy: userId }) : Promise.resolve(0),
        Payroll.find({ teacherId: teacherDoc._id }).sort({ paidDate: -1, createdAt: -1 }).limit(12),
        userId
          ? ActivityLog.find({ actor: userId })
              .populate('class', 'name')
              .populate('subject', 'name')
              .populate('examination', 'title type')
              .sort({ createdAt: -1 })
              .limit(25)
          : Promise.resolve([]),
      ]);

    // Group attendance sessions by date__classId
    const sessionMap = new Map();
    for (const rec of attendanceDocs) {
      const dateStr = rec.date ? new Date(rec.date).toISOString().slice(0, 10) : '—';
      const classIdStr = String(rec.class?._id || rec.class || '');
      const key = `${dateStr}__${classIdStr}`;
      if (!sessionMap.has(key)) {
        sessionMap.set(key, {
          key,
          date: dateStr,
          className: rec.class?.name || 'Mustawa',
          presentCount: 0,
          absentCount: 0,
          lateCount: 0,
          excusedCount: 0,
          students: [],
        });
      }
      const sess = sessionMap.get(key);
      if (rec.status === 'present') sess.presentCount += 1;
      else if (rec.status === 'absent') sess.absentCount += 1;
      else if (rec.status === 'late') sess.lateCount += 1;
      else if (rec.status === 'excused') sess.excusedCount += 1;
      sess.students.push({
        _id: rec._id,
        studentName: rec.student?.user?.fullName || 'Arday',
        studentId: rec.student?.studentId || '',
        status: rec.status,
      });
    }
    const attendanceSessions = [...sessionMap.values()].slice(0, 20);

    // Timetable summary derived from class-subject assignments
    const timetable = (teacherDoc.assignments || []).map((a, idx) => ({
      _id: a._id || idx,
      className: a.class?.name || 'Mustawa',
      subjectName: a.subject?.name || 'Maaddo',
      subjectCode: a.subject?.code || '',
      academicYear: a.academicYear?.name || '',
    }));

    const totalSalaryPaid = payrolls
      .filter((p) => p.status === 'paid')
      .reduce((sum, p) => sum + (Number(p.netSalary) || 0), 0);

    res.json({
      teacher,
      classes,
      subjects,
      timetable,
      attendanceSessions,
      teacherAttendance: [],
      examResultsRecorded: examResultsDocs,
      payrolls,
      auditLogs,
      stats: {
        monthlySalary: teacher.monthlySalary || 0,
        totalSalaryPaid,
        totalClasses: classes.length,
        totalSubjects: subjects.length,
        totalTimetableSlots: timetable.length,
        totalStudentsTaught,
        sessionsTaughtCount: attendanceSessions.length,
        attendanceRecordedCount: attendanceDocs.length,
        presentDays: 0,
        absentDays: 0,
        lateDays: 0,
        excusedDays: 0,
        examResultsRecordedCount,
      },
    });
  })
);

// POST /api/teachers (Admin)
router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('fullName').trim().notEmpty().withMessage('Full name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('password')
      .optional({ values: 'falsy' })
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters'),
  ],
  validateRequest,
  asyncHandler(async (req, res) => {
    const {
      title,
      fullName,
      email,
      password,
      phone,
      gender,
      qualification,
      specialization,
      address,
      assignedClassIds,
      assignedSubjectIds,
      assignments,
    } = req.body;

    const cleanEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(409).json({ message: 'Email-kan horey ayaa loo diiwaangeliyay.' });
    }

    const resolvedGender = gender || (title === 'Ustaadah' ? 'female' : 'male');

    const user = await User.create({
      fullName: fullName.trim(),
      email: cleanEmail,
      password: password || 'teacher123',
      role: 'teacher',
      phone: phone || '',
    });

    try {
      const employeeId = await generateTeacherId();
      const teacher = await Teacher.create({
        user: user._id,
        employeeId,
        title: title || (resolvedGender === 'female' ? 'Ustaadah' : 'Sheikh'),
        gender: resolvedGender,
        qualification: qualification || 'Ijaazah & Sharia Degree',
        specialization: specialization || 'Fiqh & Sharia',
        monthlySalary: Math.max(0, Number(req.body.monthlySalary) || 0),
        address: address || '',
        assignedClassIds: Array.isArray(assignedClassIds) ? assignedClassIds : [],
        assignedSubjectIds: Array.isArray(assignedSubjectIds) ? assignedSubjectIds : [],
        assignments: Array.isArray(assignments) ? assignments : [],
      });

      const populated = await populateTeacher(Teacher.findById(teacher._id));
      res.status(201).json(formatTeacher(populated));
    } catch (err) {
      await User.findByIdAndDelete(user._id);
      throw err;
    }
  })
);

// PUT /api/teachers/:id (Admin)
router.put(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const teacher = await Teacher.findById(req.params.id);
    if (!teacher) return res.status(404).json({ message: 'Teacher not found.' });

    const {
      title,
      fullName,
      email,
      phone,
      isActive,
      gender,
      qualification,
      specialization,
      address,
      status,
      assignedClassIds,
      assignedSubjectIds,
      assignments,
    } = req.body;

    const user = await User.findById(teacher.user);
    if (user) {
      if (fullName !== undefined) user.fullName = fullName.trim();
      if (email !== undefined) user.email = email.toLowerCase().trim();
      if (phone !== undefined) user.phone = phone;
      if (isActive !== undefined) user.isActive = Boolean(isActive);
      await user.save();
    }

    if (title !== undefined) teacher.title = title;
    if (gender !== undefined) teacher.gender = gender;
    if (qualification !== undefined) teacher.qualification = qualification;
    if (specialization !== undefined) teacher.specialization = specialization;
    if (req.body.monthlySalary !== undefined) {
      teacher.monthlySalary = Math.max(0, Number(req.body.monthlySalary) || 0);
    }
    if (address !== undefined) teacher.address = address;
    if (status !== undefined) teacher.status = status;
    if (Array.isArray(assignedClassIds)) teacher.assignedClassIds = assignedClassIds;
    if (Array.isArray(assignedSubjectIds)) teacher.assignedSubjectIds = assignedSubjectIds;
    if (Array.isArray(assignments)) teacher.assignments = assignments;

    await teacher.save();

    const populated = await populateTeacher(Teacher.findById(teacher._id));
    res.json(formatTeacher(populated));
  })
);

// PUT /api/teachers/:id/assignments (Admin assigns classes & subjects)
router.put(
  '/:id/assignments',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const teacher = await Teacher.findById(req.params.id);
    if (!teacher) return res.status(404).json({ message: 'Teacher not found.' });

    const { assignments } = req.body;
    if (!Array.isArray(assignments)) {
      return res.status(400).json({ message: 'Assignments must be an array.' });
    }

    const seen = new Set();
    const cleaned = [];
    for (const a of assignments) {
      if (!a.class || !a.subject || !a.academicYear) continue;
      const key = `${a.class}_${a.subject}_${a.academicYear}`;
      if (!seen.has(key)) {
        seen.add(key);
        cleaned.push({ class: a.class, subject: a.subject, academicYear: a.academicYear });
      }
    }

    teacher.assignments = cleaned;
    await teacher.save();

    const populated = await populateTeacher(Teacher.findById(teacher._id));
    res.json(formatTeacher(populated));
  })
);

// DELETE /api/teachers/:id (Admin)
router.delete(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const teacher = await Teacher.findById(req.params.id);
    if (!teacher) return res.status(404).json({ message: 'Teacher not found.' });

    await Promise.all([
      User.findByIdAndDelete(teacher.user),
      Teacher.findByIdAndDelete(teacher._id),
    ]);

    res.json({ message: 'Teacher deleted successfully.' });
  })
);

export default router;
