// Security verification test specification for NutriTrack Android Firestore rules.
// Run against the Firebase Emulator Suite (@firebase/rules-unit-testing) when testing locally.

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Cross-user PII read', path: '/users/userA/private/account', actor: 'userB', expect: 'PERMISSION_DENIED' },
  { id: 2, name: 'Cross-user days list', path: '/users/userA/days', actor: 'userB', expect: 'PERMISSION_DENIED' },
  { id: 3, name: 'Unverified email write', path: '/users/userA/profiles/main', actor: 'userA_unverified', expect: 'PERMISSION_DENIED' },
  { id: 4, name: 'Identity spoofing on create', path: '/users/userA/profiles/main', payload: { ownerId: 'userB' }, expect: 'PERMISSION_DENIED' },
  { id: 5, name: 'Owner reassignment on update', path: '/users/userA/profiles/main', payload: { ownerId: 'userB' }, expect: 'PERMISSION_DENIED' },
  { id: 6, name: 'Shadow field injection', path: '/users/userA/private/account', payload: { isAdmin: true }, expect: 'PERMISSION_DENIED' },
  { id: 7, name: 'Oversized document ID poisoning', path: `/users/userA/wearables/${'x'.repeat(1500)}`, expect: 'PERMISSION_DENIED' },
  { id: 8, name: 'Invalid date key format', path: '/users/userA/days/not-a-date', expect: 'PERMISSION_DENIED' },
  { id: 9, name: 'Client-spoofed createdAt timestamp', path: '/users/userA/days/2026-12-28/meals/m1', payload: { createdAt: '2020-01-01T00:00:00Z' }, expect: 'PERMISSION_DENIED' },
  { id: 10, name: 'Unbounded schedule array (>10)', path: '/users/userA/schedules/current', payload: { scheduleLength: 50 }, expect: 'PERMISSION_DENIED' },
  { id: 11, name: 'Value poisoning on update (waterMl string)', path: '/users/userA/days/2026-12-28', payload: { waterMl: 'lots' }, expect: 'PERMISSION_DENIED' },
  { id: 12, name: 'Orphaned subcollection meal without parent day', path: '/users/userA/days/2099-01-01/meals/m1', expect: 'PERMISSION_DENIED' },
] as const;
