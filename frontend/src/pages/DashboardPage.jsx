import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  GraduationCap,
  Users,
  BookOpen,
  TrendingUp,
  CalendarCheck,
  DollarSign,
  CreditCard,
  ClipboardCheck,
  Award,
  FileText,
  Calendar,
  ChevronDown,
  Bell,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { LoadingSpinner, formatCurrency } from '../components/UI';

const SPARK_THEMES = {
  blue: {
    iconBg: 'bg-[#eef4ff]',
    iconText: 'text-[#2563eb]',
    subText: 'text-emerald-600',
    stroke: '#2563eb',
  },
  emerald: {
    iconBg: 'bg-[#ecfdf5]',
    iconText: 'text-[#10b981]',
    subText: 'text-emerald-600',
    stroke: '#16a34a',
  },
  purple: {
    iconBg: 'bg-[#f3efff]',
    iconText: 'text-[#7c3aed]',
    subText: 'text-emerald-600',
    stroke: '#7c3aed',
  },
  amber: {
    iconBg: 'bg-[#fffbeb]',
    iconText: 'text-[#d97706]',
    subText: 'text-amber-600',
    stroke: '#d97706',
  },
};

function formatCompactMoney(amount) {
  const num = Number(amount || 0);
  if (Number.isInteger(num)) {
    return `$${num.toLocaleString('en-US')}`;
  }
  return `$${num.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

function formatShortMonthDay(dateVal) {
  if (!dateVal) return 'TBD';
  return new Date(dateVal).toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
  });
}

function buildSmoothPath(values, width = 200, height = 32) {
  const pts = values && values.length >= 2 ? values : [24, 42, 34, 58, 44, 50, 40, 62, 54, 72];
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const padY = 4;
  const coords = pts.map((v, i) => ({
    x: (i / (pts.length - 1)) * width,
    y: height - padY - ((v - min) / span) * (height - padY * 2),
  }));

  let d = `M ${coords[0].x.toFixed(1)},${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(i - 1, 0)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(i + 2, coords.length - 1)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

function SparklineKpiCard({
  icon: Icon,
  label,
  value,
  subtext,
  tone = 'blue',
  sparkData,
  subtextClass,
  onClick,
}) {
  const theme = SPARK_THEMES[tone] || SPARK_THEMES.blue;
  const pathD = buildSmoothPath(sparkData);

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') onClick();
            }
          : undefined
      }
      className={`rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-blue-200/80 hover:shadow-card-hover flex flex-col justify-between ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start gap-3.5">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${theme.iconBg} ${theme.iconText}`}
        >
          <Icon className="h-[22px] w-[22px]" strokeWidth={1.85} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium leading-snug text-slate-500">{label}</p>
          <p className="mt-1 text-[27px] font-extrabold leading-tight tracking-tight text-slate-900">
            {value}
          </p>
          {subtext && (
            <p className={`mt-1.5 text-[12px] font-semibold ${subtextClass || theme.subText}`}>
              {subtext}
            </p>
          )}
        </div>
      </div>

      <div className="mt-2 h-5 w-full overflow-hidden">
        <svg
          viewBox="0 0 200 32"
          preserveAspectRatio="none"
          className="h-full w-full"
          aria-hidden="true"
        >
          <path
            d={pathD}
            fill="none"
            stroke={theme.stroke}
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}

function DarkChartTooltip({ active, payload, label, prefix = '', suffix = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg bg-[#0f172a] px-3 py-1.5 text-center text-white shadow-lg">
      <p className="text-[10.5px] font-medium text-slate-300">{label}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey} className="text-[12.5px] font-bold leading-tight text-white">
          {payload.length > 1 ? `${entry.name}: ` : ''}
          {prefix}
          {Number(entry.value || 0).toLocaleString()}
          {suffix}
        </p>
      ))}
    </div>
  );
}

