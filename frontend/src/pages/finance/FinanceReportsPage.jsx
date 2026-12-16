import { useState } from 'react';
import { Printer, DollarSign, Receipt, Users, TrendingUp } from 'lucide-react';
import { PageHeader, SearchInput, StatCard, LoadingSpinner, formatCurrency } from '../../components/UI';
import { METHODS, today, studentName, matchesStudent, useFinance, Table } from './shared';

const PERIODS = { all: 'All Time', today: 'Today', yesterday: 'Yesterday', month: 'This Month', year: 'This Year' };

// Dates are compared as YYYY-MM-DD text, the same form the date inputs save.
const inPeriod = (date, period) => {
  if (period === 'all') return true;
  const day = String(date || '').slice(0, 10);
  if (period === 'today') return day === today();
  if (period === 'yesterday') return day === new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  return day.startsWith(today().slice(0, period === 'month' ? 7 : 4));
};

export default function FinanceReportsPage() {
  const { data, loading } = useFinance();
  const [period, setPeriod] = useState('all');
  const [method, setMethod] = useState('');
  const [search, setSearch] = useState('');

  if (loading) return <LoadingSpinner />;
  if (!data) return null;

  const q = search.trim().toLowerCase();
  const matches = (s) => matchesStudent(s, q);
  const sum = (list, key) => list.reduce((n, x) => n + x[key], 0);

  const payments = data.payments.filter(
    (p) => inPeriod(p.paymentDate, period) && (!method || p.method === method) && matches(p.studentId)
  );
  const income = sum(payments, 'amount');
  const expenses = sum(data.expenses.filter((x) => inPeriod(x.date, period)), 'amount');
  const payroll = sum(
    data.payrolls.filter((p) => p.status === 'paid' && inPeriod(p.paidDate, period)),
    'netSalary'
  );
  const net = income - expenses - payroll;

  // Bills belong to their billing month; day filters use the day they were issued.
  const bills = data.invoices.filter((i) =>
    inPeriod(['month', 'year'].includes(period) ? `${i.month}-01` : i.issueDate, period)
  );
  const paidWithMethod = new Set(data.payments.filter((p) => p.method === method).map((p) => p.studentId?._id));
  const matrix = data.students
    .filter((s) => matches(s) && (!method || paidWithMethod.has(s._id)))
    .map((s) => {
      const own = bills.filter((i) => i.studentId?._id === s._id);
      return {
        s,
        paid: own.filter((i) => i.status === 'paid'),
        unpaid: own.filter((i) => i.status !== 'paid'),
        totalPaid: sum(own, 'paidAmount'),
        balance: sum(own, 'balance'),
      };
    });

  const billList = (list, tone) =>
    list.length === 0 ? (
      <span className="text-slate-400">—</span>
    ) : (
      <ul className={`space-y-0.5 text-xs ${tone}`}>
        {list.map((i) => (
          <li key={i._id}>
            {i.items.map((x) => x.title).join(', ')} ({i.month})
          </li>
        ))}
      </ul>
    );

  return (
    <div className="print-container">
      <PageHeader
        title="Financial Reports"
        subtitle="Income, spending and student balances"
        actions={
          <button type="button" className="btn-primary" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print / PDF
          </button>
        }
      />
      <p className="print-only mb-4 hidden text-lg font-bold">
        MachadKaab Financial Report · {PERIODS[period]}
        {method && ` · ${method}`}
        {q && ` · "${search}"`}
      </p>

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={DollarSign} tone="emerald" label="Total Income (Fees Collected)" value={formatCurrency(income)} />
        <StatCard icon={Receipt} tone="rose" label="Total Expenses" value={formatCurrency(expenses)} />
        <StatCard icon={Users} tone="amber" label="Total Payroll Paid" value={formatCurrency(payroll)} />
        <StatCard
          icon={TrendingUp}
          tone={net >= 0 ? 'blue' : 'rose'}
          label="Net Surplus"
          value={`${net < 0 ? '-' : ''}${formatCurrency(Math.abs(net))}`}
        />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3 no-print">
        <select value={period} onChange={(e) => setPeriod(e.target.value)} className="input-field w-full sm:w-auto">
          {Object.entries(PERIODS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select value={method} onChange={(e) => setMethod(e.target.value)} className="input-field w-full sm:w-auto">
          <option value="">All payment methods</option>
          {METHODS.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, ID, phone, guardian..." className="w-full sm:w-auto sm:flex-1" />
      </div>
      {(method || q) && (
        <p className="mb-3 text-xs text-slate-500">
          Payment method and student filters apply to income and the student table. Expenses and payroll are not affected.
        </p>
      )}

      <h2 className="mb-3 text-base font-bold text-slate-900">Student Bills &amp; Balance Matrix</h2>
      <Table
        columns={['Student', 'Paid Bills', 'Unpaid Bills', 'Total Paid', 'Remaining Balance']}
        empty="No students found."
        rows={matrix.map(({ s, paid, unpaid, totalPaid, balance }) => (
          <tr key={s._id} className="align-top">
            <td className="px-5 py-3.5">
              <p className="font-semibold text-slate-900">{studentName(s)}</p>
              <p className="text-xs text-slate-500">{s.currentClass?.name}</p>
            </td>
            <td className="px-5 py-3.5">{billList(paid, 'text-emerald-700')}</td>
            <td className="px-5 py-3.5">{billList(unpaid, 'text-rose-600')}</td>
            <td className="px-5 py-3.5 font-semibold">{formatCurrency(totalPaid)}</td>
            <td className={`px-5 py-3.5 font-bold ${balance > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
              {formatCurrency(balance)}
            </td>
          </tr>
        ))}
      />
    </div>
  );
}
