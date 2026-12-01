import React, { useMemo } from 'react';
import {
  ArrowRight,
  Download,
  FileWarning,
  Info,
  Megaphone,
  Store,
  TrendingDown,
  TrendingUp,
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
import { useApp } from '../context/AppContext';
import { DEMO_MANDI_PRICES, getCropDisplayName } from '../data/demoData';
import { downloadAssessmentPdf, formatInr } from '../lib/estimator';
import { getTranslations } from '../lib/i18n';

export function DashboardView() {
  const {
    profile,
    assessments,
    inquiries,
    advisories,
    language,
    theme,
    setActiveSection,
    seedDemoAssessmentsForCurrentUser,
  } = useApp();
  const t = getTranslations(language);

  const activeAssessments = useMemo(
    () => assessments.filter((a) => a.status !== 'archived'),
    [assessments],
  );

  const totalDemoLoss = useMemo(
    () => activeAssessments.reduce((sum, item) => sum + item.demoEstimatedLossInr, 0),
    [activeAssessments],
  );

  const activeInquiriesCount = useMemo(
    () => inquiries.filter((inq) => inq.status === 'sent').length,
    [inquiries],
  );

  const chartData = useMemo(() => {
    const grouped = new Map<string, { crop: string; lossInr: number; count: number }>();
    for (const item of activeAssessments) {
      const existing = grouped.get(item.cropName) ?? {
        crop: item.cropName,
        lossInr: 0,
        count: 0,
      };
      existing.lossInr += item.demoEstimatedLossInr;
      existing.count += 1;
      grouped.set(item.cropName, existing);
    }
    return Array.from(grouped.values());
  }, [activeAssessments]);

  const regionalMandiHighlights = useMemo(() => {
    if (!profile) return DEMO_MANDI_PRICES.slice(0, 4);
    const scored = [...DEMO_MANDI_PRICES].sort((a, b) => {
      const aScore =
        (a.state === profile.state ? 2 : 0) +
        (profile.primaryCrops.includes(a.crop) ? 3 : 0);
      const bScore =
        (b.state === profile.state ? 2 : 0) +
        (profile.primaryCrops.includes(b.crop) ? 3 : 0);
      return bScore - aScore;
    });
    return scored.slice(0, 4);
  }, [profile]);

  const visibleAdvisories = useMemo(() => {
    if (!profile) return advisories.slice(0, 3);
    const relevant = advisories.filter(
      (a) => a.targetState === 'All States' || a.targetState === profile.state,
    );
    return (relevant.length > 0 ? relevant : advisories).slice(0, 3);
  }, [advisories, profile]);

  const chartGridColor = theme === 'dark' ? '#334155' : '#e2e8f0';
  const chartTickColor = theme === 'dark' ? '#94a3b8' : '#475569';

  if (!profile) return null;

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {profile.village}, {profile.district}, {profile.state}
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {t.dashboard.welcome}, {profile.fullName}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {t.dashboard.overviewSub}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveSection('assessment')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FileWarning className="w-4 h-4" />
          <span>{t.actions.newAssessment}</span>
        </button>
      </div>

      {/* Clear Demo Disclaimer */}
      <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 rounded-xl px-4 py-3 flex items-start gap-3">
        <Info className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
        <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
          {t.disclaimers.globalBanner}
        </p>
      </div>

      {/* 4-Column Full-Width KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.dashboard.kpiFarmArea}
          </p>
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-2 tabular-nums">
            {profile.farmAreaAcres}{' '}
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
              {t.dashboard.acresUnit}
            </span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 truncate">
            {profile.primaryCrops.join(' · ')}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.dashboard.kpiAssessments}
          </p>
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-2 tabular-nums">
            {assessments.length}{' '}
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
              {t.dashboard.reportsUnit}
            </span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 tabular-nums">
            {activeAssessments.length} active
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.dashboard.kpiDemoLoss}
          </p>
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-2 tabular-nums font-mono">
            {formatInr(totalDemoLoss)}
          </p>
          <p className="text-xs text-amber-700 dark:text-amber-400 font-medium mt-2">
            {t.dashboard.demoLabel}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.dashboard.kpiInquiries}
          </p>
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-2 tabular-nums">
            {activeInquiriesCount}{' '}
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
              {t.dashboard.offersUnit}
            </span>
          </p>
          <button
            type="button"
            onClick={() => setActiveSection('marketplace')}
            className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline mt-2 cursor-pointer"
          >
            {t.nav.marketplace} →
          </button>
        </div>
      </section>

      {/* Agricultural Advisories Strip */}
      {visibleAdvisories.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t.advisories.sectionTitle}
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {visibleAdvisories.map((adv) => (
              <div
                key={adv.id}
                className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 space-y-1"
              >
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <span
                    className={
                      adv.priority === 'Urgent'
                        ? 'text-red-700 dark:text-red-400'
                        : adv.priority === 'Alert'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                    }
                  >
                    {adv.priority}
                  </span>{' '}
                  · {adv.crop} · {adv.targetState}
                </p>
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{adv.title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                  {adv.message}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Analytics + Quick Actions Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Crop Loss Bar Chart */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {t.dashboard.chartTitle}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                INR · {t.dashboard.demoLabel}
              </p>
            </div>
          </div>

          {chartData.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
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
                  <Bar dataKey="lossInr" fill="#15803d" radius={[6, 6, 0, 0]} maxBarSize={56} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 flex flex-col items-center justify-center text-center px-4 border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-sm">
                {t.dashboard.chartEmpty}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 mt-4">
                <button
                  type="button"
                  onClick={() => setActiveSection('assessment')}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  {t.actions.newAssessment}
                </button>
                <button
                  type="button"
                  onClick={seedDemoAssessmentsForCurrentUser}
                  className="px-4 py-2 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
                >
                  {t.actions.loadDemoRecords}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Right: Quick Farmer Actions */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-4">
              {t.dashboard.quickActions}
            </h3>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              <button
                type="button"
                onClick={() => setActiveSection('assessment')}
                className="w-full py-3.5 first:pt-0 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg px-2 -mx-2 transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {t.dashboard.quickAssessTitle}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t.dashboard.quickAssessDesc}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('mandi')}
                className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg px-2 -mx-2 transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {t.dashboard.quickMandiTitle}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t.dashboard.quickMandiDesc}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('marketplace')}
                className="w-full py-3.5 last:pb-0 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg px-2 -mx-2 transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {t.dashboard.quickBuyerTitle}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t.dashboard.quickBuyerDesc}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              </button>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              Kisan Card:{' '}
              <span className="font-mono text-slate-800 dark:text-slate-200">
                {profile.kisanCardId || '—'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setActiveSection('profile')}
              className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              {t.profile.tabProfile}
            </button>
          </div>
        </section>
      </div>

      {/* Bottom 2-Column Split: Recent Assessments + Sample Mandi Highlights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Assessments */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {t.dashboard.recentTitle}
            </h3>
            <button
              type="button"
              onClick={() => setActiveSection('profile')}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.dashboard.viewAllHistory}
            </button>
          </div>

          {assessments.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {t.dashboard.recentEmpty}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {assessments.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      <span className="truncate">
                        {getCropDisplayName(item.cropName, language)}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        {t.damageTypes[item.damageType]}
                      </span>
                      {item.demoReviewStatus && (
                        <>
                          <span className="text-slate-400">·</span>
                          <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                            {t.reviewStatusLabels[item.demoReviewStatus]}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                      <span className="font-mono text-slate-700 dark:text-slate-300">
                        {item.id}
                      </span>{' '}
                      · {item.location} · {item.farmAreaAcres}
                      {item.totalFarmAreaAcres ? `/${item.totalFarmAreaAcres}` : ''}{' '}
                      {t.dashboard.acresUnit} · {item.damageDate} · {t.statusLabels[item.status]}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                    <div className="text-left sm:text-right">
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                        {formatInr(item.demoEstimatedLossInr)}
                      </p>
                      <p className="text-xs text-amber-700 dark:text-amber-400 font-medium tabular-nums">
                        {item.demoDamagePercent}% · {t.dashboard.demoLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadAssessmentPdf(item, language, profile)}
                      className="p-2 text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                      title={t.actions.downloadPdf}
                      aria-label={t.actions.downloadPdf}
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Sample Mandi Highlights */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {t.dashboard.mandiHighlights}
            </h3>
            <button
              type="button"
              onClick={() => setActiveSection('mandi')}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.dashboard.viewAllMandi}
            </button>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {regionalMandiHighlights.map((m) => {
              const up = m.change7dPercent >= 0;
              return (
                <div
                  key={m.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {getCropDisplayName(m.crop, language)}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {language === 'hi' ? m.mandiHi : m.mandi} · {m.state}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                      {formatInr(m.modalPrice)}
                    </p>
                    <p
                      className={`text-xs font-medium inline-flex items-center gap-1 tabular-nums ${
                        up
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {up ? (
                        <TrendingUp className="w-3 h-3" />
                      ) : (
                        <TrendingDown className="w-3 h-3" />
                      )}
                      <span>
                        {up ? '+' : ''}
                        {m.change7dPercent}%
                      </span>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Store className="w-3.5 h-3.5 shrink-0" />
            <span>{t.mandi.perQuintal} · {t.dashboard.demoLabel}</span>
          </div>
        </section>
      </div>
    </div>
  );
}
