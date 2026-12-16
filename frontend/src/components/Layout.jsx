import { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  ClipboardCheck,
  TrendingUp,
  CalendarCheck,
  CreditCard,
  Bell,
  Settings,
  FileText,
  LogOut,
  Menu,
  X,
  UserCircle,
  Award,
  Search,
  Calendar,
  ChevronDown,
  User,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { hasFinanceAccess } from '../utils/access';

const FINANCE_NAV = [
  {
    label: 'Fee & Finance',
    icon: CreditCard,
    children: [
      { to: '/finance/receipts', label: 'Receipts', icon: FileText },
      { to: '/finance/settings', label: 'Settings', icon: Settings },
    ],
  },
  {
    label: 'Expenses',
    icon: Wallet,
    children: [
      { to: '/expenses', label: 'Expenses', icon: Wallet },
      { to: '/expenses/payroll', label: 'Payroll', icon: Users },
      { to: '/expenses/reports', label: 'Reports', icon: TrendingUp },
    ],
  },
];

const NAV_BY_ROLE = {
  admin: [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/students', label: 'Students', icon: GraduationCap },
    { to: '/teachers', label: 'Teachers', icon: Users },
    { to: '/academics', label: 'Mustawas & Subjects', icon: BookOpen },
    { to: '/exams', label: 'Exams', icon: ClipboardCheck },
    {
      label: 'Results',
      icon: FileText,
      children: [
        { to: '/results/first', label: 'Monthly 1 + Midterm', icon: FileText },
        { to: '/results/second', label: 'Monthly 2 + Final', icon: FileText },
        { to: '/results/view', label: 'View Results', icon: TrendingUp },
      ],
    },
    { to: '/certificates', label: 'Graduates & Certs', icon: Award },
    { to: '/attendance', label: 'Attendance', icon: CalendarCheck },
    { to: '/announcements', label: 'Announcements', icon: Bell },
    { to: '/settings', label: 'Rules & Users', icon: Settings },
  ],
  teacher: [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/my-classes', label: 'Mustawas & Students', icon: GraduationCap },
    { to: '/exams', label: 'Exams', icon: ClipboardCheck },
    {
      label: 'Results',
      icon: FileText,
      children: [
        { to: '/results/first', label: 'Monthly 1 + Midterm', icon: FileText },
        { to: '/results/second', label: 'Monthly 2 + Final', icon: FileText },
      ],
    },
    { to: '/attendance', label: 'Attendance', icon: CalendarCheck },
    { to: '/announcements', label: 'Announcements', icon: Bell },
    { to: '/profile', label: 'My Profile', icon: UserCircle },
  ],
  accountant: [{ to: '/profile', label: 'My Profile', icon: UserCircle }],
  student: [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/my-results', label: 'My Results', icon: ClipboardCheck },
    { to: '/report-card', label: 'Report Card', icon: FileText },
    { to: '/my-attendance', label: 'My Attendance', icon: CalendarCheck },
    { to: '/my-payments', label: 'Fee & Payments', icon: CreditCard },
    { to: '/announcements', label: 'Announcements', icon: Bell },
    { to: '/profile', label: 'Profile & History', icon: UserCircle },
  ],
};

function SidebarBrandIcon() {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-7 w-7"
      aria-hidden="true"
    >
      <path
        d="M20 8L6 14.8L20 21.6L34 14.8L20 8Z"
        fill="#eff6ff"
        stroke="#0f46bf"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M12 18.2V26.2C12 28.8 15.6 31 20 31C24.4 31 28 28.8 28 26.2V18.2"
        stroke="#0284c7"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 16.5V24"
        stroke="#0f46bf"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="32" cy="25.8" r="1.7" fill="#0ea5e9" />
    </svg>
  );
}

