export const INSTITUTE_ID = 'machadkaab';
export const FEE_FREQUENCIES = ['monthly', 'term', 'one_time', 'exam_fee', 'annual'];
export const PAYMENT_METHODS = [
  'EVC Plus / Zaad / Sahal',
  'Cash',
  'Bank Transfer',
  'EVC Plus',
  'eDahab',
  'ZAAD',
];
export const EXPENSE_CATEGORIES = [
  'Rent',
  'Utilities',
  'Books & Supplies',
  'Maintenance',
  'Events',
  'Other',
  'Guud',
  'Supplies',
  'Transport',
];
export const DEFAULT_FEE_CATEGORIES = [
  {
    name: 'Fiiga Bisha (Monthly Tuition)',
    amount: 10,
    frequency: 'monthly',
    description: 'Monthly tuition fee',
    isActive: true,
  },
  {
    name: 'Fiiga Imtixaanka (Exam Fee)',
    amount: 4,
    frequency: 'term',
    description: 'Examination fee per term',
    isActive: true,
  },
  {
    name: 'Diiwaangelinta (Admission)',
    amount: 15,
    frequency: 'one_time',
    description: 'One-time student registration fee',
    isActive: true,
  },
  {
    name: 'Shahaadada (Certificate)',
    amount: 5,
    frequency: 'one_time',
    description: 'Graduation certificate fee',
    isActive: true,
  },
];
export const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
