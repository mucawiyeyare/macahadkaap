import express from 'express';
import Student from '../models/Student.js';
import Teacher from '../models/Teacher.js';
import ClassModel from '../models/Class.js';
import Subject from '../models/Subject.js';
import Examination from '../models/Examination.js';
import Result from '../models/Result.js';
import PromotionRecord from '../models/PromotionRecord.js';
import Attendance from '../models/Attendance.js';
import { getFeeRecords } from '../services/financeService.js';
import Announcement from '../models/Announcement.js';
import GradingRule from '../models/GradingRule.js';
import Certificate from '../models/Certificate.js';
import { protect, authorize, getTeacherAssignedClassIds } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = express.Router();

// GET /api/analytics/admin
router.get(
  '/admin',
  protect,
  authorize('admin'),
  asyncHandler(async (_req, res) => {
    const [
      totalStudents,
      activeStudents,
      graduatedStudents,
      totalTeachers,
      totalClasses,
      totalSubjects,
      classes,
      results,
      promotions,
      attendanceRecords,
      payments,
      recentAnnouncements,
      upcomingExams,
      rule,
    ] = await Promise.all([
      Student.countDocuments(),
      Student.countDocuments({ status: 'active' }),
      Student.countDocuments({ status: 'graduated' }),
      Teacher.countDocuments({ status: 'active' }),
      ClassModel.countDocuments({ isActive: true }),
      Subject.countDocuments({ isActive: true }),
      ClassModel.find({ isActive: true }).sort({ level: 1 }),
      Result.find().populate('class', 'name').populate('subject', 'name'),
      PromotionRecord.find().populate('fromClass', 'name'),
      Attendance.find(),
      getFeeRecords(),
      Announcement.find().sort({ isPinned: -1, createdAt: -1 }).limit(5),
      Examination.find({ isPublished: false })
        .populate('class', 'name')
        .populate('subject', 'name')
        .sort({ examDate: 1 })
        .limit(6),
      GradingRule.getActiveRule(),
    ]);

    // Class performance chart
    const classPerfMap = new Map();
    for (const cls of classes) {
      classPerfMap.set(cls._id.toString(), {
        name: cls.name,
        totalPct: 0,
        count: 0,
        passCount: 0,
      });
    }
    for (const r of results) {
      const cid = r.class?._id?.toString();
      if (cid && classPerfMap.has(cid)) {
        const entry = classPerfMap.get(cid);
        entry.totalPct += r.percentage;
        entry.count += 1;
        if (r.percentage >= rule.passPercentage) entry.passCount += 1;
      }
    }
    const classPerformance = Array.from(classPerfMap.values()).map((c) => ({
      name: c.name,
      avgScore: c.count > 0 ? Number((c.totalPct / c.count).toFixed(1)) : 0,
      passRate: c.count > 0 ? Number(((c.passCount / c.count) * 100).toFixed(1)) : 0,
    }));

    // Subject performance chart
    const subjectMap = new Map();
    for (const r of results) {
      const sName = r.subject?.name;
      if (!sName) continue;
      if (!subjectMap.has(sName)) subjectMap.set(sName, { name: sName, total: 0, count: 0 });
      const s = subjectMap.get(sName);
      s.total += r.percentage;
      s.count += 1;
    }
    const subjectPerformance = Array.from(subjectMap.values()).map((s) => ({
      name: s.name.length > 16 ? `${s.name.slice(0, 15)}…` : s.name,
      fullName: s.name,
      avgScore: s.count > 0 ? Number((s.total / s.count).toFixed(1)) : 0,
    }));

    // Grade distribution
    const gradeOrder = ['A+', 'A', 'B', 'C', 'D', 'F'];
    const gradeCounts = Object.fromEntries(gradeOrder.map((g) => [g, 0]));
    for (const r of results) {
      if (gradeCounts[r.grade] !== undefined) gradeCounts[r.grade] += 1;
    }
    const gradeDistribution = gradeOrder.map((grade) => ({ grade, count: gradeCounts[grade] }));

    // Attendance trend (last 8 dates)
    const dateMap = new Map();
    for (const a of attendanceRecords) {
      const key = new Date(a.date).toISOString().slice(0, 10);
      if (!dateMap.has(key)) dateMap.set(key, { date: key, present: 0, absent: 0, late: 0 });
      const d = dateMap.get(key);
      if (a.status === 'present') d.present += 1;
      else if (a.status === 'absent') d.absent += 1;
      else if (a.status === 'late') d.late += 1;
    }
    const attendanceTrend = Array.from(dateMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-8)
      .map((d) => ({ ...d, label: d.date.slice(5) }));

    const totalAtt = attendanceRecords.length;
    const attPresentLike = attendanceRecords.filter(
      (a) => a.status === 'present' || a.status === 'late'
    ).length;
    const attendanceRate = totalAtt > 0 ? Number(((attPresentLike / totalAtt) * 100).toFixed(1)) : 0;

    // Promotions summary
    const promoted = promotions.filter((p) => p.outcome === 'promoted').length;
    const failed = promotions.filter((p) => p.outcome === 'failed').length;
    const graduated = promotions.filter((p) => p.outcome === 'graduated').length;
    const promotionPassRate =
      promotions.length > 0
        ? Number((((promoted + graduated) / promotions.length) * 100).toFixed(1))
        : 0;

    // Payments summary
    const totalDue = payments.reduce((sum, p) => sum + p.amountDue, 0);
    const totalCollected = payments.reduce((sum, p) => sum + p.amountPaid, 0);
    const totalOutstanding = payments.reduce((sum, p) => sum + p.balance, 0);
    const unpaidInvoicesCount = payments.filter(
      (p) => p.status === 'unpaid' || p.status === 'partial' || p.status === 'overdue'
    ).length;
    const paymentBreakdown = [
      { name: 'Paid', value: payments.filter((p) => p.status === 'paid').length },
      { name: 'Partial', value: payments.filter((p) => p.status === 'partial').length },
      { name: 'Unpaid', value: payments.filter((p) => p.status === 'unpaid').length },
      { name: 'Overdue', value: payments.filter((p) => p.status === 'overdue').length },
    ];

    // Revenue trajectory by payment date (and by class as fallback if few dates)
    const payDateMap = new Map();
    const payClassMap = new Map();
    for (const cls of classes) {
      payClassMap.set(cls._id.toString(), { label: cls.name, amount: 0, due: 0 });
    }
    for (const p of payments) {
      const cid = p.class?.toString();
      if (cid && payClassMap.has(cid)) {
        const entry = payClassMap.get(cid);
        entry.amount += p.amountPaid || 0;
        entry.due += p.amountDue || 0;
      }
      if (p.amountPaid > 0) {
        const dt = new Date(p.paidDate || p.updatedAt || p.createdAt);
        const key = dt.toISOString().slice(0, 10);
        const label = dt.toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
        if (!payDateMap.has(key)) payDateMap.set(key, { date: key, label, amount: 0 });
        payDateMap.get(key).amount += p.amountPaid;
      }
    }
    const paymentDateTrend = Array.from(payDateMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-7);
    const revenueByClass = Array.from(payClassMap.values());
    const revenueTrend = paymentDateTrend.length >= 4 ? paymentDateTrend : revenueByClass;

    res.json({
      kpis: {
        totalStudents,
        activeStudents,
        graduatedStudents,
        totalTeachers,
        totalClasses,
        totalSubjects,
        attendanceRate,
        promotionPassRate,
        promotedCount: promoted,
        failedCount: failed,
        totalCollected,
        totalOutstanding,
        totalDue,
        unpaidInvoicesCount,
      },
      classPerformance,
      subjectPerformance,
      gradeDistribution,
      attendanceTrend,
      paymentBreakdown,
      revenueTrend,
      revenueByClass,
      promotionBreakdown: [
        { name: 'Promoted', value: promoted },
        { name: 'Graduated', value: graduated },
        { name: 'Retained (Failed)', value: failed },
      ],
      recentAnnouncements,
      upcomingExams,
    });
  })
);

