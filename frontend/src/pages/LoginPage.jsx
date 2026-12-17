import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  ClipboardCheck,
  CreditCard,
  GraduationCap,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@machadkaab.edu', password: 'Password123!' },
  { role: 'Teacher', email: 'teacher@machadkaab.edu', password: 'Password123!' },
  { role: 'Student', email: 'student@machadkaab.edu', password: 'Password123!' },
  { role: 'Graduate', email: 'maryam@machadkaab.edu', password: 'Password123!' },
];

const FEATURES = [
  {
    icon: ClipboardCheck,
    title: 'Smart Exams & Auto-Promotion',
    text: 'Automated grading, report cards, Mustawa progression & certificates.',
  },
  {
    icon: CreditCard,
    title: 'Student Fees, Receipts & Payroll',
    text: 'Instant official receipts, expenses tracking, and financial reports.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-Based Institute Portals',
    text: 'Dedicated workspaces for Admin, Teachers, Accountants, and Students.',
  },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const savedEmail = localStorage.getItem('mk_remember_email');
    if (savedEmail) {
      setEmail(savedEmail);
      setRememberMe(true);
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error('Please enter both email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const data = await login(email, password);
      if (rememberMe) localStorage.setItem('mk_remember_email', email.trim());
      else localStorage.removeItem('mk_remember_email');
      toast.success(`Welcome back, ${data.user.fullName}!`);
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (acct) => {
    setEmail(acct.email);
    setPassword(acct.password);
    toast.success(`${acct.role} credentials filled — click Sign In`, {
      id: 'demo-fill',
      duration: 2400,
    });
  };

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-[#f6f8fc]">
      {/* Left Obsidian Dark Slate Brand Panel */}
      <section className="relative hidden lg:flex lg:col-span-5 xl:col-span-5 flex-col justify-between overflow-hidden bg-[#0b1120] px-10 py-10 text-white">
        {/* Subtle Blue Radial Ambient Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-sky-500/15 blur-3xl"
        />

        {/* Brand Mark */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-glow">
            <GraduationCap className="h-6 w-6" strokeWidth={2.2} />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-white leading-none">MACHADKAAB</h1>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-widest text-slate-400">
              Institute Management
            </p>
          </div>
        </div>

        {/* Center Headline & Feature Cards */}
        <div className="relative z-10 my-auto py-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-300">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
            All-in-One Academic &amp; Finance Platform
          </span>
          <h2 className="mt-5 text-4xl font-extrabold leading-[1.15] tracking-tight text-white">
            Modern Institute Management, Simplified.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-slate-400">
            Manage students, teachers, examinations, attendance, fees, and financial reports from one unified workspace.
          </p>

          <div className="mt-8 space-y-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div
                key={title}
                className="flex items-start gap-3.5 rounded-2xl border border-slate-800/90 bg-slate-900/60 p-4 backdrop-blur-sm"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600/15 text-blue-400 ring-1 ring-blue-500/25">
                  <Icon className="h-5 w-5" strokeWidth={1.9} />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-100">{title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <p className="relative z-10 text-xs text-slate-500">
          © {new Date().getFullYear()} MachadKaab Institute Management System.
        </p>
      </section>

      {/* Right Sign-In Panel */}
      <section className="lg:col-span-7 xl:col-span-7 flex min-h-screen flex-col items-center justify-center px-5 py-10 sm:px-8">
        {/* Mobile Brand Header */}
        <div className="mb-7 flex items-center gap-3 lg:hidden">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-glow">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-slate-900 leading-none">MACHADKAAB</h1>
            <p className="mt-0.5 text-[11px] font-semibold text-slate-500">Institute Management System</p>
          </div>
        </div>

        {/* Crisp White Login Card */}
        <div className="w-full max-w-[440px] animate-pop-in rounded-3xl border border-slate-200/80 bg-white p-7 shadow-elevated sm:p-10">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Sign in to your account</h2>
            <p className="mt-1.5 text-sm text-slate-500">Enter your credentials to access your portal.</p>
          </div>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <label htmlFor="email" className="label-text">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@machadkaab.edu"
                  className="input-field pl-10"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="label-text">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="input-field pl-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 transition hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <label className="inline-flex cursor-pointer select-none items-center gap-2 text-xs font-medium text-slate-600">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Remember me</span>
              </label>
              <button
                type="button"
                onClick={() =>
                  toast('Please contact your Institute Administrator to reset your password.', {
                    id: 'forgot-password',
                  })
                }
                className="text-xs font-bold text-blue-600 transition hover:text-blue-700 hover:underline"
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary mt-2 w-full py-3"
            >
              <LogIn className="h-4 w-4" />
              <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
            </button>
          </form>

          {/* Quick Demo Accounts */}
          <div className="mt-7 border-t border-slate-100 pt-5">
            <p className="mb-2.5 text-center text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Quick Demo Access
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.role}
                  type="button"
                  onClick={() => quickFill(acct)}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-xs font-bold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                >
                  {acct.role}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
