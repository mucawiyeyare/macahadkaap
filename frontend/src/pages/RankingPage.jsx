import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { FileText, Printer } from 'lucide-react';
import api from '../services/api';
import { PageHeader, Badge, LoadingSpinner, EmptyState } from '../components/UI';

const EXAM_SETS = [
  { id: 'all', label: 'Overall (all four exams)' },
  { id: 'first', label: 'Monthly Exam 1 + Midterm' },
  { id: 'second', label: 'Monthly Exam 2 + Final' },
];
const statusTone = { PASS: 'emerald', FAIL: 'rose', INCOMPLETE: 'amber' };

export default function RankingPage() {
  const [years, setYears] = useState([]);
  const [classes, setClasses] = useState([]);
  const [yearId, setYearId] = useState('');
  const [classId, setClassId] = useState('');
  const [card, setCard] = useState('all');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/academic-years'), api.get('/classes')])
      .then(([y, c]) => {
        setYears(y.data);
        setClasses([...c.data].sort((a, b) => a.level - b.level));
        setYearId((y.data.find((x) => x.isCurrent) || y.data[0])?._id || '');
      })
      .catch(() => toast.error('Failed to load filters'));
  }, []);

  useEffect(() => {
    setData(null);
    if (!yearId || !classId) return undefined;
    let active = true;
    setLoading(true);
    api
      .get('/results/ranking', { params: { academicYearId: yearId, classId, card } })
      .then((res) => active && setData(res.data))
      .catch((err) => toast.error(err.response?.data?.message || 'Failed to load results'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [yearId, classId, card]);

  const hasRows = data?.rows.length > 0;
  const heading = [
    EXAM_SETS.find((s) => s.id === card).label,
    years.find((y) => y._id === yearId)?.name,
    classes.find((c) => c._id === classId)?.name,
  ]
    .filter(Boolean)
    .join(' · ');

  const select = (label, value, onChange, items, placeholder) => (
    <div>
      <label className="label-text">{label}</label>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="input-field">
        {placeholder && <option value="">{placeholder}</option>}
        {items.map((o) => (
          <option key={o._id || o.id} value={o._id || o.id}>
            {o.name || o.label}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div>
      <PageHeader
        title="View Results"
        subtitle="Choose a Mustawa to see its students ranked by grade."
        actions={
          hasRows && (
            <button type="button" onClick={() => window.print()} className="btn-primary">
              <Printer className="h-4 w-4" /> Print
            </button>
          )
        }
      />

      <div className="card no-print mb-6 grid gap-4 p-5 sm:grid-cols-3">
        {select('Academic Year', yearId, setYearId, years, 'Select year…')}
        {select('Mustawa', classId, setClassId, classes, 'Select Mustawa…')}
        {select('Examination', card, setCard, EXAM_SETS)}
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : !data ? (
        <EmptyState icon={FileText} title="Select a Mustawa" description="The ranked list appears here." />
      ) : !hasRows ? (
        <EmptyState icon={FileText} title="No students" description="No students belong to this Mustawa for that year." />
      ) : (
        <div className="card print-container overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-bold text-blue-950">MachadKaab Institute — Result Ranking</h2>
            <p className="mt-0.5 text-xs text-slate-600">{heading}</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Position</th>
                  <th className="px-4 py-3">Student ID</th>
                  <th className="px-4 py-3">Student Name</th>
                  {data.subjects.map((s) => (
                    <th key={s._id} className="px-4 py-3 text-right">
                      {s.name}
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">%</th>
                  <th className="px-4 py-3">Grade</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.rows.map((r) => (
                  <tr key={r._id}>
                    <td className="px-4 py-2.5 text-lg font-extrabold text-blue-900">{r.position ?? '—'}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-blue-700">{r.studentId}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{r.fullName}</td>
                    {data.subjects.map((s) => (
                      <td key={s._id} className="px-4 py-2.5 text-right">
                        {r.scores[s._id] ?? '—'}
                      </td>
                    ))}
                    <td className="px-4 py-2.5 text-right font-bold text-slate-900">
                      {r.total === null ? '—' : `${r.total} / ${r.max}`}
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold text-blue-900">
                      {r.percentage === null ? '—' : `${r.percentage}%`}
                    </td>
                    <td className="px-4 py-2.5 font-bold">{r.grade ?? '—'}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone={statusTone[r.status]}>{r.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
