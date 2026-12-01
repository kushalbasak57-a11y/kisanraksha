import { jsPDF } from 'jspdf';
import { MAJOR_CROPS } from '../data/demoData';
import {
  CropAssessment,
  DamageType,
  DemoSeverity,
  FarmerProfile,
  Language,
} from '../types/kisan';

const DAMAGE_BASE_FACTORS: Record<DamageType, number> = {
  flood: 0.62,
  drought: 0.54,
  hailstorm: 0.58,
  pest: 0.36,
  disease: 0.34,
  unseasonal_rain: 0.44,
  windstorm: 0.48,
};

export interface DemoEstimateResult {
  demoDamagePercent: number;
  demoSeverity: DemoSeverity;
  demoEstimatedLossInr: number;
  demoAffectedAcres: number;
  referenceYieldPerAcre: number;
  referenceRatePerQuintal: number;
  daysAfterSowing: number | null;
  cropStageLabel: string;
  shareOfFarmPercent: number;
}

/**
 * Generates a unique, Firestore-safe Assessment ID (e.g., KR-20261124-A7F3C2).
 */
export function generateUniqueAssessmentId(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()
      : Math.random().toString(36).slice(2, 8).toUpperCase();
  return `KR-${y}${m}${d}-${randomPart}`;
}

/**
 * Computes days elapsed between crop sowing date and damage date.
 */
