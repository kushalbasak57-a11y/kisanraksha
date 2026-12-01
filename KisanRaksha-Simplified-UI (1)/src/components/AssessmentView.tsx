import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileJson,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  getCropDisplayName,
  INDIAN_STATES,
  MAJOR_CROPS,
  SAMPLE_ONION_DAMAGE_IMAGE,
  SAMPLE_WHEAT_DAMAGE_IMAGE,
} from '../data/demoData';
import {
  calculateDemoCropEstimate,
  compressImageFileToDataUrl,
  downloadAssessmentJson,
  downloadAssessmentPdf,
  formatInr,
  getDaysBetweenDates,
} from '../lib/estimator';
import { getTranslations } from '../lib/i18n';
import { BLUEPRINT_LIMITS, CropAssessment, DamageType } from '../types/kisan';

const DAMAGE_TYPES: DamageType[] = [
  'hailstorm',
  'flood',
  'unseasonal_rain',
  'drought',
  'pest',
  'disease',
  'windstorm',
];

function formatDateIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTodayIso(): string {
  return formatDateIso(new Date());
}

function getDefaultSowingIso(): string {
  const d = new Date();
  d.setDate(d.getDate() - 60);
  return formatDateIso(d);
}

interface FieldErrors {
  cropName?: string;
  damageType?: string;
  location?: string;
  stateName?: string;
  totalFarmAreaAcres?: string;
  farmAreaAcres?: string;
  sowingDate?: string;
  damageDate?: string;
  image?: string;
}

