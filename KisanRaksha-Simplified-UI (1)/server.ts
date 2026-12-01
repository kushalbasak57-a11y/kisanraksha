import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';

type UserRole = 'farmer' | 'buyer' | 'admin';
type Language = 'en' | 'hi' | 'mr' | 'pa';
type DemoReviewStatus = 'Pending' | 'Under Review' | 'Verified' | 'Rejected';
type BuyerResponseStatus = 'Pending' | 'Under Review' | 'Accepted' | 'Rejected';

interface StoredFarmer {
  uid: string;
  passwordHash: string;
  passwordSalt: string;
  fullName: string;
  phone: string;
  phoneDigits: string;
  email: string;
  village: string;
  district: string;
  state: string;
  farmAreaAcres: number;
  primaryCrops: string[];
  preferredLanguage: Language;
  kisanCardId: string;
  createdAtIso: string;
  updatedAtIso: string;
}

interface StoredBuyer {
  uid: string;
  passwordHash: string;
  passwordSalt: string;
  businessName: string;
  phone: string;
  phoneDigits: string;
  businessType: string;
  location: string;
  state: string;
  contactPerson: string;
  preferredLanguage: Language;
  createdAtIso: string;
  updatedAtIso: string;
}

interface StoredAdminCredential {
  uid: string;
  fullName: string;
  email: string;
  departmentLabel: string;
  passwordHash: string;
  passwordSalt: string;
  createdAtIso: string;
}

interface StoredAssessment {
  id: string;
  farmerId: string;
  farmerName: string;
  farmerPhone: string;
  cropName: string;
  location: string;
  state: string;
  farmAreaAcres: number;
  totalFarmAreaAcres?: number;
  damageType: string;
  sowingDate?: string;
  damageDate: string;
  notes: string;
  imageName: string;
  imagePreviewDataUrl: string;
  demoDamagePercent: number;
  demoSeverity: 'Low' | 'Moderate' | 'High' | 'Severe';
  demoEstimatedLossInr: number;
  demoAffectedAcres: number;
  isDemoEstimate: true;
  status: 'draft' | 'submitted' | 'archived';
  demoReviewStatus: DemoReviewStatus;
  demoReviewNote: string;
  reviewedAtIso?: string;
  createdAtIso: string;
  updatedAtIso: string;
}

interface StoredBuyerListing {
  id: string;
  ownerBuyerUid: string;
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
  isDemoListing: false;
  status: 'open' | 'closed';
  createdAtIso: string;
  updatedAtIso: string;
}

interface StoredInquiry {
  id: string;
  farmerId: string;
  farmerName: string;
  farmerLocation: string;
  buyerId: string;
  ownerBuyerUid?: string;
  buyerName: string;
  cropName: string;
  offeredQuantityQuintals: number;
  expectedPricePerQuintal: number;
  farmerPhone: string;
  message: string;
  status: 'sent' | 'withdrawn';
  buyerResponseStatus: BuyerResponseStatus;
  buyerResponseNote: string;
  createdAtIso: string;
  updatedAtIso: string;
}

interface StoredAdvisory {
  id: string;
  title: string;
  crop: string;
  targetState: string;
  priority: 'Normal' | 'Alert' | 'Urgent';
  message: string;
  status: 'published' | 'archived';
  createdBy: string;
  isDemoAdvisory: true;
  createdAtIso: string;
  updatedAtIso: string;
}

interface KisanDatabase {
  adminCredential: StoredAdminCredential | null;
  farmers: StoredFarmer[];
  buyers: StoredBuyer[];
  assessments: StoredAssessment[];
  buyerListings: StoredBuyerListing[];
  inquiries: StoredInquiry[];
  advisories: StoredAdvisory[];
}

interface SessionTokenPayload {
  uid: string;
  role: UserRole;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  auth?: SessionTokenPayload;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'kisanraksha-db.json');
const SESSION_COOKIE_NAME = 'kr_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const VALID_DAMAGE_TYPES = new Set([
  'flood',
  'drought',
  'hailstorm',
  'pest',
  'disease',
  'unseasonal_rain',
  'windstorm',
]);
const VALID_LANGUAGES = new Set<Language>(['en', 'hi', 'mr', 'pa']);
const VALID_REVIEW_STATUSES = new Set<DemoReviewStatus>([
  'Pending',
  'Under Review',
  'Verified',
  'Rejected',
]);
const VALID_BUYER_RESPONSE_STATUSES = new Set<BuyerResponseStatus>([
  'Pending',
  'Under Review',
  'Accepted',
  'Rejected',
]);
const VALID_PRIORITIES = new Set(['Normal', 'Alert', 'Urgent']);

function createDefaultDb(): KisanDatabase {
  const now = new Date().toISOString();
  return {
    adminCredential: null,
    farmers: [],
    buyers: [],
    assessments: [],
    buyerListings: [],
    inquiries: [],
    advisories: [
      {
        id: 'adv-sample-rabi-01',
        title: 'Sample Advisory: Timely Reporting for Unseasonal Rain & Hail',
        crop: 'Wheat',
        targetState: 'All States',
        priority: 'Alert',
        message:
          'Demo advisory notice: Farmers experiencing localized hailstorm or waterlogging damage should record clear field photos with plot area and sowing date within 72 hours for planning and reference.',
        status: 'published',
        createdBy: 'Advisory Desk (Sample)',
        isDemoAdvisory: true,
        createdAtIso: now,
        updatedAtIso: now,
      },
      {
        id: 'adv-sample-onion-02',
        title: 'Sample Advisory: Post-Harvest Curing & Moisture Check',
        crop: 'Onion',
        targetState: 'Maharashtra',
        priority: 'Normal',
        message:
          'Demo advisory notice: Cure harvested onion bulbs in shaded ventilated sheds to keep moisture within buyer specifications (<= 14%) before submitting produce offers.',
        status: 'published',
        createdBy: 'Advisory Desk (Sample)',
        isDemoAdvisory: true,
        createdAtIso: now,
        updatedAtIso: now,
      },
    ],
  };
}

