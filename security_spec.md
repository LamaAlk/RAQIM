# Security Specification (Phase 0)

## Data Invariants
1. Private credentials (`email`, `passwordSalt`, `passwordHash`) are strictly isolated in `/users/{userId}/private/{docId}` and readable/writable only by `request.auth.uid == userId`.
2. Public/friend profile records in `/profiles/{userId}` never contain PII (`email`) or password verifiers, and `list` queries are permitted only on `plansPrivacy == 'public'`.
3. `raqimLookup/{raqimKey}` supports only exact `get` lookups by verified signed-in users (`list` is denied to prevent enumeration) and writes only for `request.resource.data.uid == request.auth.uid`.
4. `stickerLibrary/{stickerId}` is readable only by verified signed-in users where `visibility == 'community'` and writable only by the authorized admin (`qurankpis@gmail.com` with `email_verified == true` or `/admins/$(request.auth.uid)`).
5. `calendarStickers/{placementId}` placement by another user enforces parent `/profiles/$(ownerUid).stickersPlacePrivacy` (`public` or `friends` with verified friend entry), and `list` enforces `ownerUid == request.auth.uid || viewPrivacy == 'public' || (viewPrivacy == 'friends' && request.auth.uid in friendUids)`.
6. `/users/{userId}/lamaProfile/{sectionId}` is readable/writable ONLY when `isOwner(userId) && isAdmin()` (verified owner email `qurankpis@gmail.com` or `/admins/{uid}`), `sectionId` is strictly one of `'duas' | 'awrad' | 'ayat' | 'projects' | 'prefs'`, and `items` is bounded (`<= 500`).

## Adversarial ("Dirty Dozen") Test Payloads
1. Unauthenticated read on `/profiles/{uid}` -> DENIED.
2. Unverified email account (`email_verified: false`) writing `/profiles/{uid}` -> DENIED.
3. Identity spoofing: setting `uid` or `authorUid` to another user's UID -> DENIED.
4. Non-admin attempting `create` on `/stickerLibrary/{id}` -> DENIED.
5. `create` on `/profiles/{uid}` with ghost field `isAdmin: true` -> DENIED (`keys().hasOnly(...)`).
6. `list` on `/raqimLookup` to scrape all RAQIM IDs -> DENIED.
7. Oversized `id` (>128 chars or invalid characters) on `/calendarStickers/{id}` -> DENIED (`isValidId`).
8. Unauthenticated or non-friend placing sticker onto a user whose `stickersPlacePrivacy == 'only_me'` -> DENIED.
9. Non-friend attempting `get` on `/calendarStickers/{id}` with `viewPrivacy == 'friends'` -> DENIED.
10. Reading `/users/{otherUid}/private/account` as another user -> DENIED.
11. Mutating immutable `createdAt` or `ownerUid` on `/calendarStickers/{id}` update -> DENIED.
12. Client-forged timestamp (`createdAt != request.time`) on create -> DENIED.
13. Non-admin or unverified user attempting read/write on `/users/{uid}/lamaProfile/duas` -> DENIED.
14. Invalid `sectionId` or `items.size() > 500` on `/users/{uid}/lamaProfile/{sectionId}` -> DENIED.

