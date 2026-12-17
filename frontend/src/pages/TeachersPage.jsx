import { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import {
  Plus,
  Search,
  GraduationCap,
  Mail,
  Phone,
  ArrowRight,
  BookOpen,
  Users,
  X,
} from 'lucide-react';
import api from '../services/api';
import { Modal, LoadingSpinner, EmptyState } from '../components/UI';
import TeacherProfileView from './TeacherProfileView';

const TITLES = ['Sheikh', 'Ustaad', 'Ustaadah', 'Macallin'];

const initialForm = {
  title: 'Sheikh',
  fullName: '',
  email: '',
  password: '',
  phone: '',
  gender: 'male',
  qualification: 'Ijaazah & Sharia Degree',
  specialization: 'Fiqh & Sharia',
  monthlySalary: '',
  address: '',
  status: 'active',
};

const displayName = (t) => {
  const name = t.fullName || t.user?.fullName || '';
  const title = t.title || '';
  if (!title) return name;
  if (/^(sheikh|sheekh|ustaad|ustaadah|ustadh|macallin)\b/i.test(name.trim())) return name;
  return `${title} ${name}`.trim();
};

const initialsOf = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'M';

export default function TeachersPage() {
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [years, setYears] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Selected Teacher Detail Profile
  const [selectedTeacherId, setSelectedTeacherId] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  // Create / Edit Teacher Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);

  // Assign Classes (& optional subject pairs) Modal
  const [assignModal, setAssignModal] = useState({
    open: false,
    teacher: null,
    selectedClassIds: [],
    pairs: [],
  });
  const [newPair, setNewPair] = useState({ class: '', subject: '', academicYear: '' });

  const fetchData = useCallback(async () => {
    try {
      const [tRes, cRes, sRes, yRes] = await Promise.all([
        api.get('/teachers'),
        api.get('/classes'),
        api.get('/subjects'),
        api.get('/academic-years'),
      ]);
      setTeachers(tRes.data);
      setClasses(cRes.data);
      setSubjects(sRes.data);
      setYears(yRes.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Macallimiinta lama soo rari karin');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const loadTeacherProfile = useCallback(async (teacherId) => {
    if (!teacherId) return;
    setProfileLoading(true);
    try {
      const { data } = await api.get(`/teachers/${teacherId}/profile`);
      setProfileData(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Xogta macallinka lama soo rari karin');
      setSelectedTeacherId(null);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  const openProfile = (teacher) => {
    setSelectedTeacherId(teacher._id);
    loadTeacherProfile(teacher._id);
  };

  const filteredTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        t.fullName,
        t.title,
        t.teacherCode || t.employeeId,
        t.specialization,
        t.qualification,
        t.email,
        t.phone,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [teachers, search, statusFilter]);

  const activeCount = useMemo(() => teachers.filter((t) => t.status === 'active').length, [teachers]);

  const openCreate = () => {
    setEditing(null);
    setForm(initialForm);
    setModalOpen(true);
  };

  const openEdit = (t) => {
    setEditing(t);
    setForm({
      title: t.title || (t.gender === 'female' ? 'Ustaadah' : 'Sheikh'),
      fullName: t.fullName || t.user?.fullName || '',
      email: t.email || t.user?.email || '',
      password: '',
      phone: t.phone || t.user?.phone || '',
      gender: t.gender || 'male',
      qualification: t.qualification || '',
      specialization: t.specialization || '',
      monthlySalary: t.monthlySalary || '',
      address: t.address || '',
      status: t.status || 'active',
    });
    setModalOpen(true);
  };

  const handleTitleChange = (title) => {
    setForm((prev) => ({
      ...prev,
      title,
      gender: title === 'Ustaadah' ? 'female' : prev.gender === 'female' && title !== 'Ustaadah' ? 'male' : prev.gender,
    }));
  };

  const handleSaveTeacher = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const payload = { ...form };
        delete payload.password;
        await api.put(`/teachers/${editing._id}`, payload);
        toast.success('Xogta macallinka waa la cusboonaysiiyay');
      } else {
        await api.post('/teachers', form);
        toast.success('Macallinka waa la diiwaangeliyay (Akoonka portal-ka waa la sameeyay)');
      }
      setModalOpen(false);
      await fetchData();
      if (selectedTeacherId) await loadTeacherProfile(selectedTeacherId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Lama kaydin karin macallinka');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (t) => {
    if (!window.confirm(`Ma hubtaa inaad tirtirto ${t.title} ${t.fullName} (${t.teacherCode || t.employeeId})?`)) {
      return;
    }
    try {
      await api.delete(`/teachers/${t._id}`);
      toast.success('Macallinka waa la tirtiray');
      if (selectedTeacherId === t._id) {
        setSelectedTeacherId(null);
        setProfileData(null);
      }
      await fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Lama tirtiri karin macallinka');
    }
  };

  const openAssignModal = (teacher, e) => {
    if (e) e.stopPropagation();
    const currentYear = years.find((y) => y.isCurrent) || years[0];
    const currentClassIds = (teacher.assignedClassIds || []).map((c) => String(c._id || c));
    setAssignModal({
      open: true,
      teacher,
      selectedClassIds: currentClassIds,
      pairs: (teacher.assignments || []).map((a) => ({
        class: String(a.class?._id || a.class),
        className: a.class?.name || '',
        subject: String(a.subject?._id || a.subject),
        subjectName: a.subject?.name || '',
        academicYear: String(a.academicYear?._id || a.academicYear),
        academicYearName: a.academicYear?.name || '',
      })),
    });
    setNewPair({
      class: classes[0]?._id || '',
      subject: subjects[0]?._id || '',
      academicYear: currentYear?._id || '',
    });
  };

  const toggleClassId = (classId) => {
    const id = String(classId);
    setAssignModal((prev) => ({
      ...prev,
      selectedClassIds: prev.selectedClassIds.includes(id)
        ? prev.selectedClassIds.filter((x) => x !== id)
        : [...prev.selectedClassIds, id],
    }));
  };

  const addPairRow = () => {
    if (!newPair.class || !newPair.subject || !newPair.academicYear) {
      toast.error('Dooro fasalka, maaddada, iyo sanadka');
      return;
    }
    const exists = assignModal.pairs.some(
      (p) => p.class === newPair.class && p.subject === newPair.subject && p.academicYear === newPair.academicYear
    );
    if (exists) {
      toast.error('Xilkan horey ayaa loogu daray');
      return;
    }
    const cls = classes.find((c) => c._id === newPair.class);
    const subj = subjects.find((s) => s._id === newPair.subject);
    const yr = years.find((y) => y._id === newPair.academicYear);
    setAssignModal((prev) => ({
      ...prev,
      pairs: [
        ...prev.pairs,
        {
          class: newPair.class,
          className: cls?.name || '',
          subject: newPair.subject,
          subjectName: subj?.name || '',
          academicYear: newPair.academicYear,
          academicYearName: yr?.name || '',
        },
      ],
    }));
  };

  const handleSaveAssign = async () => {
    setSaving(true);
    try {
      await api.put(`/teachers/${assignModal.teacher._id}`, {
        assignedClassIds: assignModal.selectedClassIds,
        assignments: assignModal.pairs.map((p) => ({
          class: p.class,
          subject: p.subject,
          academicYear: p.academicYear,
        })),
      });
      toast.success('Fasallada macallinka waa la kaydiyay');
      setAssignModal({ open: false, teacher: null, selectedClassIds: [], pairs: [] });
      await fetchData();
      if (selectedTeacherId) await loadTeacherProfile(selectedTeacherId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Lama kaydin karin fasallada');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      {selectedTeacherId ? (
        <TeacherProfileView
          profile={profileData}
          loading={profileLoading}
          onBack={() => {
            setSelectedTeacherId(null);
            setProfileData(null);
          }}
          onAssignClass={(t) => openAssignModal(t)}
          onEdit={openEdit}
          onDelete={handleDelete}
        />
      ) : (
        <>
          {/* Top Header Card */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:px-6">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                  Macallimiinta &amp; Culimada Machadka
                </h1>
                <p className="text-xs text-slate-500">
                  Riix kaarka macallin kasta si aad u aragto xogtiisa buuxda iyo dhammaan waxqabadkiisa.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" /> Diiwaangeli Macallin / Sheekh
            </button>
          </div>

          {/* Search, Filter & Quick Stats Bar */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <div className="flex flex-1 flex-wrap items-center gap-3 min-w-[260px]">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Raadi magac, koodh, takhasus, email..."
                  className="input-field pl-10"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="input-field w-full sm:w-48"
              >
                <option value="all">Dhammaan Xaaladaha</option>
                <option value="active">Active</option>
                <option value="on_leave">Fasax (On Leave)</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-slate-700">
                Wadarta: {teachers.length}
              </span>
              <span className="rounded-xl bg-blue-50 px-3 py-1.5 text-blue-700">
                Active: {activeCount}
              </span>
            </div>
          </div>

          {/* 3-Column Teacher Cards Grid */}
          {loading ? (
            <LoadingSpinner label="Waa la soo rarayaa macallimiinta..." />
          ) : filteredTeachers.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Macallin lama helin"
              description="Diiwaangeli macallin cusub ama wax ka beddel raadintaada."
              action={
                <button
                  type="button"
                  onClick={openCreate}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
                >
                  <Plus className="h-4 w-4" /> Diiwaangeli Macallin / Sheekh
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {filteredTeachers.map((t) => {
                const isFemale = t.gender === 'female';
                return (
                  <div
                    key={t._id}
                    onClick={() => openProfile(t)}
                    className="group flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
                  >
                    {/* Top thin gradient bar */}
                    <div
                      className={`h-1.5 w-full bg-gradient-to-r ${
                        isFemale ? 'from-rose-500 to-purple-500' : 'from-blue-600 to-sky-500'
                      }`}
                    />

                    <div className="p-5">
                      {/* Avatar + Code + Status + Name */}
                      <div className="flex items-start gap-3.5">
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold ${
                            isFemale ? 'bg-rose-50 text-rose-700' : 'bg-blue-50 text-blue-700'
                          }`}
                        >
                          {initialsOf(t.fullName)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] font-bold text-slate-400">
                              {t.teacherCode || t.employeeId}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                t.status === 'active'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : t.status === 'on_leave'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              • {t.status === 'active' ? 'Active' : t.status === 'on_leave' ? 'Fasax' : 'Inactive'}
                            </span>
                          </div>
                          <h3 className="mt-1 truncate text-base font-extrabold text-slate-900 group-hover:text-blue-700">
                            {displayName(t)}
                          </h3>
                          <p className="truncate text-xs text-slate-500">{t.qualification || '—'}</p>
                        </div>
                      </div>

                      {/* Specialization Badge */}
                      {t.specialization && (
                        <div className="mt-3.5">
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-blue-100 bg-blue-50/70 px-2.5 py-1 text-xs font-semibold text-blue-700">
                            <BookOpen className="h-3.5 w-3.5" />
                            {t.specialization}
                          </span>
                        </div>
                      )}

                      {/* Contact Info */}
                      <div className="mt-3.5 space-y-1 text-xs text-slate-500">
                        <p className="flex items-center gap-2 truncate">
                          <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">{t.email || '—'}</span>
                        </p>
                        <p className="flex items-center gap-2 truncate">
                          <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span>{t.phone || '—'}</span>
                        </p>
                      </div>

                      {/* 3 Quick Counters */}
                      <div className="mt-4 grid grid-cols-3 gap-2">
                        <div className="rounded-xl bg-slate-50 py-2.5 text-center">
                          <p className="text-base font-extrabold text-slate-900">{t.classCount ?? 0}</p>
                          <p className="text-[11px] font-medium text-slate-500">Fasallo</p>
                        </div>
                        <div className="rounded-xl bg-slate-50 py-2.5 text-center">
                          <p className="text-base font-extrabold text-slate-900">{t.subjectCount ?? 0}</p>
                          <p className="text-[11px] font-medium text-slate-500">Maaddo</p>
                        </div>
                        <div className="rounded-xl bg-slate-50 py-2.5 text-center">
                          <p className="text-base font-extrabold text-slate-900">{t.slotCount ?? 0}</p>
                          <p className="text-[11px] font-medium text-slate-500">Xiso/Jadwal</p>
                        </div>
                      </div>
                    </div>

                    {/* Footer bar */}
                    <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/40 px-5 py-3">
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-700">
                        Eeg Xogta Buuxa <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                      </span>
                      <button
                        type="button"
                        onClick={(e) => openAssignModal(t, e)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-blue-700 shadow-sm transition hover:border-blue-300 hover:bg-blue-50"
                      >
                        + Assign Class
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Create / Edit Teacher Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Beddel Macallinka — ${editing.teacherCode || editing.employeeId}` : 'Diiwaangeli Macallin / Sheekh Cusub'}
        size="lg"
      >
        <form onSubmit={handleSaveTeacher} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Darajada (Title)</label>
              <select
                value={form.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                className="input-field"
              >
                {TITLES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Magaca Buuxa (Full Name) *</label>
              <input
                required
                placeholder="Tusaale: Axmed Maxamed Nuur"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Login Email *</label>
              <input
                type="email"
                required
                placeholder="sheikh.ahmed@machadkaab.edu"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Taleefanka (Phone) *</label>
              <input
                required
                placeholder="+252 61 ..."
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input-field"
              />
            </div>
            {!editing && (
              <div>
                <label className="label-text">Password (Optional)</label>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="input-field"
                  placeholder="Default: teacher123"
                />
              </div>
            )}
            <div>
              <label className="label-text">Jinsiga (Gender)</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="input-field"
              >
                <option value="male">Rag (Male)</option>
                <option value="female">Dumar (Female)</option>
              </select>
            </div>
            <div>
              <label className="label-text">Takhasuska (Specialization)</label>
              <input
                value={form.specialization}
                onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                className="input-field"
                placeholder="Fiqh, Tawhid & Quran Hifz"
              />
            </div>
            <div>
              <label className="label-text">Shahaadada (Qualification)</label>
              <input
                value={form.qualification}
                onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                className="input-field"
                placeholder="Ijaazah & Sharia Degree"
              />
            </div>
            <div>
              <label className="label-text">Mushaharka Bisha ($)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.monthlySalary}
                onChange={(e) => setForm({ ...form, monthlySalary: e.target.value })}
                className="input-field"
                placeholder="300"
              />
            </div>
            {editing && (
              <div>
                <label className="label-text">Xaaladda (Status)</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="input-field"
                >
                  <option value="active">Active</option>
                  <option value="on_leave">Fasax (On Leave)</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Ka noqo
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? 'Waa la kaydinayaa...' : editing ? 'Kaydi Isbeddelka' : 'Diiwaangeli Macallinka'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign Classes Modal */}
      <Modal
        open={assignModal.open}
        onClose={() => setAssignModal({ open: false, teacher: null, selectedClassIds: [], pairs: [] })}
        title="Assign Classes — Xilsaarista Fasallada"
        subtitle={
          assignModal.teacher
            ? `${assignModal.teacher.title} ${assignModal.teacher.fullName} (${assignModal.teacher.teacherCode || assignModal.teacher.employeeId})`
            : ''
        }
        size="lg"
      >
        <div className="space-y-5">
          {/* Multi-select checkbox list of classes */}
          <div>
            <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              Dooro Fasallada (Assigned Classes)
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {classes.map((c) => {
                const checked = assignModal.selectedClassIds.includes(String(c._id));
                return (
                  <label
                    key={c._id}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition ${
                      checked
                        ? 'border-blue-500 bg-blue-50/70 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleClassId(c._id)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>{c.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Subject-Class pairs for exam grading & teacher portal */}
          <div className="border-t border-slate-100 pt-4">
            <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              Maaddooyinka &amp; Fasallada (Subject Assignments)
            </p>
            <div className="grid grid-cols-1 gap-2 rounded-xl border border-blue-100 bg-blue-50/50 p-3 sm:grid-cols-4">
              <select
                value={newPair.class}
                onChange={(e) => setNewPair({ ...newPair, class: e.target.value })}
                className="input-field py-2 text-xs"
              >
                <option value="">Mustawa</option>
                {classes.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={newPair.subject}
                onChange={(e) => setNewPair({ ...newPair, subject: e.target.value })}
                className="input-field py-2 text-xs"
              >
                <option value="">Maaddo</option>
                {subjects.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                value={newPair.academicYear}
                onChange={(e) => setNewPair({ ...newPair, academicYear: e.target.value })}
                className="input-field py-2 text-xs"
              >
                <option value="">Sanadka</option>
                {years.map((y) => (
                  <option key={y._id} value={y._id}>
                    {y.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={addPairRow}
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" /> Ku dar
              </button>
            </div>

            {assignModal.pairs.length > 0 && (
              <div className="mt-2.5 space-y-1.5">
                {assignModal.pairs.map((p, idx) => (
                  <div
                    key={`${p.class}_${p.subject}_${idx}`}
                    className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2 text-xs"
                  >
                    <span>
                      <strong className="text-slate-900">{p.className}</strong> •{' '}
                      <span className="font-semibold text-blue-700">{p.subjectName}</span> •{' '}
                      <span className="text-slate-500">{p.academicYearName}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAssignModal((prev) => ({
                          ...prev,
                          pairs: prev.pairs.filter((_, i) => i !== idx),
                        }))
                      }
                      className="rounded p-1 text-rose-500 hover:bg-rose-50"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setAssignModal({ open: false, teacher: null, selectedClassIds: [], pairs: [] })}
              className="btn-secondary"
            >
              Ka noqo
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveAssign}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? 'Waa la kaydinayaa...' : 'Kaydi Fasallada'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
