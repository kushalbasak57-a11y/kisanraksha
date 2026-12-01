# KisanRaksha Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict PII Isolation (`/farmers/{farmerId}`)**: A farmer profile contains PII (`phone`, `email`, `village`, `district`). Only the authenticated owner (`request.auth.uid == farmerId`) with a verified email may read, create, or update their own profile. Blanket reads and `list` queries on `/farmers` are forbidden.
2. **Owner-Scoped Assessments (`/assessments/{assessmentId}`)**: An assessment cannot be created unless the farmer profile `/farmers/{uid}` exists, `incoming().farmerId == request.auth.uid`, `incoming().id == assessmentId`, and `incoming().isDemoEstimate == true`. List queries must explicitly satisfy `resource.data.farmerId == request.auth.uid`.
3. **Terminal State Locking**: Once a `CropAssessment` reaches `status == 'archived'` or a `BuyerInquiry` reaches `status == 'withdrawn'`, no subsequent client updates are permitted.
4. **Immutable Ownership & Temporal Integrity**: `uid`, `farmerId`, `id`, and `createdAt` can never change after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
5. **Bounded Volumetrics**: Every string has strict `.size()` limits matching `firebase-blueprint.json`, `primaryCrops` is bounded to `<= 10` elements with first-element type validation, and all IDs match `^[a-zA-Z0-9_\\-]+$`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Profile Read**: `GET /farmers/user123` with `auth == null`.
2. **Cross-User PII Read**: `GET /farmers/victimUid` authenticated as `attackerUid`.
3. **Farmer Collection Scraping**: `LIST /farmers` authenticated as any user.
4. **Shadow Field Injection on Profile**: `CREATE /farmers/user123` containing extra ghost key `isAdmin: true`.
5. **Unverified Email Write**: `CREATE /farmers/user123` with `auth.token.email_verified == false`.
6. **Identity Spoofing on Assessment**: `CREATE /assessments/a1` with `farmerId: "otherUser"` while signed in as `user123`.
7. **Orphaned Assessment Creation**: `CREATE /assessments/a1` before `/farmers/user123` exists.
8. **False Verification Claim**: `CREATE /assessments/a1` with `isDemoEstimate: false`.
9. **Client Timestamp Forgery**: `CREATE /assessments/a1` with backdated `createdAt` != `request.time`.
10. **Terminal State Mutation**: `UPDATE /assessments/a1` attempting to revert `status: 'archived'` back to `'submitted'`.
11. **Value Poisoning on Update**: `UPDATE /farmers/user123` sending `fullName` as a 500-character string or non-string boolean.
12. **Path Variable ID Poisoning**: `CREATE /buyerInquiries/invalid$$id..longer..than..128` with disallowed characters.
