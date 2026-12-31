# Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Identity Isolation**: Every user-owned document in `/users/{userId}`, `/bookmarks/{bookmarkId}`, `/mock_tests/{testId}`, `/mock_test_attempts/{attemptId}`, and `/purchases/{purchaseId}` must bind `userId` / `creatorUserId` / `uid` strictly to `request.auth.uid` on creation and preserve immutability on updates.
2. **Admin Privilege Protection**: Admin checks (`isAdmin()`, `isAdminToken()`) strictly mandate `request.auth.token.email_verified == true` alongside either the bootstrapped admin email (`sobhadhanaraju1@gmail.com`) or an active `/admins/{uid}` registry entry. Student accounts authenticated via Email/Password (`emailVerified: false`) must be permitted to read/write their own UID-bound records (`isAuthenticatedMember()`) without elevating privileges.
3. **Null-Resource `get` Safety**: Single-document `get` checks against `resource.data` (`existing()`) must guard `resource != null` first so checking existence of an uncreated document (`bookmarkId`, `mockTestId`, `attemptId`, `appId`, `posterId`, `configId`, `content_versions/{appId}`) returns `exists() == false` cleanly rather than triggering a NullPointer `PERMISSION_DENIED` fault.
4. **Bookmark Scoping**: Bookmark document IDs for user reads/deletes when `resource == null` must strictly match `^<request.auth.uid>_.*`, preventing cross-user existence probing.
5. **Immutable Audit & Terminal Attempt States**: `audit_logs` are append-only for verified admins; `mock_test_attempts` cannot be modified by students once `status` reaches `'completed'` or `'submitted'`.

## 2. Adversarial ("Dirty Dozen") Payloads Blocked by Rules
1. **Cross-User Bookmark Hijack**: Writing `/bookmarks/otherUid_mcq_q1` with `userId: request.auth.uid` -> denied because `incoming().id == bookmarkId` or `userId` mismatch.
2. **Bookmark Spoofed Owner**: Creating `/bookmarks/<uid>_mcq_q1` with `userId: "victim_uid"` -> denied by `incoming().userId == request.auth.uid`.
3. **Email Spoofing Admin Bypass**: Signing in via Email/Password with `email: "sobhadhanaraju1@gmail.com"` and `emailVerified: false` to write `/questions/q1` -> denied by `isVerifiedUser()` (`email_verified == true` required inside `isAdmin()`).
4. **Shadow Field Injection on Bookmark**: Creating `/bookmarks/<uid>_mcq_q1` with extra field `isAdminApproved: true` -> denied by `data.keys().hasOnly([...])`.
5. **Shadow Key Update on Bookmark**: Updating `/bookmarks/<uid>_mcq_q1` changing `userId` or `itemId` -> denied by `affectedKeys().hasOnly(['title', 'notes', 'content', 'updatedAt'])`.
6. **Privilege Escalation on User Profile**: Creating `/users/<uid>` with `role: "admin"` or `isPremium: true` -> denied by `incoming().role == 'student' && incoming().isPremium == false`.
7. **Self-Upgrade on User Update**: Updating `/users/<uid>` changing `isPremium: true` -> denied by `affectedKeys().hasOnly(['displayName', 'phoneNumber', 'updatedAt'])`.
8. **Cross-User Bookmark Existence Probe**: Calling `getDoc(/bookmarks/victimUid_mcq_q1)` when `resource == null` -> denied because `bookmarkId` does not match `^<request.auth.uid>_.*`.
9. **ID Poisoning / Resource Exhaustion**: Writing `/bookmarks/a...<200 chars>` or `notes` > 2000 chars -> denied by `isValidId(bookmarkId)` (`<= 128`, regex `^[a-zA-Z0-9_\-]+$`) and `data.notes.size() <= 2000`.
10. **Temporal Forgery**: Creating a bookmark or mock test attempt with backdated `createdAt` (`!= request.time`) -> denied by `incoming().createdAt == request.time`.
11. **Terminal State Tampering**: Student updating `/mock_test_attempts/<id>` after `status == 'completed'` to raise `score` -> denied by `existing().status != 'completed' && existing().status != 'submitted'`.
12. **Blanket Collection Scraping**: Running `getDocs(collection(db, 'bookmarks'))` without `.where('userId', '==', uid)` -> denied by `allow list` requiring `existing().userId == request.auth.uid`.
