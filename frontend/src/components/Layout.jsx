import { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  ClipboardCheck,
  TrendingUp,
  TrendingDown,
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
  ChevronRight,
  User,
  Building2,
  UserCog,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { hasFinanceAccess } from '../utils/access';

const FINANCE_NAV = [
  { to: '/finance/receipts', matchPrefix: '/finance', label: 'Fee & Finance', icon: CreditCard },
  { to: '/expenses', matchPrefix: '/expenses', label: 'Expenses', icon: TrendingDown },
];

const NAV_BY_ROLE = {
  super_admin: [
    { to: '/institutes', label: 'Institutes', icon: Building2 },
    { to: '/profile', label: 'My Profile', icon: UserCircle },
  ],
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
    { to: '/users', label: 'Users & Roles', icon: UserCog },
    { to: '/settings', label: 'Settings', icon: Settings },
  ],
  teacher: [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/teacher/exams', label: 'Exams', icon: ClipboardCheck },
    { to: '/teacher/results', label: 'Results', icon: FileText },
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

function getPageTitle(pathname, flatNav) {
  if (pathname.startsWith('/finance')) return 'Fee & Finance';
  if (pathname.startsWith('/expenses')) return 'Expenses & Reports';
  if (pathname.startsWith('/report-card')) return 'Report Card';
  if (pathname.startsWith('/certificate')) return 'Certificate';
  const match = flatNav.find((item) => item.to === pathname || (item.matchPrefix && pathname.startsWith(item.matchPrefix)));
  return match?.label || 'Dashboard';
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
    if (['accountant', 'super_admin'].includes(user?.role)) return undefined;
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
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) setProfileMenuOpen(false);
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
    ? flatNav.filter((item) => item.label.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    : flatNav;
  const currentPageTitle = getPageTitle(pathname, flatNav);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (filteredNav.length > 0) {
      navigate(filteredNav[0].to);
      setSearchQuery('');
      setSearchOpen(false);
    }
  };

  const isOwner = user?.role === 'super_admin';
  const brand = user?.institute?.name || 'MachadKaab';

  const roleLabel =
    isOwner
      ? 'Super Admin'
      : user?.role === 'admin'
      ? 'Institute Admin'
      : user?.role === 'teacher'
      ? 'Teacher'
      : user?.role === 'accountant'
      ? 'Accountant'
      : profile?.status === 'graduated'
      ? 'Graduate'
      : 'Student';

  const quickAction =
    isOwner
      ? { label: 'Institutes', to: '/institutes', icon: Building2 }
      : user?.role === 'admin'
      ? { label: 'View Results', to: '/results/view', icon: TrendingUp }
      : user?.role === 'accountant'
      ? { label: 'Record Payment', to: '/finance/receipts', icon: CreditCard }
      : user?.role === 'teacher'
      ? { label: 'Enter Marks', to: '/teacher/results', icon: FileText }
      : { label: 'Report Card', to: '/report-card', icon: FileText };

  const QuickActionIcon = quickAction.icon;

  const firstName = (user?.fullName || 'User').split(' ')[0];
  const userInitial = (user?.fullName || 'U').charAt(0).toUpperCase();

  const renderLink = ({ to, matchPrefix, label, icon: Icon }) => (
    <NavLink
      key={to}
      to={to}
      end={to === '/expenses' && !matchPrefix}
      title={collapsed ? label : undefined}
      onClick={() => setSidebarOpen(false)}
      className={({ isActive }) => {
        const active = matchPrefix ? pathname.startsWith(matchPrefix) : isActive;
        return `group flex items-center justify-between rounded-xl px-3 py-2 text-[13.5px] transition-all duration-150 ${
          collapsed ? 'lg:justify-center lg:px-2.5' : ''
        } ${
          active
            ? 'bg-blue-600 font-semibold text-white shadow-[0_6px_18px_-4px_rgba(37,99,235,0.55)]'
            : 'font-medium text-slate-400 hover:bg-white/[0.06] hover:text-slate-100'
        }`;
      }}
    >
      {({ isActive }) => {
        const active = matchPrefix ? pathname.startsWith(matchPrefix) : isActive;
        return (
          <>
            <span className="flex items-center gap-3 min-w-0">
              <Icon
                className={`h-[18px] w-[18px] shrink-0 transition ${
                  active ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'
                }`}
                strokeWidth={1.85}
              />
              {!collapsed && <span className="truncate">{label}</span>}
            </span>
            {!collapsed && to === '/announcements' && unreadCount > 0 && (
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-bold leading-none ${
                  active ? 'bg-white/20 text-white' : 'bg-blue-600/20 text-blue-300'
                }`}
              >
                {unreadCount}
              </span>
            )}
          </>
        );
      }}
    </NavLink>
  );

  return (
    <div className="min-h-screen flex bg-[#f6f8fc]">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[2px] lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Obsidian Dark Slate Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-[#0b1120] text-slate-200 border-r border-slate-800/80 transition-all duration-200 lg:sticky lg:top-0 lg:bottom-auto lg:h-screen lg:shrink-0 lg:translate-x-0 no-print ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'lg:w-[76px]' : 'w-[252px]'}`}
      >
        {/* Brand Header */}
        <div
          className={`flex items-center justify-between border-b border-slate-800/70 px-4 py-4 ${
            collapsed ? 'lg:justify-center lg:px-2' : ''
          }`}
        >
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="flex min-w-0 items-center gap-3 text-left focus:outline-none group"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-glow transition group-hover:bg-blue-500">
              {user?.institute?.logo ? (
                <img src={user.institute.logo} alt="" className="h-full w-full rounded-xl bg-white object-contain" />
              ) : (
                <GraduationCap className="h-5 w-5" strokeWidth={2.2} />
              )}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <h1 className="line-clamp-2 text-[13px] font-extrabold uppercase tracking-tight text-white leading-tight">
                  {brand}
                </h1>
                <p className="truncate text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 leading-tight mt-0.5">
                  Institute System
                </p>
              </div>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
          {navItems.map((item) => {
            if (!item.children) return renderLink(item);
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
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-[13.5px] font-medium transition hover:bg-white/[0.06] hover:text-slate-100 ${
                    active ? 'text-white' : 'text-slate-400'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <GroupIcon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.85} />
                    {item.label}
                  </span>
                  <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
                </button>
                {open && (
                  <div className="ml-4 mt-1 space-y-1 border-l border-slate-800 pl-2.5">
                    {item.children.map(renderLink)}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom Status & Sign Out */}
        <div className="border-t border-slate-800/80 p-3 space-y-2">
          {!collapsed && (
            <div className="flex items-center justify-between rounded-xl bg-slate-900/80 px-3 py-2 ring-1 ring-slate-800/80">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                <span className="truncate text-xs font-semibold text-slate-200">{firstName}</span>
              </div>
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-emerald-400">
                ONLINE
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? 'Sign Out' : undefined}
            className={`flex w-full items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900/50 px-3 py-2 text-[13px] font-semibold text-slate-300 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300 ${
              collapsed ? 'lg:justify-center lg:px-2.5' : 'justify-center'
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.9} />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Crisp White Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:px-7 no-print">
          {/* Left: Sidebar Toggle + Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 1024) setSidebarOpen(true);
                else setCollapsed((prev) => !prev);
              }}
              className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              aria-label="Toggle sidebar"
            >
              <Menu className="h-5 w-5" strokeWidth={1.9} />
            </button>

            <div className="hidden md:flex items-center gap-2 text-sm min-w-0">
              <span className="truncate font-medium text-slate-400">{brand}</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300" />
              <span className="truncate font-bold text-slate-900">{currentPageTitle}</span>
            </div>
          </div>

          {/* Center: Quick Navigation Search */}
          <div ref={searchRef} className="relative hidden sm:block flex-1 max-w-sm">
            <form onSubmit={handleSearchSubmit}>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                strokeWidth={1.9}
              />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Raadi bogga ama qaybta..."
                className="w-full rounded-xl border border-slate-200/90 bg-slate-50/80 py-2 pl-10 pr-12 text-[13px] text-slate-700 placeholder:text-slate-400 transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10"
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-400">
                ⌘K
              </span>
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
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[13px] text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
                    >
                      <Icon className="h-4 w-4 text-slate-400" />
                      <span className="font-semibold">{label}</span>
                    </button>
                  ))
                ) : (
                  <p className="px-3.5 py-2 text-xs text-slate-400">No matching modules</p>
                )}
              </div>
            )}
          </div>

          {/* Right: Notifications, Calendar, Quick Pill, Profile */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {!isOwner && user?.role !== 'accountant' && (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/announcements')}
                  className="relative rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-blue-600"
                  title="Announcements & Notifications"
                >
                  <Bell className="h-[19px] w-[19px]" strokeWidth={1.85} />
                  {unreadCount > 0 && (
                    <span className="absolute right-0.5 top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-blue-600 px-1 text-[9.5px] font-bold text-white ring-2 ring-white">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => navigate(user?.role === 'student' ? '/my-attendance' : '/attendance')}
                  className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-blue-600"
                  title="Attendance Calendar"
                >
                  <Calendar className="h-[19px] w-[19px]" strokeWidth={1.85} />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => navigate(quickAction.to)}
              className="hidden lg:inline-flex items-center gap-1.5 rounded-xl border border-blue-200/80 bg-blue-50 px-3.5 py-1.5 text-[12.5px] font-bold text-blue-700 transition hover:bg-blue-100"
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
                className="flex items-center gap-2.5 rounded-xl px-2 py-1 text-left transition hover:bg-slate-100/80"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-xs font-extrabold text-white shadow-sm">
                  {userInitial}
                </div>
                <div className="hidden md:block">
                  <p className="max-w-[140px] truncate text-[13px] font-bold leading-tight text-slate-900">
                    {user?.fullName}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium leading-tight text-slate-500">{roleLabel}</p>
                </div>
                <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 md:block" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-56 overflow-hidden rounded-2xl border border-slate-200/90 bg-white py-1.5 shadow-elevated">
                  <div className="border-b border-slate-100 px-4 py-2.5">
                    <p className="truncate text-xs font-bold text-slate-900">{user?.fullName}</p>
                    <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate('/profile');
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-[13px] font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <User className="h-4 w-4 text-slate-400" />
                    My Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      handleLogout();
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-[13px] font-semibold text-rose-600 transition hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Page Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-5">
          <div className="page-enter mx-auto max-w-[1400px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