function DashboardHeaderBar({ fullName, subtitle, quickActions = [] }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const currentMonthYear = new Date().toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  useEffect(() => {
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  return (
    <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-card sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div>
        <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-slate-900">
          Dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {subtitle || `Welcome back, ${fullName}!`}
        </p>
      </div>

      <div ref={menuRef} className="relative self-start sm:self-auto">
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white px-4 py-2 text-[13.5px] font-medium text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
        >
          <Calendar className="h-4 w-4 text-slate-500" strokeWidth={1.85} />
          <span>{currentMonthYear}</span>
          <ChevronDown className="h-4 w-4 text-slate-400" />
        </button>

        {menuOpen && quickActions.length > 0 && (
          <div className="absolute right-0 top-full z-20 mt-2 w-52 overflow-hidden rounded-xl border border-slate-200/90 bg-white py-1.5 shadow-lg">
            <p className="px-3.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
              Quick Actions
            </p>
            {quickActions.map(({ label, icon: Icon, onClick }) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onClick();
                }}
                className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[13px] font-medium text-slate-700 transition hover:bg-blue-50 hover:text-[#0d44bc]"
              >
                <Icon className="h-4 w-4 text-blue-600" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showInsights, setShowInsights] = useState(false);
  const [adminChartTab, setAdminChartTab] = useState('revenue');

  useEffect(() => {
    if (!user) return;
    const endpoint =
      user.role === 'admin'
        ? '/analytics/admin'
        : user.role === 'teacher'
        ? '/analytics/teacher'
        : '/analytics/student';

    api
      .get(endpoint)
      .then(({ data: res }) => setData(res))
      .catch(() => toast.error('Failed to load dashboard analytics'))
      .finally(() => setLoading(false));
  }, [user]);

  if (loading) return <LoadingSpinner label="Loading analytics..." />;
  if (!data) return null;

  // ===================== ADMIN DASHBOARD =====================
  if (user.role === 'admin') {
    const { kpis } = data;
    const unpaidCount =
      kpis.unpaidInvoicesCount ??
      (data.paymentBreakdown || [])
        .filter((b) => b.name !== 'Paid')
        .reduce((sum, b) => sum + (b.value || 0), 0);

    const collectionRate =
      kpis.totalDue > 0 ? Math.round((kpis.totalCollected / kpis.totalDue) * 100) : 0;

    // Revenue chart data (uses backend revenueTrend if available, else classPerformance fallback)
    const hasRevenueSeries = Array.isArray(data.revenueTrend) && data.revenueTrend.length >= 2;
    const activeChartMode =
      adminChartTab === 'revenue' && hasRevenueSeries ? 'revenue' : 'attendance';

    const attendanceSeries = (data.attendanceTrend || []).map((d) => ({
      label: d.label,
      value: d.present,
    }));
    const revenueSeries = (data.revenueTrend || []).map((d) => ({
      label: d.label,
      value: d.amount,
    }));

    const heroSeries = activeChartMode === 'revenue' ? revenueSeries : attendanceSeries;

    // Student donut slices
    const otherStudents = Math.max(
      0,
      (kpis.totalStudents || 0) - (kpis.activeStudents || 0) - (kpis.graduatedStudents || 0)
    );
    const studentDonutData = [
      { name: 'Active', value: kpis.activeStudents || 0, color: '#1d5ce0' },
      { name: 'Graduated', value: kpis.graduatedStudents || 0, color: '#10b981' },
      ...(otherStudents > 0 ? [{ name: 'Other', value: otherStudents, color: '#cbd5e1' }] : []),
    ].filter((s) => s.value > 0);

    const fallbackDonut =
      studentDonutData.length > 0
        ? studentDonutData
        : [{ name: 'Students', value: 1, color: '#1d5ce0' }];

    const attendanceSpark = (data.attendanceTrend || []).map((d) => d.present);
    const classSpark = (data.classPerformance || []).map((c) => c.avgScore);

    return (
      <div>
        <DashboardHeaderBar
          fullName={user.fullName}
          quickActions={[
            { label: 'Manage Exams', icon: ClipboardCheck, onClick: () => navigate('/exams') },
            { label: 'View Results', icon: TrendingUp, onClick: () => navigate('/results/view') },
            { label: 'Fees & Payments', icon: CreditCard, onClick: () => navigate('/finance/receipts') },
            { label: 'Daily Attendance', icon: CalendarCheck, onClick: () => navigate('/attendance') },
          ]}
        />

        {/* Top 4 Sparkline KPI Cards */}
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SparklineKpiCard
            icon={Users}
            label="Total Students"
            value={kpis.totalStudents}
            subtext={`${kpis.activeStudents} active · ${kpis.graduatedStudents} graduated`}
            tone="blue"
            sparkData={
              classSpark.length >= 4
                ? [45, ...classSpark, 84, 78, 92]
                : [30, 48, 42, 66, 52, 58, 46, 70, 62, 80]
            }
            onClick={() => navigate('/students')}
          />
          <SparklineKpiCard
            icon={CalendarCheck}
            label="Attendance Rate"
            value={`${kpis.attendanceRate}%`}
            subtext={`${kpis.totalTeachers} teachers · ${kpis.totalClasses} classes`}
            tone="emerald"
            sparkData={
              attendanceSpark.length >= 4
                ? attendanceSpark
                : [28, 22, 40, 35, 50, 44, 62, 56, 70, 64]
            }
            onClick={() => navigate('/attendance')}
          />
          <SparklineKpiCard
            icon={DollarSign}
            label="Total Revenue"
            value={formatCompactMoney(kpis.totalCollected)}
            subtext={`${collectionRate}% collected · ${kpis.promotionPassRate}% pass`}
            tone="purple"
            sparkData={
              revenueSeries.length >= 4
                ? revenueSeries.map((r) => r.value)
                : [24, 34, 48, 72, 60, 52, 64, 58, 55, 54]
            }
            onClick={() => navigate('/finance/receipts')}
          />
          <SparklineKpiCard
            icon={CreditCard}
            label="Pending Payments"
            value={formatCompactMoney(kpis.totalOutstanding)}
            subtext={`${unpaidCount} unpaid invoice${unpaidCount === 1 ? '' : 's'}`}
            tone="amber"
            sparkData={[22, 36, 30, 48, 42, 60, 52, 68, 62, 78]}
            onClick={() => navigate('/finance/receipts')}
          />
        </div>

        {/* Middle Hero 3-Column Bento Row */}
        <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Upcoming Examinations / Activity List */}
          <div className="card flex flex-col p-5 lg:col-span-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[16px] font-bold text-slate-900">Upcoming Exams</h2>
              <button
                type="button"
                onClick={() => navigate('/exams')}
                className="text-[13px] font-semibold text-[#1552cc] transition hover:underline"
              >
                View all
              </button>
            </div>

            {(data.upcomingExams || []).length > 0 ? (
              <div className="divide-y divide-slate-100/90">
                {(data.upcomingExams || []).slice(0, 4).map((ex) => {
                  const initial = (ex.subject?.name || ex.title || 'E').charAt(0).toUpperCase();
                  const isFinal = ex.type === 'final';
                  return (
                    <div
                      key={ex._id}
                      onClick={() => navigate('/exams')}
                      className="flex cursor-pointer items-center justify-between gap-3 py-2 first:pt-0 last:pb-0 transition hover:bg-slate-50/70 rounded-xl px-1 -mx-1"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="w-12 shrink-0 font-mono text-[11.5px] font-medium text-slate-400">
                          {formatShortMonthDay(ex.examDate)}
                        </span>
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#eef4ff] text-xs font-bold text-[#1d5ce0]">
                          {initial}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-bold text-slate-800">
                            {ex.subject?.name || ex.title}
                          </p>
                          <p className="truncate text-[12px] text-slate-400">
                            {ex.class?.name} · {ex.title}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize ${
                          isFinal
                            ? 'bg-[#ecfdf5] text-[#059669]'
                            : 'bg-[#fffbeb] text-[#d97706]'
                        }`}
                      >
                        {ex.type}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="divide-y divide-slate-100/90">
                {(data.recentAnnouncements || []).slice(0, 4).map((a) => (
                  <div
                    key={a._id}
                    onClick={() => navigate('/announcements')}
                    className="flex cursor-pointer items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#eef4ff] text-[#1d5ce0]">
                        <Bell className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-bold text-slate-800">
                          {a.title}
                        </p>
                        <p className="truncate text-[12px] text-slate-400">{a.message}</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg bg-[#eff6ff] px-2.5 py-1 text-[11px] font-semibold capitalize text-[#1d5ce0]">
                      {a.type}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Center: Revenue / Attendance Overview Trajectory Chart */}
          <div className="card flex flex-col p-5 lg:col-span-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-[16px] font-bold text-slate-900">
                    {activeChartMode === 'revenue' ? 'Revenue Overview' : 'Attendance Overview'}
                  </h2>
                  {hasRevenueSeries && (
                    <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setAdminChartTab('revenue')}
                        className={`rounded-md px-2 py-0.5 transition ${
                          activeChartMode === 'revenue'
                            ? 'bg-white text-[#0d44bc] shadow-xs'
                            : 'text-slate-500 hover:text-slate-700'
                        }`}
                      >
                        Tuition
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminChartTab('attendance')}
                        className={`rounded-md px-2 py-0.5 transition ${
                          activeChartMode === 'attendance'
                            ? 'bg-white text-[#0d44bc] shadow-xs'
                            : 'text-slate-500 hover:text-slate-700'
                        }`}
                      >
                        Attendance
                      </button>
                    </div>
                  )}
                </div>
                <p className="mt-0.5 text-[12.5px] text-slate-400">
                  {activeChartMode === 'revenue'
                    ? 'Live tuition payment collection trajectory'
                    : 'Live recent school-day presence trajectory'}
                </p>
              </div>

              <span className="rounded-xl bg-[#ecfdf5] px-3 py-1.5 text-[12px] font-bold text-[#059669]">
                {activeChartMode === 'revenue'
                  ? `${formatCurrency(kpis.totalCollected)} (Collected)`
                  : `${kpis.attendanceRate}% Avg Rate`}
              </span>
            </div>

            <div className="mt-auto h-[180px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={heroSeries} margin={{ top: 12, right: 12, left: -8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="dashPrimaryArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563eb" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="#2563eb" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    dy={8}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    tickFormatter={(val) =>
                      activeChartMode === 'revenue' ? `$${val}` : `${val}`
                    }
                  />
                  <Tooltip
                    content={
                      <DarkChartTooltip
                        prefix={activeChartMode === 'revenue' ? '$' : ''}
                        suffix={activeChartMode === 'revenue' ? '' : ' present'}
                      />
                    }
                  />
                  <Area
                    type="linear"
                    dataKey="value"
                    name={activeChartMode === 'revenue' ? 'Collected' : 'Present'}
                    stroke="#1d5ce0"
                    strokeWidth={2.2}
                    fill="url(#dashPrimaryArea)"
                    dot={{ r: 4.5, fill: '#ffffff', stroke: '#1d5ce0', strokeWidth: 2.2 }}
                    activeDot={{ r: 6, fill: '#ffffff', stroke: '#0d44bc', strokeWidth: 2.6 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Right: Student Overview Donut Ring */}
          <div className="card flex flex-col justify-between p-5 lg:col-span-3">
            <h2 className="text-[16px] font-bold text-slate-900">Student Overview</h2>

            <div className="relative mx-auto my-1 flex h-[160px] w-[160px] items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={fallbackDonut}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={72}
                    startAngle={90}
                    endAngle={-270}
                    paddingAngle={fallbackDonut.length > 1 ? 2 : 0}
                    strokeWidth={0}
                  >
                    {fallbackDonut.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<DarkChartTooltip suffix=" students" />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[30px] font-extrabold leading-none text-slate-900">
                  {kpis.totalStudents}
                </span>
                <span className="mt-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                  Students
                </span>
              </div>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#1d5ce0]" />
                <span className="text-xs text-slate-500">
                  Active <strong className="text-slate-800">{kpis.activeStudents}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#10b981]" />
                <span className="text-xs text-slate-500">
                  Grad <strong className="text-slate-800">{kpis.graduatedStudents}</strong>
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setShowInsights((open) => !open)}
            aria-expanded={showInsights}
            className="btn-secondary !py-2 text-xs"
          >
            <ChevronDown className={`h-4 w-4 transition-transform ${showInsights ? 'rotate-180' : ''}`} />
            {showInsights ? 'Hide insights' : 'Show more insights'}
          </button>
        </div>

        {showInsights && (
          <div className="mt-4">
            {/* Secondary Academic Insights Row */}
            <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="card p-5 lg:col-span-7">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-[15.5px] font-bold text-slate-900">
                      Mustawa Academic Performance
                    </h2>
                    <p className="text-xs text-slate-400">
                      Average examination score and pass rate by mustawa (%)
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11.5px] font-medium text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#1d5ce0]" /> Avg Score
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#10b981]" /> Pass Rate
                    </span>
                  </div>
                </div>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.classPerformance} barGap={6}>
                      <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis
                        dataKey="name"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11.5, fill: '#64748b' }}
                      />
                      <YAxis
                        domain={[0, 100]}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#94a3b8' }}
                        tickFormatter={(v) => `${v}%`}
                      />
                      <Tooltip content={<DarkChartTooltip suffix="%" />} />
                      <Bar
                        dataKey="avgScore"
                        name="Avg Score"
                        fill="#1d5ce0"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={28}
                      />
                      <Bar
                        dataKey="passRate"
                        name="Pass Rate"
                        fill="#10b981"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={28}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="card p-5 lg:col-span-5">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-[15.5px] font-bold text-slate-900">Grade Distribution</h2>
                    <p className="text-xs text-slate-400">Recorded examination results by grade</p>
                  </div>
                  <span className="rounded-lg bg-[#eef4ff] px-2.5 py-1 text-[11px] font-semibold text-[#1d5ce0]">
                    {kpis.promotionPassRate}% Pass
                  </span>
                </div>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.gradeDistribution}>
                      <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis
                        dataKey="grade"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: '#64748b' }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#94a3b8' }}
                      />
                      <Tooltip content={<DarkChartTooltip suffix=" results" />} />
                      <Bar
                        dataKey="count"
                        name="Results"
                        fill="#6366f1"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={34}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Bottom Announcements & Subject Performance */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="card p-5 lg:col-span-7">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-[15.5px] font-bold text-slate-900">
                      Subject Average Performance
                    </h2>
                    <p className="text-xs text-slate-400">Institute-wide mean score across subjects</p>
                  </div>
                </div>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.subjectPerformance}>
                      <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis
                        dataKey="name"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                      />
                      <YAxis
                        domain={[0, 100]}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#94a3b8' }}
                        tickFormatter={(v) => `${v}%`}
                      />
                      <Tooltip content={<DarkChartTooltip suffix="%" />} />
                      <Bar
                        dataKey="avgScore"
                        name="Mean Score"
                        fill="#2563eb"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={36}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="card p-5 lg:col-span-5">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-[15.5px] font-bold text-slate-900">Recent Announcements</h2>
                  <button
                    type="button"
                    onClick={() => navigate('/announcements')}
                    className="text-[13px] font-semibold text-[#1552cc] hover:underline"
                  >
                    View all
                  </button>
                </div>
                <div className="space-y-3">
                  {(data.recentAnnouncements || []).slice(0, 4).map((a) => (
                    <div
                      key={a._id}
                      onClick={() => navigate('/announcements')}
                      className="cursor-pointer rounded-xl border border-slate-100 bg-[#f8fafc]/80 p-3.5 transition hover:border-blue-200 hover:bg-blue-50/30"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[13.5px] font-bold text-slate-800">{a.title}</p>
                        <span className="shrink-0 rounded-lg bg-[#eef4ff] px-2 py-0.5 text-[10.5px] font-semibold capitalize text-[#1d5ce0]">
                          {a.type}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-500">{a.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ===================== TEACHER DASHBOARD =====================
  if (user.role === 'teacher') {
    const { kpis } = data;
    const totalExams = (kpis.pendingExams || 0) + (kpis.publishedExams || 0);
    const examDonut = [
      { name: 'Published', value: kpis.publishedExams || 0, color: '#1d5ce0' },
      { name: 'Open', value: kpis.pendingExams || 0, color: '#f59e0b' },
    ].filter((s) => s.value > 0);

    return (
      <div>
        <DashboardHeaderBar
          fullName={user.fullName}
          quickActions={[
            { label: 'Take Attendance', icon: CalendarCheck, onClick: () => navigate('/attendance') },
            { label: 'Insert Results', icon: ClipboardCheck, onClick: () => navigate('/results/first') },
            { label: 'My Mustawas', icon: GraduationCap, onClick: () => navigate('/my-classes') },
          ]}
        />

        <div className="mb-6 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <SparklineKpiCard
            icon={BookOpen}
            label="Assigned Subjects"
            value={kpis.assignedSubjects}
            subtext={`Across ${kpis.assignedClasses} class(es)`}
            tone="blue"
            onClick={() => navigate('/my-classes')}
          />
          <SparklineKpiCard
            icon={GraduationCap}
            label="Assigned Students"
            value={kpis.totalStudents}
            subtext={`Attendance: ${kpis.attendanceRate}%`}
            tone="emerald"
            onClick={() => navigate('/my-classes')}
          />
          <SparklineKpiCard
            icon={TrendingUp}
            label="Avg Mustawa Score"
            value={`${kpis.avgScore}%`}
            subtext={`${kpis.publishedExams} exams published`}
            tone="purple"
            onClick={() => navigate('/exams')}
          />
          <SparklineKpiCard
            icon={ClipboardCheck}
            label="Pending Grading"
            value={kpis.pendingExams}
            subtext="Open for mark entry"
            tone="amber"
            onClick={() => navigate('/exams')}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="card p-5 lg:col-span-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[16px] font-bold text-slate-900">Scheduled Exams</h2>
              <button
                type="button"
                onClick={() => navigate('/exams')}
                className="text-[13px] font-semibold text-[#1552cc] hover:underline"
              >
                View all
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {(data.upcomingExams || []).slice(0, 5).map((ex) => (
                <div
                  key={ex._id}
                  onClick={() => navigate('/exams')}
                  className="flex cursor-pointer items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-12 shrink-0 font-mono text-[11.5px] text-slate-400">
                      {formatShortMonthDay(ex.examDate)}
                    </span>
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#eef4ff] text-xs font-bold text-[#1d5ce0]">
                      {(ex.subject?.name || 'E').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-bold text-slate-800">{ex.title}</p>
                      <p className="truncate text-[12px] text-slate-400">
                        {ex.class?.name} · {ex.subject?.name}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                      ex.isPublished
                        ? 'bg-[#ecfdf5] text-[#059669]'
                        : 'bg-[#fffbeb] text-[#d97706]'
                    }`}
                  >
                    {ex.isPublished ? 'Published' : 'Open'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="card p-5 lg:col-span-5">
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[16px] font-bold text-slate-900">Subject Performance</h2>
                <p className="text-[12.5px] text-slate-400">
                  Average score across assigned Mustawas
                </p>
              </div>
              <span className="rounded-xl bg-[#ecfdf5] px-3 py-1 text-xs font-bold text-[#059669]">
                {kpis.avgScore}% Mean
              </span>
            </div>
            <div className="h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={data.assignmentPerformance}
                  margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="teacherArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563eb" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="#2563eb" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <Tooltip content={<DarkChartTooltip suffix="%" />} />
                  <Area
                    type="linear"
                    dataKey="avgScore"
                    name="Avg Score"
                    stroke="#1d5ce0"
                    strokeWidth={2.2}
                    fill="url(#teacherArea)"
                    dot={{ r: 4.5, fill: '#ffffff', stroke: '#1d5ce0', strokeWidth: 2.2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card flex flex-col justify-between p-5 lg:col-span-3">
            <h2 className="text-[16px] font-bold text-slate-900">Exams Overview</h2>
            <div className="relative mx-auto my-2 flex h-[200px] w-[200px] items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={
                      examDonut.length > 0
                        ? examDonut
                        : [{ name: 'Exams', value: 1, color: '#1d5ce0' }]
                    }
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={64}
                    outerRadius={86}
                    strokeWidth={0}
                  >
                    {(examDonut.length > 0
                      ? examDonut
                      : [{ name: 'Exams', value: 1, color: '#1d5ce0' }]
                    ).map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<DarkChartTooltip suffix=" exams" />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[30px] font-extrabold leading-none text-slate-900">
                  {totalExams}
                </span>
                <span className="mt-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                  Exams
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#1d5ce0]" />
                <span className="text-xs text-slate-500">
                  Done <strong className="text-slate-800">{kpis.publishedExams}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#f59e0b]" />
                <span className="text-xs text-slate-500">
                  Open <strong className="text-slate-800">{kpis.pendingExams}</strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ===================== STUDENT DASHBOARD =====================
  const { kpis, student, certificate } = data;
  const isGraduate =
    student?.status === 'graduated' || kpis.latestPromotion?.outcome === 'graduated';

  const attendanceDonutColors = ['#1d5ce0', '#f59e0b', '#ef4444', '#10b981'];
  const studentAttDonut = (data.attendanceBreakdown || [])
    .map((item, idx) => ({
      ...item,
      color: attendanceDonutColors[idx % attendanceDonutColors.length],
    }))
    .filter((i) => i.value > 0);

  return (
    <div>
      <DashboardHeaderBar
        fullName={user.fullName}
        subtitle={`Student ID: ${student?.studentId} · ${
          isGraduate
            ? `Graduate (${student?.currentClass?.name})`
            : `${student?.currentClass?.name} (${student?.currentAcademicYear?.name})`
        }`}
        quickActions={[
          ...(isGraduate
            ? [
                {
                  label: 'Graduation Certificate',
                  icon: Award,
                  onClick: () => navigate('/certificate'),
                },
              ]
            : []),
          { label: 'View Report Card', icon: FileText, onClick: () => navigate('/report-card') },
          { label: 'My Results', icon: ClipboardCheck, onClick: () => navigate('/my-results') },
          { label: 'Fee & Payments', icon: CreditCard, onClick: () => navigate('/my-payments') },
        ]}
      />

      {kpis.latestPromotion && (
        <div className="mb-6 rounded-2xl bg-gradient-to-r from-[#0d47c2] via-[#1353d4] to-[#1d63eb] p-5 text-white shadow-[0_8px_28px_-8px_rgba(13,68,188,0.45)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
                <Award className="h-6 w-6 text-amber-300" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-100">
                  {kpis.latestPromotion.outcome === 'graduated'
                    ? 'Official Graduate Status · Certificate Prepared'
                    : 'Latest Academic Promotion Status'}
                </p>
                <h3 className="mt-0.5 text-lg font-bold">
                  {kpis.latestPromotion.outcome === 'promoted'
                    ? `Promoted: ${kpis.latestPromotion.fromClass?.name} → ${kpis.latestPromotion.toClass?.name}`
                    : kpis.latestPromotion.outcome === 'graduated'
                    ? `Congratulations, Graduate! Completed ${kpis.latestPromotion.fromClass?.name}`
                    : `Retained in ${kpis.latestPromotion.fromClass?.name}`}
                </h3>
                <p className="text-xs text-blue-100/90">
                  Combined Result: {kpis.latestPromotion.combinedPercentage}% (Grade{' '}
                  {kpis.latestPromotion.grade}) · {kpis.latestPromotion.academicYear?.name}
                  {certificate?.certificateNumber
                    ? ` · Cert #: ${certificate.certificateNumber}`
                    : ''}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {isGraduate && (
                <button
                  type="button"
                  onClick={() => navigate('/certificate')}
                  className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-300"
                >
                  View Certificate
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('/report-card')}
                className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#0d44bc] shadow-sm transition hover:bg-blue-50"
              >
                Report Card
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <SparklineKpiCard
          icon={Award}
          label="Overall Performance"
          value={`${kpis.overallPercentage}%`}
          subtext={`Overall Grade: ${kpis.overallGrade}`}
          tone="blue"
          onClick={() => navigate('/my-results')}
        />
        <SparklineKpiCard
          icon={CalendarCheck}
          label="Attendance Rate"
          value={`${kpis.attendanceRate}%`}
          subtext="Recorded school days"
          tone="emerald"
          onClick={() => navigate('/my-attendance')}
        />
        <SparklineKpiCard
          icon={GraduationCap}
          label="Current Standing"
          value={isGraduate ? 'Graduate' : student?.currentClass?.name || '—'}
          subtext={
            isGraduate
              ? certificate?.honors || 'Certificate Ready'
              : `Status: ${student?.status}`
          }
          tone="purple"
          onClick={() => navigate('/profile')}
        />
        <SparklineKpiCard
          icon={CreditCard}
          label="Fee Balance"
          value={formatCompactMoney(kpis.totalFeeBalance)}
          subtext={`Paid: ${formatCurrency(kpis.totalFeePaid)}`}
          tone="amber"
          subtextClass={kpis.totalFeeBalance > 0 ? 'text-amber-600' : 'text-emerald-600'}
          onClick={() => navigate('/my-payments')}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="card p-5 lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[16px] font-bold text-slate-900">Latest Notices</h2>
            <button
              type="button"
              onClick={() => navigate('/announcements')}
              className="text-[13px] font-semibold text-[#1552cc] hover:underline"
            >
              View all
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {(data.recentAnnouncements || []).slice(0, 4).map((a) => (
              <div key={a._id} className="py-3 first:pt-1 last:pb-0">
                <p className="text-[13.5px] font-bold text-slate-800">{a.title}</p>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">{a.message}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5 lg:col-span-5">
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-bold text-slate-900">Subject Performance</h2>
              <p className="text-[12.5px] text-slate-400">Combined score percentage by subject</p>
            </div>
            <span className="rounded-xl bg-[#ecfdf5] px-3 py-1 text-xs font-bold text-[#059669]">
              Grade {kpis.overallGrade}
            </span>
          </div>
          <div className="h-[230px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data.subjectScores}
                margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="studentArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563eb" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="#2563eb" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                />
                <YAxis
                  domain={[0, 100]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip content={<DarkChartTooltip suffix="%" />} />
                <Area
                  type="linear"
                  dataKey="percentage"
                  name="Score"
                  stroke="#1d5ce0"
                  strokeWidth={2.2}
                  fill="url(#studentArea)"
                  dot={{ r: 4.5, fill: '#ffffff', stroke: '#1d5ce0', strokeWidth: 2.2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card flex flex-col justify-between p-5 lg:col-span-3">
          <h2 className="text-[16px] font-bold text-slate-900">Attendance Overview</h2>
          <div className="relative mx-auto my-2 flex h-[200px] w-[200px] items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={
                    studentAttDonut.length > 0
                      ? studentAttDonut
                      : [{ name: 'Present', value: 1, color: '#1d5ce0' }]
                  }
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={64}
                  outerRadius={86}
                  strokeWidth={0}
                >
                  {(studentAttDonut.length > 0
                    ? studentAttDonut
                    : [{ name: 'Present', value: 1, color: '#1d5ce0' }]
                  ).map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<DarkChartTooltip suffix=" days" />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[28px] font-extrabold leading-none text-slate-900">
                {kpis.attendanceRate}%
              </span>
              <span className="mt-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                Attendance
              </span>
            </div>
          </div>
          <div className="flex flex-wrap justify-center gap-3 border-t border-slate-100 pt-3">
            {studentAttDonut.map((entry) => (
              <span key={entry.name} className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
                {entry.name} <strong className="text-slate-800">{entry.value}</strong>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
