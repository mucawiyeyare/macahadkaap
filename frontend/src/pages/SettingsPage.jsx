import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Settings, Shield, Users, Save, KeyRound, Plus, Power, Wallet } from 'lucide-react';
import api from '../services/api';
import { PageHeader, Badge, SearchInput, Modal, LoadingSpinner, formatDate } from '../components/UI';

export default function SettingsPage() {
  const [tab, setTab] = useState('rules');
  const [rule, setRule] = useState(null);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [adminModal, setAdminModal] = useState(false);
  const [adminForm, setAdminForm] = useState({ fullName: '', email: '', password: '', phone: '', role: 'admin' });
  const [resetModal, setResetModal] = useState({ open: false, user: null, newPassword: '' });

  const fetchAll = useCallback(async () => {
    try {
      const [rRes, uRes] = await Promise.all([
        api.get('/grading-rules'),
        api.get('/auth/users', {
          params: {
            role: roleFilter !== 'all' ? roleFilter : undefined,
            search: search || undefined,
          },
        }),
      ]);
      setRule(rRes.data);
      setUsers(uRes.data);
    } catch {
      toast.error('Failed to load settings');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, search]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const updateGradeBand = (idx, field, value) => {
    setRule((prev) => {
      const copy = [...prev.gradeScale];
      copy[idx] = {
        ...copy[idx],
        [field]: ['minPercentage', 'maxPercentage', 'gpa'].includes(field) ? Number(value) : value,
      };
      return { ...prev, gradeScale: copy };
    });
  };

  const saveRule = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/grading-rules', rule);
      setRule(data);
      toast.success('Grading & promotion rules updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update rules');
    } finally {
      setSaving(false);
    }
  };

  const toggleUserStatus = async (u) => {
    try {
      await api.put(`/auth/users/${u._id}/toggle-status`);
      toast.success(`Updated account status for ${u.fullName}`);
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    }
  };

  const toggleFinance = async (u) => {
    try {
      const { data } = await api.put(`/auth/users/${u._id}/toggle-finance`);
      toast.success(data.message);
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change finance access');
    }
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    try {
      await api.post('/auth/users', { ...adminForm });
      toast.success('New Administrator account created');
      setAdminModal(false);
      setAdminForm({ fullName: '', email: '', password: '', phone: '', role: 'admin' });
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create admin');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/auth/users/${resetModal.user._id}/reset-password`, {
        newPassword: resetModal.newPassword,
      });
      toast.success(`Password reset for ${resetModal.user.fullName}`);
      setResetModal({ open: false, user: null, newPassword: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reset password');
    }
  };

  return (
    <div>
      <PageHeader
        title="System Rules & User Management"
        subtitle="Configure grading scales, pass percentage, and manage portal accounts."
        actions={
          tab === 'users' && (
            <button type="button" onClick={() => setAdminModal(true)} className="btn-primary">
              <Plus className="h-4 w-4" /> Add Staff Account
            </button>
          )
        }
      />

      <div className="mb-6 flex gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('rules')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${
            tab === 'rules' ? 'bg-blue-600 text-white' : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          <Settings className="h-4 w-4" /> Grading & Promotion Rules
        </button>
        <button
          type="button"
          onClick={() => setTab('users')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${
            tab === 'users' ? 'bg-blue-600 text-white' : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          <Users className="h-4 w-4" /> System Users ({users.length})
        </button>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : tab === 'rules' && rule ? (
        <form onSubmit={saveRule} className="space-y-6">
          <div className="card p-6 space-y-5">
            <h2 className="text-base font-bold text-slate-900">Promotion & Examination Policy</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="label-text">Pass / Promotion Threshold (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={rule.passPercentage}
                  onChange={(e) => setRule({ ...rule, passPercentage: Number(e.target.value) })}
                  className="input-field"
                />
                <p className="mt-1 text-xs text-slate-500">Default: 50% (≥50% PASS, &lt;50% FAIL)</p>
              </div>
              <div>
                <label className="label-text">First Assessment — Monthly Exam 1 (max marks)</label>
                <input
                  type="number"
                  min="1"
                  value={rule.defaultMonthly1MaxMarks}
                  onChange={(e) => setRule({ ...rule, defaultMonthly1MaxMarks: Number(e.target.value) })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">First Assessment — Midterm (max marks)</label>
                <input
                  type="number"
                  min="1"
                  value={rule.defaultMidtermMaxMarks}
                  onChange={(e) => setRule({ ...rule, defaultMidtermMaxMarks: Number(e.target.value) })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Second Assessment — Monthly Exam 2 (max marks)</label>
                <input
                  type="number"
                  min="1"
                  value={rule.defaultMonthly2MaxMarks}
                  onChange={(e) => setRule({ ...rule, defaultMonthly2MaxMarks: Number(e.target.value) })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Second Assessment — Final (max marks)</label>
                <input
                  type="number"
                  min="1"
                  value={rule.defaultFinalMaxMarks}
                  onChange={(e) => setRule({ ...rule, defaultFinalMaxMarks: Number(e.target.value) })}
                  className="input-field"
                />
              </div>
            </div>
            {(() => {
              const c1 = (rule.defaultMonthly1MaxMarks || 0) + (rule.defaultMidtermMaxMarks || 0);
              const c2 = (rule.defaultMonthly2MaxMarks || 0) + (rule.defaultFinalMaxMarks || 0);
              const good = c1 === 100 && c2 === 100;
              return (
                <p className={`text-xs font-semibold ${good ? 'text-emerald-700' : 'text-rose-600'}`}>
                  Card 1 total: {c1} · Card 2 total: {c2} — each card must equal 100.
                </p>
              );
            })()}

          </div>

          <div className="card p-6">
            <h2 className="mb-4 text-base font-bold text-slate-900">Grade Scale Configuration</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Grade</th>
                    <th className="px-4 py-3">Min %</th>
                    <th className="px-4 py-3">Max %</th>
                    <th className="px-4 py-3">GPA</th>
                    <th className="px-4 py-3">Remark</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rule.gradeScale.map((band, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-2.5 w-24">
                        <input
                          value={band.grade}
                          onChange={(e) => updateGradeBand(idx, 'grade', e.target.value)}
                          className="input-field py-1.5 font-bold"
                        />
                      </td>
                      <td className="px-4 py-2.5 w-28">
                        <input
                          type="number"
                          step="0.01"
                          value={band.minPercentage}
                          onChange={(e) => updateGradeBand(idx, 'minPercentage', e.target.value)}
                          className="input-field py-1.5"
                        />
                      </td>
                      <td className="px-4 py-2.5 w-28">
                        <input
                          type="number"
                          step="0.01"
                          value={band.maxPercentage}
                          onChange={(e) => updateGradeBand(idx, 'maxPercentage', e.target.value)}
                          className="input-field py-1.5"
                        />
                      </td>
                      <td className="px-4 py-2.5 w-24">
                        <input
                          type="number"
                          step="0.1"
                          value={band.gpa}
                          onChange={(e) => updateGradeBand(idx, 'gpa', e.target.value)}
                          className="input-field py-1.5"
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <input
                          value={band.remark}
                          onChange={(e) => updateGradeBand(idx, 'remark', e.target.value)}
                          className="input-field py-1.5"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 flex justify-end">
              <button type="submit" disabled={saving} className="btn-primary">
                <Save className="h-4 w-4" /> {saving ? 'Saving Policy...' : 'Save Grading Rules'}
              </button>
            </div>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="card p-4 flex flex-wrap gap-3">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search users by name or email..."
              className="flex-1 min-w-[220px]"
            />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="input-field w-40"
            >
              <option value="all">All Roles</option>
              <option value="accountant">Accountant</option>
              <option value="admin">Admin</option>
              <option value="teacher">Teacher</option>
              <option value="student">Student</option>
            </select>
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">User</th>
                    <th className="px-5 py-3.5">Role</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Last Login</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u._id} className="hover:bg-blue-50/20">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{u.fullName}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge
                          tone={u.role === 'admin' ? 'indigo' : u.role === 'teacher' ? 'blue' : 'slate'}
                        >
                          <Shield className="h-3 w-3" /> {u.role.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge tone={u.isActive ? 'emerald' : 'rose'}>
                          {u.isActive ? 'Active' : 'Disabled'}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">{formatDate(u.lastLogin)}</td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex justify-end gap-1.5">
                          {u.role === 'teacher' && (
                            <button
                              type="button"
                              onClick={() => toggleFinance(u)}
                              className={`rounded-lg p-2 ${
                                u.permissions?.includes('finance')
                                  ? 'bg-emerald-50 text-emerald-600'
                                  : 'text-slate-400 hover:bg-slate-100'
                              }`}
                              title={u.permissions?.includes('finance') ? 'Remove finance access' : 'Grant finance access'}
                            >
                              <Wallet className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setResetModal({ open: true, user: u, newPassword: '' })}
                            className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                            title="Reset Password"
                          >
                            <KeyRound className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleUserStatus(u)}
                            className={`rounded-lg p-2 ${
                              u.isActive
                                ? 'text-rose-500 hover:bg-rose-50'
                                : 'text-emerald-600 hover:bg-emerald-50'
                            }`}
                            title={u.isActive ? 'Deactivate User' : 'Activate User'}
                          >
                            <Power className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Create Admin Modal */}
      <Modal open={adminModal} onClose={() => setAdminModal(false)} title="Create Staff Account">
        <form onSubmit={handleCreateAdmin} className="space-y-4">
          <div>
            <label className="label-text">Role *</label>
            <select
              value={adminForm.role}
              onChange={(e) => setAdminForm({ ...adminForm, role: e.target.value })}
              className="input-field"
            >
              <option value="admin">Admin</option>
              <option value="accountant">Accountant (Finance only)</option>
            </select>
          </div>
          <div>
            <label className="label-text">Full Name *</label>
            <input
              required
              value={adminForm.fullName}
              onChange={(e) => setAdminForm({ ...adminForm, fullName: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Email *</label>
            <input
              type="email"
              required
              value={adminForm.email}
              onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Password *</label>
            <input
              type="password"
              minLength={6}
              required
              value={adminForm.password}
              onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Phone</label>
            <input
              value={adminForm.phone}
              onChange={(e) => setAdminForm({ ...adminForm, phone: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAdminModal(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Create Account
            </button>
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        open={resetModal.open}
        onClose={() => setResetModal({ open: false, user: null, newPassword: '' })}
        title={`Reset Password — ${resetModal.user?.fullName}`}
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <label className="label-text">New Password (min 6 chars) *</label>
            <input
              type="password"
              minLength={6}
              required
              value={resetModal.newPassword}
              onChange={(e) => setResetModal((p) => ({ ...p, newPassword: e.target.value }))}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setResetModal({ open: false, user: null, newPassword: '' })}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Reset Password
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
