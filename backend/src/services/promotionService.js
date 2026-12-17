import ClassModel from '../models/Class.js';
import AcademicYear from '../models/AcademicYear.js';
import Student from '../models/Student.js';
import Result from '../models/Result.js';
import Examination from '../models/Examination.js';
import GradingRule from '../models/GradingRule.js';
import PromotionRecord from '../models/PromotionRecord.js';
import Announcement from '../models/Announcement.js';
import Certificate from '../models/Certificate.js';
import ClassSubject from '../models/ClassSubject.js';
import Subject from '../models/Subject.js';
import { getTenant } from '../tenant/context.js';
import { buildResultCards } from './cardService.js';
import { EXAM_TYPES } from '../constants/examTypes.js';
import { generateCertificateNumber, generateVerificationCode } from '../utils/idGenerator.js';


/**
 * Idempotently prepare and issue an official Graduation Certificate for a graduating student.
 */
export const issueGraduationCertificate = async ({
  student,
  promotionRecord = null,
  academicYearId,
  graduatingClassId,
  finalPercentage,
  finalGrade,
  issuedBy = null,
}) => {
  const existing = await Certificate.findOne({
    student: student._id,
    academicYear: academicYearId,
    graduatingClass: graduatingClassId,
  });

  if (existing) return { certificate: existing, alreadyExisted: true };

  const certificateNumber = await generateCertificateNumber();
  const verificationCode = generateVerificationCode();
  const honors = Certificate.resolveHonors(finalPercentage);

  const certificate = await Certificate.create({
    certificateNumber,
    verificationCode,
    student: student._id,
    promotionRecord: promotionRecord?._id || null,
    academicYear: academicYearId,
    graduatingClass: graduatingClassId,
    institutionName: getTenant()?.institute?.name,
    graduationDate: new Date(),
    studentName: student.user?.fullName || 'Graduate',
    studentCode: student.studentId,
    finalPercentage: Number(finalPercentage) || 0,
    finalGrade: finalGrade || 'D',
    honors,
    status: 'issued',
    issuedAt: new Date(),
    issuedBy,
  });

  return { certificate, alreadyExisted: false };
};

/**
 * Resolve the next class in progression order.
 * If `fromClass.isFinalClass` is true, returns null (triggers graduation instead).
 */
export const resolveNextClass = async (fromClass) => {
  if (!fromClass || fromClass.isFinalClass) return null;

  if (fromClass.nextClass) {
    const explicitNext = await ClassModel.findById(fromClass.nextClass);
    if (explicitNext && explicitNext.isActive) return explicitNext;
  }

  // Fallback: next active class ordered by ascending numeric level
  const nextByLevel = await ClassModel.findOne({
    level: { $gt: fromClass.level },
    isActive: true,
  }).sort({ level: 1 });

  return nextByLevel || null;
};

/**
 * Resolve the next academic year chronologically if one exists.
 */
export const resolveNextAcademicYear = async (currentYear) => {
  if (!currentYear) return null;
  const nextYear = await AcademicYear.findOne({
    startDate: { $gt: currentYear.startDate },
  }).sort({ startDate: 1 });
  return nextYear || null;
};

const shiftYearLabel = (name, startDate, endDate) => {
  // "2027-2028" / "2027–2028" -> "2028-2029"; falls back to date years.
  const m = String(name || '').match(/(\d{4})\s*[-\u2013\u2014]\s*(\d{4})/);
  const a = m ? Number(m[1]) + 1 : new Date(startDate).getUTCFullYear() + 1;
  const b = m ? Number(m[2]) + 1 : new Date(endDate).getUTCFullYear() + 1;
  return `${a}-${b}`;
};

const addYears = (d, n) => {
  const x = new Date(d);
  x.setUTCFullYear(x.getUTCFullYear() + n);
  return x;
};

/**
 * Copy the subject configuration of one academic year into another.
 * Falls back to the legacy Subject.classes mapping when the source year has none.
 * Never overwrites or duplicates existing assignments.
 */
