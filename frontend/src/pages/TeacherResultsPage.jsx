import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  FileText,
  Save,
  GraduationCap,
  Lock,
  Edit3,
  AlertTriangle,
  CheckCircle2,
  CalendarRange,
  ClipboardList,
} from 'lucide-react';
import api from '../services/api';
import { LoadingSpinner, EmptyState } from '../components/UI';

const EXAM_TYPE_OPTIONS = [
  { key: 'monthly1', label: 'Bileedka 1aad (Monthly 1)' },
  { key: 'midterm', label: 'Imtixaanka Dhexe (Midterm)' },
  { key: 'monthly2', label: 'Bileedka 2aad (Monthly 2)' },
  { key: 'final', label: 'Imtixaanka Fiinaalaha (Final)' },
];

export default function TeacherResultsPage() {
  const [searchParams] = useSearchParams();
  const initialExamId = searchParams.get('examId') || '';

  const [exams, setExams] = useState([]);
  const [years, setYears] = useState([]);
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [loading, setLoading] = useState(true);

  // Matrix state: subjects = [{ exam, maxMarks, isPublished, subjectName }], students = [{ studentId, studentCode, fullName }]
  const [subjectColumns, setSubjectColumns] = useState([]);
  const [students, setStudents] = useState([]);
  // marksMap: { [studentId]: { [examId]: string } }
  const [marksMap, setMarksMap] = useState({});
  const [originalMap, setOriginalMap] = useState({});
  const [loadingMatrix, setLoadingMatrix] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editReason, setEditReason] = useState('');

  const fetchInitial = useCallback(async () => {
    try {
      const [eRes, yRes] = await Promise.all([api.get('/exams'), api.get('/academic-years')]);
      const examList = eRes.data || [];
      const yearList = yRes.data || [];
      setExams(examList);
      setYears(yearList);

      const preset = initialExamId ? examList.find((e) => e._id === initialExamId) : null;
      const currentYear = yearList.find((y) => y.isCurrent) || yearList[0];

      const initYear = preset
        ? String(preset.academicYear?._id || preset.academicYear)
        : currentYear
        ? String(currentYear._id)
        : '';
      setSelectedYear(initYear);

      const yearScoped = examList.filter(
        (e) => !initYear || String(e.academicYear?._id || e.academicYear) === initYear
      );
      const firstExam = preset || yearScoped.find((e) => !e.isPublished) || yearScoped[0] || examList[0];
      if (firstExam) {
        setSelectedClass(String(firstExam.class?._id || firstExam.class));
        setSelectedType(firstExam.type);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Xogta imtixaannada lama soo rari karin');
    } finally {
      setLoading(false);
    }
  }, [initialExamId]);

  useEffect(() => {
    fetchInitial();
  }, [fetchInitial]);

  // Available classes for selected year
  const availableClasses = useMemo(() => {
    const map = new Map();
    exams.forEach((e) => {
      const yId = String(e.academicYear?._id || e.academicYear || '');
      if (selectedYear && yId !== selectedYear) return;
      const cId = String(e.class?._id || e.class || '');
      if (cId && !map.has(cId)) {
        map.set(cId, { _id: cId, name: e.class?.name || 'Mustawa', level: e.class?.level || 0 });
      }
    });
    return [...map.values()].sort((a, b) => a.level - b.level);
  }, [exams, selectedYear]);

  // Keep selectedClass valid when year changes
  useEffect(() => {
    if (loading || availableClasses.length === 0) return;
    if (!availableClasses.some((c) => c._id === selectedClass)) {
      setSelectedClass(availableClasses[0]._id);
    }
  }, [availableClasses, selectedClass, loading]);

  // Exams matching (selectedYear, selectedClass, selectedType) -> one column per subject!
  const matchingExams = useMemo(() => {
    return exams
      .filter((e) => {
        const yId = String(e.academicYear?._id || e.academicYear || '');
        const cId = String(e.class?._id || e.class || '');
        if (selectedYear && yId !== selectedYear) return false;
        if (selectedClass && cId !== selectedClass) return false;
        if (selectedType && e.type !== selectedType) return false;
        return true;
      })
      .sort((a, b) => (a.subject?.name || '').localeCompare(b.subject?.name || ''));
  }, [exams, selectedYear, selectedClass, selectedType]);

  // Load entry sheets for all matching subject exams in parallel
  const loadMatrix = useCallback(async () => {
    if (matchingExams.length === 0) {
      setSubjectColumns([]);
      setStudents([]);
      setMarksMap({});
      setOriginalMap({});
      return;
    }

    setLoadingMatrix(true);
    setEditReason('');
    try {
      const responses = await Promise.all(
        matchingExams.map((ex) => api.get(`/results/exam/${ex._id}/entry-sheet`).then((r) => r.data))
      );

      const cols = responses.map((res) => ({
        examId: res.exam._id,
        subjectName: res.exam.subject?.name || 'Maaddo',
        subjectCode: res.exam.subject?.code || '',
        maxMarks: res.exam.maxMarks,
        isPublished: Boolean(res.exam.isPublished),
      }));

      const studentMap = new Map();
      const nextMarks = {};
      const nextOrig = {};

      responses.forEach((res) => {
        const exId = res.exam._id;
        (res.rows || []).forEach((row) => {
          const sId = String(row.studentId);
          if (!studentMap.has(sId)) {
            studentMap.set(sId, {
              studentId: sId,
              studentCode: row.studentCode,
              fullName: row.fullName,
            });
          }
          if (!nextMarks[sId]) nextMarks[sId] = {};
          if (!nextOrig[sId]) nextOrig[sId] = {};
          const val =
            row.marksObtained !== '' && row.marksObtained !== null && row.marksObtained !== undefined
              ? String(row.marksObtained)
              : '';
          nextMarks[sId][exId] = val;
          if (val !== '') {
            nextOrig[sId][exId] = val;
          }
        });
      });

      const sortedStudents = [...studentMap.values()].sort((a, b) =>
        String(a.studentCode || '').localeCompare(String(b.studentCode || ''))
      );

      setSubjectColumns(cols);
      setStudents(sortedStudents);
      setMarksMap(nextMarks);
      setOriginalMap(nextOrig);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Xogta ardayda lama soo rari karin');
    } finally {
      setLoadingMatrix(false);
    }
  }, [matchingExams]);

  useEffect(() => {
    if (!loading) loadMatrix();
  }, [loading, loadMatrix]);

  const handleCellChange = (studentId, examId, value, maxMarks) => {
    if (value !== '') {
      const num = Number(value);
      if (num < 0) return;
      if (num > maxMarks) {
        toast.error(`Dhibcuhu kama badnaan karaan ${maxMarks}!`, { id: 'max-marks-guard' });
        return;
      }
    }
    setMarksMap((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || {}),
        [examId]: value,
      },
    }));
  };

  // Count how many previously-saved marks were modified across all subjects
  const modifiedCellsCount = useMemo(() => {
    let count = 0;
    for (const s of students) {
      for (const col of subjectColumns) {
        const orig = originalMap[s.studentId]?.[col.examId];
        const curr = marksMap[s.studentId]?.[col.examId] ?? '';
        if (orig !== undefined && curr !== '' && curr !== orig) {
          count += 1;
        }
      }
    }
    return count;
  }, [students, subjectColumns, originalMap, marksMap]);

  const allPublished = subjectColumns.length > 0 && subjectColumns.every((c) => c.isPublished);
  const totalPossibleMarks = subjectColumns.reduce((sum, c) => sum + (Number(c.maxMarks) || 0), 0);

  const handleSaveAll = async (e) => {
    e.preventDefault();
    if (subjectColumns.length === 0 || students.length === 0) return;

    if (modifiedCellsCount > 0 && editReason.trim().length < 3) {
      toast.error('Fadlan qor sababta aad u beddeshay dhibcaha ardayda');
      return;
    }

    setSaving(true);
    try {
      let savedExams = 0;
      for (const col of subjectColumns) {
        if (col.isPublished) continue;
        const entries = [];
        let colHasEdit = false;

        for (const s of students) {
          const val = marksMap[s.studentId]?.[col.examId];
          if (val === '' || val === null || val === undefined) continue;
          const num = Number(val);
          if (Number.isNaN(num) || num < 0 || num > col.maxMarks) {
            toast.error(`${s.fullName} — ${col.subjectName}: dhibcuhu waa inay u dhexeeyaan 0 iyo ${col.maxMarks}`);
            setSaving(false);
            return;
          }
          const orig = originalMap[s.studentId]?.[col.examId];
          if (orig !== undefined && String(num) !== orig) colHasEdit = true;
          entries.push({ studentId: s.studentId, marksObtained: num });
        }

        if (entries.length > 0) {
          await api.post(`/results/exam/${col.examId}/bulk`, {
            entries,
            editReason: colHasEdit ? editReason.trim() : '',
          });
          savedExams += 1;
        }
      }

      if (savedExams === 0) {
        toast.error('Fadlan geli ugu yaraan hal arday dhibcihiisa');
      } else {
        toast.success(`Dhibcaha ${savedExams} maaddo si guul leh ayaa loo kaydiyay!`);
        await loadMatrix();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Dhibcaha lama kaydin karin');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card sm:px-6">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-glow">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
              Buuxinta Natiijooyinka (Results &amp; Marks)
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Dooro sanadka, fasalka, iyo nooca imtixaanka — kadib hal shax ka buuxi dhammaan maaddooyinkaaga.
            </p>
          </div>
        </div>
        {allPublished && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
            <Lock className="h-3.5 w-3.5" /> La Daabacay (Published — Read Only)
          </span>
        )}
      </div>

      {/* 3-Column Filter Bar: Academic Year, Mustawa, Exam Type */}
      <div className="grid gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card sm:grid-cols-3">
        <div>
          <label className="label-text flex items-center gap-1.5">
            <CalendarRange className="h-3.5 w-3.5 text-blue-600" /> Academic Year
          </label>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="input-field"
          >
            {years.map((y) => (
              <option key={y._id} value={y._id}>
                {y.name} {y.isCurrent ? '(Hadda)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label-text flex items-center gap-1.5">
            <GraduationCap className="h-3.5 w-3.5 text-blue-600" /> Fasalka (Mustawa)
          </label>
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="input-field font-semibold"
          >
            {availableClasses.length === 0 && <option value="">Fasal ma jiro</option>}
            {availableClasses.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label-text flex items-center gap-1.5">
            <ClipboardList className="h-3.5 w-3.5 text-blue-600" /> Nooca Imtixaanka (Exam Type)
          </label>
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="input-field font-semibold"
          >
            {EXAM_TYPE_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Edit Reason Banner when modifying previously saved marks */}
      {!allPublished && modifiedCellsCount > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/80 p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="flex-1">
              <p className="text-sm font-bold text-amber-900">
                Waxaad wax ka beddeshay {modifiedCellsCount} dhibcood — Sababta waa waajib!
              </p>
              <p className="mt-0.5 text-xs text-amber-700">
                Maamulka (Admin) wuxuu arki doonaa isbeddelka la sameeyay iyo sababta aad qortay.
              </p>
              <input
                type="text"
                required
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder="Qor sababta isbeddelka (tusaale: Dib-u-saxid warqadda imtixaanka)..."
                className="input-field mt-3 border-amber-300 bg-white focus:border-amber-500"
              />
            </div>
          </div>
        </div>
      )}

      {/* Multi-Subject Marks Matrix Table */}
      {loading || loadingMatrix ? (
        <LoadingSpinner label="Waa la soo rarayaa ardayda iyo maaddooyinka..." />
      ) : subjectColumns.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Imtixaan furan ma jiro doorashadan"
          description="Dooro fasal kale ama nooc imtixaan kale si aad u buuxiso dhibcaha maaddooyinkaaga."
        />
      ) : (
        <form onSubmit={handleSaveAll} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">#</th>
                  <th className="min-w-[190px] px-4 py-3.5">Ardayga</th>
                  {subjectColumns.map((col) => (
                    <th key={col.examId} className="min-w-[115px] px-3 py-3.5 text-center">
                      <div className="flex flex-col items-center">
                        <span className="text-slate-700">{col.subjectName}</span>
                        <span className="mt-0.5 text-[10px] font-semibold text-blue-600">
                          (0 – {col.maxMarks}){col.isPublished ? ' 🔒' : ''}
                        </span>
                      </div>
                    </th>
                  ))}
                  <th className="min-w-[110px] px-4 py-3.5 text-center">
                    Dhibcaha (0 – {totalPossibleMarks})
                  </th>
                  <th className="min-w-[100px] px-4 py-3.5 text-center">Boqolkiiba (%)</th>
                  <th className="min-w-[115px] px-4 py-3.5 text-center">Xaaladda</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s, idx) => {
                  let sumObtained = 0;
                  let sumMax = 0;
                  let filledCount = 0;
                  let rowEdited = false;
                  let rowHadSaved = false;

                  subjectColumns.forEach((col) => {
                    const val = marksMap[s.studentId]?.[col.examId] ?? '';
                    const orig = originalMap[s.studentId]?.[col.examId];
                    if (orig !== undefined) rowHadSaved = true;
                    if (orig !== undefined && val !== '' && val !== orig) rowEdited = true;
                    if (val !== '' && !Number.isNaN(Number(val))) {
                      sumObtained += Number(val);
                      sumMax += Number(col.maxMarks) || 0;
                      filledCount += 1;
                    }
                  });

                  const pct = sumMax > 0 ? ((sumObtained / sumMax) * 100).toFixed(1) : null;

                  return (
                    <tr key={s.studentId} className={rowEdited ? 'bg-amber-50/40' : 'hover:bg-slate-50/70'}>
                      <td className="px-4 py-3 text-slate-400">{idx + 1}</td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">{s.fullName}</p>
                        <p className="font-mono text-[11px] text-slate-400">{s.studentCode}</p>
                      </td>

                      {subjectColumns.map((col) => {
                        const val = marksMap[s.studentId]?.[col.examId] ?? '';
                        const orig = originalMap[s.studentId]?.[col.examId];
                        const isCellEdited = orig !== undefined && val !== '' && val !== orig;
                        return (
                          <td key={col.examId} className="px-3 py-3 text-center">
                            <input
                              type="number"
                              min="0"
                              max={col.maxMarks}
                              step="0.5"
                              disabled={col.isPublished}
                              value={val}
                              onChange={(e) => handleCellChange(s.studentId, col.examId, e.target.value, col.maxMarks)}
                              placeholder="—"
                              className={`input-field mx-auto w-20 px-2 py-1.5 text-center font-bold ${
                                isCellEdited ? 'border-amber-400 bg-amber-50/60 text-amber-800' : 'text-slate-900'
                              }`}
                            />
                            {isCellEdited && (
                              <p className="mt-0.5 text-[10px] font-semibold text-amber-700">Hore: {orig}</p>
                            )}
                          </td>
                        );
                      })}

                      <td className="px-4 py-3 text-center font-extrabold text-slate-900">
                        {filledCount > 0 ? `${sumObtained} / ${sumMax}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-center font-bold text-blue-700">
                        {pct !== null ? `${pct}%` : '—'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {rowEdited ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                            <Edit3 className="h-3 w-3" /> La Beddelay
                          </span>
                        ) : rowHadSaved && filledCount === subjectColumns.length ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" /> Dhammaystiran
                          </span>
                        ) : rowHadSaved ? (
                          <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                            Qayb La Kaydiyay
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-500">
                            Sugaya
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {students.length === 0 && (
                  <tr>
                    <td colSpan={subjectColumns.length + 5} className="px-5 py-10 text-center text-slate-400">
                      Arday lagama helin fasalkan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {!allPublished && students.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-4">
              <p className="text-xs text-slate-500">
                Ardayda: <strong className="text-slate-800">{students.length}</strong> • Maaddooyinka:{' '}
                <strong className="text-slate-800">{subjectColumns.length}</strong>
                {modifiedCellsCount > 0 && (
                  <span className="ml-2 font-semibold text-amber-700">• {modifiedCellsCount} dhibcood la beddelay</span>
                )}
              </p>
              <button type="submit" disabled={saving} className="btn-primary">
                <Save className="h-4 w-4" />
                {saving
                  ? 'Waa la kaydinayaa...'
                  : modifiedCellsCount > 0
                  ? 'Kaydi Isbeddelka & Sababta'
                  : 'Kaydi Dhammaan Dhibcaha'}
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
