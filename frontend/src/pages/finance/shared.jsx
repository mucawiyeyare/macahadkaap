import { useInstitute } from '../../hooks';
import { useState, useEffect, useCallback, Children, cloneElement } from 'react';
import { NavLink } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Wallet,
  Receipt,
  Settings,
  Percent,
  TrendingDown,
  Users,
  BarChart3,
  Printer,
  X,
  CheckCircle2,
} from 'lucide-react';
import api from '../../services/api';
import { formatCurrency, formatDate } from '../../components/UI';

export const PAYMENT_METHODS = ['EVC Plus / Zaad / Sahal', 'Cash', 'Bank Transfer'];
export const METHODS = PAYMENT_METHODS;

export const EXPENSE_CATEGORY_OPTIONS = [
  { value: 'Other', label: 'Guud (Other)', badge: 'Guud' },
  { value: 'Rent', label: 'Kiro (Rent)', badge: 'Rent' },
  { value: 'Utilities', label: 'Utilities', badge: 'Utilities' },
  { value: 'Books & Supplies', label: 'Qalab / Buugaag (Books & Supplies)', badge: 'Books & Supplies' },
  { value: 'Maintenance', label: 'Dayactir (Maintenance)', badge: 'Maintenance' },
  { value: 'Events', label: 'Munaasabad (Events)', badge: 'Events' },
];

export const expenseCategoryLabel = (cat) => {
  if (cat === 'Other' || cat === 'Guud') return 'Guud';
  const match = EXPENSE_CATEGORY_OPTIONS.find((o) => o.value === cat);
  return match ? match.badge : cat || 'Guud';
};

export const FREQUENCIES = {
  monthly: 'Monthly (Bishiiba)',
  term: 'Term (Imtixaan / Xilli)',
  one_time: 'One-Time (Hal Mar)',
  exam_fee: 'Exam Fee',
  annual: 'Annual',
};

export const EXAM_PERIODS = [
  'Imtixaanka Bisha 1aad (Monthly 1)',
  'Imtixaanka Dhexe (Midterm)',
  'Imtixaanka Bisha 2aad (Monthly 2)',
  'Imtixaanka Fiinaalaha (Final)',
];

export const today = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};
export const currentMonthKey = () => today().slice(0, 7);

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const formatMonthLabel = (ym) => {
  if (!/^\d{4}-\d{2}$/.test(String(ym || ''))) return ym;
  const [y, m] = String(ym).split('-');
  const name = MONTH_NAMES[Number(m) - 1] || m;
  const isCurrent = ym === currentMonthKey();
  return `${name} ${y} (${ym})${isCurrent ? ' — Bishan' : ''}`;
};

export const getTwelveMonthOptions = () => {
  const now = new Date();
  const baseYear = now.getFullYear();
  const list = [];
  for (let m = 1; m <= 12; m += 1) {
    list.push(`${baseYear}-${String(m).padStart(2, '0')}`);
  }
  return list;
};

export const studentName = (s) => s?.user?.fullName || s?.fullName || 'Arday';
export const studentArabicName = (s) => s?.nameAr || s?.user?.nameAr || '';
export const studentPhone = (s) => s?.user?.phone || s?.phone || '';
export const teacherName = (t) => t?.user?.fullName || t?.fullName || 'Macallin';

