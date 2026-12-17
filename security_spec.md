# Security Specification — Hollow Manor (SL Developers)

## 1. Data Invariants
1. **Verified Identity**: All writes require `request.auth != null` and `request.auth.token.email_verified == true`.
2. **Owner Privileges**: Only Google-verified emails `ayushjai0111@gmail.com` and `d.rajawatvanita@gmail.com` (`request.auth.token.email_verified == true`) hold `isOwner()` authority. Standard players cannot self-assign `role: 'owner'`.
3. **PII Isolation**: User emails live solely in `/users/{userId}/private/info` and are readable/writable only by the owning UID or verified Owners.
4. **Immutable Fields**: `uid`, `createdAt`, `hostUid`, and `roomCode` cannot be altered after creation.
5. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time`.
6. **Terminal Room Locking**: Rooms with `status == 'finished'` cannot be mutated by non-owners.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write to `/users/{uid}` -> DENIED.
2. Self-elevation: standard user creates `/users/{uid}` with `role: 'owner'` -> DENIED.
3. Unverified email spoofing: `email: 'ayushjai0111@gmail.com'` with `email_verified: false` -> DENIED.
4. Shadow/ghost field injection (`isAdmin: true`) on user profile or room -> DENIED via `hasOnly`.
5. Oversized `displayName` (> 64 chars) or `roomId` (> 128 chars) -> DENIED.
6. Cross-user PII read on `/users/{otherUid}/private/info` -> DENIED.
7. Client-forged `createdAt` / `updatedAt` timestamp -> DENIED.
8. Non-host updating `difficulty` on `/rooms/{roomId}` -> DENIED.
9. Changing `hostUid` or `roomCode` on room update -> DENIED.
10. Mutating a `finished` room -> DENIED.
11. Listing private rooms (`isPublic == false`) without being host or owner -> DENIED.
12. Deleting another user's profile -> DENIED.