export const copySubjectConfiguration = async (fromYearId, toYearId) => {
  let source = await ClassSubject.find({ academicYear: fromYearId }).select('class subject');
  if (source.length === 0) {
    const subjects = await Subject.find({ isActive: true }).select('classes');
    source = subjects.flatMap((subj) => subj.classes.map((c) => ({ class: c, subject: subj._id })));
  }
  if (source.length === 0) return 0;
  const res = await ClassSubject.bulkWrite(
    source.map((a) => ({
      updateOne: {
        filter: { academicYear: toYearId, class: a.class, subject: a.subject },
        update: { $setOnInsert: { academicYear: toYearId, class: a.class, subject: a.subject } },
        upsert: true,
      },
    })),
    { ordered: false }
  );
  return res.upsertedCount || 0;
};

/**
 * Return the next academic year, creating it (and carrying over the subject
 * configuration) if it does not exist yet. Existing years are never modified.
 */
export const ensureNextAcademicYear = async (currentYear) => {
  const existing = await resolveNextAcademicYear(currentYear);
  if (existing) return { year: existing, created: false };

  const name = shiftYearLabel(currentYear.name, currentYear.startDate, currentYear.endDate);
  try {
    const year = await AcademicYear.create({
      name,
      startDate: addYears(currentYear.startDate, 1),
      endDate: addYears(currentYear.endDate, 1),
      isCurrent: false,
      status: 'upcoming',
      description: `Automatically created after the ${currentYear.name} final examinations`,
    });
    await copySubjectConfiguration(currentYear._id, year._id);
    return { year, created: true };
  } catch (err) {
    if (err.code === 11000) {
      // A concurrent request created it first.
      const year = await AcademicYear.findOne({ name });
      return { year, created: false };
    }
    throw err;
  }
};

/**
 * After a Mustawa's Finals promote its students, the next year becomes the current one.
 * The finished year is marked completed once every Final in it is published.
 * Never moves the current year backwards (e.g. when an old year's marks are corrected).
 */
export const rollOverAcademicYearIfComplete = async (academicYearId, nextYearId) => {
  if (!nextYearId) return false;
  const [next, current, finals] = await Promise.all([
    AcademicYear.findById(nextYearId),
    AcademicYear.findOne({ isCurrent: true }),
    Examination.find({ academicYear: academicYearId, type: 'final' }).select('isPublished'),
  ]);
  if (!next) return false;

  if (finals.length > 0 && finals.every((e) => e.isPublished)) {
    await AcademicYear.updateOne({ _id: academicYearId }, { $set: { status: 'completed' } });
  }
  if (current && current.startDate >= next.startDate) return false;

  await AcademicYear.updateMany({ _id: { $ne: next._id } }, { $set: { isCurrent: false } });
  await AcademicYear.updateOne({ _id: next._id }, { $set: { isCurrent: true, status: 'active' } });
  return true;
};

/**
 * Build combined Midterm + Final performance breakdown for a single student
 * in a specific (classId, academicYearId).
 */
