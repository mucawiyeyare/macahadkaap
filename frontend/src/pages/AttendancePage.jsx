import { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import {
  CalendarCheck,
  CheckCheck,
  Save,
  Clock,
  UserCheck,
  UserX,
  AlertTriangle,
  History,
  ArrowRight,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  PageHeader,
  StatCard,
  Badge,
  LoadingSpinner,
  EmptyState,
  formatDate,
} from '../components/UI';

const STATUS_OPTIONS = [
  { value: 'present', label: 'Present', activeClass: 'bg-emerald-600 text-white border-emerald-600' },
  { value: 'late', label: 'Late', activeClass: 'bg-amber-500 text-white border-amber-500' },
  { value: 'absent', label: 'Absent', activeClass: 'bg-rose-600 text-white border-rose-600' },
  { value: 'excused', label: 'Excused', activeClass: 'bg-blue-600 text-white border-blue-600' },
];

export default function AttendancePage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isTeacher = user?.role === 'teacher';

  const [tab, setTab] = useState('record');
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));

  const [sheet, setSheet] = useState([]);
  const [originalStatuses, setOriginalStatuses] = useState({});
  const [editReason, setEditReason] = useState('');
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [saving, setSaving] = useState(false);

  const [history, setHistory] = useState({ records: [], summary: {} });
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  useEffect(() => {
    api
      .get('/classes')
      .then(({ data }) => {
        setClasses(data);
        if (data.length > 0) setSelectedClass(data[0]._id);
      })
      .catch(() => toast.error('Failed to load Mustawas'));
  }, []);

  const fetchSheet = useCallback(async () => {
    const classId = selectedClass === 'all' ? classes[0]?._id : selectedClass;
    if (!classId || !selectedDate) return;
    if (selectedClass === 'all' && classes[0]?._id) {
      setSelectedClass(classes[0]._id);
      return;
    }
    setLoadingSheet(true);
    setEditReason('');
    try {
      const { data } = await api.get('/attendance/class-sheet', {
        params: { classId, date: selectedDate },
      });
      setSheet(data.sheet || []);
      const orig = {};
      (data.sheet || []).forEach((r) => {
        if (r.alreadyMarked) orig[r.studentId] = r.status;
      });
      setOriginalStatuses(orig);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load mustawa attendance sheet');
    } finally {
      setLoadingSheet(false);
    }
  }, [selectedClass, selectedDate, classes]);

  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const { data } = await api.get('/attendance', {
        params: { classId: selectedClass || undefined },
      });
      setHistory(data);
    } catch {
      toast.error('Failed to load attendance history');
    } finally {
      setLoadingHistory(false);
    }
  }, [selectedClass]);

  const fetchAuditLogs = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingLogs(true);
    try {
      const { data } = await api.get('/audit-logs', {
        params: { classId: selectedClass || undefined },
      });
      setAuditLogs(data || []);
    } catch {
      toast.error('Failed to load edit history');
    } finally {
      setLoadingLogs(false);
    }
  }, [isAdmin, selectedClass]);

  useEffect(() => {
    if (tab === 'record') fetchSheet();
    else if (tab === 'history') fetchHistory();
    else if (tab === 'edits') fetchAuditLogs();
  }, [tab, fetchSheet, fetchHistory, fetchAuditLogs]);

  const modifiedCount = useMemo(() => {
    return sheet.filter((row) => {
      const orig = originalStatuses[row.studentId];
      return orig !== undefined && orig !== row.status;
    }).length;
  }, [sheet, originalStatuses]);

  const setStudentStatus = (idx, status) => {
    setSheet((prev) => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], status };
      return copy;
    });
  };

  const setStudentRemark = (idx, remarks) => {
    setSheet((prev) => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], remarks };
      return copy;
    });
  };

  const markAllPresent = () => {
    setSheet((prev) => prev.map((row) => ({ ...row, status: 'present' })));
  };

  const handleSave = async () => {
    if (!selectedClass || sheet.length === 0) return;
    if (isTeacher && modifiedCount > 0 && editReason.trim().length < 3) {
      toast.error('Fadlan qor sababta aad u beddeshay xaadirinta');
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.post('/attendance/bulk', {
        classId: selectedClass,
        date: selectedDate,
        editReason: modifiedCount > 0 ? editReason.trim() : '',
        records: sheet.map((row) => ({
          studentId: row.studentId,
          status: row.status,
          remarks: row.remarks,
        })),
      });
      toast.success(data.message);
      fetchSheet();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save attendance');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Attendance Management"
        subtitle={
          isTeacher
            ? 'Xaadirinta ardayda fasallada laguu xilsaaray — haddii aad wax ka beddesho, sababta raaci.'
            : 'Record daily student attendance by Mustawa and review teacher edit history.'
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('record')}
              className={tab === 'record' ? 'btn-primary' : 'btn-secondary'}
            >
              <CalendarCheck className="h-4 w-4" /> Take Attendance
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('history');
                setSelectedClass('all');
              }}
              className={tab === 'history' ? 'btn-primary' : 'btn-secondary'}
            >
              <Clock className="h-4 w-4" /> Attendance Log
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setTab('edits');
                  setSelectedClass('all');
                }}
                className={tab === 'edits' ? 'btn-primary' : 'btn-secondary'}
              >
                <History className="h-4 w-4" /> Teacher Edits &amp; Reasons
              </button>
            )}
          </div>
        }
      />

      {/* Selector Bar */}
      <div className="card mb-5 p-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap gap-3">
            <div>
              <label className="label-text">Mustawa</label>
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="input-field w-52"
              >
                {tab !== 'record' && <option value="all">All Classes (Dhammaan)</option>}
                {classes.length === 0 && <option value="">No assigned Mustawas</option>}
                {classes.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
            {tab === 'record' && (
              <div>
                <label className="label-text">Date</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="input-field w-44"
                />
              </div>
            )}
          </div>

          {tab === 'record' && sheet.length > 0 && (
            <div className="flex flex-wrap gap-2.5">
              <button type="button" onClick={markAllPresent} className="btn-secondary">
                <CheckCheck className="h-4 w-4 text-emerald-600" /> Mark All Present
              </button>
              <button type="button" onClick={handleSave} disabled={saving} className="btn-primary">
                <Save className="h-4 w-4" />{' '}
                {saving
                  ? 'Saving...'
                  : modifiedCount > 0 && isTeacher
                  ? 'Save Edit & Reason'
                  : 'Save Attendance'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Edit Reason Banner when Teacher modifies existing attendance */}
      {tab === 'record' && modifiedCount > 0 && (
        <div className="mb-5 rounded-2xl border border-amber-300 bg-amber-50/80 p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="flex-1">
              <p className="text-sm font-bold text-amber-900">
                Waxaad wax ka beddeshay xaadirinta {modifiedCount} arday — Sababta {isTeacher ? 'waa waajib!' : '(Optional)'}
              </p>
              <p className="mt-0.5 text-xs text-amber-700">
                Maamulka (Admin) wuxuu arki doonaa isbeddelka la sameeyay iyo sababta keentay.
              </p>
              <input
                type="text"
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder="Qor sababta isbeddelka (tusaale: Ardaygu wuu soo daahay kadib fasax)..."
                className="input-field mt-3 border-amber-300 bg-white focus:border-amber-500"
              />
            </div>
          </div>
        </div>
      )}

      {tab === 'record' ? (
        loadingSheet ? (
          <LoadingSpinner label="Loading mustawa roster..." />
        ) : sheet.length === 0 ? (
          <EmptyState
            icon={CalendarCheck}
            title="No active students in this Mustawa"
            description="Select another assigned Mustawa or enroll students into this Mustawa."
          />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Student ID</th>
                    <th className="px-5 py-3.5">Student Name</th>
                    <th className="px-5 py-3.5">Attendance Status</th>
                    <th className="px-5 py-3.5">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sheet.map((row, idx) => {
                    const orig = originalStatuses[row.studentId];
                    const isEdited = orig !== undefined && orig !== row.status;
                    return (
                      <tr key={row.studentId} className={isEdited ? 'bg-amber-50/50' : 'hover:bg-blue-50/20'}>
                        <td className="px-5 py-3.5 font-mono text-xs font-semibold text-blue-700">
                          {row.studentCode}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          {row.fullName}
                          {isEdited && (
                            <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                              {orig} → {row.status}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex flex-wrap gap-1.5">
                            {STATUS_OPTIONS.map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => setStudentStatus(idx, opt.value)}
                                className={`rounded-lg border px-3 py-1 text-xs font-semibold transition ${
                                  row.status === opt.value
                                    ? opt.activeClass
                                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <input
                            value={row.remarks}
                            onChange={(e) => setStudentRemark(idx, e.target.value)}
                            placeholder="Optional note..."
                            className="input-field py-1.5 text-xs"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : tab === 'history' ? (
        <>
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              icon={UserCheck}
              label="Attendance Rate"
              value={`${history.summary?.attendanceRate || 0}%`}
              subtext={`${history.summary?.present || 0} present · ${history.summary?.late || 0} late`}
              tone="emerald"
            />
            <StatCard
              icon={UserX}
              label="Total Absences"
              value={history.summary?.absent || 0}
              subtext={`${history.summary?.excused || 0} excused`}
              tone="rose"
            />
            <StatCard
              icon={CalendarCheck}
              label="Total Entries"
              value={history.summary?.total || 0}
              tone="blue"
            />
          </div>

          {loadingHistory ? (
            <LoadingSpinner />
          ) : (
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Date</th>
                      <th className="px-5 py-3.5">Student</th>
                      <th className="px-5 py-3.5">Mustawa</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {history.records.slice(0, 80).map((r) => (
                      <tr key={r._id} className="hover:bg-blue-50/20">
                        <td className="px-5 py-3 text-slate-700">{formatDate(r.date)}</td>
                        <td className="px-5 py-3">
                          <span className="font-semibold text-slate-900">{r.student?.user?.fullName}</span>{' '}
                          <span className="font-mono text-xs text-blue-600">({r.student?.studentId})</span>
                        </td>
                        <td className="px-5 py-3 text-slate-600">{r.class?.name}</td>
                        <td className="px-5 py-3">
                          <Badge
                            tone={
                              r.status === 'present'
                                ? 'emerald'
                                : r.status === 'late'
                                ? 'amber'
                                : r.status === 'excused'
                                ? 'blue'
                                : 'rose'
                            }
                          >
                            {r.status}
                          </Badge>
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-500">{r.remarks || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : (
        /* Admin Tab: Teacher Edits & Reasons (Attendance + Marks) */
        loadingLogs ? (
          <LoadingSpinner label="Loading teacher edit logs..." />
        ) : auditLogs.length === 0 ? (
          <EmptyState
            icon={History}
            title="No teacher edits logged yet"
            description="When a teacher edits attendance or exam marks with a reason, the full change log will appear here."
          />
        ) : (
          <div className="space-y-3">
            {auditLogs.map((log) => (
              <div key={log._id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={log.action === 'mark_edit' ? 'indigo' : 'amber'}>
                      {log.action === 'mark_edit' ? 'Exam Marks Edited' : 'Attendance Edited'}
                    </Badge>
                    <span className="text-sm font-bold text-slate-900">
                      {log.actor?.fullName || 'Teacher'}
                    </span>
                    {log.class?.name && (
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                        {log.class.name}
                      </span>
                    )}
                    {log.examination?.title && (
                      <span className="text-xs font-medium text-blue-700">• {log.examination.title}</span>
                    )}
                    {log.date && <span className="text-xs text-slate-500">• {log.date}</span>}
                  </div>
                  <span className="text-xs text-slate-400">{formatDate(log.createdAt)}</span>
                </div>

                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                  <span className="font-bold">Sababta (Reason):</span> {log.reason}
                </div>

                {log.changes?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {log.changes.map((c, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs"
                      >
                        <strong className="text-slate-800">{c.studentName}</strong>
                        <span className="text-rose-600 line-through">{c.from}</span>
                        <ArrowRight className="h-3 w-3 text-slate-400" />
                        <span className="font-bold text-emerald-700">{c.to}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}
