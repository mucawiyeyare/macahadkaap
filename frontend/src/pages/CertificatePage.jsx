import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Printer,
  Download,
  ArrowLeft,
  Award,
  School,
  FileText,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, Badge, LoadingSpinner, EmptyState, formatDate } from '../components/UI';

export default function CertificatePage() {
  const { studentId: paramStudentId } = useParams();
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const resolvedStudentId = paramStudentId || profile?._id;
  const [data, setData] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [canIssue, setCanIssue] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchCertificate = useCallback(async () => {
    if (!resolvedStudentId) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const { data: res } = await api.get(`/certificates/student/${resolvedStudentId}`);
      setData(res);
      setCanIssue(false);
    } catch (err) {
      setData(null);
      setErrorMsg(
        err.response?.data?.message || 'Graduation Certificate is not available for this student yet.'
      );
      if (user?.role === 'admin' && err.response?.data?.studentStatus === 'graduated') {
        setCanIssue(true);
      }
    } finally {
      setLoading(false);
    }
  }, [resolvedStudentId, user?.role]);

  useEffect(() => {
    fetchCertificate();
  }, [fetchCertificate]);

  const handlePrepareCertificate = async () => {
    setIssuing(true);
    try {
      const { data: res } = await api.post(`/certificates/issue/${resolvedStudentId}`);
      toast.success(res.message);
      await fetchCertificate();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to prepare certificate');
    } finally {
      setIssuing(false);
    }
  };

  if (loading) return <LoadingSpinner label="Preparing Official Graduation Certificate..." />;

  if (!data) {
    return (
      <div>
        <PageHeader
          title="Graduation Certificate"
          subtitle="Official graduation diploma awarded upon successfully finishing the final mustawa."
          actions={
            user?.role !== 'student' && (
              <button type="button" onClick={() => navigate(-1)} className="btn-secondary">
                <ArrowLeft className="h-4 w-4" /> Back
              </button>
            )
          }
        />
        <EmptyState
          icon={Award}
          title="Certificate Not Yet Issued"
          description={errorMsg}
          action={
            canIssue ? (
              <button
                type="button"
                onClick={handlePrepareCertificate}
                disabled={issuing}
                className="btn-primary"
              >
                <Sparkles className="h-4 w-4" />
                {issuing ? 'Preparing Certificate...' : 'Prepare Official Graduation Certificate'}
              </button>
            ) : null
          }
        />
      </div>
    );
  }

  const { certificate: cert, institute, student } = data;

  // "Download PDF": names the document after the certificate, then opens the print
  // dialog where the browser's "Save as PDF" destination produces the file.
  const handleDownload = () => {
    const prev = document.title;
    document.title = `Graduation-Certificate-${cert.certificateNumber}`;
    const restore = () => {
      document.title = prev;
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);
    window.print();
  };

  return (
    <div>
      <PageHeader
        title="Official Graduation Certificate"
        subtitle={`Prepared automatically upon completing ${cert.graduatingClass?.name} (Final Mustawa) · Certificate No. ${cert.certificateNumber}`}
        actions={
          <>
            {user?.role !== 'student' && (
              <button type="button" onClick={() => navigate(-1)} className="btn-secondary">
                <ArrowLeft className="h-4 w-4" /> Back
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                navigate(
                  user?.role === 'student' ? '/report-card' : `/report-card/${student._id}`
                )
              }
              className="btn-secondary"
            >
              <FileText className="h-4 w-4 text-blue-600" /> View Report Card
            </button>
            <button type="button" onClick={handleDownload} className="btn-secondary">
              <Download className="h-4 w-4 text-blue-600" /> Download PDF
            </button>
            <button type="button" onClick={() => window.print()} className="btn-primary">
              <Printer className="h-4 w-4" /> Print Certificate
            </button>
          </>
        }
      />

      {/* Celebratory Graduate Status Strip (screen only) */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-900 px-6 py-4 text-white shadow-soft no-print">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 ring-1 ring-amber-300/40">
            <Award className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Verified Graduate · Official Diploma Prepared
            </p>
            <p className="text-sm font-semibold text-white">
              {cert.studentName} ({cert.studentCode}) — {cert.honors} ({cert.finalPercentage}%, Grade{' '}
              {cert.finalGrade})
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-blue-100">
          <ShieldCheck className="h-4 w-4 text-emerald-300" />
          <span>Verification Code:</span>
          <code className="rounded bg-white/15 px-2 py-0.5 font-mono font-bold text-white">
            {cert.verificationCode}
          </code>
        </div>
      </div>

      {/* Printable Framed Official Graduation Certificate */}
      <div className="certificate-sheet mx-auto max-w-4xl rounded-xl bg-white p-3 shadow-2xl ring-1 ring-slate-200 sm:p-5">
        {/* Outer Double Royal-Blue Ornamental Frame */}
        <div className="relative overflow-hidden rounded-lg border-[8px] border-double border-blue-950 bg-gradient-to-b from-blue-50/40 via-white to-amber-50/30 p-6 sm:p-10">
          {/* Inner Gold Trim Border */}
          <div className="pointer-events-none absolute inset-3 rounded border border-amber-400/70" />

          {/* Decorative Corner Accents */}
          <div className="pointer-events-none absolute left-5 top-5 h-7 w-7 border-l-2 border-t-2 border-blue-900" />
          <div className="pointer-events-none absolute right-5 top-5 h-7 w-7 border-r-2 border-t-2 border-blue-900" />
          <div className="pointer-events-none absolute bottom-5 left-5 h-7 w-7 border-b-2 border-l-2 border-blue-900" />
          <div className="pointer-events-none absolute bottom-5 right-5 h-7 w-7 border-b-2 border-r-2 border-blue-900" />

          <div className="relative z-10 text-center">
            {/* Institute Crest & Name */}
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-900 to-blue-700 text-amber-300 shadow-lg ring-4 ring-amber-300/40">
              <School className="h-8 w-8" />
            </div>

            <p className="mt-4 text-xs font-extrabold uppercase tracking-[0.3em] text-blue-900">
              {cert.institutionName || institute.name}
            </p>
            <p className="mt-1 text-xs italic text-slate-500">
              {institute.motto} · {institute.location}
            </p>

            {/* Title */}
            <h1 className="font-certificate mt-6 text-3xl font-bold tracking-wide text-blue-950 sm:text-5xl">
              Certificate of Graduation
            </h1>

            {/* Graduate Ribbon */}
            <div className="mt-4 flex items-center justify-center gap-3">
              <span className="h-px w-14 bg-amber-400" />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-950 px-4 py-1 text-xs font-extrabold uppercase tracking-[0.22em] text-amber-300 shadow-sm">
                <CheckCircle2 className="h-3.5 w-3.5" /> Official Graduate
              </span>
              <span className="h-px w-14 bg-amber-400" />
            </div>

            {/* Presentation Text */}
            <p className="mt-7 text-sm uppercase tracking-[0.18em] text-slate-500">
              This is proudly presented to
            </p>

            <h2 className="font-certificate mt-3 border-b-2 border-amber-400/80 pb-2 text-3xl font-bold text-blue-900 inline-block px-6 sm:text-4xl">
              {cert.studentName}
            </h2>

            <p className="mt-2 font-mono text-xs font-semibold tracking-wider text-slate-500">
              STUDENT ID: {cert.studentCode}
            </p>

            <p className="mx-auto mt-6 max-w-2xl text-sm leading-relaxed text-slate-700 sm:text-base">
              in recognition of having satisfactorily fulfilled all prescribed academic courses and
              final examinations of the graduating cohort{' '}
              <strong className="text-blue-950">{cert.graduatingClass?.name}</strong> during the{' '}
              <strong className="text-blue-950">{cert.academicYear?.name}</strong> Academic Year,
              and is hereby conferred the standing of{' '}
              <strong className="text-blue-950">Graduate</strong> of {institute.name}.
            </p>

            {/* Achievement & Honors Box */}
            <div className="mx-auto mt-7 grid max-w-2xl grid-cols-1 gap-3 rounded-xl border border-blue-100 bg-blue-50/50 p-4 sm:grid-cols-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Final Standing
                </p>
                <p className="mt-1 text-sm font-extrabold text-indigo-800">GRADUATE</p>
              </div>
              <div className="sm:border-x sm:border-blue-200/70">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Combined Result
                </p>
                <p className="mt-1 text-sm font-extrabold text-blue-950">
                  {cert.finalPercentage}% (Grade {cert.finalGrade})
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Honors Awarded
                </p>
                <p className="mt-1 text-sm font-extrabold text-amber-700">{cert.honors}</p>
              </div>
            </div>

            {/* Signatures & Official Embossed Seal */}
            <div className="mt-10 grid grid-cols-1 items-end gap-8 pt-4 sm:grid-cols-3">
              <div className="text-center">
                <p className="font-certificate text-lg italic text-blue-950">Academic Office</p>
                <div className="mx-auto mt-1 w-44 border-b border-slate-400" />
                <p className="mt-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
                  {institute.registrarTitle}
                </p>
              </div>

              {/* Official Embossed Seal */}
              <div className="flex flex-col items-center">
                <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full border-4 border-double border-amber-500 bg-gradient-to-br from-blue-950 to-blue-800 text-amber-300 shadow-lg ring-4 ring-blue-100">
                  <Award className="h-6 w-6" />
                  <span className="mt-0.5 text-[9px] font-extrabold uppercase tracking-widest">
                    {institute.code}
                  </span>
                  <span className="text-[8px] font-bold uppercase tracking-widest text-white">
                    Graduate Seal
                  </span>
                </div>
              </div>

              <div className="text-center">
                <p className="font-certificate text-lg italic text-blue-950">
                  {cert.issuedBy?.fullName || 'Abdirahman Hassan'}
                </p>
                <div className="mx-auto mt-1 w-44 border-b border-slate-400" />
                <p className="mt-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
                  {institute.directorTitle}
                </p>
              </div>
            </div>

            {/* Certificate Metadata Footer */}
            <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-[11px] text-slate-500">
              <span>
                Certificate No: <strong className="font-mono text-slate-800">{cert.certificateNumber}</strong>
              </span>
              <span>
                Awarded On: <strong className="text-slate-800">{formatDate(cert.graduationDate || cert.issuedAt)}</strong>
              </span>
              <span>
                Verify Code: <strong className="font-mono text-blue-800">{cert.verificationCode}</strong>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
