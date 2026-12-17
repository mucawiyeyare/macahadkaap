import { useState, useMemo } from 'react';
import toast from 'react-hot-toast';
import { Percent, Search, ArrowRight, Save, Trash2, Pencil, GraduationCap, Tag } from 'lucide-react';
import api from '../../services/api';
import { LoadingSpinner } from '../../components/UI';
import {
  studentName,
  studentPhone,
  matchesStudent,
  formatStudentDiscount,
  errorText,
  useFinance,
  StudentFeesHeader,
  Table,
} from './shared';

export default function DiscountsPage() {
  const { data, loading, reload } = useFinance();
  const [searchQuery, setSearchQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState('');

  const [discountType, setDiscountType] = useState('fixed');
  const [discountValue, setDiscountValue] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [saving, setSaving] = useState(false);

  const students = data?.students || [];

  const selectedStudent = useMemo(
    () => students.find((s) => s._id === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [];
    return students.filter((s) => matchesStudent(s, q)).slice(0, 10);
  }, [students, searchQuery]);

  const discountedStudents = useMemo(
    () => students.filter((s) => s.discountType && s.discountType !== 'none' && Number(s.discountValue) > 0),
    [students]
  );

  if (loading) return <LoadingSpinner />;
  if (!data) return null;

  const handleSelectStudent = (s) => {
    setSelectedStudentId(s._id);
    setSearchQuery('');
    setDropdownOpen(false);
    setDiscountType(s.discountType && s.discountType !== 'none' ? s.discountType : 'fixed');
    setDiscountValue(s.discountValue > 0 ? String(s.discountValue) : '');
    setDiscountReason(s.discountReason || '');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selectedStudent) {
      toast.error('Fadlan dooro ardayga marka hore');
      return;
    }
    const val = Number(discountValue);
    if (!(val > 0)) {
      toast.error('Geli qiimo dhimis ka badan 0');
      return;
    }
    if (discountType === 'percent' && val > 100) {
      toast.error('Boqolleyda kama badnaan karto 100%');
      return;
    }

    setSaving(true);
    try {
      await api.put(`/institute/finance/student-discount/${selectedStudent._id}`, {
        discountType,
        discountValue: val,
        discountReason: discountReason.trim(),
      });
      toast.success(`Qiimo dhimista ${studentName(selectedStudent)} waa la kaydiyay!`);
      setSelectedStudentId('');
      setDiscountValue('');
      setDiscountReason('');
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Qiimo dhimista lama kaydin karin'));
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (s) => {
    if (!window.confirm(`Ma hubtaa inaad ka qaaddo qiimo dhimista ${studentName(s)} (${s.studentId})?`)) return;
    try {
      await api.delete(`/institute/finance/student-discount/${s._id}`);
      toast.success('Qiimo dhimista waa la tirtiray');
      if (selectedStudentId === s._id) {
        setSelectedStudentId('');
        setDiscountValue('');
        setDiscountReason('');
      }
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Lama tirtiri karin'));
    }
  };

  return (
    <div>
      <StudentFeesHeader />

      {/* Assign Discount Card */}
      <form
        onSubmit={handleSave}
        className="mb-6 rounded-2xl border border-slate-200/80 border-t-4 border-t-blue-600 bg-white p-5 shadow-card sm:p-6"
      >
        <div className="mb-4 flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <Percent className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Sii Arday Qiimo Dhimis (Assign Student Discount)
            </h2>
            <p className="text-xs text-slate-500">
              Geli Student ID ama magaca ardayga si aad u siiso qiimo dhimis joogto ah — si toos ah ayay uga soo
              muuqanaysaa marka lacagta la qabanayo.
            </p>
          </div>
        </div>

        {/* Student Search / Selected Banner */}
        {!selectedStudent ? (
          <div className="relative mb-5">
            <label className="label-text">Student ID ama Magaca Ardayga *</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-600" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setDropdownOpen(true);
                }}
                placeholder="Geli Student ID (tusaale MK-2026-0001) ama magaca ardayga..."
                className="input-field py-3 pl-10"
              />
            </div>

            {dropdownOpen && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-full z-20 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                {searchResults.length > 0 ? (
                  searchResults.map((s) => (
                    <button
                      key={s._id}
                      type="button"
                      onClick={() => handleSelectStudent(s)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition hover:bg-blue-50/70"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900">{studentName(s)}</span>
                          <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-700">
                            {s.studentId}
                          </span>
                          {formatStudentDiscount(s) && (
                            <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                              Discount: {formatStudentDiscount(s)}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {s.currentClass?.name || 'Mustawa'} • Tel: {studentPhone(s) || '—'}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white">
                        Dooro <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="px-4 py-5 text-center text-sm text-slate-400">Arday lama helin.</p>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/60 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-600 text-base font-extrabold text-white">
                {studentName(selectedStudent).charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold text-slate-900">{studentName(selectedStudent)}</span>
                  <span className="rounded-md bg-white px-2 py-0.5 font-mono text-xs font-bold text-blue-700 ring-1 ring-blue-200">
                    {selectedStudent.studentId}
                  </span>
                </div>
                <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-600">
                  <GraduationCap className="h-3.5 w-3.5 text-blue-600" />
                  {selectedStudent.currentClass?.name || '—'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedStudentId('');
                setDiscountValue('');
                setDiscountReason('');
              }}
              className="rounded-xl border border-blue-300 bg-white px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50"
            >
              Beddel Ardayga
            </button>
          </div>
        )}

        {/* Discount Fields */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label-text">Nooca Qiimo Dhimista</label>
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value)}
              className="input-field font-semibold"
            >
              <option value="fixed">Lacag Go'an ($ USD)</option>
              <option value="percent">Boqolley (% Percentage)</option>
            </select>
          </div>

          <div>
            <label className="label-text">
              {discountType === 'percent' ? 'Boqolleyda (%)*' : 'Qaddarka Dhimista ($) *'}
            </label>
            <input
              type="number"
              min="0.01"
              max={discountType === 'percent' ? 100 : undefined}
              step="0.01"
              required
              placeholder={discountType === 'percent' ? 'Tusaale: 50' : 'Tusaale: 5'}
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              className="input-field font-bold"
            />
          </div>

          <div>
            <label className="label-text">Sababta (Optional)</label>
            <input
              type="text"
              placeholder="Tusaale: Yatiim, Walaalo, Deeq Waxbarasho..."
              value={discountReason}
              onChange={(e) => setDiscountReason(e.target.value)}
              className="input-field"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            disabled={saving || !selectedStudent}
            className="btn-primary px-6"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Waa la kaydinayaa...' : 'Kaydi Qiimo Dhimista'}
          </button>
        </div>
      </form>

      {/* Discounted Students List */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
            <Tag className="h-4 w-4 text-blue-600" />
            Ardayda Leh Qiimo Dhimis ({discountedStudents.length})
          </h3>
        </div>

        <Table
          columns={['Student ID', 'Ardayga', 'Fasalka', 'Qiimo Dhimista', 'Sababta', '']}
          empty="Weli arday qiimo dhimis leh lama diiwaangelin."
          rows={discountedStudents.map((s) => (
            <tr key={s._id} className="hover:bg-slate-50">
              <td className="px-5 py-3.5 font-mono text-xs font-bold text-blue-700">{s.studentId}</td>
              <td className="px-5 py-3.5 font-bold text-slate-900">{studentName(s)}</td>
              <td className="px-5 py-3.5 text-slate-600">{s.currentClass?.name || '—'}</td>
              <td className="px-5 py-3.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-0.5 text-xs font-extrabold text-emerald-700 ring-1 ring-emerald-200/80">
                  -{formatStudentDiscount(s)}
                </span>
              </td>
              <td className="px-5 py-3.5 text-xs text-slate-500">{s.discountReason || '—'}</td>
              <td className="px-5 py-3.5 text-right">
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSelectStudent(s)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Beddel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(s)}
                    className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                    title="Ka qaad qiimo dhimista"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        />
      </div>
    </div>
  );
}
