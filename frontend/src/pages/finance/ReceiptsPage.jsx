import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Plus, Printer, ArrowLeft, FilePlus2 } from 'lucide-react';
import api from '../../services/api';
import { PageHeader, Badge, Modal, SearchInput, LoadingSpinner, formatCurrency, formatDate } from '../../components/UI';
import { METHODS, today, studentName, matchesStudent, errorText, useFinance, Table, FormActions } from './shared';
import PaymentForm, { monthLabel } from './PaymentForm';

const groupOf = (p) => p.groupNumber || p.receiptNumber;
const emptyBill = () => ({ classId: '', categoryId: '', month: today().slice(0, 7), dueDate: '' });

export default function ReceiptsPage() {
  const { data, loading, reload } = useFinance();
  const [view, setView] = useState('paid');
  const [search, setSearch] = useState('');
  const [method, setMethod] = useState('');
  const [month, setMonth] = useState('');
  const [form, setForm] = useState(null); // null, or a preset for PaymentForm
  const [bill, setBill] = useState(null);
  const [receipt, setReceipt] = useState(null); // { group, print }
  const [saving, setSaving] = useState(false);

  if (loading) return <LoadingSpinner />;
  if (!data) return null;
  const { payments, invoices, students, categories, classes } = data;
  const fees = categories.filter((c) => c.isActive);

  if (receipt) {
    return (
      <Receipt
        lines={payments.filter((p) => groupOf(p) === receipt.group)}
        autoPrint={receipt.print}
        onBack={() => setReceipt(null)}
      />
    );
  }

  const q = search.trim().toLowerCase();
  const matches = (s) => matchesStudent(s, q);

  const receipts = payments.filter(
    (p) =>
      (matches(p.studentId) || groupOf(p).toLowerCase().includes(q) || p.receiptNumber.toLowerCase().includes(q)) &&
      (!method || p.method === method) &&
      (!month || p.paymentDate.slice(0, 7) === month)
  );

  const pending = invoices
    .filter((i) => i.balance > 0 && i.studentId && matches(i.studentId) && (!month || i.month === month))
    .sort((a, b) => a.month.localeCompare(b.month));
  const isOverdue = (i) => i.dueDate && i.dueDate.slice(0, 10) < today();

  // Students not yet billed this month for any monthly fee do not show as pending.
  const thisMonth = today().slice(0, 7);
  const monthlyNames = fees.filter((c) => c.frequency === 'monthly').map((c) => c.name);
  const unbilled = monthlyNames.length
    ? students.filter(
        (s) =>
          !invoices.some(
            (i) => i.studentId?._id === s._id && i.month === thisMonth && i.items.some((x) => monthlyNames.includes(x.title))
          )
      ).length
    : 0;

  const balances = students
    .map((s) => {
      const bills = invoices.filter((i) => i.studentId?._id === s._id && (!month || i.month === month));
      const sum = (key) => bills.reduce((n, i) => n + i[key], 0);
      return { s, count: bills.length, total: sum('totalAmount'), paid: sum('paidAmount'), balance: sum('balance') };
    })
    .filter((row) => matches(row.s));

  const saveBills = async (e) => {
    e.preventDefault();
    const fee = fees.find((c) => c._id === bill.categoryId);
    setSaving(true);
    try {
      const { data: saved } = await api.post('/institute/finance/invoices', {
        classId: bill.classId,
        month: bill.month,
        dueDate: bill.dueDate || undefined,
        items: [{ title: fee.name, amount: fee.amount }],
      });
      toast.success(saved.message);
      setBill(null);
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Failed to generate bills'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Receipts"
        subtitle="Fee payments and student balances"
        actions={
          <>
            <button type="button" className="btn-secondary" onClick={() => setBill(emptyBill())}>
              <FilePlus2 className="h-4 w-4" /> Generate Bills
            </button>
            <button type="button" className="btn-primary" onClick={() => setForm({})}>
              <Plus className="h-4 w-4" /> Record Payment / Receipt
            </button>
          </>
        }
      />

      <div className="mb-4 space-y-3">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[
            ['paid', 'Paid Payments'],
            ['pending', `Pending / Due (${pending.length})`],
            ['balances', 'Student Balances'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              className={`shrink-0 ${view === key ? 'btn-primary' : 'btn-secondary'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, ID, phone, guardian..." className="sm:flex-1" />
          {view === 'paid' && (
            <select value={method} onChange={(e) => setMethod(e.target.value)} className="input-field sm:w-auto">
              <option value="">All methods</option>
              {METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          )}
          <input
            type="month"
            aria-label="Filter by month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="input-field sm:w-auto"
          />
        </div>
      </div>

      {view === 'pending' && unbilled > 0 && (
        <p className="mb-3 rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          {unbilled} student(s) have no monthly bill for {monthLabel(thisMonth)} yet, so they are not listed. Use Generate
          Bills to add them.
        </p>
      )}

      {view === 'paid' && (
        <Table
          columns={['Receipt', 'Student', 'For', 'Method', 'Amount', 'Date', '']}
          empty="No payments found."
          rows={receipts.map((p) => (
            <tr key={p._id} className="hover:bg-slate-50">
              <td className="px-5 py-3.5 font-mono text-xs">{groupOf(p)}</td>
              <td className="px-5 py-3.5 font-semibold text-slate-900">{studentName(p.studentId)}</td>
              <td className="px-5 py-3.5 text-slate-600">
                {p.invoiceId && `${p.invoiceId.items.map((i) => i.title).join(', ')} · ${monthLabel(p.invoiceId.month)}`}
              </td>
              <td className="px-5 py-3.5">
                <Badge tone="slate">{p.method}</Badge>
              </td>
              <td className="px-5 py-3.5 font-bold text-emerald-600">{formatCurrency(p.amount)}</td>
              <td className="px-5 py-3.5 text-slate-500">{formatDate(p.paymentDate)}</td>
              <td className="px-5 py-3.5 text-right">
                <button type="button" className="btn-secondary" onClick={() => setReceipt({ group: groupOf(p) })}>
                  <Printer className="h-4 w-4" /> Receipt
                </button>
              </td>
            </tr>
          ))}
        />
      )}

      {view === 'pending' && (
        <Table
          columns={['Student', 'Phone / Guardian', 'For', 'Due', 'Status', '']}
          empty="Nothing pending."
          rows={pending.map((i) => (
            <tr key={i._id} className="hover:bg-slate-50">
              <td className="px-5 py-3.5">
                <p className="font-semibold text-slate-900">{studentName(i.studentId)}</p>
                <p className="text-xs text-slate-500">{i.studentId.studentId}</p>
              </td>
              <td className="px-5 py-3.5 text-xs text-slate-600">
                <p>{i.studentId.user?.phone || '—'}</p>
                <p>
                  {i.studentId.guardianName} {i.studentId.guardianPhone}
                </p>
              </td>
              <td className="px-5 py-3.5 text-slate-600">
                {i.items.map((x) => x.title).join(', ')} · {monthLabel(i.month)}
              </td>
              <td className="px-5 py-3.5 font-bold text-rose-600">{formatCurrency(i.balance)}</td>
              <td className="px-5 py-3.5">
                <Badge tone={isOverdue(i) ? 'rose' : 'amber'}>
                  {isOverdue(i) ? 'Overdue' : i.paidAmount > 0 ? 'Partial' : 'Unpaid'}
                </Badge>
              </td>
              <td className="px-5 py-3.5 text-right">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setForm({ studentId: i.studentId._id, invoiceId: i._id })}
                >
                  Pay
                </button>
              </td>
            </tr>
          ))}
        />
      )}

      {view === 'balances' && (
        <Table
          columns={['Student', 'Mustawa', 'Billed', 'Paid', 'Balance', 'Status']}
          empty="No students found."
          rows={balances.map(({ s, count, total, paid, balance }) => (
            <tr key={s._id}>
              <td className="px-5 py-3.5 font-semibold text-slate-900">{studentName(s)}</td>
              <td className="px-5 py-3.5 text-slate-600">{s.currentClass?.name || '—'}</td>
              <td className="px-5 py-3.5">{formatCurrency(total)}</td>
              <td className="px-5 py-3.5">{formatCurrency(paid)}</td>
              <td className="px-5 py-3.5 font-bold">{formatCurrency(balance)}</td>
              <td className="px-5 py-3.5">
                {count === 0 ? (
                  <Badge tone="slate">No bills</Badge>
                ) : balance <= 0 ? (
                  <Badge tone="emerald">Paid</Badge>
                ) : (
                  <Badge tone={paid > 0 ? 'amber' : 'rose'}>{paid > 0 ? 'Partial' : 'Unpaid'}</Badge>
                )}
              </td>
            </tr>
          ))}
        />
      )}

      <Modal open={!!form} onClose={() => setForm(null)} title="Record Payment / Receipt" size="lg">
        {form && (
          <PaymentForm
            data={data}
            preset={form}
            onCancel={() => setForm(null)}
            onSaved={async (group) => {
              await reload();
              setForm(null);
              setReceipt({ group, print: true });
            }}
          />
        )}
      </Modal>

      <Modal open={!!bill} onClose={() => setBill(null)} title="Generate Bills" subtitle="One bill per student in the Mustawa">
        {bill && (
          <form onSubmit={saveBills} className="space-y-4">
            <div>
              <label className="label-text">Mustawa *</label>
              <select
                required
                value={bill.classId}
                onChange={(e) => setBill({ ...bill, classId: e.target.value })}
                className="input-field"
              >
                <option value="">Select Mustawa</option>
                {classes.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Fee *</label>
              <select
                required
                value={bill.categoryId}
                onChange={(e) => setBill({ ...bill, categoryId: e.target.value })}
                className="input-field"
              >
                <option value="">{fees.length ? 'Select fee' : 'Add fees under Settings first'}</option>
                {fees.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} · {formatCurrency(c.amount)}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label-text">Month *</label>
                <input
                  type="month"
                  required
                  value={bill.month}
                  onChange={(e) => setBill({ ...bill, month: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Due date</label>
                <input
                  type="date"
                  value={bill.dueDate}
                  onChange={(e) => setBill({ ...bill, dueDate: e.target.value })}
                  className="input-field"
                />
              </div>
            </div>
            <FormActions onCancel={() => setBill(null)} saving={saving} label="Generate" />
          </form>
        )}
      </Modal>
    </div>
  );
}

function Receipt({ lines, autoPrint, onBack }) {
  useEffect(() => {
    if (!autoPrint) return undefined;
    const timer = setTimeout(() => window.print(), 400);
    return () => clearTimeout(timer);
  }, [autoPrint]);

  const p = lines[0];
  if (!p) return null;
  const s = p.studentId;
  const rows = [
    ['Receipt No.', groupOf(p)],
    ['Date', formatDate(p.paymentDate)],
    ['Student', studentName(s)],
    ['Student ID', s?.studentId || '—'],
    ['Mustawa', s?.currentClass?.name || '—'],
    ['Guardian', s ? `${s.guardianName} ${s.guardianPhone}` : '—'],
    ['Method', p.method],
    ['Reference', p.reference || '—'],
    ['Received by', p.recordedBy?.fullName || '—'],
  ];
  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-4 flex justify-between no-print">
        <button type="button" className="btn-secondary" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <button type="button" className="btn-primary" onClick={() => window.print()}>
          <Printer className="h-4 w-4" /> Print / PDF
        </button>
      </div>
      <div className="card print-container p-5 sm:p-8">
        <div className="border-b border-slate-200 pb-4 text-center">
          <h2 className="text-xl font-extrabold text-slate-900">MachadKaab Institute</h2>
          <p className="text-sm text-slate-500">Payment Receipt</p>
        </div>
        <dl className="divide-y divide-slate-100 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 py-2">
              <dt className="text-slate-500">{label}</dt>
              <dd className="text-right font-medium text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>
        <table className="mt-4 w-full text-sm">
          <thead className="border-b border-slate-300 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-2 text-left">Fee</th>
              <th className="py-2 text-right">Paid</th>
              <th className="py-2 text-right">Balance now</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {lines.map((l) => (
              <tr key={l._id}>
                <td className="py-2">
                  {l.invoiceId && `${l.invoiceId.items.map((i) => i.title).join(', ')} · ${monthLabel(l.invoiceId.month)}`}
                </td>
                <td className="py-2 text-right">{formatCurrency(l.amount)}</td>
                <td className="py-2 text-right">{l.invoiceId ? formatCurrency(l.invoiceId.balance) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 flex items-center justify-between border-t-2 border-slate-900 pt-4">
          <span className="font-semibold">Total Paid</span>
          <span className="text-2xl font-extrabold">{formatCurrency(lines.reduce((n, l) => n + l.amount, 0))}</span>
        </div>
        {p.notes && <p className="mt-4 text-xs text-slate-500">{p.notes}</p>}
      </div>
    </div>
  );
}