export function getDaysBetweenDates(sowingDate?: string, damageDate?: string): number | null {
  if (!sowingDate || !damageDate) return null;
  const s = new Date(`${sowingDate}T00:00:00`);
  const d = new Date(`${damageDate}T00:00:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(d.getTime())) return null;
  const diffDays = Math.round((d.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 ? diffDays : null;
}

/**
 * Deterministic, transparent rule-based DEMO estimator.
 * Clearly labelled as demonstration-only (not AI-verified or satellite-verified).
 */
export function calculateDemoCropEstimate(params: {
  cropName: string;
  farmAreaAcres: number;
  totalFarmAreaAcres?: number;
  damageType: DamageType;
  sowingDate?: string;
  damageDate?: string;
  hasPhoto: boolean;
  notes: string;
}): DemoEstimateResult {
  const safeAffectedPlot = Number.isFinite(params.farmAreaAcres)
    ? Math.max(0.1, Math.min(10000, params.farmAreaAcres))
    : 1;

  const safeTotalFarm =
    params.totalFarmAreaAcres && Number.isFinite(params.totalFarmAreaAcres)
      ? Math.max(safeAffectedPlot, Math.min(10000, params.totalFarmAreaAcres))
      : safeAffectedPlot;

  const cropRef = MAJOR_CROPS.find(
    (c) => c.name.toLowerCase() === params.cropName.toLowerCase(),
  ) ?? {
    name: params.cropName,
    nameHi: params.cropName,
    avgYieldQuintalsPerAcre: 14,
    referenceRateInrPerQuintal: 2800,
  };

  let factor = DAMAGE_BASE_FACTORS[params.damageType] ?? 0.4;

  // Transparent growth-stage rule from sowing date -> damage date
  const daysAfterSowing = getDaysBetweenDates(params.sowingDate, params.damageDate);
  let cropStageLabel = 'Mid-Season';
  if (daysAfterSowing !== null) {
    if (daysAfterSowing < 25) {
      cropStageLabel = 'Seedling / Early Stage';
      factor = Math.max(0.15, factor - 0.05);
    } else if (daysAfterSowing <= 70) {
      cropStageLabel = 'Vegetative / Flowering Stage';
      factor = Math.min(0.88, factor + 0.04);
    } else {
      cropStageLabel = 'Maturity / Pre-Harvest Stage';
      factor = Math.min(0.92, factor + 0.07);
    }
  }

  // Deterministic adjustment from explicit keywords in farmer's field notes
  const lowerNotes = params.notes.toLowerCase();
  if (
    lowerNotes.includes('severe') ||
    lowerNotes.includes('complete') ||
    lowerNotes.includes('rot') ||
    lowerNotes.includes('lodg') ||
    lowerNotes.includes('गंभीर') ||
    lowerNotes.includes('पूरा')
  ) {
    factor = Math.min(0.92, factor + 0.06);
  } else if (
    lowerNotes.includes('minor') ||
    lowerNotes.includes('partial') ||
    lowerNotes.includes('हल्का')
  ) {
    factor = Math.max(0.15, factor - 0.07);
  }

  const demoDamagePercent = Math.round(factor * 100);
  const demoAffectedAcres = Number((safeAffectedPlot * factor).toFixed(2));
  const grossPlotValue =
    safeAffectedPlot * cropRef.avgYieldQuintalsPerAcre * cropRef.referenceRateInrPerQuintal;
  const demoEstimatedLossInr = Math.round(grossPlotValue * factor);
  const shareOfFarmPercent = Math.min(
    100,
    Math.round((safeAffectedPlot / safeTotalFarm) * 100),
  );

  let demoSeverity: DemoSeverity = 'Low';
  if (demoDamagePercent >= 65) {
    demoSeverity = 'Severe';
  } else if (demoDamagePercent >= 48) {
    demoSeverity = 'High';
  } else if (demoDamagePercent >= 30) {
    demoSeverity = 'Moderate';
  }

  return {
    demoDamagePercent,
    demoSeverity,
    demoEstimatedLossInr,
    demoAffectedAcres,
    referenceYieldPerAcre: cropRef.avgYieldQuintalsPerAcre,
    referenceRatePerQuintal: cropRef.referenceRateInrPerQuintal,
    daysAfterSowing,
    cropStageLabel,
    shareOfFarmPercent,
  };
}

/**
 * Compresses an uploaded JPG/PNG field photo client-side to a compact JPEG data URL (< 150KB)
 * so it remains well below Firestore's 200KB field bound and 1MB document limit.
 */
export function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Unable to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxDim = 640;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.72;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 165000 && quality > 0.3) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Generates and triggers an instant browser download of a formatted PDF
 * Crop Loss Assessment Report stamped clearly as a RULE-BASED DEMO ESTIMATE.
 */
export function downloadAssessmentPdf(
  assessment: CropAssessment,
  lang: Language = 'en',
  farmerProfile?: FarmerProfile | null,
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  let y = 44;

  // Header band (Dark Navy)
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 88, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('KisanRaksha', margin, 38);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text('CROP LOSS ASSESSMENT REPORT — RULE-BASED DEMO ESTIMATE', margin, 58);

  doc.setFontSize(9);
  doc.setTextColor(134, 239, 172);
  doc.text(`Assessment ID: ${assessment.id}`, pageWidth - margin, 38, { align: 'right' });
  doc.text(
    `Generated: ${new Date().toLocaleDateString('en-IN')} (${lang.toUpperCase()})`,
    pageWidth - margin,
    54,
    { align: 'right' },
  );

  y = 108;

  // Prominent Non-AI / Non-Satellite Disclaimer Box
  doc.setFillColor(254, 243, 199);
  doc.setDrawColor(217, 119, 6);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 56, 4, 4, 'FD');
  doc.setTextColor(146, 64, 14);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('DISCLAIMER — RULE-BASED DEMO ESTIMATE (NOT AI OR SATELLITE VERIFIED)', margin + 12, y + 18);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    'This report is a transparent rule-based demonstration estimate generated from farmer-entered details and reference crop benchmarks. KisanRaksha does NOT perform AI image diagnostics or satellite verification. Official compensation claims require physical survey verification by authorized agriculture or PMFBY officials.',
    margin + 12,
    y + 32,
    { maxWidth: pageWidth - margin * 2 - 24 },
  );

  y += 74;

  // Section 1: Farmer & Plot Information
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('1. Farmer & Field Details', margin, y);
  y += 9;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  const totalFarmText = assessment.totalFarmAreaAcres
    ? `${assessment.totalFarmAreaAcres} Acres`
    : farmerProfile?.farmAreaAcres
      ? `${farmerProfile.farmAreaAcres} Acres`
      : 'Not specified';

  const detailRows: [string, string][] = [
    ['Assessment ID', assessment.id],
    ['Farmer Name', assessment.farmerName],
    ['Contact / Kisan ID', `${farmerProfile?.phone || assessment.farmerPhone || 'On file'}${farmerProfile?.kisanCardId ? ` | ${farmerProfile.kisanCardId}` : ''}`],
    ['Location', `${assessment.location}, ${assessment.state}`],
    ['Crop Name', assessment.cropName],
    ['Total Farm Area', totalFarmText],
    ['Affected Plot Area', `${assessment.farmAreaAcres} Acres`],
    ['Crop Sowing Date', assessment.sowingDate || 'Not recorded'],
    ['Date of Damage', assessment.damageDate],
    ['Cause of Damage', assessment.damageType.replace('_', ' ').toUpperCase()],
    ['Record Status', `${assessment.status.toUpperCase()} (Demo Review: ${assessment.demoReviewStatus || 'Pending'})`],
    ['Uploaded Photo File', assessment.imageName || 'None attached'],
  ];

  doc.setFontSize(9.5);
  for (const [label, value] of detailRows) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(label, margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(String(value), margin + 155, y);
    y += 17;
  }

  y += 10;

  // Section 2: Demo Estimate Summary Box
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('2. Rule-Based Demo Damage Estimate', margin, y);
  y += 9;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 14;

  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(22, 163, 74);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 70, 4, 4, 'FD');

  const colW = (pageWidth - margin * 2) / 4;
  const metrics = [
    { label: 'Demo Damage %', value: `${assessment.demoDamagePercent}%` },
    { label: 'Demo Severity', value: assessment.demoSeverity },
    { label: 'Affected Plot', value: `${assessment.farmAreaAcres} Acres` },
    {
      label: 'Demo Est. Loss (INR)',
      value: `Rs. ${assessment.demoEstimatedLossInr.toLocaleString('en-IN')}`,
    },
  ];

  metrics.forEach((m, idx) => {
    const x = margin + 12 + idx * colW;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(21, 128, 61);
    doc.text(m.label, x, y + 22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(15, 23, 42);
    doc.text(m.value, x, y + 46);
  });

  y += 88;

  // Section 3: Field Observations
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text('3. Farmer Field Observations', margin, y);
  y += 9;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  const obsText = assessment.notes.trim() || 'No additional field observations recorded.';
  const splitObs = doc.splitTextToSize(obsText, pageWidth - margin * 2);
  doc.text(splitObs, margin, y);
  y += splitObs.length * 13 + 16;

  // Section 4: Uploaded Photo Thumbnail (Data URL JPG/PNG)
  if (
    assessment.imagePreviewDataUrl &&
    assessment.imagePreviewDataUrl.startsWith('data:image/') &&
    y < 645
  ) {
    try {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text('4. Uploaded Field Photo', margin, y);
      y += 10;
      const format = assessment.imagePreviewDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
      doc.addImage(assessment.imagePreviewDataUrl, format, margin, y, 190, 122);
      y += 136;
    } catch {
      // Gracefully skip image embed if unsupported
    }
  }

  // Footer
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, 792, pageWidth - margin, 792);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Generated by KisanRaksha · Assessment ID ${assessment.id} · Rule-Based Demo Estimate — Not AI or Satellite Verified`,
    margin,
    808,
  );

  doc.save(`KisanRaksha-Assessment-${assessment.id}.pdf`);
}

export function downloadAssessmentJson(assessment: CropAssessment) {
  const payload = {
    disclaimer:
      'RULE-BASED DEMO ESTIMATE ONLY. Not AI-verified or satellite-verified. For demonstration and personal record preparation.',
    exportedAt: new Date().toISOString(),
    assessment: {
      ...assessment,
      imagePreviewDataUrl: assessment.imagePreviewDataUrl ? '[embedded-preview-omitted-in-json]' : '',
    },
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `KisanRaksha-Assessment-${assessment.id}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
