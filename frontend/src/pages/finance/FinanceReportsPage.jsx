import { useInstitute } from '../../hooks';
import { useState } from 'react';
import { Printer, ArrowUpRight, ArrowDownRight, Users, Wallet, Search } from 'lucide-react';
import { LoadingSpinner, formatCurrency, formatDate } from '../../components/UI';
import {
  PAYMENT_METHODS,
  today,
  formatMonthLabel,
  studentName,
  matchesStudent,
  useFinance,
  ExpensesHeader,
  ReceiptModal,
  Table,
} from './shared';

const PERIODS = [
  { value: 'all', label: 'Dhammaan Muddada' },
  { value: 'today', label: 'Maanta' },
  { value: 'month', label: 'Bishan' },
];

const inPeriod = (date, period) => {
  if (period === 'all') return true;
  const day = String(date || '').slice(0, 10);
  if (period === 'today') return day === today();
  if (period === 'month') return day.startsWith(today().slice(0, 7));
  return true;
};

export default function FinanceReportsPage() {
  const institute = useInstitute();
  const { data, loading } = useFinance();
  const [period, setPeriod] = useState('all');
  const [method, setMethod] = useState('');
  const [search, setSearch] = useState('');
  const [activeReceipt, setActiveReceipt] = useState(null);

  if (loading) return <LoadingSpinner />;
  if (!data) return null;

  const q = search.trim().toLowerCase();
  const sum = (list, key) => list.reduce((n, x) => n + (Number(x[key]) || 0), 0);

  const filteredPayments = data.payments.filter((p) => {
    const payMethod = p.paymentMethod || p.method || '';
    const matchesSearch =
      !q ||
      matchesStudent(p.studentId, q) ||
      String(p.receiptNumber || '').toLowerCase().includes(q) ||
      String(p.invoiceId?.monthOrTerm || p.invoiceId?.month || '').toLowerCase().includes(q);
    return inPeriod(p.paymentDate, period) && (!method || payMethod === method) && matchesSearch;
  });

  const totalCollected = sum(filteredPayments, 'amount');
  const totalExpenses = sum(
    data.expenses.filter((x) => inPeriod(x.date, period)),
    'amount'
  );
  const totalPayroll = sum(
    data.payrolls.filter((p) => p.status === 'paid' && inPeriod(p.paidDate || p.month, period)),
    'netSalary'
  );
  const netBalance = totalCollected - totalExpenses - totalPayroll;

  const studentSummary = data.students
    .filter((s) => !q || matchesStudent(s, q))
    .map((s) => {
      const ownInvoices = data.invoices.filter((i) => String(i.studentId?._id || i.studentId) === String(s._id));
      const paidBills = ownInvoices.filter((i) => i.status === 'paid');
      const unpaidBills = ownInvoices.filter((i) => i.balance > 0);
      return {
        s,
        paidCount: paidBills.length,
        unpaidCount: unpaidBills.length,
        totalBilled: sum(ownInvoices, 'totalAmount'),
        totalPaid: sum(ownInvoices, 'paidAmount'),
        balance: sum(ownInvoices, 'balance'),
      };
    });

  return (
    <div className="print-container">
      <ExpensesHeader />

      {/* Print-only Header */}
      <div className="print-only mb-5 hidden border-b border-slate-200 pb-3">
        <h2 className="text-xl font-extrabold text-slate-900">{institute.name} — Warbixinta Maaliyadda</h2>
        <p className="text-xs text-slate-500">
          Muddada: {PERIODS.find((p) => p.value === period)?.label}
          {method ? ` • Habka: ${method}` : ''}
          {q ? ` • Raadin: "${search}"` : ''}
        </p>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Dakhliga Soo Xarooday</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ArrowUpRight className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-emerald-700">+{formatCurrency(totalCollected)}</p>
          <p className="mt-1 text-xs text-slate-400">{filteredPayments.length} rasiidh</p>
        </div>

        <div className="rounded-2xl border border-rose-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Kharashaadka Baxay</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <ArrowDownRight className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-rose-600">-{formatCurrency(totalExpenses)}</p>
          <p className="mt-1 text-xs text-slate-400">Kharashaadka guud</p>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Mushaharka Macallimiinta</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Users className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-amber-700">-{formatCurrency(totalPayroll)}</p>
          <p className="mt-1 text-xs text-slate-400">Mushaharka la bixiyay</p>
        </div>

        <div
          className={`rounded-2xl border p-5 shadow-sm ${
            netBalance >= 0 ? 'border-emerald-300 bg-emerald-50/50' : 'border-rose-300 bg-rose-50/50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Hadhaaga Saafiga ah (Net Balance)
            </span>
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                netBalance >= 0 ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
              }`}
            >
              <Wallet className="h-5 w-5" />
            </span>
          </div>
          <p className={`mt-3 text-2xl font-extrabold ${netBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
            {netBalance < 0 ? '-' : ''}
            {formatCurrency(Math.abs(netBalance))}
          </p>
          <p className="mt-1 text-xs text-slate-500">Dakhli − Kharash − Mushahar</p>
        </div>
      </div>

      {/* Filter & Print Bar */}
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm no-print">
        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="input-field w-full sm:w-44"
        >
          {PERIODS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>

        <select
          value={method}
          onChange={(e) => setMethod(e.target.value)}
          className="input-field w-full sm:w-56"
        >
          <option value="">Dhammaan Hababka</option>
          {PAYMENT_METHODS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Raadi arday ama rasiidh..."
            className="input-field pl-10"
          />
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700"
        >
          <Printer className="h-4 w-4" /> Daabac Warbixinta
        </button>
      </div>

      {/* Table 1: Student Bills & Balance Summary */}
      <div className="mb-8">
        <h3 className="mb-3 text-base font-extrabold text-slate-900">Biilasha &amp; Haraaga Ardayda</h3>
        <Table
          columns={['Ardayga', 'Fasalka', 'Biilal La Bixiyay', 'Biilal Harsan', 'La Bixiyay ($)', 'Haraaga ($)']}
          empty="Arday lama helin."
          rows={studentSummary.map(({ s, paidCount, unpaidCount, totalPaid, balance }) => (
            <tr key={s._id} className="hover:bg-slate-50">
              <td className="px-5 py-3.5">
                <p className="font-bold text-slate-900">{studentName(s)}</p>
                <p className="font-mono text-xs text-slate-400">{s.studentId}</p>
              </td>
              <td className="px-5 py-3.5 text-slate-600">{s.currentClass?.name || '—'}</td>
              <td className="px-5 py-3.5 font-semibold text-emerald-700">{paidCount}</td>
              <td className="px-5 py-3.5 font-semibold text-rose-600">{unpaidCount}</td>
              <td className="px-5 py-3.5 font-bold text-emerald-700">{formatCurrency(totalPaid)}</td>
              <td className={`px-5 py-3.5 font-extrabold ${balance > 0 ? 'text-rose-600' : 'text-slate-700'}`}>
                {formatCurrency(balance)}
              </td>
            </tr>
          ))}
        />
      </div>

      {/* Table 2: Filtered Payments List */}
      <div>
        <h3 className="mb-3 text-base font-extrabold text-slate-900">Liiska Lacag-bixinta (Filtered Payments)</h3>
        <Table
          columns={['Receipt No', 'Ardayga', 'Muddada', 'Habka', 'Qaddarka ($)', 'Taariikhda', 'Xisaabiyaha', '']}
          empty="Wax lacag-bixin ah lama helin."
          rows={filteredPayments.map((p) => (
            <tr key={p._id} className="hover:bg-slate-50">
              <td className="px-5 py-3.5 font-mono text-xs font-bold text-slate-800">{p.receiptNumber}</td>
              <td className="px-5 py-3.5 font-semibold text-slate-900">{studentName(p.studentId)}</td>
              <td className="px-5 py-3.5 font-medium text-slate-600">
                {p.invoiceId?.monthOrTerm || p.invoiceId?.month
                  ? formatMonthLabel(p.invoiceId.monthOrTerm || p.invoiceId.month).replace(' — Bishan', '')
                  : '—'}
              </td>
              <td className="px-5 py-3.5">
                <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {p.paymentMethod || p.method}
                </span>
              </td>
              <td className="px-5 py-3.5 font-extrabold text-emerald-700">{formatCurrency(p.amount)}</td>
              <td className="px-5 py-3.5 text-slate-500">{formatDate(p.paymentDate)}</td>
              <td className="px-5 py-3.5 text-slate-600">{p.receivedBy || p.recordedBy?.fullName || '—'}</td>
              <td className="px-5 py-3.5 text-right no-print">
                <button
                  type="button"
                  onClick={() => setActiveReceipt(p)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                >
                  <Printer className="h-3.5 w-3.5" /> Rasiidka
                </button>
              </td>
            </tr>
          ))}
        />
      </div>

      <ReceiptModal payment={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
}
