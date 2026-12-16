import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { PageHeader, Badge, Modal, LoadingSpinner, formatCurrency, formatDate } from '../../components/UI';
import { today, teacherName, errorText, useFinance, Table, FormActions } from './shared';

const empty = () => ({ teacherId: '', month: today(), baseSalary: '', bonus: '', deductions: '' });

export default function PayrollPage() {
  const { data, loading, reload } = useFinance();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  if (loading) return <LoadingSpinner />;
  if (!data) return null;

  const net = form ? Number(form.baseSalary) + Number(form.bonus) - Number(form.deductions) : 0;

  const chooseTeacher = (teacherId) => {
    const teacher = data.teachers.find((t) => t._id === teacherId);
    setForm({ ...form, teacherId, baseSalary: teacher?.monthlySalary || '' });
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/institute/finance/payroll', {
        teacherId: form.teacherId,
        month: form.month,
        baseSalary: Number(form.baseSalary),
        bonus: Number(form.bonus),
        deductions: Number(form.deductions),
      });
      toast.success('Salary recorded');
      setForm(null);
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Failed to record salary'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (p) => {
    if (!window.confirm(`Delete this salary record for ${teacherName(p.teacherId)}?`)) return;
    try {
      await api.delete(`/institute/finance/payroll/${p._id}`);
      toast.success('Record deleted');
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Failed to delete record'));
    }
  };

  const money = (key, label) => (
    <div>
      <label className="label-text">{label}</label>
      <input
        type="number"
        min="0"
        step="0.01"
        required={key === 'baseSalary'}
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        className="input-field"
      />
    </div>
  );

  return (
    <div>
      <PageHeader
        title="Payroll / Mushaharka"
        subtitle="Teacher salary payments"
        actions={
          <button type="button" className="btn-primary" onClick={() => setForm(empty())}>
            <Plus className="h-4 w-4" /> Pay Salary
          </button>
        }
      />
      <Table
        columns={['#', 'Teacher', 'Date', 'Base / Bonus / Deduction', 'Net Salary ($)', 'Status', 'Action']}
        empty="No salaries recorded."
        rows={data.payrolls.map((p, i) => (
          <tr key={p._id} className="hover:bg-slate-50">
            <td className="px-5 py-3.5 text-slate-400">{i + 1}</td>
            <td className="px-5 py-3.5 font-semibold text-slate-900">{teacherName(p.teacherId)}</td>
            <td className="px-5 py-3.5 text-slate-500">{formatDate(p.month)}</td>
            <td className="px-5 py-3.5 text-slate-600">
              {formatCurrency(p.baseSalary)} / <span className="text-emerald-600">+{formatCurrency(p.bonus)}</span> /{' '}
              <span className="text-rose-600">-{formatCurrency(p.deductions)}</span>
            </td>
            <td className="px-5 py-3.5 font-bold text-slate-900">{formatCurrency(p.netSalary)}</td>
            <td className="px-5 py-3.5">
              <Badge tone={p.status === 'paid' ? 'emerald' : 'amber'}>{p.status === 'paid' ? 'Paid' : 'Pending'}</Badge>
            </td>
            <td className="px-5 py-3.5">
              <button type="button" onClick={() => remove(p)} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50" title="Delete">
                <Trash2 className="h-4 w-4" />
              </button>
            </td>
          </tr>
        ))}
      />

      <Modal open={!!form} onClose={() => setForm(null)} title="Pay Salary">
        {form && (
          <form onSubmit={save} className="space-y-4">
            <div>
              <label className="label-text">Teacher *</label>
              <select required value={form.teacherId} onChange={(e) => chooseTeacher(e.target.value)} className="input-field">
                <option value="">Select teacher</option>
                {data.teachers.map((t) => (
                  <option key={t._id} value={t._id}>
                    {teacherName(t)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Date *</label>
              <input
                type="date"
                required
                value={form.month}
                onChange={(e) => setForm({ ...form, month: e.target.value })}
                className="input-field"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {money('baseSalary', 'Base Salary ($)')}
              {money('bonus', 'Bonus (+$)')}
              {money('deductions', 'Deductions (-$)')}
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <span className="text-sm font-semibold text-slate-600">Net Salary</span>
              <span className={`text-xl font-extrabold ${net > 0 ? 'text-slate-900' : 'text-rose-600'}`}>
                {formatCurrency(net)}
              </span>
            </div>
            <FormActions onCancel={() => setForm(null)} saving={saving} />
          </form>
        )}
      </Modal>
    </div>
  );
}
