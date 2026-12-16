import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { UserCircle, Lock, TrendingUp, Save } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, Badge, formatDate } from '../components/UI';

export default function ProfilePage() {
  const { user, profile, refreshMe } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [savingPassword, setSavingPassword] = useState(false);

  const [promotions, setPromotions] = useState([]);

  useEffect(() => {
    if (user?.role === 'student') {
      api
        .get('/promotions/my-history')
        .then(({ data }) => setPromotions(data))
        .catch(() => {});
    }
  }, [user]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.put('/auth/profile', { fullName, phone });
      await refreshMe();
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirm) {
      toast.error('New passwords do not match');
      return;
    }
    setSavingPassword(true);
    try {
      await api.put('/auth/change-password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      toast.success('Password changed successfully');
      setPasswords({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="My Profile & Account Security"
        subtitle="Manage your personal information, password, and academic progression record."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Account Details */}
        <div className="card p-6">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-lg font-bold text-white">
              {user?.fullName?.[0]?.toUpperCase()}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">{user?.fullName}</h2>
              <div className="mt-0.5 flex items-center gap-2">
                <Badge tone="blue">{user?.role?.toUpperCase()}</Badge>
                {profile?.studentId && (
                  <span className="font-mono text-xs text-slate-500">{profile.studentId}</span>
                )}
                {profile?.employeeId && (
                  <span className="font-mono text-xs text-slate-500">{profile.employeeId}</span>
                )}
              </div>
            </div>
          </div>

          {user?.role === 'student' && profile && (
            <div className="mb-5 grid grid-cols-2 gap-3 rounded-xl bg-blue-50/60 p-4 text-xs">
              <div>
                <p className="text-slate-500">Current Mustawa</p>
                <p className="mt-0.5 font-bold text-slate-900">{profile.currentClass?.name}</p>
              </div>
              <div>
                <p className="text-slate-500">Academic Year</p>
                <p className="mt-0.5 font-bold text-slate-900">{profile.currentAcademicYear?.name}</p>
              </div>
              <div>
                <p className="text-slate-500">Guardian</p>
                <p className="mt-0.5 font-semibold text-slate-800">{profile.guardianName}</p>
              </div>
              <div>
                <p className="text-slate-500">Status</p>
                <Badge tone={profile.status === 'graduated' ? 'indigo' : 'emerald'}>
                  {profile.status}
                </Badge>
              </div>
            </div>
          )}

          <form onSubmit={handleProfileSave} className="space-y-4">
            <div>
              <label className="label-text">Full Name</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Email Address</label>
              <input disabled value={user?.email || ''} className="input-field" />
            </div>
            <div>
              <label className="label-text">Phone Number</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="input-field"
              />
            </div>
            <button type="submit" disabled={savingProfile} className="btn-primary">
              <Save className="h-4 w-4" /> {savingProfile ? 'Saving...' : 'Update Profile'}
            </button>
          </form>
        </div>

        {/* Change Password */}
        <div className="card p-6">
          <div className="mb-5 flex items-center gap-2.5">
            <Lock className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">Change Password</h2>
          </div>
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div>
              <label className="label-text">Current Password *</label>
              <input
                type="password"
                required
                value={passwords.currentPassword}
                onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">New Password (min 6 chars) *</label>
              <input
                type="password"
                minLength={6}
                required
                value={passwords.newPassword}
                onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Confirm New Password *</label>
              <input
                type="password"
                minLength={6}
                required
                value={passwords.confirm}
                onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                className="input-field"
              />
            </div>
            <button type="submit" disabled={savingPassword} className="btn-secondary">
              <UserCircle className="h-4 w-4 text-blue-600" />{' '}
              {savingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>
      </div>

      {/* Student Promotion & Academic Progression History */}
      {user?.role === 'student' && (
        <div className="card mt-6 p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <TrendingUp className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">Academic Promotion History</h2>
          </div>
          {promotions.length === 0 ? (
            <p className="text-sm text-slate-500">
              Your mustawa promotion records will be listed here after Final results are published.
            </p>
          ) : (
            <div className="space-y-3">
              {promotions.map((p) => (
                <div
                  key={p._id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {p.academicYear?.name}: {p.fromClass?.name} →{' '}
                      {p.outcome === 'graduated'
                        ? 'Graduated'
                        : p.toClass?.name || p.fromClass?.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Combined Score: <strong>{p.combinedPercentage}%</strong> (Grade {p.grade}) ·
                      Evaluated on {formatDate(p.executedAt)}
                    </p>
                  </div>
                  <Badge
                    tone={
                      p.outcome === 'promoted'
                        ? 'emerald'
                        : p.outcome === 'graduated'
                        ? 'indigo'
                        : 'rose'
                    }
                  >
                    {p.outcome.toUpperCase()}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
