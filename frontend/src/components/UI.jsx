import { X, Search, Loader2 } from 'lucide-react';

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-enter mb-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between no-print">
      <div className="flex items-start gap-3.5">
        <span className="mt-1 hidden h-9 w-1.5 shrink-0 rounded-full bg-gradient-to-b from-blue-500 to-indigo-600 shadow-glow sm:block" />
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{title}</h1>
          {subtitle && <p className="mt-1 max-w-3xl text-sm leading-relaxed text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

const toneStyles = {
  blue: { tile: 'from-blue-500 to-blue-700', bar: 'from-blue-500 to-sky-400', glow: 'shadow-[0_8px_20px_-6px_rgba(37,99,235,0.55)]' },
  emerald: { tile: 'from-emerald-500 to-emerald-700', bar: 'from-emerald-500 to-teal-400', glow: 'shadow-[0_8px_20px_-6px_rgba(5,150,105,0.55)]' },
  amber: { tile: 'from-amber-400 to-orange-500', bar: 'from-amber-400 to-orange-400', glow: 'shadow-[0_8px_20px_-6px_rgba(245,158,11,0.55)]' },
  rose: { tile: 'from-rose-500 to-rose-700', bar: 'from-rose-500 to-pink-400', glow: 'shadow-[0_8px_20px_-6px_rgba(225,29,72,0.55)]' },
  indigo: { tile: 'from-indigo-500 to-violet-600', bar: 'from-indigo-500 to-violet-400', glow: 'shadow-[0_8px_20px_-6px_rgba(79,70,229,0.55)]' },
  slate: { tile: 'from-slate-500 to-slate-700', bar: 'from-slate-400 to-slate-300', glow: 'shadow-[0_8px_20px_-6px_rgba(71,85,105,0.5)]' },
};

export function StatCard({ icon: Icon, label, value, subtext, tone = 'blue' }) {
  const t = toneStyles[tone] || toneStyles.blue;
  return (
    <div className="card card-hover page-enter group relative overflow-hidden p-5">
      <span className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${t.bar}`} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
          <p className="mt-2.5 text-3xl font-extrabold tracking-tight text-slate-900">{value}</p>
          {subtext && <p className="mt-1.5 text-xs text-slate-500">{subtext}</p>}
        </div>
        {Icon && (
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white transition duration-200 group-hover:scale-110 ${t.tile} ${t.glow}`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}

const badgeStyles = {
  blue: 'bg-blue-50 text-blue-700 ring-blue-200 [--dot:#3b82f6]',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200 [--dot:#10b981]',
  rose: 'bg-rose-50 text-rose-700 ring-rose-200 [--dot:#f43f5e]',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200 [--dot:#f59e0b]',
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-200 [--dot:#6366f1]',
  slate: 'bg-slate-100 text-slate-700 ring-slate-200 [--dot:#64748b]',
};

export function Badge({ children, tone = 'blue', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold shadow-sm ring-1 ring-inset ${
        badgeStyles[tone] || badgeStyles.blue
      } ${className}`}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--dot)]" />
      {children}
    </span>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search...', className = '' }) {
  return (
    <div className={`relative ${className}`}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="input-field pl-10"
      />
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, children, size = 'md' }) {
  if (!open) return null;
  const maxWidth =
    size === 'lg' ? 'max-w-2xl' : size === 'xl' ? 'max-w-4xl' : 'max-w-lg';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm">
      <div className={`w-full ${maxWidth} max-h-[90vh] animate-pop-in overflow-hidden rounded-3xl bg-white shadow-elevated ring-1 ring-slate-200 flex flex-col`}>
        <div className="flex items-start justify-between border-b border-slate-100 bg-gradient-to-r from-slate-50 to-blue-50/60 px-6 py-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-slate-500">
      <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      <p className="mt-3 text-sm font-medium">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="page-enter flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/80 px-6 py-14 text-center shadow-card">
      {Icon && (
        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-100 text-blue-600 shadow-soft">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function formatCurrency(amount) {
  return `$${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(dateVal) {
  if (!dateVal) return '—';
  return new Date(dateVal).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