function loadDb(): KisanDatabase {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_PATH)) {
      const initial = createDefaultDb();
      saveDb(initial);
      return initial;
    }
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<KisanDatabase>;
    return {
      adminCredential: parsed.adminCredential ?? null,
      farmers: Array.isArray(parsed.farmers) ? parsed.farmers : [],
      buyers: Array.isArray(parsed.buyers) ? parsed.buyers : [],
      assessments: Array.isArray(parsed.assessments) ? parsed.assessments : [],
      buyerListings: Array.isArray(parsed.buyerListings) ? parsed.buyerListings : [],
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
      advisories: Array.isArray(parsed.advisories) ? parsed.advisories : [],
    };
  } catch (err) {
    console.error('Failed to load DB, initializing fresh store:', err);
    return createDefaultDb();
  }
}

function saveDb(db: KisanDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

let dbState: KisanDatabase = loadDb();

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function safeCompareSecret(input: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function signSessionToken(uid: string, role: UserRole): string {
  const payload: SessionTokenPayload = {
    uid,
    role,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionTokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionTokenPayload;
    if (!parsed || typeof parsed.uid !== 'string' || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Date.now()) return null;
    if (parsed.role !== 'farmer' && parsed.role !== 'buyer' && parsed.role !== 'admin') return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isHttps) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isHttps) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function sanitizeString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, '').slice(-10);
}

function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '******';
  return `+91 ${digits.slice(0, 5)}-XX${digits.slice(-3)}`;
}

function makeCleanId(prefix: string): string {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
}

function publicFarmer(f: StoredFarmer) {
  return {
    uid: f.uid,
    fullName: f.fullName,
    phone: f.phone,
    email: f.email,
    village: f.village,
    district: f.district,
    state: f.state,
    farmAreaAcres: f.farmAreaAcres,
    primaryCrops: f.primaryCrops,
    preferredLanguage: f.preferredLanguage,
    kisanCardId: f.kisanCardId,
    createdAtIso: f.createdAtIso,
    updatedAtIso: f.updatedAtIso,
  };
}

function publicBuyer(b: StoredBuyer) {
  return {
    uid: b.uid,
    businessName: b.businessName,
    phone: b.phone,
    businessType: b.businessType,
    location: b.location,
    state: b.state,
    contactPerson: b.contactPerson,
    preferredLanguage: b.preferredLanguage,
    createdAtIso: b.createdAtIso,
    updatedAtIso: b.updatedAtIso,
  };
}

