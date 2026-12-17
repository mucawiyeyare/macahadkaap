import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Building2, KeyRound, Pencil, Plus, Users } from 'lucide-react';
import api from '../services/api';
import { Badge, EmptyState, LoadingSpinner, Modal, PageHeader } from '../components/UI';

const DETAILS = [
  ['name', 'Institute name', { required: true }],
  ['code', 'Code (2-8 letters, used in IDs)', { required: true, pattern: '[A-Za-z0-9]{2,8}', maxLength: 8 }],
  ['arabicName', 'Arabic name (optional)', { dir: 'auto' }],
  ['address', 'Address', {}],
  ['phone', 'Phone', {}],
  ['email', 'Email', { type: 'email' }],
];
const PERSON = [
  ['fullName', 'Full name', { required: true }],
  ['email', 'Email', { type: 'email', required: true }],
  ['password', 'Password', { type: 'password', required: true, minLength: 6, autoComplete: 'new-password' }],
  ['phone', 'Phone', {}],
];
const errorText = (err) => err.response?.data?.message || 'Something went wrong.';

function Fields({ list, values, onChange }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {list.map(([key, label, props]) => (
        <label key={key} className="block">
          <span className="label-text">{label}</span>
          <input
            className="input-field"
            value={values[key] || ''}
            onChange={(e) => onChange({ ...values, [key]: e.target.value })}
            {...props}
          />
        </label>
      ))}
    </div>
  );
}

function SaveButtons({ saving, onCancel }) {
  return (
    <div className="flex flex-wrap justify-end gap-2 pt-2">
      <button type="button" className="btn-secondary" onClick={onCancel}>
        Cancel
      </button>
      <button type="submit" className="btn-primary" disabled={saving}>
        {saving ? 'Saving...' : 'Save'}
      </button>
    </div>
  );
}