export const computeStudentCombinedPerformance = async (studentId, classId, academicYearId, rule) => {
  const results = await Result.find({
    student: studentId,
    class: classId,
    academicYear: academicYearId,
  }).populate('subject', 'name code');

  const subjectMap = new Map();
  const totals = {};
  for (const t of EXAM_TYPES) totals[t] = { obtained: 0, max: 0 };

  for (const r of results) {
    if (!totals[r.examType]) continue;
    const subId = r.subject?._id?.toString() || r.subject?.toString();
    if (!subjectMap.has(subId)) {
      const base = {
        subject: r.subject?._id || r.subject,
        subjectName: r.subject?.name || 'Subject',
        subjectCode: r.subject?.code || '',
        combinedTotal: 0,
        combinedMax: 0,
        percentage: 0,
        grade: 'F',
      };
      for (const t of EXAM_TYPES) {
        base[`${t}Marks`] = 0;
        base[`${t}Max`] = 0;
      }
      subjectMap.set(subId, base);
    }
    const entry = subjectMap.get(subId);
    entry[`${r.examType}Marks`] += r.marksObtained;
    entry[`${r.examType}Max`] += r.maxMarks;
    totals[r.examType].obtained += r.marksObtained;
    totals[r.examType].max += r.maxMarks;
  }

  const subjectBreakdown = Array.from(subjectMap.values()).map((s) => {
    const combinedTotal = Number(EXAM_TYPES.reduce((n, t) => n + s[`${t}Marks`], 0).toFixed(2));
    const combinedMax = Number(EXAM_TYPES.reduce((n, t) => n + s[`${t}Max`], 0).toFixed(2));
    const percentage = combinedMax > 0 ? Number(((combinedTotal / combinedMax) * 100).toFixed(2)) : 0;
    const { grade } = rule.resolveGrade(percentage);
    return { ...s, combinedTotal, combinedMax, percentage, grade };
  });

  const totalObtained = Number(EXAM_TYPES.reduce((n, t) => n + totals[t].obtained, 0).toFixed(2));
  const totalMax = Number(EXAM_TYPES.reduce((n, t) => n + totals[t].max, 0).toFixed(2));
  const combinedPercentage = totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(2)) : 0;
  const resolved = rule.resolveGrade(combinedPercentage);
  const r2 = (n) => Number(n.toFixed(2));

  return {
    monthly1Obtained: r2(totals.monthly1.obtained),
    monthly1Max: r2(totals.monthly1.max),
    midtermObtained: r2(totals.midterm.obtained),
    midtermMax: r2(totals.midterm.max),
    monthly2Obtained: r2(totals.monthly2.obtained),
    monthly2Max: r2(totals.monthly2.max),
    finalObtained: r2(totals.final.obtained),
    finalMax: r2(totals.final.max),
    totalObtained,
    totalMax,
    combinedPercentage,
    grade: resolved.grade,
    remark: resolved.remark,
    hasResults: results.length > 0,
    subjectBreakdown,
  };
};

/**
 * Preview promotion outcomes for a class & academic year without mutating DB.
 */
export const previewClassPromotion = async ({ classId, academicYearId }) => {
  const fromClass = await ClassModel.findById(classId);
  if (!fromClass) throw new Error('Class not found');

  const academicYear = await AcademicYear.findById(academicYearId);
  if (!academicYear) throw new Error('Academic year not found');

  const rule = await GradingRule.getActiveRule();
  const nextClass = await resolveNextClass(fromClass);
  const nextAcademicYear = await resolveNextAcademicYear(academicYear);

  // Check existing promotion records to flag already processed students
  const existingRecords = await PromotionRecord.find({
    fromClass: classId,
    academicYear: academicYearId,
  }).select('student outcome combinedPercentage');
  const processedMap = new Map(existingRecords.map((r) => [r.student.toString(), r]));

  // Find students currently in this class OR who already have results/promotion records for this class+year
  const resultStudentIds = await Result.distinct('student', {
    class: classId,
    academicYear: academicYearId,
  });

  const students = await Student.find({
    $or: [
      { currentClass: classId, currentAcademicYear: academicYearId, status: 'active' },
      { _id: { $in: resultStudentIds } },
    ],
  })
    .populate('user', 'fullName email')
    .sort({ studentId: 1 });

  const finalExams = await Examination.find({
    class: classId,
    academicYear: academicYearId,
    type: 'final',
  });
  const publishedFinalExams = finalExams.filter((e) => e.isPublished);

  const items = [];
  for (const student of students) {
    const perf = await computeStudentCombinedPerformance(student._id, classId, academicYearId, rule);
    const alreadyProcessed = processedMap.get(student._id.toString()) || null;
    const passed = perf.hasResults && perf.combinedPercentage >= rule.passPercentage;

    const cards = await buildResultCards({
      studentId: student._id,
      classId,
      academicYearId,
      rule,
    });
    const cardsComplete = cards.every((c) => c.complete);

    let projectedOutcome = 'failed';
    let targetClass = fromClass;
    if (!cardsComplete) {
      projectedOutcome = 'incomplete';
    } else if (passed) {
      if (fromClass.isFinalClass || !nextClass) {
        projectedOutcome = 'graduated';
        targetClass = null;
      } else {
        projectedOutcome = 'promoted';
        targetClass = nextClass;
      }
    }

    items.push({
      student: {
        _id: student._id,
        studentId: student.studentId,
        fullName: student.user?.fullName || 'Unknown',
        email: student.user?.email || '',
        status: student.status,
      },
      ...perf,
      passThreshold: rule.passPercentage,
      projectedOutcome,
      cardsComplete,
      cardStatus: cards.map((c) => ({ key: c.key, title: c.title, status: c.status, percentage: c.percentage })),
      targetClass: targetClass ? { _id: targetClass._id, name: targetClass.name } : null,
      alreadyProcessed: Boolean(alreadyProcessed),
      existingOutcome: alreadyProcessed?.outcome || null,
    });
  }

  return {
    fromClass: {
      _id: fromClass._id,
      name: fromClass.name,
      level: fromClass.level,
      isFinalClass: fromClass.isFinalClass,
    },
    nextClass: nextClass ? { _id: nextClass._id, name: nextClass.name, level: nextClass.level } : null,
    academicYear: { _id: academicYear._id, name: academicYear.name },
    nextAcademicYear: nextAcademicYear
      ? { _id: nextAcademicYear._id, name: nextAcademicYear.name }
      : null,
    passThreshold: rule.passPercentage,
    finalExamsCount: finalExams.length,
    publishedFinalExamsCount: publishedFinalExams.length,
    allFinalsPublished: finalExams.length > 0 && finalExams.length === publishedFinalExams.length,
    students: items,
  };
};

