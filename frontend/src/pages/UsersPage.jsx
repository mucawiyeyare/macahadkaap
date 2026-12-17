import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Shield, KeyRound, Plus, Power, Wallet, Pencil } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, Badge, SearchInput, Modal, LoadingSpinner, formatDate } from '../components/UI';

export default function UsersPage() {
  const { user: me, refreshMe } = useAuth();
  const [editUser, setEditUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const [adminModal, setAdminModal] = useState(false);
  const [adminForm, setAdminForm] = useState({ fullName: '', email: '', password: '', phone: '', role: 'admin' });
  const [resetModal, setResetModal] = useState({ open: false, user: null, newPassword: '' });

  const fetchAll = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/users', {
        params: { role: roleFilter !== 'all' ? roleFilter : undefined, search: search || undefined },
      });
      setUsers(data);
    } catch {
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, search]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleEditUser = async (e) => {
    e.preventDefault();
    try {
      const { _id, fullName, email, phone, role } = editUser;
      await api.put(`/auth/users/${_id}`, { fullName, email, phone, role });
      toast.success('User updated');
      setEditUser(null);
      if (_id === me?._id) await refreshMe();
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update user');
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
      toast.success('User created');
      setAdminModal(false);
      setAdminForm({ fullName: '', email: '', password: '', phone: '', role: 'admin' });
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create user');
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
        title="Users & Roles"
        subtitle="Create user accounts and change their details."
        actions={
          <button type="button" onClick={() => setAdminModal(true)} className="btn-primary">
            <Plus className="h-4 w-4" /> Add User
          </button>
        }
      />

      {loading ? (
        <LoadingSpinner />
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
                            onClick={() => setEditUser({ ...u, phone: u.phone || '' })}
                            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
                            title="Edit User"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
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
      <Modal open={adminModal} onClose={() => setAdminModal(false)} title="Create User">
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

      <p className="mt-3 text-xs text-slate-500">
        Teachers and students are added from their own pages, where their class details are recorded.
      </p>

      <Modal open={Boolean(editUser)} onClose={() => setEditUser(null)} title="Edit User">
        {editUser && (
          <form onSubmit={handleEditUser} className="space-y-4">
            {['admin', 'accountant'].includes(editUser.role) && editUser._id !== me?._id && (
              <label className="block">
                <span className="label-text">Role</span>
                <select
                  value={editUser.role}
                  onChange={(e) => setEditUser({ ...editUser, role: e.target.value })}
                  className="input-field"
                >
                  <option value="admin">Admin</option>
                  <option value="accountant">Accountant (Finance only)</option>
                </select>
              </label>
            )}
            {[
              ['fullName', 'Full Name *', 'text', true],
              ['email', 'Email *', 'email', true],
              ['phone', 'Phone', 'tel', false],
            ].map(([key, label, type, required]) => (
              <label key={key} className="block">
                <span className="label-text">{label}</span>
                <input
                  type={type}
                  required={required}
                  value={editUser[key]}
                  onChange={(e) => setEditUser({ ...editUser, [key]: e.target.value })}
                  className="input-field"
                />
              </label>
            ))}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditUser(null)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Save Changes
              </button>
            </div>
          </form>
        )}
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
