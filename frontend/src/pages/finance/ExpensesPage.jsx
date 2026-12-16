import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { PageHeader, Badge, Modal, LoadingSpinner, formatCurrency, formatDate } from '../../components/UI';
import { CATEGORIES, errorText, useFinance, Table, FormActions } from './shared';

const empty = { title: '', category: CATEGORIES[0], amount: '' };

export default function ExpensesPage() {
  const { data, loading, reload } = useFinance();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  if (loading) return <LoadingSpinner />;
  if (!data) return null;

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/institute/finance/expenses', { ...form, amount: Number(form.amount) });
      toast.success('Expense saved');
      setForm(null);
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Failed to save expense'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (x) => {
    if (!window.confirm(`Delete the expense "${x.title}"?`)) return;
    try {
      await api.delete(`/institute/finance/expenses/${x._id}`);
      toast.success('Expense deleted');
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Failed to delete expense'));
    }
  };

  return (
    <div>
      <PageHeader
        title="Expenses / Kharash"
        subtitle="Record and track institute spending"
        actions={
          <button type="button" className="btn-primary" onClick={() => setForm(empty)}>
            <Plus className="h-4 w-4" /> New Expense
          </button>
        }
      />
      <Table
        columns={['#', 'Reason / Title', 'Category', 'Amount ($)', 'Recorded By', 'Date', 'Action']}
        empty="No expenses recorded."
        rows={data.expenses.map((x, i) => (
          <tr key={x._id} className="hover:bg-slate-50">
            <td className="px-5 py-3.5 text-slate-400">{i + 1}</td>
            <td className="px-5 py-3.5 font-semibold text-slate-900">{x.title}</td>
            <td className="px-5 py-3.5">
              <Badge tone="blue">{x.category}</Badge>
            </td>
            <td className="px-5 py-3.5 font-bold text-rose-600">{formatCurrency(x.amount)}</td>
            <td className="px-5 py-3.5 text-slate-600">{x.recordedBy?.fullName || '—'}</td>
            <td className="px-5 py-3.5 text-slate-500">{formatDate(x.date)}</td>
            <td className="px-5 py-3.5">
              <button type="button" onClick={() => remove(x)} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50" title="Delete">
                <Trash2 className="h-4 w-4" />
              </button>
            </td>
          </tr>
        ))}
      />

      <Modal open={!!form} onClose={() => setForm(null)} title="New Expense">
        {form && (
          <form onSubmit={save} className="space-y-4">
            <div>
              <label className="label-text">Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="input-field"
              >
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Amount ($) *</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="input-field"
              />
            </div>
            <FormActions onCancel={() => setForm(null)} saving={saving} />
          </form>
        )}
      </Modal>
    </div>
  );
}
