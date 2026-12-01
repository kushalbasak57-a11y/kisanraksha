import React, { useMemo, useState } from 'react';
import { Info, RotateCcw, Search, TrendingDown, TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { DEMO_MANDI_PRICES, getCropDisplayName } from '../data/demoData';
import { formatInr } from '../lib/estimator';
import { getTranslations } from '../lib/i18n';

type SortOption = 'high' | 'low' | 'trend';

export function MandiView() {
  const { language, theme } = useApp();
  const t = getTranslations(language);

  const [selectedCrop, setSelectedCrop] = useState('ALL');
  const [selectedState, setSelectedState] = useState('ALL');
  const [selectedMandi, setSelectedMandi] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('high');
  const [activeTrendId, setActiveTrendId] = useState<string>(DEMO_MANDI_PRICES[0].id);

  const uniqueCrops = useMemo(
    () => Array.from(new Set(DEMO_MANDI_PRICES.map((m) => m.crop))).sort(),
    [],
  );
  const uniqueStates = useMemo(
    () => Array.from(new Set(DEMO_MANDI_PRICES.map((m) => m.state))).sort(),
    [],
  );
  const uniqueMandis = useMemo(() => {
    const filtered =
      selectedState === 'ALL'
        ? DEMO_MANDI_PRICES
        : DEMO_MANDI_PRICES.filter((m) => m.state === selectedState);
    return Array.from(new Set(filtered.map((m) => m.mandi))).sort();
  }, [selectedState]);

  const filteredPrices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = DEMO_MANDI_PRICES.filter((item) => {
      if (selectedCrop !== 'ALL' && item.crop !== selectedCrop) return false;
      if (selectedState !== 'ALL' && item.state !== selectedState) return false;
      if (selectedMandi !== 'ALL' && item.mandi !== selectedMandi) return false;
      if (q) {
        const hay =
          `${item.crop} ${item.cropHi} ${item.variety} ${item.mandi} ${item.mandiHi} ${item.state}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'low') return a.modalPrice - b.modalPrice;
      if (sortBy === 'trend') return b.change7dPercent - a.change7dPercent;
      return b.modalPrice - a.modalPrice;
    });
  }, [selectedCrop, selectedState, selectedMandi, searchQuery, sortBy]);

  const trendEntry = useMemo(() => {
    return (
      filteredPrices.find((p) => p.id === activeTrendId) ??
      filteredPrices[0] ??
      DEMO_MANDI_PRICES[0]
    );
  }, [filteredPrices, activeTrendId]);

  const avgModal = useMemo(() => {
    if (filteredPrices.length === 0) return 0;
    return Math.round(
      filteredPrices.reduce((sum, item) => sum + item.modalPrice, 0) / filteredPrices.length,
    );
  }, [filteredPrices]);

  const highestEntry = useMemo(() => {
    if (filteredPrices.length === 0) return null;
    return filteredPrices.reduce((best, item) =>
      item.modalPrice > best.modalPrice ? item : best,
    );
  }, [filteredPrices]);

  const resetFilters = () => {
    setSelectedCrop('ALL');
    setSelectedState('ALL');
    setSelectedMandi('ALL');
    setSearchQuery('');
    setSortBy('high');
  };

  const chartGridColor = theme === 'dark' ? '#334155' : '#e2e8f0';
  const chartTickColor = theme === 'dark' ? '#94a3b8' : '#475569';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          {t.mandi.pageTitle}
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{t.mandi.pageSub}</p>
      </div>

      {/* Prominent Demo Data Notice */}
      <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 rounded-xl p-4 flex items-start gap-3">
        <Info className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
        <p className="text-xs sm:text-sm text-amber-950 dark:text-amber-200 leading-relaxed">
          {t.disclaimers.mandiBanner}
        </p>
      </div>

      {/* Filter Bar */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.mandi.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <select
            value={selectedCrop}
            onChange={(e) => setSelectedCrop(e.target.value)}
            aria-label={t.mandi.filterCrop}
            className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value="ALL">{t.mandi.allCrops}</option>
            {uniqueCrops.map((crop) => (
              <option key={crop} value={crop}>
                {getCropDisplayName(crop, language)}
              </option>
            ))}
          </select>

          <select
            value={selectedState}
            onChange={(e) => {
              setSelectedState(e.target.value);
              setSelectedMandi('ALL');
            }}
            aria-label={t.mandi.filterState}
            className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value="ALL">{t.mandi.allStates}</option>
            {uniqueStates.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={selectedMandi}
            onChange={(e) => setSelectedMandi(e.target.value)}
            aria-label={t.mandi.filterMandi}
            className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value="ALL">{t.mandi.allMandis}</option>
            {uniqueMandis.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.mandi.sortBy}:
            </span>
            <div className="inline-flex p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(
                [
                  { id: 'high', label: t.mandi.sortHigh },
                  { id: 'low', label: t.mandi.sortLow },
                  { id: 'trend', label: t.mandi.sortTrend },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortBy(opt.id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    sortBy === opt.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.actions.resetFilters}</span>
          </button>
        </div>
      </section>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.mandi.kpiAvg}
          </p>
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1.5 font-mono tabular-nums">
            {formatInr(avgModal)}{' '}
            <span className="text-xs font-sans font-normal text-slate-500 dark:text-slate-400">
              {t.mandi.perQuintal}
            </span>
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.mandi.kpiTop}
          </p>
          <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1.5 font-mono tabular-nums">
            {highestEntry ? formatInr(highestEntry.modalPrice) : '—'}
          </p>
          {highestEntry && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
              {getCropDisplayName(highestEntry.crop, language)} · {highestEntry.mandi}
            </p>
          )}
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.mandi.kpiMarkets}
          </p>
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1.5 font-mono tabular-nums">
            {filteredPrices.length}
          </p>
          <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
            {t.dashboard.demoLabel}
          </p>
        </div>
      </div>

      {/* 7-Day Sample Price Trend Chart */}
      {trendEntry && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {t.mandi.chartTitle}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {getCropDisplayName(trendEntry.crop, language)} ({trendEntry.variety}) ·{' '}
                {language === 'hi' ? trendEntry.mandiHi : trendEntry.mandi}, {trendEntry.state}
              </p>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={trendEntry.history7d}
                margin={{ top: 8, right: 16, left: 4, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="mandiPriceFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#15803d" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#15803d" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                <XAxis
                  dataKey="day"
                  tick={{ fontSize: 12, fill: chartTickColor }}
                  axisLine={{ stroke: chartGridColor }}
                  tickLine={false}
                />
                <YAxis
                  domain={['dataMin - 80', 'dataMax + 80']}
                  tick={{ fontSize: 11, fill: chartTickColor }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${v}`}
                />
                <Tooltip
                  formatter={(value) => [
                    `${formatInr(Number(value ?? 0))} ${t.mandi.perQuintal}`,
                    'Demo Rate',
                  ]}
                  contentStyle={{
                    borderRadius: '8px',
                    border: `1px solid ${chartGridColor}`,
                    backgroundColor: theme === 'dark' ? '#0f172a' : '#ffffff',
                    color: theme === 'dark' ? '#f8fafc' : '#0f172a',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="price"
                  stroke="#16a34a"
                  strokeWidth={2.5}
                  fill="url(#mandiPriceFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* High-Density Tabular Mandi Price Grid */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {filteredPrices.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-400">{t.mandi.noResults}</p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 bg-slate-900 dark:bg-emerald-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              {t.actions.resetFilters}
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4">{t.mandi.colCrop}</th>
                  <th className="py-3 px-4">{t.mandi.colMandi}</th>
                  <th className="py-3 px-4 text-right">{t.mandi.colMin}</th>
                  <th className="py-3 px-4 text-right">{t.mandi.colModal}</th>
                  <th className="py-3 px-4 text-right">{t.mandi.colMax}</th>
                  <th className="py-3 px-4 text-right">{t.mandi.colChange}</th>
                  <th className="py-3 px-4 text-right">{t.mandi.colArrivals}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filteredPrices.map((row) => {
                  const isSelected = trendEntry?.id === row.id;
                  const up = row.change7dPercent >= 0;
                  return (
                    <tr
                      key={row.id}
                      onClick={() => setActiveTrendId(row.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/35'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {getCropDisplayName(row.crop, language)}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{row.variety}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-800 dark:text-slate-200">
                          {language === 'hi' ? row.mandiHi : row.mandi}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{row.state}</p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {formatInr(row.minPrice)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                        {formatInr(row.modalPrice)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {formatInr(row.maxPrice)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        <span
                          className={`inline-flex items-center justify-end gap-1 font-semibold text-xs ${
                            up
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          {up ? (
                            <TrendingUp className="w-3.5 h-3.5" />
                          ) : (
                            <TrendingDown className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {up ? '+' : ''}
                            {row.change7dPercent}%
                          </span>
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                        {row.arrivalQuintals.toLocaleString('en-IN')} qtl
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
