import React from 'react';
import {
  BarChart3,
  Building2,
  ClipboardCheck,
  FileWarning,
  LayoutDashboard,
  LogOut,
  Megaphone,
  PackagePlus,
  Plus,
  Send,
  ShieldCheck,
  Sprout,
  Store,
  TrendingUp,
  UserCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getTranslations, LANGUAGE_OPTIONS } from '../lib/i18n';
import { ActiveSection, Language } from '../types/kisan';
import { ThemeToggle } from './ThemeToggle';

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const {
    role,
    profile,
    buyerProfile,
    adminProfile,
    accountMode,
    language,
    setLanguage,
    activeSection,
    setActiveSection,
    signOutAll,
    toast,
  } = useApp();
  const t = getTranslations(language);

  const navItems: {
    id: ActiveSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] =
    role === 'buyer'
      ? [
          { id: 'buyer-dashboard', label: t.nav.buyerDashboard, icon: LayoutDashboard },
          { id: 'buyer-listings', label: t.nav.buyerListings, icon: PackagePlus },
          { id: 'buyer-inquiries', label: t.nav.buyerInquiries, icon: Send },
          { id: 'mandi', label: t.nav.mandi, icon: TrendingUp },
          { id: 'buyer-profile', label: t.nav.buyerProfile, icon: Building2 },
        ]
      : role === 'admin'
        ? [
            { id: 'admin-dashboard', label: t.nav.adminDashboard, icon: ShieldCheck },
            { id: 'admin-assessments', label: t.nav.adminAssessments, icon: ClipboardCheck },
            { id: 'admin-advisories', label: t.nav.adminAdvisories, icon: Megaphone },
            { id: 'admin-stats', label: t.nav.adminStats, icon: BarChart3 },
          ]
        : [
            { id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
            { id: 'assessment', label: t.nav.assessment, icon: FileWarning },
            { id: 'mandi', label: t.nav.mandi, icon: TrendingUp },
            { id: 'marketplace', label: t.nav.marketplace, icon: Store },
            { id: 'profile', label: t.nav.profile, icon: UserCircle },
          ];

  const activeNav = navItems.find((item) => item.id === activeSection) ?? navItems[0];

  const identityTitle =
    role === 'buyer'
      ? buyerProfile?.businessName
      : role === 'admin'
        ? adminProfile?.fullName
        : profile?.fullName;

  const identitySub =
    role === 'buyer' && buyerProfile
      ? `${buyerProfile.location}, ${buyerProfile.state}`
      : role === 'admin' && adminProfile
        ? adminProfile.departmentLabel
        : profile
          ? `${profile.district}, ${profile.state}`
          : '';

  const accountSubtitle =
    role === 'buyer'
      ? t.roles.buyer
      : role === 'admin'
        ? t.roles.admin
        : accountMode === 'firebase'
          ? 'Cloud Sync · Firestore'
          : accountMode === 'server'
            ? t.profile.accountModeServer
            : 'Demo Mode · Browser';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="px-5 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <span className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Sprout className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <span className="block font-bold text-lg tracking-tight text-slate-900 dark:text-white whitespace-nowrap truncate">
              {t.brand}
            </span>
            <span className="block text-[11px] font-medium text-emerald-400 truncate">
              {role ? t.roles[role] : t.roles.farmer}
            </span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1.5" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 ring-1 ring-emerald-100 dark:ring-emerald-900'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Account Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          {identityTitle && (
            <div className="px-2">
              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{identityTitle}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{identitySub}</p>
              <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1 truncate">{accountSubtitle}</p>
            </div>
          )}

          <button
            type="button"
            onClick={signOutAll}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.actions.signOut}</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-20 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="lg:hidden w-7 h-7 rounded-md bg-emerald-700 text-white flex items-center justify-center shrink-0">
              <Sprout className="w-4 h-4" />
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline whitespace-nowrap shrink-0">
              {t.brand} /
            </span>
            <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              {activeNav.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle labelBreakpoint="md" />

            {/* Mobile compact language selector */}
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
              aria-label="Language toggle"
              className="sm:hidden px-2 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.shortLabel}
                </option>
              ))}
            </select>

            {/* Desktop 4-language segmented switcher */}
            <div
              className="hidden sm:inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg"
              role="group"
              aria-label="Language toggle"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    language === opt.code
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>

            {role === 'farmer' && activeSection !== 'assessment' && (
              <button
                type="button"
                onClick={() => setActiveSection('assessment')}
                className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.actions.newAssessment}</span>
              </button>
            )}

            {role === 'buyer' && activeSection !== 'buyer-listings' && (
              <button
                type="button"
                onClick={() => setActiveSection('buyer-listings')}
                className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.nav.buyerListings}</span>
              </button>
            )}

            <button
              type="button"
              onClick={signOutAll}
              className="lg:hidden p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
              aria-label={t.actions.signOut}
              title={t.actions.signOut}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Main Viewport Content */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Compact Mobile Bottom Navigation Bar */}
      <nav
        className={`lg:hidden fixed bottom-0 inset-x-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 h-16 px-1 grid items-center z-30 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] ${
          navItems.length === 4 ? 'grid-cols-4' : 'grid-cols-5'
        }`}
        aria-label="Mobile navigation"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-md transition-colors cursor-pointer ${
                active ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-medium truncate max-w-full px-0.5">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Non-intrusive Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-16 lg:bottom-6 right-4 sm:right-6 z-40 px-4 py-3 rounded-lg text-xs sm:text-sm font-medium shadow-md border ${
            toast.tone === 'error'
              ? 'bg-red-900 text-white border-red-700'
              : toast.tone === 'info'
                ? 'bg-slate-900 text-white border-slate-700'
                : 'bg-emerald-800 text-white border-emerald-700'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
