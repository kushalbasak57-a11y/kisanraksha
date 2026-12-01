import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  FileText,
  Languages,
  ShieldCheck,
  Sprout,
  Store,
  TrendingUp,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ThemeToggle } from './ThemeToggle';
import {
  BUYER_BUSINESS_TYPES,
  DEMO_FARMER_ACCOUNTS,
  getCropDisplayName,
  HERO_FARMLAND_IMAGE,
  INDIAN_STATES,
  MAJOR_CROPS,
} from '../data/demoData';
import { getTranslations, LANGUAGE_OPTIONS } from '../lib/i18n';
import { BLUEPRINT_LIMITS, Language, UserRole } from '../types/kisan';

type FarmerAuthTab = 'login' | 'register' | 'demo';
type BuyerAuthTab = 'login' | 'register';

export function AuthScreen() {
  const {
    language,
    setLanguage,
    adminAuthStatus,
    signInWithGoogle,
    openDemoPreset,
    loginFarmerServer,
    registerFarmerServer,
    loginBuyer,
    registerBuyer,
    bootstrapAdmin,
    loginAdmin,
  } = useApp();
  const t = getTranslations(language);

  const [selectedRole, setSelectedRole] = useState<UserRole>('farmer');
  const [farmerTab, setFarmerTab] = useState<FarmerAuthTab>('login');
  const [buyerTab, setBuyerTab] = useState<BuyerAuthTab>('login');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Farmer Login state
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Farmer Registration state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState<string>('Madhya Pradesh');
  const [farmAreaAcres, setFarmAreaAcres] = useState('4');
  const [selectedCrops, setSelectedCrops] = useState<string[]>(['Wheat', 'Soybean']);
  const [kisanCardId, setKisanCardId] = useState('');
  const [seedSamples, setSeedSamples] = useState(false);
  const [regError, setRegError] = useState('');
  const [registeringFarmer, setRegisteringFarmer] = useState(false);

  // Buyer Login / Registration state
  const [buyerLoginPhone, setBuyerLoginPhone] = useState('');
  const [buyerLoginPassword, setBuyerLoginPassword] = useState('');
  const [buyerLoginError, setBuyerLoginError] = useState('');
  const [buyerLoggingIn, setBuyerLoggingIn] = useState(false);

  const [buyerBusinessName, setBuyerBusinessName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerPassword, setBuyerPassword] = useState('');
  const [buyerBusinessType, setBuyerBusinessType] = useState<string>(BUYER_BUSINESS_TYPES[0]);
  const [buyerLocation, setBuyerLocation] = useState('');
  const [buyerState, setBuyerState] = useState<string>('Madhya Pradesh');
  const [buyerContactPerson, setBuyerContactPerson] = useState('');
  const [buyerRegError, setBuyerRegError] = useState('');
  const [registeringBuyer, setRegisteringBuyer] = useState(false);

  // Admin Login / First-Run Setup state
  const [adminFullName, setAdminFullName] = useState('District Nodal Officer (Demo)');
  const [adminEmail, setAdminEmail] = useState('admin@kisanraksha.demo');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminError, setAdminError] = useState('');
  const [adminSubmitting, setAdminSubmitting] = useState(false);

  const needsAdminBootstrap =
    adminAuthStatus !== null && !adminAuthStatus.configuredViaEnv && !adminAuthStatus.claimed;

  const toggleCrop = (cropName: string) => {
    setSelectedCrops((prev) => {
      if (prev.includes(cropName)) {
        return prev.length > 1 ? prev.filter((c) => c !== cropName) : prev;
      }
      if (prev.length >= BLUEPRINT_LIMITS.primaryCropsMax) return prev;
      return [...prev, cropName];
    });
  };

  const handleFarmerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await loginFarmerServer(loginPhone, loginPassword);
      if (!res.ok && res.error) {
        setLoginError(res.error);
      }
    } finally {
      setLoggingIn(false);
    }
  };

  const handleFarmerRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');

    if (fullName.trim().length < BLUEPRINT_LIMITS.fullNameMin) {
      setRegError('Full name must be at least 2 characters.');
      return;
    }
    if (!BLUEPRINT_LIMITS.phoneRegex.test(phone.trim())) {
      setRegError('Please enter a valid mobile number (7–20 digits).');
      return;
    }
    if (
      password.trim().length < BLUEPRINT_LIMITS.passwordMin ||
      password.trim().length > BLUEPRINT_LIMITS.passwordMax
    ) {
      setRegError('Password must be between 6 and 72 characters.');
      return;
    }
    if (village.trim().length < 2 || district.trim().length < 2) {
      setRegError('Please enter both Village/Tehsil and District.');
      return;
    }
    const areaNum = Number(farmAreaAcres);
    if (!Number.isFinite(areaNum) || areaNum < 0.1 || areaNum > 10000) {
      setRegError('Please enter a valid farm area between 0.1 and 10,000 acres.');
      return;
    }

    setRegisteringFarmer(true);
    try {
      const res = await registerFarmerServer({
        fullName: fullName.trim(),
        phone: phone.trim(),
        password: password.trim(),
        email: email.trim(),
        village: village.trim(),
        district: district.trim(),
        state: stateName,
        farmAreaAcres: areaNum,
        primaryCrops: selectedCrops,
        preferredLanguage: language,
        kisanCardId: kisanCardId.trim(),
        seedSamples,
      });
      if (!res.ok && res.error) {
        setRegError(res.error);
      }
    } finally {
      setRegisteringFarmer(false);
    }
  };

  const handleBuyerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBuyerLoginError('');
    setBuyerLoggingIn(true);
    try {
      const res = await loginBuyer(buyerLoginPhone, buyerLoginPassword);
      if (!res.ok && res.error) {
        setBuyerLoginError(res.error);
      }
    } finally {
      setBuyerLoggingIn(false);
    }
  };

  const handleBuyerRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setBuyerRegError('');
    if (buyerBusinessName.trim().length < 2) {
      setBuyerRegError('Business name must be at least 2 characters.');
      return;
    }
    if (!BLUEPRINT_LIMITS.phoneRegex.test(buyerPhone.trim())) {
      setBuyerRegError('Please enter a valid mobile number (7–20 digits).');
      return;
    }
    if (
      buyerPassword.trim().length < BLUEPRINT_LIMITS.passwordMin ||
      buyerPassword.trim().length > BLUEPRINT_LIMITS.passwordMax
    ) {
      setBuyerRegError('Password must be between 6 and 72 characters.');
      return;
    }
    if (buyerLocation.trim().length < 2) {
      setBuyerRegError('Business location is required.');
      return;
    }

    setRegisteringBuyer(true);
    try {
      const res = await registerBuyer({
        businessName: buyerBusinessName.trim(),
        phone: buyerPhone.trim(),
        password: buyerPassword.trim(),
        businessType: buyerBusinessType,
        location: buyerLocation.trim(),
        state: buyerState,
        contactPerson: buyerContactPerson.trim() || buyerBusinessName.trim(),
        preferredLanguage: language,
      });
      if (!res.ok && res.error) {
        setBuyerRegError(res.error);
      }
    } finally {
      setRegisteringBuyer(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError('');
    if (adminPassword.trim().length < BLUEPRINT_LIMITS.passwordMin) {
      setAdminError('Admin password must be at least 6 characters.');
      return;
    }

    setAdminSubmitting(true);
    try {
      const res = needsAdminBootstrap
        ? await bootstrapAdmin({
            fullName: adminFullName.trim(),
            email: adminEmail.trim(),
            password: adminPassword.trim(),
          })
        : await loginAdmin(adminPassword.trim());
      if (!res.ok && res.error) {
        setAdminError(res.error);
      }
    } finally {
      setAdminSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      {/* Clean 3-zone top bar */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center">
              <Sprout className="w-5 h-5" />
            </span>
            <span className="font-bold text-lg tracking-tight text-slate-900 dark:text-slate-100">
              {t.brand}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle labelBreakpoint="sm" />

            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
              aria-label="Language selection"
              className="sm:hidden px-2 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.shortLabel}
                </option>
              ))}
            </select>

            <div
              className="hidden sm:inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
              role="group"
              aria-label="Language selection"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    language === opt.code
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Main 2-column balanced split */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Editorial Hero & Capabilities Panel */}
        <section className="lg:col-span-6 relative rounded-2xl overflow-hidden bg-slate-900 text-white flex flex-col justify-between min-h-[440px]">
          {!heroImgFailed ? (
            <img
              src={HERO_FARMLAND_IMAGE}
              alt="Irrigated Indian farmland at golden hour"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover opacity-55"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/80 to-slate-900/45" />

          <div className="relative z-10 p-7 sm:p-9 flex flex-col justify-between h-full gap-8">
            <div>
              <p className="text-xs font-medium text-emerald-300 tracking-wide mb-3">
                {t.tagline}
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight text-white max-w-xl">
                {t.auth.heroHeadline}
              </h1>
              <p className="mt-4 text-sm sm:text-base text-slate-200 leading-relaxed max-w-xl">
                {t.auth.heroSub}
              </p>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-white/15 pt-6">
                <div>
                  <div className="flex items-center gap-2 text-emerald-300 mb-1.5">
                    <FileText className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-semibold text-white">{t.auth.heroPoint1Title}</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{t.auth.heroPoint1Desc}</p>
                </div>
                <div>
                  <div className="flex items-center gap-2 text-emerald-300 mb-1.5">
                    <TrendingUp className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-semibold text-white">{t.auth.heroPoint2Title}</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{t.auth.heroPoint2Desc}</p>
                </div>
                <div>
                  <div className="flex items-center gap-2 text-emerald-300 mb-1.5">
                    <Store className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-semibold text-white">{t.auth.heroPoint3Title}</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{t.auth.heroPoint3Desc}</p>
                </div>
              </div>

              <p className="text-xs text-slate-300/90 border-t border-white/10 pt-4 leading-relaxed">
                {t.disclaimers.globalBanner}
              </p>
            </div>
          </div>
        </section>

        {/* Right Interactive Multi-Role Auth Panel */}
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            {/* Role Selector */}
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'farmer', label: t.roles.farmer, icon: User },
                  { id: 'buyer', label: t.roles.buyer, icon: Building2 },
                  { id: 'admin', label: t.roles.admin, icon: ShieldCheck },
                ] as const
              ).map((r) => {
                const Icon = r.icon;
                const active = selectedRole === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedRole(r.id)}
                    className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{r.label}</span>
                  </button>
                );
              })}
            </div>

            {/* FARMER ROLE */}
            {selectedRole === 'farmer' && (
              <div className="space-y-5">
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setFarmerTab('login')}
                    className={`py-2 px-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                      farmerTab === 'login'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {t.auth.tabLogin}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFarmerTab('register')}
                    className={`py-2 px-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                      farmerTab === 'register'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {t.auth.tabRegister}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFarmerTab('demo')}
                    className={`py-2 px-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                      farmerTab === 'demo'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {t.auth.tabDemoAccounts}
                  </button>
                </div>

                {farmerTab === 'login' && (
                  <div className="space-y-5">
                    {/* Firebase Cloud Login */}
                    <div className="p-5 bg-slate-900 dark:bg-slate-800 text-white rounded-xl">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <h2 className="text-base font-bold text-white">{t.auth.googleHeading}</h2>
                        <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed mb-4">
                        {t.auth.googleSub}
                      </p>
                      <button
                        type="button"
                        onClick={signInWithGoogle}
                        className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span>{t.actions.continueGoogle}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Farmer Mobile + Password Sign In */}
                    <div className="border-t border-slate-200 dark:border-slate-800 pt-5">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
                        {t.auth.localHeading}
                      </h3>
                      <form onSubmit={handleFarmerLogin} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                              {t.auth.phoneLabel}
                            </label>
                            <input
                              type="tel"
                              value={loginPhone}
                              onChange={(e) => setLoginPhone(e.target.value)}
                              placeholder="9826012345"
                              required
                              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                              {t.auth.pinLabel}
                            </label>
                            <input
                              type="password"
                              value={loginPassword}
                              onChange={(e) => setLoginPassword(e.target.value)}
                              placeholder="••••••"
                              required
                              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                            />
                          </div>
                        </div>

                        {loginError && (
                          <p className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
                            {loginError}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="submit"
                            disabled={loggingIn}
                            className="px-5 py-2.5 bg-slate-900 dark:bg-emerald-700 hover:bg-slate-800 dark:hover:bg-emerald-600 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                          >
                            {loggingIn ? '...' : t.actions.loginDemo}
                          </button>
                          <button
                            type="button"
                            onClick={() => setFarmerTab('demo')}
                            className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-lg transition-colors cursor-pointer"
                          >
                            {t.auth.tabDemoAccounts}
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}

                {farmerTab === 'register' && (
                  <form onSubmit={handleFarmerRegister} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {t.profile.fullName} *
                        </label>
                        <input
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          maxLength={BLUEPRINT_LIMITS.fullNameMax}
                          required
                          className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {t.profile.phone} *
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          maxLength={BLUEPRINT_LIMITS.phoneMax}
                          placeholder="+91 98260 55443"
                          required
                          className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {t.auth.pinLabel} (6+ chars) *
                        </label>
                        <input
                          type="password"
                          minLength={6}
                          maxLength={BLUEPRINT_LIMITS.passwordMax}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {t.profile.email}
                        </label>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          maxLength={BLUEPRINT_LIMITS.emailMax}
                          placeholder="farmer@example.com"
                          className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {t.profile.village} *
                        </label>
                        <input
                          type="text"
                          value={village}
                          onChange={(e) => setVillage(e.target.value)}
                          maxLength={BLUEPRINT_LIMITS.villageMax}
                          required
                          className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {t.profile.district} *
                        </label>
                        <input
                          type="text"
                          value={district}
                          onChange={(e) => setDistrict(e.target.value)}
                          maxLength={BLUEPRINT_LIMITS.districtMax}
                          required
                          className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {t.profile.state} *
                        </label>
                        <select
                          value={stateName}
                          onChange={(e) => setStateName(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        >
                          {INDIAN_STATES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {t.profile.farmArea} *
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          min="0.1"
                          max="10000"
                          value={farmAreaAcres}
                          onChange={(e) => setFarmAreaAcres(e.target.value)}
                          required
                          className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600 tabular-nums"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        {t.profile.primaryCrops}
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {MAJOR_CROPS.slice(0, 8).map((c) => {
                          const active = selectedCrops.includes(c.name);
                          return (
                            <button
                              key={c.name}
                              type="button"
                              onClick={() => toggleCrop(c.name)}
                              className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-emerald-700 text-white border-emerald-700'
                                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                              }`}
                            >
                              {getCropDisplayName(c.name, language)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-center">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {t.profile.kisanCard}
                        </label>
                        <input
                          type="text"
                          value={kisanCardId}
                          onChange={(e) => setKisanCardId(e.target.value)}
                          maxLength={BLUEPRINT_LIMITS.kisanCardMax}
                          placeholder="KCC-MP-123456"
                          className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono"
                        />
                      </div>
                      <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 pt-4 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={seedSamples}
                          onChange={(e) => setSeedSamples(e.target.checked)}
                          className="rounded border-slate-300 dark:border-slate-600 text-emerald-700 focus:ring-emerald-600"
                        />
                        <span>Pre-load 2 sample demo reports</span>
                      </label>
                    </div>

                    {regError && (
                      <p className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
                        {regError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={registeringFarmer}
                      className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      {registeringFarmer ? '...' : t.actions.registerFarmer}
                    </button>
                  </form>
                )}

                {farmerTab === 'demo' && (
                  <div className="space-y-4">
                    <div>
                      <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        {t.auth.tabDemoAccounts}
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                        {t.auth.demoSectionDesc}
                      </p>
                    </div>

                    <div className="space-y-3">
                      {DEMO_FARMER_ACCOUNTS.map((preset) => (
                        <div
                          key={preset.id}
                          className="p-4 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-emerald-400 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                {preset.profile.fullName}
                              </h3>
                              <span className="text-xs text-slate-400">·</span>
                              <span className="text-xs text-slate-600 dark:text-slate-300">
                                {preset.profile.village}, {preset.profile.district}, {preset.profile.state}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                              {preset.profile.farmAreaAcres} {t.dashboard.acresUnit} ·{' '}
                              {preset.profile.primaryCrops.join(', ')} ·{' '}
                              {preset.assessments.length} {t.dashboard.reportsUnit}
                            </p>
                            <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                              {preset.passwordHint}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openDemoPreset(preset.id)}
                            className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t.auth.useAccount}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* BUYER ROLE */}
            {selectedRole === 'buyer' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setBuyerTab('login')}
                    className={`py-2 px-2 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                      buyerTab === 'login'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {t.auth.tabLogin}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBuyerTab('register')}
                    className={`py-2 px-2 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                      buyerTab === 'register'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {t.auth.tabRegister}
                  </button>
                </div>

                {buyerTab === 'login' ? (
                  <form onSubmit={handleBuyerLogin} className="space-y-4">
                    <div>
                      <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        {t.auth.buyerLoginTitle}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {t.roles.buyerSub}
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        {t.auth.phoneLabel}
                      </label>
                      <input
                        type="tel"
                        required
                        value={buyerLoginPhone}
                        onChange={(e) => setBuyerLoginPhone(e.target.value)}
                        placeholder="+91 98260 00000"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        {t.auth.pinLabel}
                      </label>
                      <input
                        type="password"
                        required
                        value={buyerLoginPassword}
                        onChange={(e) => setBuyerLoginPassword(e.target.value)}
                        placeholder="••••••"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>

                    {buyerLoginError && (
                      <p className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
                        {buyerLoginError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={buyerLoggingIn}
                      className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      {buyerLoggingIn ? '...' : t.actions.loginBuyer}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleBuyerRegister} className="space-y-3.5">
                    <div>
                      <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        {t.auth.buyerRegisterTitle}
                      </h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {t.buyer.businessName} *
                        </label>
                        <input
                          type="text"
                          required
                          value={buyerBusinessName}
                          onChange={(e) => setBuyerBusinessName(e.target.value)}
                          maxLength={BLUEPRINT_LIMITS.buyerNameMax}
                          className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {t.buyer.businessType} *
                        </label>
                        <select
                          value={buyerBusinessType}
                          onChange={(e) => setBuyerBusinessType(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        >
                          {BUYER_BUSINESS_TYPES.map((bt) => (
                            <option key={bt} value={bt}>
                              {bt}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {t.auth.phoneLabel} *
                        </label>
                        <input
                          type="tel"
                          required
                          value={buyerPhone}
                          onChange={(e) => setBuyerPhone(e.target.value)}
                          maxLength={BLUEPRINT_LIMITS.phoneMax}
                          className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {t.auth.pinLabel} (6+ chars) *
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          maxLength={BLUEPRINT_LIMITS.passwordMax}
                          value={buyerPassword}
                          onChange={(e) => setBuyerPassword(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {t.buyer.businessLocation} *
                        </label>
                        <input
                          type="text"
                          required
                          value={buyerLocation}
                          onChange={(e) => setBuyerLocation(e.target.value)}
                          maxLength={BLUEPRINT_LIMITS.locationMax}
                          placeholder="e.g., Dewas Mandi Road"
                          className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {t.profile.state} *
                        </label>
                        <select
                          value={buyerState}
                          onChange={(e) => setBuyerState(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        >
                          {INDIAN_STATES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {t.buyer.contactPerson}
                      </label>
                      <input
                        type="text"
                        value={buyerContactPerson}
                        onChange={(e) => setBuyerContactPerson(e.target.value)}
                        maxLength={BLUEPRINT_LIMITS.fullNameMax}
                        className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>

                    {buyerRegError && (
                      <p className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
                        {buyerRegError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={registeringBuyer}
                      className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      {registeringBuyer ? '...' : t.actions.registerBuyer}
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* GOVERNMENT / ADMIN ROLE */}
            {selectedRole === 'admin' && (
              <div className="space-y-5">
                <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 rounded-xl p-3.5 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                    {t.disclaimers.adminBanner}
                  </p>
                </div>

                <form onSubmit={handleAdminSubmit} className="space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {needsAdminBootstrap ? t.auth.adminSetupTitle : t.auth.adminLoginTitle}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {needsAdminBootstrap ? t.auth.adminSetupDesc : t.roles.adminSub}
                    </p>
                  </div>

                  {needsAdminBootstrap && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {t.profile.fullName}
                        </label>
                        <input
                          type="text"
                          value={adminFullName}
                          onChange={(e) => setAdminFullName(e.target.value)}
                          maxLength={BLUEPRINT_LIMITS.fullNameMax}
                          className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {t.profile.email}
                        </label>
                        <input
                          type="email"
                          value={adminEmail}
                          onChange={(e) => setAdminEmail(e.target.value)}
                          maxLength={BLUEPRINT_LIMITS.emailMax}
                          className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      {t.auth.pinLabel} *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      maxLength={BLUEPRINT_LIMITS.passwordMax}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  {adminError && (
                    <p className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
                      {adminError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={adminSubmitting}
                    className="w-full py-2.5 px-4 bg-slate-900 dark:bg-emerald-700 hover:bg-slate-800 dark:hover:bg-emerald-600 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    {adminSubmitting
                      ? '...'
                      : needsAdminBootstrap
                        ? t.actions.setupAdmin
                        : t.actions.loginAdmin}
                  </button>
                </form>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <Languages className="w-4 h-4 text-slate-400" />
              <span>EN · हिंदी · मराठी · ਪੰਜਾਬੀ</span>
            </span>
          </div>
        </section>
      </main>
    </div>
  );
}
