import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Cloud,
  Database,
  Download,
  Eye,
  FileJson,
  HardDrive,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  DEMO_FARMER_AVATAR,
  getCropDisplayName,
  INDIAN_STATES,
  MAJOR_CROPS,
} from '../data/demoData';
import {
  downloadAssessmentJson,
  downloadAssessmentPdf,
  formatInr,
} from '../lib/estimator';
import { getTranslations, LANGUAGE_OPTIONS } from '../lib/i18n';
import {
  AssessmentStatus,
  BLUEPRINT_LIMITS,
  CropAssessment,
  Language,
} from '../types/kisan';

type ProfileTab = 'profile' | 'assessments' | 'inquiries';

export function ProfileHistoryView() {
  const {
    profile,
    accountMode,
    assessments,
    inquiries,
    language,
    updateFarmerProfile,
    updateAssessmentStatus,
    deleteDraftAssessment,
    withdrawBuyerInquiry,
    seedDemoAssessmentsForCurrentUser,
    signInWithGoogle,
  } = useApp();
  const t = getTranslations(language);

  const [activeTab, setActiveTab] = useState<ProfileTab>('assessments');
  const [selectedReport, setSelectedReport] = useState<CropAssessment | null>(null);

  // History filters
  const [historySearch, setHistorySearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AssessmentStatus>('ALL');

  // Editable Profile form state
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [village, setVillage] = useState(profile?.village || '');
  const [district, setDistrict] = useState(profile?.district || '');
  const [stateName, setStateName] = useState(profile?.state || 'Madhya Pradesh');
  const [farmAreaAcres, setFarmAreaAcres] = useState(String(profile?.farmAreaAcres || 1));
  const [primaryCrops, setPrimaryCrops] = useState<string[]>(profile?.primaryCrops || ['Wheat']);
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(
    profile?.preferredLanguage || language,
  );
  const [kisanCardId, setKisanCardId] = useState(profile?.kisanCardId || '');
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName);
    setPhone(profile.phone);
    setVillage(profile.village);
    setDistrict(profile.district);
    setStateName(profile.state);
    setFarmAreaAcres(String(profile.farmAreaAcres));
    setPrimaryCrops(profile.primaryCrops);
    setPreferredLanguage(profile.preferredLanguage);
    setKisanCardId(profile.kisanCardId || '');
  }, [profile]);

  const filteredAssessments = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return assessments.filter((a) => {
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (q) {
        const hay = `${a.cropName} ${a.location} ${a.state} ${a.damageType} ${a.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assessments, historySearch, statusFilter]);

  const toggleCrop = (crop: string) => {
    setPrimaryCrops((prev) => {
      if (prev.includes(crop)) {
        return prev.length > 1 ? prev.filter((c) => c !== crop) : prev;
      }
      if (prev.length >= BLUEPRINT_LIMITS.primaryCropsMax) return prev;
      return [...prev, crop];
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setProfileError('');

    if (fullName.trim().length < BLUEPRINT_LIMITS.fullNameMin) {
      setProfileError('Full name must be at least 2 characters.');
      return;
    }
    if (!BLUEPRINT_LIMITS.phoneRegex.test(phone.trim())) {
      setProfileError('Enter a valid mobile number (7–20 digits).');
      return;
    }
    if (village.trim().length < 2 || district.trim().length < 2) {
      setProfileError('Please provide both Village/Tehsil and District.');
      return;
    }
    const areaNum = Number(farmAreaAcres);
    if (!Number.isFinite(areaNum) || areaNum < 0.1 || areaNum > 10000) {
      setProfileError('Farm area must be between 0.1 and 10,000 acres.');
      return;
    }

    setSavingProfile(true);
    try {
      await updateFarmerProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: profile.email,
        village: village.trim(),
        district: district.trim(),
        state: stateName,
        farmAreaAcres: areaNum,
        primaryCrops,
        preferredLanguage,
        kisanCardId: kisanCardId.trim(),
      });
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  if (!profile) return null;

  return (
    <div className="space-y-6">
      {/* Header + Farmer Identity Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={profile.avatarUrl || DEMO_FARMER_AVATAR}
            alt={profile.fullName}
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
          />
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 truncate">
              {profile.fullName}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              {profile.village}, {profile.district}, {profile.state} ·{' '}
              <span className="font-mono tabular-nums">{profile.farmAreaAcres}</span>{' '}
              {t.dashboard.acresUnit}
            </p>
            <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium mt-1 inline-flex items-center gap-1.5">
              {accountMode === 'firebase' ? (
                <>
                  <Cloud className="w-3.5 h-3.5" />
                  <span>{t.profile.accountModeCloud}</span>
                </>
              ) : accountMode === 'server' ? (
                <>
                  <Database className="w-3.5 h-3.5" />
                  <span>{t.profile.accountModeServer}</span>
                </>
              ) : (
                <>
                  <HardDrive className="w-3.5 h-3.5" />
                  <span>{t.profile.accountModeDemo}</span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {accountMode === 'demo' && (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              {t.actions.continueGoogle}
            </button>
          )}
          <button
            type="button"
            onClick={seedDemoAssessmentsForCurrentUser}
            className="px-3.5 py-2 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            {t.actions.loadDemoRecords}
          </button>
        </div>
      </div>

      {/* Segmented Sub-Navigation */}
      <div className="inline-flex p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-lg overflow-x-auto max-w-full">
        {(
          [
            { id: 'assessments', label: `${t.profile.tabAssessments} (${assessments.length})` },
            { id: 'inquiries', label: `${t.profile.tabInquiries} (${inquiries.length})` },
            { id: 'profile', label: t.profile.tabProfile },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === tab.id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Assessment History */}
      {activeTab === 'assessments' && (
        <section className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder={t.profile.searchHistory}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | AssessmentStatus)}
              aria-label={t.profile.filterStatus}
              className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="ALL">{t.profile.allStatuses}</option>
              <option value="submitted">{t.statusLabels.submitted}</option>
              <option value="draft">{t.statusLabels.draft}</option>
              <option value="archived">{t.statusLabels.archived}</option>
            </select>
          </div>

          {filteredAssessments.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-600 dark:text-slate-400">
              {t.profile.noAssessments}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredAssessments.map((item) => {
                const reviewStatus = item.demoReviewStatus || 'Pending';
                const reviewTone =
                  reviewStatus === 'Verified'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : reviewStatus === 'Rejected'
                      ? 'text-red-700 dark:text-red-400'
                      : reviewStatus === 'Under Review'
                        ? 'text-sky-700 dark:text-sky-400'
                        : 'text-amber-700 dark:text-amber-400';

                return (
                  <article
                    key={item.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4 min-w-0">
                      {item.imagePreviewDataUrl ? (
                        <img
                          src={item.imagePreviewDataUrl}
                          alt={item.cropName}
                          referrerPolicy="no-referrer"
                          className="w-20 h-16 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      ) : (
                        <div className="w-20 h-16 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-xs text-slate-400 shrink-0">
                          No photo
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {getCropDisplayName(item.cropName, language)}
                          </h3>
                          <span className="text-xs text-slate-400">·</span>
                          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                            {t.damageTypes[item.damageType]}
                          </span>
                          <span className="text-xs text-slate-400">·</span>
                          <span
                            className={`text-xs font-semibold ${
                              item.status === 'submitted'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : item.status === 'draft'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {t.statusLabels[item.status]}
                          </span>
                          {item.status !== 'draft' && (
                            <>
                              <span className="text-xs text-slate-400">·</span>
                              <span className={`text-xs font-semibold ${reviewTone}`}>
                                {t.reviewStatusLabels[reviewStatus]}
                              </span>
                            </>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                          <span className="font-mono text-slate-700 dark:text-slate-300">
                            {item.id}
                          </span>{' '}
                          · {item.location}, {item.state} · {item.farmAreaAcres}
                          {item.totalFarmAreaAcres ? `/${item.totalFarmAreaAcres}` : ''}{' '}
                          {t.dashboard.acresUnit}
                          {item.sowingDate ? ` · Sown ${item.sowingDate}` : ''} ·{' '}
                          {item.damageDate}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 font-mono tabular-nums">
                          {t.dashboard.demoLabel}:{' '}
                          <strong className="text-slate-900 dark:text-slate-100">
                            {item.demoDamagePercent}%
                          </strong>{' '}
                          ({t.severityLabels[item.demoSeverity]}) ·{' '}
                          <strong className="text-slate-900 dark:text-slate-100">
                            {formatInr(item.demoEstimatedLossInr)}
                          </strong>
                        </p>
                        {item.demoReviewNote && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                            {t.admin.reviewNoteLabel}: {item.demoReviewNote}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedReport(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t.actions.viewDetails}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => downloadAssessmentPdf(item, language, profile)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t.actions.downloadPdf}</span>
                      </button>

                      {item.status === 'draft' && (
                        <>
                          <button
                            type="button"
                            onClick={() => updateAssessmentStatus(item.id, 'submitted', item.notes)}
                            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded-lg cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t.actions.submitDraft}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteDraftAssessment(item.id)}
                            className="p-2 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg cursor-pointer"
                            title={t.actions.deleteDraft}
                            aria-label={t.actions.deleteDraft}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}

                      {item.status === 'submitted' && (
                        <button
                          type="button"
                          onClick={() => updateAssessmentStatus(item.id, 'archived')}
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                        >
                          <Archive className="w-3.5 h-3.5" />
                          <span>{t.actions.archive}</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Tab 2: Buyer Inquiries History */}
      {activeTab === 'inquiries' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {inquiries.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-600 dark:text-slate-400">
              {t.profile.noInquiries}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {inquiries.map((inq) => {
                const respStatus = inq.buyerResponseStatus || 'Pending';
                const respTone =
                  respStatus === 'Accepted'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : respStatus === 'Rejected'
                      ? 'text-red-700 dark:text-red-400'
                      : respStatus === 'Under Review'
                        ? 'text-sky-700 dark:text-sky-400'
                        : 'text-amber-700 dark:text-amber-400';

                return (
                  <div
                    key={inq.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                        <span>{inq.buyerName}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-emerald-700 dark:text-emerald-400">
                          {getCropDisplayName(inq.cropName, language)}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span
                          className={`text-xs font-semibold ${
                            inq.status === 'sent'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {t.statusLabels[inq.status]}
                        </span>
                        {inq.status === 'sent' && (
                          <>
                            <span className="text-slate-400">·</span>
                            <span className={`text-xs font-semibold ${respTone}`}>
                              {t.buyerResponseLabels[respStatus]}
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                        {inq.offeredQuantityQuintals} qtl @ {formatInr(inq.expectedPricePerQuintal)}
                        /qtl · {inq.farmerPhone}
                      </p>
                      {inq.message && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">{inq.message}</p>
                      )}
                      {inq.buyerResponseNote && (
                        <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                          {inq.buyerName}: {inq.buyerResponseNote}
                        </p>
                      )}
                    </div>

                    {inq.status === 'sent' && (
                      <button
                        type="button"
                        onClick={() => withdrawBuyerInquiry(inq.id)}
                        className="px-3.5 py-2 text-xs font-semibold text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {t.actions.withdraw}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Tab 3: Editable Farmer Profile */}
      {activeTab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5 max-w-3xl"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.profile.fullName} *
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.fullNameMax}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.profile.phone} *
              </label>
              <input
                type="tel"
                required
                maxLength={BLUEPRINT_LIMITS.phoneMax}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.profile.village} *
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.villageMax}
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.profile.district} *
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.districtMax}
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.profile.state} *
              </label>
              <select
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.profile.farmArea} *
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                max="10000"
                required
                value={farmAreaAcres}
                onChange={(e) => setFarmAreaAcres(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.profile.kisanCard}
              </label>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.kisanCardMax}
                value={kisanCardId}
                onChange={(e) => setKisanCardId(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.profile.preferredLang}
              </label>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as Language)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.nativeLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              {t.profile.primaryCrops}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {MAJOR_CROPS.map((crop) => {
                const selected = primaryCrops.includes(crop.name);
                return (
                  <button
                    key={crop.name}
                    type="button"
                    onClick={() => toggleCrop(crop.name)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500'
                    }`}
                  >
                    {getCropDisplayName(crop.name, language)}
                  </button>
                );
              })}
            </div>
          </div>

          {profileError && (
            <p className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
              {profileError}
            </p>
          )}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              {savingProfile ? '...' : t.actions.saveProfile}
            </button>
          </div>
        </form>
      )}

      {/* Report Detail Modal */}
      {selectedReport && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                  {t.dashboard.demoLabel} · ID: {selectedReport.id} ·{' '}
                  {t.reviewStatusLabels[selectedReport.demoReviewStatus || 'Pending']}
                </p>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {getCropDisplayName(selectedReport.cropName, language)} —{' '}
                  {t.damageTypes[selectedReport.damageType]}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
                aria-label={t.actions.close}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedReport.imagePreviewDataUrl && (
              <img
                src={selectedReport.imagePreviewDataUrl}
                alt={selectedReport.cropName}
                referrerPolicy="no-referrer"
                className="w-full h-56 object-cover rounded-xl border border-slate-200 dark:border-slate-700"
              />
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.assessment.damagePercent}
                </p>
                <p className="text-lg font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-0.5">
                  {selectedReport.demoDamagePercent}%
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.assessment.severity}
                </p>
                <p className="text-lg font-bold text-amber-700 dark:text-amber-400 mt-0.5">
                  {t.severityLabels[selectedReport.demoSeverity]}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.assessment.affectedArea}
                </p>
                <p className="text-lg font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-0.5">
                  {selectedReport.farmAreaAcres}
                  {selectedReport.totalFarmAreaAcres
                    ? ` / ${selectedReport.totalFarmAreaAcres}`
                    : ''}{' '}
                  ac
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.assessment.estimatedLoss}
                </p>
                <p className="text-lg font-bold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums mt-0.5">
                  {formatInr(selectedReport.demoEstimatedLossInr)}
                </p>
              </div>
            </div>

            <div className="text-sm text-slate-700 dark:text-slate-300 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <p>
                <strong>{t.profile.fullName}:</strong> {selectedReport.farmerName}
              </p>
              <p>
                <strong>{t.profile.phone}:</strong>{' '}
                <span className="font-mono">{selectedReport.farmerPhone || profile.phone}</span>
              </p>
              <p>
                <strong>{t.assessment.locationLabel}:</strong> {selectedReport.location},{' '}
                {selectedReport.state}
              </p>
              <p>
                <strong>{t.assessment.totalFarmAreaLabel}:</strong>{' '}
                <span className="font-mono tabular-nums">
                  {selectedReport.totalFarmAreaAcres ?? selectedReport.farmAreaAcres}{' '}
                  {t.dashboard.acresUnit}
                </span>
              </p>
              <p>
                <strong>{t.assessment.sowingDateLabel}:</strong>{' '}
                <span className="font-mono">{selectedReport.sowingDate || '—'}</span>
              </p>
              <p>
                <strong>{t.assessment.damageDateLabel}:</strong>{' '}
                <span className="font-mono">{selectedReport.damageDate}</span>
              </p>
              <p className="sm:col-span-2">
                <strong>{t.assessment.notesLabel}:</strong>{' '}
                {selectedReport.notes || '—'}
              </p>
              {selectedReport.demoReviewNote && (
                <p className="sm:col-span-2">
                  <strong>{t.admin.reviewNoteLabel}:</strong> {selectedReport.demoReviewNote}
                </p>
              )}
            </div>

            <p className="text-xs text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-lg p-3">
              {t.disclaimers.assessmentBanner}
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => downloadAssessmentJson(selectedReport)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <FileJson className="w-4 h-4" />
                <span>{t.actions.downloadJson}</span>
              </button>
              <button
                type="button"
                onClick={() => downloadAssessmentPdf(selectedReport, language, profile)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{t.actions.downloadPdf}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
