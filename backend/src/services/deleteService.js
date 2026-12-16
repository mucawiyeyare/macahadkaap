import mongoose from 'mongoose';
import ClassModel from '../models/Class.js';
import AcademicYear from '../models/AcademicYear.js';
import Student from '../models/Student.js';
import User from '../models/User.js';
import Subject from '../models/Subject.js';
import Teacher from '../models/Teacher.js';
import Examination from '../models/Examination.js';
import Result from '../models/Result.js';
import Attendance from '../models/Attendance.js';
import Payment from '../models/Payment.js';
import Invoice from '../models/Invoice.js';
import PromotionRecord from '../models/PromotionRecord.js';
import Certificate from '../models/Certificate.js';
import ClassSubject from '../models/ClassSubject.js';
import Announcement from '../models/Announcement.js';

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

/**
 * Permanently delete one or more students along with their user accounts and all linked records.
 */
export const deleteStudentsByIds = async (studentIds) => {
  const validIds = (studentIds || []).filter((id) => isValidObjectId(id));
  if (validIds.length === 0) {
    return {
      deletedStudentsCount: 0,
      deletedUsersCount: 0,
      deletedResultsCount: 0,
      deletedAttendanceCount: 0,
      deletedPaymentsCount: 0,
      deletedPromotionsCount: 0,
      deletedCertificatesCount: 0,
    };
  }

  const students = await Student.find({ _id: { $in: validIds } }).select('_id user');
  if (students.length === 0) {
    return {
      deletedStudentsCount: 0,
      deletedUsersCount: 0,
      deletedResultsCount: 0,
      deletedAttendanceCount: 0,
      deletedPaymentsCount: 0,
      deletedPromotionsCount: 0,
      deletedCertificatesCount: 0,
    };
  }

  const foundStudentIds = students.map((s) => s._id);
  const userIds = students.map((s) => s.user).filter(Boolean);

  const [
    resultsRes,
    attendanceRes,
    paymentsRes,
    promotionsRes,
    certificatesRes,
    usersRes,
    studentsRes,
  ] = await Promise.all([
    Result.deleteMany({ student: { $in: foundStudentIds } }),
    Attendance.deleteMany({ student: { $in: foundStudentIds } }),
    Invoice.deleteMany({ studentId: { $in: foundStudentIds } }).then(() =>
      Payment.deleteMany({ studentId: { $in: foundStudentIds } })
    ),
    PromotionRecord.deleteMany({ student: { $in: foundStudentIds } }),
    Certificate.deleteMany({ student: { $in: foundStudentIds } }),
    userIds.length > 0 ? User.deleteMany({ _id: { $in: userIds } }) : { deletedCount: 0 },
    Student.deleteMany({ _id: { $in: foundStudentIds } }),
  ]);

  if (userIds.length > 0) {
    await Announcement.deleteMany({ targetUser: { $in: userIds } });
    await Announcement.updateMany(
      { readBy: { $in: userIds } },
      { $pull: { readBy: { $in: userIds } } }
    );
  }

  return {
    deletedStudentsCount: studentsRes.deletedCount || 0,
    deletedUsersCount: usersRes.deletedCount || 0,
    deletedResultsCount: resultsRes.deletedCount || 0,
    deletedAttendanceCount: attendanceRes.deletedCount || 0,
    deletedPaymentsCount: paymentsRes.deletedCount || 0,
    deletedPromotionsCount: promotionsRes.deletedCount || 0,
    deletedCertificatesCount: certificatesRes.deletedCount || 0,
  };
};

/**
 * Summarize linked records for a single student before deletion.
 */
export const getStudentDeleteImpact = async (studentId) => {
  if (!isValidObjectId(studentId)) return null;
  const student = await Student.findById(studentId)
    .populate('user', 'fullName email')
    .populate('currentClass', 'name code')
    .populate('currentAcademicYear', 'name');
  if (!student) return null;

  const [results, attendance, payments, promotions, certificates] = await Promise.all([
    Result.countDocuments({ student: student._id }),
    Attendance.countDocuments({ student: student._id }),
    Payment.countDocuments({ studentId: student._id }),
    PromotionRecord.countDocuments({ student: student._id }),
    Certificate.countDocuments({ student: student._id }),
  ]);

  return {
    student: {
      _id: student._id,
      studentId: student.studentId,
      fullName: student.user?.fullName || 'Student',
      email: student.user?.email || '',
      status: student.status,
      currentClass: student.currentClass?.name || null,
      currentAcademicYear: student.currentAcademicYear?.name || null,
    },
    counts: {
      results,
      attendance,
      payments,
      promotions,
      certificates,
    },
  };
};

