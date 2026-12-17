import { useInstitute } from '../hooks';
import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Award, Percent, Sigma, FileText, Printer } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, Badge, LoadingSpinner, EmptyState, StatCard } from '../components/UI';

const EXAM_SETS = [
  { id: 'first', label: 'Monthly Exam 1 + Midterm' },
  { id: 'second', label: 'Monthly Exam 2 + Final' },
];

const ordinal = (n) => {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
};

export default function StudentResultsPage() {
  const institute = useInstitute();
  const { user, profile } = useAuth();
  const [terms, setTerms] = useState(null);
  const [termKey, setTermKey] = useState('');
  const [card, setCard] = useState('first');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api
      .get('/results/my-terms')
      .then((res) => {
        setTerms(res.data);
        if (res.data[0]) setTermKey(`${res.data[0].academicYearId}|${res.data[0].classId}`);
      })
      .catch((err) => {
        setTerms([]);
        toast.error(err.response?.data?.message || 'Failed to load your Mustawas');
      });
  }, []);

  useEffect(() => {
    if (!termKey) return undefined;
    const [academicYearId, classId] = termKey.split('|');
    let active = true;
    setData(null);
    setLoading(true);
    api
      .get('/results/my-result', { params: { academicYearId, classId, card } })
      .then((res) => active && setData(res.data))
      .catch((err) => toast.error(err.response?.data?.message || 'Failed to load your result'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [termKey, card]);

  if (!terms) return <LoadingSpinner />;

  const term = terms.find((t) => `${t.academicYearId}|${t.classId}` === termKey);
  const [typeA, typeB] = data?.types || [];
  const mark = (cell) => (cell?.entered ? `${cell.marks} / ${cell.max}` : 'Not available');

  return (
    <div>
      <PageHeader
        title="My Results"
        subtitle="Choose your Mustawa and examination to see your marks and position."
        actions={
          data?.subjects.length > 0 && (
            <button type="button" onClick={() => window.print()} className="btn-primary">
              <Printer className="h-4 w-4" /> Print / Save PDF
            </button>
          )
        }
      />

      <div className="card no-print mb-6 grid gap-4 p-5 sm:grid-cols-2">
        <div>
          <label className="label-text">Mustawa</label>
          <select value={termKey} onChange={(e) => setTermKey(e.target.value)} className="input-field">
            {terms.map((t) => (
              <option key={`${t.academicYearId}|${t.classId}`} value={`${t.academicYearId}|${t.classId}`}>
                {t.className} — {t.yearName}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label-text">Examination</label>
          <select value={card} onChange={(e) => setCard(e.target.value)} className="input-field">
            {EXAM_SETS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : !data || data.subjects.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No results yet"
          description="There are no examinations for this Mustawa and academic year yet."
        />
      ) : (
        <div className="print-container space-y-5">
          <div className="hidden print:block">
            <h2 className="text-lg font-bold">{institute.name} — {EXAM_SETS.find((s) => s.id === card).label}</h2>
            <p className="text-sm">
              {user?.fullName} ({profile?.studentId}) · {term?.className} · {term?.yearName}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              icon={Award}
              tone="indigo"
              label="Position"
              value={data.position ? ordinal(data.position) : '—'}
              subtext={data.position ? `Out of ${data.rankedCount} ranked student(s)` : 'Shown when all marks are entered'}
            />
            <StatCard
              icon={Percent}
              tone={data.status === 'FAIL' ? 'rose' : 'emerald'}
              label="Percentage"
              value={data.complete ? `${data.percentage}%` : '—'}
              subtext={data.complete ? `Grade ${data.grade} · ${data.status}` : 'Result incomplete'}
            />
            <StatCard
              icon={Sigma}
              label="Total Marks"
              value={data.complete ? `${data.totalObtained} / ${data.totalMax}` : '—'}
              subtext={`${data.subjects.length} subject(s)`}
            />
          </div>

          {!data.complete && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
              {data.missingCount} mark(s) are not available yet. Marks appear as soon as your teacher enters
              them.
            </div>
          )}

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Subject</th>
                    <th className="px-4 py-3">{data.typeLabels[0]}</th>
                    <th className="px-4 py-3">{data.typeLabels[1]}</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">%</th>
                    <th className="px-4 py-3">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.subjects.map((s) => (
                    <tr key={s.subjectId}>
                      <td className="px-5 py-3 font-semibold text-slate-900">{s.subjectName}</td>
                      <td className="px-4 py-3">{mark(s[typeA])}</td>
                      <td className="px-4 py-3">{mark(s[typeB])}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {s.complete ? `${s.combined} / ${s.combinedMax}` : '—'}
                      </td>
                      <td className="px-4 py-3 font-bold text-blue-900">{s.complete ? `${s.percentage}%` : '—'}</td>
                      <td className="px-4 py-3">
                        {s.complete ? (
                          <Badge tone={s.percentage >= data.passPercentage ? 'emerald' : 'rose'}>{s.grade}</Badge>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
