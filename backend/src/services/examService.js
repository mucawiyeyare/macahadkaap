import ClassSubject from '../models/ClassSubject.js';
import Subject from '../models/Subject.js';
import Examination from '../models/Examination.js';
import { EXAM_TYPE_LABELS } from '../constants/examTypes.js';
import { billExamFeeForClass } from './financeService.js';

/**
 * Subjects taught in a Mustawa during an academic year.
 * Uses the per-year configuration; falls back to the legacy Subject.classes mapping.
 */
export const getClassSubjects = async (academicYearId, classId) => {
  const assignments = await ClassSubject.find({ academicYear: academicYearId, class: classId }).select(
    'subject'
  );
  if (assignments.length) {
    return Subject.find({ _id: { $in: assignments.map((a) => a.subject) }, isActive: true }).sort({
      name: 1,
    });
  }
  return Subject.find({ classes: classId, isActive: true }).sort({ name: 1 });
};

/**
 * Create one exam per assigned subject of a Mustawa. Existing exams (same year,
 * Mustawa, type, subject) are skipped, never duplicated or overwritten.
 */
export const createExamsForClass = async ({
  academicYearId,
  cls,
  type,
  examDate,
  maxMarks,
  passPercentage,
  createdBy,
}) => {
  const subjects = await getClassSubjects(academicYearId, cls._id);
  const passMarks = Math.round((maxMarks * passPercentage) / 100);
  const created = [];
  const skipped = [];

  for (const subj of subjects) {
    try {
      const exam = await Examination.create({
        title: `${cls.name} ${subj.name} — ${EXAM_TYPE_LABELS[type]}`,
        type,
        academicYear: academicYearId,
        class: cls._id,
        subject: subj._id,
        examDate,
        startTime: '08:30',
        durationMinutes: type === 'final' ? 120 : type === 'midterm' ? 90 : 60,
        room: 'Main Hall',
        maxMarks,
        passMarks,
        status: 'scheduled',
        createdBy,
      });
      created.push(exam);
    } catch (err) {
      if (err.code === 11000) skipped.push(subj.name);
      else throw err;
    }
  }

  let examFeeBilled = 0;
  if (created.length > 0) {
    const billing = await billExamFeeForClass({ classId: cls._id, type, dueDate: examDate });
    examFeeBilled = billing.billedCount;
  }

  return {
    classId: cls._id,
    className: cls.name,
    subjectCount: subjects.length,
    createdCount: created.length,
    skippedSubjects: skipped,
    examFeeBilled,
  };
};
