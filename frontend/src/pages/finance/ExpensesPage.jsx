import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { Modal, LoadingSpinner, formatCurrency, formatDate } from '../../components/UI';
import {
  EXPENSE_CATEGORY_OPTIONS,
  expenseCategoryLabel,
  errorText,
  useFinance,
  ExpensesHeader,
  Table,
  FormActions,
} from './shared';

const emptyExpense = { title: '', category: 'Other', amount: '', paidTo: '' };

export default function ExpensesPage() {
  const { data, loading, reload } = useFinance();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  if (loading) return <LoadingSpinner />;
  if (!data) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/institute/finance/expenses', {
        title: form.title.trim(),
        category: form.category,
        amount: Number(form.amount),
        paidTo: form.paidTo.trim() || undefined,
      });
      toast.success('Kharashka waa la kaydiyay');
      setForm(null);
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Kharashka lama kaydin karin'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (x) => {
    if (!window.confirm(`Ma hubtaa inaad tirtirto kharashka "${x.title}"?`)) return;
    try {
      await api.delete(`/institute/finance/expenses/${x._id}`);
      toast.success('Kharashka waa la tirtiray');
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Kharashka lama tirtiri karin'));
    }
  };

  return (
    <div>
      <ExpensesHeader />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Expenses / Kharash</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Diiwaangelinta kharashaadka maalinlaha ah sida kirada, korontada, iyo dayactirka
          </p>
        </div>
        <button
          type="button"
          onClick={() => setForm(emptyExpense)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" /> New Expense / Kharash Cusub
        </button>
      </div>

      <Table
        columns={['#', 'Sababta Kharashka', 'Qeybta', 'Qaddarka ($)', 'Qofka Diiwaangeliyey', 'Taariikhda', '']}
        empty="Weli wax kharash ah lama diiwaangelin."
        rows={data.expenses.map((x, i) => (
          <tr key={x._id} className="hover:bg-slate-50">
            <td className="px-5 py-4 text-slate-400">{i + 1}</td>
            <td className="px-5 py-4 font-bold text-slate-900">{x.title}</td>
            <td className="px-5 py-4">
              <span className="inline-flex rounded-full border border-blue-200 bg-blue-50 px-3 py-0.5 text-xs font-semibold text-blue-700">
                {expenseCategoryLabel(x.category)}
              </span>
            </td>
            <td className="px-5 py-4 font-extrabold text-rose-600">{formatCurrency(x.amount)}</td>
            <td className="px-5 py-4 text-slate-600">{x.paidTo || x.recordedBy?.fullName || '—'}</td>
            <td className="px-5 py-4 text-slate-500">{formatDate(x.date)}</td>
            <td className="px-5 py-4 text-right">
              <button
                type="button"
                onClick={() => handleDelete(x)}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                title="Tirtir"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </td>
          </tr>
        ))}
      />

      <Modal open={!!form} onClose={() => setForm(null)} title="+ Diiwaangeli Kharash Cusub">
        {form && (
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="label-text">Sababta Kharashka *</label>
              <input
                required
                placeholder="Kirada, Korontada, Dayactirka..."
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Qeybta</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="input-field"
              >
                {EXPENSE_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Qaddarka ($) *</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                placeholder="0.00"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Qofka / Shirkadda La Siiyay (Optional)</label>
              <input
                placeholder="Tusaale: BECO Power, Madbacadda..."
                value={form.paidTo}
                onChange={(e) => setForm({ ...form, paidTo: e.target.value })}
                className="input-field"
              />
            </div>
            <FormActions onCancel={() => setForm(null)} saving={saving} label="Kaydi Kharashka" cancelLabel="Ka noqo" />
          </form>
        )}
      </Modal>
    </div>
  );
}
