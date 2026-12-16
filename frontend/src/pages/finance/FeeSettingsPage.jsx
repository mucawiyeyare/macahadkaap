import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { PageHeader, Badge, Modal, LoadingSpinner, formatCurrency } from '../../components/UI';
import { FREQUENCIES, errorText, useFinance, Table, FormActions } from './shared';

const empty = { name: '', amount: '', frequency: 'monthly', description: '', isActive: true };

export default function FeeSettingsPage() {
  const { data, loading, reload } = useFinance();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  if (loading) return <LoadingSpinner />;
  if (!data) return null;

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = { ...form, amount: Number(form.amount) };
      if (form._id) await api.put(`/institute/finance/fee-categories/${form._id}`, body);
      else await api.post('/institute/finance/fee-categories', body);
      toast.success('Fee saved');
      setForm(null);
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Failed to save fee'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete the fee "${c.name}"? Existing bills are kept.`)) return;
    try {
      await api.delete(`/institute/finance/fee-categories/${c._id}`);
      toast.success('Fee deleted');
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Failed to delete fee'));
    }
  };

  return (
    <div>
      <PageHeader
        title="Fee Settings"
        subtitle="Monthly and exam fee amounts"
        actions={
          <button type="button" className="btn-primary" onClick={() => setForm(empty)}>
            <Plus className="h-4 w-4" /> New Fee
          </button>
        }
      />
      <Table
        columns={['Name', 'Amount', 'Type', 'Description', 'Status', '']}
        empty="No fees yet."
        rows={data.categories.map((c) => (
          <tr key={c._id}>
            <td className="px-5 py-3.5 font-semibold text-slate-900">{c.name}</td>
            <td className="px-5 py-3.5 font-bold">{formatCurrency(c.amount)}</td>
            <td className="px-5 py-3.5">{FREQUENCIES[c.frequency]}</td>
            <td className="px-5 py-3.5 text-slate-500">{c.description || '—'}</td>
            <td className="px-5 py-3.5">
              <Badge tone={c.isActive ? 'emerald' : 'slate'}>{c.isActive ? 'Active' : 'Inactive'}</Badge>
            </td>
            <td className="px-5 py-3.5">
              <div className="flex justify-end gap-1">
                <button type="button" onClick={() => setForm(c)} className="rounded-lg p-2 text-blue-600 hover:bg-blue-50" title="Edit">
                  <Pencil className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => remove(c)} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50" title="Delete">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </td>
          </tr>
        ))}
      />

      <Modal open={!!form} onClose={() => setForm(null)} title={form?._id ? 'Edit Fee' : 'New Fee'}>
        {form && (
          <form onSubmit={save} className="space-y-4">
            <div>
              <label className="label-text">Name *</label>
              <input
                required
                placeholder="e.g. Monthly Tuition"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input-field"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label-text">Amount ($) *</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Fee Type *</label>
                <select
                  value={form.frequency}
                  onChange={(e) => setForm({ ...form, frequency: e.target.value })}
                  className="input-field"
                >
                  {Object.entries(FREQUENCIES)
                    .filter(([value]) => ['monthly', 'exam_fee', form.frequency].includes(value))
                    .map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="label-text">Description</label>
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="input-field"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              />
              Active
            </label>
            <FormActions onCancel={() => setForm(null)} saving={saving} />
          </form>
        )}
      </Modal>
    </div>
  );
}
