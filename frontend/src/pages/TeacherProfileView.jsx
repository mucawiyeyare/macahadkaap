import {
  ArrowLeft,
  Phone,
  Mail,
  MessageCircle,
  Plus,
  Edit2,
  Calendar,
  BookOpen,
  GraduationCap,
  ClipboardCheck,
  Wallet,
  Clock,
  CheckCircle2,
  Award,
  Trash2,
} from 'lucide-react';
import { LoadingSpinner, formatCurrency, formatDate } from '../components/UI';

const initialsOf = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'M';

const statusBadge = (status) => {
  if (status === 'active') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Active
      </span>
    );
  }
  if (status === 'on_leave') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700 ring-1 ring-amber-200">
        Fasax (On Leave)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600">
      Inactive
    </span>
  );
};

export default function TeacherProfileView({
  profile,
  loading,
  onBack,
  onAssignClass,
  onEdit,
  onDelete,
}) {
  if (loading || !profile) {
    return (
      <div>
        <button
          type="button"
          onClick={onBack}
          className="mb-4 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" /> Ku noqo Macallimiinta
        </button>
        <LoadingSpinner label="Waa la soo rarayaa xogta macallinka..." />
      </div>
    );
  }

  const {
    teacher,
    classes = [],
    subjects = [],
    timetable = [],
    attendanceSessions = [],
    teacherAttendance = [],
    examResultsRecorded = [],
    payrolls = [],
    auditLogs = [],
    stats = {},
  } = profile;

  const isFemale = teacher.gender === 'female';
  const cleanPhone = String(teacher.phone || '').replace(/[^\d+]/g, '');
  const waPhone = cleanPhone.replace(/^\+/, '');

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-blue-300 hover:text-blue-700"
        >
          <ArrowLeft className="h-4 w-4" /> Ku noqo Macallimiinta
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onEdit(teacher)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <Edit2 className="h-3.5 w-3.5" /> Beddel Xogta
          </button>
          <button
            type="button"
            onClick={() => onAssignClass(teacher)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Plus className="h-3.5 w-3.5" /> Assign Class
          </button>
          {cleanPhone && (
            <>
              <a
                href={`tel:${cleanPhone}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
              >
                <Phone className="h-3.5 w-3.5" /> Wac
              </a>
              <a
                href={`https://wa.me/${waPhone}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
              </a>
            </>
          )}
          <button
            type="button"
            onClick={() => onDelete(teacher)}
            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-100"
            title="Tirtir Macallinka"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Main Profile Header Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div
          className={`h-1.5 w-full bg-gradient-to-r ${
            isFemale ? 'from-rose-500 to-purple-500' : 'from-blue-600 to-sky-500'
          }`}
        />
        <div className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="flex items-start gap-4">
              <div
                className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-xl font-extrabold shadow-sm ${
                  isFemale ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200' : 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
                }`}
              >
                {initialsOf(teacher.fullName)}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-bold text-slate-700">
                    {teacher.teacherCode || teacher.employeeId}
                  </span>
                  {statusBadge(teacher.status)}
                </div>
                <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900">
                  {/^(sheikh|sheekh|ustaad|ustaadah|ustadh|macallin)\b/i.test((teacher.fullName || '').trim())
                    ? teacher.fullName
                    : `${teacher.title || ''} ${teacher.fullName || ''}`.trim()}
                </h1>
                <p className="mt-0.5 text-sm text-slate-500">
                  {teacher.qualification || '—'}
                  {teacher.specialization ? ` • ${teacher.specialization}` : ''}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-blue-600" /> {teacher.email || '—'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-blue-600" /> {teacher.phone || '—'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-blue-600" /> Taariikhda Shaqaaleynta:{' '}
                    <strong className="text-slate-800">{formatDate(teacher.hireDate)}</strong>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 4 Inline KPI Boxes */}
          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Mushaharka Bisha</p>
              <p className="mt-1 text-xl font-extrabold text-blue-700">
                {formatCurrency(stats.monthlySalary || 0)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                La bixiyay: <strong className="text-emerald-700">{formatCurrency(stats.totalSalaryPaid || 0)}</strong>
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Maalmaha uu Maqnaaday</p>
              <p
                className={`mt-1 text-xl font-extrabold ${
                  (stats.absentDays || 0) > 0 ? 'text-rose-600' : 'text-slate-900'
                }`}
              >
                {stats.absentDays || 0} maalin
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {stats.presentDays || 0} joogay • {stats.lateDays || 0} daahay
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Xiisadaha uu Dhigay</p>
              <p className="mt-1 text-xl font-extrabold text-slate-900">{stats.sessionsTaughtCount || 0} xiisad</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {stats.totalClasses || 0} fasal • {stats.totalStudentsTaught || 0} arday
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Maaddooyinka &amp; Imtixaanka
              </p>
              <p className="mt-1 text-xl font-extrabold text-slate-900">{stats.totalSubjects || 0} maaddo</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {stats.examResultsRecordedCount || 0} natiijo • {stats.totalTimetableSlots || 0} xiso/todobaad
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Card 3: Assigned Classes & Subjects (2-Column Grid) */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <GraduationCap className="h-4 w-4 text-blue-600" />
              Fasallada Loo Xilsaaray ({classes.length})
            </h3>
            <button
              type="button"
              onClick={() => onAssignClass(teacher)}
              className="text-xs font-bold text-blue-600 hover:underline"
            >
              + Beddel Fasallada
            </button>
          </div>
          {classes.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
              Weli fasal looma xilsaarin macallinkan.
            </p>
          ) : (
            <div className="space-y-2">
              {classes.map((c) => (
                <div
                  key={c._id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-2.5"
                >
                  <div>
                    <p className="font-bold text-slate-900">{c.name}</p>
                    {c.code && <p className="font-mono text-[11px] text-slate-400">{c.code}</p>}
                  </div>
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                    {c.role}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h3 className="mb-4 flex items-center gap-2 text-base font-extrabold text-slate-900">
            <BookOpen className="h-4 w-4 text-blue-600" />
            Maaddooyinka uu Dhigo ({subjects.length})
          </h3>
          {subjects.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
              Weli maaddo looma xilsaarin macallinkan.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {subjects.map((s) => (
                <div
                  key={s._id}
                  className="rounded-xl border border-blue-100 bg-blue-50/60 px-3.5 py-2 text-xs font-semibold text-blue-900"
                >
                  {s.name}
                  {s.code && <span className="ml-1.5 font-mono text-[10px] text-blue-600">({s.code})</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Card 4: Weekly Timetable / Assignments */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h3 className="mb-4 flex items-center gap-2 text-base font-extrabold text-slate-900">
          <Clock className="h-4 w-4 text-blue-600" />
          Jadwalka Duruusta &amp; Xilalka ({timetable.length})
        </h3>
        {timetable.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
            Weli jadwal duruus ah looma dejin macallinkan.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {timetable.map((slot) => (
              <div
                key={slot._id}
                className="rounded-xl border border-slate-200/70 bg-slate-50/60 p-3.5 text-xs"
              >
                <p className="font-bold text-slate-900">{slot.subjectName}</p>
                <p className="mt-1 text-slate-600">
                  {slot.className} {slot.academicYear ? `• ${slot.academicYear}` : ''}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Card 1: Student Attendance Sessions Taught */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h3 className="mb-4 flex items-center gap-2 text-base font-extrabold text-slate-900">
          <ClipboardCheck className="h-4 w-4 text-blue-600" />
          Xiisadaha &amp; Xaadirinta Ardayda uu Qaaday ({attendanceSessions.length})
        </h3>
        {attendanceSessions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
            Weli xaadirin arday lama diiwaangelin.
          </p>
        ) : (
          <div className="space-y-3">
            {attendanceSessions.map((sess) => (
              <div key={sess.key} className="rounded-xl border border-slate-200/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900">
                    {formatDate(sess.date)} — {sess.className}
                  </p>
                  <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-700">
                      Joogay: {sess.presentCount}
                    </span>
                    <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-rose-700">
                      Maqan: {sess.absentCount}
                    </span>
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-700">
                      Daahay: {sess.lateCount}
                    </span>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {sess.students.slice(0, 15).map((st) => (
                    <span
                      key={st._id}
                      className={`rounded-lg px-2 py-0.5 text-[11px] font-medium ${
                        st.status === 'present'
                          ? 'bg-emerald-50 text-emerald-700'
                          : st.status === 'absent'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {st.studentName}
                    </span>
                  ))}
                  {sess.students.length > 15 && (
                    <span className="text-[11px] text-slate-400">+{sess.students.length - 15} kale</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Card 2: Teacher's Own Attendance */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h3 className="mb-4 flex items-center gap-2 text-base font-extrabold text-slate-900">
          <CheckCircle2 className="h-4 w-4 text-blue-600" />
          Xaadirinta Macallinka ({teacherAttendance.length})
        </h3>
        {teacherAttendance.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
            Weli wax xog xaadirin macallin ah lama diiwaangelin.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {teacherAttendance.map((rec, idx) => (
              <span
                key={rec._id || idx}
                className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                  rec.status === 'present' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                }`}
              >
                {formatDate(rec.date)} — {rec.status === 'present' ? 'Joogay' : 'Maqnaaday'}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Card 5: Exam Results Recorded */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h3 className="mb-4 flex items-center gap-2 text-base font-extrabold text-slate-900">
          <Award className="h-4 w-4 text-blue-600" />
          Natiijooyinka Imtixaanka uu Geliye ({stats.examResultsRecordedCount || 0})
        </h3>
        {examResultsRecorded.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
            Weli natiijo imtixaan lama gelin.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Ardayga</th>
                  <th className="py-2.5 pr-4">Maaddada</th>
                  <th className="py-2.5 pr-4">Fasalka</th>
                  <th className="py-2.5 pr-4">Dhibcaha</th>
                  <th className="py-2.5">Darajada</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {examResultsRecorded.map((r) => (
                  <tr key={r._id}>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900">
                      {r.student?.user?.fullName || 'Arday'}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600">{r.subject?.name || '—'}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{r.class?.name || '—'}</td>
                    <td className="py-2.5 pr-4 font-bold text-slate-900">
                      {r.marksObtained} / {r.maxMarks}
                    </td>
                    <td className="py-2.5">
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-bold text-blue-700">
                        {r.grade}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Card 6: Audit Logs (Teacher Edits & Reasons) */}
      {auditLogs.length > 0 && (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-base font-extrabold text-slate-900">
            Wax-ka-beddelka &amp; Sababaha (Edit Logs — {auditLogs.length})
          </h3>
          <div className="space-y-3 text-xs">
            {auditLogs.map((log, i) => (
              <div key={log._id || i} className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        log.action === 'mark_edit'
                          ? 'bg-indigo-100 text-indigo-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {log.action === 'mark_edit' ? 'Dhibco La Beddelay' : 'Xaadirin La Beddelay'}
                    </span>
                    {log.class?.name && <span className="font-bold text-slate-800">{log.class.name}</span>}
                    {log.examination?.title && <span className="text-blue-700">• {log.examination.title}</span>}
                    {log.date && <span className="text-slate-500">• {log.date}</span>}
                  </div>
                  <span className="text-slate-400">{formatDate(log.createdAt)}</span>
                </div>
                <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-amber-900">
                  <strong>Sababta:</strong> {log.reason}
                </p>
                {log.changes?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {log.changes.map((c, idx) => (
                      <span
                        key={idx}
                        className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700"
                      >
                        <strong>{c.studentName}:</strong>{' '}
                        <span className="text-rose-600 line-through">{c.from}</span> →{' '}
                        <span className="font-bold text-emerald-700">{c.to}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Card 7: Payroll & Salary History */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
            <Wallet className="h-4 w-4 text-blue-600" />
            Taariikhda Mushaharka ({payrolls.length})
          </h3>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
            Mushaharka Bisha: {formatCurrency(stats.monthlySalary || 0)}
          </span>
        </div>
        {payrolls.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
            Weli mushahar looma diiwaangelin macallinkan.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Bisha</th>
                  <th className="py-2.5 pr-4">Asalka / Gunno / Jarid</th>
                  <th className="py-2.5 pr-4">Net Salary</th>
                  <th className="py-2.5">Xaaladda</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payrolls.map((p) => (
                  <tr key={p._id}>
                    <td className="py-2.5 pr-4 font-semibold text-slate-800">{p.month}</td>
                    <td className="py-2.5 pr-4 text-slate-600">
                      {formatCurrency(p.baseSalary)} /{' '}
                      <span className="text-emerald-600">+{formatCurrency(p.bonus)}</span> /{' '}
                      <span className="text-rose-600">-{formatCurrency(p.deductions)}</span>
                    </td>
                    <td className="py-2.5 pr-4 font-extrabold text-emerald-700">{formatCurrency(p.netSalary)}</td>
                    <td className="py-2.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-bold ${
                          p.status === 'paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {p.status === 'paid' ? 'La Bixiyay' : 'Pending'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
