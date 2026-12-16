import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Award,
  Printer,
  Sparkles,
  ShieldCheck,
  FileText,
  CheckCircle2,
  Search,
} from 'lucide-react';
import api from '../services/api';
import {
  PageHeader,
  StatCard,
  Badge,
  SearchInput,
  LoadingSpinner,
  EmptyState,
  formatDate,
} from '../components/UI';

export default function CertificatesPage() {
  const navigate = useNavigate();
  const [certificates, setCertificates] = useState([]);
  const [pendingGraduates, setPendingGraduates] = useState([]);
  const [summary, setSummary] = useState({
    totalCertificates: 0,
    highDistinction: 0,
    distinction: 0,
    pendingPreparation: 0,
  });
  const [search, setSearch] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyResult, setVerifyResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [issuingId, setIssuingId] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      const { data } = await api.get('/certificates', {
        params: { search: search || undefined },
      });
      setCertificates(data.certificates || []);
      setPendingGraduates(data.graduatesWithoutCert || []);
      setSummary(data.summary || {});
    } catch {
      toast.error('Failed to load graduation certificates');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handlePrepareCert = async (studentId) => {
    setIssuingId(studentId);
    try {
      const { data } = await api.post(`/certificates/issue/${studentId}`);
      toast.success(data.message);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to prepare certificate');
    } finally {
      setIssuingId(null);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!verifyCode.trim()) return;
    try {
      const { data } = await api.get(`/certificates/verify/${encodeURIComponent(verifyCode.trim())}`);
      setVerifyResult({ ok: true, cert: data.certificate });
    } catch (err) {
      setVerifyResult({
        ok: false,
        message: err.response?.data?.message || 'Certificate code not found.',
      });
    }
  };

  return (
    <div>
      <PageHeader
        title="Graduates & Graduation Certificates"
        subtitle="Students who pass their final mustawa are automatically marked as Graduate and receive an official printable certificate."
      />

      {/* KPI Row */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Award}
          label="Certificates Prepared"
          value={summary.totalCertificates || 0}
          subtext="Ready to view & print"
          tone="indigo"
        />
        <StatCard
          icon={Sparkles}
          label="High Distinction (≥90%)"
          value={summary.highDistinction || 0}
          tone="amber"
        />
        <StatCard
          icon={CheckCircle2}
          label="Distinction (80–89%)"
          value={summary.distinction || 0}
          tone="emerald"
        />
        <StatCard
          icon={ShieldCheck}
          label="Pending Preparation"
          value={summary.pendingPreparation || 0}
          subtext="Graduates awaiting issue"
          tone="blue"
        />
      </div>

      {/* Pending Graduates (if any manually graduated without cert) */}
      {pendingGraduates.length > 0 && (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="text-sm font-bold text-amber-900">
            Graduates Pending Certificate Preparation ({pendingGraduates.length})
          </h2>
          <div className="mt-3 space-y-2">
            {pendingGraduates.map((stu) => (
              <div
                key={stu._id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3 shadow-xs"
              >
                <div>
                  <span className="font-semibold text-slate-900">{stu.user?.fullName}</span>
                  <span className="ml-2 font-mono text-xs text-blue-700">{stu.studentId}</span>
                  <span className="ml-2 text-xs text-slate-500">· {stu.currentClass?.name}</span>
                </div>
                <button
                  type="button"
                  disabled={issuingId === stu._id}
                  onClick={() => handlePrepareCert(stu._id)}
                  className="btn-primary py-1.5 text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {issuingId === stu._id ? 'Preparing...' : 'Prepare Certificate'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Certificate Verification Bar */}
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card p-4">
          <label className="label-text">Search Graduates & Certificates</label>
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search certificate #, student name, ID, honors..."
          />
        </div>

        <form onSubmit={handleVerify} className="card p-4">
          <label className="label-text">Verify Certificate Authenticity</label>
          <div className="flex gap-2">
            <input
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value)}
              placeholder="Enter Cert # or Verify Code (e.g. MK-CERT-2026-0001)"
              className="input-field"
            />
            <button type="submit" className="btn-secondary shrink-0">
              <Search className="h-4 w-4 text-blue-600" /> Verify
            </button>
          </div>
          {verifyResult && (
            <div
              className={`mt-2.5 rounded-xl px-3 py-2 text-xs font-medium ${
                verifyResult.ok
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {verifyResult.ok ? (
                <>
                  <strong>Verified Valid:</strong> {verifyResult.cert.studentName} (
                  {verifyResult.cert.studentCode}) — Graduate of{' '}
                  {verifyResult.cert.graduatingClass?.name} ({verifyResult.cert.academicYear?.name}) ·{' '}
                  {verifyResult.cert.honors}
                </>
              ) : (
                verifyResult.message
              )}
            </div>
          )}
        </form>
      </div>

      {/* Certificates Table */}
      {loading ? (
        <LoadingSpinner label="Loading graduation certificates..." />
      ) : certificates.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No graduation certificates issued yet"
          description="When students pass the final mustawa they are marked as Graduate and their certificate is prepared here."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Certificate #</th>
                  <th className="px-5 py-3.5">Graduate</th>
                  <th className="px-5 py-3.5">Final Mustawa & Year</th>
                  <th className="px-5 py-3.5">Result & Honors</th>
                  <th className="px-5 py-3.5">Issued Date</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {certificates.map((cert) => (
                  <tr key={cert._id} className="hover:bg-blue-50/30">
                    <td className="px-5 py-3.5">
                      <p className="font-mono text-xs font-bold text-blue-800">
                        {cert.certificateNumber}
                      </p>
                      <p className="font-mono text-[11px] text-slate-400">
                        Code: {cert.verificationCode}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-slate-900">{cert.studentName}</p>
                        <Badge tone="indigo">GRADUATE</Badge>
                      </div>
                      <p className="font-mono text-xs text-slate-500">{cert.studentCode}</p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">
                      <p className="font-medium">{cert.graduatingClass?.name}</p>
                      <p className="text-xs text-slate-500">{cert.academicYear?.name}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-slate-900">
                        {cert.finalPercentage}% ({cert.finalGrade})
                      </p>
                      <Badge tone="amber">{cert.honors}</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {formatDate(cert.issuedAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/certificate/${cert.student?._id || cert.student}`)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          <Printer className="h-3.5 w-3.5" /> Certificate
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/report-card/${cert.student?._id || cert.student}`)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                          title="View Report Card"
                        >
                          <FileText className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
