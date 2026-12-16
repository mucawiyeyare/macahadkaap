import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Plus, Edit2, Trash2, BookOpenCheck, Users, X } from 'lucide-react';
import api from '../services/api';
import {
  PageHeader,
  Badge,
  SearchInput,
  Modal,
  LoadingSpinner,
  EmptyState,
} from '../components/UI';

const initialForm = {
  fullName: '',
  email: '',
  password: '',
  phone: '',
  gender: 'male',
  qualification: '',
  monthlySalary: '',
  specialization: '',
  address: '',
  status: 'active',
};

export default function TeachersPage() {
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [years, setYears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);

  // Assignment modal
  const [assignModal, setAssignModal] = useState({ open: false, teacher: null, list: [] });
  const [newAssign, setNewAssign] = useState({ class: '', subject: '', academicYear: '' });

  const fetchData = useCallback(async () => {
    try {
      const [tRes, cRes, sRes, yRes] = await Promise.all([
        api.get('/teachers', { params: { search: search || undefined } }),
        api.get('/classes'),
        api.get('/subjects'),
        api.get('/academic-years'),
      ]);
      setTeachers(tRes.data);
      setClasses(cRes.data);
      setSubjects(sRes.data);
      setYears(yRes.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load teachers');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openCreate = () => {
    setEditing(null);
    setForm(initialForm);
    setModalOpen(true);
  };

  const openEdit = (t) => {
    setEditing(t);
    setForm({
      fullName: t.user?.fullName || '',
      email: t.user?.email || '',
      password: '',
      phone: t.user?.phone || '',
      gender: t.gender || 'male',
      qualification: t.qualification || '',
      monthlySalary: t.monthlySalary || '',
      specialization: t.specialization || '',
      address: t.address || '',
      status: t.status || 'active',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const payload = { ...form };
        delete payload.password;
        await api.put(`/teachers/${editing._id}`, payload);
        toast.success('Teacher updated successfully');
      } else {
        await api.post('/teachers', form);
        toast.success('Teacher registered successfully');
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save teacher');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (t) => {
    if (!window.confirm(`Delete teacher ${t.user?.fullName} (${t.employeeId})?`)) return;
    try {
      await api.delete(`/teachers/${t._id}`);
      toast.success('Teacher deleted');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete teacher');
    }
  };

  const openAssignments = (teacher) => {
    const currentYear = years.find((y) => y.isCurrent) || years[0];
    setAssignModal({
      open: true,
      teacher,
      list: (teacher.assignments || []).map((a) => ({
        class: a.class?._id || a.class,
        className: a.class?.name || '',
        subject: a.subject?._id || a.subject,
        subjectName: a.subject?.name || '',
        academicYear: a.academicYear?._id || a.academicYear,
        academicYearName: a.academicYear?.name || '',
      })),
    });
    setNewAssign({
      class: classes[0]?._id || '',
      subject: subjects[0]?._id || '',
      academicYear: currentYear?._id || '',
    });
  };

  const addAssignmentRow = () => {
    if (!newAssign.class || !newAssign.subject || !newAssign.academicYear) {
      toast.error('Please select mustawa, subject, and academic year');
      return;
    }
    const exists = assignModal.list.some(
      (a) =>
        a.class === newAssign.class &&
        a.subject === newAssign.subject &&
        a.academicYear === newAssign.academicYear
    );
    if (exists) {
      toast.error('This mustawa & subject assignment is already added');
      return;
    }
    const cls = classes.find((c) => c._id === newAssign.class);
    const subj = subjects.find((s) => s._id === newAssign.subject);
    const yr = years.find((y) => y._id === newAssign.academicYear);

    setAssignModal((prev) => ({
      ...prev,
      list: [
        ...prev.list,
        {
          class: newAssign.class,
          className: cls?.name || '',
          subject: newAssign.subject,
          subjectName: subj?.name || '',
          academicYear: newAssign.academicYear,
          academicYearName: yr?.name || '',
        },
      ],
    }));
  };

  const removeAssignmentRow = (idx) => {
    setAssignModal((prev) => ({
      ...prev,
      list: prev.list.filter((_, i) => i !== idx),
    }));
  };

  const saveAssignments = async () => {
    setSaving(true);
    try {
      await api.put(`/teachers/${assignModal.teacher._id}/assignments`, {
        assignments: assignModal.list.map((a) => ({
          class: a.class,
          subject: a.subject,
          academicYear: a.academicYear,
        })),
      });
      toast.success('Teacher mustawa & subject assignments saved');
      setAssignModal({ open: false, teacher: null, list: [] });
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update assignments');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Teacher Management"
        subtitle="Register faculty members and restrict each teacher to their assigned Mustawas and subjects."
        actions={
          <button type="button" onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" /> Register Teacher
          </button>
        }
      />

      <div className="card mb-6 p-4">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search teacher ID, name, email, or specialization..."
          className="max-w-md"
        />
      </div>

      {loading ? (
        <LoadingSpinner label="Loading faculty directory..." />
      ) : teachers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No teachers found"
          description="Register a teacher and assign them to Mustawas and subjects."
          action={
            <button type="button" onClick={openCreate} className="btn-primary">
              <Plus className="h-4 w-4" /> Register Teacher
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {teachers.map((t) => (
            <div key={t._id} className="card p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700">
                        {t.employeeId}
                      </span>
                      <Badge tone={t.status === 'active' ? 'emerald' : 'amber'}>{t.status}</Badge>
                    </div>
                    <h3 className="mt-2 text-base font-bold text-slate-900">{t.user?.fullName}</h3>
                    <p className="text-xs text-slate-500">
                      {t.user?.email} {t.user?.phone ? `· ${t.user.phone}` : ''}
                    </p>
                    {t.qualification && (
                      <p className="mt-1 text-xs text-slate-600">
                        {t.qualification} {t.specialization ? `— ${t.specialization}` : ''}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(t)}
                      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                      title="Edit Teacher"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(t)}
                      className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"
                      title="Delete Teacher"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Assigned Mustawas & Subjects */}
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Assigned Mustawas & Subjects ({t.assignments?.length || 0})
                  </p>
                  {t.assignments?.length === 0 ? (
                    <p className="text-xs italic text-slate-400">No assignments configured yet.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {t.assignments.map((a, idx) => (
                        <Badge key={a._id || idx} tone="blue">
                          {a.class?.name} · {a.subject?.name}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => openAssignments(t)}
                  className="btn-secondary text-xs"
                >
                  <BookOpenCheck className="h-4 w-4 text-blue-600" /> Manage Mustawa & Subject Assignments
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Teacher Create/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Teacher — ${editing.employeeId}` : 'Register New Teacher'}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Full Name *</label>
              <input
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Email Address *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input-field"
              />
            </div>
            {!editing && (
              <div>
                <label className="label-text">Initial Password</label>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="input-field"
                  placeholder="Defaults to Password123!"
                />
              </div>
            )}
            <div>
              <label className="label-text">Phone Number</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Monthly Salary ($)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.monthlySalary}
                onChange={(e) => setForm({ ...form, monthlySalary: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Qualification</label>
              <input
                value={form.qualification}
                onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                className="input-field"
                placeholder="e.g. M.Sc. Computer Science"
              />
            </div>
            <div>
              <label className="label-text">Specialization</label>
              <input
                value={form.specialization}
                onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                className="input-field"
                placeholder="e.g. Mathematics & Physics"
              />
            </div>
            <div>
              <label className="label-text">Gender</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="input-field"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
            {editing && (
              <div>
                <label className="label-text">Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="input-field"
                >
                  <option value="active">Active</option>
                  <option value="on_leave">On Leave</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            )}
            <div className="sm:col-span-2">
              <label className="label-text">Address</label>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="input-field"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Register Teacher'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Mustawa & Subject Assignment Modal */}
      <Modal
        open={assignModal.open}
        onClose={() => setAssignModal({ open: false, teacher: null, list: [] })}
        title="Assign Mustawas & Subjects"
        subtitle={
          assignModal.teacher
            ? `${assignModal.teacher.user?.fullName} (${assignModal.teacher.employeeId}) — Teachers can only view & grade assigned pairs.`
            : ''
        }
        size="lg"
      >
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-blue-100 bg-blue-50/50 p-4 sm:grid-cols-4">
            <select
              value={newAssign.class}
              onChange={(e) => setNewAssign({ ...newAssign, class: e.target.value })}
              className="input-field"
            >
              <option value="">Mustawa</option>
              {classes.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={newAssign.subject}
              onChange={(e) => setNewAssign({ ...newAssign, subject: e.target.value })}
              className="input-field"
            >
              <option value="">Subject</option>
              {subjects.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={newAssign.academicYear}
              onChange={(e) => setNewAssign({ ...newAssign, academicYear: e.target.value })}
              className="input-field"
            >
              <option value="">Academic Year</option>
              {years.map((y) => (
                <option key={y._id} value={y._id}>
                  {y.name}
                </option>
              ))}
            </select>
            <button type="button" onClick={addAssignmentRow} className="btn-primary">
              <Plus className="h-4 w-4" /> Add
            </button>
          </div>

          <div className="space-y-2">
            {assignModal.list.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-sm text-slate-400">
                No mustawa/subject assignments yet. Add at least one above.
              </p>
            ) : (
              assignModal.list.map((a, idx) => (
                <div
                  key={`${a.class}_${a.subject}_${idx}`}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-2.5 text-sm"
                >
                  <div>
                    <span className="font-semibold text-slate-900">{a.className}</span>
                    <span className="mx-2 text-slate-300">•</span>
                    <span className="font-medium text-blue-700">{a.subjectName}</span>
                    <span className="mx-2 text-slate-300">•</span>
                    <span className="text-xs text-slate-500">{a.academicYearName}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeAssignmentRow(idx)}
                    className="rounded-lg p-1 text-rose-500 hover:bg-rose-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setAssignModal({ open: false, teacher: null, list: [] })}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="button" disabled={saving} onClick={saveAssignments} className="btn-primary">
              {saving ? 'Saving...' : 'Save Assignments'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