export default function Layout() {
  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const searchRef = useRef(null);
  const profileMenuRef = useRef(null);

  const { pathname } = useLocation();
  const [openGroups, setOpenGroups] = useState({});
  const roleNav = NAV_BY_ROLE[user?.role] || [];
  // Finance menus sit just before Announcements (or the last item).
  const at = roleNav.findIndex((item) => ['/announcements', '/profile'].includes(item.to));
  const baseNav = hasFinanceAccess(user)
    ? [...roleNav.slice(0, at), ...FINANCE_NAV, ...roleNav.slice(at)]
    : roleNav;
  const navItems =
    user?.role === 'student' && profile?.status === 'graduated'
      ? [
          ...baseNav.slice(0, 3),
          { to: '/certificate', label: 'My Certificate', icon: Award },
          ...baseNav.slice(3),
        ]
      : baseNav;

  useEffect(() => {
    let mounted = true;
    if (user?.role === 'accountant') return undefined;
    api
      .get('/announcements')
      .then(({ data }) => {
        if (mounted) setUnreadCount(data.unreadCount || 0);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [user?.role]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const flatNav = navItems.flatMap((item) => item.children || [item]);
  const filteredNav = searchQuery.trim()
    ? flatNav.filter((item) =>
        item.label.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : flatNav;

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (filteredNav.length > 0) {
      navigate(filteredNav[0].to);
      setSearchQuery('');
      setSearchOpen(false);
    }
  };

  const roleLabel =
    user?.role === 'admin'
      ? 'Admin'
      : user?.role === 'teacher'
      ? 'Teacher'
      : user?.role === 'accountant'
      ? 'Accountant'
      : profile?.status === 'graduated'
      ? 'Graduate'
      : 'Student';

  const quickAction =
    user?.role === 'admin'
      ? { label: 'View Results', to: '/results/view', icon: TrendingUp }
      : user?.role === 'accountant'
      ? { label: 'Record Payment', to: '/finance/receipts', icon: CreditCard }
      : user?.role === 'teacher'
      ? { label: 'Enter Marks', to: '/exams', icon: ClipboardCheck }
      : { label: 'Report Card', to: '/report-card', icon: FileText };

  const QuickActionIcon = quickAction.icon;

  const searchPlaceholder =
    user?.role === 'admin'
      ? 'Search students, exams, payments...'
      : user?.role === 'accountant'
      ? 'Search receipts, expenses, reports...'
      : user?.role === 'teacher'
      ? 'Search Mustawas, exams, attendance...'
      : 'Search results, fees, notices...';

  const renderLink = ({ to, label, icon: Icon }) => (
    <NavLink
      key={to}
      to={to}
      end={to === '/expenses'}
      title={collapsed ? label : undefined}
      onClick={() => setSidebarOpen(false)}
      className={({ isActive }) =>
        `group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[13.5px] transition-all ${
          collapsed ? 'lg:justify-center lg:px-2.5' : ''
        } ${
          isActive
            ? 'bg-white font-semibold text-[#0d44bc] shadow-[0_6px_16px_-4px_rgba(0,0,0,0.3)]'
            : 'font-medium text-blue-100/90 hover:translate-x-0.5 hover:bg-white/10 hover:text-white'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span className="flex items-center gap-3 min-w-0">
            <Icon
              className={`h-[18px] w-[18px] shrink-0 ${
                isActive ? 'text-[#0d44bc]' : 'text-blue-200/90 group-hover:text-white'
              }`}
              strokeWidth={1.9}
            />
            {!collapsed && <span className="truncate">{label}</span>}
          </span>
          {!collapsed && to === '/announcements' && unreadCount > 0 && (
            <span
              className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-bold leading-none ${
                isActive
                  ? 'bg-blue-100 text-[#0d44bc]'
                  : 'bg-white/20 text-white'
              }`}
            >
              {unreadCount}
            </span>
          )}
        </>
      )}
    </NavLink>
  );

  return (
    <div className="min-h-screen flex">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[2px] lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Royal Blue Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-gradient-to-b from-[#0d47c2] via-[#0b42b7] to-[#0939a4] text-white shadow-[8px_0_32px_-8px_rgba(13,71,194,0.45)] transition-all duration-200 lg:static lg:translate-x-0 no-print ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'lg:w-[78px]' : 'w-[244px]'}`}
      >
        {/* Brand Header */}
        <div
          className={`flex items-center justify-between px-4 pt-5 pb-5 ${
            collapsed ? 'lg:justify-center lg:px-2' : ''
          }`}
        >
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-3 text-left focus:outline-none"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-[0_6px_16px_-4px_rgba(0,0,0,0.35)]">
              <SidebarBrandIcon />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <h1 className="truncate text-[15px] font-bold tracking-tight text-white leading-tight">
                  MachadKaab
                </h1>
                <p className="truncate text-[11px] font-normal text-blue-100/80 leading-tight mt-0.5">
                  Institute Management
                </p>
              </div>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-blue-100 hover:bg-white/10 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-1">
          {navItems.map((item) => {
            if (!item.children) return renderLink(item);
            // Collapsed rail has no room for a dropdown: show the pages directly.
            if (collapsed) return item.children.map(renderLink);
            const GroupIcon = item.icon;
            const active = item.children.some((child) => pathname.startsWith(child.to));
            const open = openGroups[item.label] ?? active;
            return (
              <div key={item.label}>
                <button
                  type="button"
                  onClick={() => setOpenGroups((groups) => ({ ...groups, [item.label]: !open }))}
                  aria-expanded={open}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-[13.5px] font-medium transition hover:bg-white/10 hover:text-white ${
                    active ? 'text-white' : 'text-blue-100/90'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <GroupIcon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.9} />
                    {item.label}
                  </span>
                  <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
                </button>
                {open && (
                  <div className="ml-4 mt-1 space-y-1 border-l border-white/20 pl-2">
                    {item.children.map(renderLink)}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom Logout */}
        <div className="border-t border-white/10 px-3 py-3.5">
          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? 'Logout' : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] font-medium text-blue-100/90 transition hover:bg-white/10 hover:text-white ${
              collapsed ? 'lg:justify-center lg:px-2.5' : ''
            }`}
          >
            <LogOut className="h-[18px] w-[18px] shrink-0 text-blue-200/90" strokeWidth={1.9} />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Crisp White Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/70 bg-white/80 px-4 shadow-[0_6px_24px_-12px_rgba(15,23,42,0.18)] backdrop-blur-md sm:px-6 lg:px-7 no-print">
          {/* Left: Sidebar Toggle + Global Quick Search */}
          <div className="flex items-center gap-3 sm:gap-4 flex-1 max-w-lg">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setSidebarOpen(true);
                } else {
                  setCollapsed((prev) => !prev);
                }
              }}
              className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              aria-label="Toggle sidebar"
            >
              <Menu className="h-5 w-5" strokeWidth={1.9} />
            </button>

            <div ref={searchRef} className="relative hidden sm:block flex-1 max-w-[330px]">
              <form onSubmit={handleSearchSubmit}>
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder={searchPlaceholder}
                  className="w-full rounded-xl border border-slate-200/80 bg-[#f8fafc] py-2 pl-4 pr-10 text-[13px] text-slate-700 placeholder:text-slate-400 transition focus:border-blue-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                />
                <Search
                  className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  strokeWidth={1.9}
                />
              </form>

              {searchOpen && searchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 overflow-hidden rounded-xl border border-slate-200/90 bg-white py-1.5 shadow-elevated">
                  {filteredNav.length > 0 ? (
                    filteredNav.map(({ to, label, icon: Icon }) => (
                      <button
                        key={to}
                        type="button"
                        onClick={() => {
                          navigate(to);
                          setSearchQuery('');
                          setSearchOpen(false);
                        }}
                        className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[13px] text-slate-700 transition hover:bg-blue-50 hover:text-[#0d44bc]"
                      >
                        <Icon className="h-4 w-4 text-slate-400" />
                        <span className="font-medium">{label}</span>
                      </button>
                    ))
                  ) : (
                    <p className="px-3.5 py-2 text-xs text-slate-400">No matching modules</p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Notifications, Calendar, Quick Pill, Profile */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {user?.role !== 'accountant' && (
              <>
            <button
              type="button"
              onClick={() => navigate('/announcements')}
              className="relative rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-[#0d44bc]"
              title="Announcements & Notifications"
            >
              <Bell className="h-[19px] w-[19px]" strokeWidth={1.85} />
              {unreadCount > 0 && (
                <span className="absolute right-0.5 top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#0d44bc] px-1 text-[9.5px] font-bold text-white ring-2 ring-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                navigate(user?.role === 'student' ? '/my-attendance' : '/attendance')
              }
              className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-[#0d44bc]"
              title="Attendance Calendar"
            >
              <Calendar className="h-[19px] w-[19px]" strokeWidth={1.85} />
            </button>
              </>
            )}

            <button
              type="button"
              onClick={() => navigate(quickAction.to)}
              className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-blue-200/80 bg-[#eff6ff] px-3.5 py-1.5 text-[12.5px] font-semibold text-[#0d44bc] transition hover:bg-blue-100/80"
            >
              <QuickActionIcon className="h-3.5 w-3.5" strokeWidth={2.1} />
              <span>{quickAction.label}</span>
            </button>

            <div className="mx-1 hidden h-6 w-px bg-slate-200/80 sm:block" />

            {/* User Profile Dropdown */}
            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                className="flex items-center gap-2.5 rounded-xl px-2 py-1 text-left transition hover:bg-slate-50"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e8f0fe] text-[#0d44bc] ring-1 ring-blue-100">
                  <User className="h-4 w-4" strokeWidth={2} />
                </div>
                <div className="hidden md:block">
                  <p className="max-w-[140px] truncate text-[13px] font-semibold leading-tight text-slate-800">
                    {user?.fullName}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-tight text-slate-400">
                    {roleLabel}
                  </p>
                </div>
                <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 md:block" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-52 overflow-hidden rounded-xl border border-slate-200/90 bg-white py-1.5 shadow-elevated">
                  <div className="border-b border-slate-100 px-3.5 py-2">
                    <p className="truncate text-xs font-semibold text-slate-800">
                      {user?.fullName}
                    </p>
                    <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate('/profile');
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[13px] font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    <UserCircle className="h-4 w-4 text-slate-400" />
                    My Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      handleLogout();
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[13px] font-medium text-rose-600 transition hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Page Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="page-enter mx-auto max-w-[1400px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
