import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { CalendarCheck, CheckCheck, Save, Clock, UserCheck, UserX } from 'lucide-react';
import api from '../services/api';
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
  const [tab, setTab] = useState('record');
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));

  const [sheet, setSheet] = useState([]);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [saving, setSaving] = useState(false);

  const [history, setHistory] = useState({ records: [], summary: {} });
  const [loadingHistory, setLoadingHistory] = useState(false);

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
    if (!selectedClass || !selectedDate) return;
    setLoadingSheet(true);
    try {
      const { data } = await api.get('/attendance/class-sheet', {
        params: { classId: selectedClass, date: selectedDate },
      });
      setSheet(data.sheet);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load mustawa attendance sheet');
    } finally {
      setLoadingSheet(false);
    }
  }, [selectedClass, selectedDate]);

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

  useEffect(() => {
    if (tab === 'record') fetchSheet();
    else fetchHistory();
  }, [tab, fetchSheet, fetchHistory]);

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
    setSaving(true);
    try {
      const { data } = await api.post('/attendance/bulk', {
        classId: selectedClass,
        date: selectedDate,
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
        subtitle="Record daily student attendance by mustawa and track attendance consistency."
        actions={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('record')}
              className={tab === 'record' ? 'btn-primary' : 'btn-secondary'}
            >
              <CalendarCheck className="h-4 w-4" /> Take Attendance
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={tab === 'history' ? 'btn-primary' : 'btn-secondary'}
            >
              <Clock className="h-4 w-4" /> Attendance Log
            </button>
          </div>
        }
      />

      {/* Selector Bar */}
      <div className="card mb-6 p-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap gap-3">
            <div>
              <label className="label-text">Mustawa</label>
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="input-field w-48"
              >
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
            <div className="flex gap-2.5">
              <button type="button" onClick={markAllPresent} className="btn-secondary">
                <CheckCheck className="h-4 w-4 text-emerald-600" /> Mark All Present
              </button>
              <button type="button" onClick={handleSave} disabled={saving} className="btn-primary">
                <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Attendance'}
              </button>
            </div>
          )}
        </div>
      </div>

      {tab === 'record' ? (
        loadingSheet ? (
          <LoadingSpinner label="Loading mustawa roster..." />
        ) : sheet.length === 0 ? (
          <EmptyState
            icon={CalendarCheck}
            title="No active students in this mustawa"
            description="Select another mustawa or enroll students into this mustawa."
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
                  {sheet.map((row, idx) => (
                    <tr key={row.studentId} className="hover:bg-blue-50/20">
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-blue-700">
                        {row.studentCode}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900">{row.fullName}</td>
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
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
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
                          <span className="font-semibold text-slate-900">
                            {r.student?.user?.fullName}
                          </span>{' '}
                          <span className="font-mono text-xs text-blue-600">
                            ({r.student?.studentId})
                          </span>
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
      )}
    </div>
  );
}
