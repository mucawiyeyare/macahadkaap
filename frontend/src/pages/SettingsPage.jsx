import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Save, Upload, Trash2, GraduationCap } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, LoadingSpinner } from '../components/UI';

// Shrink the chosen picture so it stays small enough to store with the institute.
const readLogo = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 256 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Not an image'));
    };
    img.src = url;
  });

function ProfileForm() {
  const { user, refreshMe } = useAuth();
  const [form, setForm] = useState(() => ({
    name: user?.institute?.name || '',
    phone: user?.institute?.phone || '',
    address: user?.institute?.address || '',
    logo: user?.institute?.logo || '',
  }));
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const chooseLogo = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const logo = await readLogo(file);
      setForm((prev) => ({ ...prev, logo }));
    } catch {
      toast.error('Choose a PNG or JPG image');
    }
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/settings', form);
      await refreshMe();
      toast.success('Settings saved');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="card mb-6 space-y-5 p-6">
      <h2 className="text-base font-bold text-slate-900">System Profile</h2>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
          {form.logo ? (
            <img src={form.logo} alt="Logo preview" className="h-full w-full object-contain" />
          ) : (
            <GraduationCap className="h-9 w-9 text-slate-400" />
          )}
        </div>
        <label className="btn-secondary cursor-pointer">
          <Upload className="h-4 w-4" /> Change logo
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseLogo} className="sr-only" />
        </label>
        {form.logo && (
          <button type="button" onClick={() => setForm({ ...form, logo: '' })} className="btn-secondary">
            <Trash2 className="h-4 w-4" /> Remove
          </button>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="label-text">Name of system *</span>
          <input required maxLength={80} value={form.name} onChange={set('name')} className="input-field" />
        </label>
        <label className="block">
          <span className="label-text">Phone number</span>
          <input type="tel" maxLength={40} value={form.phone} onChange={set('phone')} className="input-field" />
        </label>
        <label className="block sm:col-span-2">
          <span className="label-text">Address</span>
          <input maxLength={200} value={form.address} onChange={set('address')} className="input-field" />
        </label>
      </div>
      <div className="flex justify-end">
        <button type="submit" disabled={saving} className="btn-primary">
          <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </form>
  );
}

function GradingRules() {
  const [rule, setRule] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/grading-rules')
      .then(({ data }) => setRule(data))
      .catch(() => toast.error('Failed to load grading rules'));
  }, []);

  const updateGradeBand = (idx, field, value) => {
    setRule((prev) => {
      const copy = [...prev.gradeScale];
      copy[idx] = {
        ...copy[idx],
        [field]: ['minPercentage', 'maxPercentage', 'gpa'].includes(field) ? Number(value) : value,
      };
      return { ...prev, gradeScale: copy };
    });
  };

  const saveRule = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/grading-rules', rule);
      setRule(data);
      toast.success('Grading & promotion rules updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update rules');
    } finally {
      setSaving(false);
    }
  };

  if (!rule) return <LoadingSpinner />;

  return (
        <form onSubmit={saveRule} className="space-y-6">
          <div className="card p-6 space-y-5">
            <h2 className="text-base font-bold text-slate-900">Promotion & Examination Policy</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="label-text">Pass / Promotion Threshold (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={rule.passPercentage}
                  onChange={(e) => setRule({ ...rule, passPercentage: Number(e.target.value) })}
                  className="input-field"
                />
                <p className="mt-1 text-xs text-slate-500">Default: 50% (≥50% PASS, &lt;50% FAIL)</p>
              </div>
              <div>
                <label className="label-text">First Assessment — Monthly Exam 1 (max marks)</label>
                <input
                  type="number"
                  min="1"
                  value={rule.defaultMonthly1MaxMarks}
                  onChange={(e) => setRule({ ...rule, defaultMonthly1MaxMarks: Number(e.target.value) })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">First Assessment — Midterm (max marks)</label>
                <input
                  type="number"
                  min="1"
                  value={rule.defaultMidtermMaxMarks}
                  onChange={(e) => setRule({ ...rule, defaultMidtermMaxMarks: Number(e.target.value) })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Second Assessment — Monthly Exam 2 (max marks)</label>
                <input
                  type="number"
                  min="1"
                  value={rule.defaultMonthly2MaxMarks}
                  onChange={(e) => setRule({ ...rule, defaultMonthly2MaxMarks: Number(e.target.value) })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Second Assessment — Final (max marks)</label>
                <input
                  type="number"
                  min="1"
                  value={rule.defaultFinalMaxMarks}
                  onChange={(e) => setRule({ ...rule, defaultFinalMaxMarks: Number(e.target.value) })}
                  className="input-field"
                />
              </div>
            </div>
            {(() => {
              const c1 = (rule.defaultMonthly1MaxMarks || 0) + (rule.defaultMidtermMaxMarks || 0);
              const c2 = (rule.defaultMonthly2MaxMarks || 0) + (rule.defaultFinalMaxMarks || 0);
              const good = c1 === 100 && c2 === 100;
              return (
                <p className={`text-xs font-semibold ${good ? 'text-emerald-700' : 'text-rose-600'}`}>
                  Card 1 total: {c1} · Card 2 total: {c2} — each card must equal 100.
                </p>
              );
            })()}

          </div>

          <div className="card p-6">
            <h2 className="mb-4 text-base font-bold text-slate-900">Grade Scale Configuration</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Grade</th>
                    <th className="px-4 py-3">Min %</th>
                    <th className="px-4 py-3">Max %</th>
                    <th className="px-4 py-3">GPA</th>
                    <th className="px-4 py-3">Remark</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rule.gradeScale.map((band, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-2.5 w-24">
                        <input
                          value={band.grade}
                          onChange={(e) => updateGradeBand(idx, 'grade', e.target.value)}
                          className="input-field py-1.5 font-bold"
                        />
                      </td>
                      <td className="px-4 py-2.5 w-28">
                        <input
                          type="number"
                          step="0.01"
                          value={band.minPercentage}
                          onChange={(e) => updateGradeBand(idx, 'minPercentage', e.target.value)}
                          className="input-field py-1.5"
                        />
                      </td>
                      <td className="px-4 py-2.5 w-28">
                        <input
                          type="number"
                          step="0.01"
                          value={band.maxPercentage}
                          onChange={(e) => updateGradeBand(idx, 'maxPercentage', e.target.value)}
                          className="input-field py-1.5"
                        />
                      </td>
                      <td className="px-4 py-2.5 w-24">
                        <input
                          type="number"
                          step="0.1"
                          value={band.gpa}
                          onChange={(e) => updateGradeBand(idx, 'gpa', e.target.value)}
                          className="input-field py-1.5"
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <input
                          value={band.remark}
                          onChange={(e) => updateGradeBand(idx, 'remark', e.target.value)}
                          className="input-field py-1.5"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 flex justify-end">
              <button type="submit" disabled={saving} className="btn-primary">
                <Save className="h-4 w-4" /> {saving ? 'Saving Policy...' : 'Save Grading Rules'}
              </button>
            </div>
          </div>
        </form>
  );
}

export default function SettingsPage() {
  return (
    <div>
      <PageHeader title="Settings" subtitle="Logo, name, contact details, and grading & promotion rules." />
      <ProfileForm />
      <GradingRules />
    </div>
  );
}
