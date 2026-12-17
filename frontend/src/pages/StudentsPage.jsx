import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Plus,
  Edit2,
  Trash2,
  FileText,
  History,
  GraduationCap,
  UserCheck,
  Users,
  Award,
  AlertTriangle,
} from 'lucide-react';
import api from '../services/api';
import {
  PageHeader,
  StatCard,
  Badge,
  SearchInput,
  Modal,
  LoadingSpinner,
  EmptyState,
  formatDate,
} from '../components/UI';
import StudentProfileView from './StudentProfileView';

const initialForm = {
  fullName: '',
  email: '',
  password: '',
  phone: '',
  gender: 'male',
  dateOfBirth: '',
  guardianName: '',
  guardianPhone: '',
  address: '',
  currentClass: '',
  currentAcademicYear: '',
  status: 'active',
};

export default function StudentsPage() {
  const navigate = useNavigate();
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [years, setYears] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);

  const [historyModal, setHistoryModal] = useState({ open: false, data: null, loading: false });

  // Full in-page student detail profile
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const loadStudentProfile = useCallback(async (id) => {
    if (!id) return;
    setProfileLoading(true);
    try {
      const { data } = await api.get(`/students/${id}/profile`);
      setProfileData(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Xogta ardayga lama soo rari karin');
      setSelectedStudentId(null);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  const openProfile = (stu) => {
    setSelectedStudentId(stu._id);
    loadStudentProfile(stu._id);
  };

  // Selection & delete confirmation modals
  const [selectedIds, setSelectedIds] = useState([]);
  const [deleteModal, setDeleteModal] = useState({
    open: false,
    mode: 'single', // 'single' | 'bulk'
    student: null,
    loadingImpact: false,
    impact: null,
    deleting: false,
  });

  const fetchData = useCallback(async () => {
    try {
      const [stuRes, clsRes, yrRes] = await Promise.all([
        api.get('/students', {
          params: {
            classId: classFilter !== 'all' ? classFilter : undefined,
            status: statusFilter !== 'all' ? statusFilter : undefined,
            search: search || undefined,
          },
        }),
        api.get('/classes'),
        api.get('/academic-years'),
      ]);
      setStudents(stuRes.data);
      setClasses(clsRes.data);
      setYears(yrRes.data);
      setSelectedIds((prev) =>
        prev.filter((id) => stuRes.data.some((s) => s._id === id))
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load students');
    } finally {
      setLoading(false);
    }
  }, [classFilter, statusFilter, search]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openCreate = () => {
    const currentYr = years.find((y) => y.isCurrent) || years[0];
    setEditing(null);
    setForm({
      ...initialForm,
      currentClass: classes[0]?._id || '',
      currentAcademicYear: currentYr?._id || '',
    });
    setModalOpen(true);
  };

  const openEdit = (stu) => {
    setEditing(stu);
    setForm({
      fullName: stu.user?.fullName || '',
      email: stu.user?.email || '',
      password: '',
      phone: stu.user?.phone || '',
      gender: stu.gender || 'male',
      dateOfBirth: stu.dateOfBirth ? stu.dateOfBirth.slice(0, 10) : '',
      guardianName: stu.guardianName || '',
      guardianPhone: stu.guardianPhone || '',
      address: stu.address || '',
      currentClass: stu.currentClass?._id || '',
      currentAcademicYear: stu.currentAcademicYear?._id || '',
      status: stu.status || 'active',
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
        await api.put(`/students/${editing._id}`, payload);
        toast.success('Student record updated successfully');
      } else {
        await api.post('/students', form);
        toast.success('Student registered with unique Student ID');
      }
      setModalOpen(false);
      await fetchData();
      if (selectedStudentId) await loadStudentProfile(selectedStudentId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save student');
    } finally {
      setSaving(false);
    }
  };

  const closeDeleteModal = () => {
    if (deleteModal.deleting) return;
    setDeleteModal({
      open: false,
      mode: 'single',
      student: null,
      loadingImpact: false,
      impact: null,
      deleting: false,
    });
  };

  const openSingleDelete = async (stu) => {
    setDeleteModal({
      open: true,
      mode: 'single',
      student: stu,
      loadingImpact: true,
      impact: null,
      deleting: false,
    });
    try {
      const { data } = await api.get(`/students/${stu._id}/delete-impact`);
      setDeleteModal((prev) =>
        prev.student?._id === stu._id ? { ...prev, loadingImpact: false, impact: data } : prev
      );
    } catch {
      setDeleteModal((prev) =>
        prev.student?._id === stu._id ? { ...prev, loadingImpact: false } : prev
      );
    }
  };

  const openBulkDelete = () => {
    if (selectedIds.length === 0) return;
    setDeleteModal({
      open: true,
      mode: 'bulk',
      student: null,
      loadingImpact: false,
      impact: null,
      deleting: false,
    });
  };

  const confirmDeleteStudents = async () => {
    setDeleteModal((prev) => ({ ...prev, deleting: true }));
    try {
      if (deleteModal.mode === 'bulk') {
        const { data } = await api.post('/students/bulk-delete', { studentIds: selectedIds });
        toast.success(data.message || `${selectedIds.length} student(s) deleted`);
        setSelectedIds([]);
      } else if (deleteModal.student) {
        const { data } = await api.delete(`/students/${deleteModal.student._id}`);
        toast.success(data.message || 'Student deleted');
        setSelectedIds((prev) => prev.filter((id) => id !== deleteModal.student._id));
      }
      setDeleteModal({
        open: false,
        mode: 'single',
        student: null,
        loadingImpact: false,
        impact: null,
        deleting: false,
      });
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete student(s)');
      setDeleteModal((prev) => ({ ...prev, deleting: false }));
    }
  };

  const toggleSelectAll = () => {
    if (students.length > 0 && selectedIds.length === students.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(students.map((s) => s._id));
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const openHistory = async (stu) => {
    setHistoryModal({ open: true, data: null, loading: true });
    try {
      const { data } = await api.get(`/students/${stu._id}`);
      setHistoryModal({ open: true, data, loading: false });
    } catch {
      toast.error('Failed to load student academic history');
      setHistoryModal({ open: false, data: null, loading: false });
    }
  };

  const activeCount = students.filter((s) => s.status === 'active').length;
  const gradCount = students.filter((s) => s.status === 'graduated').length;

  return (
    <div>
      {selectedStudentId ? (
        <StudentProfileView
          profile={profileData}
          loading={profileLoading}
          onBack={() => {
            setSelectedStudentId(null);
            setProfileData(null);
          }}
          onEdit={openEdit}
          onDelete={(stu) => openSingleDelete(stu)}
          onReportCard={(stu) => navigate(`/report-card/${stu._id}`)}
          onCertificate={(stu) => navigate(`/certificate/${stu._id}`)}
        />
      ) : (
        <>
      <PageHeader
        title="Student Management"
        subtitle="Riix arday kasta si aad u aragto xogtiisa buuxda (profile, maaliyadda, xaadirinta, iyo imtixaannada)."
        actions={
          <button type="button" onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" /> Register Student
          </button>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard icon={Users} label="Listed Students" value={students.length} tone="blue" />
        <StatCard icon={UserCheck} label="Active Enrolled" value={activeCount} tone="emerald" />
        <StatCard icon={Award} label="Graduated" value={gradCount} tone="indigo" />
      </div>

      {/* Filters */}
      <div className="card mb-6 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search ID, name, email, guardian..."
            className="md:col-span-2"
          />
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="input-field"
          >
            <option value="all">All Mustawas</option>
            {classes.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name} {c.isFinalClass ? '(Final)' : ''}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="graduated">Graduated</option>
            <option value="suspended">Suspended</option>
            <option value="withdrawn">Withdrawn</option>
          </select>
        </div>
      </div>

      {/* Bulk Selection Bar */}
      {selectedIds.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3.5 shadow-sm">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-rose-900">
            <span className="flex h-6 min-w-[24px] items-center justify-center rounded-full bg-rose-600 px-2 text-xs font-bold text-white">
              {selectedIds.length}
            </span>
            <span>
              student{selectedIds.length === 1 ? '' : 's'} selected
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="btn-secondary py-1.5 text-xs"
            >
              Clear Selection
            </button>
            <button
              type="button"
              onClick={openBulkDelete}
              className="btn-danger py-1.5 text-xs"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete Selected ({selectedIds.length})
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      {loading ? (
        <LoadingSpinner label="Loading student directory..." />
      ) : students.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No students match your filters"
          description="Try clearing search filters or register a new student."
          action={
            <button type="button" onClick={openCreate} className="btn-primary">
              <Plus className="h-4 w-4" /> Register Student
            </button>
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="w-10 px-4 py-3.5">
                    <input
                      type="checkbox"
                      checked={students.length > 0 && selectedIds.length === students.length}
                      onChange={toggleSelectAll}
                      aria-label="Select all students"
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                  </th>
                  <th className="px-5 py-3.5">Student ID</th>
                  <th className="px-5 py-3.5">Student Name</th>
                  <th className="px-5 py-3.5">Mustawa & Year</th>
                  <th className="px-5 py-3.5">Guardian</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((stu) => {
                  const isSelected = selectedIds.includes(stu._id);
                  return (
                  <tr
                    key={stu._id}
                    onClick={() => openProfile(stu)}
                    className={`cursor-pointer transition ${
                      isSelected ? 'bg-rose-50/40' : 'hover:bg-blue-50/40'
                    }`}
                  >
                    <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectOne(stu._id)}
                        aria-label={`Select ${stu.user?.fullName || stu.studentId}`}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-blue-700">
                      {stu.studentId}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{stu.user?.fullName}</p>
                      <p className="text-xs text-slate-500">{stu.user?.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-800">{stu.currentClass?.name || '—'}</p>
                      <p className="text-xs text-slate-500">{stu.currentAcademicYear?.name || '—'}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-slate-800">{stu.guardianName}</p>
                      <p className="text-xs text-slate-500">{stu.guardianPhone}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        tone={
                          stu.status === 'active'
                            ? 'emerald'
                            : stu.status === 'graduated'
                            ? 'indigo'
                            : 'rose'
                        }
                      >
                        {stu.status === 'graduated' ? 'Graduate' : stu.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        {stu.status === 'graduated' && (
                          <button
                            type="button"
                            onClick={() => navigate(`/certificate/${stu._id}`)}
                            title="Graduation Certificate"
                            className="rounded-lg bg-amber-50 p-2 text-amber-700 hover:bg-amber-100"
                          >
                            <Award className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => navigate(`/report-card/${stu._id}`)}
                          title="Printable Report Card"
                          className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                        >
                          <FileText className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openHistory(stu)}
                          title="Academic & Promotion History"
                          className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"
                        >
                          <History className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(stu)}
                          title="Edit Student"
                          aria-label={`Edit ${stu.user?.fullName || stu.studentId}`}
                          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openSingleDelete(stu)}
                          title="Delete Student"
                          aria-label={`Delete ${stu.user?.fullName || stu.studentId}`}
                          className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
        </>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Student — ${editing.studentId}` : 'Register New Student'}
        subtitle={
          editing
            ? 'Update student profile, guardian details, and mustawa assignment.'
            : 'A unique Student ID (MK-YYYY-XXXX) will be generated automatically.'
        }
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
                placeholder="e.g. Amina Abdullahi"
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
                placeholder="student@machadkaab.edu"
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
            <div>
              <label className="label-text">Date of Birth</label>
              <input
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Mustawa *</label>
              <select
                required
                value={form.currentClass}
                onChange={(e) => setForm({ ...form, currentClass: e.target.value })}
                className="input-field"
              >
                <option value="">Select Mustawa</option>
                {classes.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Academic Year *</label>
              <select
                required
                value={form.currentAcademicYear}
                onChange={(e) => setForm({ ...form, currentAcademicYear: e.target.value })}
                className="input-field"
              >
                <option value="">Select Academic Year</option>
                {years.map((y) => (
                  <option key={y._id} value={y._id}>
                    {y.name} {y.isCurrent ? '(Current)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Guardian Name *</label>
              <input
                required
                value={form.guardianName}
                onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                className="input-field"
                placeholder="Parent or guardian name"
              />
            </div>
            <div>
              <label className="label-text">Guardian Phone *</label>
              <input
                required
                value={form.guardianPhone}
                onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                className="input-field"
                placeholder="+252 61 ..."
              />
            </div>
            {editing && (
              <div>
                <label className="label-text">Enrollment Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="input-field"
                >
                  <option value="active">Active</option>
                  <option value="graduated">Graduated</option>
                  <option value="suspended">Suspended</option>
                  <option value="withdrawn">Withdrawn</option>
                </select>
              </div>
            )}
            <div className="sm:col-span-2">
              <label className="label-text">Residential Address</label>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="input-field"
                placeholder="District, City"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-4">
            <div>
              {editing && (
                <button
                  type="button"
                  onClick={() => {
                    const stuToDelete = editing;
                    setModalOpen(false);
                    openSingleDelete(stuToDelete);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete Student
                </button>
              )}
            </div>
            <div className="flex gap-2.5">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Register Student'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Academic & Promotion History Modal */}
      <Modal
        open={historyModal.open}
        onClose={() => setHistoryModal({ open: false, data: null, loading: false })}
        title="Student Academic & Promotion History"
        subtitle={
          historyModal.data?.student
            ? `${historyModal.data.student.user?.fullName} (${historyModal.data.student.studentId})`
            : ''
        }
        size="lg"
      >
        {historyModal.loading ? (
          <LoadingSpinner label="Loading academic history..." />
        ) : (
          historyModal.data && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-3">
                <div>
                  <p className="text-xs text-slate-500">Current Mustawa</p>
                  <p className="font-semibold text-slate-900">
                    {historyModal.data.student.currentClass?.name}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Academic Year</p>
                  <p className="font-semibold text-slate-900">
                    {historyModal.data.student.currentAcademicYear?.name}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Status</p>
                  <Badge tone={historyModal.data.student.status === 'graduated' ? 'indigo' : 'emerald'}>
                    {historyModal.data.student.status}
                  </Badge>
                </div>
              </div>

              <div>
                <h4 className="mb-2.5 text-sm font-bold text-slate-800">Promotion Decisions</h4>
                {historyModal.data.promotions?.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                    No promotion evaluations recorded yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {historyModal.data.promotions.map((p) => (
                      <div
                        key={p._id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3.5"
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {p.academicYear?.name} · {p.fromClass?.name} →{' '}
                            {p.outcome === 'graduated'
                              ? 'Graduated'
                              : p.toClass?.name || p.fromClass?.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            Combined Score: <strong>{p.combinedPercentage}%</strong> (Grade {p.grade}) ·{' '}
                            {formatDate(p.executedAt)}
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
            </div>
          )
        )}
      </Modal>

      {/* Delete Student(s) Confirmation Modal */}
      <Modal
        open={deleteModal.open}
        onClose={closeDeleteModal}
        title={
          deleteModal.mode === 'bulk'
            ? `Delete ${selectedIds.length} Selected Student(s)`
            : `Delete Student — ${deleteModal.student?.user?.fullName || deleteModal.student?.studentId || ''}`
        }
        subtitle="Permanently remove student account(s) and all linked academic records."
      >
        {deleteModal.loadingImpact ? (
          <LoadingSpinner label="Checking linked student records..." />
        ) : (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-sm text-rose-900">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <p className="font-semibold">
                  {deleteModal.mode === 'bulk'
                    ? `Are you sure you want to permanently delete ${selectedIds.length} selected student(s)?`
                    : `Are you sure you want to permanently delete ${deleteModal.student?.user?.fullName} (${deleteModal.student?.studentId})?`}
                </p>
                <p className="mt-1 text-xs text-rose-800">
                  This action cannot be undone. Login credentials, exam results, attendance logs,
                  fee receipts, promotion history, and graduation certificates for{' '}
                  {deleteModal.mode === 'bulk' ? 'these students' : 'this student'} will be
                  permanently deleted.
                </p>
              </div>
            </div>

            {deleteModal.mode === 'single' && deleteModal.student && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <div>
                    <p className="text-slate-500">Student ID</p>
                    <p className="font-mono font-semibold text-blue-700">
                      {deleteModal.student.studentId}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Mustawa</p>
                    <p className="font-semibold text-slate-900">
                      {deleteModal.student.currentClass?.name || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Academic Year</p>
                    <p className="font-semibold text-slate-900">
                      {deleteModal.student.currentAcademicYear?.name || '—'}
                    </p>
                  </div>
                </div>

                {deleteModal.impact?.counts && (
                  <div className="mt-3 border-t border-slate-200 pt-3">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Linked Records to Be Deleted
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone="slate">{deleteModal.impact.counts.results} Result(s)</Badge>
                      <Badge tone="slate">{deleteModal.impact.counts.attendance} Attendance</Badge>
                      <Badge tone="slate">{deleteModal.impact.counts.payments} Payment(s)</Badge>
                      <Badge tone="slate">
                        {deleteModal.impact.counts.promotions} Promotion(s)
                      </Badge>
                      {deleteModal.impact.counts.certificates > 0 && (
                        <Badge tone="amber">
                          {deleteModal.impact.counts.certificates} Certificate(s)
                        </Badge>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {deleteModal.mode === 'bulk' && (
              <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Selected Students ({selectedIds.length})
                </p>
                <div className="space-y-1.5 text-xs">
                  {students
                    .filter((s) => selectedIds.includes(s._id))
                    .map((s) => (
                      <div
                        key={s._id}
                        className="flex items-center justify-between rounded-lg bg-white px-3 py-1.5 border border-slate-100"
                      >
                        <span className="font-semibold text-slate-800">{s.user?.fullName}</span>
                        <span className="font-mono text-blue-700">{s.studentId}</span>
                      </div>
                    ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={deleteModal.deleting}
                onClick={closeDeleteModal}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteModal.deleting}
                onClick={confirmDeleteStudents}
                className="btn-danger"
              >
                <Trash2 className="h-4 w-4" />
                {deleteModal.deleting
                  ? 'Deleting...'
                  : deleteModal.mode === 'bulk'
                  ? `Delete ${selectedIds.length} Student(s)`
                  : 'Delete Student'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