function extractToken(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return { token: authHeader.slice(7).trim(), viaCookie: false };
  }
  const cookies = parseCookies(req);
  if (cookies[SESSION_COOKIE_NAME]) {
    return { token: cookies[SESSION_COOKIE_NAME], viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function verifyCsrfIfCookieWrite(req: Request): boolean {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return true;
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }
  return false;
}

function requireAuth(allowedRoles?: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const { token, viaCookie } = extractToken(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (viaCookie && !verifyCsrfIfCookieWrite(req)) {
      res.status(403).json({ error: 'CSRF check failed for cookie-authenticated write.' });
      return;
    }
    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
      return;
    }
    if (allowedRoles && !allowedRoles.includes(payload.role)) {
      res.status(403).json({ error: 'Access denied for your account role.' });
      return;
    }
    req.auth = payload;
    next();
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, persistence: 'file-db' });
  });

  // --- Admin Auth Status / Setup / Login ---
  app.get('/api/auth/admin/status', (_req, res) => {
    const configuredViaEnv = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    res.json({
      configuredViaEnv,
      claimed: Boolean(dbState.adminCredential),
    });
  });

  app.post('/api/auth/admin/bootstrap', (req, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      res.status(403).json({
        error: 'Admin passcode is configured via environment secret. Use Admin Sign In.',
      });
      return;
    }
    if (dbState.adminCredential) {
      res.status(409).json({
        error: 'Admin credential has already been claimed. Use Admin Sign In.',
      });
      return;
    }

    const fullName = sanitizeString(req.body?.fullName, 80) || 'District Nodal Officer (Demo)';
    const email = sanitizeString(req.body?.email, 120) || 'admin@kisanraksha.demo';
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 6 || password.length > 72) {
      res.status(400).json({ error: 'Admin password must be between 6 and 72 characters.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const adminCred: StoredAdminCredential = {
      uid: 'admin-primary',
      fullName,
      email,
      departmentLabel: 'Agricultural Demo Review Desk (Non-Official)',
      passwordHash: hash,
      passwordSalt: salt,
      createdAtIso: new Date().toISOString(),
    };
    dbState.adminCredential = adminCred;
    saveDb(dbState);

    const token = signSessionToken(adminCred.uid, 'admin');
    setSessionCookie(req, res, token);
    res.status(201).json({
      token,
      role: 'admin',
      admin: {
        uid: adminCred.uid,
        fullName: adminCred.fullName,
        email: adminCred.email,
        departmentLabel: adminCred.departmentLabel,
        preferredLanguage: 'en' as Language,
      },
    });
  });

  app.post('/api/auth/admin/login', (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    const langInput = sanitizeString(req.body?.preferredLanguage, 4) as Language;
    const preferredLanguage: Language = VALID_LANGUAGES.has(langInput) ? langInput : 'en';

    if (!password) {
      res.status(400).json({ error: 'Please enter the admin password.' });
      return;
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      if (!safeCompareSecret(password, envPasscode)) {
        res.status(401).json({ error: 'Incorrect admin passcode.' });
        return;
      }
      const adminProfile = {
        uid: 'admin-env',
        fullName: dbState.adminCredential?.fullName || 'Agricultural Demo Reviewer',
        email: dbState.adminCredential?.email || 'admin@kisanraksha.demo',
        departmentLabel: 'Agricultural Demo Review Desk (Non-Official)',
        preferredLanguage,
      };
      const token = signSessionToken(adminProfile.uid, 'admin');
      setSessionCookie(req, res, token);
      res.json({ token, role: 'admin', admin: adminProfile });
      return;
    }

    if (!dbState.adminCredential) {
      res.status(400).json({
        error: 'Admin password has not been set up yet. Complete the first-run Admin Setup form.',
      });
      return;
    }

    const ok = verifyPassword(
      password,
      dbState.adminCredential.passwordSalt,
      dbState.adminCredential.passwordHash,
    );
    if (!ok) {
      res.status(401).json({ error: 'Incorrect admin password.' });
      return;
    }

    const adminProfile = {
      uid: dbState.adminCredential.uid,
      fullName: dbState.adminCredential.fullName,
      email: dbState.adminCredential.email,
      departmentLabel: dbState.adminCredential.departmentLabel,
      preferredLanguage,
    };
    const token = signSessionToken(adminProfile.uid, 'admin');
    setSessionCookie(req, res, token);
    res.json({ token, role: 'admin', admin: adminProfile });
  });

  // --- Farmer Auth ---
  app.post('/api/auth/farmer/register', (req, res) => {
    const fullName = sanitizeString(req.body?.fullName, 80);
    const phone = sanitizeString(req.body?.phone, 20).replace(/[^0-9+\-\s]/g, '');
    const phoneDigits = normalizePhoneDigits(phone);
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    const email = sanitizeString(req.body?.email, 120);
    const village = sanitizeString(req.body?.village, 80);
    const district = sanitizeString(req.body?.district, 80);
    const state = sanitizeString(req.body?.state, 60);
    const farmAreaAcres = Number(req.body?.farmAreaAcres);
    const kisanCardId = sanitizeString(req.body?.kisanCardId, 40);
    const langInput = sanitizeString(req.body?.preferredLanguage, 4) as Language;
    const preferredLanguage: Language = VALID_LANGUAGES.has(langInput) ? langInput : 'en';

    const rawCrops = Array.isArray(req.body?.primaryCrops) ? req.body.primaryCrops : ['Wheat'];
    const primaryCrops = rawCrops
      .filter((c: unknown): c is string => typeof c === 'string' && c.trim().length >= 2)
      .map((c: string) => c.trim().slice(0, 60))
      .slice(0, 10);
    if (primaryCrops.length === 0) primaryCrops.push('Wheat');

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }
    if (phoneDigits.length < 7 || !/^[0-9+\-\s]{7,20}$/.test(phone)) {
      res.status(400).json({ error: 'Enter a valid mobile number (7–20 digits).' });
      return;
    }
    if (password.length < 6 || password.length > 72) {
      res.status(400).json({ error: 'Password must be between 6 and 72 characters.' });
      return;
    }
    if (village.length < 2 || district.length < 2 || state.length < 2) {
      res.status(400).json({ error: 'Village, District, and State are required.' });
      return;
    }
    if (!Number.isFinite(farmAreaAcres) || farmAreaAcres < 0.1 || farmAreaAcres > 10000) {
      res.status(400).json({ error: 'Farm area must be between 0.1 and 10,000 acres.' });
      return;
    }

    const exists = dbState.farmers.some((f) => f.phoneDigits === phoneDigits);
    if (exists) {
      res.status(409).json({ error: 'A farmer account with this mobile number already exists.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const nowIso = new Date().toISOString();
    const newFarmer: StoredFarmer = {
      uid: makeCleanId('farmer'),
      passwordHash: hash,
      passwordSalt: salt,
      fullName,
      phone,
      phoneDigits,
      email,
      village,
      district,
      state,
      farmAreaAcres: Number(farmAreaAcres.toFixed(2)),
      primaryCrops,
      preferredLanguage,
      kisanCardId,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    dbState.farmers.push(newFarmer);
    saveDb(dbState);

    const token = signSessionToken(newFarmer.uid, 'farmer');
    setSessionCookie(req, res, token);
    res.status(201).json({
      token,
      role: 'farmer',
      profile: publicFarmer(newFarmer),
      assessments: [],
      inquiries: [],
    });
  });

  app.post('/api/auth/farmer/login', (req, res) => {
    const phone = sanitizeString(req.body?.phone, 20);
    const phoneDigits = normalizePhoneDigits(phone);
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

    if (phoneDigits.length < 7 || !password) {
      res.status(400).json({ error: 'Enter your registered mobile number and password.' });
      return;
    }

    const farmer = dbState.farmers.find((f) => f.phoneDigits === phoneDigits);
    if (!farmer || !verifyPassword(password, farmer.passwordSalt, farmer.passwordHash)) {
      res.status(401).json({ error: 'Invalid mobile number or password.' });
      return;
    }

    const token = signSessionToken(farmer.uid, 'farmer');
    setSessionCookie(req, res, token);

    const assessments = dbState.assessments
      .filter((a) => a.farmerId === farmer.uid)
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
    const inquiries = dbState.inquiries
      .filter((i) => i.farmerId === farmer.uid)
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));

    res.json({
      token,
      role: 'farmer',
      profile: publicFarmer(farmer),
      assessments,
      inquiries,
    });
  });

  // --- Buyer Auth ---
  app.post('/api/auth/buyer/register', (req, res) => {
    const businessName = sanitizeString(req.body?.businessName, 100);
    const phone = sanitizeString(req.body?.phone, 20).replace(/[^0-9+\-\s]/g, '');
    const phoneDigits = normalizePhoneDigits(phone);
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    const businessType = sanitizeString(req.body?.businessType, 60);
    const location = sanitizeString(req.body?.location, 140);
    const state = sanitizeString(req.body?.state, 60);
    const contactPerson = sanitizeString(req.body?.contactPerson, 80) || businessName;
    const langInput = sanitizeString(req.body?.preferredLanguage, 4) as Language;
    const preferredLanguage: Language = VALID_LANGUAGES.has(langInput) ? langInput : 'en';

    if (businessName.length < 2) {
      res.status(400).json({ error: 'Business name must be at least 2 characters.' });
      return;
    }
    if (phoneDigits.length < 7 || !/^[0-9+\-\s]{7,20}$/.test(phone)) {
      res.status(400).json({ error: 'Enter a valid mobile number (7–20 digits).' });
      return;
    }
    if (password.length < 6 || password.length > 72) {
      res.status(400).json({ error: 'Password must be between 6 and 72 characters.' });
      return;
    }
    if (businessType.length < 2 || location.length < 2 || state.length < 2) {
      res.status(400).json({ error: 'Business type, location, and state are required.' });
      return;
    }

    const exists = dbState.buyers.some((b) => b.phoneDigits === phoneDigits);
    if (exists) {
      res.status(409).json({ error: 'A buyer account with this mobile number already exists.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const nowIso = new Date().toISOString();
    const newBuyer: StoredBuyer = {
      uid: makeCleanId('buyer'),
      passwordHash: hash,
      passwordSalt: salt,
      businessName,
      phone,
      phoneDigits,
      businessType,
      location,
      state,
      contactPerson,
      preferredLanguage,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    dbState.buyers.push(newBuyer);
    saveDb(dbState);

    const token = signSessionToken(newBuyer.uid, 'buyer');
    setSessionCookie(req, res, token);
    res.status(201).json({
      token,
      role: 'buyer',
      buyerProfile: publicBuyer(newBuyer),
    });
  });

  app.post('/api/auth/buyer/login', (req, res) => {
    const phone = sanitizeString(req.body?.phone, 20);
    const phoneDigits = normalizePhoneDigits(phone);
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

    if (phoneDigits.length < 7 || !password) {
      res.status(400).json({ error: 'Enter your registered buyer mobile number and password.' });
      return;
    }

    const buyer = dbState.buyers.find((b) => b.phoneDigits === phoneDigits);
    if (!buyer || !verifyPassword(password, buyer.passwordSalt, buyer.passwordHash)) {
      res.status(401).json({ error: 'Invalid buyer mobile number or password.' });
      return;
    }

    const token = signSessionToken(buyer.uid, 'buyer');
    setSessionCookie(req, res, token);
    res.json({
      token,
      role: 'buyer',
      buyerProfile: publicBuyer(buyer),
    });
  });

  // --- Session Restore & Logout ---
  app.get('/api/auth/session', (req, res) => {
    const { token } = extractToken(req);
    if (!token) {
      res.json({ authenticated: false });
      return;
    }
    const payload = verifySessionToken(token);
    if (!payload) {
      res.json({ authenticated: false });
      return;
    }

    if (payload.role === 'farmer') {
      const farmer = dbState.farmers.find((f) => f.uid === payload.uid);
      if (!farmer) {
        res.json({ authenticated: false });
        return;
      }
      const assessments = dbState.assessments
        .filter((a) => a.farmerId === farmer.uid)
        .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
      const inquiries = dbState.inquiries
        .filter((i) => i.farmerId === farmer.uid)
        .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
      res.json({
        authenticated: true,
        token,
        role: 'farmer',
        profile: publicFarmer(farmer),
        assessments,
        inquiries,
      });
      return;
    }

    if (payload.role === 'buyer') {
      const buyer = dbState.buyers.find((b) => b.uid === payload.uid);
      if (!buyer) {
        res.json({ authenticated: false });
        return;
      }
      res.json({
        authenticated: true,
        token,
        role: 'buyer',
        buyerProfile: publicBuyer(buyer),
      });
      return;
    }

    res.json({
      authenticated: true,
      token,
      role: 'admin',
      admin: {
        uid: payload.uid,
        fullName: dbState.adminCredential?.fullName || 'Agricultural Demo Reviewer',
        email: dbState.adminCredential?.email || 'admin@kisanraksha.demo',
        departmentLabel: 'Agricultural Demo Review Desk (Non-Official)',
        preferredLanguage: 'en' as Language,
      },
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // --- Shared Public Marketplace Listings & Advisories ---
  app.get('/api/marketplace/listings', (_req, res) => {
    const openListings = dbState.buyerListings
      .filter((l) => l.status === 'open')
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
    res.json({ listings: openListings });
  });

  app.get('/api/advisories', (_req, res) => {
    const published = dbState.advisories
      .filter((a) => a.status === 'published')
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
    res.json({ advisories: published });
  });

  // --- Farmer Protected Routes ---
  app.put('/api/farmer/profile', requireAuth(['farmer']), (req: AuthenticatedRequest, res) => {
    const farmer = dbState.farmers.find((f) => f.uid === req.auth!.uid);
    if (!farmer) {
      res.status(404).json({ error: 'Farmer profile not found.' });
      return;
    }

    const fullName = sanitizeString(req.body?.fullName, 80);
    const phone = sanitizeString(req.body?.phone, 20).replace(/[^0-9+\-\s]/g, '');
    const phoneDigits = normalizePhoneDigits(phone);
    const village = sanitizeString(req.body?.village, 80);
    const district = sanitizeString(req.body?.district, 80);
    const state = sanitizeString(req.body?.state, 60);
    const farmAreaAcres = Number(req.body?.farmAreaAcres);
    const kisanCardId = sanitizeString(req.body?.kisanCardId, 40);
    const langInput = sanitizeString(req.body?.preferredLanguage, 4) as Language;

    if (fullName.length < 2 || village.length < 2 || district.length < 2 || state.length < 2) {
      res.status(400).json({ error: 'Name, village, district, and state are required.' });
      return;
    }
    if (phoneDigits.length < 7 || !/^[0-9+\-\s]{7,20}$/.test(phone)) {
      res.status(400).json({ error: 'Valid mobile number is required.' });
      return;
    }
    const duplicate = dbState.farmers.some(
      (f) => f.uid !== farmer.uid && f.phoneDigits === phoneDigits,
    );
    if (duplicate) {
      res.status(409).json({ error: 'Another farmer account already uses this mobile number.' });
      return;
    }
    if (!Number.isFinite(farmAreaAcres) || farmAreaAcres < 0.1 || farmAreaAcres > 10000) {
      res.status(400).json({ error: 'Valid farm area between 0.1 and 10,000 acres is required.' });
      return;
    }

    const rawCrops = Array.isArray(req.body?.primaryCrops)
      ? req.body.primaryCrops
      : farmer.primaryCrops;
    const primaryCrops = rawCrops
      .filter((c: unknown): c is string => typeof c === 'string' && c.trim().length >= 2)
      .map((c: string) => c.trim().slice(0, 60))
      .slice(0, 10);
    if (primaryCrops.length === 0) primaryCrops.push('Wheat');

    farmer.fullName = fullName;
    farmer.phone = phone;
    farmer.phoneDigits = phoneDigits;
    farmer.village = village;
    farmer.district = district;
    farmer.state = state;
    farmer.farmAreaAcres = Number(farmAreaAcres.toFixed(2));
    farmer.primaryCrops = primaryCrops;
    farmer.kisanCardId = kisanCardId;
    if (VALID_LANGUAGES.has(langInput)) {
      farmer.preferredLanguage = langInput;
    }
    farmer.updatedAtIso = new Date().toISOString();

    saveDb(dbState);
    res.json({ profile: publicFarmer(farmer) });
  });

  app.post('/api/farmer/assessments', requireAuth(['farmer']), (req: AuthenticatedRequest, res) => {
    const farmer = dbState.farmers.find((f) => f.uid === req.auth!.uid);
    if (!farmer) {
      res.status(404).json({ error: 'Farmer profile not found.' });
      return;
    }

    const id = sanitizeString(req.body?.id, 128);
    const cropName = sanitizeString(req.body?.cropName, 60);
    const location = sanitizeString(req.body?.location, 140);
    const state = sanitizeString(req.body?.state, 60);
    const damageType = sanitizeString(req.body?.damageType, 30);
    const damageDate = sanitizeString(req.body?.damageDate, 20);
    const sowingDate = sanitizeString(req.body?.sowingDate, 20);
    const notes = sanitizeString(req.body?.notes, 500);
    const imageName = sanitizeString(req.body?.imageName, 160);
    const imagePreviewDataUrl = sanitizeString(req.body?.imagePreviewDataUrl, 200000);
    const farmAreaAcres = Number(req.body?.farmAreaAcres);
    const totalFarmAreaAcres = Number(req.body?.totalFarmAreaAcres || farmAreaAcres);
    const demoDamagePercent = Math.round(Number(req.body?.demoDamagePercent ?? 0));
    const demoEstimatedLossInr = Math.max(0, Math.round(Number(req.body?.demoEstimatedLossInr ?? 0)));
    const demoAffectedAcres = Number(req.body?.demoAffectedAcres ?? 0);
    const demoSeverity = sanitizeString(req.body?.demoSeverity, 20) as StoredAssessment['demoSeverity'];
    const status = req.body?.status === 'draft' ? 'draft' : 'submitted';

    if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
      res.status(400).json({ error: 'Invalid assessment ID.' });
      return;
    }
    if (cropName.length < 2 || location.length < 2 || state.length < 2) {
      res.status(400).json({ error: 'Crop, location, and state are required.' });
      return;
    }
    if (!VALID_DAMAGE_TYPES.has(damageType)) {
      res.status(400).json({ error: 'Invalid damage type.' });
      return;
    }
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(damageDate)) {
      res.status(400).json({ error: 'Invalid damage date.' });
      return;
    }
    if (!Number.isFinite(farmAreaAcres) || farmAreaAcres < 0.1 || farmAreaAcres > 10000) {
      res.status(400).json({ error: 'Invalid affected farm area.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const record: StoredAssessment = {
      id,
      farmerId: farmer.uid,
      farmerName: farmer.fullName,
      farmerPhone: farmer.phone,
      cropName,
      location,
      state,
      farmAreaAcres: Number(farmAreaAcres.toFixed(2)),
      totalFarmAreaAcres: Number(Math.max(farmAreaAcres, totalFarmAreaAcres).toFixed(2)),
      damageType,
      sowingDate: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(sowingDate) ? sowingDate : undefined,
      damageDate,
      notes,
      imageName,
      imagePreviewDataUrl,
      demoDamagePercent: Math.max(0, Math.min(100, demoDamagePercent)),
      demoSeverity: ['Low', 'Moderate', 'High', 'Severe'].includes(demoSeverity)
        ? demoSeverity
        : 'Moderate',
      demoEstimatedLossInr,
      demoAffectedAcres: Number(Math.min(farmAreaAcres, Math.max(0, demoAffectedAcres)).toFixed(2)),
      isDemoEstimate: true,
      status,
      demoReviewStatus: 'Pending',
      demoReviewNote: '',
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    dbState.assessments.unshift(record);
    saveDb(dbState);
    res.status(201).json({ assessment: record });
  });

  app.patch('/api/farmer/assessments/:id', requireAuth(['farmer']), (req: AuthenticatedRequest, res) => {
    const assessment = dbState.assessments.find(
      (a) => a.id === req.params.id && a.farmerId === req.auth!.uid,
    );
    if (!assessment) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    if (assessment.status === 'archived') {
      res.status(400).json({ error: 'Archived assessments cannot be modified.' });
      return;
    }

    const nextStatus = req.body?.status;
    if (nextStatus !== 'draft' && nextStatus !== 'submitted' && nextStatus !== 'archived') {
      res.status(400).json({ error: 'Invalid status transition.' });
      return;
    }

    if (typeof req.body?.notes === 'string' && nextStatus !== 'archived') {
      assessment.notes = req.body.notes.trim().slice(0, 500);
    }
    assessment.status = nextStatus;
    assessment.updatedAtIso = new Date().toISOString();
    saveDb(dbState);
    res.json({ assessment });
  });

  app.delete('/api/farmer/assessments/:id', requireAuth(['farmer']), (req: AuthenticatedRequest, res) => {
    const idx = dbState.assessments.findIndex(
      (a) => a.id === req.params.id && a.farmerId === req.auth!.uid,
    );
    if (idx === -1) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    if (dbState.assessments[idx].status !== 'draft') {
      res.status(400).json({ error: 'Only draft assessments can be deleted.' });
      return;
    }
    dbState.assessments.splice(idx, 1);
    saveDb(dbState);
    res.json({ ok: true });
  });

  app.post('/api/farmer/inquiries', requireAuth(['farmer']), (req: AuthenticatedRequest, res) => {
    const farmer = dbState.farmers.find((f) => f.uid === req.auth!.uid);
    if (!farmer) {
      res.status(404).json({ error: 'Farmer profile not found.' });
      return;
    }

    const buyerId = sanitizeString(req.body?.buyerId, 64);
    const buyerName = sanitizeString(req.body?.buyerName, 100);
    const cropName = sanitizeString(req.body?.cropName, 60);
    const offeredQuantityQuintals = Number(req.body?.offeredQuantityQuintals);
    const expectedPricePerQuintal = Number(req.body?.expectedPricePerQuintal);
    const farmerPhone = sanitizeString(req.body?.farmerPhone, 20).replace(/[^0-9+\-\s]/g, '');
    const message = sanitizeString(req.body?.message, 400);

    if (!buyerId || !/^[a-zA-Z0-9_-]+$/.test(buyerId)) {
      res.status(400).json({ error: 'Invalid buyer listing ID.' });
      return;
    }
    if (buyerName.length < 2 || cropName.length < 2) {
      res.status(400).json({ error: 'Buyer name and crop are required.' });
      return;
    }
    if (!Number.isFinite(offeredQuantityQuintals) || offeredQuantityQuintals <= 0 || offeredQuantityQuintals > 50000) {
      res.status(400).json({ error: 'Enter a valid quantity in quintals.' });
      return;
    }
    if (!Number.isFinite(expectedPricePerQuintal) || expectedPricePerQuintal <= 0 || expectedPricePerQuintal > 500000) {
      res.status(400).json({ error: 'Enter a valid expected price per quintal.' });
      return;
    }

    const realListing = dbState.buyerListings.find((l) => l.id === buyerId);
    const nowIso = new Date().toISOString();
    const inquiry: StoredInquiry = {
      id: makeCleanId('inq'),
      farmerId: farmer.uid,
      farmerName: farmer.fullName,
      farmerLocation: `${farmer.village}, ${farmer.district}, ${farmer.state}`,
      buyerId,
      ownerBuyerUid: realListing?.ownerBuyerUid,
      buyerName: realListing ? realListing.buyerName : buyerName,
      cropName,
      offeredQuantityQuintals,
      expectedPricePerQuintal,
      farmerPhone: farmerPhone || farmer.phone,
      message,
      status: 'sent',
      buyerResponseStatus: 'Pending',
      buyerResponseNote: '',
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    dbState.inquiries.unshift(inquiry);
    saveDb(dbState);
    res.status(201).json({ inquiry });
  });

  app.patch('/api/farmer/inquiries/:id/withdraw', requireAuth(['farmer']), (req: AuthenticatedRequest, res) => {
    const inquiry = dbState.inquiries.find(
      (i) => i.id === req.params.id && i.farmerId === req.auth!.uid,
    );
    if (!inquiry) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }
    if (inquiry.status === 'withdrawn') {
      res.status(400).json({ error: 'Enquiry is already withdrawn.' });
      return;
    }
    inquiry.status = 'withdrawn';
    inquiry.updatedAtIso = new Date().toISOString();
    saveDb(dbState);
    res.json({ inquiry });
  });

  // --- Buyer Protected Routes ---
  app.put('/api/buyer/profile', requireAuth(['buyer']), (req: AuthenticatedRequest, res) => {
    const buyer = dbState.buyers.find((b) => b.uid === req.auth!.uid);
    if (!buyer) {
      res.status(404).json({ error: 'Buyer profile not found.' });
      return;
    }

    const businessName = sanitizeString(req.body?.businessName, 100);
    const phone = sanitizeString(req.body?.phone, 20).replace(/[^0-9+\-\s]/g, '');
    const phoneDigits = normalizePhoneDigits(phone);
    const businessType = sanitizeString(req.body?.businessType, 60);
    const location = sanitizeString(req.body?.location, 140);
    const state = sanitizeString(req.body?.state, 60);
    const contactPerson = sanitizeString(req.body?.contactPerson, 80) || businessName;
    const langInput = sanitizeString(req.body?.preferredLanguage, 4) as Language;

    if (businessName.length < 2 || businessType.length < 2 || location.length < 2 || state.length < 2) {
      res.status(400).json({ error: 'Business name, type, location, and state are required.' });
      return;
    }
    if (phoneDigits.length < 7) {
      res.status(400).json({ error: 'Valid mobile number is required.' });
      return;
    }
    const duplicate = dbState.buyers.some(
      (b) => b.uid !== buyer.uid && b.phoneDigits === phoneDigits,
    );
    if (duplicate) {
      res.status(409).json({ error: 'Another buyer account uses this mobile number.' });
      return;
    }

    buyer.businessName = businessName;
    buyer.phone = phone;
    buyer.phoneDigits = phoneDigits;
    buyer.businessType = businessType;
    buyer.location = location;
    buyer.state = state;
    buyer.contactPerson = contactPerson;
    if (VALID_LANGUAGES.has(langInput)) {
      buyer.preferredLanguage = langInput;
    }
    buyer.updatedAtIso = new Date().toISOString();

    // Sync buyer metadata onto their open listings
    for (const listing of dbState.buyerListings) {
      if (listing.ownerBuyerUid === buyer.uid) {
        listing.buyerName = buyer.businessName;
        listing.organizationType = buyer.businessType;
        listing.organizationTypeHi = buyer.businessType;
        listing.contactPerson = buyer.contactPerson;
        listing.demoPhoneMasked = maskPhone(buyer.phone);
      }
    }

    saveDb(dbState);
    res.json({ buyerProfile: publicBuyer(buyer) });
  });

  app.get('/api/buyer/listings', requireAuth(['buyer']), (req: AuthenticatedRequest, res) => {
    const listings = dbState.buyerListings
      .filter((l) => l.ownerBuyerUid === req.auth!.uid)
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
    res.json({ listings });
  });

  app.post('/api/buyer/listings', requireAuth(['buyer']), (req: AuthenticatedRequest, res) => {
    const buyer = dbState.buyers.find((b) => b.uid === req.auth!.uid);
    if (!buyer) {
      res.status(404).json({ error: 'Buyer account not found.' });
      return;
    }

    const requiredCrop = sanitizeString(req.body?.requiredCrop, 60);
    const quantityQuintals = Number(req.body?.quantityQuintals);
    const offeredPricePerQuintal = Number(req.body?.offeredPricePerQuintal);
    const qualityRequirements = sanitizeString(req.body?.qualityRequirements, 260);
    const location = sanitizeString(req.body?.location, 140) || buyer.location;
    const state = sanitizeString(req.body?.state, 60) || buyer.state;
    const moistureMaxPercent = Number(req.body?.moistureMaxPercent ?? 12);
    const paymentTerms =
      sanitizeString(req.body?.paymentTerms, 180) || 'Bank NEFT/UPI within 48 hours of weighing';
    const pickupAvailable = Boolean(req.body?.pickupAvailable);
    const status = req.body?.status === 'closed' ? 'closed' : 'open';

    if (requiredCrop.length < 2) {
      res.status(400).json({ error: 'Required crop name is mandatory.' });
      return;
    }
    if (!Number.isFinite(quantityQuintals) || quantityQuintals <= 0 || quantityQuintals > 50000) {
      res.status(400).json({ error: 'Required quantity must be between 1 and 50,000 quintals.' });
      return;
    }
    if (!Number.isFinite(offeredPricePerQuintal) || offeredPricePerQuintal <= 0 || offeredPricePerQuintal > 500000) {
      res.status(400).json({ error: 'Offered price must be greater than 0.' });
      return;
    }
    if (qualityRequirements.length < 3) {
      res.status(400).json({ error: 'Please specify quality requirements.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const listing: StoredBuyerListing = {
      id: makeCleanId('blist'),
      ownerBuyerUid: buyer.uid,
      buyerName: buyer.businessName,
      organizationType: buyer.businessType,
      organizationTypeHi: buyer.businessType,
      location,
      state,
      requiredCrop,
      requiredCropHi: requiredCrop,
      quantityQuintals: Number(quantityQuintals),
      qualityRequirements,
      qualityRequirementsHi: qualityRequirements,
      moistureMaxPercent: Number.isFinite(moistureMaxPercent)
        ? Math.max(1, Math.min(40, moistureMaxPercent))
        : 12,
      offeredPricePerQuintal: Math.round(offeredPricePerQuintal),
      paymentTerms,
      paymentTermsHi: paymentTerms,
      pickupAvailable,
      contactPerson: buyer.contactPerson,
      demoPhoneMasked: maskPhone(buyer.phone),
      isDemoListing: false,
      status,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    dbState.buyerListings.unshift(listing);
    saveDb(dbState);
    res.status(201).json({ listing });
  });

  app.put('/api/buyer/listings/:id', requireAuth(['buyer']), (req: AuthenticatedRequest, res) => {
    const listing = dbState.buyerListings.find(
      (l) => l.id === req.params.id && l.ownerBuyerUid === req.auth!.uid,
    );
    if (!listing) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }

    const requiredCrop = sanitizeString(req.body?.requiredCrop, 60);
    const quantityQuintals = Number(req.body?.quantityQuintals);
    const offeredPricePerQuintal = Number(req.body?.offeredPricePerQuintal);
    const qualityRequirements = sanitizeString(req.body?.qualityRequirements, 260);
    const location = sanitizeString(req.body?.location, 140);
    const state = sanitizeString(req.body?.state, 60);
    const moistureMaxPercent = Number(req.body?.moistureMaxPercent ?? listing.moistureMaxPercent);
    const paymentTerms = sanitizeString(req.body?.paymentTerms, 180) || listing.paymentTerms;
    const pickupAvailable =
      typeof req.body?.pickupAvailable === 'boolean'
        ? req.body.pickupAvailable
        : listing.pickupAvailable;
    const status = req.body?.status === 'closed' ? 'closed' : 'open';

    if (requiredCrop.length < 2 || qualityRequirements.length < 3 || location.length < 2 || state.length < 2) {
      res.status(400).json({ error: 'Crop, quality requirements, location, and state are required.' });
      return;
    }
    if (!Number.isFinite(quantityQuintals) || quantityQuintals <= 0 || quantityQuintals > 50000) {
      res.status(400).json({ error: 'Invalid required quantity.' });
      return;
    }
    if (!Number.isFinite(offeredPricePerQuintal) || offeredPricePerQuintal <= 0 || offeredPricePerQuintal > 500000) {
      res.status(400).json({ error: 'Invalid offered price.' });
      return;
    }

    listing.requiredCrop = requiredCrop;
    listing.requiredCropHi = requiredCrop;
    listing.quantityQuintals = Number(quantityQuintals);
    listing.offeredPricePerQuintal = Math.round(offeredPricePerQuintal);
    listing.qualityRequirements = qualityRequirements;
    listing.qualityRequirementsHi = qualityRequirements;
    listing.location = location;
    listing.state = state;
    listing.moistureMaxPercent = Number.isFinite(moistureMaxPercent)
      ? Math.max(1, Math.min(40, moistureMaxPercent))
      : listing.moistureMaxPercent;
    listing.paymentTerms = paymentTerms;
    listing.paymentTermsHi = paymentTerms;
    listing.pickupAvailable = pickupAvailable;
    listing.status = status;
    listing.updatedAtIso = new Date().toISOString();

    saveDb(dbState);
    res.json({ listing });
  });

  app.delete('/api/buyer/listings/:id', requireAuth(['buyer']), (req: AuthenticatedRequest, res) => {
    const idx = dbState.buyerListings.findIndex(
      (l) => l.id === req.params.id && l.ownerBuyerUid === req.auth!.uid,
    );
    if (idx === -1) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }
    dbState.buyerListings.splice(idx, 1);
    saveDb(dbState);
    res.json({ ok: true });
  });

  app.get('/api/buyer/inquiries', requireAuth(['buyer']), (req: AuthenticatedRequest, res) => {
    const ownedListingIds = new Set(
      dbState.buyerListings
        .filter((l) => l.ownerBuyerUid === req.auth!.uid)
        .map((l) => l.id),
    );
    const matched = dbState.inquiries
      .filter((i) => i.ownerBuyerUid === req.auth!.uid || ownedListingIds.has(i.buyerId))
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
    res.json({ inquiries: matched });
  });

  app.patch('/api/buyer/inquiries/:id', requireAuth(['buyer']), (req: AuthenticatedRequest, res) => {
    const ownedListingIds = new Set(
      dbState.buyerListings
        .filter((l) => l.ownerBuyerUid === req.auth!.uid)
        .map((l) => l.id),
    );
    const inquiry = dbState.inquiries.find(
      (i) =>
        i.id === req.params.id &&
        (i.ownerBuyerUid === req.auth!.uid || ownedListingIds.has(i.buyerId)),
    );
    if (!inquiry) {
      res.status(404).json({ error: 'Farmer enquiry not found for your listings.' });
      return;
    }
    if (inquiry.status === 'withdrawn') {
      res.status(400).json({ error: 'This enquiry was withdrawn by the farmer.' });
      return;
    }

    const nextStatus = sanitizeString(req.body?.buyerResponseStatus, 30) as BuyerResponseStatus;
    if (!VALID_BUYER_RESPONSE_STATUSES.has(nextStatus)) {
      res.status(400).json({ error: 'Invalid enquiry response status.' });
      return;
    }
    const note = sanitizeString(req.body?.buyerResponseNote, 300);

    inquiry.buyerResponseStatus = nextStatus;
    inquiry.buyerResponseNote = note;
    inquiry.updatedAtIso = new Date().toISOString();
    saveDb(dbState);
    res.json({ inquiry });
  });

  // --- Government/Admin Protected Routes ---
  app.get('/api/admin/overview', requireAuth(['admin']), (_req, res) => {
    const reviewCounts: Record<DemoReviewStatus, number> = {
      Pending: 0,
      'Under Review': 0,
      Verified: 0,
      Rejected: 0,
    };
    const cropMap = new Map<string, { crop: string; count: number; totalLossInr: number }>();

    for (const item of dbState.assessments) {
      const rStatus = item.demoReviewStatus || 'Pending';
      if (rStatus in reviewCounts) {
        reviewCounts[rStatus] += 1;
      }
      const existing = cropMap.get(item.cropName) ?? {
        crop: item.cropName,
        count: 0,
        totalLossInr: 0,
      };
      existing.count += 1;
      existing.totalLossInr += item.demoEstimatedLossInr;
      cropMap.set(item.cropName, existing);
    }

    res.json({
      stats: {
        totalFarmers: dbState.farmers.length,
        totalBuyers: dbState.buyers.length,
        totalAssessments: dbState.assessments.length,
        totalBuyerListings: dbState.buyerListings.length,
        openBuyerListings: dbState.buyerListings.filter((l) => l.status === 'open').length,
        totalInquiries: dbState.inquiries.length,
        publishedAdvisories: dbState.advisories.filter((a) => a.status === 'published').length,
        reviewCounts,
        cropBreakdown: Array.from(cropMap.values()),
        recentFarmers: [...dbState.farmers]
          .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso))
          .slice(0, 10)
          .map((f) => ({
            uid: f.uid,
            fullName: f.fullName,
            phone: f.phone,
            district: f.district,
            state: f.state,
            farmAreaAcres: f.farmAreaAcres,
            createdAtIso: f.createdAtIso,
          })),
        recentBuyers: [...dbState.buyers]
          .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso))
          .slice(0, 10)
          .map((b) => ({
            uid: b.uid,
            businessName: b.businessName,
            businessType: b.businessType,
            location: b.location,
            state: b.state,
            phone: b.phone,
            createdAtIso: b.createdAtIso,
          })),
      },
    });
  });

  app.get('/api/admin/assessments', requireAuth(['admin']), (_req, res) => {
    const list = [...dbState.assessments].sort((a, b) =>
      b.createdAtIso.localeCompare(a.createdAtIso),
    );
    res.json({ assessments: list });
  });

  app.patch('/api/admin/assessments/:id/review', requireAuth(['admin']), (req, res) => {
    const assessment = dbState.assessments.find((a) => a.id === req.params.id);
    if (!assessment) {
      res.status(404).json({ error: 'Crop loss assessment not found.' });
      return;
    }

    const demoReviewStatus = sanitizeString(req.body?.demoReviewStatus, 30) as DemoReviewStatus;
    if (!VALID_REVIEW_STATUSES.has(demoReviewStatus)) {
      res.status(400).json({ error: 'Invalid demo review status.' });
      return;
    }
    const demoReviewNote = sanitizeString(req.body?.demoReviewNote, 300);

    const nowIso = new Date().toISOString();
    assessment.demoReviewStatus = demoReviewStatus;
    assessment.demoReviewNote = demoReviewNote;
    assessment.reviewedAtIso = nowIso;
    assessment.updatedAtIso = nowIso;
    saveDb(dbState);
    res.json({ assessment });
  });

  app.get('/api/admin/advisories', requireAuth(['admin']), (_req, res) => {
    const list = [...dbState.advisories].sort((a, b) =>
      b.createdAtIso.localeCompare(a.createdAtIso),
    );
    res.json({ advisories: list });
  });

  app.post('/api/admin/advisories', requireAuth(['admin']), (req, res) => {
    const title = sanitizeString(req.body?.title, 120);
    const crop = sanitizeString(req.body?.crop, 60) || 'All Crops';
    const targetState = sanitizeString(req.body?.targetState, 60) || 'All States';
    const priority = sanitizeString(req.body?.priority, 20) as StoredAdvisory['priority'];
    const message = sanitizeString(req.body?.message, 800);
    const status = req.body?.status === 'archived' ? 'archived' : 'published';

    if (title.length < 4 || message.length < 8) {
      res.status(400).json({ error: 'Advisory title and detailed message are required.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const advisory: StoredAdvisory = {
      id: makeCleanId('adv'),
      title,
      crop,
      targetState,
      priority: VALID_PRIORITIES.has(priority) ? priority : 'Normal',
      message,
      status,
      createdBy: dbState.adminCredential?.fullName || 'Agricultural Demo Reviewer',
      isDemoAdvisory: true,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    dbState.advisories.unshift(advisory);
    saveDb(dbState);
    res.status(201).json({ advisory });
  });

  app.put('/api/admin/advisories/:id', requireAuth(['admin']), (req, res) => {
    const advisory = dbState.advisories.find((a) => a.id === req.params.id);
    if (!advisory) {
      res.status(404).json({ error: 'Advisory not found.' });
      return;
    }

    const title = sanitizeString(req.body?.title, 120);
    const crop = sanitizeString(req.body?.crop, 60) || 'All Crops';
    const targetState = sanitizeString(req.body?.targetState, 60) || 'All States';
    const priority = sanitizeString(req.body?.priority, 20) as StoredAdvisory['priority'];
    const message = sanitizeString(req.body?.message, 800);
    const status = req.body?.status === 'archived' ? 'archived' : 'published';

    if (title.length < 4 || message.length < 8) {
      res.status(400).json({ error: 'Advisory title and message are required.' });
      return;
    }

    advisory.title = title;
    advisory.crop = crop;
    advisory.targetState = targetState;
    advisory.priority = VALID_PRIORITIES.has(priority) ? priority : advisory.priority;
    advisory.message = message;
    advisory.status = status;
    advisory.updatedAtIso = new Date().toISOString();

    saveDb(dbState);
    res.json({ advisory });
  });

  app.delete('/api/admin/advisories/:id', requireAuth(['admin']), (req, res) => {
    const idx = dbState.advisories.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Advisory not found.' });
      return;
    }
    dbState.advisories.splice(idx, 1);
    saveDb(dbState);
    res.json({ ok: true });
  });

  // Vite dev middleware or static production build
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`KisanRaksha server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
