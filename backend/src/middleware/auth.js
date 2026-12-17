import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Teacher from '../models/Teacher.js';
import Student from '../models/Student.js';
import Institute from '../models/Institute.js';
import { enterTenant, runUnscoped, runWithTenant } from '../tenant/context.js';

export const protect = async (req, res, next) => {
  try {
    let token = null;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ message: 'Authentication required. Please log in.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'machadkaab_ims_jwt_secret_key_2026_secure');
    const user = await runUnscoped(() => User.findById(decoded.id));

    if (!user) {
      return res.status(401).json({ message: 'User account no longer exists.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Your account has been deactivated. Contact the administrator.' });
    }

    req.user = user;

    // The super admin belongs to no institute and can only manage institutes.
    if (user.role === 'super_admin') {
      if (!/^\/api\/(auth\/(me|profile|change-password)|institutes)(\/|\?|$)/.test(req.originalUrl)) {
        return res.status(403).json({ message: 'Sign in with an institute account to use this.' });
      }
      return next();
    }

    const institute = await Institute.findById(user.institute);
    if (!institute?.isActive) {
      return res.status(403).json({ message: 'Your institute is not active. Contact the system owner.' });
    }
    req.institute = institute;

    // Accountants only work with money: keep them out of the academic APIs, many of
    // which treat any non-student, non-teacher account as an administrator.
    if (user.role === 'accountant' && !/^\/api\/(auth|institute\/finance)(\/|\?|$)/.test(req.originalUrl)) {
      return res.status(403).json({ message: 'Accountant accounts can only access Finance.' });
    }

    await runWithTenant(institute, async () => {
      if (user.role === 'teacher') {
        req.teacher = await Teacher.findOne({ user: user._id })
          .populate('assignedClassIds', 'name code level isFinalClass')
          .populate('assignedSubjectIds', 'name code')
          .populate('assignments.class', 'name code level isFinalClass')
          .populate('assignments.subject', 'name code')
          .populate('assignments.academicYear', 'name isCurrent');
      } else if (user.role === 'student') {
        req.student = await Student.findOne({ user: user._id })
          .populate('currentClass', 'name code level isFinalClass tuitionFee')
          .populate('currentAcademicYear', 'name isCurrent status');
      }
    });

    enterTenant(institute, next);
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired authentication token.' });
  }
};

export const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({
      message: `Access denied. Required role: ${roles.join(' or ')}.`,
    });
  }
  next();
};

export const getTeacherAssignedClassIds = (teacher) => {
  if (!teacher) return [];
  const set = new Set();
  for (const c of teacher.assignedClassIds || []) {
    if (c) set.add((c._id || c).toString());
  }
  for (const a of teacher.assignments || []) {
    if (a.class) set.add((a.class._id || a.class).toString());
  }
  return Array.from(set);
};

export const isTeacherAssigned = (teacher, classId, subjectId = null) => {
  if (!teacher) return false;
  const targetClass = classId?.toString();
  const inDirectClasses = (teacher.assignedClassIds || []).some(
    (c) => (c._id || c)?.toString() === targetClass
  );
  if (!subjectId && inDirectClasses) return true;
  const inAssignments = (teacher.assignments || []).some((a) => {
    const cId = (a.class?._id || a.class)?.toString();
    const sId = (a.subject?._id || a.subject)?.toString();
    if (cId !== targetClass) return false;
    if (subjectId && sId !== subjectId?.toString()) return false;
    return true;
  });
  return inAssignments || inDirectClasses;
};

export const hasFinanceAccess = (user) =>
  Boolean(user) &&
  (['admin', 'institute_admin', 'accountant'].includes(user.role) || Boolean(user.permissions?.includes('finance')));

export const authorizeFinance = (req, res, next) =>
  hasFinanceAccess(req.user) ? next() : res.status(403).json({ message: 'Finance access is required.' });