export function AssessmentView() {
  const { profile, language, createAssessment, setActiveSection } = useApp();
  const t = getTranslations(language);
  const reportSectionRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cropName, setCropName] = useState(profile?.primaryCrops[0] || 'Wheat');
  const [location, setLocation] = useState(
    profile ? `${profile.village}, ${profile.district}` : '',
  );
  const [stateName, setStateName] = useState(profile?.state || 'Madhya Pradesh');
  const [totalFarmAreaAcres, setTotalFarmAreaAcres] = useState(
    String(profile ? profile.farmAreaAcres : 5),
  );
  const [farmAreaAcres, setFarmAreaAcres] = useState(
    String(profile ? Math.min(profile.farmAreaAcres, 3) : 2.5),
  );
  const [damageType, setDamageType] = useState<DamageType>('hailstorm');
  const [sowingDate, setSowingDate] = useState(getDefaultSowingIso());
  const [damageDate, setDamageDate] = useState(getTodayIso());
  const [notes, setNotes] = useState('');
  const [saveStatus, setSaveStatus] = useState<'submitted' | 'draft'>('submitted');

  const [imageName, setImageName] = useState('');
  const [imageSizeLabel, setImageSizeLabel] = useState('');
  const [imagePreviewDataUrl, setImagePreviewDataUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedAssessment, setSavedAssessment] = useState<CropAssessment | null>(null);

  const liveEstimate = useMemo(() => {
    const parsedAffected = Number(farmAreaAcres);
    const parsedTotal = Number(totalFarmAreaAcres);
    return calculateDemoCropEstimate({
      cropName,
      farmAreaAcres: Number.isFinite(parsedAffected) && parsedAffected > 0 ? parsedAffected : 1,
      totalFarmAreaAcres: Number.isFinite(parsedTotal) && parsedTotal > 0 ? parsedTotal : undefined,
      damageType,
      sowingDate,
      damageDate,
      hasPhoto: Boolean(imagePreviewDataUrl),
      notes,
    });
  }, [
    cropName,
    farmAreaAcres,
    totalFarmAreaAcres,
    damageType,
    sowingDate,
    damageDate,
    imagePreviewDataUrl,
    notes,
  ]);

  const clearFieldError = (key: keyof FieldErrors) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    clearFieldError('image');

    const allowedTypes = ['image/jpeg', 'image/png'];
    const lowerName = file.name.toLowerCase();
    const hasValidExt =
      lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg') || lowerName.endsWith('.png');

    if (!allowedTypes.includes(file.type) || !hasValidExt) {
      setFieldErrors((prev) => ({
        ...prev,
        image:
          language === 'hi'
            ? 'कृपया केवल JPG या PNG छवि फ़ाइल अपलोड करें।'
            : 'Please upload a valid JPG or PNG image file only.',
      }));
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFieldErrors((prev) => ({
        ...prev,
        image:
          language === 'hi'
            ? 'फ़ोटो का आकार 5 MB से कम होना चाहिए।'
            : 'Image size must be under 5 MB.',
      }));
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setUploadingImage(true);
    try {
      const compressed = await compressImageFileToDataUrl(file);
      setImageName(file.name.slice(0, BLUEPRINT_LIMITS.imageNameMax));
      const kb = Math.max(1, Math.round(file.size / 1024));
      setImageSizeLabel(kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);
      setImagePreviewDataUrl(compressed);
    } catch {
      setFieldErrors((prev) => ({
        ...prev,
        image:
          language === 'hi'
            ? 'इस फ़ोटो को संसाधित नहीं किया जा सका। कृपया दूसरी JPG या PNG चुनें।'
            : 'Could not process this image file. Please try another JPG or PNG photo.',
      }));
    } finally {
      setUploadingImage(false);
    }
  };

  const removePhoto = () => {
    setImageName('');
    setImageSizeLabel('');
    setImagePreviewDataUrl('');
    clearFieldError('image');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const applySamplePhoto = () => {
    const useOnion = cropName.toLowerCase().includes('onion');
    setImageName(useOnion ? 'sample_onion_waterlogging.jpg' : 'sample_wheat_hailstorm.jpg');
    setImageSizeLabel('Sample JPG');
    setImagePreviewDataUrl(useOnion ? SAMPLE_ONION_DAMAGE_IMAGE : SAMPLE_WHEAT_DAMAGE_IMAGE);
    clearFieldError('image');
    setFormError('');
  };

  const validateAllFields = (): FieldErrors => {
    const errors: FieldErrors = {};
    const todayIso = getTodayIso();

    if (!cropName.trim() || cropName.trim().length < BLUEPRINT_LIMITS.cropNameMin) {
      errors.cropName =
        language === 'hi' ? 'कृपया प्रभावित फसल चुनें।' : 'Please select the affected crop.';
    }
    if (!damageType) {
      errors.damageType =
        language === 'hi' ? 'कृपया क्षति का कारण चुनें।' : 'Please select the cause of crop damage.';
    }
    if (!location.trim() || location.trim().length < BLUEPRINT_LIMITS.locationMin) {
      errors.location =
        language === 'hi'
          ? 'कृपया गाँव, तहसील और जिला दर्ज करें।'
          : 'Please enter Village / Tehsil / District (at least 2 characters).';
    }
    if (!stateName.trim()) {
      errors.stateName =
        language === 'hi' ? 'कृपया राज्य चुनें।' : 'Please select your state.';
    }

    const totalNum = Number(totalFarmAreaAcres);
    if (!totalFarmAreaAcres.trim() || !Number.isFinite(totalNum) || totalNum < 0.1 || totalNum > 10000) {
      errors.totalFarmAreaAcres =
        language === 'hi'
          ? 'कुल खेत क्षेत्रफल 0.1 से 10,000 एकड़ के बीच होना चाहिए।'
          : 'Total farm area must be between 0.1 and 10,000 acres.';
    }

    const affectedNum = Number(farmAreaAcres);
    if (!farmAreaAcres.trim() || !Number.isFinite(affectedNum) || affectedNum < 0.1 || affectedNum > 10000) {
      errors.farmAreaAcres =
        language === 'hi'
          ? 'प्रभावित खेत क्षेत्रफल 0.1 से 10,000 एकड़ के बीच होना चाहिए।'
          : 'Affected plot area must be between 0.1 and 10,000 acres.';
    } else if (Number.isFinite(totalNum) && totalNum >= 0.1 && affectedNum > totalNum) {
      errors.farmAreaAcres =
        language === 'hi'
          ? 'प्रभावित क्षेत्रफल कुल खेत क्षेत्रफल से अधिक नहीं हो सकता।'
          : 'Affected plot area cannot exceed total farm area.';
    }

    if (!sowingDate || !BLUEPRINT_LIMITS.dateRegex.test(sowingDate)) {
      errors.sowingDate =
        language === 'hi'
          ? 'कृपया फसल बुवाई की तिथि चुनें।'
          : 'Please enter a valid crop sowing date.';
    } else if (sowingDate > todayIso) {
      errors.sowingDate =
        language === 'hi'
          ? 'बुवाई की तिथि भविष्य की नहीं हो सकती।'
          : 'Crop sowing date cannot be in the future.';
    }

    if (!damageDate || !BLUEPRINT_LIMITS.dateRegex.test(damageDate)) {
      errors.damageDate =
        language === 'hi'
          ? 'कृपया क्षति की तिथि चुनें।'
          : 'Please enter a valid date of damage.';
    } else if (damageDate > todayIso) {
      errors.damageDate =
        language === 'hi'
          ? 'क्षति की तिथि भविष्य की नहीं हो सकती।'
          : 'Date of damage cannot be in the future.';
    } else if (sowingDate && BLUEPRINT_LIMITS.dateRegex.test(sowingDate) && damageDate < sowingDate) {
      errors.damageDate =
        language === 'hi'
          ? 'क्षति की तिथि फसल बुवाई की तिथि से पहले नहीं हो सकती।'
          : 'Damage date cannot be earlier than the crop sowing date.';
    }

    return errors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const errors = validateAllFields();
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      setFormError(
        language === 'hi'
          ? 'कृपया सबमिट करने से पहले लाल रंग में चिह्नित सभी आवश्यक फ़ील्ड सही से भरें।'
          : 'Please complete or correct all highlighted required fields before submitting.',
      );
      return;
    }

    const totalNum = Number(totalFarmAreaAcres);
    const affectedNum = Number(farmAreaAcres);

    setSaving(true);
    try {
      const created = await createAssessment({
        cropName: cropName.trim(),
        location: location.trim(),
        state: stateName,
        farmAreaAcres: affectedNum,
        totalFarmAreaAcres: totalNum,
        damageType,
        sowingDate,
        damageDate,
        notes: notes.trim(),
        imageName: imageName || 'no_photo_attached',
        imagePreviewDataUrl,
        demoDamagePercent: liveEstimate.demoDamagePercent,
        demoSeverity: liveEstimate.demoSeverity,
        demoEstimatedLossInr: liveEstimate.demoEstimatedLossInr,
        demoAffectedAcres: liveEstimate.demoAffectedAcres,
        status: saveStatus,
      });
      setSavedAssessment(created);
      window.setTimeout(() => {
        reportSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : language === 'hi'
            ? 'आकलन सहेजने में त्रुटि हुई। कृपया पुनः प्रयास करें।'
            : 'Unable to submit assessment. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  const resetForNewAssessment = () => {
    setSavedAssessment(null);
    setNotes('');
    removePhoto();
    setFieldErrors({});
    setFormError('');
  };

  const severityToneClass =
    liveEstimate.demoSeverity === 'Severe'
      ? 'text-red-700 dark:text-red-400'
      : liveEstimate.demoSeverity === 'High'
        ? 'text-amber-700 dark:text-amber-400'
        : 'text-emerald-700 dark:text-emerald-400';

  const savedDaysAfterSowing = savedAssessment
    ? getDaysBetweenDates(savedAssessment.sowingDate, savedAssessment.damageDate)
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          {t.assessment.pageTitle}
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{t.assessment.pageSub}</p>
      </div>

      {/* Explicit Non-AI / Non-Satellite Disclaimer */}
      <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-xl p-4 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
        <p className="text-xs sm:text-sm text-amber-950 dark:text-amber-200 leading-relaxed">
          {t.disclaimers.assessmentBanner}
        </p>
      </div>

      {/* Generated Professional Assessment Report Card (Shown on Submission) */}
      {savedAssessment && (
        <section
          ref={reportSectionRef}
          aria-live="polite"
          className="bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800/70 rounded-2xl overflow-hidden"
        >
          {/* Success Confirmation Strip */}
          <div className="bg-emerald-50 dark:bg-emerald-950/50 border-b border-emerald-200 dark:border-emerald-900/60 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-emerald-950 dark:text-emerald-200">
                  {t.assessment.savedBanner}
                </p>
                <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5 font-mono">
                  Assessment ID: <strong>{savedAssessment.id}</strong> ·{' '}
                  {t.statusLabels[savedAssessment.status]}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => downloadAssessmentPdf(savedAssessment, language, profile)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{t.actions.downloadPdf}</span>
              </button>
              <button
                type="button"
                onClick={() => downloadAssessmentJson(savedAssessment)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <FileJson className="w-4 h-4" />
                <span>{t.actions.downloadJson}</span>
              </button>
            </div>
          </div>

          {/* Full Formatted Professional Report Body */}
          <div className="p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                  {t.dashboard.demoLabel} ·{' '}
                  {language === 'hi'
                    ? 'AI या सैटेलाइट सत्यापित नहीं'
                    : 'Not AI-Verified or Satellite-Verified'}
                </p>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {t.assessment.generatedReportTitle}
                </h3>
              </div>
              <div className="text-left sm:text-right text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  {savedAssessment.id}
                </p>
                <p>{savedAssessment.damageDate}</p>
              </div>
            </div>

            {/* Report Metric Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-slate-900 dark:bg-slate-950 dark:border dark:border-slate-800 text-white rounded-xl p-5">
              <div>
                <p className="text-xs text-slate-300">{t.assessment.damagePercent}</p>
                <p className="text-2xl font-bold text-white font-mono tabular-nums mt-1">
                  {savedAssessment.demoDamagePercent}%
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-300">{t.assessment.severity}</p>
                <p className="text-xl font-bold text-amber-300 mt-1">
                  {t.severityLabels[savedAssessment.demoSeverity]}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-300">{t.assessment.affectedArea}</p>
                <p className="text-xl font-bold text-white font-mono tabular-nums mt-1">
                  {savedAssessment.farmAreaAcres}
                  {savedAssessment.totalFarmAreaAcres
                    ? ` / ${savedAssessment.totalFarmAreaAcres}`
                    : ''}{' '}
                  <span className="text-xs font-sans font-normal text-slate-300">
                    {t.dashboard.acresUnit}
                  </span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-300">{t.assessment.estimatedLoss}</p>
                <p className="text-xl font-bold text-emerald-300 font-mono tabular-nums mt-1">
                  {formatInr(savedAssessment.demoEstimatedLossInr)}
                </p>
              </div>
            </div>

            {/* Farmer + Plot Details + Uploaded Photo Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t.profile.fullName}</p>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    {savedAssessment.farmerName}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t.profile.phone}</p>
                  <p className="font-semibold text-slate-900 dark:text-slate-100 font-mono">
                    {savedAssessment.farmerPhone || profile?.phone || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.assessment.cropLabel}
                  </p>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    {getCropDisplayName(savedAssessment.cropName, language)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.assessment.damageTypeLabel}
                  </p>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    {t.damageTypes[savedAssessment.damageType]}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.assessment.locationLabel}
                  </p>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    {savedAssessment.location}, {savedAssessment.state}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.assessment.totalFarmAreaLabel}
                  </p>
                  <p className="font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                    {savedAssessment.totalFarmAreaAcres ?? savedAssessment.farmAreaAcres}{' '}
                    {t.dashboard.acresUnit}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.assessment.sowingDateLabel}
                  </p>
                  <p className="font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                    {savedAssessment.sowingDate || '—'}
                    {savedDaysAfterSowing !== null ? ` (${savedDaysAfterSowing}d)` : ''}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.assessment.damageDateLabel}
                  </p>
                  <p className="font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                    {savedAssessment.damageDate}
                  </p>
                </div>
                <div className="sm:col-span-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.assessment.notesLabel}
                  </p>
                  <p className="text-sm text-slate-700 dark:text-slate-300 mt-0.5">
                    {savedAssessment.notes ||
                      (language === 'hi'
                        ? 'कोई अतिरिक्त अवलोकन दर्ज नहीं।'
                        : 'No additional field observations recorded.')}
                  </p>
                </div>
              </div>

              <div className="lg:col-span-5">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
                  {t.assessment.photoLabel}
                </p>
                {savedAssessment.imagePreviewDataUrl ? (
                  <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    <img
                      src={savedAssessment.imagePreviewDataUrl}
                      alt={`${savedAssessment.cropName} damage evidence`}
                      referrerPolicy="no-referrer"
                      className="w-full h-48 object-cover"
                    />
                    <p className="px-3 py-2 text-xs text-slate-600 dark:text-slate-300 truncate border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                      {savedAssessment.imageName}
                    </p>
                  </div>
                ) : (
                  <div className="h-48 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 px-4 text-center">
                    {language === 'hi'
                      ? 'इस रिपोर्ट के साथ कोई खेत फ़ोटो संलग्न नहीं की गई।'
                      : 'No field photograph was attached to this report.'}
                  </div>
                )}
              </div>
            </div>

            {/* Report Footer Actions */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={resetForNewAssessment}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.assessment.newAnother}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('profile')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 hover:underline cursor-pointer"
              >
                <span>{t.assessment.viewInHistory}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 2-Column Form + Live Rule-Based Demo Estimate Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Validated Input Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {t.assessment.formTitle}
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {language === 'hi' ? '* आवश्यक फ़ील्ड' : '* Required fields'}
            </span>
          </div>

          {formError && (
            <div
              role="alert"
              className="text-xs sm:text-sm font-medium text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-4 py-3 flex items-start gap-2.5"
            >
              <AlertTriangle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {/* Field Photo Upload (JPG & PNG) */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.assessment.photoLabel} (JPG / PNG)
              </label>
              <button
                type="button"
                onClick={applySamplePhoto}
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                {t.actions.loadSamplePhoto}
              </button>
            </div>

            {imagePreviewDataUrl ? (
              <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                <img
                  src={imagePreviewDataUrl}
                  alt="Uploaded crop field damage preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-52 object-cover"
                />
                <div className="px-3.5 py-2.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
                    {t.assessment.photoSelected}:{' '}
                    <strong className="text-slate-900 dark:text-slate-100">{imageName}</strong>
                    {imageSizeLabel ? ` (${imageSizeLabel})` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={removePhoto}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-red-700 dark:text-red-400 hover:text-red-800 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-md transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{language === 'hi' ? 'फ़ोटो हटाएं' : 'Remove Photo'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <label
                className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors bg-slate-50/70 dark:bg-slate-800/50 ${
                  fieldErrors.image
                    ? 'border-red-400 hover:border-red-500'
                    : 'border-slate-300 dark:border-slate-700 hover:border-emerald-600 dark:hover:border-emerald-500'
                }`}
              >
                <ImagePlus className="w-7 h-7 text-slate-400 mb-2" />
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {uploadingImage
                    ? language === 'hi'
                      ? 'फ़ोटो तैयार की जा रही है...'
                      : 'Processing photo...'
                    : language === 'hi'
                      ? 'JPG या PNG खेत की फ़ोटो अपलोड करें'
                      : 'Click to upload JPG or PNG field photo'}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {t.assessment.photoHint}
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            )}
            {fieldErrors.image && (
              <p className="text-xs font-medium text-red-700 dark:text-red-400 mt-1.5">
                {fieldErrors.image}
              </p>
            )}
          </div>

          {/* Crop & Damage Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="assessment-crop"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.assessment.cropLabel} *
              </label>
              <select
                id="assessment-crop"
                value={cropName}
                onChange={(e) => {
                  setCropName(e.target.value);
                  clearFieldError('cropName');
                }}
                aria-invalid={Boolean(fieldErrors.cropName)}
                className={`w-full px-3.5 py-2.5 text-sm border rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
                  fieldErrors.cropName
                    ? 'border-red-500'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                {MAJOR_CROPS.map((c) => (
                  <option key={c.name} value={c.name}>
                    {language !== 'en'
                      ? `${getCropDisplayName(c.name, language)} (${c.name})`
                      : c.name}
                  </option>
                ))}
              </select>
              {fieldErrors.cropName && (
                <p className="text-xs text-red-700 dark:text-red-400 mt-1">
                  {fieldErrors.cropName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="assessment-damage-type"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.assessment.damageTypeLabel} *
              </label>
              <select
                id="assessment-damage-type"
                value={damageType}
                onChange={(e) => {
                  setDamageType(e.target.value as DamageType);
                  clearFieldError('damageType');
                }}
                aria-invalid={Boolean(fieldErrors.damageType)}
                className={`w-full px-3.5 py-2.5 text-sm border rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
                  fieldErrors.damageType
                    ? 'border-red-500'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                {DAMAGE_TYPES.map((dt) => (
                  <option key={dt} value={dt}>
                    {t.damageTypes[dt]}
                  </option>
                ))}
              </select>
              {fieldErrors.damageType && (
                <p className="text-xs text-red-700 dark:text-red-400 mt-1">
                  {fieldErrors.damageType}
                </p>
              )}
            </div>
          </div>

          {/* Location & State */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="assessment-location"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.assessment.locationLabel} *
              </label>
              <input
                id="assessment-location"
                type="text"
                value={location}
                onChange={(e) => {
                  setLocation(e.target.value);
                  clearFieldError('location');
                }}
                maxLength={BLUEPRINT_LIMITS.locationMax}
                placeholder={t.assessment.locationPlaceholder}
                aria-invalid={Boolean(fieldErrors.location)}
                className={`w-full px-3.5 py-2.5 text-sm border rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
                  fieldErrors.location
                    ? 'border-red-500'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {fieldErrors.location && (
                <p className="text-xs text-red-700 dark:text-red-400 mt-1">
                  {fieldErrors.location}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="assessment-state"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.assessment.stateLabel} *
              </label>
              <select
                id="assessment-state"
                value={stateName}
                onChange={(e) => {
                  setStateName(e.target.value);
                  clearFieldError('stateName');
                }}
                aria-invalid={Boolean(fieldErrors.stateName)}
                className={`w-full px-3.5 py-2.5 text-sm border rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
                  fieldErrors.stateName
                    ? 'border-red-500'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              {fieldErrors.stateName && (
                <p className="text-xs text-red-700 dark:text-red-400 mt-1">
                  {fieldErrors.stateName}
                </p>
              )}
            </div>
          </div>

          {/* Total Farm Area & Affected Plot Area (Acres) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="assessment-total-area"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.assessment.totalFarmAreaLabel} *
              </label>
              <input
                id="assessment-total-area"
                type="number"
                step="0.1"
                min="0.1"
                max="10000"
                value={totalFarmAreaAcres}
                onChange={(e) => {
                  setTotalFarmAreaAcres(e.target.value);
                  clearFieldError('totalFarmAreaAcres');
                  clearFieldError('farmAreaAcres');
                }}
                aria-invalid={Boolean(fieldErrors.totalFarmAreaAcres)}
                className={`w-full px-3.5 py-2.5 text-sm border rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600 tabular-nums font-mono ${
                  fieldErrors.totalFarmAreaAcres
                    ? 'border-red-500'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {fieldErrors.totalFarmAreaAcres && (
                <p className="text-xs text-red-700 dark:text-red-400 mt-1">
                  {fieldErrors.totalFarmAreaAcres}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="assessment-affected-area"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.assessment.areaLabel} *
              </label>
              <input
                id="assessment-affected-area"
                type="number"
                step="0.1"
                min="0.1"
                max="10000"
                value={farmAreaAcres}
                onChange={(e) => {
                  setFarmAreaAcres(e.target.value);
                  clearFieldError('farmAreaAcres');
                }}
                aria-invalid={Boolean(fieldErrors.farmAreaAcres)}
                className={`w-full px-3.5 py-2.5 text-sm border rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600 tabular-nums font-mono ${
                  fieldErrors.farmAreaAcres
                    ? 'border-red-500'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {fieldErrors.farmAreaAcres && (
                <p className="text-xs text-red-700 dark:text-red-400 mt-1">
                  {fieldErrors.farmAreaAcres}
                </p>
              )}
            </div>
          </div>

          {/* Crop Sowing Date & Damage Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="assessment-sowing-date"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.assessment.sowingDateLabel} *
              </label>
              <input
                id="assessment-sowing-date"
                type="date"
                max={getTodayIso()}
                value={sowingDate}
                onChange={(e) => {
                  setSowingDate(e.target.value);
                  clearFieldError('sowingDate');
                  clearFieldError('damageDate');
                }}
                aria-invalid={Boolean(fieldErrors.sowingDate)}
                className={`w-full px-3.5 py-2.5 text-sm border rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono ${
                  fieldErrors.sowingDate
                    ? 'border-red-500'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {fieldErrors.sowingDate && (
                <p className="text-xs text-red-700 dark:text-red-400 mt-1">
                  {fieldErrors.sowingDate}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="assessment-damage-date"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.assessment.damageDateLabel} *
              </label>
              <input
                id="assessment-damage-date"
                type="date"
                max={getTodayIso()}
                value={damageDate}
                onChange={(e) => {
                  setDamageDate(e.target.value);
                  clearFieldError('damageDate');
                }}
                aria-invalid={Boolean(fieldErrors.damageDate)}
                className={`w-full px-3.5 py-2.5 text-sm border rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono ${
                  fieldErrors.damageDate
                    ? 'border-red-500'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {fieldErrors.damageDate && (
                <p className="text-xs text-red-700 dark:text-red-400 mt-1">
                  {fieldErrors.damageDate}
                </p>
              )}
            </div>
          </div>

          {/* Notes */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="assessment-notes"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {t.assessment.notesLabel}
              </label>
              <span className="text-xs text-slate-400 tabular-nums">
                {notes.length}/{BLUEPRINT_LIMITS.notesMax}
              </span>
            </div>
            <textarea
              id="assessment-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value.slice(0, BLUEPRINT_LIMITS.notesMax))}
              placeholder={t.assessment.notesPlaceholder}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          {/* Save Status Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {t.assessment.statusLabel}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSaveStatus('submitted')}
                className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  saveStatus === 'submitted'
                    ? 'bg-slate-900 dark:bg-emerald-700 text-white border-slate-900 dark:border-emerald-700'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                {t.assessment.statusSubmitted}
              </button>
              <button
                type="button"
                onClick={() => setSaveStatus('draft')}
                className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  saveStatus === 'draft'
                    ? 'bg-slate-900 dark:bg-emerald-700 text-white border-slate-900 dark:border-emerald-700'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                {t.assessment.statusDraft}
              </button>
            </div>
          </div>

          {/* Submit Assessment Button with Loading Feedback */}
          <button
            type="submit"
            disabled={saving || uploadingImage}
            className="w-full py-3 px-5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-65 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{saving ? t.assessment.submitting : t.assessment.calculateAndSave}</span>
          </button>
        </form>

        {/* Right: Transparent Live Rule-Based Demo Estimate Preview */}
        <aside className="lg:col-span-5 space-y-5">
          <div className="bg-slate-900 dark:bg-slate-950 dark:border dark:border-slate-800 text-white rounded-xl p-6 space-y-5">
            <div className="pb-4 border-b border-slate-800">
              <p className="text-xs font-semibold text-amber-300">
                {t.dashboard.demoLabel} ·{' '}
                {language === 'hi'
                  ? 'सैटेलाइट/AI सत्यापित नहीं'
                  : 'Not AI-Verified or Satellite-Verified'}
              </p>
              <h3 className="text-base font-bold text-white mt-1">
                {t.assessment.previewTitle}
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-slate-800/80 rounded-lg p-3.5">
                <p className="text-xs text-slate-300">{t.assessment.damagePercent}</p>
                <p className="text-2xl font-bold text-white mt-1 font-mono tabular-nums">
                  {liveEstimate.demoDamagePercent}%
                </p>
              </div>
              <div className="bg-slate-800/80 rounded-lg p-3.5">
                <p className="text-xs text-slate-300">{t.assessment.severity}</p>
                <p
                  className={`text-xl font-bold mt-1.5 ${
                    liveEstimate.demoSeverity === 'Severe'
                      ? 'text-red-400'
                      : liveEstimate.demoSeverity === 'High'
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                  }`}
                >
                  {t.severityLabels[liveEstimate.demoSeverity]}
                </p>
              </div>
              <div className="bg-slate-800/80 rounded-lg p-3.5">
                <p className="text-xs text-slate-300">{t.assessment.affectedArea}</p>
                <p className="text-xl font-bold text-white mt-1 font-mono tabular-nums">
                  {Number(farmAreaAcres) > 0 ? Number(farmAreaAcres) : 0}{' '}
                  <span className="text-xs font-sans font-normal text-slate-300">
                    {t.dashboard.acresUnit}
                  </span>
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                  {liveEstimate.shareOfFarmPercent}%{' '}
                  {language === 'hi' ? 'कुल खेत का' : 'of total farm'}
                </p>
              </div>
              <div className="bg-slate-800/80 rounded-lg p-3.5">
                <p className="text-xs text-slate-300">{t.assessment.estimatedLoss}</p>
                <p className="text-xl font-bold text-emerald-300 mt-1 font-mono tabular-nums">
                  {formatInr(liveEstimate.demoEstimatedLossInr)}
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-300 leading-relaxed pt-3 border-t border-slate-800 space-y-1.5">
              <p className="font-semibold text-white">{t.assessment.methodologyTitle}</p>
              <p>{t.assessment.methodologyDesc}</p>
              <p className="font-mono text-slate-400 tabular-nums pt-1">
                Stage: {liveEstimate.cropStageLabel}
                {liveEstimate.daysAfterSowing !== null
                  ? ` (${liveEstimate.daysAfterSowing}d)`
                  : ''}{' '}
                · Yield: {liveEstimate.referenceYieldPerAcre} qtl/ac · Rate:{' '}
                {formatInr(liveEstimate.referenceRatePerQuintal)}/qtl
              </p>
            </div>
          </div>

          {/* Practical Farmer Checklist */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t.assessment.checklistTitle}
            </h4>
            <ol className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 list-decimal pl-4 leading-relaxed">
              <li>{t.assessment.checklist1}</li>
              <li>{t.assessment.checklist2}</li>
              <li>{t.assessment.checklist3}</li>
            </ol>
            <p
              className={`text-xs font-semibold pt-2 border-t border-slate-100 dark:border-slate-800 ${severityToneClass}`}
            >
              {language === 'hi'
                ? `अनुमानित स्तर: ${t.severityLabels[liveEstimate.demoSeverity]} (${liveEstimate.demoDamagePercent}%) — आधिकारिक सर्वेक्षण आवश्यक`
                : `Indicative Band: ${t.severityLabels[liveEstimate.demoSeverity]} (${liveEstimate.demoDamagePercent}%) — Official ground survey required`}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