// GET /api/analytics/teacher
router.get(
  '/teacher',
  protect,
  authorize('teacher'),
  asyncHandler(async (req, res) => {
    const teacher = req.teacher;
    if (!teacher) return res.status(404).json({ message: 'Teacher profile not found.' });

    const assignedClassIds = getTeacherAssignedClassIds(teacher);
    const pairs = teacher.assignments.map((a) => ({
      class: a.class?._id || a.class,
      subject: a.subject?._id || a.subject,
    }));

    const [studentsCount, exams, results, attendanceRecords, recentAnnouncements] =
      await Promise.all([
        Student.countDocuments({ currentClass: { $in: assignedClassIds }, status: 'active' }),
        pairs.length > 0
          ? Examination.find({ $or: pairs })
              .populate('class', 'name code')
              .populate('subject', 'name code')
              .populate('academicYear', 'name')
              .sort({ examDate: 1 })
          : [],
        pairs.length > 0
          ? Result.find({ $or: pairs }).populate('class', 'name').populate('subject', 'name')
          : [],
        Attendance.find({ class: { $in: assignedClassIds } }),
        Announcement.find({
          $or: [
            { targetUser: req.user._id },
            { targetUser: null, targetRole: { $in: ['all', 'teacher'] } },
          ],
        })
          .sort({ isPinned: -1, createdAt: -1 })
          .limit(5),
      ]);

    const avgScore =
      results.length > 0
        ? Number((results.reduce((s, r) => s + r.percentage, 0) / results.length).toFixed(1))
        : 0;

    const attRate =
      attendanceRecords.length > 0
        ? Number(
            (
              (attendanceRecords.filter((a) => a.status === 'present' || a.status === 'late')
                .length /
                attendanceRecords.length) *
              100
            ).toFixed(1)
          )
        : 0;

    // Performance by assigned class + subject
    const perfMap = new Map();
    for (const r of results) {
      const label = `${r.class?.name || ''} · ${r.subject?.name || ''}`;
      if (!perfMap.has(label)) perfMap.set(label, { label, total: 0, count: 0 });
      const item = perfMap.get(label);
      item.total += r.percentage;
      item.count += 1;
    }
    const assignmentPerformance = Array.from(perfMap.values()).map((p) => ({
      name: p.label.length > 22 ? `${p.label.slice(0, 21)}…` : p.label,
      fullName: p.label,
      avgScore: Number((p.total / p.count).toFixed(1)),
    }));

    res.json({
      kpis: {
        assignedClasses: assignedClassIds.length,
        assignedSubjects: teacher.assignments.length,
        totalStudents: studentsCount,
        pendingExams: exams.filter((e) => !e.isPublished).length,
        publishedExams: exams.filter((e) => e.isPublished).length,
        avgScore,
        attendanceRate: attRate,
      },
      assignments: teacher.assignments,
      assignmentPerformance,
      upcomingExams: exams.slice(0, 8),
      recentAnnouncements,
    });
  })
);

