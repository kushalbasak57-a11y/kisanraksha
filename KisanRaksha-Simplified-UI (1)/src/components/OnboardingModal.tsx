import React, { useState } from 'react';
import { Moon, Sprout, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getCropDisplayName, INDIAN_STATES, MAJOR_CROPS } from '../data/demoData';
import { getTranslations, LANGUAGE_OPTIONS } from '../lib/i18n';
import { BLUEPRINT_LIMITS } from '../types/kisan';

export function OnboardingModal() {
  const {
    firebaseUser,
    language,
    setLanguage,
    theme,
    toggleTheme,
    completeCloudRegistration,
    signOutAll,
  } = useApp();
  const t = getTranslations(language);

  const [fullName, setFullName] = useState(firebaseUser?.displayName || '');
  const [phone, setPhone] = useState('+91 ');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState<string>('Madhya Pradesh');
  const [farmAreaAcres, setFarmAreaAcres] = useState('5');
  const [primaryCrops, setPrimaryCrops] = useState<string[]>(['Wheat', 'Soybean']);
  const [kisanCardId, setKisanCardId] = useState('');
  const [seedSamples, setSeedSamples] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const toggleCrop = (crop: string) => {
    setPrimaryCrops((prev) => {
      if (prev.includes(crop)) {
        return prev.length > 1 ? prev.filter((c) => c !== crop) : prev;
      }
      if (prev.length >= BLUEPRINT_LIMITS.primaryCropsMax) return prev;
      return [...prev, crop];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (fullName.trim().length < BLUEPRINT_LIMITS.fullNameMin) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!BLUEPRINT_LIMITS.phoneRegex.test(phone.trim())) {
      setError('Enter a valid phone number (7–20 digits/characters).');
      return;
    }
    if (village.trim().length < 2 || district.trim().length < 2) {
      setError('Please enter both Village/Tehsil and District.');
      return;
    }
    const areaNum = Number(farmAreaAcres);
    if (!Number.isFinite(areaNum) || areaNum < 0.1 || areaNum > 10000) {
      setError('Farm area must be between 0.1 and 10,000 acres.');
      return;
    }

    setSubmitting(true);
    try {
      await completeCloudRegistration(
        {
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: firebaseUser?.email || '',
          village: village.trim(),
          district: district.trim(),
          state: stateName,
          farmAreaAcres: areaNum,
          primaryCrops,
          preferredLanguage: language,
          kisanCardId: kisanCardId.trim(),
        },
        seedSamples,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save registration.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-2xl w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800 mb-6">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-lg bg-emerald-700 text-white flex items-center justify-center">
              <Sprout className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {t.actions.registerFarmer}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {firebaseUser?.email} · Firestore Cloud Profile
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label={t.theme.toggleLabel}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`px-2 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                    language === opt.code
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t.profile.fullName} *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.fullNameMax}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t.profile.phone} *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.phoneMax}
                placeholder="+91 98260 12345"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t.profile.village} *
              </label>
              <input
                type="text"
                required
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.villageMax}
                placeholder="e.g., Sanwer"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t.profile.district} *
              </label>
              <input
                type="text"
                required
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.districtMax}
                placeholder="e.g., Indore"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600 tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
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
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {getCropDisplayName(crop.name, language)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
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
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 pt-4 cursor-pointer">
              <input
                type="checkbox"
                checked={seedSamples}
                onChange={(e) => setSeedSamples(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-600 text-emerald-700 focus:ring-emerald-600"
              />
              <span>Seed 2 sample demo crop assessments</span>
            </label>
          </div>

          {error && (
            <p className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={signOutAll}
              className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              {t.actions.signOut}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              {submitting ? '...' : t.actions.registerFarmer}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
