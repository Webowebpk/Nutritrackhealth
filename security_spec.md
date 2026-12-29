# Security Specification & TDD Plan (NutriTrack Android)

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document under `/users/{userId}/...` belongs strictly to `userId` and MUST satisfy `request.auth.uid == userId`, `request.auth.token.email_verified == true`, and `data.ownerId == request.auth.uid`.
2. **PII Isolation**: Email address, display name, and avatar URL live exclusively in `/users/{userId}/private/account`. No blanket `isSignedIn()` reads exist anywhere.
3. **Immutable Fields**: `ownerId` and `createdAt` cannot change after document creation. `date` on `DaySummary` and `id` on `MealEntry`, `WalkLog`, and `WearableDevice` are immutable after creation.
4. **Server Timestamps**: `createdAt == request.time` on `create` and `updatedAt == request.time` on both `create` and `update`.
5. **Bounded Subcollections & Arrays**: Meals and walks live in subcollections (`days/{dateKey}/meals/{mealId}` and `days/{dateKey}/walks/{walkId}`). Array fields (`schedule`, `items`, `services`) have explicit `.size() <= MAX` limits and first-element type validation.
6. **Master Gate**: Subcollection writes verify parent document ownership via `userId` wildcard AND explicit `exists()` check on parent `/users/{userId}/days/{dateKey}` when writing meals/walks (created atomically via `writeBatch` or `setDoc` parent first).
7. **Strict Keys & Types**: Every entity validation helper enforces `keys().hasAll(...) && keys().hasOnly(...)` on `create`, and every `update` enforces `affectedKeys().hasOnly([...])`.

## 2. "Dirty Dozen" Adversarial Payloads
1. **Cross-User Read (PII Theft)**: User B calls `get('/users/USER_A/private/account')` -> DENIED.
2. **Cross-User List**: User B calls `list('/users/USER_A/days')` -> DENIED.
3. **Unverified Email Write**: User with `email_verified: false` writes `/users/USER_A/profiles/main` -> DENIED.
4. **Identity Spoofing on Create**: User A creates `/users/USER_A/profiles/main` with `ownerId: 'USER_B'` -> DENIED.
5. **Owner Reassignment on Update**: User A updates `ownerId` on `/users/USER_A/profiles/main` -> DENIED.
6. **Shadow / Ghost Field Injection**: User A creates `/users/USER_A/private/account` with extra field `isAdmin: true` -> DENIED.
7. **Oversized Document ID Poisoning**: User A writes `/users/USER_A/wearables/<1500 char string>` -> DENIED.
8. **Invalid Date Key**: User A writes `/users/USER_A/days/not-a-date` -> DENIED.
9. **Client-Spoofed Timestamp**: User A creates meal with `createdAt: Timestamp(2020-01-01)` -> DENIED.
10. **Unbounded Array Attack**: User A creates `MealScheduleDoc` with 50 items in `schedule` -> DENIED.
11. **Value Poisoning on Update**: User A updates `waterMl` on `DaySummary` to a string `"lots"` -> DENIED.
12. **Orphaned Subcollection Meal Write**: User A writes `/users/USER_A/days/2026-12-28/meals/m1` when parent day doc does not exist (and not in batch) -> DENIED.
