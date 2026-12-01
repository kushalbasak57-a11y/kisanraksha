/**
 * KisanRaksha Security Contract Tests (Phase 0 TDD Verification Matrix)
 * Verifies the "Dirty Dozen" adversarial payload rejections against the
 * validation contracts mirrored in firestore.rules and firebase-blueprint.json.
 */

interface SecurityPayloadCase {
  name: string;
  collection: 'farmers' | 'assessments' | 'buyerInquiries';
  operation: 'get' | 'list' | 'create' | 'update';
  expected: 'PERMISSION_DENIED';
  reason: string;
}

export const dirtyDozenCases: SecurityPayloadCase[] = [
  {
    name: '1. Unauthenticated profile read',
    collection: 'farmers',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'request.auth is null',
  },
  {
    name: '2. Cross-user PII read',
    collection: 'farmers',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'request.auth.uid !== farmerId',
  },
  {
    name: '3. Farmer directory scraping',
    collection: 'farmers',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'allow list: if false on /farmers',
  },
  {
    name: '4. Shadow field injection (isAdmin: true)',
    collection: 'farmers',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by strict data.keys().hasOnly(...) in isValidFarmer',
  },
  {
    name: '5. Unverified email write',
    collection: 'farmers',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by isVerifiedUser() checking email_verified == true',
  },
  {
    name: '6. Identity spoofing on assessment',
    collection: 'assessments',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by data.farmerId == request.auth.uid',
  },
  {
    name: '7. Orphaned assessment before farmer profile exists',
    collection: 'assessments',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by exists(/databases/$(database)/documents/farmers/$(request.auth.uid))',
  },
  {
    name: '8. False satellite/AI verification claim (isDemoEstimate: false)',
    collection: 'assessments',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by data.isDemoEstimate == true invariant',
  },
  {
    name: '9. Client timestamp forgery on create',
    collection: 'assessments',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by incoming().createdAt == request.time',
  },
  {
    name: '10. Terminal state reversal (archived -> submitted)',
    collection: 'assessments',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by existing().status != "archived" terminal lock',
  },
  {
    name: '11. Value poisoning on farmer profile update',
    collection: 'farmers',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by isValidFarmer() wrapping the entire update rule',
  },
  {
    name: '12. Path variable ID poisoning on inquiry create',
    collection: 'buyerInquiries',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by isValidId(inquiryId) regex and size check',
  },
];
