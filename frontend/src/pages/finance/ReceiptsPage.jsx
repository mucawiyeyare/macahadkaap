import { useState, useEffect, useMemo } from 'react';
import toast from 'react-hot-toast';
import {
  CreditCard,
  Search,
  ArrowRight,
  Check,
  Phone,
  Users,
  GraduationCap,
  Printer,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Receipt,
} from 'lucide-react';
import api from '../../services/api';
import { LoadingSpinner, formatCurrency, formatDate } from '../../components/UI';
import {
  PAYMENT_METHODS,
  EXAM_PERIODS,
  today,
  currentMonthKey,
  formatMonthLabel,
  getTwelveMonthOptions,
  studentName,
  studentArabicName,
  studentPhone,
  matchesStudent,
  computeStudentDiscount,
  formatStudentDiscount,
  calculateStudentPeriodObligation,
  errorText,
  useFinance,
  StudentFeesHeader,
  ReceiptModal,
  Table,
} from './shared';

export default function ReceiptsPage() {
  const { data, loading, reload } = useFinance();
  const [searchQuery, setSearchQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState('');

  // Payment form state
  const [feeType, setFeeType] = useState('monthly');
  const [period, setPeriod] = useState(currentMonthKey());
  const [discountInput, setDiscountInput] = useState('0');
  const [paymentDate, setPaymentDate] = useState(today());
  const [amountPaidNow, setAmountPaidNow] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Receipt modal state
  const [activeReceipt, setActiveReceipt] = useState(null);

  const monthOptions = useMemo(() => getTwelveMonthOptions(), []);
  const students = data?.students || [];
  const invoices = data?.invoices || [];
  const payments = data?.payments || [];
  const feeCategories = data?.feeCategories || data?.categories || [];

  const selectedStudent = useMemo(
    () => students.find((s) => s._id === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [];
    return students.filter((s) => matchesStudent(s, q)).slice(0, 12);
  }, [students, searchQuery]);

  const studentInvoices = useMemo(
    () => invoices.filter((inv) => String(inv.studentId?._id || inv.studentId) === String(selectedStudentId)),
    [invoices, selectedStudentId]
  );

  const unpaidInvoices = useMemo(
    () => studentInvoices.filter((inv) => (inv.balance || 0) > 0),
    [studentInvoices]
  );

  const totalDebt = useMemo(
    () => unpaidInvoices.reduce((sum, inv) => sum + (Number(inv.balance) || 0), 0),
    [unpaidInvoices]
  );

  const studentPayments = useMemo(
    () => payments.filter((p) => String(p.studentId?._id || p.studentId) === String(selectedStudentId)),
    [payments, selectedStudentId]
  );

  const totalCollectedFromStudent = useMemo(
    () => studentPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
    [studentPayments]
  );

  // Check if current month is already paid or has an unpaid invoice
  const currentMonth = currentMonthKey();
  const currentMonthObligation = useMemo(() => {
    if (!selectedStudentId) return { balance: 0 };
    const baseProbe = calculateStudentPeriodObligation({
      studentId: selectedStudentId,
      period: currentMonth,
      feeType: 'monthly',
      discountInput: 0,
      invoices,
      feeCategories,
    });
    const autoDisc = baseProbe.existingInvoice
      ? baseProbe.existingInvoice.discountAmount || 0
      : computeStudentDiscount(selectedStudent, baseProbe.standardFee);
    return calculateStudentPeriodObligation({
      studentId: selectedStudentId,
      period: currentMonth,
      feeType: 'monthly',
      discountInput: autoDisc,
      invoices,
      feeCategories,
    });
  }, [selectedStudentId, selectedStudent, currentMonth, invoices, feeCategories]);

  // Include current month's unpaid balance if it doesn't have an invoice record yet
  const effectiveOutstanding = useMemo(() => {
    const hasCurrentInvoice = unpaidInvoices.some(
      (inv) => String(inv.monthOrTerm || inv.month) === currentMonth
    );
    const extraCurrent = !hasCurrentInvoice && currentMonthObligation.balance > 0 ? currentMonthObligation.balance : 0;
    const count = unpaidInvoices.length + (extraCurrent > 0 ? 1 : 0);
    return { total: totalDebt + extraCurrent, count };
  }, [totalDebt, unpaidInvoices, currentMonth, currentMonthObligation.balance]);
  // Live obligation calculation
  const obligation = useMemo(() => {
    if (!selectedStudentId) {
      return {
        existingInvoice: null,
        standardFee: 0,
        discount: 0,
        amountDue: 0,
        amountPaidSoFar: 0,
        balance: 0,
        status: 'unpaid',
      };
    }
    return calculateStudentPeriodObligation({
      studentId: selectedStudentId,
      period,
      feeType,
      discountInput: Number(discountInput) || 0,
      invoices,
      feeCategories,
    });
  }, [selectedStudentId, period, feeType, discountInput, invoices, feeCategories]);

  // Auto-sync discount: existing invoice discount OR student's saved standing discount
  useEffect(() => {
    if (!selectedStudent) return;
    if (obligation.existingInvoice) {
      setDiscountInput(String(obligation.existingInvoice.discountAmount || 0));
    } else {
      const autoDisc = computeStudentDiscount(selectedStudent, obligation.standardFee);
      setDiscountInput(String(autoDisc));
    }
  }, [selectedStudent?._id, period, feeType, obligation.existingInvoice?._id, obligation.standardFee]);

  // Auto-fill Amount Paid Now whenever remaining balance changes
  useEffect(() => {
    if (!selectedStudentId) return;
    setAmountPaidNow(obligation.balance > 0 ? String(obligation.balance) : '0');
  }, [selectedStudentId, period, feeType, obligation.balance]);

  if (loading) return <LoadingSpinner />;
  if (!data) return null;

  const handleSelectStudent = (student) => {
    setSelectedStudentId(student._id);
    setSearchQuery('');
    setDropdownOpen(false);
    setFeeType('monthly');
    setPeriod(currentMonthKey());
    setDiscountInput('0');
    setNotes('');
  };

  const handleClearStudent = () => {
    setSelectedStudentId('');
    setSearchQuery('');
    setDiscountInput('0');
    setNotes('');
  };

  const handleFeeTypeChange = (nextType) => {
    setFeeType(nextType);
    setDiscountInput('0');
    if (nextType === 'monthly') {
      setPeriod(currentMonthKey());
    } else {
      setPeriod(EXAM_PERIODS[0]);
    }
  };

  const handlePickUnpaidInvoice = (inv) => {
    const invPeriod = inv.monthOrTerm || inv.month;
    const isExam = EXAM_PERIODS.includes(invPeriod) || /imtixaan|exam/i.test(inv.title || '');
    setFeeType(isExam ? 'exam' : 'monthly');
    setPeriod(invPeriod);
    setDiscountInput(String(inv.discountAmount || 0));
    window.scrollTo({ top: 180, behavior: 'smooth' });
  };

  const handleDiscountChange = (val) => {
    if (val === '') {
      setDiscountInput('');
      return;
    }
    const num = Math.max(0, Number(val));
    const capped = Math.min(num, obligation.standardFee);
    setDiscountInput(String(capped));
  };

  const handleSubmitPayment = async (e) => {
    e.preventDefault();
    const payVal = Number(amountPaidNow);
    if (!selectedStudent) return;
    if (!(payVal > 0)) {
      toast.error('Fadlan geli lacag ka badan $0');
      return;
    }
    if (payVal > obligation.balance) {
      toast.error(`Lacagta la bixinayo kama badnaan karto haraaga (${formatCurrency(obligation.balance)})`);
      return;
    }

    setSaving(true);
    try {
      const title =
        feeType === 'exam' ? `Fiiga Imtixaanka (${period})` : `Fiiga Bisha (${period})`;

      const { data: result } = await api.post('/institute/finance/direct-payment', {
        studentId: selectedStudent._id,
        invoiceId: obligation.existingInvoice?._id || undefined,
        feeType,
        title,
        monthOrTerm: period,
        baseAmount: obligation.standardFee,
        amount: payVal,
        discountAmount: obligation.discount,
        paymentMethod,
        paymentDate,
        notes,
      });

      toast.success(`Rasiidh ${result.payment.receiptNumber} waa la sameeyay!`);
      setNotes('');
      await reload();
      setActiveReceipt(result.payment);
    } catch (err) {
      toast.error(errorText(err, 'Lacag-bixinta lama kaydin karin'));
    } finally {
      setSaving(false);
    }
  };

  const statusBadge =
    obligation.status === 'paid' ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5" /> Paid
      </span>
    ) : obligation.status === 'partial' ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-700">
        Partially Paid
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-700">
        Unpaid
      </span>
    );

  return (
    <div>
      <StudentFeesHeader />

      {/* Top Student Search Card */}
      <div className="mb-6 rounded-2xl border border-slate-200/80 border-t-4 border-t-blue-600 bg-white p-5 shadow-sm sm:p-6 no-print">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Lacag Bixin &amp; Rasiid</h2>
              <p className="text-xs text-slate-500">Geli Student ID ama magaca, eeg biilka, kadib qabso lacagta.</p>
            </div>
          </div>
          <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
            Machadka (Institute)
          </span>
        </div>

        {/* Search Input & Live Dropdown */}
        {!selectedStudent ? (
          <div className="relative mt-4">
            <label className="mb-1.5 block text-xs font-bold text-slate-700">Student ID ama Magaca *</label>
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
                placeholder="Geli Student ID, Magaca ardayga, ama Taleefanka..."
                className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10"
              />
            </div>

            {dropdownOpen && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-full z-20 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                {filteredStudents.length > 0 ? (
                  filteredStudents.map((s) => (
                    <button
                      key={s._id}
                      type="button"
                      onClick={() => handleSelectStudent(s)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition hover:bg-blue-50/70"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900">{studentName(s)}</span>
                          {studentArabicName(s) && (
                            <span className="text-xs text-slate-500">{studentArabicName(s)}</span>
                          )}
                          <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-700">
                            {s.studentId}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {s.currentClass?.name || 'Mustawa'} • Tel: {studentPhone(s) || '—'} • Waalid: {s.guardianName}{' '}
                          {s.guardianPhone}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white">
                        Dooro <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="px-4 py-6 text-center text-sm text-slate-400">
                    Arday ku habboon lama helin ("{searchQuery}").
                  </p>
                )}
              </div>
            )}
          </div>
        ) : (
          /* Selected Student Banner */
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50/60 p-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-600 text-lg font-extrabold text-white shadow-sm">
                {studentName(selectedStudent).charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-extrabold text-slate-900">{studentName(selectedStudent)}</h3>
                  {studentArabicName(selectedStudent) && (
                    <span className="text-sm text-slate-600">{studentArabicName(selectedStudent)}</span>
                  )}
                  <span className="rounded-md bg-white px-2 py-0.5 font-mono text-xs font-bold text-blue-700 ring-1 ring-blue-200">
                    {selectedStudent.studentId}
                  </span>
                  {formatStudentDiscount(selectedStudent) && (
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                      Discount: -{formatStudentDiscount(selectedStudent)}
                      {selectedStudent.discountReason ? ` (${selectedStudent.discountReason})` : ''}
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <GraduationCap className="h-3.5 w-3.5 text-blue-600" />
                    {selectedStudent.currentClass?.name || '—'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5 text-blue-600" />
                    {studentPhone(selectedStudent) || '—'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-blue-600" />
                    Waalid: {selectedStudent.guardianName} ({selectedStudent.guardianPhone})
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClearStudent}
              className="rounded-xl border border-blue-300 bg-white px-3.5 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-50"
            >
              Dooro Arday Kale
            </button>
          </div>
        )}
      </div>

      {/* Empty State when no student is selected */}
      {!selectedStudent ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white px-6 py-16 text-center no-print">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <Search className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-lg font-extrabold text-slate-900">Dooro Arday si aad u bilaawdo</h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
            Fadlan isticmaal sanduuqa raadinta ee sare si aad u dooratid ardayga adigoo isticmaalaya Magaciisa
            (Soomaali/Carabi), ID-ga, ama Taleefankiisa.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {['Magaca Ardayga', 'Aqoonsiga (ID)', 'Taleefanka', 'Magaca Carabiga'].map((label) => (
              <span
                key={label}
                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-semibold text-blue-700"
              >
                <Check className="h-3.5 w-3.5" /> {label}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-6 no-print">
          {/* Payment & Receipt Form Card */}
          <form
            onSubmit={handleSubmitPayment}
            className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card"
          >
            {/* Card Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-6 py-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Foomka Lacag-bixinta</h3>
                <p className="text-xs text-slate-500">Dooro nooca fiiga iyo bisha, kadib qabso lacagta.</p>
              </div>
              {effectiveOutstanding.total > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-bold text-rose-700">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Haraaga Guud: {formatCurrency(effectiveOutstanding.total)} ({effectiveOutstanding.count} bil)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Ma jiro haraa lagu leeyahay
                </span>
              )}
            </div>

            <div className="space-y-6 p-6">
              {/* Section 1: Fee & Period Selection */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="label-text">1. Nooca Fiiga</label>
                  <select
                    value={feeType}
                    onChange={(e) => handleFeeTypeChange(e.target.value)}
                    className="input-field font-semibold"
                  >
                    <option value="monthly">Monthly (Fiiga Bisha)</option>
                    <option value="exam">Exam (Fiiga Imtixaanka)</option>
                  </select>
                </div>

                <div>
                  <label className="label-text">2. Bisha / Imtixaanka</label>
                  <select
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                    className="input-field font-semibold"
                  >
                    {feeType === 'monthly'
                      ? monthOptions.map((m) => (
                          <option key={m} value={m}>
                            {formatMonthLabel(m)}
                          </option>
                        ))
                      : EXAM_PERIODS.map((ex) => (
                          <option key={ex} value={ex}>
                            {ex}
                          </option>
                        ))}
                    {!monthOptions.includes(period) && !EXAM_PERIODS.includes(period) && (
                      <option value={period}>{formatMonthLabel(period)}</option>
                    )}
                  </select>
                </div>

                <div>
                  <label className="label-text">3. Qiimo Dhimis / Discount ($)</label>
                  <input
                    type="number"
                    min="0"
                    max={obligation.standardFee}
                    step="0.01"
                    value={discountInput}
                    onChange={(e) => handleDiscountChange(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>

              {/* 4-Column Live Calculation Strip */}
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 lg:grid-cols-4">
                <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200/70">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Standard Fee</p>
                  <p className="mt-1 text-lg font-extrabold text-slate-900">
                    {formatCurrency(obligation.standardFee)}
                  </p>
                  {obligation.discount > 0 && (
                    <p className="mt-0.5 text-[11px] font-semibold text-blue-700">
                      -{formatCurrency(obligation.discount)} → Due: {formatCurrency(obligation.amountDue)}
                    </p>
                  )}
                </div>

                <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200/70">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Horay Loo Bixiyay</p>
                  <p className="mt-1 text-lg font-extrabold text-emerald-700">
                    {formatCurrency(obligation.amountPaidSoFar)}
                  </p>
                </div>

                <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200/70">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Balance Bill</p>
                  <p
                    className={`mt-1 text-lg font-extrabold ${
                      obligation.balance > 0 ? 'text-rose-600' : 'text-emerald-700'
                    }`}
                  >
                    {formatCurrency(obligation.balance)}
                  </p>
                </div>

                <div className="flex flex-col justify-between rounded-xl bg-white p-3 ring-1 ring-slate-200/70">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Xaaladda</p>
                  <div className="mt-1">{statusBadge}</div>
                </div>
              </div>

              {/* Section 2: Payment Details (clean 2x2 grid) */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-text">Lacagta La Bixinayo ($ USD) *</label>
                  <input
                    type="number"
                    min="0.01"
                    max={obligation.balance > 0 ? obligation.balance : undefined}
                    step="0.01"
                    required
                    disabled={obligation.balance <= 0}
                    value={amountPaidNow}
                    onChange={(e) => setAmountPaidNow(e.target.value)}
                    className="input-field text-base font-extrabold text-blue-700"
                  />
                </div>

                <div>
                  <label className="label-text">Habka Lacag-bixinta *</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="input-field font-semibold"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="label-text">Taariikhda Lacag-bixinta *</label>
                  <input
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="label-text">Fiiro Gaar ah (Optional)</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Tusaale: Zaad Ref / Fariin..."
                    className="input-field"
                  />
                </div>
              </div>
            </div>

            {/* Clean Footer Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-4">
              <p className="text-xs text-slate-500">
                Muddada la dooray:{' '}
                <strong className="text-slate-900">{formatMonthLabel(period)}</strong>
              </p>
              <button
                type="submit"
                disabled={saving || obligation.balance <= 0}
                className="btn-primary px-6 py-2.5"
              >
                <Receipt className="h-4 w-4" />
                {saving ? 'Waa la qabanayaa...' : 'Qabo Lacagta & Soo saar Rasiidka'}
              </button>
            </div>
          </form>

          {/* Bottom Table 1: Unpaid Months (Bilaha Aan La Bixin) */}
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                <Calendar className="h-4 w-4 text-rose-500" />
                Bilaha Aan La Bixin (Unpaid Bills)
              </h3>
              <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">
                Wadarta Haraaga: {formatCurrency(totalDebt)}
              </span>
            </div>
            <Table
              columns={['Muddada', 'Invoice #', 'Standard Fee', 'Discount', 'Due', 'Paid', 'Balance', 'Status', '']}
              empty="Ma jiraan biilal aan la bixin oo u yaalla ardaygan."
              rows={unpaidInvoices.map((inv) => (
                <tr key={inv._id} className="hover:bg-slate-50">
                  <td className="px-5 py-3.5 font-semibold text-slate-900">
                    {formatMonthLabel(inv.monthOrTerm || inv.month).replace(' — Bishan', '')}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-slate-500">{inv.invoiceNumber}</td>
                  <td className="px-5 py-3.5">{formatCurrency(inv.baseAmount || inv.totalAmount)}</td>
                  <td className="px-5 py-3.5 text-emerald-600">{formatCurrency(inv.discountAmount || 0)}</td>
                  <td className="px-5 py-3.5 font-semibold">{formatCurrency(inv.totalAmount)}</td>
                  <td className="px-5 py-3.5 text-emerald-700">{formatCurrency(inv.paidAmount)}</td>
                  <td className="px-5 py-3.5 font-bold text-rose-600">{formatCurrency(inv.balance)}</td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        inv.paidAmount > 0 ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {inv.paidAmount > 0 ? 'Partial' : 'Unpaid'}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => handlePickUnpaidInvoice(inv)}
                      className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
                    >
                      Dooro Bisha
                    </button>
                  </td>
                </tr>
              ))}
            />
          </div>

          {/* Bottom Table 2: Payment History (Taariikhda Lacag-bixinta) */}
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                <Receipt className="h-4 w-4 text-blue-600" />
                Taariikhda Lacag-bixinta (Payment History)
              </h3>
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                Wadarta La Qabtay: {formatCurrency(totalCollectedFromStudent)}
              </span>
            </div>
            <Table
              columns={['Receipt No', 'Muddada', 'Taariikhda', 'Qaddarka', 'Xisaabiyaha', 'Fiiro Gaar ah', '']}
              empty="Weli wax lacag-bixin ah looma diiwaangelin ardaygan."
              rows={studentPayments.map((p) => (
                <tr key={p._id} className="hover:bg-slate-50">
                  <td className="px-5 py-3.5 font-mono text-xs font-bold text-slate-800">{p.receiptNumber}</td>
                  <td className="px-5 py-3.5 font-medium text-slate-700">
                    {p.invoiceId?.monthOrTerm || p.invoiceId?.month
                      ? formatMonthLabel(p.invoiceId.monthOrTerm || p.invoiceId.month).replace(' — Bishan', '')
                      : '—'}
                  </td>
                  <td className="px-5 py-3.5 text-slate-500">{formatDate(p.paymentDate)}</td>
                  <td className="px-5 py-3.5 font-bold text-emerald-700">{formatCurrency(p.amount)}</td>
                  <td className="px-5 py-3.5 text-slate-600">{p.receivedBy || p.recordedBy?.fullName || '—'}</td>
                  <td className="px-5 py-3.5 text-xs text-slate-500">{p.notes || '—'}</td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => setActiveReceipt(p)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <Printer className="h-3.5 w-3.5" /> Rasiidka
                    </button>
                  </td>
                </tr>
              ))}
            />
          </div>
        </div>
      )}

      {/* Official Printable Receipt Modal */}
      <ReceiptModal payment={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
}