/**
 * Summarize linked records for a class before deletion.
 */
export const getClassDeleteImpact = async (classId) => {
  if (!isValidObjectId(classId)) return null;
  const cls = await ClassModel.findById(classId);
  if (!cls) return null;

  const [
    students,
    activeStudents,
    examinations,
    results,
    attendance,
    payments,
    promotions,
    certificates,
    subjects,
    teachersWithClass,
    announcements,
  ] = await Promise.all([
    Student.countDocuments({ currentClass: cls._id }),
    Student.countDocuments({ currentClass: cls._id, status: 'active' }),
    Examination.countDocuments({ class: cls._id }),
    Result.countDocuments({ class: cls._id }),
    Attendance.countDocuments({ class: cls._id }),
    Promise.resolve(0),
    PromotionRecord.countDocuments({ fromClass: cls._id }),
    Certificate.countDocuments({ graduatingClass: cls._id }),
    Subject.countDocuments({ classes: cls._id }),
    Teacher.find({ 'assignments.class': cls._id }).select('assignments'),
    Announcement.countDocuments({ targetClass: cls._id }),
  ]);

  const teacherAssignments = teachersWithClass.reduce(
    (sum, t) =>
      sum + t.assignments.filter((a) => a.class?.toString() === cls._id.toString()).length,
    0
  );

  return {
    class: {
      _id: cls._id,
      name: cls.name,
      code: cls.code,
      level: cls.level,
      isFinalClass: cls.isFinalClass,
    },
    counts: {
      students,
      activeStudents,
      examinations,
      results,
      attendance,
      payments,
      promotions,
      certificates,
      subjects,
      teacherAssignments,
      announcements,
    },
  };
};

/**
 * Delete a class and either reassign its students to another class or cascade-delete them,
 * while cleaning up all dangling references across the database.
 */
