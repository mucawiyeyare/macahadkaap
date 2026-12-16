import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { BookOpen, GraduationCap, FileText, ClipboardCheck, CalendarCheck } from 'lucide-react';
import api from '../services/api';
import { PageHeader, Badge, SearchInput, LoadingSpinner, EmptyState } from '../components/UI';

export default function TeacherClassesPage() {
  const navigate = useNavigate();
  const [assignments, setAssignments] = useState([]);
  const [students, setStudents] = useState([]);
  const [classFilter, setClassFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/teachers/my-assignments'), api.get('/students')])
      .then(([aRes, sRes]) => {
        setAssignments(aRes.data.assignments || []);
        setStudents(sRes.data || []);
      })
      .catch(() => toast.error('Failed to load assigned Mustawas and students'))
      .finally(() => setLoading(false));
  }, []);

  const uniqueClasses = Array.from(
    new Map(
      assignments
        .filter((a) => a.class)
        .map((a) => [a.class._id, a.class])
    ).values()
  );

  const filteredStudents = students.filter((s) => {
    const matchClass = classFilter === 'all' || s.currentClass?._id === classFilter;
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      s.studentId.toLowerCase().includes(q) ||
      s.user?.fullName?.toLowerCase().includes(q) ||
      s.user?.email?.toLowerCase().includes(q);
    return matchClass && matchSearch;
  });

  return (
    <div>
      <PageHeader
        title="My Assigned Mustawas & Students"
        subtitle="View your teaching assignments and monitor students enrolled in your assigned Mustawas."
        actions={
          <>
            <button type="button" onClick={() => navigate('/exams')} className="btn-primary">
              <ClipboardCheck className="h-4 w-4" /> Enter Exam Marks
            </button>
            <button type="button" onClick={() => navigate('/attendance')} className="btn-secondary">
              <CalendarCheck className="h-4 w-4 text-blue-600" /> Take Attendance
            </button>
          </>
        }
      />

      {loading ? (
        <LoadingSpinner label="Loading assigned responsibilities..." />
      ) : (
        <div className="space-y-6">
          {/* Assigned Mustawa-Subject Cards */}
          <div>
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500">
              Assigned Subjects ({assignments.length})
            </h2>
            {assignments.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="No classes assigned yet"
                description="Contact the Administrator to assign Mustawas and subjects to your profile."
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {assignments.map((a) => (
                  <div key={a._id} className="card p-5 hover:shadow-soft transition">
                    <div className="flex items-center justify-between">
                      <Badge tone="blue">{a.class?.name}</Badge>
                      <span className="text-xs font-medium text-slate-400">
                        {a.academicYear?.name}
                      </span>
                    </div>
                    <h3 className="mt-2.5 text-base font-bold text-slate-900">{a.subject?.name}</h3>
                    <p className="text-xs font-mono text-slate-500">{a.subject?.code}</p>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                      <span className="font-semibold text-slate-600">
                        {a.studentCount} active student(s)
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate('/exams')}
                        className="font-semibold text-blue-600 hover:underline"
                      >
                        Grade Exam →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Assigned Students Directory */}
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Students in Assigned Mustawas ({filteredStudents.length})
              </h2>
              <div className="flex flex-wrap gap-2.5">
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search student ID or name..."
                  className="w-56"
                />
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="input-field w-40"
                >
                  <option value="all">All My Mustawas</option>
                  {uniqueClasses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredStudents.length === 0 ? (
              <EmptyState
                icon={GraduationCap}
                title="No students found"
                description="No active students match your current filter."
              />
            ) : (
              <div className="card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                      <tr>
                        <th className="px-5 py-3.5">Student ID</th>
                        <th className="px-5 py-3.5">Student Name</th>
                        <th className="px-5 py-3.5">Mustawa</th>
                        <th className="px-5 py-3.5">Guardian Contact</th>
                        <th className="px-5 py-3.5 text-right">Performance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredStudents.map((s) => (
                        <tr key={s._id} className="hover:bg-blue-50/20">
                          <td className="px-5 py-3.5 font-mono text-xs font-semibold text-blue-700">
                            {s.studentId}
                          </td>
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-slate-900">{s.user?.fullName}</p>
                            <p className="text-xs text-slate-500">{s.user?.email}</p>
                          </td>
                          <td className="px-5 py-3.5">
                            <Badge tone="blue">{s.currentClass?.name}</Badge>
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-600">
                            <p>{s.guardianName}</p>
                            <p className="text-slate-400">{s.guardianPhone}</p>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => navigate(`/report-card/${s._id}`)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                            >
                              <FileText className="h-3.5 w-3.5" /> View Report
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
