import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  DEMO_FARMER_ACCOUNTS,
  HERO_FARMLAND_IMAGE,
  SAMPLE_WHEAT_DAMAGE_IMAGE,
} from '../data/demoData';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGooglePopup,
  signOutFirebase,
} from '../lib/firebase';
import { generateUniqueAssessmentId } from '../lib/estimator';
import {
  AccountMode,
  ActiveSection,
  AdminOverviewStats,
  AdminProfile,
  AdvisoryPriority,
  AgriculturalAdvisory,
  AssessmentStatus,
  BLUEPRINT_LIMITS,
  BuyerInquiry,
  BuyerListing,
  BuyerProfile,
  BuyerResponseStatus,
  CropAssessment,
  DemoReviewStatus,
  FarmerProfile,
  Language,
  ThemeMode,
  UserRole,
} from '../types/kisan';

const STORAGE_LOCAL_ACCOUNTS = 'kisanraksha_local_accounts_v1';
const STORAGE_ACTIVE_DEMO_ID = 'kisanraksha_active_demo_id_v1';
const STORAGE_LANG = 'kisanraksha_lang_v1';
const STORAGE_THEME = 'kisanraksha_theme_v1';

const ROLE_ALLOWED_SECTIONS: Record<UserRole, ActiveSection[]> = {
  farmer: ['dashboard', 'assessment', 'mandi', 'marketplace', 'profile'],
  buyer: ['buyer-dashboard', 'buyer-listings', 'buyer-inquiries', 'mandi', 'buyer-profile'],
  admin: ['admin-dashboard', 'admin-assessments', 'admin-advisories', 'admin-stats'],
};

const ROLE_DEFAULT_SECTION: Record<UserRole, ActiveSection> = {
  farmer: 'dashboard',
  buyer: 'buyer-dashboard',
  admin: 'admin-dashboard',
};

interface LocalAccountRecord {
  pin: string;
  profile: FarmerProfile;
  assessments: CropAssessment[];
  inquiries: BuyerInquiry[];
}

export interface NewAssessmentPayload {
  cropName: string;
  location: string;
  state: string;
  farmAreaAcres: number;
  totalFarmAreaAcres: number;
  damageType: CropAssessment['damageType'];
  sowingDate: string;
  damageDate: string;
  notes: string;
  imageName: string;
  imagePreviewDataUrl: string;
  demoDamagePercent: number;
  demoSeverity: CropAssessment['demoSeverity'];
  demoEstimatedLossInr: number;
  demoAffectedAcres: number;
  status: 'draft' | 'submitted';
}

export interface NewInquiryPayload {
  buyerId: string;
  buyerName: string;
  cropName: string;
  offeredQuantityQuintals: number;
  expectedPricePerQuintal: number;
  farmerPhone: string;
  message: string;
}

export interface ProfileFormValues {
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
}

export interface BuyerRegistrationPayload {
  businessName: string;
  phone: string;
  password: string;
  businessType: string;
  location: string;
  state: string;
  contactPerson: string;
  preferredLanguage: Language;
}

export interface BuyerProfileUpdatePayload {
  businessName: string;
  phone: string;
  businessType: string;
  location: string;
  state: string;
  contactPerson: string;
  preferredLanguage: Language;
}

export interface BuyerListingPayload {
  requiredCrop: string;
  quantityQuintals: number;
  offeredPricePerQuintal: number;
  qualityRequirements: string;
  moistureMaxPercent: number;
  paymentTerms: string;
  location: string;
  state: string;
  pickupAvailable: boolean;
  status: 'open' | 'closed';
}

export interface AdvisoryPayload {
  title: string;
  crop: string;
  targetState: string;
  priority: AdvisoryPriority;
  message: string;
  status: 'published' | 'archived';
}

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'error';
}

