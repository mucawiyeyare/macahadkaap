import Result from '../models/Result.js';
import Examination from '../models/Examination.js';
import { RESULT_CARDS, EXAM_TYPE_LABELS } from '../constants/examTypes.js';

const r2 = (n) => Number(n.toFixed(2));

/**
 * Build the two result cards (First Assessment, Second Assessment) for one
 * student in one (Mustawa, academic year).
 *
 * A subject is complete only when BOTH of the card's marks are entered; a card's
 * total/percentage/grade/status is only produced when every subject is complete.
 * With `publishedOnly`, unpublished marks count as not yet entered.
 */
export const buildResultCards = async ({ studentId, classId, academicYearId, rule, publishedOnly = false }) => {
  const [exams, results] = await Promise.all([
    Examination.find({ class: classId, academicYear: academicYearId })
      .select('subject type maxMarks isPublished')
      .populate('subject', 'name code'),
    Result.find({ student: studentId, class: classId, academicYear: academicYearId }).populate(
      'subject',
      'name code'
    ),
  ]);

  // Expected subjects = every subject that has an exam (or a result) in this Mustawa/year.
  const subjects = new Map();
  for (const e of exams) if (e.subject) subjects.set(String(e.subject._id), e.subject);
  for (const r of results) if (r.subject) subjects.set(String(r.subject._id), r.subject);

  const examMap = new Map(exams.map((e) => [`${e.subject?._id}|${e.type}`, e]));
  const resultMap = new Map();
  for (const r of results) {
    if (publishedOnly && !r.isPublished) continue;
    resultMap.set(`${r.subject?._id}|${r.examType}`, r);
  }

  const sortedSubjects = [...subjects.values()].sort((a, b) => a.name.localeCompare(b.name));

  return RESULT_CARDS.map((def) => {
    const [typeA, typeB] = def.types;
    const missing = [];
    let totalObtained = 0;
    let totalMax = 0;

    const rows = sortedSubjects.map((subj) => {
      const cell = (type) => {
        const r = resultMap.get(`${subj._id}|${type}`);
        const exam = examMap.get(`${subj._id}|${type}`);
        if (r) return { marks: r.marksObtained, max: r.maxMarks, entered: true };
        return { marks: null, max: exam?.maxMarks ?? 0, entered: false, scheduled: Boolean(exam) };
      };
      const a = cell(typeA);
      const b = cell(typeB);
      const complete = a.entered && b.entered;
      if (!a.entered) missing.push({ subject: subj.name, type: typeA, label: EXAM_TYPE_LABELS[typeA] });
      if (!b.entered) missing.push({ subject: subj.name, type: typeB, label: EXAM_TYPE_LABELS[typeB] });

      let combined = null;
      let combinedMax = (a.max || 0) + (b.max || 0);
      let percentage = null;
      let grade = null;
      if (complete) {
        combined = r2(a.marks + b.marks);
        percentage = combinedMax > 0 ? r2((combined / combinedMax) * 100) : 0;
        grade = rule.resolveGrade(percentage).grade;
        totalObtained += combined;
        totalMax += combinedMax;
      }
      return {
        subjectId: subj._id,
        subjectName: subj.name,
        subjectCode: subj.code,
        [typeA]: a,
        [typeB]: b,
        complete,
        combined,
        combinedMax,
        percentage,
        grade,
      };
    });

    const complete = rows.length > 0 && rows.every((r) => r.complete);
    const percentage = complete && totalMax > 0 ? r2((totalObtained / totalMax) * 100) : null;
    return {
      key: def.key,
      title: def.title,
      types: def.types,
      typeLabels: def.types.map((t) => EXAM_TYPE_LABELS[t]),
      subjects: rows,
      complete,
      status: rows.length === 0 ? 'NO_EXAMS' : complete ? (percentage >= rule.passPercentage ? 'PASS' : 'FAIL') : 'INCOMPLETE',
      totalObtained: complete ? r2(totalObtained) : null,
      totalMax: complete ? r2(totalMax) : null,
      percentage,
      grade: complete ? rule.resolveGrade(percentage).grade : null,
      missing,
    };
  });
};
