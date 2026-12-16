// The four examination categories every academic year must contain, in chronological order.
export const EXAM_TYPES = ['monthly1', 'midterm', 'monthly2', 'final'];

export const EXAM_TYPE_LABELS = {
  monthly1: 'Monthly Exam 1',
  midterm: 'Midterm Examination',
  monthly2: 'Monthly Exam 2',
  final: 'Final Examination',
};

// The two result cards each student receives per academic year.
export const RESULT_CARDS = [
  { key: 'first', title: 'First Assessment', types: ['monthly1', 'midterm'] },
  { key: 'second', title: 'Second Assessment', types: ['monthly2', 'final'] },
];

// Default max marks for an exam type from the active grading rule.
export const defaultMaxMarksFor = (type, rule) =>
  ({
    monthly1: rule.defaultMonthly1MaxMarks,
    midterm: rule.defaultMidtermMaxMarks,
    monthly2: rule.defaultMonthly2MaxMarks,
    final: rule.defaultFinalMaxMarks,
  })[type];
