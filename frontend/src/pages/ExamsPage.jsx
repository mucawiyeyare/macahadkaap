import { useState, useEffect, useCallback } from 'react';
import { EXAM_TYPES, examTypeTone, examTypeLabel, examTypeDefaultMax } from '../constants/examTypes';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Plus,
  ClipboardCheck,
  CheckCircle2,
  Trash2,
  Edit3,
  TrendingUp,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  PageHeader,
  Badge,
  Modal,
  LoadingSpinner,
  EmptyState,
  formatDate,
} from '../components/UI';

export default function ExamsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';

  const [exams, setExams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [years, setYears] = useState([]);
  const [loading, setLoading] = useState(true);

  const [classFilter, setClassFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  // Create exams modal (all subjects of the chosen Mustawas are assigned automatically)
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [examForm, setExamForm] = useState({
    academicYearId: '',
    classIds: [],
    type: 'monthly1',
    examDate: new Date().toISOString().slice(0, 10),
    maxMarks: examTypeDefaultMax('monthly1'),
  });

  const fetchAll = useCallback(async () => {
    try {
      const [eRes, cRes, sRes, yRes] = await Promise.all([
        api.get('/exams', {
          params: {
            classId: classFilter !== 'all' ? classFilter : undefined,
            academicYearId: yearFilter !== 'all' ? yearFilter : undefined,
            type: typeFilter !== 'all' ? typeFilter : undefined,
          },
        }),
        api.get('/classes'),
        api.get('/subjects'),
        api.get('/academic-years'),
      ]);
      setExams(eRes.data);
      setClasses(cRes.data);
      setSubjects(sRes.data);
      setYears(yRes.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load examinations');
    } finally {
      setLoading(false);
    }
  }, [classFilter, yearFilter, typeFilter]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const [openGroups, setOpenGroups] = useState({});
  const [yearInfo, setYearInfo] = useState({ yearId: '', exams: [], options: [] });

  // What already exists in the chosen year, so a finished exam cannot be created twice.
  useEffect(() => {
    const yearId = examForm.academicYearId;
    if (!createOpen || !yearId) return undefined;
    let active = true;
    Promise.all([
      api.get('/exams', { params: { academicYearId: yearId } }),
      api.get('/results/entry-options', { params: { academicYearId: yearId } }),
    ])
      .then(([e, o]) => active && setYearInfo({ yearId, exams: e.data, options: o.data }))
      .catch(() => toast.error('Failed to check existing exams'));
    return () => {
      active = false;
    };
  }, [createOpen, examForm.academicYearId]);

  const isCreated = (classId, type) => {
    if (yearInfo.yearId !== examForm.academicYearId) return false;
    const wanted = yearInfo.options.find((o) => o._id === classId)?.subjects || [];
    const have = new Set(
      yearInfo.exams.filter((x) => x.class?._id === classId && x.type === type).map((x) => x.subject?._id)
    );
    return wanted.length > 0 && wanted.every((sub) => have.has(sub._id));
  };
  const typeClosed = (type) => classes.length > 0 && classes.every((c) => isCreated(c._id, type));
  const pendingIds = examForm.classIds.filter((id) => !isCreated(id, examForm.type));

  const openCreateModal = () => {
    const currentYear = years.find((y) => y.isCurrent) || years[0];
    setExamForm({
      academicYearId: currentYear?._id || '',
      classIds: classes.map((c) => c._id),
      type: 'monthly1',
      examDate: new Date().toISOString().slice(0, 10),
      maxMarks: examTypeDefaultMax('monthly1'),
    });
    setCreateOpen(true);
  };

  const toggleClass = (id) =>
    setExamForm((f) => ({
      ...f,
      classIds: f.classIds.includes(id) ? f.classIds.filter((c) => c !== id) : [...f.classIds, id],
    }));

  const handleCreateExams = async (e) => {
    e.preventDefault();
    if (pendingIds.length === 0) return toast.error('Select a Mustawa that does not have this exam yet.');
    setCreating(true);
    try {
      const { data } = await api.post('/exams/bulk-create', { ...examForm, classIds: pendingIds });
      toast.success(data.message, { duration: 7000 });
      setCreateOpen(false);
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create examinations');
    } finally {
      setCreating(false);
    }
  };

  const openResults = (exam) => {
    const card = ['monthly1', 'midterm'].includes(exam.type) ? 'first' : 'second';
    const params = new URLSearchParams({
      year: exam.academicYear?._id || '',
      mustawa: exam.class?._id || '',
      subject: exam.subject?._id || '',
    });
    navigate(`/results/${card}?${params}`);
  };

  const handleDeleteExams = async (list, label) => {
    const marks = list.reduce((n, x) => n + (x.resultsEntered || 0), 0);
    const published = list.some((x) => x.isPublished);
    const warning = [
      `Delete ${label} (${list.length} subject record(s))?`,
      marks ? `This permanently deletes ${marks} student mark(s).` : '',
      published ? 'It is finalised. Promotions already made are not reversed.' : '',
    ]
      .filter(Boolean)
      .join('\n');
    if (!window.confirm(warning)) return;
    try {
      const { data } = await api.delete('/exams', { data: { examIds: list.map((x) => x._id) } });
      toast.success(data.message);
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete exam');
    }
  };

  // One entry per (academic year, exam type); its subject records sit inside.
  const typeOrder = EXAM_TYPES.map((t) => t.id);
  const groups = Object.values(
    exams.reduce((map, exam) => {
      const key = `${exam.academicYear?._id}|${exam.type}`;
      map[key] = map[key] || { key, type: exam.type, year: exam.academicYear?.name || '', list: [] };
      map[key].list.push(exam);
      return map;
    }, {})
  ).sort((a, b) => b.year.localeCompare(a.year) || typeOrder.indexOf(a.type) - typeOrder.indexOf(b.type));
  groups.forEach((g) =>
    g.list.sort(
      (a, b) =>
        (a.class?.level || 0) - (b.class?.level || 0) ||
        (a.subject?.name || '').localeCompare(b.subject?.name || '')
    )
  );

  return (
    <div>
      <PageHeader
        title={isAdmin ? 'Examinations' : 'Assigned Examinations'}
        subtitle={
          isAdmin
            ? 'Create the four exam categories. Marks are inserted under Results and students see them straight away.'
            : 'Exams for your assigned Mustawas and subjects. Insert student marks under Results.'
        }
        actions={
          isAdmin && (
            <>
              <button type="button" onClick={openCreateModal} className="btn-primary">
                <Plus className="h-4 w-4" /> Create Exams
              </button>
            </>
          )
        }
      />

      {/* Filters */}
      <div className="card mb-6 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="input-field"
          >
            <option value="all">All Academic Years</option>
            {years.map((y) => (
              <option key={y._id} value={y._id}>
                {y.name}
              </option>
            ))}
          </select>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="input-field"
          >
            <option value="all">All Mustawas</option>
            {classes.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="input-field"
          >
            <option value="all">All Exam Categories</option>
            {EXAM_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label} only
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading examinations..." />
      ) : exams.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No examinations scheduled"
          description="Create Monthly 1, Midterm, Monthly 2 and Final examinations for your Mustawas and subjects."
        />
      ) : (
        <div className="space-y-4">
          {groups.map((group) => {
            const marked = group.list.filter((x) => x.resultsEntered > 0).length;
            const mustawas = [...new Set(group.list.map((x) => x.class?.name))].join(', ');
            const label = `${examTypeLabel(group.type)} ${group.year}`;
            const open = Boolean(openGroups[group.key]);
            return (
              <div key={group.key} className="card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-slate-900">{examTypeLabel(group.type)}</h3>
                      <Badge tone={examTypeTone(group.type)}>{group.year}</Badge>
                      <Badge tone={marked === group.list.length ? 'emerald' : 'amber'}>
                        {marked}/{group.list.length} with marks
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {group.list.length} subject(s) · {mustawas}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setOpenGroups({ ...openGroups, [group.key]: !open })}
                      aria-expanded={open}
                      className="btn-secondary"
                    >
                      {open ? 'Hide subjects' : 'Show subjects'}
                    </button>
                    {isAdmin && (
                      <button type="button" onClick={() => handleDeleteExams(group.list, label)} className="btn-danger">
                        <Trash2 className="h-4 w-4" /> Delete
                      </button>
                    )}
                  </div>
                </div>
                {open && (
                  <div className="overflow-x-auto border-t border-slate-100">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Mustawa & Subject</th>
                  <th className="px-5 py-3.5">Schedule</th>
                  <th className="px-5 py-3.5">Marks</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {group.list.map((exam) => (
                  <tr key={exam._id} className="hover:bg-blue-50/30">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-800">{exam.class?.name}</p>
                      <p className="text-xs text-slate-500">{exam.subject?.name}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      <p>{formatDate(exam.examDate)}</p>
                      <p className="text-slate-400">
                        {exam.startTime} · {exam.room}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <p className="font-semibold text-slate-800">Max: {exam.maxMarks}</p>
                      <p className="text-slate-500">{exam.resultsEntered || 0} graded</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        tone={
                          exam.isPublished
                            ? 'emerald'
                            : exam.resultsEntered > 0
                            ? 'amber'
                            : 'slate'
                        }
                      >
                        {exam.isPublished
                          ? 'Finalised'
                          : exam.resultsEntered > 0
                          ? 'Marks entered'
                          : exam.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openResults(exam)}
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          {exam.isPublished && !isAdmin ? 'View Results' : 'Insert Results'}
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteExams([exam], `"${exam.title}"`)}
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                            title="Delete this subject's exam"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Exams Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Examinations"
        subtitle="An exam is created automatically for every subject assigned to each selected Mustawa."
        size="lg"
      >
        <form onSubmit={handleCreateExams} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Academic Year *</label>
              <select
                required
                value={examForm.academicYearId}
                onChange={(e) => setExamForm({ ...examForm, academicYearId: e.target.value })}
                className="input-field"
              >
                {years.map((y) => (
                  <option key={y._id} value={y._id}>
                    {y.name}
                    {y.isCurrent ? ' (active)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Exam Type *</label>
              <select
                value={examForm.type}
                onChange={(e) =>
                  setExamForm({
                    ...examForm,
                    type: e.target.value,
                    maxMarks: examTypeDefaultMax(e.target.value),
                  })
                }
                className="input-field"
              >
                {EXAM_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                    {typeClosed(t.id) ? ' — already created' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Exam Date *</label>
              <input
                type="date"
                required
                value={examForm.examDate}
                onChange={(e) => setExamForm({ ...examForm, examDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Total Marks *</label>
              <input
                type="number"
                required
                min="1"
                value={examForm.maxMarks}
                onChange={(e) => setExamForm({ ...examForm, maxMarks: Number(e.target.value) })}
                className="input-field"
              />
              <p className="mt-1 text-xs text-slate-500">
                Default distribution: Monthly 1 + Midterm = 100 and Monthly 2 + Final = 100 (see Settings).
              </p>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="label-text !mb-0">Mustawa *</label>
              <button
                type="button"
                className="text-xs font-semibold text-blue-600"
                onClick={() =>
                  setExamForm({
                    ...examForm,
                    classIds:
                      examForm.classIds.length === classes.length ? [] : classes.map((c) => c._id),
                  })
                }
              >
                {examForm.classIds.length === classes.length ? 'Clear all' : 'Select all Mustawas'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[...classes]
                .sort((a, b) => a.level - b.level)
                .map((c) => (
                  <label
                    key={c._id}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium ${
                      pendingIds.includes(c._id)
                        ? 'border-blue-500 bg-blue-50 text-blue-800'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={pendingIds.includes(c._id)}
                      disabled={isCreated(c._id, examForm.type)}
                      onChange={() => toggleClass(c._id)}
                    />
                    {c.name}
                    {isCreated(c._id, examForm.type) && (
                      <span className="text-[10px] font-bold uppercase text-emerald-600">Created</span>
                    )}
                  </label>
                ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={creating || pendingIds.length === 0} className="btn-primary">
              {creating ? 'Creating…' : 'Create Exams for Selected Mustawas'}
            </button>
          </div>
        </form>
      </Modal>


    </div>
  );
}