export const deleteClassWithCleanup = async (
  classId,
  { studentAction = 'delete', reassignToClassId = null } = {}
) => {
  if (!isValidObjectId(classId)) {
    const err = new Error('Invalid class identifier.');
    err.statusCode = 400;
    throw err;
  }

  const cls = await ClassModel.findById(classId);
  if (!cls) {
    const err = new Error('Class not found.');
    err.statusCode = 404;
    throw err;
  }

  const assignedStudents = await Student.find({ currentClass: cls._id }).select('_id');
  const assignedStudentIds = assignedStudents.map((s) => s._id);

  let reassignedStudentsCount = 0;
  let deletedStudentsCount = 0;
  let targetClass = null;

  if (studentAction === 'reassign' && assignedStudentIds.length > 0) {
    if (!reassignToClassId || !isValidObjectId(reassignToClassId)) {
      const err = new Error('A valid target class is required to reassign students.');
      err.statusCode = 400;
      throw err;
    }
    if (reassignToClassId.toString() === cls._id.toString()) {
      const err = new Error('Target class for reassignment cannot be the class being deleted.');
      err.statusCode = 400;
      throw err;
    }
    targetClass = await ClassModel.findById(reassignToClassId);
    if (!targetClass) {
      const err = new Error('Target class for reassignment was not found.');
      err.statusCode = 404;
      throw err;
    }

    const stuUpdate = await Student.updateMany(
      { _id: { $in: assignedStudentIds } },
      { $set: { currentClass: targetClass._id } }
    );
    reassignedStudentsCount = stuUpdate.modifiedCount || assignedStudentIds.length;

  } else if (assignedStudentIds.length > 0) {
    const studentCleanup = await deleteStudentsByIds(assignedStudentIds);
    deletedStudentsCount = studentCleanup.deletedStudentsCount;
  }

  // Clean up all class-bound records & references
  const [examsRes, resultsRes, attendanceRes, paymentsRes, certsRes, announcementsRes] =
    await Promise.all([
      Examination.deleteMany({ class: cls._id }),
      Result.deleteMany({ class: cls._id }),
      Attendance.deleteMany({ class: cls._id }),
      Promise.resolve({ deletedCount: 0 }),
      Certificate.deleteMany({ graduatingClass: cls._id }),
      Announcement.deleteMany({ targetClass: cls._id }),
      ClassModel.updateMany({ nextClass: cls._id }, { $set: { nextClass: null } }),
      Subject.updateMany({ classes: cls._id }, { $pull: { classes: cls._id } }),
      Teacher.updateMany(
        { 'assignments.class': cls._id },
        { $pull: { assignments: { class: cls._id } } }
      ),
    ]);

  // Clean up PromotionRecord references sequentially
  const promoRes = await PromotionRecord.deleteMany({ fromClass: cls._id });
  await PromotionRecord.updateMany({ toClass: cls._id }, { $set: { toClass: null } });

  // Clean up remaining students' academicHistory references sequentially
  await Student.updateMany(
    { 'academicHistory.class': cls._id },
    { $pull: { academicHistory: { class: cls._id } } }
  );
  await Student.updateMany(
    { 'academicHistory.promotedToClass': cls._id },
    { $set: { 'academicHistory.$[elem].promotedToClass': null } },
    { arrayFilters: [{ 'elem.promotedToClass': cls._id }] }
  );

  await ClassModel.findByIdAndDelete(cls._id);

  let message = `Mustawa "${cls.name}" deleted successfully.`;
  if (reassignedStudentsCount > 0 && targetClass) {
    message = `Mustawa "${cls.name}" deleted and ${reassignedStudentsCount} student(s) moved to ${targetClass.name}.`;
  } else if (deletedStudentsCount > 0) {
    message = `Mustawa "${cls.name}" and ${deletedStudentsCount} student(s) with linked records deleted successfully.`;
  }

  return {
    message,
    summary: {
      deletedClass: cls.name,
      reassignedStudentsCount,
      reassignedToClass: targetClass?.name || null,
      deletedStudentsCount,
      deletedExaminationsCount: examsRes.deletedCount || 0,
      deletedResultsCount: resultsRes.deletedCount || 0,
      deletedAttendanceCount: attendanceRes.deletedCount || 0,
      deletedPaymentsCount: paymentsRes.deletedCount || 0,
      deletedPromotionsCount: promoRes.deletedCount || 0,
      deletedCertificatesCount: certsRes.deletedCount || 0,
      deletedAnnouncementsCount: announcementsRes.deletedCount || 0,
    },
  };
};

/**
 * Summarize linked records for an academic year before deletion.
 */
export const getAcademicYearDeleteImpact = async (yearId) => {
  if (!isValidObjectId(yearId)) return null;
  const year = await AcademicYear.findById(yearId);
  if (!year) return null;

  const [
    students,
    examinations,
    results,
    attendance,
    payments,
    promotions,
    certificates,
    teachersWithYear,
  ] = await Promise.all([
    Student.countDocuments({ currentAcademicYear: year._id }),
    Examination.countDocuments({ academicYear: year._id }),
    Result.countDocuments({ academicYear: year._id }),
    Attendance.countDocuments({ academicYear: year._id }),
    Promise.resolve(0),
    PromotionRecord.countDocuments({ academicYear: year._id }),
    Certificate.countDocuments({ academicYear: year._id }),
    Teacher.find({ 'assignments.academicYear': year._id }).select('assignments'),
  ]);

  const teacherAssignments = teachersWithYear.reduce(
    (sum, t) =>
      sum + t.assignments.filter((a) => a.academicYear?.toString() === year._id.toString()).length,
    0
  );

  return {
    academicYear: {
      _id: year._id,
      name: year.name,
      isCurrent: year.isCurrent,
      status: year.status,
    },
    counts: {
      students,
      examinations,
      results,
      attendance,
      payments,
      promotions,
      certificates,
      teacherAssignments,
    },
  };
};

/**
 * Delete an academic year and either reassign its students to another year or cascade-delete them,
 * while cleaning up all linked year-specific records and preserving a current academic year if possible.
 */
