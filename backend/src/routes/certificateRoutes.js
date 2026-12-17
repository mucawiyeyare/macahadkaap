import express from 'express';
import Certificate from '../models/Certificate.js';
import Student from '../models/Student.js';
import PromotionRecord from '../models/PromotionRecord.js';
import GradingRule from '../models/GradingRule.js';
import { protect, authorize, getTeacherAssignedClassIds } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  computeStudentCombinedPerformance,
  issueGraduationCertificate,
} from '../services/promotionService.js';

const router = express.Router();

// GET /api/certificates (Admin lists all certificates; Student lists own)
router.get(
  '/',
  protect,
  authorize('admin', 'student'),
  asyncHandler(async (req, res) => {
    const { academicYearId, search } = req.query;
    const filter = {};

    if (req.user.role === 'student') {
      if (!req.student) return res.status(404).json({ message: 'Student profile not found.' });
      filter.student = req.student._id;
    }

    if (academicYearId && academicYearId !== 'all') {
      filter.academicYear = academicYearId;
    }

    let certificates = await Certificate.find(filter)
      .populate({
        path: 'student',
        select: 'studentId status gender guardianName',
        populate: { path: 'user', select: 'fullName email' },
      })
      .populate('graduatingClass', 'name code level isFinalClass')
      .populate('academicYear', 'name startDate endDate')
      .populate('issuedBy', 'fullName')
      .sort({ issuedAt: -1 });

    if (search) {
      const q = search.toLowerCase();
      certificates = certificates.filter(
        (c) =>
          c.certificateNumber.toLowerCase().includes(q) ||
          c.verificationCode.toLowerCase().includes(q) ||
          c.studentName.toLowerCase().includes(q) ||
          c.studentCode.toLowerCase().includes(q) ||
          c.honors?.toLowerCase().includes(q)
      );
    }

    // For Admin, also return graduated students who may not yet have a certificate prepared
    let graduatesWithoutCert = [];
    if (req.user.role === 'admin') {
      const issuedStudentIds = new Set(certificates.map((c) => c.student?._id?.toString()));
      const allGrads = await Student.find({ status: 'graduated' })
        .populate('user', 'fullName email')
        .populate('currentClass', 'name code')
        .populate('currentAcademicYear', 'name');
      graduatesWithoutCert = allGrads.filter((s) => !issuedStudentIds.has(s._id.toString()));
    }

    res.json({
      certificates,
      graduatesWithoutCert,
      summary: {
        totalCertificates: certificates.length,
        highDistinction: certificates.filter((c) => c.honors === 'With High Distinction').length,
        distinction: certificates.filter((c) => c.honors === 'With Distinction').length,
        pendingPreparation: graduatesWithoutCert.length,
      },
    });
  })
);

// GET /api/certificates/verify/:code (Verify a graduation certificate by number or verification code)
router.get(
  '/verify/:code',
  protect,
  asyncHandler(async (req, res) => {
    const code = req.params.code.trim().toUpperCase();
    const cert = await Certificate.findOne({
      $or: [{ certificateNumber: code }, { verificationCode: code }],
    })
      .populate('graduatingClass', 'name code')
      .populate('academicYear', 'name');

    if (!cert) {
      return res.status(404).json({ valid: false, message: 'No matching certificate found.' });
    }

    res.json({ valid: cert.status === 'issued', certificate: cert });
  })
);

// GET /api/certificates/student/:studentId (Fetch full certificate for printing)
router.get(
  '/student/:studentId',
  protect,
  asyncHandler(async (req, res) => {
    const { studentId } = req.params;

    const student = await Student.findById(studentId)
      .populate('user', 'fullName email')
      .populate('currentClass', 'name code level isFinalClass')
      .populate('currentAcademicYear', 'name startDate endDate');

    if (!student) return res.status(404).json({ message: 'Student not found.' });

    if (req.user.role === 'student' && student.user._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only view your own Graduation Certificate.' });
    }

    if (req.user.role === 'teacher') {
      const assignedClassIds = getTeacherAssignedClassIds(req.teacher);
      if (!assignedClassIds.includes(student.currentClass?._id?.toString())) {
        return res.status(403).json({ message: 'Student is outside your assigned Mustawas.' });
      }
    }

    const certificate = await Certificate.findOne({ student: student._id })
      .populate('graduatingClass', 'name code level isFinalClass')
      .populate('academicYear', 'name startDate endDate')
      .populate('promotionRecord')
      .populate('issuedBy', 'fullName')
      .sort({ issuedAt: -1 });

    if (!certificate) {
      return res.status(404).json({
        message:
          student.status === 'graduated'
            ? 'Graduation certificate has not been prepared yet.'
            : 'This student has not graduated from the final class yet.',
        studentStatus: student.status,
      });
    }

    res.json({
      institute: {
        name: req.institute.name,
        code: req.institute.code,
        motto: req.institute.motto,
        location: req.institute.address,
        registrarTitle: 'Academic Registrar',
        directorTitle: 'Institute Director',
      },
      certificate,
      student: {
        _id: student._id,
        studentId: student.studentId,
        fullName: student.user?.fullName,
        email: student.user?.email,
        gender: student.gender,
        status: student.status,
      },
    });
  })
);

// POST /api/certificates/issue/:studentId (Admin prepares or retrieves certificate for a Graduate)
router.post(
  '/issue/:studentId',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const student = await Student.findById(req.params.studentId)
      .populate('user', 'fullName email')
      .populate('currentClass', 'name code level isFinalClass')
      .populate('currentAcademicYear', 'name');

    if (!student) return res.status(404).json({ message: 'Student not found.' });

    if (student.status !== 'graduated') {
      return res.status(400).json({
        message: 'Certificates can only be issued to students who have graduated from the final Mustawa.',
      });
    }

    const promo = await PromotionRecord.findOne({
      student: student._id,
      outcome: 'graduated',
    }).sort({ executedAt: -1 });

    const rule = await GradingRule.getActiveRule();
    const classId = promo?.fromClass || student.currentClass._id;
    const yearId = promo?.academicYear || student.currentAcademicYear._id;

    let finalPercentage = promo?.combinedPercentage;
    let finalGrade = promo?.grade;

    if (finalPercentage === undefined || finalPercentage === null) {
      const perf = await computeStudentCombinedPerformance(student._id, classId, yearId, rule);
      finalPercentage = perf.combinedPercentage;
      finalGrade = perf.grade;
    }

    const { certificate, alreadyExisted } = await issueGraduationCertificate({
      student,
      promotionRecord: promo,
      academicYearId: yearId,
      graduatingClassId: classId,
      finalPercentage,
      finalGrade,
      issuedBy: req.user._id,
    });

    const populated = await Certificate.findById(certificate._id)
      .populate('graduatingClass', 'name code')
      .populate('academicYear', 'name')
      .populate('issuedBy', 'fullName');

    res.status(alreadyExisted ? 200 : 201).json({
      message: alreadyExisted
        ? 'Graduation certificate was already prepared.'
        : `Official Graduation Certificate ${populated.certificateNumber} prepared successfully!`,
      certificate: populated,
      alreadyExisted,
    });
  })
);

export default router;