export const matchesStudent = (s, query) => {
  if (!s) return false;
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const text = [
    studentName(s),
    studentArabicName(s),
    s?.studentId,
    s?.studentCode,
    studentPhone(s),
    s?.guardianName,
    s?.guardianPhone,
    s?.currentClass?.name,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const digits = q.replace(/[\s+-]/g, '');
  return text.includes(q) || (/^\d{4,}$/.test(digits) && text.replace(/[\s+-]/g, '').includes(digits));
};

export const errorText = (err, fallback) => err?.response?.data?.message || fallback;

export const roundMoney = (n) => Math.round((Number(n) || 0) * 100) / 100;

export const computeStudentDiscount = (student, standardFee = 0) => {
  if (!student || !student.discountType || student.discountType === 'none' || !(student.discountValue > 0)) {
    return 0;
  }
  const fee = roundMoney(standardFee);
  if (student.discountType === 'percent') {
    return Math.min(fee, roundMoney((fee * Number(student.discountValue)) / 100));
  }
  return Math.min(fee, roundMoney(student.discountValue));
};

export const formatStudentDiscount = (student) => {
  if (!student || !student.discountType || student.discountType === 'none' || !(student.discountValue > 0)) {
    return '';
  }
  if (student.discountType === 'percent') return `${student.discountValue}%`;
  return formatCurrency(student.discountValue);
};

/**
 * Live Obligation Calculation for a selected student + period + feeType + discount.
 */
export const calculateStudentPeriodObligation = ({
  studentId,
  period,
  feeType,
  discountInput = 0,
  invoices = [],
  feeCategories = [],
}) => {
  const existingInvoice = invoices.find(
    (inv) =>
      String(inv.studentId?._id || inv.studentId) === String(studentId) &&
      String(inv.monthOrTerm || inv.month) === String(period)
  );

  const matchingCategory = feeCategories.find((c) => {
    if (feeType === 'exam') {
      return c.frequency === 'term' || c.frequency === 'exam_fee' || /imtixaan|exam/i.test(c.name);
    }
    return c.frequency === 'monthly' || /bisha|monthly|tuition/i.test(c.name);
  });

  const defaultRate = feeType === 'exam' ? 4 : 10;
  const standardFee = existingInvoice
    ? roundMoney(existingInvoice.baseAmount > 0 ? existingInvoice.baseAmount : existingInvoice.totalAmount + (existingInvoice.discountAmount || 0))
    : roundMoney(matchingCategory?.amount ?? defaultRate);

  const rawDiscount = Math.max(0, roundMoney(discountInput));
  const discount = Math.min(rawDiscount, standardFee);
  const amountDue = Math.max(0, roundMoney(standardFee - discount));
  const amountPaidSoFar = existingInvoice ? roundMoney(existingInvoice.paidAmount || 0) : 0;
  const balance = Math.max(0, roundMoney(amountDue - amountPaidSoFar));
  const status = balance <= 0 ? 'paid' : amountPaidSoFar > 0 ? 'partial' : 'unpaid';

  return {
    existingInvoice: existingInvoice || null,
    standardFee,
    discount,
    amountDue,
    amountPaidSoFar,
    balance,
    status,
  };
};

export function useFinance() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const res = await api.get('/institute/finance');
      setData(res.data);
    } catch (err) {
      toast.error(errorText(err, 'Xogta maaliyadda lama soo rari karin'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, loading, reload };
}

export function StudentFeesHeader() {
  const tabs = [
    { to: '/finance/receipts', label: '1. Receipts', icon: Receipt },
    { to: '/finance/settings', label: '2. Settings', icon: Settings },
    { to: '/finance/discounts', label: '3. Discounts', icon: Percent },
  ];
  return (
    <div className="mb-6 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm no-print">
      <div className="flex items-center gap-3.5 px-4 py-5 sm:px-6">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
          <Wallet className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-lg font-extrabold tracking-tight text-slate-900">Fiiga Ardayda &amp; Rasiidhada</h1>
          <p className="text-xs text-slate-500">Qabashada fiiga ardayda, rasiidhada, iyo dejinta qiimaha.</p>
        </div>
      </div>
      <div className="flex gap-1 overflow-x-auto border-t border-slate-100 px-2 sm:px-4">
        {tabs.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-2.5 py-3 text-xs sm:px-4 sm:text-sm font-semibold transition ${
                isActive
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`
            }
          >
            <Icon className="h-4 w-4" />
            {label}
          </NavLink>
        ))}
      </div>
    </div>
  );
}

export function ExpensesHeader() {
  const tabs = [
    { to: '/expenses', label: '1. Expenses', icon: TrendingDown, end: true },
    { to: '/expenses/payroll', label: '2. Payroll', icon: Users, end: false },
    { to: '/expenses/reports', label: '3. Reports', icon: BarChart3, end: false },
  ];
  return (
    <div className="mb-6 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm no-print">
      <div className="flex items-center gap-3.5 px-4 py-5 sm:px-6">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
          <TrendingDown className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
            Kharashaadka, Mushaharka &amp; Warbixinta
          </h1>
          <p className="text-xs text-slate-500">
            Maamul kharashaadka machadka, mushaharka macallimiinta, iyo xisaab-xidhka.
          </p>
        </div>
      </div>
      <div className="flex gap-1 overflow-x-auto border-t border-slate-100 px-2 sm:px-4">
        {tabs.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-2.5 py-3 text-xs sm:px-4 sm:text-sm font-semibold transition ${
                isActive
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`
            }
          >
            <Icon className="h-4 w-4" />
            {label}
          </NavLink>
        ))}
      </div>
    </div>
  );
}

