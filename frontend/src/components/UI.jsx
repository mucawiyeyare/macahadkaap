import { X, Search, Loader2 } from 'lucide-react';

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-enter mb-6 flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white px-5 py-5 shadow-card sm:flex-row sm:items-center sm:justify-between sm:px-6 no-print">
      <div className="min-w-0">
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-500 sm:text-sm">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  );
}

const toneStyles = {
  blue: { iconBg: 'bg-blue-50 text-blue-600 ring-blue-100', accent: 'text-blue-700' },
  emerald: { iconBg: 'bg-emerald-50 text-emerald-600 ring-emerald-100', accent: 'text-emerald-700' },
  amber: { iconBg: 'bg-amber-50 text-amber-600 ring-amber-100', accent: 'text-amber-700' },
  rose: { iconBg: 'bg-rose-50 text-rose-600 ring-rose-100', accent: 'text-rose-700' },
  indigo: { iconBg: 'bg-indigo-50 text-indigo-600 ring-indigo-100', accent: 'text-indigo-700' },
  slate: { iconBg: 'bg-slate-100 text-slate-600 ring-slate-200', accent: 'text-slate-700' },
};

export function StatCard({ icon: Icon, label, value, subtext, tone = 'blue' }) {
  const t = toneStyles[tone] || toneStyles.blue;
  return (
    <div className="card card-hover page-enter group p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{value}</p>
          {subtext && <p className="mt-1 text-xs font-medium text-slate-500">{subtext}</p>}
        </div>
        {Icon && (
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 transition duration-200 group-hover:scale-105 ${t.iconBg}`}
          >
            <Icon className="h-5 w-5" strokeWidth={2} />
          </div>
        )}
      </div>
    </div>
  );
}

const badgeStyles = {
  blue: 'bg-blue-50 text-blue-700 ring-blue-200/80 [--dot:#2563eb]',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80 [--dot:#10b981]',
  rose: 'bg-rose-50 text-rose-700 ring-rose-200/80 [--dot:#f43f5e]',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200/80 [--dot:#f59e0b]',
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-200/80 [--dot:#6366f1]',
  slate: 'bg-slate-100 text-slate-700 ring-slate-200/80 [--dot:#64748b]',
};

export function Badge({ children, tone = 'blue', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className={`w-full ${maxWidth} max-h-[90vh] animate-pop-in overflow-hidden rounded-2xl bg-white shadow-elevated ring-1 ring-slate-200/90 flex flex-col`}>
        <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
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
    <div className="page-enter flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-white px-6 py-14 text-center">
      {Icon && (
        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-base font-bold text-slate-900">{title}</h3>
      {description && <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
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