/**
 * Execute Automatic Student Promotion for a class & academic year.
 * Idempotent: skips any student already processed for (student, academicYear, fromClass).
 */
export const executeClassPromotion = async ({
  classId,
  academicYearId,
  targetAcademicYearId = null,
  executedBy = null,
  triggerType = 'automatic_on_publish',
}) => {
  const fromClass = await ClassModel.findById(classId);
  if (!fromClass) throw new Error('Class not found');

  const academicYear = await AcademicYear.findById(academicYearId);
  if (!academicYear) throw new Error('Academic year not found');

  // Verify at least one published Final examination exists for this class & year
  const publishedFinals = await Examination.countDocuments({
    class: classId,
    academicYear: academicYearId,
    type: 'final',
    isPublished: true,
  });
  if (publishedFinals === 0) {
    return {
      executed: false,
      reason: 'No published Final examinations found for this class and academic year.',
      promotedCount: 0,
      failedCount: 0,
      graduatedCount: 0,
      skippedCount: 0,
      records: [],
    };
  }

  const rule = await GradingRule.getActiveRule();
  const nextClass = await resolveNextClass(fromClass);
  let targetYear = targetAcademicYearId ? await AcademicYear.findById(targetAcademicYearId) : null;
  let nextYearCreated = false;
  if (!targetYear) {
    const ensured = await ensureNextAcademicYear(academicYear);
    targetYear = ensured.year;
    nextYearCreated = ensured.created;
  }

  // Find active students currently in this class (or with published final results in this class+year)
  const finalResultStudentIds = await Result.distinct('student', {
    class: classId,
    academicYear: academicYearId,
    examType: 'final',
    isPublished: true,
  });

  const students = await Student.find({
    status: 'active',
    currentClass: classId,
    _id: { $in: finalResultStudentIds },
  }).populate('user', 'fullName email');

  const batchId = `PROMO-${academicYear.name.replace(/\s+/g, '')}-${fromClass.code}-${Date.now()}`;

  let promotedCount = 0;
  let failedCount = 0;
  let graduatedCount = 0;
  let skippedCount = 0;
  const incompleteStudents = [];
  const createdRecords = [];
  const issuedCertificates = [];

  for (const student of students) {
    // Idempotency check: prevent duplicate promotion for the same student, year, and class
    const existing = await PromotionRecord.findOne({
      student: student._id,
      academicYear: academicYear._id,
      fromClass: fromClass._id,
    });

    if (existing) {
      skippedCount += 1;
      continue;
    }

    // Both result cards must be complete before a promotion decision is made.
    const cards = await buildResultCards({
      studentId: student._id,
      classId: fromClass._id,
      academicYearId: academicYear._id,
      rule,
    });
    if (!cards.every((c) => c.complete)) {
      incompleteStudents.push({
        studentId: student.studentId,
        name: student.user?.fullName,
        missing: cards.flatMap((c) => c.missing.map((m) => `${m.subject}: ${m.label}`)),
      });
      continue;
    }

    const perf = await computeStudentCombinedPerformance(
      student._id,
      fromClass._id,
      academicYear._id,
      rule
    );

    const passed = perf.combinedPercentage >= rule.passPercentage;
    let outcome = 'failed';
    let toClassId = fromClass._id;

    if (passed) {
      if (fromClass.isFinalClass || !nextClass) {
        outcome = 'graduated';
        toClassId = null;
        graduatedCount += 1;
      } else {
        outcome = 'promoted';
        toClassId = nextClass._id;
        promotedCount += 1;
      }
    } else {
      outcome = 'failed';
      toClassId = fromClass._id;
      failedCount += 1;
    }

    try {
      const record = await PromotionRecord.create({
        batchId,
        student: student._id,
        academicYear: academicYear._id,
        targetAcademicYear: targetYear?._id || null,
        fromClass: fromClass._id,
        toClass: toClassId,
        monthly1Obtained: perf.monthly1Obtained,
        monthly1Max: perf.monthly1Max,
        monthly2Obtained: perf.monthly2Obtained,
        monthly2Max: perf.monthly2Max,
        midtermObtained: perf.midtermObtained,
        midtermMax: perf.midtermMax,
        finalObtained: perf.finalObtained,
        finalMax: perf.finalMax,
        totalObtained: perf.totalObtained,
        totalMax: perf.totalMax,
        combinedPercentage: perf.combinedPercentage,
        grade: perf.grade,
        passThreshold: rule.passPercentage,
        outcome,
        subjectBreakdown: perf.subjectBreakdown,
        executedBy,
        triggerType,
      });

      // Update student class / status & append promotion history
      if (outcome === 'promoted' && nextClass) {
        student.currentClass = nextClass._id;
        if (targetYear) {
          student.currentAcademicYear = targetYear._id;
        }
      } else if (outcome === 'graduated') {
        student.status = 'graduated';
        student.graduationYear = academicYear._id;
        student.graduatedAt = new Date();
      } else if (outcome === 'failed') {
        // Student remains in current class (advance academic year if next year exists)
        if (targetYear) {
          student.currentAcademicYear = targetYear._id;
        }
      }

      student.academicHistory.push({
        academicYear: academicYear._id,
        class: fromClass._id,
        percentage: perf.combinedPercentage,
        grade: perf.grade,
        outcome,
        promotedToClass: toClassId,
        recordedAt: new Date(),
      });

      await student.save();
      createdRecords.push(record);

      // Automatically prepare official Graduation Certificate when student finishes the final class
      let issuedCert = null;
      if (outcome === 'graduated') {
        const certResult = await issueGraduationCertificate({
          student,
          promotionRecord: record,
          academicYearId: academicYear._id,
          graduatingClassId: fromClass._id,
          finalPercentage: perf.combinedPercentage,
          finalGrade: perf.grade,
          issuedBy: executedBy,
        });
        issuedCert = certResult.certificate;
        if (!certResult.alreadyExisted) {
          issuedCertificates.push(issuedCert);
        }
      }

      // Notify student automatically
      if (student.user?._id) {
        let title = 'Final Examination Results & Promotion Update';
        let message = '';
        if (outcome === 'promoted' && nextClass) {
          title = `Congratulations! Promoted to ${nextClass.name}`;
          message = `You achieved ${perf.combinedPercentage}% (Grade ${perf.grade}) in ${fromClass.name} (${academicYear.name}) and have been automatically promoted to ${nextClass.name}.`;
        } else if (outcome === 'graduated') {
          title = `Congratulations, Graduate! Certificate Ready (${issuedCert?.certificateNumber || ''})`;
          message = `You successfully completed the final Mustawa (${fromClass.name}, ${academicYear.name}) with ${perf.combinedPercentage}% (Grade ${perf.grade} — ${issuedCert?.honors || 'Graduate'}). Your official Graduation Certificate has been prepared and is ready to view and print.`;
        } else {
          title = `Academic Status Update — ${fromClass.name}`;
          message = `Your combined score for ${fromClass.name} (${academicYear.name}) is ${perf.combinedPercentage}% (Grade ${perf.grade}), below the ${rule.passPercentage}% pass threshold. You will remain in ${fromClass.name} for academic reinforcement.`;
        }

        await Announcement.create({
          title,
          message,
          type: 'promotion',
          targetRole: 'student',
          targetUser: student.user._id,
          createdBy: executedBy,
        });
      }
    } catch (err) {
      // Handle race-condition duplicate key cleanly
      if (err.code === 11000) {
        skippedCount += 1;
      } else {
        throw err;
      }
    }
  }

  const yearRolledOver =
    createdRecords.length > 0 &&
    (await rollOverAcademicYearIfComplete(academicYear._id, targetYear?._id));

  return {
    executed: true,
    nextAcademicYear: targetYear ? { _id: targetYear._id, name: targetYear.name } : null,
    nextAcademicYearCreated: nextYearCreated,
    yearRolledOver,
    batchId,
    fromClass: fromClass.name,
    toClass: nextClass?.name || (fromClass.isFinalClass ? 'Graduate' : null),
    academicYear: academicYear.name,
    promotedCount,
    failedCount,
    graduatedCount,
    certificatesIssuedCount: issuedCertificates.length,
    certificates: issuedCertificates,
    skippedCount,
    incompleteCount: incompleteStudents.length,
    incompleteStudents,
    totalProcessed: createdRecords.length,
    records: createdRecords,
  };
};