interface AppContextValue {
  authLoading: boolean;
  firebaseUser: User | null;
  needsOnboarding: boolean;
  role: UserRole | null;
  accountMode: AccountMode | null;
  profile: FarmerProfile | null;
  buyerProfile: BuyerProfile | null;
  adminProfile: AdminProfile | null;
  adminAuthStatus: { configuredViaEnv: boolean; claimed: boolean } | null;
  assessments: CropAssessment[];
  inquiries: BuyerInquiry[];
  marketplaceListings: BuyerListing[];
  advisories: AgriculturalAdvisory[];
  buyerListings: BuyerListing[];
  buyerInquiries: BuyerInquiry[];
  adminOverview: AdminOverviewStats | null;
  adminAssessments: CropAssessment[];
  adminAdvisories: AgriculturalAdvisory[];
  language: Language;
  theme: ThemeMode;
  activeSection: ActiveSection;
  toast: ToastMessage | null;
  setActiveSection: (section: ActiveSection) => void;
  setLanguage: (lang: Language) => void;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  showToast: (text: string, tone?: 'success' | 'info' | 'error') => void;
  signInWithGoogle: () => Promise<void>;
  openDemoPreset: (presetId: string) => void;
  registerFarmerServer: (
    values: ProfileFormValues & { password: string; seedSamples: boolean },
  ) => Promise<{ ok: boolean; error?: string }>;
  loginFarmerServer: (phone: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  registerBuyer: (payload: BuyerRegistrationPayload) => Promise<{ ok: boolean; error?: string }>;
  loginBuyer: (phone: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  bootstrapAdmin: (payload: {
    fullName: string;
    email: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  loginAdmin: (password: string) => Promise<{ ok: boolean; error?: string }>;
  completeCloudRegistration: (values: ProfileFormValues, seedSamples: boolean) => Promise<void>;
  updateFarmerProfile: (values: ProfileFormValues) => Promise<void>;
  createAssessment: (payload: NewAssessmentPayload) => Promise<CropAssessment>;
  updateAssessmentStatus: (
    assessmentId: string,
    nextStatus: AssessmentStatus,
    notes?: string,
  ) => Promise<void>;
  deleteDraftAssessment: (assessmentId: string) => Promise<void>;
  createBuyerInquiry: (payload: NewInquiryPayload) => Promise<BuyerInquiry>;
  withdrawBuyerInquiry: (inquiryId: string) => Promise<void>;
  seedDemoAssessmentsForCurrentUser: () => Promise<void>;
  updateBuyerProfile: (payload: BuyerProfileUpdatePayload) => Promise<void>;
  createBuyerListing: (payload: BuyerListingPayload) => Promise<BuyerListing>;
  updateBuyerListing: (listingId: string, payload: BuyerListingPayload) => Promise<BuyerListing>;
  deleteBuyerListing: (listingId: string) => Promise<void>;
  respondToFarmerInquiry: (
    inquiryId: string,
    buyerResponseStatus: BuyerResponseStatus,
    buyerResponseNote: string,
  ) => Promise<void>;
  refreshAdminData: () => Promise<void>;
  reviewAssessment: (
    assessmentId: string,
    demoReviewStatus: DemoReviewStatus,
    demoReviewNote: string,
  ) => Promise<void>;
  createAdvisory: (payload: AdvisoryPayload) => Promise<AgriculturalAdvisory>;
  updateAdvisory: (advisoryId: string, payload: AdvisoryPayload) => Promise<AgriculturalAdvisory>;
  deleteAdvisory: (advisoryId: string) => Promise<void>;
  signOutAll: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function makeCleanId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return new Date().toISOString();
}

function isSupportedLanguage(val: unknown): val is Language {
  return val === 'en' || val === 'hi' || val === 'mr' || val === 'pa';
}

function loadLocalAccounts(): Record<string, LocalAccountRecord> {
  try {
    const raw = localStorage.getItem(STORAGE_LOCAL_ACCOUNTS);
    if (raw) {
      return JSON.parse(raw) as Record<string, LocalAccountRecord>;
    }
  } catch {
    // Ignore storage parse failure
  }

  const seeded: Record<string, LocalAccountRecord> = {};
  for (const preset of DEMO_FARMER_ACCOUNTS) {
    seeded[preset.id] = {
      pin: preset.id === 'demo-ramesh-indore' ? '1234' : '5678',
      profile: preset.profile,
      assessments: preset.assessments,
      inquiries: preset.inquiries,
    };
  }
  try {
    localStorage.setItem(STORAGE_LOCAL_ACCOUNTS, JSON.stringify(seeded));
  } catch {
    // Ignore quota failure
  }
  return seeded;
}

function saveLocalAccounts(records: Record<string, LocalAccountRecord>) {
  try {
    localStorage.setItem(STORAGE_LOCAL_ACCOUNTS, JSON.stringify(records));
  } catch {
    // Ignore quota failure
  }
}

function sanitizePhone(phone: string): string {
  return phone.replace(/[^0-9+\-\s]/g, '').trim().slice(0, BLUEPRINT_LIMITS.phoneMax);
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [authLoading, setAuthLoading] = useState(true);
  const [firebaseChecked, setFirebaseChecked] = useState(false);
  const [serverChecked, setServerChecked] = useState(false);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [role, setRole] = useState<UserRole | null>(null);
  const [accountMode, setAccountMode] = useState<AccountMode | null>(null);

  // Bearer token held strictly in memory (never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const authTokenRef = useRef<string | null>(null);
  useEffect(() => {
    authTokenRef.current = authToken;
  }, [authToken]);

  const [activeDemoId, setActiveDemoId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_ACTIVE_DEMO_ID);
    } catch {
      return null;
    }
  });
  const [localAccounts, setLocalAccounts] = useState<Record<string, LocalAccountRecord>>(
    () => loadLocalAccounts(),
  );

  // Firebase Farmer state
  const [cloudProfile, setCloudProfile] = useState<FarmerProfile | null>(null);
  const [cloudAssessments, setCloudAssessments] = useState<CropAssessment[]>([]);
  const [cloudInquiries, setCloudInquiries] = useState<BuyerInquiry[]>([]);

  // Server DB Farmer state
  const [serverFarmerProfile, setServerFarmerProfile] = useState<FarmerProfile | null>(null);
  const [serverFarmerAssessments, setServerFarmerAssessments] = useState<CropAssessment[]>([]);
  const [serverFarmerInquiries, setServerFarmerInquiries] = useState<BuyerInquiry[]>([]);

  // Buyer state
  const [buyerProfile, setBuyerProfile] = useState<BuyerProfile | null>(null);
  const [buyerListings, setBuyerListings] = useState<BuyerListing[]>([]);
  const [buyerInquiries, setBuyerInquiries] = useState<BuyerInquiry[]>([]);

  // Admin state
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [adminAuthStatus, setAdminAuthStatus] = useState<{
    configuredViaEnv: boolean;
    claimed: boolean;
  } | null>(null);
  const [adminOverview, setAdminOverview] = useState<AdminOverviewStats | null>(null);
  const [adminAssessments, setAdminAssessments] = useState<CropAssessment[]>([]);
  const [adminAdvisories, setAdminAdvisories] = useState<AgriculturalAdvisory[]>([]);

  // Public shared marketplace & advisories
  const [marketplaceListings, setMarketplaceListings] = useState<BuyerListing[]>([]);
  const [advisories, setAdvisories] = useState<AgriculturalAdvisory[]>([]);

  const [activeSection, setActiveSectionState] = useState<ActiveSection>('dashboard');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LANG);
      return isSupportedLanguage(saved) ? saved : 'en';
    } catch {
      return 'en';
    }
  });

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_THEME);
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const themeTransitionTimerRef = useRef<number | null>(null);

  const triggerThemeTransition = useCallback(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const root = document.documentElement;
    root.classList.add('theme-transition');
    if (themeTransitionTimerRef.current !== null) {
      window.clearTimeout(themeTransitionTimerRef.current);
    }
    themeTransitionTimerRef.current = window.setTimeout(() => {
      root.classList.remove('theme-transition');
      themeTransitionTimerRef.current = null;
    }, 380);
  }, []);

  // Sync Tailwind dark class and native color-scheme on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.style.colorScheme = theme;
    try {
      localStorage.setItem(STORAGE_THEME, theme);
    } catch {
      // Ignore storage failures
    }
  }, [theme]);

  useEffect(() => {
    return () => {
      if (themeTransitionTimerRef.current !== null) {
        window.clearTimeout(themeTransitionTimerRef.current);
      }
    };
  }, []);

  const setTheme = useCallback(
    (mode: ThemeMode) => {
      triggerThemeTransition();
      setThemeState(mode);
    },
    [triggerThemeTransition],
  );

  const toggleTheme = useCallback(() => {
    triggerThemeTransition();
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, [triggerThemeTransition]);

  const showToast = useCallback(
    (text: string, tone: 'success' | 'info' | 'error' = 'success') => {
      const id = Date.now();
      setToast({ id, text, tone });
      window.setTimeout(() => {
        setToast((prev) => (prev && prev.id === id ? null : prev));
      }, 3600);
    },
    [],
  );

  const apiFetch = useCallback(
    async <T,>(url: string, options: RequestInit = {}): Promise<T> => {
      const headers = new Headers(options.headers || {});
      headers.set('X-Requested-With', 'XMLHttpRequest');
      if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      if (authTokenRef.current && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${authTokenRef.current}`);
      }
      const res = await fetch(url, {
        ...options,
        headers,
        credentials: 'include',
      });
      const json = (await res.json().catch(() => ({}))) as T & { error?: string };
      if (!res.ok) {
        throw new Error(json?.error || `Request failed (${res.status})`);
      }
      return json;
    },
    [],
  );

  // Strict role-based navigation guard
  const setActiveSection = useCallback(
    (section: ActiveSection) => {
      if (!role) return;
      const allowed = ROLE_ALLOWED_SECTIONS[role];
      if (allowed.includes(section)) {
        setActiveSectionState(section);
      } else {
        setActiveSectionState(ROLE_DEFAULT_SECTION[role]);
      }
    },
    [role],
  );

  useEffect(() => {
    if (!role) return;
    const allowed = ROLE_ALLOWED_SECTIONS[role];
    if (!allowed.includes(activeSection)) {
      setActiveSectionState(ROLE_DEFAULT_SECTION[role]);
    }
  }, [role, activeSection]);

  const refreshPublicCatalogs = useCallback(async () => {
    try {
      const [listingsRes, advisoriesRes] = await Promise.all([
        fetch('/api/marketplace/listings', { credentials: 'include' }),
        fetch('/api/advisories', { credentials: 'include' }),
      ]);
      if (listingsRes.ok) {
        const data = (await listingsRes.json()) as { listings?: BuyerListing[] };
        if (Array.isArray(data.listings)) {
          setMarketplaceListings(data.listings);
        }
      }
      if (advisoriesRes.ok) {
        const data = (await advisoriesRes.json()) as { advisories?: AgriculturalAdvisory[] };
        if (Array.isArray(data.advisories)) {
          setAdvisories(data.advisories);
        }
      }
    } catch {
      // Non-fatal background fetch failure
    }
  }, []);

  const refreshAdminStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/admin/status', { credentials: 'include' });
      if (res.ok) {
        const data = (await res.json()) as { configuredViaEnv: boolean; claimed: boolean };
        setAdminAuthStatus(data);
      }
    } catch {
      // Ignore
    }
  }, []);

  const refreshBuyerData = useCallback(
    async (tokenOverride?: string) => {
      const headers: HeadersInit = { 'X-Requested-With': 'XMLHttpRequest' };
      const activeTok = tokenOverride ?? authTokenRef.current;
      if (activeTok) {
        headers.Authorization = `Bearer ${activeTok}`;
      }
      const [listingsRes, inquiriesRes] = await Promise.all([
        fetch('/api/buyer/listings', { headers, credentials: 'include' }),
        fetch('/api/buyer/inquiries', { headers, credentials: 'include' }),
      ]);
      if (listingsRes.ok) {
        const data = (await listingsRes.json()) as { listings?: BuyerListing[] };
        setBuyerListings(Array.isArray(data.listings) ? data.listings : []);
      }
      if (inquiriesRes.ok) {
        const data = (await inquiriesRes.json()) as { inquiries?: BuyerInquiry[] };
        setBuyerInquiries(Array.isArray(data.inquiries) ? data.inquiries : []);
      }
    },
    [],
  );

  const refreshAdminData = useCallback(
    async (tokenOverride?: string) => {
      const headers: HeadersInit = { 'X-Requested-With': 'XMLHttpRequest' };
      const activeTok = tokenOverride ?? authTokenRef.current;
      if (activeTok) {
        headers.Authorization = `Bearer ${activeTok}`;
      }
      const [ovRes, assRes, advRes] = await Promise.all([
        fetch('/api/admin/overview', { headers, credentials: 'include' }),
        fetch('/api/admin/assessments', { headers, credentials: 'include' }),
        fetch('/api/admin/advisories', { headers, credentials: 'include' }),
      ]);
      if (ovRes.ok) {
        const data = (await ovRes.json()) as { stats?: AdminOverviewStats };
        if (data.stats) setAdminOverview(data.stats);
      }
      if (assRes.ok) {
        const data = (await assRes.json()) as { assessments?: CropAssessment[] };
        setAdminAssessments(Array.isArray(data.assessments) ? data.assessments : []);
      }
      if (advRes.ok) {
        const data = (await advRes.json()) as { advisories?: AgriculturalAdvisory[] };
        setAdminAdvisories(Array.isArray(data.advisories) ? data.advisories : []);
      }
    },
    [],
  );

  // Initial server session check + public catalogs + admin setup status
  useEffect(() => {
    let active = true;
    void refreshPublicCatalogs();
    void refreshAdminStatus();

    (async () => {
      try {
        const res = await fetch('/api/auth/session', { credentials: 'include' });
        if (!res.ok) return;
        const data = (await res.json()) as {
          authenticated?: boolean;
          token?: string;
          role?: UserRole;
          profile?: FarmerProfile;
          assessments?: CropAssessment[];
          inquiries?: BuyerInquiry[];
          buyerProfile?: BuyerProfile;
          admin?: AdminProfile;
        };
        if (!active || !data.authenticated || !data.role) return;

        if (data.token) {
          authTokenRef.current = data.token;
          setAuthToken(data.token);
        }

        if (data.role === 'farmer' && data.profile) {
          setRole('farmer');
          setAccountMode('server');
          setServerFarmerProfile(data.profile);
          setServerFarmerAssessments(Array.isArray(data.assessments) ? data.assessments : []);
          setServerFarmerInquiries(Array.isArray(data.inquiries) ? data.inquiries : []);
          if (isSupportedLanguage(data.profile.preferredLanguage)) {
            setLanguageState(data.profile.preferredLanguage);
          }
          setActiveSectionState('dashboard');
        } else if (data.role === 'buyer' && data.buyerProfile) {
          setRole('buyer');
          setAccountMode('server');
          setBuyerProfile(data.buyerProfile);
          if (isSupportedLanguage(data.buyerProfile.preferredLanguage)) {
            setLanguageState(data.buyerProfile.preferredLanguage);
          }
          setActiveSectionState('buyer-dashboard');
          await refreshBuyerData(data.token);
        } else if (data.role === 'admin' && data.admin) {
          setRole('admin');
          setAccountMode('server');
          setAdminProfile(data.admin);
          setActiveSectionState('admin-dashboard');
          await refreshAdminData(data.token);
        }
      } catch {
        // Ignore offline/bootstrap check error
      } finally {
        if (active) setServerChecked(true);
      }
    })();

    return () => {
      active = false;
    };
  }, [refreshAdminData, refreshAdminStatus, refreshBuyerData, refreshPublicCatalogs]);

  // Monitor Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (user) {
        setRole('farmer');
        setAccountMode('firebase');
        setActiveDemoId(null);
        setActiveSectionState('dashboard');
        try {
          localStorage.removeItem(STORAGE_ACTIVE_DEMO_ID);
        } catch {
          // Ignore
        }
      } else {
        setCloudProfile(null);
        setCloudAssessments([]);
        setCloudInquiries([]);
        setNeedsOnboarding(false);
        setActiveDemoId((currentDemo) => {
          if (currentDemo && localAccounts[currentDemo]) {
            setRole('farmer');
            setAccountMode('demo');
            setActiveSectionState('dashboard');
            return currentDemo;
          }
          return null;
        });
      }
      setFirebaseChecked(true);
    });
    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reconcile loading flag once both checks finish
  useEffect(() => {
    if (firebaseChecked && serverChecked) {
      if (!firebaseUser && !activeDemoId && accountMode !== 'server') {
        setAuthLoading(false);
      } else if (!firebaseUser) {
        setAuthLoading(false);
      }
    }
  }, [firebaseChecked, serverChecked, firebaseUser, activeDemoId, accountMode]);

  // Subscribe to Firestore documents once Firebase Auth user is active
  useEffect(() => {
    if (!firebaseUser) return;

    setAuthLoading(true);
    const uid = firebaseUser.uid;
    const farmerDocRef = doc(db, 'farmers', uid);

    const unsubFarmer = onSnapshot(
      farmerDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const loadedLang: Language = isSupportedLanguage(data.preferredLanguage)
            ? data.preferredLanguage
            : 'en';
          const loaded: FarmerProfile = {
            uid: String(data.uid ?? uid),
            fullName: String(data.fullName ?? firebaseUser.displayName ?? 'Farmer'),
            phone: String(data.phone ?? ''),
            email: String(data.email ?? firebaseUser.email ?? ''),
            village: String(data.village ?? ''),
            district: String(data.district ?? ''),
            state: String(data.state ?? 'Madhya Pradesh'),
            farmAreaAcres: Number(data.farmAreaAcres ?? 1),
            primaryCrops: Array.isArray(data.primaryCrops)
              ? data.primaryCrops.map(String)
              : ['Wheat'],
            preferredLanguage: loadedLang,
            kisanCardId: String(data.kisanCardId ?? ''),
            avatarUrl: firebaseUser.photoURL ?? undefined,
            createdAtIso: toIsoString(data.createdAt),
            updatedAtIso: toIsoString(data.updatedAt),
          };
          setCloudProfile(loaded);
          setLanguageState(loaded.preferredLanguage);
          setNeedsOnboarding(false);
        } else {
          setCloudProfile(null);
          setNeedsOnboarding(true);
        }
        setAuthLoading(false);
      },
      (error) => {
        setAuthLoading(false);
        handleFirestoreError(error, OperationType.GET, `farmers/${uid}`);
      },
    );

    const assessmentsQuery = query(
      collection(db, 'assessments'),
      where('farmerId', '==', uid),
    );
    const unsubAssessments = onSnapshot(
      assessmentsQuery,
      (snap) => {
        const list: CropAssessment[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: String(data.id ?? d.id),
              farmerId: String(data.farmerId ?? uid),
              farmerName: String(data.farmerName ?? ''),
              cropName: String(data.cropName ?? ''),
              location: String(data.location ?? ''),
              state: String(data.state ?? ''),
              farmAreaAcres: Number(data.farmAreaAcres ?? 1),
              totalFarmAreaAcres:
                typeof data.totalFarmAreaAcres === 'number'
                  ? data.totalFarmAreaAcres
                  : undefined,
              damageType: data.damageType as CropAssessment['damageType'],
              sowingDate:
                typeof data.sowingDate === 'string' && data.sowingDate.length > 0
                  ? data.sowingDate
                  : undefined,
              damageDate: String(data.damageDate ?? ''),
              notes: String(data.notes ?? ''),
              imageName: String(data.imageName ?? ''),
              imagePreviewDataUrl: String(data.imagePreviewDataUrl ?? ''),
              demoDamagePercent: Number(data.demoDamagePercent ?? 0),
              demoSeverity: data.demoSeverity as CropAssessment['demoSeverity'],
              demoEstimatedLossInr: Number(data.demoEstimatedLossInr ?? 0),
              demoAffectedAcres: Number(data.demoAffectedAcres ?? 0),
              isDemoEstimate: true as const,
              status: data.status as AssessmentStatus,
              demoReviewStatus: (data.demoReviewStatus as DemoReviewStatus) || 'Pending',
              demoReviewNote:
                typeof data.demoReviewNote === 'string' ? data.demoReviewNote : undefined,
              createdAtIso: toIsoString(data.createdAt),
              updatedAtIso: toIsoString(data.updatedAt),
            };
          })
          .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
        setCloudAssessments(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'assessments');
      },
    );

    const inquiriesQuery = query(
      collection(db, 'buyerInquiries'),
      where('farmerId', '==', uid),
    );
    const unsubInquiries = onSnapshot(
      inquiriesQuery,
      (snap) => {
        const list: BuyerInquiry[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: String(data.id ?? d.id),
              farmerId: String(data.farmerId ?? uid),
              buyerId: String(data.buyerId ?? ''),
              buyerName: String(data.buyerName ?? ''),
              cropName: String(data.cropName ?? ''),
              offeredQuantityQuintals: Number(data.offeredQuantityQuintals ?? 0),
              expectedPricePerQuintal: Number(data.expectedPricePerQuintal ?? 0),
              farmerPhone: String(data.farmerPhone ?? ''),
              message: String(data.message ?? ''),
              status: data.status as BuyerInquiry['status'],
              buyerResponseStatus:
                (data.buyerResponseStatus as BuyerResponseStatus) || 'Pending',
              buyerResponseNote:
                typeof data.buyerResponseNote === 'string' ? data.buyerResponseNote : undefined,
              createdAtIso: toIsoString(data.createdAt),
              updatedAtIso: toIsoString(data.updatedAt),
            };
          })
          .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
        setCloudInquiries(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'buyerInquiries');
      },
    );

    return () => {
      unsubFarmer();
      unsubAssessments();
      unsubInquiries();
    };
  }, [firebaseUser]);

  const activeDemoRecord = useMemo(() => {
    if (accountMode === 'demo' && activeDemoId && localAccounts[activeDemoId]) {
      return localAccounts[activeDemoId];
    }
    return null;
  }, [accountMode, activeDemoId, localAccounts]);

  const profile =
    accountMode === 'firebase'
      ? cloudProfile
      : accountMode === 'server' && role === 'farmer'
        ? serverFarmerProfile
        : activeDemoRecord?.profile ?? null;

  const assessments =
    accountMode === 'firebase'
      ? cloudAssessments
      : accountMode === 'server' && role === 'farmer'
        ? serverFarmerAssessments
        : activeDemoRecord?.assessments ?? [];

  const inquiries =
    accountMode === 'firebase'
      ? cloudInquiries
      : accountMode === 'server' && role === 'farmer'
        ? serverFarmerInquiries
        : activeDemoRecord?.inquiries ?? [];

  const setLanguage = (nextLang: Language) => {
    setLanguageState(nextLang);
    try {
      localStorage.setItem(STORAGE_LANG, nextLang);
    } catch {
      // Ignore
    }

    if (accountMode === 'firebase' && firebaseUser && cloudProfile) {
      const ref = doc(db, 'farmers', firebaseUser.uid);
      updateDoc(ref, {
        preferredLanguage: nextLang,
        updatedAt: serverTimestamp(),
      }).catch((err) => {
        handleFirestoreError(err, OperationType.UPDATE, `farmers/${firebaseUser.uid}`);
      });
    } else if (accountMode === 'server' && role === 'farmer' && serverFarmerProfile) {
      const updatedFarmer = { ...serverFarmerProfile, preferredLanguage: nextLang };
      setServerFarmerProfile(updatedFarmer);
      void apiFetch('/api/farmer/profile', {
        method: 'PUT',
        body: JSON.stringify({ ...updatedFarmer }),
      }).catch(() => {});
    } else if (accountMode === 'server' && role === 'buyer' && buyerProfile) {
      const updatedBuyer = { ...buyerProfile, preferredLanguage: nextLang };
      setBuyerProfile(updatedBuyer);
      void apiFetch('/api/buyer/profile', {
        method: 'PUT',
        body: JSON.stringify({ ...updatedBuyer }),
      }).catch(() => {});
    } else if (accountMode === 'demo' && activeDemoId && localAccounts[activeDemoId]) {
      const updated = {
        ...localAccounts,
        [activeDemoId]: {
          ...localAccounts[activeDemoId],
          profile: {
            ...localAccounts[activeDemoId].profile,
            preferredLanguage: nextLang,
            updatedAtIso: new Date().toISOString(),
          },
        },
      };
      setLocalAccounts(updated);
      saveLocalAccounts(updated);
    }
  };

  const buildSampleAssessmentsForProfile = (p: FarmerProfile): CropAssessment[] => {
    const nowIso = new Date().toISOString();
    const plot1 = Number(Math.min(p.farmAreaAcres, 4).toFixed(2));
    const plot2 = Number(Math.min(p.farmAreaAcres, 2.5).toFixed(2));
    return [
      {
        id: generateUniqueAssessmentId(),
        farmerId: p.uid,
        farmerName: p.fullName,
        cropName: p.primaryCrops[0] || 'Wheat',
        location: `${p.village}, ${p.district}`.slice(0, BLUEPRINT_LIMITS.locationMax),
        state: p.state,
        farmAreaAcres: plot1,
        totalFarmAreaAcres: p.farmAreaAcres,
        damageType: 'hailstorm',
        sowingDate: '2026-08-20',
        damageDate: '2026-11-12',
        notes: 'Sample demo assessment record showing hailstorm lodging observation.',
        imageName: 'sample_wheat_field.jpg',
        imagePreviewDataUrl: SAMPLE_WHEAT_DAMAGE_IMAGE,
        demoDamagePercent: 65,
        demoSeverity: 'Severe',
        demoEstimatedLossInr: 100880,
        demoAffectedAcres: Number((plot1 * 0.65).toFixed(2)),
        isDemoEstimate: true,
        status: 'submitted',
        demoReviewStatus: 'Pending',
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      },
      {
        id: generateUniqueAssessmentId(),
        farmerId: p.uid,
        farmerName: p.fullName,
        cropName: p.primaryCrops[1] || 'Soybean',
        location: `${p.village}, ${p.district}`.slice(0, BLUEPRINT_LIMITS.locationMax),
        state: p.state,
        farmAreaAcres: plot2,
        totalFarmAreaAcres: p.farmAreaAcres,
        damageType: 'unseasonal_rain',
        sowingDate: '2026-07-05',
        damageDate: '2026-10-18',
        notes: 'Sample demo draft record for unseasonal rainfall stagnation.',
        imageName: 'sample_farmland.jpg',
        imagePreviewDataUrl: HERO_FARMLAND_IMAGE,
        demoDamagePercent: 51,
        demoSeverity: 'High',
        demoEstimatedLossInr: 46761,
        demoAffectedAcres: Number((plot2 * 0.51).toFixed(2)),
        isDemoEstimate: true,
        status: 'draft',
        demoReviewStatus: 'Pending',
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      },
    ];
  };

  const signInWithGoogle = async () => {
    try {
      await signInWithGooglePopup();
      setRole('farmer');
      setActiveSectionState('dashboard');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Google Sign-In cancelled';
      showToast(message, 'error');
    }
  };

  const openDemoPreset = (presetId: string) => {
    const record = localAccounts[presetId];
    if (!record) return;
    setRole('farmer');
    setAccountMode('demo');
    setActiveDemoId(presetId);
    setLanguageState(record.profile.preferredLanguage);
    setActiveSectionState('dashboard');
    try {
      localStorage.setItem(STORAGE_ACTIVE_DEMO_ID, presetId);
      localStorage.setItem(STORAGE_LANG, record.profile.preferredLanguage);
    } catch {
      // Ignore
    }
    showToast(
      record.profile.preferredLanguage === 'hi'
        ? `${record.profile.fullName} (डेमो खाता) में साइन इन किया गया`
        : `Signed into sample demo account: ${record.profile.fullName}`,
      'info',
    );
  };

  const registerFarmerServer = async (
    values: ProfileFormValues & { password: string; seedSamples: boolean },
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const data = await apiFetch<{
        token: string;
        profile: FarmerProfile;
        assessments: CropAssessment[];
        inquiries: BuyerInquiry[];
      }>('/api/auth/farmer/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: values.fullName,
          phone: values.phone,
          password: values.password,
          email: values.email,
          village: values.village,
          district: values.district,
          state: values.state,
          farmAreaAcres: values.farmAreaAcres,
          primaryCrops: values.primaryCrops,
          preferredLanguage: values.preferredLanguage,
          kisanCardId: values.kisanCardId,
        }),
      });

      authTokenRef.current = data.token;
      setAuthToken(data.token);
      setRole('farmer');
      setAccountMode('server');
      setServerFarmerProfile(data.profile);
      setServerFarmerAssessments(data.assessments || []);
      setServerFarmerInquiries(data.inquiries || []);
      setActiveSectionState('dashboard');

      if (values.seedSamples) {
        const samples = buildSampleAssessmentsForProfile(data.profile);
        const createdSamples: CropAssessment[] = [];
        for (const s of samples) {
          const res = await apiFetch<{ assessment: CropAssessment }>('/api/farmer/assessments', {
            method: 'POST',
            body: JSON.stringify(s),
          });
          createdSamples.push(res.assessment);
        }
        setServerFarmerAssessments(createdSamples);
      }

      showToast(`Welcome, ${data.profile.fullName}! Farmer account registered.`, 'success');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Registration failed.' };
    }
  };

  const loginFarmerServer = async (
    phone: string,
    password: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const data = await apiFetch<{
        token: string;
        profile: FarmerProfile;
        assessments: CropAssessment[];
        inquiries: BuyerInquiry[];
      }>('/api/auth/farmer/login', {
        method: 'POST',
        body: JSON.stringify({ phone, password }),
      });

      authTokenRef.current = data.token;
      setAuthToken(data.token);
      setRole('farmer');
      setAccountMode('server');
      setServerFarmerProfile(data.profile);
      setServerFarmerAssessments(data.assessments || []);
      setServerFarmerInquiries(data.inquiries || []);
      if (isSupportedLanguage(data.profile.preferredLanguage)) {
        setLanguageState(data.profile.preferredLanguage);
      }
      setActiveSectionState('dashboard');
      showToast(`Signed in as ${data.profile.fullName}`, 'success');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Sign-in failed.' };
    }
  };

  const registerBuyer = async (
    payload: BuyerRegistrationPayload,
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const data = await apiFetch<{ token: string; buyerProfile: BuyerProfile }>(
        '/api/auth/buyer/register',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      );
      authTokenRef.current = data.token;
      setAuthToken(data.token);
      setRole('buyer');
      setAccountMode('server');
      setBuyerProfile(data.buyerProfile);
      setBuyerListings([]);
      setBuyerInquiries([]);
      setActiveSectionState('buyer-dashboard');
      showToast(`Buyer account created: ${data.buyerProfile.businessName}`, 'success');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Buyer registration failed.' };
    }
  };

  const loginBuyer = async (
    phone: string,
    password: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const data = await apiFetch<{ token: string; buyerProfile: BuyerProfile }>(
        '/api/auth/buyer/login',
        {
          method: 'POST',
          body: JSON.stringify({ phone, password }),
        },
      );
      authTokenRef.current = data.token;
      setAuthToken(data.token);
      setRole('buyer');
      setAccountMode('server');
      setBuyerProfile(data.buyerProfile);
      if (isSupportedLanguage(data.buyerProfile.preferredLanguage)) {
        setLanguageState(data.buyerProfile.preferredLanguage);
      }
      setActiveSectionState('buyer-dashboard');
      await refreshBuyerData(data.token);
      showToast(`Signed in as ${data.buyerProfile.businessName}`, 'success');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Buyer sign-in failed.' };
    }
  };

  const bootstrapAdmin = async (payload: {
    fullName: string;
    email: string;
    password: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    try {
      const data = await apiFetch<{ token: string; admin: AdminProfile }>(
        '/api/auth/admin/bootstrap',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      );
      authTokenRef.current = data.token;
      setAuthToken(data.token);
      setRole('admin');
      setAccountMode('server');
      setAdminProfile(data.admin);
      setAdminAuthStatus({ configuredViaEnv: false, claimed: true });
      setActiveSectionState('admin-dashboard');
      await refreshAdminData(data.token);
      showToast('Admin password configured & signed in', 'success');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Admin setup failed.' };
    }
  };

  const loginAdmin = async (password: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const data = await apiFetch<{ token: string; admin: AdminProfile }>(
        '/api/auth/admin/login',
        {
          method: 'POST',
          body: JSON.stringify({ password, preferredLanguage: language }),
        },
      );
      authTokenRef.current = data.token;
      setAuthToken(data.token);
      setRole('admin');
      setAccountMode('server');
      setAdminProfile(data.admin);
      setActiveSectionState('admin-dashboard');
      await refreshAdminData(data.token);
      showToast('Signed in to Government / Admin Console', 'success');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Admin sign-in failed.' };
    }
  };

  const completeCloudRegistration = async (
    values: ProfileFormValues,
    seedSamples: boolean,
  ) => {
    if (!firebaseUser) return;
    const uid = firebaseUser.uid;
    const docData = {
      uid,
      fullName: values.fullName.trim().slice(0, BLUEPRINT_LIMITS.fullNameMax),
      phone: sanitizePhone(values.phone),
      email: (values.email || firebaseUser.email || '').trim().slice(0, BLUEPRINT_LIMITS.emailMax),
      village: values.village.trim().slice(0, BLUEPRINT_LIMITS.villageMax),
      district: values.district.trim().slice(0, BLUEPRINT_LIMITS.districtMax),
      state: values.state.trim().slice(0, BLUEPRINT_LIMITS.stateMax),
      farmAreaAcres: Number(values.farmAreaAcres),
      primaryCrops: values.primaryCrops.slice(0, BLUEPRINT_LIMITS.primaryCropsMax),
      preferredLanguage: values.preferredLanguage,
      kisanCardId: values.kisanCardId.trim().slice(0, BLUEPRINT_LIMITS.kisanCardMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'farmers', uid), docData);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `farmers/${uid}`);
    }

    if (seedSamples) {
      const sampleProfile: FarmerProfile = {
        uid,
        fullName: docData.fullName,
        phone: docData.phone,
        email: docData.email,
        village: docData.village,
        district: docData.district,
        state: docData.state,
        farmAreaAcres: docData.farmAreaAcres,
        primaryCrops: docData.primaryCrops,
        preferredLanguage: docData.preferredLanguage,
        kisanCardId: docData.kisanCardId,
      };
      const samples = buildSampleAssessmentsForProfile(sampleProfile);
      for (const sample of samples) {
        try {
          await setDoc(doc(db, 'assessments', sample.id), {
            id: sample.id,
            farmerId: uid,
            farmerName: sample.farmerName,
            cropName: sample.cropName,
            location: sample.location,
            state: sample.state,
            farmAreaAcres: sample.farmAreaAcres,
            totalFarmAreaAcres: sample.totalFarmAreaAcres ?? docData.farmAreaAcres,
            damageType: sample.damageType,
            sowingDate: sample.sowingDate ?? '2026-08-01',
            damageDate: sample.damageDate,
            notes: sample.notes,
            imageName: sample.imageName,
            imagePreviewDataUrl: sample.imagePreviewDataUrl,
            demoDamagePercent: sample.demoDamagePercent,
            demoSeverity: sample.demoSeverity,
            demoEstimatedLossInr: sample.demoEstimatedLossInr,
            demoAffectedAcres: sample.demoAffectedAcres,
            isDemoEstimate: true,
            status: sample.status,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `assessments/${sample.id}`);
        }
      }
    }

    setLanguageState(values.preferredLanguage);
    showToast('Farmer profile saved to Firestore', 'success');
  };

  const updateFarmerProfile = async (values: ProfileFormValues) => {
    if (!profile) return;

    const cleanFields = {
      fullName: values.fullName.trim().slice(0, BLUEPRINT_LIMITS.fullNameMax),
      phone: sanitizePhone(values.phone),
      village: values.village.trim().slice(0, BLUEPRINT_LIMITS.villageMax),
      district: values.district.trim().slice(0, BLUEPRINT_LIMITS.districtMax),
      state: values.state.trim().slice(0, BLUEPRINT_LIMITS.stateMax),
      farmAreaAcres: Number(values.farmAreaAcres),
      primaryCrops: values.primaryCrops.slice(0, BLUEPRINT_LIMITS.primaryCropsMax),
      preferredLanguage: values.preferredLanguage,
      kisanCardId: values.kisanCardId.trim().slice(0, BLUEPRINT_LIMITS.kisanCardMax),
    };

    if (accountMode === 'firebase' && firebaseUser) {
      const ref = doc(db, 'farmers', firebaseUser.uid);
      try {
        await updateDoc(ref, {
          ...cleanFields,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `farmers/${firebaseUser.uid}`);
      }
    } else if (accountMode === 'server') {
      const data = await apiFetch<{ profile: FarmerProfile }>('/api/farmer/profile', {
        method: 'PUT',
        body: JSON.stringify(cleanFields),
      });
      setServerFarmerProfile(data.profile);
    } else if (accountMode === 'demo' && activeDemoId && localAccounts[activeDemoId]) {
      const updated = {
        ...localAccounts,
        [activeDemoId]: {
          ...localAccounts[activeDemoId],
          profile: {
            ...localAccounts[activeDemoId].profile,
            ...cleanFields,
            updatedAtIso: new Date().toISOString(),
          },
        },
      };
      setLocalAccounts(updated);
      saveLocalAccounts(updated);
    }

    setLanguageState(values.preferredLanguage);
    showToast(
      values.preferredLanguage === 'hi'
        ? 'प्रोफ़ाइल सफलतापूर्वक अपडेट की गई'
        : 'Farmer profile updated successfully',
      'success',
    );
  };

  const createAssessment = async (payload: NewAssessmentPayload): Promise<CropAssessment> => {
    if (!profile) {
      throw new Error('No active farmer profile');
    }
    const id = generateUniqueAssessmentId();
    const nowIso = new Date().toISOString();
    const safeFarmArea = Number(
      Math.max(
        BLUEPRINT_LIMITS.farmAreaMin,
        Math.min(BLUEPRINT_LIMITS.farmAreaMax, payload.farmAreaAcres),
      ).toFixed(2),
    );
    const safeTotalFarmArea = Number(
      Math.max(
        safeFarmArea,
        Math.min(BLUEPRINT_LIMITS.farmAreaMax, payload.totalFarmAreaAcres || safeFarmArea),
      ).toFixed(2),
    );
    const safeAffected = Number(
      Math.min(safeFarmArea, Math.max(0, payload.demoAffectedAcres)).toFixed(2),
    );

    const record: CropAssessment = {
      id,
      farmerId: profile.uid,
      farmerName: profile.fullName.slice(0, BLUEPRINT_LIMITS.fullNameMax),
      farmerPhone: profile.phone,
      cropName: payload.cropName.trim().slice(0, BLUEPRINT_LIMITS.cropNameMax),
      location: payload.location.trim().slice(0, BLUEPRINT_LIMITS.locationMax),
      state: payload.state.trim().slice(0, BLUEPRINT_LIMITS.stateMax),
      farmAreaAcres: safeFarmArea,
      totalFarmAreaAcres: safeTotalFarmArea,
      damageType: payload.damageType,
      sowingDate: payload.sowingDate,
      damageDate: payload.damageDate,
      notes: payload.notes.trim().slice(0, BLUEPRINT_LIMITS.notesMax),
      imageName: payload.imageName.trim().slice(0, BLUEPRINT_LIMITS.imageNameMax),
      imagePreviewDataUrl: payload.imagePreviewDataUrl.slice(0, BLUEPRINT_LIMITS.imagePreviewMax),
      demoDamagePercent: Math.round(Math.max(0, Math.min(100, payload.demoDamagePercent))),
      demoSeverity: payload.demoSeverity,
      demoEstimatedLossInr: Math.max(0, Math.round(payload.demoEstimatedLossInr)),
      demoAffectedAcres: safeAffected,
      isDemoEstimate: true,
      status: payload.status,
      demoReviewStatus: 'Pending',
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    if (accountMode === 'firebase' && firebaseUser) {
      try {
        await setDoc(doc(db, 'assessments', id), {
          id: record.id,
          farmerId: firebaseUser.uid,
          farmerName: record.farmerName,
          cropName: record.cropName,
          location: record.location,
          state: record.state,
          farmAreaAcres: record.farmAreaAcres,
          totalFarmAreaAcres: record.totalFarmAreaAcres,
          damageType: record.damageType,
          sowingDate: record.sowingDate,
          damageDate: record.damageDate,
          notes: record.notes,
          imageName: record.imageName,
          imagePreviewDataUrl: record.imagePreviewDataUrl,
          demoDamagePercent: record.demoDamagePercent,
          demoSeverity: record.demoSeverity,
          demoEstimatedLossInr: record.demoEstimatedLossInr,
          demoAffectedAcres: record.demoAffectedAcres,
          isDemoEstimate: true,
          status: record.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `assessments/${id}`);
      }
    } else if (accountMode === 'server') {
      const res = await apiFetch<{ assessment: CropAssessment }>('/api/farmer/assessments', {
        method: 'POST',
        body: JSON.stringify(record),
      });
      setServerFarmerAssessments((prev) => [res.assessment, ...prev]);
      showToast(`Assessment ${res.assessment.id} saved`, 'success');
      return res.assessment;
    } else if (accountMode === 'demo' && activeDemoId && localAccounts[activeDemoId]) {
      await new Promise((resolve) => window.setTimeout(resolve, 250));
      const updated = {
        ...localAccounts,
        [activeDemoId]: {
          ...localAccounts[activeDemoId],
          assessments: [record, ...localAccounts[activeDemoId].assessments],
        },
      };
      setLocalAccounts(updated);
      saveLocalAccounts(updated);
    }

    showToast(
      language === 'hi'
        ? `आकलन ${id} सफलतापूर्वक सबमिट और सहेजा गया`
        : `Assessment ${id} submitted and saved to Crop Loss History`,
      'success',
    );
    return record;
  };

  const updateAssessmentStatus = async (
    assessmentId: string,
    nextStatus: AssessmentStatus,
    notes?: string,
  ) => {
    if (accountMode === 'firebase' && firebaseUser) {
      const ref = doc(db, 'assessments', assessmentId);
      const updatePayload: Record<string, unknown> = {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      };
      if (typeof notes === 'string' && nextStatus !== 'archived') {
        updatePayload.notes = notes.trim().slice(0, BLUEPRINT_LIMITS.notesMax);
      }
      try {
        await updateDoc(ref, updatePayload);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `assessments/${assessmentId}`);
      }
    } else if (accountMode === 'server') {
      const res = await apiFetch<{ assessment: CropAssessment }>(
        `/api/farmer/assessments/${encodeURIComponent(assessmentId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus, notes }),
        },
      );
      setServerFarmerAssessments((prev) =>
        prev.map((a) => (a.id === assessmentId ? res.assessment : a)),
      );
    } else if (accountMode === 'demo' && activeDemoId && localAccounts[activeDemoId]) {
      const updatedList = localAccounts[activeDemoId].assessments.map((a) =>
        a.id === assessmentId
          ? {
              ...a,
              status: nextStatus,
              notes: typeof notes === 'string' && nextStatus !== 'archived' ? notes : a.notes,
              updatedAtIso: new Date().toISOString(),
            }
          : a,
      );
      const updated = {
        ...localAccounts,
        [activeDemoId]: {
          ...localAccounts[activeDemoId],
          assessments: updatedList,
        },
      };
      setLocalAccounts(updated);
      saveLocalAccounts(updated);
    }
    showToast(`Assessment marked as ${nextStatus}`, 'info');
  };

  const deleteDraftAssessment = async (assessmentId: string) => {
    if (accountMode === 'firebase' && firebaseUser) {
      try {
        await deleteDoc(doc(db, 'assessments', assessmentId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `assessments/${assessmentId}`);
      }
    } else if (accountMode === 'server') {
      await apiFetch(`/api/farmer/assessments/${encodeURIComponent(assessmentId)}`, {
        method: 'DELETE',
      });
      setServerFarmerAssessments((prev) => prev.filter((a) => a.id !== assessmentId));
    } else if (accountMode === 'demo' && activeDemoId && localAccounts[activeDemoId]) {
      const updated = {
        ...localAccounts,
        [activeDemoId]: {
          ...localAccounts[activeDemoId],
          assessments: localAccounts[activeDemoId].assessments.filter((a) => a.id !== assessmentId),
        },
      };
      setLocalAccounts(updated);
      saveLocalAccounts(updated);
    }
    showToast('Draft assessment deleted', 'info');
  };

  const createBuyerInquiry = async (payload: NewInquiryPayload): Promise<BuyerInquiry> => {
    if (!profile) {
      throw new Error('No active farmer profile');
    }
    const id = makeCleanId('inq');
    const nowIso = new Date().toISOString();
    const inquiry: BuyerInquiry = {
      id,
      farmerId: profile.uid,
      buyerId: payload.buyerId,
      buyerName: payload.buyerName.trim().slice(0, BLUEPRINT_LIMITS.buyerNameMax),
      cropName: payload.cropName.trim().slice(0, BLUEPRINT_LIMITS.cropNameMax),
      offeredQuantityQuintals: Number(payload.offeredQuantityQuintals),
      expectedPricePerQuintal: Number(payload.expectedPricePerQuintal),
      farmerPhone: sanitizePhone(payload.farmerPhone),
      message: payload.message.trim().slice(0, BLUEPRINT_LIMITS.inquiryMessageMax),
      status: 'sent',
      buyerResponseStatus: 'Pending',
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    if (accountMode === 'firebase' && firebaseUser) {
      try {
        await setDoc(doc(db, 'buyerInquiries', id), {
          id: inquiry.id,
          farmerId: firebaseUser.uid,
          buyerId: inquiry.buyerId,
          buyerName: inquiry.buyerName,
          cropName: inquiry.cropName,
          offeredQuantityQuintals: inquiry.offeredQuantityQuintals,
          expectedPricePerQuintal: inquiry.expectedPricePerQuintal,
          farmerPhone: inquiry.farmerPhone,
          message: inquiry.message,
          status: 'sent',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `buyerInquiries/${id}`);
      }
    } else if (accountMode === 'server') {
      const res = await apiFetch<{ inquiry: BuyerInquiry }>('/api/farmer/inquiries', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setServerFarmerInquiries((prev) => [res.inquiry, ...prev]);
      showToast(`Produce offer sent to ${res.inquiry.buyerName}`, 'success');
      return res.inquiry;
    } else if (accountMode === 'demo' && activeDemoId && localAccounts[activeDemoId]) {
      const updated = {
        ...localAccounts,
        [activeDemoId]: {
          ...localAccounts[activeDemoId],
          inquiries: [inquiry, ...localAccounts[activeDemoId].inquiries],
        },
      };
      setLocalAccounts(updated);
      saveLocalAccounts(updated);
    }

    showToast(`Produce offer sent to ${inquiry.buyerName}`, 'success');
    return inquiry;
  };

  const withdrawBuyerInquiry = async (inquiryId: string) => {
    if (accountMode === 'firebase' && firebaseUser) {
      try {
        await updateDoc(doc(db, 'buyerInquiries', inquiryId), {
          status: 'withdrawn',
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `buyerInquiries/${inquiryId}`);
      }
    } else if (accountMode === 'server') {
      const res = await apiFetch<{ inquiry: BuyerInquiry }>(
        `/api/farmer/inquiries/${encodeURIComponent(inquiryId)}/withdraw`,
        { method: 'PATCH' },
      );
      setServerFarmerInquiries((prev) =>
        prev.map((i) => (i.id === inquiryId ? res.inquiry : i)),
      );
    } else if (accountMode === 'demo' && activeDemoId && localAccounts[activeDemoId]) {
      const updated = {
        ...localAccounts,
        [activeDemoId]: {
          ...localAccounts[activeDemoId],
          inquiries: localAccounts[activeDemoId].inquiries.map((inq) =>
            inq.id === inquiryId
              ? { ...inq, status: 'withdrawn' as const, updatedAtIso: new Date().toISOString() }
              : inq,
          ),
        },
      };
      setLocalAccounts(updated);
      saveLocalAccounts(updated);
    }
    showToast('Buyer offer withdrawn', 'info');
  };

  const seedDemoAssessmentsForCurrentUser = async () => {
    if (!profile) return;
    const samples = buildSampleAssessmentsForProfile(profile);
    for (const s of samples) {
      await createAssessment({
        cropName: s.cropName,
        location: s.location,
        state: s.state,
        farmAreaAcres: s.farmAreaAcres,
        totalFarmAreaAcres: s.totalFarmAreaAcres ?? profile.farmAreaAcres,
        damageType: s.damageType,
        sowingDate: s.sowingDate ?? '2026-08-15',
        damageDate: s.damageDate,
        notes: s.notes,
        imageName: s.imageName,
        imagePreviewDataUrl: s.imagePreviewDataUrl,
        demoDamagePercent: s.demoDamagePercent,
        demoSeverity: s.demoSeverity,
        demoEstimatedLossInr: s.demoEstimatedLossInr,
        demoAffectedAcres: s.demoAffectedAcres,
        status: s.status === 'draft' ? 'draft' : 'submitted',
      });
    }
  };

  // --- Buyer Operations ---
  const updateBuyerProfile = async (payload: BuyerProfileUpdatePayload) => {
    const res = await apiFetch<{ buyerProfile: BuyerProfile }>('/api/buyer/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    setBuyerProfile(res.buyerProfile);
    setLanguageState(res.buyerProfile.preferredLanguage);
    await Promise.all([refreshBuyerData(), refreshPublicCatalogs()]);
    showToast('Business profile updated', 'success');
  };

  const createBuyerListing = async (payload: BuyerListingPayload): Promise<BuyerListing> => {
    const res = await apiFetch<{ listing: BuyerListing }>('/api/buyer/listings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setBuyerListings((prev) => [res.listing, ...prev]);
    await refreshPublicCatalogs();
    showToast('Crop requirement listing published', 'success');
    return res.listing;
  };

  const updateBuyerListing = async (
    listingId: string,
    payload: BuyerListingPayload,
  ): Promise<BuyerListing> => {
    const res = await apiFetch<{ listing: BuyerListing }>(
      `/api/buyer/listings/${encodeURIComponent(listingId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    );
    setBuyerListings((prev) => prev.map((l) => (l.id === listingId ? res.listing : l)));
    await refreshPublicCatalogs();
    showToast('Crop requirement updated', 'success');
    return res.listing;
  };

  const deleteBuyerListing = async (listingId: string) => {
    await apiFetch(`/api/buyer/listings/${encodeURIComponent(listingId)}`, {
      method: 'DELETE',
    });
    setBuyerListings((prev) => prev.filter((l) => l.id !== listingId));
    await refreshPublicCatalogs();
    showToast('Crop listing deleted', 'info');
  };

  const respondToFarmerInquiry = async (
    inquiryId: string,
    buyerResponseStatus: BuyerResponseStatus,
    buyerResponseNote: string,
  ) => {
    const res = await apiFetch<{ inquiry: BuyerInquiry }>(
      `/api/buyer/inquiries/${encodeURIComponent(inquiryId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ buyerResponseStatus, buyerResponseNote }),
      },
    );
    setBuyerInquiries((prev) => prev.map((i) => (i.id === inquiryId ? res.inquiry : i)));
    showToast(`Enquiry updated to ${buyerResponseStatus}`, 'success');
  };

  // --- Admin Operations ---
  const reviewAssessment = async (
    assessmentId: string,
    demoReviewStatus: DemoReviewStatus,
    demoReviewNote: string,
  ) => {
    const res = await apiFetch<{ assessment: CropAssessment }>(
      `/api/admin/assessments/${encodeURIComponent(assessmentId)}/review`,
      {
        method: 'PATCH',
        body: JSON.stringify({ demoReviewStatus, demoReviewNote }),
      },
    );
    setAdminAssessments((prev) => prev.map((a) => (a.id === assessmentId ? res.assessment : a)));
    await refreshAdminData();
    showToast(`Report ${assessmentId} marked ${demoReviewStatus} (Demo)`, 'success');
  };

  const createAdvisory = async (payload: AdvisoryPayload): Promise<AgriculturalAdvisory> => {
    const res = await apiFetch<{ advisory: AgriculturalAdvisory }>('/api/admin/advisories', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAdminAdvisories((prev) => [res.advisory, ...prev]);
    await Promise.all([refreshPublicCatalogs(), refreshAdminData()]);
    showToast('Agricultural advisory saved', 'success');
    return res.advisory;
  };

  const updateAdvisory = async (
    advisoryId: string,
    payload: AdvisoryPayload,
  ): Promise<AgriculturalAdvisory> => {
    const res = await apiFetch<{ advisory: AgriculturalAdvisory }>(
      `/api/admin/advisories/${encodeURIComponent(advisoryId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    );
    setAdminAdvisories((prev) => prev.map((a) => (a.id === advisoryId ? res.advisory : a)));
    await Promise.all([refreshPublicCatalogs(), refreshAdminData()]);
    showToast('Advisory updated', 'success');
    return res.advisory;
  };

  const deleteAdvisory = async (advisoryId: string) => {
    await apiFetch(`/api/admin/advisories/${encodeURIComponent(advisoryId)}`, {
      method: 'DELETE',
    });
    setAdminAdvisories((prev) => prev.filter((a) => a.id !== advisoryId));
    await Promise.all([refreshPublicCatalogs(), refreshAdminData()]);
    showToast('Advisory removed', 'info');
  };

  const signOutAll = async () => {
    if (firebaseUser) {
      await signOutFirebase();
    }
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {
      // Ignore network errors on logout
    }
    authTokenRef.current = null;
    setAuthToken(null);
    setRole(null);
    setAccountMode(null);
    setActiveDemoId(null);
    setServerFarmerProfile(null);
    setServerFarmerAssessments([]);
    setServerFarmerInquiries([]);
    setBuyerProfile(null);
    setBuyerListings([]);
    setBuyerInquiries([]);
    setAdminProfile(null);
    setAdminOverview(null);
    setAdminAssessments([]);
    setAdminAdvisories([]);
    setActiveSectionState('dashboard');
    try {
      localStorage.removeItem(STORAGE_ACTIVE_DEMO_ID);
    } catch {
      // Ignore
    }
    void refreshAdminStatus();
  };

  const value: AppContextValue = {
    authLoading,
    firebaseUser,
    needsOnboarding,
    role,
    accountMode,
    profile,
    buyerProfile,
    adminProfile,
    adminAuthStatus,
    assessments,
    inquiries,
    marketplaceListings,
    advisories,
    buyerListings,
    buyerInquiries,
    adminOverview,
    adminAssessments,
    adminAdvisories,
    language,
    theme,
    activeSection,
    toast,
    setActiveSection,
    setLanguage,
    setTheme,
    toggleTheme,
    showToast,
    signInWithGoogle,
    openDemoPreset,
    registerFarmerServer,
    loginFarmerServer,
    registerBuyer,
    loginBuyer,
    bootstrapAdmin,
    loginAdmin,
    completeCloudRegistration,
    updateFarmerProfile,
    createAssessment,
    updateAssessmentStatus,
    deleteDraftAssessment,
    createBuyerInquiry,
    withdrawBuyerInquiry,
    seedDemoAssessmentsForCurrentUser,
    updateBuyerProfile,
    createBuyerListing,
    updateBuyerListing,
    deleteBuyerListing,
    respondToFarmerInquiry,
    refreshAdminData,
    reviewAssessment,
    createAdvisory,
    updateAdvisory,
    deleteAdvisory,
    signOutAll,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