export const deleteAcademicYearWithCleanup = async (
  yearId,
  { studentAction = 'delete', reassignToYearId = null } = {}
) => {
  if (!isValidObjectId(yearId)) {
    const err = new Error('Invalid academic year identifier.');
    err.statusCode = 400;
    throw err;
  }

  const year = await AcademicYear.findById(yearId);
  if (!year) {
    const err = new Error('Academic year not found.');
    err.statusCode = 404;
    throw err;
  }

  const assignedStudents = await Student.find({ currentAcademicYear: year._id }).select('_id');
  const assignedStudentIds = assignedStudents.map((s) => s._id);

  let reassignedStudentsCount = 0;
  let deletedStudentsCount = 0;
  let targetYear = null;

  if (studentAction === 'reassign' && assignedStudentIds.length > 0) {
    if (!reassignToYearId || !isValidObjectId(reassignToYearId)) {
      const err = new Error('A valid target academic year is required to reassign students.');
      err.statusCode = 400;
      throw err;
    }
    if (reassignToYearId.toString() === year._id.toString()) {
      const err = new Error('Target academic year cannot be the year being deleted.');
      err.statusCode = 400;
      throw err;
    }
    targetYear = await AcademicYear.findById(reassignToYearId);
    if (!targetYear) {
      const err = new Error('Target academic year for reassignment was not found.');
      err.statusCode = 404;
      throw err;
    }

    const stuUpdate = await Student.updateMany(
      { _id: { $in: assignedStudentIds } },
      { $set: { currentAcademicYear: targetYear._id } }
    );
    reassignedStudentsCount = stuUpdate.modifiedCount || assignedStudentIds.length;
  } else if (assignedStudentIds.length > 0) {
    const studentCleanup = await deleteStudentsByIds(assignedStudentIds);
    deletedStudentsCount = studentCleanup.deletedStudentsCount;
  }

  // Delete all records scoped to this academic year & clean references
  await ClassSubject.deleteMany({ academicYear: year._id });
  const [examsRes, resultsRes, attendanceRes, paymentsRes, certsRes] = await Promise.all([
    Examination.deleteMany({ academicYear: year._id }),
    Result.deleteMany({ academicYear: year._id }),
    Attendance.deleteMany({ academicYear: year._id }),
    Promise.resolve({ deletedCount: 0 }),
    Certificate.deleteMany({ academicYear: year._id }),
    Teacher.updateMany(
      { 'assignments.academicYear': year._id },
      { $pull: { assignments: { academicYear: year._id } } }
    ),
    Student.updateMany(
      { 'academicHistory.academicYear': year._id },
      { $pull: { academicHistory: { academicYear: year._id } } }
    ),
  ]);

  const promoRes = await PromotionRecord.deleteMany({ academicYear: year._id });
  await PromotionRecord.updateMany(
    { targetAcademicYear: year._id },
    { $set: { targetAcademicYear: null } }
  );

  await AcademicYear.findByIdAndDelete(year._id);

  // If the deleted year was marked Current, automatically promote another remaining year if available
  let newCurrentYearName = null;
  if (year.isCurrent) {
    const replacement =
      targetYear || (await AcademicYear.findOne().sort({ startDate: -1 }));
    if (replacement) {
      replacement.isCurrent = true;
      await replacement.save();
      newCurrentYearName = replacement.name;
    }
  }

  let message = `Academic year "${year.name}" deleted successfully.`;
  if (reassignedStudentsCount > 0 && targetYear) {
    message = `Academic year "${year.name}" deleted and ${reassignedStudentsCount} student(s) moved to ${targetYear.name}.`;
  } else if (deletedStudentsCount > 0) {
    message = `Academic year "${year.name}" and ${deletedStudentsCount} student(s) with linked records deleted successfully.`;
  }
  if (newCurrentYearName) {
    message += ` "${newCurrentYearName}" is now set as the current academic year.`;
  }

  return {
    message,
    summary: {
      deletedAcademicYear: year.name,
      reassignedStudentsCount,
      reassignedToAcademicYear: targetYear?.name || null,
      deletedStudentsCount,
      deletedExaminationsCount: examsRes.deletedCount || 0,
      deletedResultsCount: resultsRes.deletedCount || 0,
      deletedAttendanceCount: attendanceRes.deletedCount || 0,
      deletedPaymentsCount: paymentsRes.deletedCount || 0,
      deletedPromotionsCount: promoRes.deletedCount || 0,
      deletedCertificatesCount: certsRes.deletedCount || 0,
      newCurrentAcademicYear: newCurrentYearName,
    },
  };
};
