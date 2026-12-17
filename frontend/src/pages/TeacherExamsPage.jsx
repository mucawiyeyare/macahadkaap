import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ClipboardCheck,
  Calendar,
  BookOpen,
  GraduationCap,
  Lock,
  ArrowRight,
  CalendarRange,
} from 'lucide-react';
import api from '../services/api';
import { LoadingSpinner, EmptyState, formatDate } from '../components/UI';

const EXAM_TYPE_LABELS = {
  monthly1: 'Bileedka 1aad (Monthly 1)',
  midterm: 'Imtixaanka Dhexe (Midterm)',
  monthly2: 'Bileedka 2aad (Monthly 2)',
  final: 'Imtixaanka Fiinaalaha (Final)',
};

const TYPE_FILTERS = [
  { key: 'all', label: 'Dhammaan' },
  { key: 'monthly1', label: 'Bileed 1' },
  { key: 'midterm', label: 'Midterm' },
  { key: 'monthly2', label: 'Bileed 2' },
  { key: 'final', label: 'Final' },
];

export default function TeacherExamsPage() {
  const navigate = useNavigate();
  const [exams, setExams] = useState([]);
  const [years, setYears] = useState([]);
  const [selectedYear, setSelectedYear] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [eRes, yRes] = await Promise.all([api.get('/exams'), api.get('/academic-years')]);
      const yearList = yRes.data || [];
      setYears(yearList);
      setExams(eRes.data || []);
      const current = yearList.find((y) => y.isCurrent);
      if (current) setSelectedYear(current._id);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Imtixaannada lama soo rari karin');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredExams = useMemo(() => {
    return exams.filter((e) => {
      const yearId = e.academicYear?._id || e.academicYear;
      if (selectedYear !== 'all' && String(yearId) !== String(selectedYear)) return false;
      if (typeFilter !== 'all' && e.type !== typeFilter) return false;
      return true;
    });
  }, [exams, selectedYear, typeFilter]);

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card sm:px-6">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-glow">
            <ClipboardCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
              Imtixaannada (Exams)
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Eeg jadwalka imtixaannada maamulku dejiyay iyo sanad-dugsiyeedka (Academic Year).
            </p>
          </div>
        </div>

        {/* Academic Year Selector */}
        <div className="flex items-center gap-2">
          <CalendarRange className="h-4 w-4 text-blue-600" />
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="input-field w-48 py-2 text-xs font-bold"
          >
            <option value="all">Dhammaan Sanadaha</option>
            {years.map((y) => (
              <option key={y._id} value={y._id}>
                {y.name} {y.isCurrent ? '(Hadda)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Exam Type Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-1.5">
          {TYPE_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setTypeFilter(f.key)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                typeFilter === f.key
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="rounded-xl bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
          Wadarta: {filteredExams.length} imtixaan
        </span>
      </div>

      {loading ? (
        <LoadingSpinner label="Waa la soo rarayaa imtixaannada..." />
      ) : filteredExams.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Imtixaan lagama helin sanadkan"
          description="Dooro sanad-dugsiyeed kale ama sug inta maamulku ka dejinayo imtixaannada."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredExams.map((exam) => (
            <div
              key={exam._id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card transition hover:border-blue-200 hover:shadow-card-hover"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 ring-1 ring-blue-200/80">
                    {EXAM_TYPE_LABELS[exam.type] || exam.type}
                  </span>
                  {exam.isPublished ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                      <Lock className="h-3 w-3" /> Published
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                      • Furan (Open)
                    </span>
                  )}
                </div>

                <h3 className="mt-3 text-base font-extrabold text-slate-900">{exam.title}</h3>

                <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <p className="flex items-center gap-2">
                    <CalendarRange className="h-3.5 w-3.5 text-blue-600" />
                    <span>
                      Sanadka: <strong className="text-slate-800">{exam.academicYear?.name || '—'}</strong>
                    </span>
                  </p>
                  <p className="flex items-center gap-2">
                    <GraduationCap className="h-3.5 w-3.5 text-blue-600" />
                    <span className="font-semibold text-slate-800">{exam.class?.name}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <BookOpen className="h-3.5 w-3.5 text-blue-600" />
                    <span>{exam.subject?.name}</span>
                  </p>
                  <p className="flex items-center gap-2 text-slate-500">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    <span>
                      {formatDate(exam.examDate)} • Max Marks: <strong>{exam.maxMarks}</strong>
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5">
                <span className="text-xs font-semibold text-slate-500">
                  Dhibco la geliyay: <strong className="text-slate-900">{exam.resultsEntered || 0}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => navigate(`/teacher/results?examId=${exam._id}`)}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
                >
                  {exam.isPublished ? 'Eeg Results' : 'Buuxi Marks'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
