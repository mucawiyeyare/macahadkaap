export const INSTITUTE_ID = 'machadkaab';
export const FEE_FREQUENCIES = ['monthly', 'exam_fee', 'term', 'annual', 'one_time'];
export const PAYMENT_METHODS = ['EVC Plus', 'eDahab', 'Cash', 'Bank Transfer', 'ZAAD'];
export const EXPENSE_CATEGORIES = ['Guud', 'Rent', 'Utilities', 'Supplies', 'Maintenance', 'Transport', 'Other'];
export const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