export function ReceiptModal({ payment, onClose }) {
  const institute = useInstitute();
  if (!payment) return null;
  const student = payment.studentId || {};
  const invoice = payment.invoiceId && typeof payment.invoiceId === 'object' ? payment.invoiceId : null;
  const rawPeriod = invoice?.monthOrTerm || invoice?.month || '';
  const periodLabel = rawPeriod ? formatMonthLabel(rawPeriod).replace(' — Bishan', '') : '—';
  const title = invoice?.title || invoice?.items?.map((i) => i.title).join(', ') || 'Fiiga Ardayga';
  const baseFee = invoice
    ? roundMoney(invoice.baseAmount > 0 ? invoice.baseAmount : (invoice.totalAmount || 0) + (invoice.discountAmount || 0))
    : roundMoney(payment.amount);
  const discount = invoice ? roundMoney(invoice.discountAmount || 0) : 0;
  const remaining = invoice ? roundMoney(invoice.balance ?? 0) : 0;
  const method = payment.paymentMethod || payment.method || 'Cash';
  const cashier = payment.receivedBy || payment.recordedBy?.fullName || 'Admin';
  const paidAt = payment.paymentDate ? new Date(payment.paymentDate) : new Date();

  return (
    <div className="receipt-print-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="receipt-sheet relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
        {/* Top Action Bar (hidden on print) */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-6 py-3.5 no-print print:hidden">
          <span className="text-sm font-bold text-slate-800">Rasiidhka Lacag-bixinta</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700"
            >
              <Printer className="h-4 w-4" /> Print / Daabac
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
            >
              <X className="h-4 w-4" /> Xir
            </button>
          </div>
        </div>

        {/* Royal Blue Top Accent */}
        <div className="h-2 w-full bg-gradient-to-r from-blue-600 to-sky-500" />

        {/* Printable Official Receipt */}
        <div className="p-6 sm:p-8">
          {/* Header Row */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight text-slate-900">{institute.name}</h2>
                <p className="text-xs text-slate-500">Finance &amp; Student Fees Office</p>
              </div>
            </div>

            <div className="text-right">
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-blue-700 ring-1 ring-blue-200">
                <CheckCircle2 className="h-3.5 w-3.5" /> Official Receipt
              </span>
              <p className="mt-1.5 font-mono text-sm font-extrabold text-slate-900">{payment.receiptNumber}</p>
              <p className="text-xs text-slate-500">{formatDate(paidAt)}</p>
            </div>
          </div>

          {/* 2-Column Student & Payment Info */}
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Ardayga (Received From)</p>
              <p className="mt-1 text-base font-extrabold text-slate-900">{studentName(student)}</p>
              <p className="mt-0.5 text-xs text-slate-600">
                <span className="font-mono font-bold text-blue-700">{student.studentId || '—'}</span>
                <span className="mx-1.5 text-slate-300">•</span>
                <span>{student.currentClass?.name || '—'}</span>
              </p>
            </div>

            <div className="sm:text-right">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Qabtay (Received By)</p>
              <p className="mt-1 text-base font-extrabold text-slate-900">{cashier}</p>
            </div>
          </div>

          {/* Clean Fee Table */}
          <div className="mt-6 overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Description</th>
                  <th className="px-4 py-2.5">Period</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-4 py-3 font-bold text-slate-900">{title}</td>
                  <td className="px-4 py-3 text-slate-600">{periodLabel}</td>
                  <td className="px-4 py-3 text-right font-bold text-slate-900">{formatCurrency(baseFee)}</td>
                </tr>
                {discount > 0 && (
                  <tr className="bg-emerald-50/40">
                    <td colSpan={2} className="px-4 py-2.5 text-xs font-semibold text-emerald-700">
                      Qiimo Dhimis (Discount)
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs font-bold text-emerald-700">
                      -{formatCurrency(discount)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Total Paid Banner */}
          <div className="mt-4 flex items-center justify-between rounded-xl bg-blue-600 px-5 py-3.5 text-white">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">Total Paid (La Qabtay)</p>
              {remaining > 0 && (
                <p className="mt-0.5 text-xs font-medium text-blue-100">
                  Haraaga (Balance): <strong className="text-white">{formatCurrency(remaining)}</strong>
                </p>
              )}
            </div>
            <span className="text-2xl font-extrabold tracking-tight">{formatCurrency(payment.amount)}</span>
          </div>

          {payment.notes && (
            <p className="mt-3 text-xs text-slate-500">
              <strong className="text-slate-700">Note:</strong> {payment.notes}
            </p>
          )}

          {/* Signature & Stamp Footer */}
          <div className="mt-8 grid grid-cols-2 gap-8 border-t border-slate-100 pt-5 text-center text-xs text-slate-500">
            <div>
              <div className="mx-auto w-36 border-b border-slate-300 pb-6" />
              <p className="mt-1.5 font-semibold text-slate-600">Cashier Signature</p>
            </div>
            <div>
              <div className="mx-auto w-36 border-b border-slate-300 pb-6" />
              <p className="mt-1.5 font-semibold text-slate-600">Institute Stamp</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Table({ columns, rows, empty }) {
  const labelled = Children.map(rows, (row) =>
    cloneElement(
      row,
      {},
      Children.map(row.props.children, (cell, i) =>
        cell ? cloneElement(cell, { 'data-label': columns[i] }, <div className="min-w-0">{cell.props.children}</div>) : cell
      )
    )
  );
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="stack-table w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <tr>
              {columns.map((c) => (
                <th key={c} className="px-5 py-3.5">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {labelled}
            {(!rows || rows.length === 0) && (
              <tr>
                <td colSpan={columns.length} className="px-5 py-10 text-center text-slate-400">
                  {empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function FormActions({ onCancel, saving, label = 'Kaydi', cancelLabel = 'Ka noqo' }) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <button type="button" onClick={onCancel} className="btn-secondary">
        {cancelLabel}
      </button>
      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {saving ? 'Waa la kaydinayaa...' : label}
      </button>
    </div>
  );
}
