import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { Modal, LoadingSpinner, formatCurrency, formatDate } from '../../components/UI';
import { today, teacherName, errorText, useFinance, ExpensesHeader, Table, FormActions } from './shared';

const emptyPayroll = () => ({ teacherId: '', month: today(), baseSalary: '', bonus: '0', deductions: '0', notes: '' });

export default function PayrollPage() {
  const { data, loading, reload } = useFinance();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  if (loading) return <LoadingSpinner />;
  if (!data) return null;

  const netSalary = form
    ? Math.max(0, (Number(form.baseSalary) || 0) + (Number(form.bonus) || 0) - (Number(form.deductions) || 0))
    : 0;

  const handleChooseTeacher = (teacherId) => {
    const teacher = data.teachers.find((t) => t._id === teacherId);
    setForm({
      ...form,
      teacherId,
      baseSalary: teacher?.monthlySalary ? String(teacher.monthlySalary) : '',
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/institute/finance/payroll', {
        teacherId: form.teacherId,
        month: form.month,
        baseSalary: Number(form.baseSalary) || 0,
        bonus: Number(form.bonus) || 0,
        deductions: Number(form.deductions) || 0,
        notes: form.notes || '',
      });
      toast.success('Mushaharka macallinka waa la kaydiyay');
      setForm(null);
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Mushaharka lama kaydin karin'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Ma hubtaa inaad tirtirto mushaharka ${teacherName(p.teacherId)}?`)) return;
    try {
      await api.delete(`/institute/finance/payroll/${p._id}`);
      toast.success('Waa la tirtiray');
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Lama tirtiri karin'));
    }
  };

  return (
    <div>
      <ExpensesHeader />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Payroll / Mushaharka</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Bixinta iyo diiwaangelinta mushaharka, gunnooyinka, iyo jaridda macallimiinta
          </p>
        </div>
        <button
          type="button"
          onClick={() => setForm(emptyPayroll())}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" /> Bixi Mushahar Cusub
        </button>
      </div>

      <Table
        columns={['#', 'Macallinka', 'Bisha', 'Asalka / Gunno / Jarid', 'Net Salary ($)', 'Xaaladda', '']}
        empty="Weli wax mushahar ah lama diiwaangelin."
        rows={data.payrolls.map((p, i) => (
          <tr key={p._id} className="hover:bg-slate-50">
            <td className="px-5 py-4 text-slate-400">{i + 1}</td>
            <td className="px-5 py-4 font-bold text-slate-900">
              {teacherName(p.teacherId)}
              {p.teacherId?.employeeId && (
                <span className="ml-2 font-mono text-xs font-normal text-slate-400">{p.teacherId.employeeId}</span>
              )}
            </td>
            <td className="px-5 py-4 text-slate-500">{p.month?.length === 10 ? formatDate(p.month) : p.month}</td>
            <td className="px-5 py-4 text-slate-600">
              {formatCurrency(p.baseSalary)} /{' '}
              <span className="font-semibold text-emerald-600">+{formatCurrency(p.bonus)}</span> /{' '}
              <span className="font-semibold text-rose-600">-{formatCurrency(p.deductions)}</span>
            </td>
            <td className="px-5 py-4 font-extrabold text-emerald-700">{formatCurrency(p.netSalary)}</td>
            <td className="px-5 py-4">
              <span
                className={`inline-flex rounded-full px-3 py-0.5 text-xs font-bold ${
                  p.status === 'paid'
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border border-amber-200 bg-amber-50 text-amber-700'
                }`}
              >
                {p.status === 'paid' ? 'La Bixiyay' : 'Pending'}
              </span>
            </td>
            <td className="px-5 py-4 text-right">
              <button
                type="button"
                onClick={() => handleDelete(p)}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                title="Tirtir"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </td>
          </tr>
        ))}
      />

      <Modal open={!!form} onClose={() => setForm(null)} title="+ Bixi Mushahar Macallin">
        {form && (
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="label-text">Dooro Macallinka *</label>
              <select
                required
                value={form.teacherId}
                onChange={(e) => handleChooseTeacher(e.target.value)}
                className="input-field"
              >
                <option value="">— Dooro macallin —</option>
                {data.teachers.map((t) => (
                  <option key={t._id} value={t._id}>
                    {teacherName(t)} {t.monthlySalary ? `(${formatCurrency(t.monthlySalary)})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Taariikhda / Bisha *</label>
              <input
                type="date"
                required
                value={form.month}
                onChange={(e) => setForm({ ...form, month: e.target.value })}
                className="input-field"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="label-text">Base Salary ($) *</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={form.baseSalary}
                  onChange={(e) => setForm({ ...form, baseSalary: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Bonus (+$)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.bonus}
                  onChange={(e) => setForm({ ...form, bonus: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Deductions (-$)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.deductions}
                  onChange={(e) => setForm({ ...form, deductions: e.target.value })}
                  className="input-field"
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3.5">
              <span className="text-sm font-bold text-blue-900">Wadarta (Net Salary):</span>
              <span className={`text-xl font-extrabold ${netSalary > 0 ? 'text-blue-700' : 'text-rose-600'}`}>
                {formatCurrency(netSalary)}
              </span>
            </div>
            <FormActions onCancel={() => setForm(null)} saving={saving} label="Kaydi Mushaharka" cancelLabel="Ka noqo" />
          </form>
        )}
      </Modal>
    </div>
  );
}
