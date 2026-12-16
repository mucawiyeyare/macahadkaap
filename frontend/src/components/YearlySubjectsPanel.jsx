import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Plus, X, Copy } from 'lucide-react';
import api from '../services/api';
import { Badge, LoadingSpinner } from './UI';

// Configure which subjects are taught in each Mustawa, separately for each academic year.
export default function YearlySubjectsPanel({ classes, subjects, years }) {
  const [yearId, setYearId] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pick, setPick] = useState({});
  const [copyFrom, setCopyFrom] = useState('');

  useEffect(() => {
    if (!yearId && years.length) setYearId((years.find((y) => y.isCurrent) || years[0])._id);
  }, [years, yearId]);

  const load = useCallback(async () => {
    if (!yearId) return;
    setLoading(true);
    try {
      const { data } = await api.get('/class-subjects', { params: { academicYearId: yearId } });
      setItems(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load subject configuration.');
    } finally {
      setLoading(false);
    }
  }, [yearId]);

  useEffect(() => {
    load();
  }, [load]);

  const add = async (classId) => {
    const subject = pick[classId];
    if (!subject) return toast.error('Choose a subject first.');
    try {
      await api.post('/class-subjects', { academicYear: yearId, class: classId, subject });
      setPick({ ...pick, [classId]: '' });
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not assign subject.');
    }
  };

  const remove = async (id) => {
    try {
      await api.delete(`/class-subjects/${id}`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not remove subject.');
    }
  };

  const copy = async () => {
    if (!copyFrom) return toast.error('Choose a year to copy from.');
    try {
      const { data } = await api.post('/class-subjects/copy', { fromYear: copyFrom, toYear: yearId });
      toast.success(data.message);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Copy failed.');
    }
  };

  const sortedClasses = [...classes].sort((a, b) => a.level - b.level);

  return (
    <div>
      <div className="card mb-5 flex flex-wrap items-end gap-3 p-4">
        <div>
          <label className="label-text">Academic Year</label>
          <select value={yearId} onChange={(e) => setYearId(e.target.value)} className="input-field">
            {years.map((y) => (
              <option key={y._id} value={y._id}>
                {y.name}
                {y.isCurrent ? ' (active)' : ''}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label-text">Copy subjects from</label>
          <select value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)} className="input-field">
            <option value="">Select year…</option>
            {years
              .filter((y) => y._id !== yearId)
              .map((y) => (
                <option key={y._id} value={y._id}>
                  {y.name}
                </option>
              ))}
          </select>
        </div>
        <button type="button" onClick={copy} className="btn-secondary">
          <Copy className="h-4 w-4" /> Copy
        </button>
        <p className="text-xs text-slate-500">
          Each year keeps its own subject list. A new year automatically inherits the previous one.
        </p>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {sortedClasses.map((cls) => {
            const assigned = items.filter((i) => i.class?._id === cls._id);
            const assignedIds = new Set(assigned.map((i) => i.subject?._id));
            const available = subjects.filter((s) => s.isActive !== false && !assignedIds.has(s._id));
            return (
              <div key={cls._id} className="card p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-semibold text-slate-900">{cls.name}</h3>
                  <Badge tone="slate">{assigned.length} subjects</Badge>
                </div>
                <div className="mb-4 flex flex-wrap gap-2">
                  {assigned.length === 0 && (
                    <p className="text-xs text-slate-500">No subjects configured for this year.</p>
                  )}
                  {assigned.map((i) => (
                    <span
                      key={i._id}
                      className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-inset ring-blue-200"
                    >
                      {i.subject?.name}
                      <button type="button" onClick={() => remove(i._id)} aria-label="Remove subject">
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <select
                    value={pick[cls._id] || ''}
                    onChange={(e) => setPick({ ...pick, [cls._id]: e.target.value })}
                    className="input-field"
                  >
                    <option value="">Add subject…</option>
                    {available.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <button type="button" onClick={() => add(cls._id)} className="btn-primary">
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
