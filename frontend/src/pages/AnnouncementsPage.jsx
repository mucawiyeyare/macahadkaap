import { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import {
  Bell,
  Megaphone,
  Plus,
  Pin,
  Check,
  CheckCheck,
  Trash2,
  Search,
  Award,
  ClipboardCheck,
  CreditCard,
  AlertTriangle,
  CalendarCheck,
  Users,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Modal, LoadingSpinner, EmptyState, formatDate } from '../components/UI';

const TYPE_META = {
  general: {
    label: 'General',
    icon: Megaphone,
    iconBg: 'bg-blue-50 text-blue-600 ring-blue-100',
    pill: 'bg-blue-50 text-blue-700 ring-blue-200/80',
  },
  exam: {
    label: 'Exam',
    icon: ClipboardCheck,
    iconBg: 'bg-indigo-50 text-indigo-600 ring-indigo-100',
    pill: 'bg-indigo-50 text-indigo-700 ring-indigo-200/80',
  },
  result: {
    label: 'Result',
    icon: Award,
    iconBg: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    pill: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
  },
  promotion: {
    label: 'Promotion',
    icon: Award,
    iconBg: 'bg-teal-50 text-teal-600 ring-teal-100',
    pill: 'bg-teal-50 text-teal-700 ring-teal-200/80',
  },
  fee: {
    label: 'Fee',
    icon: CreditCard,
    iconBg: 'bg-amber-50 text-amber-600 ring-amber-100',
    pill: 'bg-amber-50 text-amber-800 ring-amber-200/80',
  },
  attendance: {
    label: 'Attendance',
    icon: CalendarCheck,
    iconBg: 'bg-slate-100 text-slate-600 ring-slate-200',
    pill: 'bg-slate-100 text-slate-700 ring-slate-200/80',
  },
  urgent: {
    label: 'Urgent',
    icon: AlertTriangle,
    iconBg: 'bg-rose-50 text-rose-600 ring-rose-100',
    pill: 'bg-rose-50 text-rose-700 ring-rose-200/80',
  },
};

const FILTER_TABS = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'pinned', label: 'Pinned' },
  { key: 'result', label: 'Results & Promotion' },
  { key: 'exam', label: 'Exams' },
  { key: 'fee', label: 'Fees' },
  { key: 'urgent', label: 'Urgent' },
];

