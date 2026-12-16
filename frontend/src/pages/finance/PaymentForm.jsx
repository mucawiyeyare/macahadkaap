import { useState } from 'react';
import toast from 'react-hot-toast';
import { Printer, Check, X } from 'lucide-react';
import api from '../../services/api';
import { SearchInput, formatCurrency } from '../../components/UI';
import { METHODS, today, studentName, matchesStudent, errorText } from './shared';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthLabel = (m) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;

/**
 * Take one payment covering several months and exam fees.
 * `preset` = { studentId, invoiceId } when paying a pending bill.
 */
export default function PaymentForm({ data, preset, onCancel, onSaved }) {
  const { students, invoices, categories } = data;
  const current = today().slice(0, 7);
  const active = categories.filter((c) => c.isActive);
  const monthlyFees = active.filter((c) => c.frequency === 'monthly');
  const otherFees = active.filter((c) => c.frequency !== 'monthly');

  const [query, setQuery] = useState('');
  const [studentId, setStudentId] = useState(preset?.studentId || '');
  const [monthlyId, setMonthlyId] = useState(monthlyFees[0]?._id || '');
  const [year, setYear] = useState(Number(current.slice(0, 4)));
  const [examMonth, setExamMonth] = useState(current);
  // Chosen lines: key -> typed amount ('' means "the full amount due").
  const [picked, setPicked] = useState(preset?.invoiceId ? { [`bill|${preset.invoiceId}`]: '' } : {});
  const [form, setForm] = useState({ method: METHODS[0], reference: '', paymentDate: today(), notes: '' });
  const [saving, setSaving] = useState(false);

  const student = students.find((s) => s._id === studentId);
  const own = invoices.filter((i) => i.studentId?._id === studentId);
  const billFor = (fee, month) => own.find((i) => i.month === month && i.items.some((x) => x.title === fee.name));
  const dueFor = (fee, month) => billFor(fee, month)?.balance ?? fee.amount;

  const lines = Object.keys(picked)
    .map((key) => {
      const [kind, id, month] = key.split('|');
      if (kind === 'bill') {
        const bill = own.find((i) => i._id === id);
        return (
          bill && {
            key,
            label: `${bill.items.map((x) => x.title).join(', ')} · ${monthLabel(bill.month)}`,
            due: bill.balance,
            payload: { invoiceId: id },
          }
        );
      }
      // Exam and one-off fees follow the month picker; monthly fees carry their own month.
      const fee = active.find((c) => c._id === id);
      const when = month || examMonth;
      return (
        fee && {
          key,
          label: `${fee.name} · ${monthLabel(when)}`,
          due: dueFor(fee, when),
          payload: { categoryId: id, month: when },
        }
      );
    })
    .filter(Boolean)
    .map((line) => ({ ...line, amount: picked[line.key] === '' ? line.due : picked[line.key] }));

  const total = lines.reduce((n, l) => n + Number(l.amount || 0), 0);

  const toggle = (key) =>
    setPicked((prev) => {
      const next = { ...prev };
      if (key in next) delete next[key];
      else next[key] = '';
      return next;
    });

  // Picking a student preselects the current month if it is still owed.
  const chooseStudent = (s) => {
    setStudentId(s._id);
    setQuery('');
    const fee = monthlyFees.find((c) => c._id === monthlyId);
    const bill =
      fee && invoices.find((i) => i.studentId?._id === s._id && i.month === current && i.items.some((x) => x.title === fee.name));
    setPicked(fee && (bill ? bill.balance : fee.amount) > 0 ? { [`fee|${fee._id}|${current}`]: '' } : {});
  };

  const monthlyFee = monthlyFees.find((c) => c._id === monthlyId);
  const monthlyNames = monthlyFees.map((c) => c.name);
  const otherBills = own.filter(
    (i) => i.balance > 0 && (`bill|${i._id}` in picked || !i.items.some((x) => monthlyNames.includes(x.title)))
  );

  const results = query.trim() ? students.filter((s) => matchesStudent(s, query)).slice(0, 8) : [];

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data: saved } = await api.post('/institute/finance/collect', {
        ...form,
        studentId,
        lines: lines.map((l) => ({ ...l.payload, amount: Number(l.amount) })),
      });
      toast.success(`Receipt ${saved.groupNumber} saved`);
      await onSaved(saved.groupNumber);
    } catch (err) {
      toast.error(errorText(err, 'Failed to record payment'));
      setSaving(false);
    }
  };

  const field = (key) => ({
    value: form[key],
    onChange: (e) => setForm({ ...form, [key]: e.target.value }),
    className: 'input-field',
  });

  if (!student) {
    return (
      <div className="min-h-[260px]">
        <label className="label-text">Find student *</label>
        <SearchInput value={query} onChange={setQuery} placeholder="Name, student ID, phone or guardian phone..." />
        <ul className="mt-2 divide-y divide-slate-100">
          {results.map((s) => (
            <li key={s._id}>
              <button
                type="button"
                onClick={() => chooseStudent(s)}
                className="w-full rounded-lg px-3 py-2.5 text-left hover:bg-blue-50"
              >
                <p className="text-sm font-semibold text-slate-900">
                  {studentName(s)} <span className="font-normal text-slate-500">· {s.studentId}</span>
                </p>
                <p className="text-xs text-slate-500">
                  {s.currentClass?.name} · Tel {s.user?.phone || '—'} · Guardian {s.guardianName} {s.guardianPhone}
                </p>
              </button>
            </li>
          ))}
        </ul>
        {query.trim() && results.length === 0 && <p className="py-4 text-sm text-slate-400">No student found.</p>}
      </div>
    );
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="flex items-start justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3">
        <div className="min-w-0">
          <p className="font-bold text-slate-900">{studentName(student)}</p>
          <p className="text-xs text-slate-600">
            {student.studentId} · {student.currentClass?.name} · Tel {student.user?.phone || '—'}
          </p>
          <p className="text-xs text-slate-600">
            Guardian: {student.guardianName} {student.guardianPhone}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setStudentId('');
            setPicked({});
          }}
          className="shrink-0 text-xs font-semibold text-blue-700 hover:underline"
        >
          Change
        </button>
      </div>

      {active.length === 0 && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          No fees yet. Add a Monthly or Exam Fee under Fee &amp; Finance → Settings.
        </p>
      )}

      {monthlyFee && (
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label className="label-text !mb-0">Monthly fee</label>
            <div className="flex gap-2">
              {monthlyFees.length > 1 && (
                <select value={monthlyId} onChange={(e) => setMonthlyId(e.target.value)} className="input-field w-auto py-1.5">
                  {monthlyFees.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
              <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="input-field w-auto py-1.5">
                {[-1, 0, 1].map((n) => Number(current.slice(0, 4)) + n).map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {MONTHS.map((name, i) => {
              const month = `${year}-${String(i + 1).padStart(2, '0')}`;
              const key = `fee|${monthlyFee._id}|${month}`;
              const bill = billFor(monthlyFee, month);
              const paid = bill && bill.balance <= 0;
              const chosen = key in picked;
              const viaBill = bill && `bill|${bill._id}` in picked;
              return (
                <button
                  key={month}
                  type="button"
                  disabled={paid || viaBill}
                  onClick={() => toggle(key)}
                  className={`rounded-xl border px-2 py-2 text-center text-sm font-semibold transition ${
                    paid
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-600'
                      : chosen || viaBill
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-blue-400'
                  }`}
                >
                  {name}
                  <span className="block text-[11px] font-normal opacity-80">
                    {paid ? 'Paid' : formatCurrency(dueFor(monthlyFee, month))}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {otherFees.length > 0 && (
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label className="label-text !mb-0">Exam &amp; other fees</label>
            <input
              type="month"
              required
              value={examMonth}
              onChange={(e) => setExamMonth(e.target.value)}
              className="input-field w-auto py-1.5"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {otherFees.map((c) => {
              const key = `fee|${c._id}|`;
              const bill = billFor(c, examMonth);
              const paid = bill && bill.balance <= 0;
              return (
                <button
                  key={c._id}
                  type="button"
                  disabled={paid || (bill && `bill|${bill._id}` in picked)}
                  onClick={() => toggle(key)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold ${
                    paid
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-600'
                      : key in picked
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-blue-400'
                  }`}
                >
                  {(paid || key in picked) && <Check className="h-4 w-4" />}
                  {c.name} · {paid ? 'Paid' : formatCurrency(dueFor(c, examMonth))}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {otherBills.length > 0 && (
        <div>
          <label className="label-text">Unpaid bills</label>
          <div className="space-y-1">
            {otherBills.map((i) => (
              <label key={i._id} className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={`bill|${i._id}` in picked} onChange={() => toggle(`bill|${i._id}`)} />
                {i.items.map((x) => x.title).join(', ')} · {monthLabel(i.month)} · {formatCurrency(i.balance)} due
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200">
        {lines.length === 0 && <p className="px-4 py-3 text-sm text-slate-400">Choose a month or fee above.</p>}
        {lines.map((l) => (
          <div key={l.key} className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-2.5">
            <span className="min-w-0 flex-1 text-sm font-medium text-slate-800">{l.label}</span>
            <input
              type="number"
              min="0.01"
              max={l.due}
              step="0.01"
              required
              value={l.amount}
              onChange={(e) => setPicked((prev) => ({ ...prev, [l.key]: e.target.value }))}
              className="input-field w-28 py-1.5 text-right"
              aria-label={`Amount for ${l.label}`}
            />
            <button type="button" onClick={() => toggle(l.key)} className="p-1 text-slate-400 hover:text-rose-600" title="Remove">
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
        <div className="flex items-center justify-between bg-slate-50 px-4 py-3">
          <span className="text-sm font-semibold text-slate-600">Total Amount</span>
          <span className="text-xl font-extrabold text-slate-900">{formatCurrency(total)}</span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label-text">Method *</label>
          <select {...field('method')}>
            {METHODS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label-text">Date *</label>
          <input type="date" required {...field('paymentDate')} />
        </div>
        <div>
          <label className="label-text">Reference</label>
          <input {...field('reference')} />
        </div>
        <div>
          <label className="label-text">Notes</label>
          <input {...field('notes')} />
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className="btn-secondary">
          Cancel
        </button>
        <button type="submit" disabled={saving || lines.length === 0} className="btn-primary">
          <Printer className="h-4 w-4" /> {saving ? 'Saving...' : 'Save & Print Receipt'}
        </button>
      </div>
    </form>
  );
}
