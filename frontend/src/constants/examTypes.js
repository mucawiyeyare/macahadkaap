export const EXAM_TYPES = [
  { id: 'monthly1', label: 'Monthly Exam 1', short: 'Monthly 1', defaultMax: 30, tone: 'slate' },
  { id: 'midterm', label: 'Midterm Examination', short: 'Midterm', defaultMax: 70, tone: 'blue' },
  { id: 'monthly2', label: 'Monthly Exam 2', short: 'Monthly 2', defaultMax: 30, tone: 'slate' },
  { id: 'final', label: 'Final Examination', short: 'Final', defaultMax: 70, tone: 'indigo' },
];
export const examTypeLabel = (id) => EXAM_TYPES.find((t) => t.id === id)?.label || id;
export const examTypeShort = (id) => EXAM_TYPES.find((t) => t.id === id)?.short || id;
export const examTypeTone = (id) => EXAM_TYPES.find((t) => t.id === id)?.tone || 'blue';
export const examTypeDefaultMax = (id) => EXAM_TYPES.find((t) => t.id === id)?.defaultMax || 40;