export default function AnnouncementsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const canPost = isAdmin;

  const [announcements, setAnnouncements] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [activeTab, setActiveTab] = useState('all');
  const [search, setSearch] = useState('');

  const [form, setForm] = useState({
    title: '',
    message: '',
    type: 'general',
    targetRole: 'all',
    targetClass: '',
    isPinned: false,
  });

  const fetchData = useCallback(async () => {
    try {
      const [aRes, cRes] = await Promise.all([
        api.get('/announcements'),
        canPost ? api.get('/classes') : Promise.resolve({ data: [] }),
      ]);
      setAnnouncements(aRes.data.announcements || []);
      setClasses(cRes.data || []);
    } catch {
      toast.error('Failed to load announcements');
    } finally {
      setLoading(false);
    }
  }, [canPost]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const unreadCount = useMemo(() => announcements.filter((a) => !a.isRead).length, [announcements]);
  const pinnedCount = useMemo(() => announcements.filter((a) => a.isPinned).length, [announcements]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return announcements.filter((a) => {
      if (activeTab === 'unread' && a.isRead) return false;
      if (activeTab === 'pinned' && !a.isPinned) return false;
      if (activeTab === 'result' && !['result', 'promotion'].includes(a.type)) return false;
      if (['exam', 'fee', 'urgent'].includes(activeTab) && a.type !== activeTab) return false;
      if (!q) return true;
      const text = [a.title, a.message, a.type, a.createdBy?.fullName, a.targetClass?.name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return text.includes(q);
    });
  }, [announcements, activeTab, search]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/announcements', {
        ...form,
        targetClass: form.targetClass || null,
      });
      toast.success('Announcement published');
      setModalOpen(false);
      setForm({ title: '', message: '', type: 'general', targetRole: 'all', targetClass: '', isPinned: false });
      await fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to publish announcement');
    } finally {
      setSaving(false);
    }
  };

  const markRead = async (id) => {
    try {
      await api.put(`/announcements/${id}/read`);
      setAnnouncements((prev) => prev.map((a) => (a._id === id ? { ...a, isRead: true } : a)));
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    const unread = announcements.filter((a) => !a.isRead);
    if (!unread.length) return;
    try {
      await Promise.all(unread.map((a) => api.put(`/announcements/${a._id}/read`)));
      setAnnouncements((prev) => prev.map((a) => ({ ...a, isRead: true })));
      toast.success('All notifications marked as read');
    } catch {
      toast.error('Failed to mark all as read');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this announcement?')) return;
    try {
      await api.delete(`/announcements/${id}`);
      toast.success('Announcement removed');
      fetchData();
    } catch {
      toast.error('Failed to delete announcement');
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Header Card */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card sm:px-6">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-glow">
            <Megaphone className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
                Notifications &amp; Announcements
              </h1>
              {unreadCount > 0 && (
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 ring-1 ring-blue-200/80">
                  {unreadCount} new
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Institute-wide notices, examination bulletins, promotion updates, and fee reminders.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="btn-secondary text-xs"
            >
              <CheckCheck className="h-4 w-4 text-blue-600" /> Mark All Read
            </button>
          )}
          {canPost && (
            <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4" /> Post Announcement
            </button>
          )}
        </div>
      </div>

      {/* Filter Pills + Search Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_TABS.map((tab) => {
            const active = activeTab === tab.key;
            const count =
              tab.key === 'all'
                ? announcements.length
                : tab.key === 'unread'
                ? unreadCount
                : tab.key === 'pinned'
                ? pinnedCount
                : null;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                {count !== null && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notices..."
            className="input-field py-2 pl-10 text-xs"
          />
        </div>
      </div>

      {/* Announcements Feed */}
      {loading ? (
        <LoadingSpinner label="Loading notifications..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={announcements.length === 0 ? 'No notifications yet' : 'No matching announcements'}
          description={
            announcements.length === 0
              ? 'Announcements and automated academic updates will appear here.'
              : 'Try switching the filter tab or clearing your search query.'
          }
          action={
            activeTab !== 'all' || search ? (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('all');
                  setSearch('');
                }}
                className="btn-secondary text-xs"
              >
                Reset Filters
              </button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((a) => {
            const meta = TYPE_META[a.type] || TYPE_META.general;
            const TypeIcon = meta.icon;
            const authorName = a.createdBy?.fullName || 'MachadKaab System';
            const authorInitial = authorName.charAt(0).toUpperCase();

            return (
              <article
                key={a._id}
                className={`group relative overflow-hidden rounded-2xl border bg-white p-5 shadow-card transition duration-200 hover:border-blue-200 hover:shadow-card-hover ${
                  !a.isRead
                    ? 'border-blue-200/80 ring-1 ring-blue-100/70'
                    : 'border-slate-200/80'
                }`}
              >
                {/* Unread vertical accent indicator */}
                {!a.isRead && (
                  <span className="absolute inset-y-0 left-0 w-1 bg-blue-600" />
                )}

                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    {/* Category Icon Tile */}
                    <div
                      className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ${meta.iconBg}`}
                    >
                      <TypeIcon className="h-5 w-5" strokeWidth={1.9} />
                    </div>

                    <div className="min-w-0 flex-1">
                      {/* Meta Chips */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ring-1 ring-inset ${meta.pill}`}
                        >
                          {meta.label}
                        </span>
                        {a.isPinned && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">
                            <Pin className="h-3 w-3" /> Pinned
                          </span>
                        )}
                        {a.targetClass && (
                          <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                            {a.targetClass.name}
                          </span>
                        )}
                        {!a.isRead && (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-600">
                            <span className="h-2 w-2 rounded-full bg-blue-600" />
                            Unread
                          </span>
                        )}
                      </div>

                      {/* Title & Message */}
                      <h3 className="mt-2 text-base font-extrabold tracking-tight text-slate-900">
                        {a.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{a.message}</p>

                      {/* Author & Date Footer */}
                      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-2 font-medium text-slate-600">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
                            {authorInitial}
                          </span>
                          {authorName}
                        </span>
                        <span>•</span>
                        <span>{formatDate(a.createdAt)}</span>
                        {a.targetRole && a.targetRole !== 'all' && (
                          <>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1 capitalize text-slate-500">
                              <Users className="h-3 w-3" /> {a.targetRole}s
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Actions */}
                  <div className="flex shrink-0 items-center gap-2 self-end sm:self-start">
                    {!a.isRead ? (
                      <button
                        type="button"
                        onClick={() => markRead(a._id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
                      >
                        <Check className="h-3.5 w-3.5" /> Mark Read
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-400">
                        <Check className="h-3 w-3" /> Read
                      </span>
                    )}
                    {user?.role === 'admin' && (
                      <button
                        type="button"
                        onClick={() => handleDelete(a._id)}
                        className="rounded-xl p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        title="Delete announcement"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Publish Announcement Modal (Admin only) */}
      {isAdmin && (
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Publish Announcement"
        subtitle="Send an official notice to students, teachers, or the entire institute."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="label-text">Title *</label>
            <input
              required
              placeholder="e.g. Midterm Examination Schedule Released"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Category</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="input-field"
              >
                <option value="general">General</option>
                <option value="exam">Examination</option>
                <option value="result">Results</option>
                <option value="promotion">Promotion</option>
                <option value="fee">Fee / Payment</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            {user?.role === 'admin' && (
              <div>
                <label className="label-text">Audience</label>
                <select
                  value={form.targetRole}
                  onChange={(e) => setForm({ ...form, targetRole: e.target.value })}
                  className="input-field"
                >
                  <option value="all">Everyone</option>
                  <option value="teacher">Teachers Only</option>
                  <option value="student">Students Only</option>
                </select>
              </div>
            )}
          </div>
          <div>
            <label className="label-text">Target Mustawa (Optional)</label>
            <select
              value={form.targetClass}
              onChange={(e) => setForm({ ...form, targetClass: e.target.value })}
              className="input-field"
            >
              <option value="">All Mustawas</option>
              {classes.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Message *</label>
            <textarea
              required
              rows={4}
              placeholder="Write the full announcement details..."
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="input-field"
            />
          </div>
          {user?.role === 'admin' && (
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={form.isPinned}
                onChange={(e) => setForm({ ...form, isPinned: e.target.checked })}
                className="h-4 w-4 rounded text-blue-600 focus:ring-blue-500"
              />
              <span>Pin this announcement to the top of the feed</span>
            </label>
          )}
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Publishing...' : 'Publish Announcement'}
            </button>
          </div>
        </form>
      </Modal>
      )}
    </div>
  );
}