function UsersModal({ institute, onClose, onChanged }) {
  const [users, setUsers] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const base = `/institutes/${institute._id}/users`;

  const load = useCallback(() => {
    api.get(base).then(({ data }) => setUsers(data)).catch((err) => toast.error(errorText(err)));
  }, [base]);
  useEffect(load, [load]);

  const run = async (request, message) => {
    setSaving(true);
    try {
      await request();
      toast.success(message);
      load();
      onChanged();
      return true;
    } catch (err) {
      toast.error(errorText(err));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const add = async (e) => {
    e.preventDefault();
    if (await run(() => api.post(base, form), 'User created')) setForm(null);
  };

  const resetPassword = (user) => {
    const newPassword = window.prompt(`New password for ${user.fullName} (at least 6 characters)`);
    if (newPassword) run(() => api.put(`${base}/${user._id}/reset-password`, { newPassword }), 'Password reset');
  };

  return (
    <Modal open onClose={onClose} title={`${institute.name} users`} subtitle="Teachers and students are added by the institute admin." size="lg">
      {form ? (
        <form onSubmit={add} className="space-y-3">
          <label className="block">
            <span className="label-text">Role</span>
            <select className="input-field" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="admin">Admin</option>
              <option value="accountant">Accountant</option>
            </select>
          </label>
          <Fields list={PERSON} values={form} onChange={setForm} />
          <SaveButtons saving={saving} onCancel={() => setForm(null)} />
        </form>
      ) : (
        <>
          <button type="button" className="btn-primary mb-4" onClick={() => setForm({ role: 'admin' })}>
            <Plus className="h-4 w-4" /> Add admin or accountant
          </button>
          {!users ? (
            <LoadingSpinner />
          ) : (
            <ul className="divide-y divide-slate-100">
              {users.map((u) => (
                <li key={u._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900">{u.fullName}</p>
                    <p className="break-all text-xs text-slate-500">{u.email}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={u.role === 'admin' ? 'blue' : 'slate'}>{u.role}</Badge>
                    <button type="button" className="btn-secondary !px-2.5 !py-1.5 text-xs" onClick={() => resetPassword(u)}>
                      <KeyRound className="h-3.5 w-3.5" /> Reset
                    </button>
                    <button
                      type="button"
                      className="btn-secondary !px-2.5 !py-1.5 text-xs"
                      disabled={saving}
                      onClick={() => run(() => api.put(`${base}/${u._id}/toggle-status`), 'Status updated')}
                    >
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Modal>
  );
}

export default function InstitutesPage() {
  const [institutes, setInstitutes] = useState(null);
  const [form, setForm] = useState(null); // { details, admin }
  const [managing, setManaging] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    api
      .get('/institutes')
      .then(({ data }) => setInstitutes(data))
      .catch((err) => toast.error(errorText(err)));
  }, []);
  useEffect(load, [load]);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { details, admin } = form;
      if (details._id) await api.put(`/institutes/${details._id}`, details);
      else await api.post('/institutes', { ...details, admin });
      toast.success('Institute saved');
      setForm(null);
      load();
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (institute) => {
    if (institute.isActive && !window.confirm(`Deactivate ${institute.name}? Its users will not be able to sign in.`)) return;
    try {
      await api.put(`/institutes/${institute._id}`, { isActive: !institute.isActive });
      load();
    } catch (err) {
      toast.error(errorText(err));
    }
  };

  if (!institutes) return <LoadingSpinner />;

  return (
    <div>
      <PageHeader
        title="Institutes"
        subtitle="Create institutes and their administrators. Each institute sees only its own data."
        actions={
          <button type="button" className="btn-primary" onClick={() => setForm({ details: {}, admin: {} })}>
            <Plus className="h-4 w-4" /> New institute
          </button>
        }
      />

      {institutes.length === 0 ? (
        <EmptyState icon={Building2} title="No institutes yet" description="Create the first institute and its admin." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {institutes.map((i) => (
            <div key={i._id} className="card flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="break-words text-base font-extrabold text-slate-900">{i.name}</h2>
                  <p className="text-xs text-slate-500">
                    {i.code}
                    {i.address && ` · ${i.address}`}
                  </p>
                </div>
                <Badge tone={i.isActive ? 'emerald' : 'rose'}>{i.isActive ? 'Active' : 'Inactive'}</Badge>
              </div>
              <dl className="my-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                {[
                  ['Admins', i.admins],
                  ['Teachers', i.teachers],
                  ['Students', i.students],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dd className="text-lg font-extrabold text-slate-900">{value}</dd>
                    <dt className="text-[11px] font-semibold text-slate-500">{label}</dt>
                  </div>
                ))}
              </dl>
              <div className="mt-auto flex flex-wrap gap-2">
                <button type="button" className="btn-secondary !py-2 text-xs" onClick={() => setManaging(i)}>
                  <Users className="h-4 w-4" /> Users
                </button>
                <button type="button" className="btn-secondary !py-2 text-xs" onClick={() => setForm({ details: i, admin: {} })}>
                  <Pencil className="h-4 w-4" /> Edit
                </button>
                <button type="button" className="btn-secondary !py-2 text-xs" onClick={() => toggle(i)}>
                  {i.isActive ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {form && (
        <Modal open onClose={() => setForm(null)} title={form.details._id ? 'Edit institute' : 'New institute'} size="lg">
          <form onSubmit={save} className="space-y-4">
            <Fields list={DETAILS} values={form.details} onChange={(details) => setForm({ ...form, details })} />
            {!form.details._id && (
              <>
                <h4 className="border-t border-slate-100 pt-4 text-sm font-extrabold text-slate-900">First administrator</h4>
                <Fields list={PERSON} values={form.admin} onChange={(admin) => setForm({ ...form, admin })} />
              </>
            )}
            <SaveButtons saving={saving} onCancel={() => setForm(null)} />
          </form>
        </Modal>
      )}
      {managing && <UsersModal institute={managing} onClose={() => setManaging(null)} onChanged={load} />}
    </div>
  );
}
