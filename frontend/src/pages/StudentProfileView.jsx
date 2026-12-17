import {
  ArrowLeft,
  Phone,
  Mail,
  MessageCircle,
  Edit2,
  Trash2,
  FileText,
  Award,
  Calendar,
  MapPin,
  Users,
  Wallet,
  ClipboardCheck,
  GraduationCap,
  TrendingUp,
} from 'lucide-react';
import { LoadingSpinner, Badge, formatCurrency, formatDate } from '../components/UI';

const initialsOf = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'S';

export default function StudentProfileView({
  profile,
  loading,
  onBack,
  onEdit,
  onDelete,
  onReportCard,
  onCertificate,
}) {
  if (loading || !profile) {
    return (
      <div>
        <button
          type="button"
          onClick={onBack}
          className="mb-4 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" /> Ku noqo Ardayda
        </button>
        <LoadingSpinner label="Waa la soo rarayaa xogta ardayga..." />
      </div>
    );
  }

  const {
    student,
    invoices = [],
    payments = [],
    results = [],
    attendance = [],
    promotions = [],
    stats = {},
  } = profile;

  const isFemale = student.gender === 'female';
  const fullName = student.user?.fullName || 'Arday';
  const email = student.user?.email || '—';
  const phone = student.user?.phone || student.guardianPhone || '';
  const cleanPhone = String(phone).replace(/[^\d+]/g, '');
  const waPhone = cleanPhone.replace(/^\+/, '');
  const hasDiscount = student.discountType && student.discountType !== 'none' && Number(student.discountValue) > 0;
  const discountLabel =
    student.discountType === 'percent' ? `${student.discountValue}%` : formatCurrency(student.discountValue);

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-blue-300 hover:text-blue-700"
        >
          <ArrowLeft className="h-4 w-4" /> Ku noqo Ardayda
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onReportCard(student)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:border-blue-300 hover:text-blue-700"
          >
            <FileText className="h-3.5 w-3.5" /> Report Card
          </button>
          {student.status === 'graduated' && (
            <button
              type="button"
              onClick={() => onCertificate(student)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
            >
              <Award className="h-3.5 w-3.5" /> Certificate
            </button>
          )}
          <button
            type="button"
            onClick={() => onEdit(student)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Edit2 className="h-3.5 w-3.5" /> Beddel Xogta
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
            onClick={() => onDelete(student)}
            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-100"
            title="Delete Student"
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
          <div className="flex flex-wrap items-start gap-4">
            <div
              className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-xl font-extrabold shadow-sm ${
                isFemale ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200' : 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
              }`}
            >
              {initialsOf(fullName)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-bold text-slate-700">
                  {student.studentId}
                </span>
                <Badge
                  tone={
                    student.status === 'active'
                      ? 'emerald'
                      : student.status === 'graduated'
                      ? 'indigo'
                      : 'rose'
                  }
                >
                  {student.status === 'graduated' ? 'Graduate' : student.status}
                </Badge>
                {hasDiscount && (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                    Discount: -{discountLabel}
                    {student.discountReason ? ` (${student.discountReason})` : ''}
                  </span>
                )}
              </div>

              <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900">{fullName}</h1>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <GraduationCap className="h-3.5 w-3.5 text-blue-600" />
                  <strong className="text-slate-800">{student.currentClass?.name || '—'}</strong> (
                  {student.currentAcademicYear?.name || '—'})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-blue-600" /> {email}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-blue-600" /> {student.user?.phone || '—'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-blue-600" />
                  Waalidka: <strong className="text-slate-800">{student.guardianName}</strong> ({student.guardianPhone})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-blue-600" />
                  Diiwaangelinta: <strong className="text-slate-800">{formatDate(student.enrollmentDate)}</strong>
                </span>
                {student.address && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-blue-600" /> {student.address}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 4 Inline KPI Boxes */}
          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Maaliyadda (Fees)</p>
              <p className="mt-1 text-xl font-extrabold text-emerald-700">
                {formatCurrency(stats.totalPaid || 0)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Haraaga:{' '}
                <strong className={(stats.totalBalance || 0) > 0 ? 'text-rose-600' : 'text-emerald-700'}>
                  {formatCurrency(stats.totalBalance || 0)}
                </strong>
                {stats.unpaidCount > 0 ? ` (${stats.unpaidCount} biil)` : ''}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Xaadirinta (Attendance)</p>
              <p className="mt-1 text-xl font-extrabold text-blue-700">{stats.attendanceRate || 0}%</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {stats.presentDays || 0} joogay • {stats.absentDays || 0} maqan • {stats.lateDays || 0} daahay
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Imtixaanka (Average)</p>
              <p className="mt-1 text-xl font-extrabold text-slate-900">{stats.averagePercentage || 0}%</p>
              <p className="mt-0.5 text-xs text-slate-500">{stats.resultsCount || 0} natiijo la diiwaangeliyay</p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Heerka Waxbarasho</p>
              <p className="mt-1 text-xl font-extrabold text-slate-900">
                {student.currentClass?.name || '—'}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {student.status === 'graduated'
                  ? `Qalin-jebiyay (${student.graduationYear?.name || ''})`
                  : `${stats.promotionsCount || 0} dallacaad`}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Card 1: Fees, Invoices & Payments */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h3 className="mb-4 flex items-center gap-2 text-base font-extrabold text-slate-900">
            <Wallet className="h-4 w-4 text-blue-600" />
            Biilasha Ardayga ({invoices.length})
          </h3>
          {invoices.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
              Weli biil looma qorin ardaygan.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[10.5px] font-bold uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Muddada</th>
                    <th className="py-2 pr-3 text-right">Due</th>
                    <th className="py-2 pr-3 text-right">Paid</th>
                    <th className="py-2 pr-3 text-right">Balance</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((inv) => (
                    <tr key={inv._id}>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">
                        {inv.title || inv.monthOrTerm || inv.month}
                      </td>
                      <td className="py-2.5 pr-3 text-right">{formatCurrency(inv.totalAmount)}</td>
                      <td className="py-2.5 pr-3 text-right text-emerald-700">{formatCurrency(inv.paidAmount)}</td>
                      <td className="py-2.5 pr-3 text-right font-bold text-rose-600">
                        {formatCurrency(inv.balance)}
                      </td>
                      <td className="py-2.5">
                        <Badge tone={inv.status === 'paid' ? 'emerald' : inv.status === 'partial' ? 'amber' : 'rose'}>
                          {inv.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h3 className="mb-4 flex items-center gap-2 text-base font-extrabold text-slate-900">
            <Wallet className="h-4 w-4 text-emerald-600" />
            Taariikhda Lacag-bixinta ({payments.length})
          </h3>
          {payments.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
              Weli wax lacag ah kama bixin ardaygan.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[10.5px] font-bold uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Receipt #</th>
                    <th className="py-2 pr-3">Muddada</th>
                    <th className="py-2 pr-3">Taariikhda</th>
                    <th className="py-2 text-right">Qaddarka</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((p) => (
                    <tr key={p._id}>
                      <td className="py-2.5 pr-3 font-mono font-bold text-slate-800">{p.receiptNumber}</td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {p.invoiceId?.monthOrTerm || p.invoiceId?.month || '—'}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-500">{formatDate(p.paymentDate)}</td>
                      <td className="py-2.5 text-right font-extrabold text-emerald-700">
                        {formatCurrency(p.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Card 2: Exam Results */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h3 className="mb-4 flex items-center gap-2 text-base font-extrabold text-slate-900">
          <Award className="h-4 w-4 text-blue-600" />
          Natiijooyinka Imtixaannada ({results.length})
        </h3>
        {results.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
            Weli wax natiijo imtixaan ah looma gelin ardaygan.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[10.5px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Imtixaanka</th>
                  <th className="py-2.5 pr-4">Maaddada</th>
                  <th className="py-2.5 pr-4">Fasalka</th>
                  <th className="py-2.5 pr-4">Dhibcaha</th>
                  <th className="py-2.5 pr-4">%</th>
                  <th className="py-2.5">Darajada</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {results.map((r) => (
                  <tr key={r._id}>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900">
                      {r.examination?.title || r.examType}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-700">{r.subject?.name || '—'}</td>
                    <td className="py-2.5 pr-4 text-slate-500">{r.class?.name || '—'}</td>
                    <td className="py-2.5 pr-4 font-bold text-slate-900">
                      {r.marksObtained} / {r.maxMarks}
                    </td>
                    <td className="py-2.5 pr-4 font-bold text-blue-700">{r.percentage}%</td>
                    <td className="py-2.5">
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-bold text-blue-700">{r.grade}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Card 3: Attendance Record */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h3 className="mb-4 flex items-center gap-2 text-base font-extrabold text-slate-900">
          <ClipboardCheck className="h-4 w-4 text-blue-600" />
          Xaadirinta Ardayga ({attendance.length})
        </h3>
        {attendance.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
            Weli xaadirin looma diiwaangelin ardaygan.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {attendance.slice(0, 40).map((a) => (
              <span
                key={a._id}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  a.status === 'present'
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'
                    : a.status === 'absent'
                    ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/70'
                    : a.status === 'late'
                    ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/70'
                    : 'bg-blue-50 text-blue-700 ring-1 ring-blue-200/70'
                }`}
              >
                {formatDate(a.date)} • {a.status}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Card 4: Academic & Promotion History */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h3 className="mb-4 flex items-center gap-2 text-base font-extrabold text-slate-900">
          <TrendingUp className="h-4 w-4 text-blue-600" />
          Taariikhda Waxbarashada &amp; Dallacaadda ({promotions.length})
        </h3>
        {promotions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
            Weli dallacaad ama taariikh sanad hore lama diiwaangelin.
          </p>
        ) : (
          <div className="space-y-2.5 text-xs">
            {promotions.map((pr) => (
              <div
                key={pr._id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-slate-50/60 px-4 py-3"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {pr.fromClass?.name} {pr.toClass ? `→ ${pr.toClass.name}` : '→ Graduated'}
                  </p>
                  <p className="text-slate-500">
                    {pr.academicYear?.name} • {pr.percentage}% ({pr.grade})
                  </p>
                </div>
                <Badge
                  tone={
                    pr.status === 'promoted' || pr.status === 'graduated'
                      ? 'emerald'
                      : 'rose'
                  }
                >
                  {pr.status}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
