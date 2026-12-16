import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { CalendarCheck, CheckCircle2, Clock, XCircle } from 'lucide-react';
import api from '../services/api';
import {
  PageHeader,
  StatCard,
  Badge,
  LoadingSpinner,
  EmptyState,
  formatDate,
} from '../components/UI';

export default function StudentAttendancePage() {
  const [data, setData] = useState({ records: [], summary: {} });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/attendance')
      .then(({ data: res }) => setData(res))
      .catch(() => toast.error('Failed to load attendance records'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageHeader
        title="My Attendance Record"
        subtitle="Track your daily attendance rate, tardiness, and excused days."
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={CalendarCheck}
          label="Attendance Rate"
          value={`${data.summary?.attendanceRate || 0}%`}
          subtext={`${data.summary?.total || 0} recorded days`}
          tone="blue"
        />
        <StatCard icon={CheckCircle2} label="Days Present" value={data.summary?.present || 0} tone="emerald" />
        <StatCard icon={Clock} label="Days Late" value={data.summary?.late || 0} tone="amber" />
        <StatCard
          icon={XCircle}
          label="Days Absent"
          value={data.summary?.absent || 0}
          subtext={`${data.summary?.excused || 0} excused`}
          tone="rose"
        />
      </div>

      {loading ? (
        <LoadingSpinner label="Loading attendance log..." />
      ) : data.records.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="No attendance records yet"
          description="Your daily mustawa attendance records will appear here once logged by your teachers."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Mustawa</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Remarks</th>
                  <th className="px-5 py-3.5">Recorded By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.records.map((r) => (
                  <tr key={r._id} className="hover:bg-blue-50/20">
                    <td className="px-5 py-3.5 font-medium text-slate-900">{formatDate(r.date)}</td>
                    <td className="px-5 py-3.5 text-slate-600">{r.class?.name}</td>
                    <td className="px-5 py-3.5">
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
                        {r.status.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">{r.remarks || '—'}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">{r.recordedBy?.fullName || '—'}</td>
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
