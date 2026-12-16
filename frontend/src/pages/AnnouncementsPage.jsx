import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Bell, Plus, Pin, Check, Trash2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, Badge, Modal, LoadingSpinner, EmptyState, formatDate } from '../components/UI';

const TYPE_TONE = {
  general: 'blue',
  exam: 'indigo',
  result: 'emerald',
  promotion: 'emerald',
  fee: 'amber',
  attendance: 'slate',
  urgent: 'rose',
};

export default function AnnouncementsPage() {
  const { user } = useAuth();
  const canPost = user?.role === 'admin' || user?.role === 'teacher';

  const [announcements, setAnnouncements] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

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
      setAnnouncements(aRes.data.announcements);
      setClasses(cRes.data);
    } catch {
      toast.error('Failed to load announcements');
    } finally {
      setLoading(false);
    }
  }, [canPost]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/announcements', {
        ...form,
        targetClass: form.targetClass || null,
      });
      toast.success('Announcement published');
      setModalOpen(false);
      setForm({ title: '', message: '', type: 'general', targetRole: 'all', targetClass: '', isPinned: false });
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to publish announcement');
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
    <div>
      <PageHeader
        title="Notifications & Announcements"
        subtitle="Institute-wide notices, examination bulletins, promotion updates, and fee reminders."
        actions={
          canPost && (
            <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4" /> Post Announcement
            </button>
          )
        }
      />

      {loading ? (
        <LoadingSpinner label="Loading notifications..." />
      ) : announcements.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="Announcements and automated academic updates will appear here."
        />
      ) : (
        <div className="space-y-3.5">
          {announcements.map((a) => (
            <div
              key={a._id}
              className={`card p-5 transition ${
                !a.isRead ? 'border-l-4 border-l-blue-600 bg-blue-50/20' : ''
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {a.isPinned && (
                      <Badge tone="indigo">
                        <Pin className="h-3 w-3" /> Pinned
                      </Badge>
                    )}
                    <Badge tone={TYPE_TONE[a.type] || 'blue'}>{a.type.toUpperCase()}</Badge>
                    {a.targetClass && <Badge tone="slate">{a.targetClass.name}</Badge>}
                    {!a.isRead && <Badge tone="amber">Unread</Badge>}
                  </div>
                  <h3 className="mt-2 text-base font-bold text-slate-900">{a.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{a.message}</p>
                  <p className="mt-3 text-xs text-slate-400">
                    Posted by {a.createdBy?.fullName || 'MachadKaab System'} · {formatDate(a.createdAt)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {!a.isRead && (
                    <button
                      type="button"
                      onClick={() => markRead(a._id)}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      <Check className="h-3.5 w-3.5" /> Mark Read
                    </button>
                  )}
                  {user?.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => handleDelete(a._id)}
                      className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Publish Announcement">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="label-text">Title *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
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
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="input-field"
            />
          </div>
          {user?.role === 'admin' && (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.isPinned}
                onChange={(e) => setForm({ ...form, isPinned: e.target.checked })}
                className="h-4 w-4 rounded text-blue-600"
              />
              Pin announcement to top
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Publish
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
