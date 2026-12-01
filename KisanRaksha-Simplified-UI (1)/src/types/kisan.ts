export type Language = 'en' | 'hi' | 'mr' | 'pa';

export type ThemeMode = 'light' | 'dark';

export type UserRole = 'farmer' | 'buyer' | 'admin';

export type ActiveSection =
  // Farmer sections
  | 'dashboard'
  | 'assessment'
  | 'mandi'
  | 'marketplace'
  | 'profile'
  // Buyer sections
  | 'buyer-dashboard'
  | 'buyer-listings'
  | 'buyer-inquiries'
  | 'buyer-profile'
  // Admin sections
  | 'admin-dashboard'
  | 'admin-assessments'
  | 'admin-advisories'
  | 'admin-stats';

export type DamageType =
  | 'flood'
  | 'drought'
  | 'hailstorm'
  | 'pest'
  | 'disease'
  | 'unseasonal_rain'
  | 'windstorm';

export type DemoSeverity = 'Low' | 'Moderate' | 'High' | 'Severe';

export type AssessmentStatus = 'draft' | 'submitted' | 'archived';

export type DemoReviewStatus = 'Pending' | 'Under Review' | 'Verified' | 'Rejected';

export type InquiryStatus = 'sent' | 'withdrawn';

export type BuyerResponseStatus = 'Pending' | 'Under Review' | 'Accepted' | 'Rejected';

export type AccountMode = 'server' | 'firebase' | 'demo';

export type AdvisoryPriority = 'Normal' | 'Alert' | 'Urgent';

/**
 * Validation limits synchronized verbatim with firebase-blueprint.json & firestore.rules.
 */
export const BLUEPRINT_LIMITS = {
  idRegex: /^[a-zA-Z0-9_-]+$/,
  phoneRegex: /^[0-9+\-\s]{7,20}$/,
  dateRegex: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  fullNameMin: 2,
  fullNameMax: 80,
  phoneMin: 7,
  phoneMax: 20,
  emailMax: 120,
  passwordMin: 6,
  passwordMax: 72,
  villageMin: 2,
  villageMax: 80,
  districtMin: 2,
  districtMax: 80,
  stateMin: 2,
  stateMax: 60,
  kisanCardMax: 40,
  farmAreaMin: 0.1,
  farmAreaMax: 10000,
  primaryCropsMax: 10,
  cropNameMin: 2,
  cropNameMax: 60,
  locationMin: 2,
  locationMax: 140,
  notesMax: 500,
  reviewNoteMax: 300,
  imageNameMax: 160,
  imagePreviewMax: 200000,
  buyerNameMax: 100,
  businessTypeMax: 60,
  qualityMax: 260,
  paymentTermsMax: 180,
  inquiryMessageMax: 400,
  advisoryTitleMax: 120,
  advisoryMessageMax: 800,
  quantityMax: 50000,
  priceMax: 500000,
} as const;

export interface FarmerProfile {
  uid: string;
  fullName: string;
  phone: string;
  email: string;
  village: string;
  district: string;
  state: string;
  farmAreaAcres: number;
  primaryCrops: string[];
  preferredLanguage: Language;
  kisanCardId: string;
  avatarUrl?: string;
  createdAtIso?: string;
  updatedAtIso?: string;
}

export interface BuyerProfile {
  uid: string;
  businessName: string;
  phone: string;
  businessType: string;
  location: string;
  state: string;
  contactPerson: string;
  preferredLanguage: Language;
  createdAtIso?: string;
  updatedAtIso?: string;
}

export interface AdminProfile {
  uid: string;
  fullName: string;
  email: string;
  departmentLabel: string;
  preferredLanguage: Language;
}

export interface CropAssessment {
  id: string;
  farmerId: string;
  farmerName: string;
  farmerPhone?: string;
  cropName: string;
  location: string;
  state: string;
  /** Affected plot area in acres */
  farmAreaAcres: number;
  /** Total farm area in acres */
  totalFarmAreaAcres?: number;
  damageType: DamageType;
  /** Crop sowing date (YYYY-MM-DD) */
  sowingDate?: string;
  damageDate: string;
  notes: string;
  imageName: string;
  imagePreviewDataUrl: string;
  demoDamagePercent: number;
  demoSeverity: DemoSeverity;
  demoEstimatedLossInr: number;
  demoAffectedAcres: number;
  isDemoEstimate: true;
  status: AssessmentStatus;
  demoReviewStatus?: DemoReviewStatus;
  demoReviewNote?: string;
  reviewedAtIso?: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface BuyerInquiry {
  id: string;
  farmerId: string;
  farmerName?: string;
  farmerLocation?: string;
  buyerId: string;
  ownerBuyerUid?: string;
  buyerName: string;
  cropName: string;
  offeredQuantityQuintals: number;
  expectedPricePerQuintal: number;
  farmerPhone: string;
  message: string;
  status: InquiryStatus;
  buyerResponseStatus?: BuyerResponseStatus;
  buyerResponseNote?: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface MandiPriceEntry {
  id: string;
  crop: string;
  cropHi: string;
  variety: string;
  mandi: string;
  mandiHi: string;
  district: string;
  state: string;
  minPrice: number;
  modalPrice: number;
  maxPrice: number;
  change7dPercent: number;
  arrivalQuintals: number;
  sampleDate: string;
  history7d: { day: string; price: number }[];
}

export interface BuyerListing {
  id: string;
  ownerBuyerUid?: string;
  buyerName: string;
  organizationType: string;
  organizationTypeHi: string;
  location: string;
  state: string;
  requiredCrop: string;
  requiredCropHi: string;
  quantityQuintals: number;
  qualityRequirements: string;
  qualityRequirementsHi: string;
  moistureMaxPercent: number;
  offeredPricePerQuintal: number;
  paymentTerms: string;
  paymentTermsHi: string;
  pickupAvailable: boolean;
  contactPerson: string;
  demoPhoneMasked: string;
  isDemoListing?: boolean;
  status?: 'open' | 'closed';
  createdAtIso?: string;
  updatedAtIso?: string;
}

export interface AgriculturalAdvisory {
  id: string;
  title: string;
  crop: string;
  targetState: string;
  priority: AdvisoryPriority;
  message: string;
  status: 'published' | 'archived';
  createdBy: string;
  isDemoAdvisory: true;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface AdminOverviewStats {
  totalFarmers: number;
  totalBuyers: number;
  totalAssessments: number;
  totalBuyerListings: number;
  openBuyerListings: number;
  totalInquiries: number;
  publishedAdvisories: number;
  reviewCounts: Record<DemoReviewStatus, number>;
  cropBreakdown: { crop: string; count: number; totalLossInr: number }[];
  recentFarmers: {
    uid: string;
    fullName: string;
    phone: string;
    district: string;
    state: string;
    farmAreaAcres: number;
    createdAtIso: string;
  }[];
  recentBuyers: {
    uid: string;
    businessName: string;
    businessType: string;
    location: string;
    state: string;
    phone: string;
    createdAtIso: string;
  }[];
}

export interface DemoAccountPreset {
  id: string;
  passwordHint: string;
  profile: FarmerProfile;
  assessments: CropAssessment[];
  inquiries: BuyerInquiry[];
}