/**
 * Called after marks are saved. When every current student of the Mustawa has a mark
 * in every subject's Final, lock the fully-marked exams, create the next academic
 * year if needed and promote students who reach the pass mark.
 * Students with a missing earlier mark are held back and picked up on a later save.
 */
export const finalizeIfFinalsComplete = async ({ classId, academicYearId, userId = null }) => {
  const exams = await Examination.find({ class: classId, academicYear: academicYearId }).select(
    'subject type isPublished'
  );
  const finals = exams.filter((e) => e.type === 'final');
  const finalSubjects = new Set(finals.map((e) => String(e.subject)));
  if (finals.length === 0 || exams.some((e) => !finalSubjects.has(String(e.subject)))) return null;

  const students = await Student.find({
    currentClass: classId,
    currentAcademicYear: academicYearId,
    status: 'active',
  }).select('_id');
  if (students.length === 0) return null;

  const results = await Result.find({ class: classId, academicYear: academicYearId }).select(
    'examination student'
  );
  const marked = new Set(results.map((r) => `${r.examination}|${r.student}`));
  const fullyMarked = (exam) => students.every((s) => marked.has(`${exam._id}|${s._id}`));
  if (!finals.every(fullyMarked)) return null;

  const ids = exams.filter((e) => !e.isPublished && fullyMarked(e)).map((e) => e._id);
  await Examination.updateMany(
    { _id: { $in: ids } },
    { $set: { isPublished: true, status: 'published', publishedAt: new Date(), publishedBy: userId } }
  );
  await Result.updateMany({ class: classId, academicYear: academicYearId }, { $set: { isPublished: true } });


  return executeClassPromotion({ classId, academicYearId, executedBy: userId });
};
