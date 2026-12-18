import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  User,
  Users,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  BookOpen,
  Award,
  CalendarCheck,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import booksPhoto from '../assets/login-books.jpg';

const DEMO_ADMIN = { email: 'admin@machadkaab.edu', password: 'Password123!' };

const FEATURES = [
  { icon: BookOpen, title: 'Quality Education', text: 'For a stronger foundation' },
  { icon: Award, title: 'Qualified Teachers', text: 'Experienced & caring staff' },
  { icon: CalendarCheck, title: 'Easy Tracking', text: 'Attendance, exams & fees online' },
];

function BrandMark({ className }) {
  return <GraduationCap className={`${className} text-sky-600`} strokeWidth={1.8} />;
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

  const fillAdmin = () => {
    setEmail(DEMO_ADMIN.email);
    setPassword(DEMO_ADMIN.password);
    toast.success('Admin credentials filled. Click Login', { id: 'demo-fill', duration: 2400 });
  };

  return (
    <div className="grid min-h-screen w-full grid-cols-1 bg-[#f4f7fd] lg:grid-cols-2">
      {/* Left education panel */}
      <section className="relative hidden flex-col overflow-hidden bg-[#eef5ff] px-8 pb-24 pt-6 lg:flex xl:px-12">
        <img
          src={booksPhoto}
          alt="Stack of books"
          className="absolute bottom-12 right-0 h-[58%] w-[66%] object-cover object-center [mask-composite:intersect] [mask-image:linear-gradient(to_right,transparent_8%,black_55%),linear-gradient(to_bottom,transparent,black_25%)]"
        />

        <div className="relative z-10 flex items-center gap-4">
          <BrandMark className="h-9 w-9" />
          <div>
            <h1 className="text-2xl font-extrabold leading-none tracking-tight text-blue-600">MACHADKAAB</h1>
            <p className="mt-1 text-xs text-slate-500">Seeking Knowledge, Building Tomorrow</p>
          </div>
        </div>

        <div className="relative z-10 my-auto pt-6">
          <h2 className="text-3xl font-extrabold leading-[1.15] tracking-tight text-slate-900 xl:text-4xl">
            Your Education
            <br />
            Our Priority
          </h2>
          <p className="mt-3 max-w-[19rem] text-sm leading-relaxed text-slate-600 2xl:max-w-sm xl:text-base">
            We provide quality learning with care, discipline and dedicated teachers.
          </p>

          <ul className="mt-5 space-y-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-center gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-blue-200 bg-blue-100/70 text-blue-600">
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-800">{title}</p>
                  <p className="text-xs text-slate-500">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Wave footer */}
        <div className="absolute inset-x-0 bottom-0 z-10">
          <svg aria-hidden="true" viewBox="0 0 1000 60" preserveAspectRatio="none" className="block h-10 w-full">
            <path d="M0 22 C200 -8 420 12 620 24 S880 24 1000 6 V60 H0 Z" fill="#7dd3fc" opacity="0.75" />
            <path d="M0 45 C180 18 420 34 640 46 S880 50 1000 34 V60 H0 Z" fill="#0284c7" />
          </svg>
          <div className="flex items-center gap-3 bg-[#0284c7] px-8 pb-3 pt-0 text-white xl:px-12">
            <BookOpen className="h-5 w-5" />
            <p className="text-xs leading-tight">
              <span className="block font-bold">Better Education</span>
              <span className="italic text-sky-100">for a Brighter Future</span>
            </p>
          </div>
        </div>
      </section>

      {/* Right sign-in panel */}
      <section className="flex min-h-screen flex-col items-center justify-center px-4 py-6 sm:px-8">
        <div className="mb-4 flex items-center gap-3 lg:hidden">
          <BrandMark className="h-8 w-8" />
          <h1 className="text-xl font-extrabold tracking-tight text-blue-600">MACHADKAAB</h1>
        </div>

        <div className="w-full max-w-[400px] animate-pop-in rounded-3xl bg-white p-6 shadow-soft sm:p-8">
          <div className="text-center">
            <h2 className="text-2xl font-extrabold tracking-tight text-blue-950">Welcome Back!</h2>
            <p className="mt-1 text-sm text-slate-500">Login to your account to continue</p>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-slate-800">
                Email
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="input-field py-2.5 pl-10 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-slate-800">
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
                  className="input-field px-10 py-2.5 text-sm"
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

            <div className="flex items-center justify-between">
              <label className="inline-flex cursor-pointer select-none items-center gap-2 text-sm text-slate-600">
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
                className="text-sm font-semibold text-blue-700 hover:underline"
              >
                Forgot Password?
              </button>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5 text-sm">
              <LogIn className="h-4 w-4" />
              <span>{submitting ? 'Signing in...' : 'Login'}</span>
            </button>
          </form>

          <div className="my-4 flex items-center gap-4 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-100" />
            or
            <span className="h-px flex-1 bg-slate-100" />
          </div>

          <button type="button" onClick={fillAdmin} className="btn-secondary w-full py-2.5 text-sm text-blue-900">
            <Users className="h-4 w-4" />
            Login as Admin
          </button>

          <p className="mt-5 text-center text-xs text-slate-500">
            © {new Date().getFullYear()} MachadKaab Institute Management System. All rights reserved.
          </p>
        </div>
      </section>
    </div>
  );
}
