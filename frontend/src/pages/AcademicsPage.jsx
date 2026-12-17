import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  Plus,
  Edit2,
  Trash2,
  BookOpen,
  Calendar,
  Layers,
  ArrowRight,
  AlertTriangle,
  Users,
  ClipboardCheck,
} from 'lucide-react';
import api from '../services/api';
import YearlySubjectsPanel from '../components/YearlySubjectsPanel';
import {
  PageHeader,
  Badge,
  Modal,
  LoadingSpinner,
  EmptyState,
  formatCurrency,
  formatDate,
} from '../components/UI';

export default function AcademicsPage() {
  const [tab, setTab] = useState('classes');
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [years, setYears] = useState([]);
  const [loading, setLoading] = useState(true);

  const [classModal, setClassModal] = useState({ open: false, editing: null });
  const [classForm, setClassForm] = useState({
    name: '',
    code: '',
    level: 1,
    section: 'A',
    capacity: 40,
    isFinalClass: false,
    nextClass: '',
    tuitionFee: 150,
    description: '',
  });

  const [subjectModal, setSubjectModal] = useState({ open: false, editing: null });
  const [subjectForm, setSubjectForm] = useState({
    name: '',
    code: '',
    classes: [],
    creditHours: 3,
    description: '',
  });

  const [yearModal, setYearModal] = useState({ open: false, editing: null });
  const [yearForm, setYearForm] = useState({
    name: '',
    startDate: '',
    endDate: '',
    isCurrent: false,
    status: 'upcoming',
    description: '',
  });

  const [deleteDialog, setDeleteDialog] = useState({
    open: false,
    type: null, // 'class' | 'year' | 'subject'
    item: null,
    loadingImpact: false,
    impact: null,
    studentAction: 'reassign',
    targetId: '',
    deleting: false,
  });

  const fetchAll = useCallback(async () => {
    try {
      const [cRes, sRes, yRes] = await Promise.all([
        api.get('/classes'),
        api.get('/subjects'),
        api.get('/academic-years'),
      ]);
      setClasses(cRes.data);
      setSubjects(sRes.data);
      setYears(yRes.data);
    } catch {
      toast.error('Failed to load academic setup');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // --- Mustawa Handlers ---
  const openClassModal = (cls = null) => {
    setClassModal({ open: true, editing: cls });
    if (cls) {
      setClassForm({
        name: cls.name,
        code: cls.code,
        level: cls.level,
        section: cls.section || 'A',
        capacity: cls.capacity || 40,
        isFinalClass: Boolean(cls.isFinalClass),
        nextClass: cls.nextClass?._id || '',
        tuitionFee: cls.tuitionFee || 150,
        description: cls.description || '',
      });
    } else {
      setClassForm({
        name: '',
        code: '',
        level: classes.length > 0 ? Math.max(...classes.map((c) => Number(c.level) || 0)) + 1 : 1,
        section: 'A',
        capacity: 40,
        isFinalClass: false,
        nextClass: '',
        tuitionFee: 150,
        description: '',
      });
    }
  };

  const saveClass = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...classForm,
        nextClass: classForm.isFinalClass ? null : classForm.nextClass || null,
      };
      if (classModal.editing) {
        await api.put(`/classes/${classModal.editing._id}`, payload);
        toast.success('Mustawa updated');
      } else {
        await api.post('/classes', payload);
        toast.success('Mustawa created');
      }
      setClassModal({ open: false, editing: null });
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save class');
    }
  };

  const closeDeleteDialog = () => {
    if (deleteDialog.deleting) return;
    setDeleteDialog({
      open: false,
      type: null,
      item: null,
      loadingImpact: false,
      impact: null,
      studentAction: 'reassign',
      targetId: '',
      deleting: false,
    });
  };

  const openDeleteClass = async (cls) => {
    const otherClasses = classes.filter((c) => c._id !== cls._id);
    setDeleteDialog({
      open: true,
      type: 'class',
      item: cls,
      loadingImpact: true,
      impact: null,
      studentAction: otherClasses.length > 0 ? 'reassign' : 'delete',
      targetId: otherClasses[0]?._id || '',
      deleting: false,
    });
    try {
      const { data } = await api.get(`/classes/${cls._id}/delete-impact`);
      setDeleteDialog((prev) =>
        prev.item?._id === cls._id ? { ...prev, loadingImpact: false, impact: data } : prev
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to check linked records');
      setDeleteDialog((prev) =>
        prev.item?._id === cls._id ? { ...prev, loadingImpact: false } : prev
      );
    }
  };

  // --- Subject Handlers ---
  const openSubjectModal = (subj = null) => {
    setSubjectModal({ open: true, editing: subj });
    if (subj) {
      setSubjectForm({
        name: subj.name,
        code: subj.code,
        classes: (subj.classes || []).map((c) => c._id || c),
        creditHours: subj.creditHours || 3,
        description: subj.description || '',
      });
    } else {
      setSubjectForm({
        name: '',
        code: '',
        classes: classes.map((c) => c._id),
        creditHours: 3,
        description: '',
      });
    }
  };

  const toggleSubjectClass = (classId) => {
    setSubjectForm((prev) => ({
      ...prev,
      classes: prev.classes.includes(classId)
        ? prev.classes.filter((id) => id !== classId)
        : [...prev.classes, classId],
    }));
  };

  const saveSubject = async (e) => {
    e.preventDefault();
    try {
      if (subjectModal.editing) {
        await api.put(`/subjects/${subjectModal.editing._id}`, subjectForm);
        toast.success('Subject updated');
      } else {
        await api.post('/subjects', subjectForm);
        toast.success('Subject created');
      }
      setSubjectModal({ open: false, editing: null });
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save subject');
    }
  };

  const openDeleteSubject = (subj) => {
    setDeleteDialog({
      open: true,
      type: 'subject',
      item: subj,
      loadingImpact: false,
      impact: null,
      studentAction: 'delete',
      targetId: '',
      deleting: false,
    });
  };

  // --- Academic Year Handlers ---
  const openYearModal = (yr = null) => {
    setYearModal({ open: true, editing: yr });
    if (yr) {
      setYearForm({
        name: yr.name,
        startDate: yr.startDate?.slice(0, 10) || '',
        endDate: yr.endDate?.slice(0, 10) || '',
        isCurrent: Boolean(yr.isCurrent),
        status: yr.status || 'active',
        description: yr.description || '',
      });
    } else {
      setYearForm({
        name: '',
        startDate: '',
        endDate: '',
        isCurrent: false,
        status: 'upcoming',
        description: '',
      });
    }
  };

  const saveYear = async (e) => {
    e.preventDefault();
    try {
      if (yearModal.editing) {
        await api.put(`/academic-years/${yearModal.editing._id}`, yearForm);
        toast.success('Academic year updated');
      } else {
        await api.post('/academic-years', yearForm);
        toast.success('Academic year created');
      }
      setYearModal({ open: false, editing: null });
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save academic year');
    }
  };

  const openDeleteYear = async (yr) => {
    const otherYears = years.filter((y) => y._id !== yr._id);
    setDeleteDialog({
      open: true,
      type: 'year',
      item: yr,
      loadingImpact: true,
      impact: null,
      studentAction: otherYears.length > 0 ? 'reassign' : 'delete',
      targetId: otherYears[0]?._id || '',
      deleting: false,
    });
    try {
      const { data } = await api.get(`/academic-years/${yr._id}/delete-impact`);
      setDeleteDialog((prev) =>
        prev.item?._id === yr._id ? { ...prev, loadingImpact: false, impact: data } : prev
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to check linked records');
      setDeleteDialog((prev) =>
        prev.item?._id === yr._id ? { ...prev, loadingImpact: false } : prev
      );
    }
  };

  const confirmDelete = async () => {
    const { type, item, studentAction, targetId, impact } = deleteDialog;
    if (!item) return;

    const studentCount = impact?.counts?.students || 0;
    if (
      (type === 'class' || type === 'year') &&
      studentCount > 0 &&
      studentAction === 'reassign' &&
      !targetId
    ) {
      toast.error(
        type === 'class'
          ? 'Please select a target mustawa to move the students into.'
          : 'Please select a target academic year to move the students into.'
      );
      return;
    }

    setDeleteDialog((prev) => ({ ...prev, deleting: true }));
    try {
      let res;
      if (type === 'class') {
        res = await api.delete(`/classes/${item._id}`, {
          params:
            studentCount > 0 && studentAction === 'reassign'
              ? { studentAction: 'reassign', reassignToClassId: targetId }
              : { studentAction: 'delete' },
        });
      } else if (type === 'year') {
        res = await api.delete(`/academic-years/${item._id}`, {
          params:
            studentCount > 0 && studentAction === 'reassign'
              ? { studentAction: 'reassign', reassignToYearId: targetId }
              : { studentAction: 'delete' },
        });
      } else if (type === 'subject') {
        res = await api.delete(`/subjects/${item._id}`);
      }
      toast.success(res?.data?.message || 'Deleted successfully');
      setDeleteDialog({
        open: false,
        type: null,
        item: null,
        loadingImpact: false,
        impact: null,
        studentAction: 'reassign',
        targetId: '',
        deleting: false,
      });
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to complete deletion');
      setDeleteDialog((prev) => ({ ...prev, deleting: false }));
    }
  };

  return (
    <div>
      <PageHeader
        title="Academic Structure"
        subtitle="Configure classes, promotion progression order, subjects, and academic years."
        actions={
          tab === 'classes' ? (
            <button type="button" onClick={() => openClassModal()} className="btn-primary">
              <Plus className="h-4 w-4" /> Add Mustawa
            </button>
          ) : tab === 'subjects' ? (
            <button type="button" onClick={() => openSubjectModal()} className="btn-primary">
              <Plus className="h-4 w-4" /> Add Subject
            </button>
          ) : tab === 'yearly' ? null : (
            <button type="button" onClick={() => openYearModal()} className="btn-primary">
              <Plus className="h-4 w-4" /> Add Academic Year
            </button>
          )
        }
      />

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'classes', label: `Mustawas (${classes.length})`, icon: Layers },
          { id: 'subjects', label: `Subjects (${subjects.length})`, icon: BookOpen },
          { id: 'yearly', label: 'Yearly Subjects', icon: ClipboardCheck },
          { id: 'years', label: `Academic Years (${years.length})`, icon: Calendar },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === id
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : tab === 'classes' ? (
        classes.length === 0 ? (
          <EmptyState
            icon={Layers}
            title="No classes configured"
            description="Create classes to organize students, subjects, examinations, and promotion paths."
            action={
              <button type="button" onClick={() => openClassModal()} className="btn-primary">
                <Plus className="h-4 w-4" /> Add Mustawa
              </button>
            }
          />
        ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {classes.map((cls) => (
            <div key={cls._id} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-blue-600 px-2.5 py-0.5 text-xs font-bold text-white">
                      Level {cls.level}
                    </span>
                    <span className="font-mono text-xs text-slate-500">{cls.code}</span>
                    {cls.isFinalClass && <Badge tone="indigo">Final Graduating Mustawa</Badge>}
                  </div>
                  <h3 className="mt-2 text-lg font-bold text-slate-900">{cls.name}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">{cls.description || 'Standard academic cohort'}</p>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => openClassModal(cls)}
                    title="Edit Mustawa"
                    aria-label={`Edit ${cls.name}`}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openDeleteClass(cls)}
                    title="Delete Mustawa"
                    aria-label={`Delete ${cls.name}`}
                    className="rounded-lg p-2 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                <div>
                  <p className="text-slate-500">Active Students</p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {cls.studentCount} / {cls.capacity}
                  </p>
                  {cls.totalStudentCount > cls.studentCount && (
                    <p className="text-[11px] text-slate-500">
                      {cls.totalStudentCount} total assigned
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-slate-500">Tuition Fee</p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {formatCurrency(cls.tuitionFee)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Promotion Path</p>
                  <p className="mt-0.5 flex items-center gap-1 text-sm font-bold text-blue-700">
                    {cls.isFinalClass ? (
                      'Graduation'
                    ) : cls.nextClass ? (
                      <>
                        <ArrowRight className="h-3.5 w-3.5" /> {cls.nextClass.name}
                      </>
                    ) : (
                      'Auto by Level'
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {(cls.subjects || []).map((s) => (
                  <Badge key={s._id} tone="slate">
                    {s.name}
                  </Badge>
                ))}
              </div>
            </div>
          ))}
        </div>
        )
      ) : tab === 'yearly' ? (
        <YearlySubjectsPanel classes={classes} subjects={subjects} years={years} />
      ) : tab === 'subjects' ? (
        subjects.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No subjects configured"
            description="Add curriculum subjects and assign them to Mustawas."
            action={
              <button type="button" onClick={() => openSubjectModal()} className="btn-primary">
                <Plus className="h-4 w-4" /> Add Subject
              </button>
            }
          />
        ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Code</th>
                  <th className="px-5 py-3.5">Subject Name</th>
                  <th className="px-5 py-3.5">Credits</th>
                  <th className="px-5 py-3.5">Assigned Mustawas</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subjects.map((s) => (
                  <tr key={s._id} className="hover:bg-blue-50/30">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-blue-700">{s.code}</td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{s.name}</p>
                      <p className="text-xs text-slate-500">{s.description}</p>
                    </td>
                    <td className="px-5 py-3.5">{s.creditHours} hrs</td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {(s.classes || []).map((c) => (
                          <Badge key={c._id} tone="blue">
                            {c.name}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openSubjectModal(s)}
                        title="Edit Subject"
                        aria-label={`Edit ${s.name}`}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openDeleteSubject(s)}
                        title="Delete Subject"
                        aria-label={`Delete ${s.name}`}
                        className="rounded-lg p-2 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        )
      ) : years.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No academic years configured"
          description="Add an academic year to enroll students, schedule exams, and track promotions."
          action={
            <button type="button" onClick={() => openYearModal()} className="btn-primary">
              <Plus className="h-4 w-4" /> Add Academic Year
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {years.map((y) => (
            <div key={y._id} className="card p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-bold text-slate-900">{y.name}</h3>
                    {y.isCurrent && <Badge tone="emerald">Current Active Year</Badge>}
                    <Badge tone={y.status === 'active' ? 'blue' : y.status === 'upcoming' ? 'amber' : 'slate'}>
                      {y.status}
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-600">
                    {formatDate(y.startDate)} — {formatDate(y.endDate)}
                  </p>
                  {y.description && <p className="mt-1 text-xs text-slate-500">{y.description}</p>}
                </div>
                <div className="flex gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openYearModal(y)}
                    title="Edit Academic Year"
                    aria-label={`Edit ${y.name}`}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openDeleteYear(y)}
                    title="Delete Academic Year"
                    aria-label={`Delete ${y.name}`}
                    className="rounded-lg p-2 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Users className="h-3.5 w-3.5 text-blue-600" />
                  {y.studentCount || 0} student(s)
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <ClipboardCheck className="h-3.5 w-3.5 text-indigo-600" />
                  {y.examCount || 0} examination(s)
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Mustawa Modal */}
      <Modal
        open={classModal.open}
        onClose={() => setClassModal({ open: false, editing: null })}
        title={classModal.editing ? 'Edit Mustawa' : 'Create Mustawa'}
      >
        <form onSubmit={saveClass} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label-text">Mustawa Name *</label>
              <input
                required
                value={classForm.name}
                onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
                className="input-field"
                placeholder="e.g. Mustawa 5"
              />
            </div>
            <div>
              <label className="label-text">Code *</label>
              <input
                required
                value={classForm.code}
                onChange={(e) => setClassForm({ ...classForm, code: e.target.value })}
                className="input-field"
                placeholder="e.g. CLS-5"
              />
            </div>
            <div>
              <label className="label-text">Progression Level *</label>
              <input
                type="number"
                min="1"
                required
                value={classForm.level}
                onChange={(e) => setClassForm({ ...classForm, level: Number(e.target.value) })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Tuition Fee ($)</label>
              <input
                type="number"
                min="0"
                value={classForm.tuitionFee}
                onChange={(e) => setClassForm({ ...classForm, tuitionFee: Number(e.target.value) })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Capacity</label>
              <input
                type="number"
                min="1"
                value={classForm.capacity}
                onChange={(e) => setClassForm({ ...classForm, capacity: Number(e.target.value) })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Promotes To</label>
              <select
                disabled={classForm.isFinalClass}
                value={classForm.nextClass}
                onChange={(e) => setClassForm({ ...classForm, nextClass: e.target.value })}
                className="input-field"
              >
                <option value="">Auto-resolve next level</option>
                {classes
                  .filter((c) => c._id !== classModal.editing?._id)
                  .map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name} (Level {c.level})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3 text-sm font-medium text-indigo-900">
            <input
              type="checkbox"
              checked={classForm.isFinalClass}
              onChange={(e) => setClassForm({ ...classForm, isFinalClass: e.target.checked })}
              className="h-4 w-4 rounded text-blue-600"
            />
            Final Graduating Mustawa (Passing students graduate instead of moving to another mustawa)
          </label>

          <div>
            <label className="label-text">Description</label>
            <input
              value={classForm.description}
              onChange={(e) => setClassForm({ ...classForm, description: e.target.value })}
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setClassModal({ open: false, editing: null })}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save Mustawa
            </button>
          </div>
        </form>
      </Modal>

      {/* Subject Modal */}
      <Modal
        open={subjectModal.open}
        onClose={() => setSubjectModal({ open: false, editing: null })}
        title={subjectModal.editing ? 'Edit Subject' : 'Create Subject'}
      >
        <form onSubmit={saveSubject} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label-text">Subject Name *</label>
              <input
                required
                value={subjectForm.name}
                onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Subject Code *</label>
              <input
                required
                value={subjectForm.code}
                onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Credit Hours</label>
              <input
                type="number"
                min="1"
                max="12"
                value={subjectForm.creditHours}
                onChange={(e) =>
                  setSubjectForm({ ...subjectForm, creditHours: Number(e.target.value) })
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Description</label>
              <input
                value={subjectForm.description}
                onChange={(e) => setSubjectForm({ ...subjectForm, description: e.target.value })}
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label className="label-text">Assign to Mustawas</label>
            <div className="mt-1 flex flex-wrap gap-2">
              {classes.map((c) => {
                const checked = subjectForm.classes.includes(c._id);
                return (
                  <button
                    key={c._id}
                    type="button"
                    onClick={() => toggleSubjectClass(c._id)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      checked
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSubjectModal({ open: false, editing: null })}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save Subject
            </button>
          </div>
        </form>
      </Modal>

      {/* Academic Year Modal */}
      <Modal
        open={yearModal.open}
        onClose={() => setYearModal({ open: false, editing: null })}
        title={yearModal.editing ? 'Edit Academic Year' : 'Create Academic Year'}
      >
        <form onSubmit={saveYear} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="label-text">Academic Year Name *</label>
              <input
                required
                value={yearForm.name}
                onChange={(e) => setYearForm({ ...yearForm, name: e.target.value })}
                className="input-field"
                placeholder="e.g. 2027-2028"
              />
            </div>
            <div>
              <label className="label-text">Start Date *</label>
              <input
                type="date"
                required
                value={yearForm.startDate}
                onChange={(e) => setYearForm({ ...yearForm, startDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">End Date *</label>
              <input
                type="date"
                required
                value={yearForm.endDate}
                onChange={(e) => setYearForm({ ...yearForm, endDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Status</label>
              <select
                value={yearForm.status}
                onChange={(e) => setYearForm({ ...yearForm, status: e.target.value })}
                className="input-field"
              >
                <option value="upcoming">Upcoming</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
              </select>
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 pb-2.5">
                <input
                  type="checkbox"
                  checked={yearForm.isCurrent}
                  onChange={(e) => setYearForm({ ...yearForm, isCurrent: e.target.checked })}
                  className="h-4 w-4 rounded text-blue-600"
                />
                Set as Current Year
              </label>
            </div>
            <div className="col-span-2">
              <label className="label-text">Description</label>
              <input
                value={yearForm.description}
                onChange={(e) => setYearForm({ ...yearForm, description: e.target.value })}
                className="input-field"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setYearModal({ open: false, editing: null })}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save Academic Year
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal (Mustawas, Academic Years, Subjects) */}
      <Modal
        open={deleteDialog.open}
        onClose={closeDeleteDialog}
        title={
          deleteDialog.type === 'class'
            ? `Delete Mustawa — ${deleteDialog.item?.name || ''}`
            : deleteDialog.type === 'year'
            ? `Delete Academic Year — ${deleteDialog.item?.name || ''}`
            : `Delete Subject — ${deleteDialog.item?.name || ''}`
        }
        subtitle="Review linked records before permanently deleting."
      >
        {deleteDialog.loadingImpact ? (
          <LoadingSpinner label="Checking linked records..." />
        ) : (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-sm text-rose-900">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <p className="font-semibold">
                  Are you sure you want to delete{' '}
                  <span className="underline">{deleteDialog.item?.name}</span>?
                </p>
                <p className="mt-1 text-xs text-rose-800">
                  This action cannot be undone.
                  {deleteDialog.type === 'class' &&
                    ' Linked exams, results, attendance logs, promotions, certificates, and teacher assignments for this mustawa will be cleaned up.'}
                  {deleteDialog.type === 'year' &&
                    ' Linked exams, results, attendance logs, payments, promotions, certificates, and teacher assignments for this year will be removed.'}
                </p>
              </div>
            </div>

            {deleteDialog.type === 'year' &&
              deleteDialog.item?.isCurrent &&
              years.filter((y) => y._id !== deleteDialog.item?._id).length > 0 && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900">
                  <strong>Note:</strong> This is currently set as the active academic year. Deleting
                  it will automatically set another remaining academic year as the current year.
                </div>
              )}

            {/* Impact Summary Badges */}
            {deleteDialog.impact?.counts && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Linked Records Summary
                </p>
                <div className="flex flex-wrap gap-2">
                  <Badge tone={deleteDialog.impact.counts.students > 0 ? 'rose' : 'slate'}>
                    {deleteDialog.impact.counts.students} Student(s)
                  </Badge>
                  <Badge tone={deleteDialog.impact.counts.examinations > 0 ? 'amber' : 'slate'}>
                    {deleteDialog.impact.counts.examinations} Exam(s)
                  </Badge>
                  <Badge tone="slate">{deleteDialog.impact.counts.results} Result(s)</Badge>
                  <Badge tone="slate">{deleteDialog.impact.counts.attendance} Attendance</Badge>
                  <Badge tone="slate">{deleteDialog.impact.counts.payments} Payment(s)</Badge>
                  {deleteDialog.impact.counts.promotions > 0 && (
                    <Badge tone="slate">{deleteDialog.impact.counts.promotions} Promotion(s)</Badge>
                  )}
                  {deleteDialog.impact.counts.certificates > 0 && (
                    <Badge tone="slate">
                      {deleteDialog.impact.counts.certificates} Certificate(s)
                    </Badge>
                  )}
                  {deleteDialog.impact.counts.teacherAssignments > 0 && (
                    <Badge tone="slate">
                      {deleteDialog.impact.counts.teacherAssignments} Teacher Assignment(s)
                    </Badge>
                  )}
                </div>
              </div>
            )}

            {/* Student Handling Choice for Mustawas & Academic Years */}
            {(deleteDialog.type === 'class' || deleteDialog.type === 'year') &&
              (deleteDialog.impact?.counts?.students || 0) > 0 && (() => {
                const alternatives =
                  deleteDialog.type === 'class'
                    ? classes.filter((c) => c._id !== deleteDialog.item?._id)
                    : years.filter((y) => y._id !== deleteDialog.item?._id);
                const entityLabel = deleteDialog.type === 'class' ? 'class' : 'academic year';
                const studentCount = deleteDialog.impact.counts.students;

                return (
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                      What should happen to the {studentCount} assigned student(s)?
                    </p>

                    {alternatives.length > 0 && (
                      <label
                        className={`block cursor-pointer rounded-xl border p-3.5 transition ${
                          deleteDialog.studentAction === 'reassign'
                            ? 'border-blue-500 bg-blue-50/50 ring-1 ring-blue-500/20'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <input
                            type="radio"
                            name="studentAction"
                            value="reassign"
                            checked={deleteDialog.studentAction === 'reassign'}
                            onChange={() =>
                              setDeleteDialog((prev) => ({
                                ...prev,
                                studentAction: 'reassign',
                                targetId: prev.targetId || alternatives[0]?._id || '',
                              }))
                            }
                            className="mt-1 h-4 w-4 text-blue-600"
                          />
                          <div className="flex-1">
                            <p className="text-sm font-semibold text-slate-900">
                              Move student(s) to another {entityLabel}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              Keep all {studentCount} student profile(s) and move them before
                              deleting this {entityLabel}.
                            </p>
                            {deleteDialog.studentAction === 'reassign' && (
                              <select
                                value={deleteDialog.targetId}
                                onChange={(e) =>
                                  setDeleteDialog((prev) => ({
                                    ...prev,
                                    targetId: e.target.value,
                                  }))
                                }
                                className="input-field mt-2.5"
                              >
                                {alternatives.map((alt) => (
                                  <option key={alt._id} value={alt._id}>
                                    {alt.name}
                                    {deleteDialog.type === 'class'
                                      ? ` (Level ${alt.level})`
                                      : alt.isCurrent
                                      ? ' (Current)'
                                      : ''}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        </div>
                      </label>
                    )}

                    <label
                      className={`block cursor-pointer rounded-xl border p-3.5 transition ${
                        deleteDialog.studentAction === 'delete'
                          ? 'border-rose-500 bg-rose-50/50 ring-1 ring-rose-500/20'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="radio"
                          name="studentAction"
                          value="delete"
                          checked={deleteDialog.studentAction === 'delete'}
                          onChange={() =>
                            setDeleteDialog((prev) => ({ ...prev, studentAction: 'delete' }))
                          }
                          className="mt-1 h-4 w-4 text-rose-600"
                        />
                        <div>
                          <p className="text-sm font-semibold text-rose-900">
                            Delete {entityLabel} and permanently delete all {studentCount} student(s)
                          </p>
                          <p className="mt-0.5 text-xs text-rose-700">
                            Removes student accounts, login access, results, attendance, payments,
                            promotions, and certificates.
                          </p>
                        </div>
                      </div>
                    </label>
                  </div>
                );
              })()}

            <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={deleteDialog.deleting}
                onClick={closeDeleteDialog}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteDialog.deleting}
                onClick={confirmDelete}
                className="btn-danger"
              >
                <Trash2 className="h-4 w-4" />
                {deleteDialog.deleting
                  ? 'Deleting...'
                  : deleteDialog.type === 'class'
                  ? 'Delete Mustawa'
                  : deleteDialog.type === 'year'
                  ? 'Delete Academic Year'
                  : 'Delete Subject'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