// GET /api/analytics/student
router.get(
  '/student',
  protect,
  authorize('student'),
  asyncHandler(async (req, res) => {
    const student = req.student;
    if (!student) return res.status(404).json({ message: 'Student profile not found.' });

    const [results, attendanceRecords, payments, promotions, recentAnnouncements, rule, certificate] =
      await Promise.all([
        Result.find({ student: student._id })
          .populate('subject', 'name code')
          .populate('class', 'name')
          .populate('academicYear', 'name')
          .sort({ createdAt: -1 }),
        Attendance.find({ student: student._id }),
        getFeeRecords({ studentId: student._id }),
        PromotionRecord.find({ student: student._id })
          .populate('fromClass', 'name')
          .populate('toClass', 'name')
          .populate('academicYear', 'name')
          .sort({ executedAt: -1 }),
        Announcement.find({
          $or: [
            { targetUser: req.user._id },
            {
              targetUser: null,
              targetRole: { $in: ['all', 'student'] },
              $or: [
                { targetClass: null },
                { targetClass: student.currentClass?._id || student.currentClass },
              ],
            },
          ],
        })
          .sort({ isPinned: -1, createdAt: -1 })
          .limit(5),
        GradingRule.getActiveRule(),
        Certificate.findOne({ student: student._id })
          .populate('graduatingClass', 'name code')
          .populate('academicYear', 'name')
          .sort({ issuedAt: -1 }),
      ]);

    // Group subject performance (latest term with results)
    const latestYearId = results[0]?.academicYear?._id?.toString();
    const latestClassId = results[0]?.class?._id?.toString();
    const termResults = results.filter(
      (r) =>
        r.academicYear?._id?.toString() === latestYearId &&
        r.class?._id?.toString() === latestClassId
    );

    const subjMap = new Map();
    let totalObt = 0;
    let totalMax = 0;
    for (const r of termResults) {
      const name = r.subject?.name || 'Subject';
      if (!subjMap.has(name)) {
        subjMap.set(name, { name, midterm: 0, final: 0, total: 0, max: 0 });
      }
      const s = subjMap.get(name);
      if (r.examType === 'midterm') s.midterm += r.marksObtained;
      if (r.examType === 'final') s.final += r.marksObtained;
      s.total += r.marksObtained;
      s.max += r.maxMarks;
      totalObt += r.marksObtained;
      totalMax += r.maxMarks;
    }

    const subjectScores = Array.from(subjMap.values()).map((s) => ({
      name: s.name.length > 15 ? `${s.name.slice(0, 14)}…` : s.name,
      fullName: s.name,
      midterm: s.midterm,
      final: s.final,
      percentage: s.max > 0 ? Number(((s.total / s.max) * 100).toFixed(1)) : 0,
    }));

    const overallPercentage =
      totalMax > 0 ? Number(((totalObt / totalMax) * 100).toFixed(1)) : 0;
    const overallGrade = totalMax > 0 ? rule.resolveGrade(overallPercentage).grade : '-';

    const attPresent = attendanceRecords.filter((a) => a.status === 'present').length;
    const attLate = attendanceRecords.filter((a) => a.status === 'late').length;
    const attAbsent = attendanceRecords.filter((a) => a.status === 'absent').length;
    const attExcused = attendanceRecords.filter((a) => a.status === 'excused').length;
    const attRate =
      attendanceRecords.length > 0
        ? Number((((attPresent + attLate) / attendanceRecords.length) * 100).toFixed(1))
        : 0;

    const totalFeeBalance = payments.reduce((sum, p) => sum + p.balance, 0);
    const totalFeePaid = payments.reduce((sum, p) => sum + p.amountPaid, 0);

    res.json({
      student,
      certificate,
      kpis: {
        overallPercentage,
        overallGrade,
        attendanceRate: attRate,
        totalFeeBalance,
        totalFeePaid,
        publishedResultsCount: results.length,
        latestPromotion: promotions[0] || null,
      },
      subjectScores,
      attendanceBreakdown: [
        { name: 'Present', value: attPresent },
        { name: 'Late', value: attLate },
        { name: 'Absent', value: attAbsent },
        { name: 'Excused', value: attExcused },
      ],
      promotions,
      recentAnnouncements,
    });
  })
);

export default router;
