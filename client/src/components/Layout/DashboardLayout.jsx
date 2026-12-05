import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  MapPin,
  Timer,
  History,
  Bell,
  UserCircle,
  ShieldAlert,
  ShieldCheck,
  Settings,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Globe,
  PhoneCall,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { Shield3D } from '../Icon3D';

export default function DashboardLayout() {
  const { user, settings, unreadNotifications, logout, updateSettings, language, t } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const currentTheme = settings?.appearanceSettings?.theme || 'light';

  const navItems = [
    { to: '/dashboard', label: t.nav.overview, icon: LayoutDashboard, end: true },
    { to: '/dashboard/contacts', label: t.nav.contacts, icon: Users },
    { to: '/dashboard/location', label: t.nav.location, icon: MapPin },
    { to: '/dashboard/timer', label: t.nav.timer, icon: Timer },
    { to: '/dashboard/history', label: t.nav.history, icon: History },
    { to: '/dashboard/notifications', label: t.nav.notifications, icon: Bell, badge: unreadNotifications },
    { to: '/dashboard/profile', label: t.nav.profile, icon: UserCircle },
  ];

  // Responder portal accessible to responders & users (verified contacts can act as responders!)
  const extraItems = [
    { to: '/responder', label: t.nav.responder, icon: ShieldAlert },
    ...(user?.role === 'admin' ? [{ to: '/admin', label: t.nav.admin, icon: ShieldCheck }] : []),
  ];

  const todayFormatted = new Date().toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const handleToggleTheme = async () => {
    const next = currentTheme === 'dark' ? 'light' : 'dark';
    await updateSettings({ appearanceSettings: { theme: next } });
  };

  const handleToggleLanguage = async () => {
    const next = language === 'en' ? 'hi' : 'en';
    await updateSettings({ appearanceSettings: { language: next } });
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderNavLinks = (onItemClick) => (
    <nav className="flex-1 space-y-1 px-3 py-4">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onItemClick}
            className={({ isActive }) =>
              `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900 dark:text-slate-300 dark:hover:bg-navy-800 dark:hover:text-white'
              }`
            }
          >
            <span className="flex items-center gap-3">
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </span>
            {item.badge > 0 && (
              <span className="rounded-full bg-emergency-600 px-2 py-0.5 text-[11px] font-bold text-white">
                {item.badge}
              </span>
            )}
          </NavLink>
        );
      })}

      <div className="my-3 border-t border-slate-200 pt-3 dark:border-slate-800">
        <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Response & Governance
        </p>
        {extraItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onItemClick}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-navy-900 text-white dark:bg-teal-600'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900 dark:text-slate-300 dark:hover:bg-navy-800 dark:hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-navy-900 dark:bg-navy-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-68 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-navy-900 lg:flex lg:w-72">
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <Link to="/" className="flex items-center gap-3">
            <Shield3D size="sm" />
            <div>
              <span className="block font-display text-lg font-extrabold tracking-tight text-navy-900 dark:text-white">
                GUARDIAN
              </span>
              <span className="block text-[10px] font-semibold tracking-widest text-emerald-600 dark:text-emerald-400">
                THE THREAT WITHIN
              </span>
            </div>
          </Link>
        </div>

        {renderNavLinks()}

        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <a
            href="tel:112"
            className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emergency-50 px-3 py-2.5 text-xs font-bold text-emergency-700 ring-1 ring-emergency-200 transition hover:bg-emergency-100 dark:bg-emergency-950/40 dark:text-emergency-300 dark:ring-emergency-900"
          >
            <PhoneCall className="h-4 w-4" />
            <span>{t.sos.call112}</span>
          </a>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-rose-50 hover:text-emergency-600 dark:text-slate-300 dark:hover:bg-rose-950/30 dark:hover:text-rose-400"
          >
            <LogOut className="h-4 w-4" />
            <span>{t.nav.logout}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex flex-1 flex-col pb-20 lg:pb-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur-md dark:border-slate-800 dark:bg-navy-900/90 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="font-display text-base font-bold text-navy-900 dark:text-white sm:text-lg">
                  Welcome, {user?.fullName?.split(' ')[0] || 'Member'}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">{todayFormatted}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <button
                onClick={handleToggleLanguage}
                title="Switch Language (English / Hindi)"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-navy-800"
              >
                <Globe className="h-3.5 w-3.5 text-teal-600" />
                <span>{language.toUpperCase()}</span>
              </button>

              <button
                onClick={handleToggleTheme}
                title="Toggle Light/Dark Mode"
                className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-navy-800"
              >
                {currentTheme === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              <Link
                to="/dashboard/notifications"
                className="relative rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-navy-800"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadNotifications > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emergency-600 px-1 text-[10px] font-bold text-white">
                    {unreadNotifications}
                  </span>
                )}
              </Link>

              <Link
                to="/dashboard/profile"
                className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-navy-800"
                title="Settings & Profile"
              >
                <Settings className="h-4 w-4" />
              </Link>

              <Link
                to="/dashboard/profile"
                className="flex items-center gap-2 rounded-full border border-slate-200 p-0.5 pr-2.5 transition hover:border-emerald-500 dark:border-slate-700"
              >
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.fullName}
                    className="h-8 w-8 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-700 text-xs font-bold text-white">
                    {user?.fullName?.charAt(0)?.toUpperCase() || 'G'}
                  </div>
                )}
                <span className="hidden text-xs font-semibold sm:inline">{user?.role}</span>
              </Link>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>

      {/* Mobile Slide-out Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex bg-navy-950/60 backdrop-blur-sm lg:hidden"
          >
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 26, stiffness: 280 }}
              className="flex h-full w-72 flex-col bg-white shadow-2xl dark:bg-navy-900"
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <Shield3D size="sm" />
                  <span className="font-display text-lg font-extrabold">GUARDIAN</span>
                </div>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {renderNavLinks(() => setMobileMenuOpen(false))}

              <div className="border-t border-slate-200 p-4 dark:border-slate-800">
                <button
                  onClick={handleLogout}
                  className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-emergency-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{t.nav.logout}</span>
                </button>
              </div>
            </motion.div>
            <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Compact Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 py-2 backdrop-blur dark:border-slate-800 dark:bg-navy-900/95 lg:hidden">
        {[
          { to: '/dashboard', label: 'Home', icon: LayoutDashboard, end: true },
          { to: '/dashboard/location', label: 'GPS', icon: MapPin },
          { to: '/dashboard/timer', label: 'Timer', icon: Timer },
          { to: '/dashboard/contacts', label: 'Contacts', icon: Users },
          { to: '/dashboard/profile', label: 'Profile', icon: UserCircle },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-medium ${
                  isActive
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
