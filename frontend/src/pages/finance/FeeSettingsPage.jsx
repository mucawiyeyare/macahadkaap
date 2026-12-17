import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, Check, X, Tag } from 'lucide-react';
import api from '../../services/api';
import { LoadingSpinner, formatCurrency } from '../../components/UI';
import { FREQUENCIES, errorText, useFinance, StudentFeesHeader } from './shared';

const emptyForm = { name: '', amount: '', frequency: 'monthly', description: '' };

export default function FeeSettingsPage() {
  const { data, loading, reload } = useFinance();
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  // Inline quick price edit
  const [editingId, setEditingId] = useState(null);
  const [editingPrice, setEditingPrice] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  if (loading) return <LoadingSpinner />;
  if (!data) return null;

  const categories = data.feeCategories || data.categories || [];

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/institute/finance/fee-categories', {
        name: form.name.trim(),
        amount: Number(form.amount),
        frequency: form.frequency,
        description: form.description.trim(),
      });
      toast.success('Nooca fiiga cusub waa la kaydiyay');
      setForm(emptyForm);
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Lama kaydin karin nooca fiiga'));
    } finally {
      setSaving(false);
    }
  };

  const startInlineEdit = (cat) => {
    setEditingId(cat._id);
    setEditingPrice(String(cat.amount));
  };

  const saveInlineEdit = async (cat) => {
    setUpdatingId(cat._id);
    try {
      await api.put(`/institute/finance/fee-categories/${cat._id}`, {
        amount: Number(editingPrice),
      });
      toast.success(`Qiimaha "${cat.name}" waa la cusboonaysiiyay`);
      setEditingId(null);
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Qiimaha lama beddeli karin'));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (cat) => {
    if (!window.confirm(`Ma hubtaa inaad tirtirto "${cat.name}"? Biilashii hore waxba iskama beddelayaan.`)) return;
    try {
      await api.delete(`/institute/finance/fee-categories/${cat._id}`);
      toast.success('Waa la tirtiray');
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Lama tirtiri karin'));
    }
  };

  return (
    <div>
      <StudentFeesHeader />

      {/* Add Fee Category Form */}
      <form
        onSubmit={handleCreate}
        className="mb-6 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"
      >
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <Plus className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Ku Dar Nooc Fii Cusub (Add Fee Category)</h2>
            <p className="text-xs text-slate-500">Deji qiimaha fiiga bisha, imtixaanka, ama adeegyada kale.</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label-text">Magaca Fiiga *</label>
            <input
              required
              placeholder="Tusaale: Fiiga Bisha (Monthly Tuition)"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="input-field"
            />
          </div>

          <div>
            <label className="label-text">Qiimaha ($) *</label>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              placeholder="10.00"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              className="input-field"
            />
          </div>

          <div>
            <label className="label-text">Inta Jeer (Frequency) *</label>
            <select
              value={form.frequency}
              onChange={(e) => setForm({ ...form, frequency: e.target.value })}
              className="input-field"
            >
              <option value="monthly">Monthly (Bishiiba)</option>
              <option value="term">Term (Imtixaan / Xilli)</option>
              <option value="one_time">One-Time (Hal Mar)</option>
            </select>
          </div>

          <div>
            <label className="label-text">Faahfaahin (Optional)</label>
            <input
              placeholder="Sharaxaad kooban..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="input-field"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {saving ? 'Waa la kaydinayaa...' : 'Ku Dar Fiiga'}
          </button>
        </div>
      </form>

      {/* Fee Rates Grid */}
      <div>
        <h2 className="mb-3 text-base font-extrabold text-slate-900">Qiimaha Fiiyada (Fee Rates)</h2>
        {categories.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-12 text-center text-sm text-slate-400">
            Weli wax nooc fii ah lama diiwaangelin.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => {
              const isEditing = editingId === cat._id;
              return (
                <div
                  key={cat._id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-blue-200"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                          <Tag className="h-4 w-4" />
                        </span>
                        <h3 className="font-bold text-slate-900">{cat.name}</h3>
                      </div>
                      <span className="shrink-0 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
                        {FREQUENCIES[cat.frequency] || cat.frequency}
                      </span>
                    </div>
                    {cat.description && <p className="mt-2 text-xs text-slate-500">{cat.description}</p>}
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                    {isEditing ? (
                      <div className="flex flex-1 items-center gap-2">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={editingPrice}
                          onChange={(e) => setEditingPrice(e.target.value)}
                          className="input-field w-28 py-1.5 text-sm font-bold"
                          autoFocus
                        />
                        <button
                          type="button"
                          disabled={updatingId === cat._id}
                          onClick={() => saveInlineEdit(cat)}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                        >
                          <Check className="h-3.5 w-3.5" /> Kaydi
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="text-2xl font-extrabold text-blue-700">
                          {formatCurrency(cat.amount)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startInlineEdit(cat)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                          >
                            <Pencil className="h-3.5 w-3.5" /> Beddel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(cat)}
                            className="rounded-lg p-1.5 text-rose-500 transition hover:bg-rose-50"
                            title="Tirtir"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
