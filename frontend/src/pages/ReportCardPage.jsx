import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Printer, ArrowLeft, School, Award, CheckCircle2, XCircle, FileText } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, Badge, LoadingSpinner, EmptyState, formatDate } from '../components/UI';

export default function ReportCardPage() {
  const { studentId: paramStudentId } = useParams();
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const resolvedStudentId = paramStudentId || profile?._id;
  const [report, setReport] = useState(null);
  const [selectedTerm, setSelectedTerm] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchReport = useCallback(
    async (academicYearId, classId) => {
      if (!resolvedStudentId) return;
      setLoading(true);
      try {
        const { data } = await api.get(`/results/report-card/${resolvedStudentId}`, {
          params: {
            academicYearId: academicYearId || undefined,
            classId: classId || undefined,
          },
        });
        setReport(data);
        if (data.term?.academicYear?._id && data.term?.class?._id) {
          setSelectedTerm(`${data.term.academicYear._id}_${data.term.class._id}`);
        }
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load academic report card');
      } finally {
        setLoading(false);
      }
    },
    [resolvedStudentId]
  );

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleTermChange = (val) => {
    setSelectedTerm(val);
    const [yrId, clsId] = val.split('_');
    fetchReport(yrId, clsId);
  };

  if (loading) return <LoadingSpinner label="Generating official report card..." />;

  if (!report) {
    return (
      <EmptyState
        icon={FileText}
        title="Report card unavailable"
        description="No published academic results were found for this student."
      />
    );
  }

  return (
    <div>
      <PageHeader
        title="Official Academic Report Card"
        subtitle="Two result cards per student: First Assessment (Monthly 1 + Midterm) and Second Assessment (Monthly 2 + Final), each out of 100%."
        actions={
          <>
            {user?.role !== 'student' && (
              <button type="button" onClick={() => navigate(-1)} className="btn-secondary">
                <ArrowLeft className="h-4 w-4" /> Back
              </button>
            )}
            {report.availableTerms?.length > 1 && (
              <select
                value={selectedTerm}
                onChange={(e) => handleTermChange(e.target.value)}
                className="input-field w-56"
              >
                {report.availableTerms.map((t) => (
                  <option
                    key={`${t.academicYearId}_${t.classId}`}
                    value={`${t.academicYearId}_${t.classId}`}
                  >
                    {t.academicYearName} — {t.className}
                  </option>
                ))}
              </select>
            )}
            {(report.promotion?.outcome === 'graduated' ||
              report.student?.status === 'graduated') && (
              <button
                type="button"
                onClick={() =>
                  navigate(
                    user?.role === 'student' ? '/certificate' : `/certificate/${report.student._id}`
                  )
                }
                className="btn-success"
              >
                <Award className="h-4 w-4" /> Graduation Certificate
              </button>
            )}
            <button type="button" onClick={() => window.print()} className="btn-primary">
              <Printer className="h-4 w-4" /> Print / Save PDF
            </button>
          </>
        }
      />

      {report.cards?.length ? (
        <div className="space-y-6">
          {report.cards.map((card, idx) => (
            <CardSheet key={card.key} card={card} report={report} showFooter={idx === report.cards.length - 1} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={FileText}
          title="No result cards yet"
          description="Result cards appear once examinations are scheduled for this Mustawa and academic year."
        />
      )}
    </div>
  );
}

const cellText = (c) => (c?.entered ? `${c.marks} / ${c.max}` : null);

function MarksCell({ cell }) {
  const t = cellText(cell);
  return t ? (
    <span>{t}</span>
  ) : (
    <span className="inline-flex rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800">
      {cell?.scheduled === false ? 'No exam' : 'Not entered'}
    </span>
  );
}

// One official result card: two examinations combined into a single 100% assessment.
function CardSheet({ card, report, showFooter }) {
  const [typeA, typeB] = card.types;
  const [labelA, labelB] = card.typeLabels;
  const status = card.status;

  return (
    <div className="print-container mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-8 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-blue-900 pb-5">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-900 text-white">
            <School className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-blue-950">{report.institute.name}</h1>
            <p className="text-xs font-medium text-slate-600">{report.institute.tagline}</p>
            <p className="text-[11px] text-slate-500">
              {report.institute.address} · {report.institute.email}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="rounded-lg bg-blue-900 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
            {card.title} Result Card
          </p>
          <p className="mt-1.5 text-xs font-semibold text-slate-700">
            Academic Year: {report.term.academicYear?.name}
          </p>
          <p className="text-[11px] text-slate-500">Issued: {formatDate(report.generatedAt)}</p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4 rounded-xl border border-blue-100 bg-blue-50/40 p-4 text-xs sm:grid-cols-4">
        <div>
          <p className="font-semibold uppercase text-slate-500">Student Name</p>
          <p className="mt-0.5 text-sm font-bold text-slate-900">{report.student.fullName}</p>
        </div>
        <div>
          <p className="font-semibold uppercase text-slate-500">Student ID</p>
          <p className="mt-0.5 font-mono text-sm font-bold text-blue-800">{report.student.studentId}</p>
        </div>
        <div>
          <p className="font-semibold uppercase text-slate-500">Mustawa</p>
          <p className="mt-0.5 text-sm font-bold text-slate-900">{report.term.class?.name}</p>
        </div>
        <div>
          <p className="font-semibold uppercase text-slate-500">Guardian</p>
          <p className="mt-0.5 text-sm font-semibold text-slate-800">{report.student.guardianName}</p>
        </div>
      </div>

      <p className="mt-5 text-sm font-bold text-blue-950">
        {card.title}: {labelA} + {labelB} = 100%
      </p>

      {status === 'INCOMPLETE' && (
        <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <strong>Incomplete — result not yet calculated.</strong> This card's total is produced only when
          every subject has both marks entered. Missing: {card.missing.length} mark(s).
        </div>
      )}

      <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="border-b border-slate-200 bg-blue-950 text-white">
            <tr>
              <th className="px-3 py-2.5 font-semibold">Subject</th>
              <th className="px-2.5 py-2.5 text-center font-semibold">{labelA}</th>
              <th className="px-2.5 py-2.5 text-center font-semibold">{labelB}</th>
              <th className="px-2.5 py-2.5 text-center font-semibold">Combined</th>
              <th className="px-2.5 py-2.5 text-center font-semibold">%</th>
              <th className="px-2.5 py-2.5 text-center font-semibold">Grade</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {card.subjects.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No examinations scheduled for this card yet.
                </td>
              </tr>
            ) : (
              card.subjects.map((sub) => (
                <tr key={sub.subjectId} className={sub.complete ? '' : 'bg-amber-50/40'}>
                  <td className="px-3 py-2.5">
                    <p className="font-semibold text-slate-900">{sub.subjectName}</p>
                    <p className="font-mono text-[11px] text-slate-400">{sub.subjectCode}</p>
                  </td>
                  <td className="px-2.5 py-2.5 text-center whitespace-nowrap">
                    <MarksCell cell={sub[typeA]} />
                  </td>
                  <td className="px-2.5 py-2.5 text-center whitespace-nowrap">
                    <MarksCell cell={sub[typeB]} />
                  </td>
                  <td className="px-2.5 py-2.5 text-center whitespace-nowrap font-semibold text-slate-900">
                    {sub.complete ? `${sub.combined} / ${sub.combinedMax}` : '—'}
                  </td>
                  <td className="px-2.5 py-2.5 text-center whitespace-nowrap font-bold text-blue-900">
                    {sub.complete ? `${sub.percentage}%` : '—'}
                  </td>
                  <td className="px-2.5 py-2.5 text-center">
                    {sub.complete ? (
                      <Badge tone={sub.percentage >= report.summary.passThreshold ? 'emerald' : 'rose'}>
                        {sub.grade}
                      </Badge>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {card.subjects.length > 0 && (
            <tfoot className="border-t-2 border-blue-900 bg-blue-50/60 font-bold text-slate-900">
              <tr>
                <td className="px-3 py-2.5" colSpan={3}>
                  CARD TOTAL
                </td>
                <td className="px-2.5 py-2.5 text-center whitespace-nowrap">
                  {card.complete ? `${card.totalObtained} / ${card.totalMax}` : 'Incomplete'}
                </td>
                <td className="px-2.5 py-2.5 text-center whitespace-nowrap text-blue-900">
                  {card.complete ? `${card.percentage}%` : '—'}
                </td>
                <td className="px-2.5 py-2.5 text-center">{card.complete ? card.grade : '—'}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <p className="text-xs font-semibold uppercase text-slate-500">Result</p>
        {status === 'INCOMPLETE' ? (
          <Badge tone="amber">INCOMPLETE — awaiting marks</Badge>
        ) : status === 'NO_EXAMS' ? (
          <Badge tone="slate">NO EXAMS SCHEDULED</Badge>
        ) : status === 'PASS' ? (
          <Badge tone="emerald">
            <CheckCircle2 className="h-3.5 w-3.5" /> PASS (≥{report.summary.passThreshold}%)
          </Badge>
        ) : (
          <Badge tone="rose">
            <XCircle className="h-3.5 w-3.5" /> FAIL (&lt;{report.summary.passThreshold}%)
          </Badge>
        )}
      </div>

      {showFooter && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-4">
            <p className="text-xs font-semibold uppercase text-slate-500">Attendance Summary</p>
            <p className="mt-1.5 text-xl font-bold text-blue-900">{report.attendance.rate}%</p>
            <p className="mt-1 text-xs text-slate-500">
              Present: {report.attendance.present} · Late: {report.attendance.late} · Absent:{' '}
              {report.attendance.absent}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 p-4">
            <p className="text-xs font-semibold uppercase text-slate-500">Promotion Decision</p>
            {report.promotion ? (
              <div className="mt-1.5">
                <Badge
                  tone={
                    report.promotion.outcome === 'promoted'
                      ? 'emerald'
                      : report.promotion.outcome === 'graduated'
                      ? 'indigo'
                      : 'rose'
                  }
                >
                  <Award className="h-3.5 w-3.5" />
                  {report.promotion.outcome === 'promoted'
                    ? `Promoted to ${report.promotion.toClass?.name}`
                    : report.promotion.outcome === 'graduated'
                    ? 'Graduate — Certificate Ready'
                    : `Retained in ${report.promotion.fromClass?.name}`}
                </Badge>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Evaluated {formatDate(report.promotion.executedAt)}
                </p>
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                Determined automatically once every Final mark is entered.
              </p>
            )}
          </div>
        </div>
      )}

      <div className="mt-6 rounded-xl bg-slate-50 p-3.5">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Institute Grading Scale
        </p>
        <div className="flex flex-wrap gap-2 text-[11px] text-slate-600">
          {(report.gradeScale || []).map((g) => (
            <span key={g.grade} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium">
              <strong>{g.grade}</strong>: {g.minPercentage}–{g.maxPercentage}% ({g.remark})
            </span>
          ))}
        </div>
      </div>

      <div className="mt-10 grid grid-cols-3 gap-3 sm:gap-8 pt-6 text-center text-xs text-slate-600">
        {['Mustawa Teacher', 'Academic Registrar', 'Institute Director'].map((t) => (
          <div key={t}>
            <div className="mx-auto mb-2 w-full max-w-[10rem] border-b border-slate-400" />
            <p className="font-semibold text-slate-800">{t}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
