import { useInstitute } from '../hooks';
import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Printer, Download, FileText, Save } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, Badge, LoadingSpinner, EmptyState } from '../components/UI';

const CARD_TITLES = { first: 'Monthly Exam 1 + Midterm', second: 'Monthly Exam 2 + Final' };
const statusTone = { PASS: 'emerald', FAIL: 'rose', INCOMPLETE: 'amber' };

// Quote every cell and neutralise spreadsheet formulas in text such as names.
const csvCell = (value) => {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

const ALL = 'all';
const isInvalid = (value, max) => value !== '' && !(Number(value) >= 0 && Number(value) <= max);

export default function ResultEntryPage({ card }) {
  const institute = useInstitute();
  const { user } = useAuth();
  const [params] = useSearchParams();
  const title = CARD_TITLES[card];

  const [years, setYears] = useState([]);
  const [options, setOptions] = useState([]);
  const [yearId, setYearId] = useState(params.get('year') || '');
  const [classId, setClassId] = useState(params.get('mustawa') || '');
  const [subjectId, setSubjectId] = useState(params.get('subject') || ALL);
  const [activeExamIdx, setActiveExamIdx] = useState(0); // 0 = Monthly, 1 = Midterm/Final
  const [sheets, setSheets] = useState(null); // one per subject shown
  const [values, setValues] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/academic-years')
      .then((res) => {
        setYears(res.data);
        setYearId((id) => id || (res.data.find((y) => y.isCurrent) || res.data[0])?._id || '');
      })
      .catch(() => toast.error('Failed to load academic years'));
  }, []);

  useEffect(() => {
    if (!yearId) return undefined;
    let active = true;
    api
      .get('/results/entry-options', { params: { academicYearId: yearId } })
      .then((res) => active && setOptions(res.data))
      .catch(() => toast.error('Failed to load Mustawas and subjects'));
    return () => {
      active = false;
    };
  }, [yearId]);

  const subjects = options.find((o) => o._id === classId)?.subjects || [];
  const wanted = subjectId === ALL ? subjects : subjects.filter((s) => s._id === subjectId);
  const wantedIds = wanted.map((s) => s._id).join(',');

  const fetchSheets = useCallback(async () => {
    const list = await Promise.all(
      wantedIds.split(',').map(async (id) => {
        const res = await api.get('/results/combined', {
          params: { card, academicYearId: yearId, classId, subjectId: id },
        });
        return { subjectId: id, ...res.data };
      })
    );
    const entered = {};
    for (const sheet of list) {
      for (const r of sheet.rows) {
        entered[`${sheet.subjectId}|${r._id}`] = r.marks.map((m) => (m === null ? '' : String(m)));
      }
    }
    return { list, entered };
  }, [card, yearId, classId, wantedIds]);

  useEffect(() => {
    setSheets(null);
    if (!wantedIds) return undefined;
    let active = true;
    setLoading(true);
    fetchSheets()
      .then(({ list, entered }) => {
        if (!active) return;
        setSheets(list);
        setValues(entered);
      })
      .catch((err) => toast.error(err.response?.data?.message || 'Failed to load results'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [wantedIds, fetchSheets]);

  const subjectName = (id) => subjects.find((s) => s._id === id)?.name || '';
  const valuesOf = (sheet, row) => values[`${sheet.subjectId}|${row._id}`] || ['', ''];

  // Marks of one exam column that differ from what is saved.
  const changesFor = (sheet, i) =>
    sheet.rows
      .filter((r) => valuesOf(sheet, r)[i] !== '' && Number(valuesOf(sheet, r)[i]) !== r.marks[i])
      .map((r) => ({ studentId: r._id, marksObtained: Number(valuesOf(sheet, r)[i]) }));

  const dirty = Boolean(sheets) && sheets.some((sh) => sh.exams.some((x, i) => x.canEdit && changesFor(sh, i).length > 0));

  const save = async (e) => {
    e.preventDefault();
    const bad = sheets.some((sh) =>
      sh.rows.some((r) => sh.exams.some((x, i) => isInvalid(valuesOf(sh, r)[i], x.maxMarks)))
    );
    if (bad) return toast.error('Fix the marks highlighted in red before saving.');
    setSaving(true);
    try {
      let promotion = null;
      for (const sheet of sheets) {
        for (const [i, exam] of sheet.exams.entries()) {
          const entries = exam.canEdit ? changesFor(sheet, i) : [];
          if (!entries.length) continue;
          const res = await api.post(`/results/exam/${exam.examId}/bulk`, { entries });
          if (res.data.promotion) promotion = res.data.promotion;
        }
      }
      toast.success(
        promotion
          ? `Results saved. ${promotion.promotedCount} promoted, ${promotion.graduatedCount} graduated, ${promotion.failedCount} retained` +
              (promotion.incompleteCount ? `, ${promotion.incompleteCount} waiting for missing marks` : '') +
              (promotion.nextAcademicYearCreated ? `. Academic year ${promotion.nextAcademicYear} created.` : '.')
          : 'Results saved',
        { duration: 9000 }
      );
      const fresh = await fetchSheets();
      setSheets(fresh.list);
      setValues(fresh.entered);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save results');
    } finally {
      setSaving(false);
    }
  };

  // Totals follow what is typed, and only exist once both marks are present and valid.
  const summarise = (sheet, row) => {
    const v = valuesOf(sheet, row);
    const complete = v.every((m, i) => m !== '' && !isInvalid(m, sheet.exams[i].maxMarks));
    if (!complete) return { total: null, percentage: null, status: 'INCOMPLETE' };
    const total = Number((Number(v[0]) + Number(v[1])).toFixed(2));
    const percentage = Number(((total / sheet.totalMax) * 100).toFixed(2));
    return { total, percentage, status: percentage >= sheet.passPercentage ? 'PASS' : 'FAIL' };
  };

  // All subjects: one card per student listing each subject.
  // One subject: a single card listing each student.
  const byStudent = subjectId === ALL;
  const lines = (sheets || []).flatMap((sheet) => sheet.rows.map((row) => ({ sheet, row })));
  const groups = Object.values(
    lines.reduce((map, line) => {
      const key = byStudent ? line.row._id : line.sheet.subjectId;
      map[key] = map[key] || {
        key,
        heading: byStudent ? `${line.row.fullName} (${line.row.studentId})` : subjectName(key),
        lines: [],
      };
      map[key].lines.push(line);
      return map;
    }, {})
  );
  if (byStudent) groups.sort((a, b) => a.lines[0].row.studentId.localeCompare(b.lines[0].row.studentId));

  const names = {
    year: years.find((y) => y._id === yearId)?.name || '',
    mustawa: options.find((o) => o._id === classId)?.name || '',
    subject: subjectId === ALL ? 'All subjects' : subjectName(subjectId),
  };

  const exportCsv = () => {
    const [first] = sheets;
    const rows = [
      ['Academic Year', names.year],
      ['Mustawa', names.mustawa],
      [],
      [
        'Student ID',
        'Student Name',
        'Subject',
        ...first.exams.map((x) => x.label),
        'Total',
        'Out of',
        'Percentage',
        'Status',
      ],
      ...groups.flatMap((g) =>
        g.lines.map(({ sheet, row }) => {
          const s = summarise(sheet, row);
          return [
            row.studentId,
            row.fullName,
            subjectName(sheet.subjectId),
            ...valuesOf(sheet, row),
            s.total,
            sheet.totalMax,
            s.percentage === null ? '' : `${s.percentage}%`,
            s.status,
          ];
        })
      ),
    ];
    const csv = `\uFEFF${rows.map((l) => l.map(csvCell).join(',')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${title}_${names.mustawa}_${names.subject}_${names.year}.csv`.replace(/[^\w.+-]+/g, '-');
    link.click();
    URL.revokeObjectURL(url);
  };

  const hasRows = lines.length > 0;
  const missing = (sheets || []).flatMap((sh) =>
    sh.exams.filter((x) => !x.examId).map((x) => `${subjectName(sh.subjectId)} — ${x.label}`)
  );
  const locked = (sheets || []).some((sh) => sh.exams.some((x) => x.examId && !x.canEdit));

  const select = (label, value, onChange, items, placeholder) => (
    <div>
      <label className="label-text">{label}</label>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="input-field">
        <option value="">{placeholder}</option>
        {items.map((o) => (
          <option key={o._id} value={o._id}>
            {o.name}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div>
      <PageHeader
        title={`Results: ${title}`}
        subtitle="Choose a year and Mustawa to see every subject, type the marks, then save."
        actions={
          hasRows && (
            <>
              <button type="button" onClick={exportCsv} className="btn-secondary">
                <Download className="h-4 w-4" /> Export CSV
              </button>
              <button type="button" onClick={() => window.print()} className="btn-secondary">
                <Printer className="h-4 w-4" /> Print
              </button>
            </>
          )
        }
      />

      <div className="card no-print mb-6 grid gap-4 p-5 sm:grid-cols-3">
        {select('Academic Year', yearId, setYearId, years, 'Select year…')}
        {select(
          'Mustawa',
          classId,
          (v) => {
            setClassId(v);
            setSubjectId(ALL);
          },
          options,
          'Select Mustawa…'
        )}
        <div>
          <label className="label-text">Subject</label>
          <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="input-field">
            <option value={ALL}>All subjects</option>
            {subjects.map((o) => (
              <option key={o._id} value={o._id}>
                {o.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : !sheets ? (
        <EmptyState
          icon={FileText}
          title="Select the Mustawa"
          description={
            user?.role === 'teacher'
              ? 'Only the Mustawas and subjects assigned to you are listed.'
              : 'Students and their subjects appear once a year and Mustawa are chosen.'
          }
        />
      ) : !hasRows ? (
        <EmptyState icon={FileText} title="No students" description="No students belong to this Mustawa for that year." />
      ) : (
        <form onSubmit={save} className="space-y-5">
          {(missing.length > 0 || locked) && (
            <div className="card no-print px-5 py-3">
              {missing.length > 0 && (
                <p className="text-xs font-semibold text-amber-700">
                  Not created yet: {missing.join(', ')}.{' '}
                  {user?.role === 'admin' ? (
                    <Link to="/exams" className="underline">
                      Create it under Exams
                    </Link>
                  ) : (
                    'Ask the administrator to create it.'
                  )}
                </p>
              )}
              {locked && (
                <p className="mt-1 text-xs text-slate-500">
                  Finalised exams can only be changed by an administrator.
                </p>
              )}
            </div>
          )}

          {byStudent ? (
            /* All subjects: ONE single exam at a time, ONE clean input per subject, ONE row per student */
            (() => {
              const examTabs = sheets[0]?.exams || [];
              const examIdx = activeExamIdx < examTabs.length ? activeExamIdx : 0;
              const currentExamMeta = examTabs[examIdx] || { label: '', maxMarks: 0 };
              const passPercentage = sheets[0]?.passPercentage ?? 50;
              const grandMax = sheets.reduce((sum, sh) => sum + (sh.exams[examIdx]?.maxMarks || 0), 0);

              // Unique sorted students across all sheets
              const studentMap = new Map();
              sheets.forEach((sh) => {
                sh.rows.forEach((r) => {
                  if (!studentMap.has(r._id)) {
                    studentMap.set(r._id, { _id: r._id, studentId: r.studentId, fullName: r.fullName });
                  }
                });
              });
              const studentRows = [...studentMap.values()].sort((a, b) =>
                String(a.studentId || '').localeCompare(String(b.studentId || ''))
              );

              const handleSingleMarkChange = (key, currentVals, idx, rawVal, maxMarks) => {
                if (rawVal !== '') {
                  const num = Number(rawVal);
                  if (num < 0) return;
                  if (num > maxMarks) {
                    toast.error(`Dhibcuhu kama badnaan karaan ${maxMarks}!`, { id: 'max-marks-guard' });
                    return;
                  }
                }
                const next = [...currentVals];
                next[idx] = rawVal;
                setValues({ ...values, [key]: next });
              };

              // Ranked copy for the Official Print Broadsheet (highest total/average first, matching official school sheet)
              const rankedPrintRows = studentRows
                .map((st) => {
                  let sumObtained = 0;
                  let sumMax = 0;
                  const subjectScores = sheets.map((sh) => {
                    const row = sh.rows.find((r) => r._id === st._id) || st;
                    const ex = sh.exams[examIdx];
                    const val = valuesOf(sh, row)[examIdx];
                    const hasVal = val !== '' && val !== null && val !== undefined && !Number.isNaN(Number(val));
                    if (hasVal) {
                      sumObtained += Number(val);
                      sumMax += Number(ex?.maxMarks || 0);
                    }
                    return { subjectId: sh.subjectId, score: hasVal ? Number(val) : '—' };
                  });
                  const avg = sumMax > 0 ? Number(((sumObtained / sumMax) * 100).toFixed(2)) : 0;
                  return {
                    ...st,
                    subjectScores,
                    total: sumMax > 0 ? Number(sumObtained.toFixed(2)) : 0,
                    avg,
                    hasAny: sumMax > 0,
                  };
                })
                .sort((a, b) => b.avg - a.avg || b.total - a.total || a.fullName.localeCompare(b.fullName));

              return (
                <>
                  {/* Interactive Screen View (hidden on print) */}
                  <div className="card no-print overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                      <div>
                        <h2 className="text-base font-extrabold text-slate-900">
                          {names.mustawa} — {currentExamMeta.label}
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {institute.name} · {names.year} · {studentRows.length} student(s) · Max per subject: {currentExamMeta.maxMarks}
                        </p>
                      </div>

                      {/* Clean single-exam switcher */}
                      <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1">
                        {examTabs.map((x, idx) => (
                          <button
                            key={x.type}
                            type="button"
                            onClick={() => setActiveExamIdx(idx)}
                            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                              examIdx === idx
                                ? 'bg-blue-600 text-white shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {x.label} ({x.maxMarks})
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          <tr>
                            <th className="px-4 py-3.5">#</th>
                            <th className="min-w-[180px] px-4 py-3.5">Student</th>
                            {sheets.map((sh) => {
                              const ex = sh.exams[examIdx];
                              return (
                                <th key={sh.subjectId} className="min-w-[120px] px-3 py-3.5 text-center">
                                  <div className="text-slate-700">{subjectName(sh.subjectId)}</div>
                                  <div className="mt-0.5 text-[10px] font-semibold text-blue-600">
                                    Max: {ex?.maxMarks ?? 0}
                                  </div>
                                </th>
                              );
                            })}
                            <th className="min-w-[100px] px-4 py-3.5 text-right">Total ({grandMax})</th>
                            <th className="min-w-[85px] px-4 py-3.5 text-right">%</th>
                            <th className="min-w-[105px] px-4 py-3.5 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {studentRows.map((st, idx) => {
                            let sumObtained = 0;
                            let sumMax = 0;
                            let allEntered = true;

                            sheets.forEach((sh) => {
                              const row = sh.rows.find((r) => r._id === st._id) || st;
                              const ex = sh.exams[examIdx];
                              const val = valuesOf(sh, row)[examIdx];
                              if (val === '' || val === null || val === undefined) {
                                allEntered = false;
                              } else if (!Number.isNaN(Number(val))) {
                                sumObtained += Number(val);
                                sumMax += Number(ex?.maxMarks || 0);
                              }
                            });

                            const overallTotal = allEntered ? Number(sumObtained.toFixed(2)) : sumMax > 0 ? Number(sumObtained.toFixed(2)) : null;
                            const overallPct =
                              sumMax > 0 ? Number(((sumObtained / sumMax) * 100).toFixed(1)) : null;
                            const overallStatus = !allEntered
                              ? 'INCOMPLETE'
                              : overallPct >= passPercentage
                              ? 'PASS'
                              : 'FAIL';

                            return (
                              <tr key={st._id} className="hover:bg-blue-50/30">
                                <td className="px-4 py-3 text-xs text-slate-400">{idx + 1}</td>
                                <td className="px-4 py-3">
                                  <p className="font-bold text-slate-900">{st.fullName}</p>
                                  <p className="font-mono text-[11px] text-blue-700">{st.studentId}</p>
                                </td>

                                {sheets.map((sh) => {
                                  const row = sh.rows.find((r) => r._id === st._id) || st;
                                  const key = `${sh.subjectId}|${row._id}`;
                                  const v = valuesOf(sh, row);
                                  const ex = sh.exams[examIdx];
                                  return (
                                    <td key={sh.subjectId} className="px-3 py-2.5 text-center">
                                      <input
                                        type="number"
                                        min="0"
                                        max={ex?.maxMarks}
                                        step="any"
                                        aria-label={`${ex?.label}, ${subjectName(sh.subjectId)}, ${st.fullName}`}
                                        placeholder="—"
                                        disabled={!ex?.canEdit}
                                        value={v[examIdx]}
                                        onChange={(e) =>
                                          handleSingleMarkChange(key, v, examIdx, e.target.value, ex?.maxMarks ?? 100)
                                        }
                                        className={`input-field mx-auto w-20 px-2 py-1.5 text-center text-sm font-bold ${
                                          isInvalid(v[examIdx], ex?.maxMarks) ? '!border-rose-500 !bg-rose-50' : ''
                                        }`}
                                      />
                                    </td>
                                  );
                                })}

                                <td className="px-4 py-3 text-right font-extrabold text-slate-900">
                                  {overallTotal ?? '—'}
                                </td>
                                <td className="px-4 py-3 text-right font-bold text-blue-700">
                                  {overallPct === null ? '—' : `${overallPct}%`}
                                </td>
                                <td className="px-4 py-3 text-center">
                                  <Badge tone={statusTone[overallStatus]}>{overallStatus}</Badge>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Official School Broadsheet Print Layout (matches classic A4 result sheet) */}
                  <div className="print-only print-container hidden bg-white text-black">
                    {/* 3-Column Official Bilingual Header */}
                    <div className="mb-2 flex items-center justify-between border-b-2 border-slate-900 pb-2">
                      <div className="w-1/3 text-left">
                        <p className="text-sm font-extrabold uppercase leading-tight tracking-tight text-black">
                          {institute.name}
                        </p>
                        <p className="text-[10px] font-semibold uppercase text-slate-700">
                          Academic &amp; Examinations Office
                        </p>
                      </div>
                      <div className="flex w-1/3 justify-center">
                        <div className="flex h-12 w-20 items-center justify-center rounded-full border-2 border-slate-900 text-center">
                          <span className="text-[9px] font-extrabold uppercase leading-tight">
                            {institute.code}
                            <br />
                            IMS
                          </span>
                        </div>
                      </div>
                      <div className="w-1/3 text-right" dir="rtl">
                        <p className="text-sm font-extrabold leading-tight text-black">{institute.arabicName}</p>
                        <p className="text-[10px] font-semibold text-slate-700">مكتب الامتحانات والنتائج</p>
                      </div>
                    </div>

                    {/* Exam Title & Mustawa Line */}
                    <div className="mb-2 flex items-baseline justify-between px-1">
                      <span className="w-20 text-[10px] font-semibold text-slate-700">
                        Max: {currentExamMeta.maxMarks}
                      </span>
                      <h2 className="text-center text-xs font-extrabold text-black">
                        Natiijada Imtixaanka {currentExamMeta.label} — Sanad Dugsiyeedka {names.year}
                      </h2>
                      <span className="w-20 text-right text-xs font-extrabold text-black">{names.mustawa}</span>
                    </div>

                    {/* Crisp Black-Bordered Broadsheet Table */}
                    <table className="broadsheet-table">
                      <thead>
                        <tr>
                          <th className="w-7 text-center">No</th>
                          <th className="text-left">Magaca</th>
                          {sheets.map((sh) => (
                            <th key={sh.subjectId} className="text-center">
                              {subjectName(sh.subjectId)}
                            </th>
                          ))}
                          <th className="w-14 text-center">Total</th>
                          <th className="w-14 text-center">Average</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rankedPrintRows.map((st, idx) => (
                          <tr key={st._id}>
                            <td className="text-center font-bold">{idx + 1}</td>
                            <td className="text-left font-semibold">{st.fullName}</td>
                            {st.subjectScores.map((sc) => (
                              <td key={sc.subjectId} className="text-center font-semibold">
                                {sc.score}
                              </td>
                            ))}
                            <td className="text-center font-extrabold">{st.hasAny ? st.total : '—'}</td>
                            <td className="text-center font-extrabold">
                              {st.hasAny ? st.avg.toFixed(2) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              );
            })()
          ) : (
            groups.map((group) => {
              const { exams, totalMax } = group.lines[0].sheet;
              return (
                <div key={group.key} className="card print-container overflow-hidden">
                  <div className="border-b border-slate-100 px-5 py-4">
                    <h2 className="text-base font-bold text-blue-950">{group.heading}</h2>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {institute.name} · {title} · {names.year} · {names.mustawa}
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-3">Student ID</th>
                          <th className="px-4 py-3">Student Name</th>
                          {exams.map((x) => (
                            <th key={x.type} className="px-4 py-3">
                              {x.label}
                            </th>
                          ))}
                          <th className="px-4 py-3 text-right">Total ({totalMax})</th>
                          <th className="px-4 py-3 text-right">Percentage</th>
                          <th className="px-4 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {group.lines.map(({ sheet, row }) => {
                          const key = `${sheet.subjectId}|${row._id}`;
                          const sum = summarise(sheet, row);
                          return (
                            <tr key={key}>
                              <td className="px-4 py-2.5 font-mono text-xs text-blue-700">{row.studentId}</td>
                              <td className="px-4 py-2.5 font-semibold text-slate-900">{row.fullName}</td>
                              {sheet.exams.map((x, i) => (
                                <td key={x.type} className="px-4 py-2">
                                  <input
                                    type="number"
                                    min="0"
                                    max={x.maxMarks}
                                    step="any"
                                    aria-label={`${x.label}, ${subjectName(sheet.subjectId)}, ${row.fullName}`}
                                    placeholder={x.examId ? `/ ${x.maxMarks}` : 'No exam'}
                                    disabled={!x.canEdit}
                                    value={valuesOf(sheet, row)[i]}
                                    onChange={(e) => {
                                      const next = [...valuesOf(sheet, row)];
                                      next[i] = e.target.value;
                                      setValues({ ...values, [key]: next });
                                    }}
                                    className={`input-field w-28 ${
                                      isInvalid(valuesOf(sheet, row)[i], x.maxMarks) ? '!border-rose-500 !bg-rose-50' : ''
                                    }`}
                                  />
                                </td>
                              ))}
                              <td className="px-4 py-2.5 text-right font-bold text-slate-900">{sum.total ?? '—'}</td>
                              <td className="px-4 py-2.5 text-right font-bold text-blue-900">
                                {sum.percentage === null ? '—' : `${sum.percentage}%`}
                              </td>
                              <td className="px-4 py-2.5">
                                <Badge tone={statusTone[sum.status]}>{sum.status}</Badge>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })
          )}

          <div className="no-print flex justify-end">
            <button type="submit" disabled={saving || !dirty} className="btn-primary">
              <Save className="h-4 w-4" /> {saving ? 'Saving…' : 'Save Results'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
