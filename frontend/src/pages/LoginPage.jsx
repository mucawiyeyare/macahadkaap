import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  Users,
  ClipboardCheck,
  ShieldCheck,
  GraduationCap,
  School,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import loginHeroBg from '../assets/login-hero-bg.jpg';

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@machadkaab.edu', password: 'Password123!', desc: 'Full institute management' },
  { role: 'Teacher', email: 'teacher@machadkaab.edu', password: 'Password123!', desc: 'Assigned classes & marks' },
  { role: 'Student', email: 'student@machadkaab.edu', password: 'Password123!', desc: 'Results & report cards' },
  { role: 'Graduate', email: 'maryam@machadkaab.edu', password: 'Password123!', desc: 'Final class Graduate + Cert' },
];

const FEATURES = [
  {
    icon: ClipboardCheck,
    title: 'Smart Grading',
    text: 'Midterm + Final auto totals & grades',
  },
  {
    icon: ShieldCheck,
    title: 'Result Ranking',
    text: 'Positions by grade per Mustawa',
  },
  {
    icon: GraduationCap,
    title: 'Role Portals',
    text: 'Dedicated Admin, Teacher & Student views',
  },
];

function BrandMark({ className = 'h-10 w-10' }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Orbital swoosh accent */}
      <ellipse
        cx="24"
        cy="26"
        rx="20"
        ry="9"
        transform="rotate(-18 24 26)"
        stroke="#0ea5e9"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeDasharray="62 18"
      />
      {/* Academic crest / graduation cap */}
      <path
        d="M24 10L6 18.5L24 27L42 18.5L24 10Z"
        stroke="#0284c7"
        strokeWidth="2.5"
        strokeLinejoin="round"
        fill="#eff8ff"
      />
      <path
        d="M14 22.8V32.2C14 35.2 18.5 38 24 38C29.5 38 34 35.2 34 32.2V22.8"
        stroke="#1d4ed8"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M39 20.5V29.5"
        stroke="#0284c7"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="39" cy="31.5" r="2" fill="#0ea5e9" />
    </svg>
  );
}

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
      if (rememberMe) {
        localStorage.setItem('mk_remember_email', email.trim());
      } else {
        localStorage.removeItem('mk_remember_email');
      }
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
    toast.success(`${acct.role} demo credentials filled — click Sign In`, {
      id: 'demo-fill',
      duration: 2400,
    });
  };

  const handleForgotPassword = () => {
    toast('Please contact your Institute Administrator to reset your password.', {
      id: 'forgot-password',
      duration: 4000,
    });
  };

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-2 bg-[#f4f7fb]">
      {/* Left Hero Panel */}
      <section className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#edf6ff]">
        {/* Blended Bright Institute Photography on Right Side */}
        <img
          src={loginHeroBg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right-bottom opacity-90 select-none"
        />

        {/* Seamless Left-to-Right Soft Frosted Sky-White Gradient Veil */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(96deg, rgba(238,246,255,0.99) 0%, rgba(238,246,255,0.96) 40%, rgba(238,246,255,0.78) 58%, rgba(235,245,255,0.28) 78%, rgba(235,245,255,0.06) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(240,248,255,0.65) 0%, rgba(240,248,255,0.08) 32%, rgba(240,248,255,0.0) 75%)',
          }}
        />

        {/* Top & Main Content */}
        <div className="relative z-10 flex flex-1 flex-col justify-between px-10 xl:px-14 pt-9 pb-24">
          {/* Brand Header */}
          <div className="flex items-center gap-3">
            <BrandMark className="h-11 w-11 shrink-0" />
            <div>
              <h1 className="text-[22px] font-extrabold leading-none tracking-tight text-[#1552cc]">
                MACHADKAAB
              </h1>
              <p className="mt-1 text-[11.5px] font-medium text-slate-500">
                Institute Management System
              </p>
            </div>
          </div>

          {/* Center Headline + Features */}
          <div className="my-auto py-8 max-w-[400px]">
            <h2 className="text-[2.55rem] xl:text-[2.85rem] font-extrabold leading-[1.12] tracking-tight text-[#0f172a]">
              Smart Learning
              <br />
              Our Priority
            </h2>
            <p className="mt-4 max-w-[340px] text-[14px] leading-relaxed text-slate-600">
              We provide modern institute management with precision, automation, and clarity.
            </p>

            {/* Vertical Feature Highlights */}
            <div className="mt-8 space-y-4">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <div key={title} className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e5f0ff] text-[#2563eb] ring-1 ring-blue-200/70">
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
                  </div>
                  <div>
                    <p className="text-[13.5px] font-bold leading-snug text-slate-800">{title}</p>
                    <p className="text-[12px] leading-snug text-slate-500">{text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Spacer for bottom wave */}
          <div className="h-6" />
        </div>

        {/* Bottom Layered Blue Wave */}
        <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-10 h-[108px] w-full">
          <svg
            viewBox="0 0 800 120"
            preserveAspectRatio="none"
            className="h-full w-full"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="mkWaveBack" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#72ccf8" stopOpacity="0.82" />
                <stop offset="55%" stopColor="#56bef2" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#3faae8" stopOpacity="0.8" />
              </linearGradient>
              <linearGradient id="mkWaveFront" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#0f83c7" />
                <stop offset="55%" stopColor="#1472be" />
                <stop offset="100%" stopColor="#1860b3" />
              </linearGradient>
            </defs>
            {/* Upper lighter sky wave */}
            <path
              d="M0,44 C190,4 395,70 610,54 C705,46 760,34 800,24 L800,120 L0,120 Z"
              fill="url(#mkWaveBack)"
            />
            {/* Lower deep blue wave */}
            <path
              d="M0,64 C210,30 420,88 640,66 C720,58 768,46 800,38 L800,120 L0,120 Z"
              fill="url(#mkWaveFront)"
            />
          </svg>
        </div>

        {/* Bottom-Left Tagline inside Wave */}
        <div className="relative z-20 flex items-center gap-2.5 px-10 xl:px-14 pb-4">
          <School className="h-5 w-5 shrink-0 text-white/90" strokeWidth={1.8} />
          <div>
            <p className="text-[12.5px] font-bold leading-tight text-white">Smarter Education</p>
            <p className="text-[11px] leading-tight text-sky-100/90">for a Brighter Future</p>
          </div>
        </div>
      </section>

      {/* Right Sign-In Card Panel */}
      <section className="flex min-h-screen flex-col items-center justify-center bg-[#f4f7fb] px-5 py-10 sm:px-8 lg:px-12">
        {/* Mobile Brand Header */}
        <div className="mb-6 flex items-center gap-2.5 lg:hidden">
          <BrandMark className="h-10 w-10 shrink-0" />
          <div>
            <h1 className="text-xl font-extrabold leading-none tracking-tight text-[#1552cc]">
              MACHADKAAB
            </h1>
            <p className="mt-1 text-[11px] font-medium text-slate-500">
              Institute Management System
            </p>
          </div>
        </div>

        {/* Elevated White Login Card */}
        <div className="w-full max-w-[430px] animate-pop-in rounded-3xl border border-slate-100 bg-white px-7 py-8 sm:px-10 sm:py-10 shadow-elevated">
          <div className="text-center">
            <h2 className="text-[1.65rem] font-extrabold tracking-tight text-slate-900">
              Welcome Back!
            </h2>
            <p className="mt-1.5 text-[13.5px] text-slate-500">
              Login to your account to continue
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            {/* Email Field */}
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-[13px] font-semibold text-slate-700"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  strokeWidth={1.8}
                />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-[#1552cc] focus:outline-none focus:ring-2 focus:ring-[#1552cc]/15"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-[13px] font-semibold text-slate-700"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  strokeWidth={1.8}
                />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-[#1552cc] focus:outline-none focus:ring-2 focus:ring-[#1552cc]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 transition hover:text-slate-600 focus:outline-none"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.8} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.8} />
                  )}
                </button>
              </div>
            </div>

            {/* Remember Me & Forgot Password */}
            <div className="flex items-center justify-between pt-0.5">
              <label className="inline-flex cursor-pointer select-none items-center gap-2 text-[13px] text-slate-600">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-slate-800 cursor-pointer"
                />
                <span>Remember me</span>
              </label>
              <button
                type="button"
                onClick={handleForgotPassword}
                className="text-[13px] font-semibold text-[#1552cc] transition hover:text-[#0f40a3] hover:underline"
              >
                Forgot Password?
              </button>
            </div>

            {/* Primary Login Button */}
            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-blue-500 to-[#0e42aa] px-4 py-3 text-sm font-semibold text-white shadow-glow transition hover:-translate-y-0.5 hover:from-blue-500 hover:to-[#0b368e] active:bg-[#0b368e] focus:outline-none focus:ring-2 focus:ring-[#1251cc]/40 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" strokeWidth={2} />
              <span>{submitting ? 'Signing in...' : 'Login'}</span>
            </button>
          </form>

          {/* Divider */}
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200/80" />
            <span className="text-xs font-medium text-slate-400">or</span>
            <div className="h-px flex-1 bg-slate-200/80" />
          </div>

          {/* Secondary Quick Role Fill */}
          <button
            type="button"
            onClick={() => quickFill(DEMO_ACCOUNTS[0])}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-[13.5px] font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <Users className="h-4 w-4 text-slate-600" strokeWidth={1.8} />
            <span>Login as Admin</span>
          </button>

          {/* Subtle Demo Account Role Links */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11.5px] text-slate-400">
            <span>Demo roles:</span>
            {DEMO_ACCOUNTS.slice(1).map((acct, idx) => (
              <span key={acct.role} className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => quickFill(acct)}
                  className="font-medium text-slate-500 transition hover:text-[#1251cc] hover:underline"
                >
                  {acct.role}
                </button>
                {idx < DEMO_ACCOUNTS.length - 2 && <span className="text-slate-300">·</span>}
              </span>
            ))}
          </div>

          {/* Footer Copyright */}
          <p className="mt-7 text-center text-[11.5px] leading-relaxed text-slate-400">
            © {new Date().getFullYear()} MachadKaab Institute Management System. All rights
            reserved.
          </p>
        </div>
      </section>
    </div>
  );
}
