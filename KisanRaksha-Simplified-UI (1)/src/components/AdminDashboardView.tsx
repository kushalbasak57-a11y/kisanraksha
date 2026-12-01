import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Edit3,
  Eye,
  Megaphone,
  Plus,
  RefreshCw,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AdvisoryPayload, useApp } from '../context/AppContext';
import { getCropDisplayName, INDIAN_STATES, MAJOR_CROPS } from '../data/demoData';
import { formatInr } from '../lib/estimator';
import { getTranslations } from '../lib/i18n';
import {
  AdvisoryPriority,
  AgriculturalAdvisory,
  BLUEPRINT_LIMITS,
  CropAssessment,
  DemoReviewStatus,
} from '../types/kisan';

const REVIEW_STATUSES: DemoReviewStatus[] = [
  'Pending',
  'Under Review',
  'Verified',
  'Rejected',
];

const PRIORITIES: AdvisoryPriority[] = ['Normal', 'Alert', 'Urgent'];

export function AdminDashboardView() {
  const {
    adminProfile,
    adminOverview,
    adminAssessments,
    adminAdvisories,
    language,
    theme,
    activeSection,
    setActiveSection,
    refreshAdminData,
    reviewAssessment,
    createAdvisory,
    updateAdvisory,
    deleteAdvisory,
  } = useApp();
  const t = getTranslations(language);

  const [reviewFilter, setReviewFilter] = useState<'ALL' | DemoReviewStatus>('ALL');
  const [inspectReport, setInspectReport] = useState<CropAssessment | null>(null);
  const [reviewDrafts, setReviewDrafts] = useState<
    Record<string, { status: DemoReviewStatus; note: string }>
  >({});
  const [savingReviewId, setSavingReviewId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Advisory modal state
  const [advModalOpen, setAdvModalOpen] = useState(false);
  const [editingAdvId, setEditingAdvId] = useState<string | null>(null);
  const [advTitle, setAdvTitle] = useState('');
  const [advCrop, setAdvCrop] = useState('All Crops');
  const [advState, setAdvState] = useState('All States');
  const [advPriority, setAdvPriority] = useState<AdvisoryPriority>('Normal');
  const [advMessage, setAdvMessage] = useState('');
  const [advStatus, setAdvStatus] = useState<'published' | 'archived'>('published');
  const [advError, setAdvError] = useState('');
  const [savingAdv, setSavingAdv] = useState(false);

  useEffect(() => {
    setReviewDrafts((prev) => {
      const next = { ...prev };
      for (const a of adminAssessments) {
        if (!next[a.id]) {
          next[a.id] = {
            status: a.demoReviewStatus || 'Pending',
            note: a.demoReviewNote || '',
          };
        }
      }
      return next;
    });
  }, [adminAssessments]);

  const filteredAssessments = useMemo(() => {
    return adminAssessments.filter((a) => {
      if (reviewFilter === 'ALL') return true;
      return (a.demoReviewStatus || 'Pending') === reviewFilter;
    });
  }, [adminAssessments, reviewFilter]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshAdminData();
    } finally {
      setRefreshing(false);
    }
  };

  const handleSaveReview = async (assessmentId: string) => {
    const draft = reviewDrafts[assessmentId];
    if (!draft) return;
    setSavingReviewId(assessmentId);
    try {
      await reviewAssessment(assessmentId, draft.status, draft.note);
      if (inspectReport && inspectReport.id === assessmentId) {
        setInspectReport((prev) =>
          prev
            ? {
                ...prev,
                demoReviewStatus: draft.status,
                demoReviewNote: draft.note,
              }
            : null,
        );
      }
    } finally {
      setSavingReviewId(null);
    }
  };

  const openCreateAdvisory = () => {
    setEditingAdvId(null);
    setAdvTitle('');
    setAdvCrop('All Crops');
    setAdvState('All States');
    setAdvPriority('Normal');
    setAdvMessage('');
    setAdvStatus('published');
    setAdvError('');
    setAdvModalOpen(true);
  };

  const openEditAdvisory = (item: AgriculturalAdvisory) => {
    setEditingAdvId(item.id);
    setAdvTitle(item.title);
    setAdvCrop(item.crop);
    setAdvState(item.targetState);
    setAdvPriority(item.priority);
    setAdvMessage(item.message);
    setAdvStatus(item.status);
    setAdvError('');
    setAdvModalOpen(true);
  };

  const handleSaveAdvisory = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdvError('');
    if (advTitle.trim().length < 4 || advMessage.trim().length < 8) {
      setAdvError('Please enter a headline (4+ chars) and advisory guidance (8+ chars).');
      return;
    }
    const payload: AdvisoryPayload = {
      title: advTitle.trim(),
      crop: advCrop,
      targetState: advState,
      priority: advPriority,
      message: advMessage.trim(),
      status: advStatus,
    };
    setSavingAdv(true);
    try {
      if (editingAdvId) {
        await updateAdvisory(editingAdvId, payload);
      } else {
        await createAdvisory(payload);
      }
      setAdvModalOpen(false);
    } catch (err) {
      setAdvError(err instanceof Error ? err.message : 'Unable to save advisory.');
    } finally {
      setSavingAdv(false);
    }
  };

  const chartGridColor = theme === 'dark' ? '#334155' : '#e2e8f0';
  const chartTickColor = theme === 'dark' ? '#94a3b8' : '#475569';

  if (!adminProfile) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {adminProfile.departmentLabel}
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {activeSection === 'admin-assessments'
              ? t.admin.reviewQueueTitle
              : activeSection === 'admin-advisories'
                ? t.admin.advisoriesTitle
                : activeSection === 'admin-stats'
                  ? t.admin.statsTitle
                  : t.admin.portalTitle}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {activeSection === 'admin-assessments'
              ? t.admin.reviewQueueSub
              : activeSection === 'admin-advisories'
                ? t.admin.advisoriesSub
                : activeSection === 'admin-stats'
                  ? t.admin.statsSub
                  : t.admin.portalSub}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          {activeSection === 'admin-advisories' && (
            <button
              type="button"
              onClick={openCreateAdvisory}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.actions.createAdvisory}</span>
            </button>
          )}
        </div>
      </div>

      {/* Explicit Non-Government / Demo Notice */}
      <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 rounded-xl px-4 py-3 flex items-start gap-3">
        <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
        <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
          {t.disclaimers.adminBanner}
        </p>
      </div>

      {/* Overview Section */}
      {activeSection === 'admin-dashboard' && (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.admin.kpiFarmers}
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-2 tabular-nums">
                {adminOverview?.totalFarmers ?? 0}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.admin.kpiBuyers}
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-2 tabular-nums">
                {adminOverview?.totalBuyers ?? 0}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.admin.kpiReports}
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-2 tabular-nums">
                {adminOverview?.totalAssessments ?? 0}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.admin.kpiPending}
              </p>
              <p className="text-2xl font-bold text-amber-700 dark:text-amber-400 mt-2 tabular-nums">
                {adminOverview?.reviewCounts?.Pending ?? 0}
              </p>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Crop Loss Breakdown Chart */}
            <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-4">
                {t.dashboard.chartTitle}
              </h3>
              {adminOverview && adminOverview.cropBreakdown.length > 0 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={adminOverview.cropBreakdown}
                      margin={{ top: 8, right: 12, left: 4, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                      <XAxis
                        dataKey="crop"
                        tick={{ fontSize: 12, fill: chartTickColor }}
                        axisLine={{ stroke: chartGridColor }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: chartTickColor }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                      />
                      <Tooltip
                        formatter={(value) => [formatInr(Number(value ?? 0)), t.dashboard.demoLabel]}
                        contentStyle={{
                          borderRadius: '8px',
                          border: `1px solid ${chartGridColor}`,
                          backgroundColor: theme === 'dark' ? '#0f172a' : '#ffffff',
                          color: theme === 'dark' ? '#f8fafc' : '#0f172a',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="totalLossInr" fill="#15803d" radius={[6, 6, 0, 0]} maxBarSize={56} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-56 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg px-4 text-center">
                  {t.admin.noSubmissions}
                </div>
              )}
            </section>

            {/* Review Queue Summary & Quick Actions */}
            <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Demo Review Breakdown
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveSection('admin-assessments')}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  {t.nav.adminAssessments} →
                </button>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {REVIEW_STATUSES.map((st) => (
                  <div key={st} className="py-2.5 flex items-center justify-between">
                    <span className="text-slate-700 dark:text-slate-300">
                      {t.reviewStatusLabels[st]}
                    </span>
                    <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {adminOverview?.reviewCounts?.[st] ?? 0}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setActiveSection('admin-advisories')}
                  className="px-3 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  {t.nav.adminAdvisories} ({adminAdvisories.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSection('admin-stats')}
                  className="px-3 py-2.5 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
                >
                  {t.nav.adminStats}
                </button>
              </div>
            </section>
          </div>
        </>
      )}

      {/* Crop-Loss Review Queue */}
      {activeSection === 'admin-assessments' && (
        <section className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center gap-2">
            {(['ALL', ...REVIEW_STATUSES] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setReviewFilter(st)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  reviewFilter === st
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                }`}
              >
                {st === 'ALL' ? t.profile.allStatuses : t.reviewStatusLabels[st]}
              </button>
            ))}
          </div>

          {filteredAssessments.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-2">
              <ClipboardList className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-600 dark:text-slate-400">{t.admin.noSubmissions}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredAssessments.map((item) => {
                const draft = reviewDrafts[item.id] || {
                  status: item.demoReviewStatus || 'Pending',
                  note: item.demoReviewNote || '',
                };
                return (
                  <article
                    key={item.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="flex items-start gap-4 min-w-0">
                        {item.imagePreviewDataUrl ? (
                          <img
                            src={item.imagePreviewDataUrl}
                            alt={item.cropName}
                            className="w-20 h-16 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                        ) : (
                          <div className="w-20 h-16 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-xs text-slate-400 shrink-0">
                            No photo
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                              {item.farmerName} · {getCropDisplayName(item.cropName, language)}
                            </h3>
                            <span className="text-slate-400">·</span>
                            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                              {t.damageTypes[item.damageType]}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                            <span className="font-mono text-slate-700 dark:text-slate-300">
                              {item.id}
                            </span>{' '}
                            · {item.location}, {item.state} · {item.farmAreaAcres} ac ·{' '}
                            {item.damageDate}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-mono tabular-nums">
                            {t.dashboard.demoLabel}:{' '}
                            <strong>{item.demoDamagePercent}%</strong> (
                            {t.severityLabels[item.demoSeverity]}) ·{' '}
                            <strong>{formatInr(item.demoEstimatedLossInr)}</strong>
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setInspectReport(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg shrink-0 self-start lg:self-center cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t.actions.viewDetails}</span>
                      </button>
                    </div>

                    {/* Demo Review Controls */}
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                      <div className="md:col-span-3">
                        <select
                          value={draft.status}
                          onChange={(e) =>
                            setReviewDrafts((prev) => ({
                              ...prev,
                              [item.id]: {
                                ...draft,
                                status: e.target.value as DemoReviewStatus,
                              },
                            }))
                          }
                          aria-label="Demo review status"
                          className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        >
                          {REVIEW_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {t.reviewStatusLabels[st]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="md:col-span-6">
                        <input
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.reviewNoteMax}
                          value={draft.note}
                          onChange={(e) =>
                            setReviewDrafts((prev) => ({
                              ...prev,
                              [item.id]: { ...draft, note: e.target.value },
                            }))
                          }
                          placeholder={t.admin.reviewNotePlaceholder}
                          className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                      <div className="md:col-span-3 flex justify-end">
                        <button
                          type="button"
                          disabled={savingReviewId === item.id}
                          onClick={() => handleSaveReview(item.id)}
                          className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{t.admin.saveReview}</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Agricultural Advisories Manager */}
      {activeSection === 'admin-advisories' && (
        <section className="space-y-4">
          {adminAdvisories.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
              <Megaphone className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-600 dark:text-slate-400">{t.advisories.empty}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {adminAdvisories.map((adv) => (
                <article
                  key={adv.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          adv.priority === 'Urgent'
                            ? 'text-red-700 dark:text-red-400'
                            : adv.priority === 'Alert'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {adv.priority}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-600 dark:text-slate-300">{adv.crop}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-600 dark:text-slate-300">{adv.targetState}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500 dark:text-slate-400 uppercase font-mono">
                        {adv.status}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {adv.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {adv.message}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditAdvisory(adv)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{t.actions.editListing}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteAdvisory(adv.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.actions.deleteListing}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Farmer & Buyer Statistics */}
      {activeSection === 'admin-stats' && (
        <section className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.admin.kpiFarmers}
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1.5 tabular-nums">
                {adminOverview?.totalFarmers ?? 0}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.admin.kpiBuyers}
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1.5 tabular-nums">
                {adminOverview?.totalBuyers ?? 0}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.admin.kpiListings}
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1.5 tabular-nums">
                {adminOverview?.openBuyerListings ?? 0} / {adminOverview?.totalBuyerListings ?? 0}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.admin.kpiEnquiries}
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1.5 tabular-nums">
                {adminOverview?.totalInquiries ?? 0}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Farmers Table */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {t.admin.kpiFarmers} ({adminOverview?.totalFarmers ?? 0})
                </h3>
              </div>
              {!adminOverview || adminOverview.recentFarmers.length === 0 ? (
                <p className="p-6 text-sm text-slate-500 dark:text-slate-400 text-center">
                  {t.admin.noFarmersYet}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                        <th className="py-2.5 px-4">{t.profile.fullName}</th>
                        <th className="py-2.5 px-4">{t.profile.district}</th>
                        <th className="py-2.5 px-4 text-right">{t.dashboard.acresUnit}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {adminOverview.recentFarmers.map((f) => (
                        <tr key={f.uid}>
                          <td className="py-2.5 px-4">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {f.fullName}
                            </p>
                            <p className="font-mono text-slate-500 dark:text-slate-400">{f.phone}</p>
                          </td>
                          <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                            {f.district}, {f.state}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {f.farmAreaAcres}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Buyers Table */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {t.admin.kpiBuyers} ({adminOverview?.totalBuyers ?? 0})
                </h3>
              </div>
              {!adminOverview || adminOverview.recentBuyers.length === 0 ? (
                <p className="p-6 text-sm text-slate-500 dark:text-slate-400 text-center">
                  {t.admin.noBuyersYet}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                        <th className="py-2.5 px-4">{t.buyer.businessName}</th>
                        <th className="py-2.5 px-4">{t.buyer.businessType}</th>
                        <th className="py-2.5 px-4">{t.profile.state}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {adminOverview.recentBuyers.map((b) => (
                        <tr key={b.uid}>
                          <td className="py-2.5 px-4">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {b.businessName}
                            </p>
                            <p className="font-mono text-slate-500 dark:text-slate-400">{b.phone}</p>
                          </td>
                          <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                            {b.businessType}
                          </td>
                          <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                            {b.location}, {b.state}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Inspect Report Modal */}
      {inspectReport && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                  {t.dashboard.demoLabel} · {inspectReport.id}
                </p>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {inspectReport.farmerName} — {getCropDisplayName(inspectReport.cropName, language)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectReport(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg cursor-pointer"
                aria-label={t.actions.close}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {inspectReport.imagePreviewDataUrl && (
              <img
                src={inspectReport.imagePreviewDataUrl}
                alt={inspectReport.cropName}
                className="w-full h-56 object-cover rounded-xl border border-slate-200 dark:border-slate-700"
              />
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl p-4 text-xs">
              <div>
                <p className="text-slate-500 dark:text-slate-400">{t.assessment.damagePercent}</p>
                <p className="text-base font-bold text-slate-900 dark:text-slate-100 font-mono mt-0.5">
                  {inspectReport.demoDamagePercent}%
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">{t.assessment.severity}</p>
                <p className="text-base font-bold text-amber-700 dark:text-amber-400 mt-0.5">
                  {t.severityLabels[inspectReport.demoSeverity]}
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">{t.assessment.affectedArea}</p>
                <p className="text-base font-bold text-slate-900 dark:text-slate-100 font-mono mt-0.5">
                  {inspectReport.farmAreaAcres} ac
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">{t.assessment.estimatedLoss}</p>
                <p className="text-base font-bold text-emerald-700 dark:text-emerald-400 font-mono mt-0.5">
                  {formatInr(inspectReport.demoEstimatedLossInr)}
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
              <p>
                <strong>{t.assessment.locationLabel}:</strong> {inspectReport.location},{' '}
                {inspectReport.state}
              </p>
              <p>
                <strong>{t.assessment.damageDateLabel}:</strong> {inspectReport.damageDate}
              </p>
              <p>
                <strong>{t.assessment.notesLabel}:</strong> {inspectReport.notes || '—'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Advisory Modal */}
      {advModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingAdvId ? t.actions.saveAdvisory : t.actions.createAdvisory}
              </h3>
              <button
                type="button"
                onClick={() => setAdvModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg cursor-pointer"
                aria-label={t.actions.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAdvisory} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t.admin.advisoryTitleLabel} *
                </label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.advisoryTitleMax}
                  value={advTitle}
                  onChange={(e) => setAdvTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.admin.advisoryCropLabel}
                  </label>
                  <select
                    value={advCrop}
                    onChange={(e) => setAdvCrop(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    <option value="All Crops">{t.advisories.allCrops}</option>
                    {MAJOR_CROPS.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.admin.advisoryStateLabel}
                  </label>
                  <select
                    value={advState}
                    onChange={(e) => setAdvState(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    <option value="All States">{t.advisories.allStates}</option>
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.admin.advisoryPriorityLabel}
                  </label>
                  <select
                    value={advPriority}
                    onChange={(e) => setAdvPriority(e.target.value as AdvisoryPriority)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t.admin.advisoryMessageLabel} *
                </label>
                <textarea
                  rows={4}
                  required
                  maxLength={BLUEPRINT_LIMITS.advisoryMessageMax}
                  value={advMessage}
                  onChange={(e) => setAdvMessage(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t.buyer.listingStatusField}
                </label>
                <select
                  value={advStatus}
                  onChange={(e) => setAdvStatus(e.target.value as 'published' | 'archived')}
                  className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>

              {advError && (
                <p className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
                  {advError}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setAdvModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  {t.actions.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingAdv}
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  {savingAdv ? '...' : t.actions.saveAdvisory}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
