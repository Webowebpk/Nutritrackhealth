import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  DayRecord,
  MealEntry,
  MealPlanSchedule,
  UserProfile,
  WalkLog,
  WearableDevice,
} from '../types';

function clampString(value: string, maxLen: number): string {
  return String(value ?? '').slice(0, maxLen);
}

function clampNumber(value: number, min: number, max: number, fallback = min): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(Math.max(value, min), max);
}

function sanitizeId(id: string): string {
  const cleaned = String(id ?? '').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `id-${Date.now()}`;
}

function stripUndefined<T extends Record<string, any>>(obj: T): Record<string, any> {
  const result: Record<string, any> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      result[key] = val;
    }
  }
  return result;
}

export async function syncAccountDoc(user: User): Promise<void> {
  const path = `users/${user.uid}/private/account`;
  const ref = doc(db, 'users', user.uid, 'private', 'account');
  const providerId =
    user.providerData.some((p) => p.providerId === 'google.com') ? 'google.com' : 'password';

  try {
    const existing = await getDoc(ref);
    const payload: Record<string, any> = {
      email: clampString(user.email || 'user@example.com', 254),
      displayName: clampString(user.displayName || user.email?.split('@')[0] || 'NutriTrack User', 100),
      provider: providerId,
      updatedAt: serverTimestamp(),
    };
    if (user.photoURL && user.photoURL.length <= 500) {
      payload.photoURL = user.photoURL;
    }

    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existingCheckSafeOp(error), path);
  }
}

function existingCheckSafeOp(error: unknown): OperationType {
  if (error instanceof Error && error.message.includes('permission')) {
    return OperationType.WRITE;
  }
  return OperationType.WRITE;
}

export interface LoadedCloudData {
  profile: UserProfile | null;
  schedule: MealPlanSchedule | null;
  days: Record<string, DayRecord>;
  wearables: WearableDevice[];
}

export async function loadUserCloudData(uid: string): Promise<LoadedCloudData> {
  const profileRef = doc(db, 'users', uid, 'profiles', 'main');
  const scheduleRef = doc(db, 'users', uid, 'schedules', 'current');
  const wearablesCol = collection(db, 'users', uid, 'wearables');
  const daysCol = collection(db, 'users', uid, 'days');

  let profile: UserProfile | null = null;
  let schedule: MealPlanSchedule | null = null;
  let wearables: WearableDevice[] = [];
  const days: Record<string, DayRecord> = {};

  try {
    const [profileSnap, scheduleSnap, wearablesSnap, daysSnap] = await Promise.all([
      getDoc(profileRef),
      getDoc(scheduleRef),
      getDocs(query(wearablesCol, where('ownerId', '==', uid), limit(20))),
      getDocs(query(daysCol, where('ownerId', '==', uid), orderBy('date', 'desc'), limit(30))),
    ]);

    if (profileSnap.exists()) {
      const p = profileSnap.data() as Record<string, any>;
      profile = {
        name: p.name,
        age: p.age,
        gender: p.gender,
        heightCm: p.heightCm,
        weightKg: p.weightKg,
        targetWeightLossKg: p.targetWeightLossKg,
        targetWeightKg: p.targetWeightKg,
        pace: p.pace,
        activityLevel: p.activityLevel,
        dietaryPreference: p.dietaryPreference,
        wakeTime: p.wakeTime,
        sleepTime: p.sleepTime,
        dailyCalorieBudget: p.dailyCalorieBudget,
        maintenanceCalories: p.maintenanceCalories,
        bmr: p.bmr,
        macroTargets: p.macroTargets,
        waterTargetMl: p.waterTargetMl,
        isConfigured: p.isConfigured,
      };
    }

    if (scheduleSnap.exists()) {
      const s = scheduleSnap.data() as Record<string, any>;
      schedule = {
        planName: s.planName,
        summary: s.summary,
        targetCalories: s.targetCalories,
        estimatedDeficitKcal: s.estimatedDeficitKcal,
        projectedDaysToGoal: s.projectedDaysToGoal,
        dailyWaterTargetMl: s.dailyWaterTargetMl,
        schedule: Array.isArray(s.schedule) ? s.schedule : [],
      };
    }

    wearables = wearablesSnap.docs.map((d) => {
      const w = d.data() as Record<string, any>;
      return {
        id: w.id,
        name: w.name,
        brand: w.brand,
        connected: Boolean(w.connected),
        batteryLevel: w.batteryLevel,
        lastSyncedAt: w.lastSyncedAt,
        heartRateBpm: w.heartRateBpm,
        todayStepsSynced: w.todayStepsSynced || 0,
        todayCaloriesBurntSynced: w.todayCaloriesBurntSynced || 0,
        syncStatus: w.syncStatus || 'idle',
        bleDeviceId: w.bleDeviceId,
        manufacturer: w.manufacturer,
        services: w.services,
      };
    });

    await Promise.all(
      daysSnap.docs.map(async (dayDoc) => {
        const dData = dayDoc.data() as Record<string, any>;
        const dateKey = dayDoc.id;
        const [mealsSnap, walksSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, 'users', uid, 'days', dateKey, 'meals'),
              where('ownerId', '==', uid),
              limit(50)
            )
          ),
          getDocs(
            query(
              collection(db, 'users', uid, 'days', dateKey, 'walks'),
              where('ownerId', '==', uid),
              limit(50)
            )
          ),
        ]);

        const meals: MealEntry[] = mealsSnap.docs
          .map((m) => {
            const md = m.data() as Record<string, any>;
            return {
              id: md.id,
              timestamp: md.timestamp,
              timeString: md.timeString,
              category: md.category,
              rawText: md.rawText,
              mealName: md.mealName,
              totalCalories: md.totalCalories,
              protein: md.protein,
              carbs: md.carbs,
              fat: md.fat,
              fiber: md.fiber,
              items: Array.isArray(md.items) ? md.items : [],
              healthTip: md.healthTip,
              glycemicIndex: md.glycemicIndex,
            };
          })
          .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

        const walks: WalkLog[] = walksSnap.docs
          .map((wk) => {
            const wd = wk.data() as Record<string, any>;
            return {
              id: wd.id,
              timestamp: wd.timestamp,
              steps: wd.steps,
              durationMinutes: wd.durationMinutes,
              distanceKm: wd.distanceKm,
              caloriesBurnt: wd.caloriesBurnt,
              source: wd.source,
              deviceName: wd.deviceName,
              avgHeartRateBpm: wd.avgHeartRateBpm,
            };
          })
          .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

        days[dateKey] = {
          date: dateKey,
          weightKg: dData.weightKg,
          waterMl: dData.waterMl || 0,
          meals,
          walks,
        };
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}`);
  }

  return { profile, schedule, days, wearables };
}

function buildProfilePayload(profile: UserProfile) {
  return {
    name: clampString(profile.name || 'NutriTrack User', 100),
    age: clampNumber(profile.age, 10, 120, 28),
    gender: profile.gender,
    heightCm: clampNumber(profile.heightCm, 90, 260, 175),
    weightKg: clampNumber(profile.weightKg, 20, 400, 75),
    targetWeightLossKg: clampNumber(profile.targetWeightLossKg, 0, 200, 5),
    targetWeightKg: clampNumber(profile.targetWeightKg, 20, 400, 70),
    pace: profile.pace,
    activityLevel: profile.activityLevel,
    dietaryPreference: clampString(profile.dietaryPreference || 'Balanced Nutrition', 80),
    wakeTime: clampString(profile.wakeTime || '07:00 AM', 20),
    sleepTime: clampString(profile.sleepTime || '11:00 PM', 20),
    dailyCalorieBudget: clampNumber(profile.dailyCalorieBudget, 800, 10000, 1850),
    maintenanceCalories: clampNumber(profile.maintenanceCalories, 800, 12000, 2350),
    bmr: clampNumber(profile.bmr, 500, 8000, 1700),
    macroTargets: {
      proteinGrams: clampNumber(profile.macroTargets.proteinGrams, 0, 1000, 120),
      carbsGrams: clampNumber(profile.macroTargets.carbsGrams, 0, 2000, 200),
      fatGrams: clampNumber(profile.macroTargets.fatGrams, 0, 500, 60),
      fiberGrams: clampNumber(profile.macroTargets.fiberGrams, 0, 300, 28),
    },
    waterTargetMl: clampNumber(profile.waterTargetMl, 500, 10000, 2600),
    isConfigured: Boolean(profile.isConfigured),
    updatedAt: serverTimestamp(),
  };
}

export async function saveUserProfileCloud(uid: string, profile: UserProfile): Promise<void> {
  const path = `users/${uid}/profiles/main`;
  const ref = doc(db, 'users', uid, 'profiles', 'main');
  try {
    const snap = await getDoc(ref);
    const payload = buildProfilePayload(profile);
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveUserScheduleCloud(uid: string, schedule: MealPlanSchedule): Promise<void> {
  const path = `users/${uid}/schedules/current`;
  const ref = doc(db, 'users', uid, 'schedules', 'current');
  const safeSchedule = (schedule.schedule || []).slice(0, 10).map((item, idx) =>
    stripUndefined({
      id: sanitizeId(item.id || `sch-${idx + 1}`),
      mealType: clampString(item.mealType || 'Meal', 60),
      recommendedTime: clampString(item.recommendedTime || '12:00 PM', 20),
      time24: clampString(item.time24 || '12:00', 10),
      title: clampString(item.title || 'Planned Meal', 140),
      description: clampString(item.description || '', 500),
      calories: clampNumber(item.calories, 0, 5000, 400),
      protein: clampNumber(item.protein, 0, 300, 25),
      carbs: clampNumber(item.carbs, 0, 500, 40),
      fat: clampNumber(item.fat, 0, 200, 15),
      benefits: item.benefits ? clampString(item.benefits, 300) : undefined,
      portionSuggestion: item.portionSuggestion ? clampString(item.portionSuggestion, 100) : undefined,
      isEaten: Boolean(item.isEaten),
    })
  );

  const payload = {
    planName: clampString(schedule.planName || 'Daily Meal Schedule', 140),
    summary: clampString(schedule.summary || '', 600),
    targetCalories: clampNumber(schedule.targetCalories, 800, 10000, 1850),
    estimatedDeficitKcal: clampNumber(schedule.estimatedDeficitKcal, 0, 5000, 500),
    projectedDaysToGoal: clampNumber(schedule.projectedDaysToGoal, 0, 3650, 70),
    dailyWaterTargetMl: clampNumber(schedule.dailyWaterTargetMl, 500, 10000, 2600),
    schedule: safeSchedule,
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertDaySummaryCloud(
  uid: string,
  dateKey: string,
  waterMl: number,
  weightKg?: number
): Promise<void> {
  const path = `users/${uid}/days/${dateKey}`;
  const ref = doc(db, 'users', uid, 'days', dateKey);
  try {
    const snap = await getDoc(ref);
    const updatePayload = stripUndefined({
      waterMl: clampNumber(waterMl, 0, 20000, 0),
      weightKg: weightKg !== undefined ? clampNumber(weightKg, 20, 400, 70) : undefined,
      updatedAt: serverTimestamp(),
    });
    if (snap.exists()) {
      await updateDoc(ref, updatePayload);
    } else {
      await setDoc(ref, {
        ...updatePayload,
        ownerId: uid,
        date: dateKey,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addMealEntryCloud(
  uid: string,
  dateKey: string,
  meal: MealEntry,
  currentWaterMl: number,
  weightKg?: number
): Promise<void> {
  const mealId = sanitizeId(meal.id);
  const path = `users/${uid}/days/${dateKey}/meals/${mealId}`;
  const dayRef = doc(db, 'users', uid, 'days', dateKey);
  const mealRef = doc(db, 'users', uid, 'days', dateKey, 'meals', mealId);

  try {
    const daySnap = await getDoc(dayRef);
    const batch = writeBatch(db);

    if (!daySnap.exists()) {
      batch.set(
        dayRef,
        stripUndefined({
          ownerId: uid,
          date: dateKey,
          waterMl: clampNumber(currentWaterMl, 0, 20000, 0),
          weightKg: weightKg !== undefined ? clampNumber(weightKg, 20, 400, 70) : undefined,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    const safeItems = (meal.items || []).slice(0, 25).map((it, idx) =>
      stripUndefined({
        id: sanitizeId(it.id || `item-${idx}`),
        name: clampString(it.name || 'Food Item', 100),
        portion: clampString(it.portion || '1 serving', 80),
        calories: clampNumber(it.calories, 0, 10000, 0),
        protein: clampNumber(it.protein, 0, 500, 0),
        carbs: clampNumber(it.carbs, 0, 1000, 0),
        fat: clampNumber(it.fat, 0, 500, 0),
        fiber: it.fiber !== undefined ? clampNumber(it.fiber, 0, 200, 0) : undefined,
      })
    );

    batch.set(
      mealRef,
      stripUndefined({
        ownerId: uid,
        id: mealId,
        timestamp: clampString(meal.timestamp, 40),
        timeString: clampString(meal.timeString, 20),
        category: meal.category,
        rawText: clampString(meal.rawText || meal.mealName, 600),
        mealName: clampString(meal.mealName || 'Logged Meal', 140),
        totalCalories: clampNumber(meal.totalCalories, 0, 15000, 0),
        protein: clampNumber(meal.protein, 0, 1000, 0),
        carbs: clampNumber(meal.carbs, 0, 2000, 0),
        fat: clampNumber(meal.fat, 0, 1000, 0),
        fiber: clampNumber(meal.fiber || 0, 0, 500, 0),
        items: safeItems,
        healthTip: meal.healthTip ? clampString(meal.healthTip, 400) : undefined,
        glycemicIndex: meal.glycemicIndex ? clampString(meal.glycemicIndex, 40) : undefined,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteMealEntryCloud(
  uid: string,
  dateKey: string,
  mealId: string
): Promise<void> {
  const path = `users/${uid}/days/${dateKey}/meals/${mealId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'days', dateKey, 'meals', mealId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addWalkLogCloud(
  uid: string,
  dateKey: string,
  walk: WalkLog,
  currentWaterMl: number,
  weightKg?: number
): Promise<void> {
  const walkId = sanitizeId(walk.id);
  const path = `users/${uid}/days/${dateKey}/walks/${walkId}`;
  const dayRef = doc(db, 'users', uid, 'days', dateKey);
  const walkRef = doc(db, 'users', uid, 'days', dateKey, 'walks', walkId);

  try {
    const daySnap = await getDoc(dayRef);
    const batch = writeBatch(db);

    if (!daySnap.exists()) {
      batch.set(
        dayRef,
        stripUndefined({
          ownerId: uid,
          date: dateKey,
          waterMl: clampNumber(currentWaterMl, 0, 20000, 0),
          weightKg: weightKg !== undefined ? clampNumber(weightKg, 20, 400, 70) : undefined,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    batch.set(
      walkRef,
      stripUndefined({
        ownerId: uid,
        id: walkId,
        timestamp: clampString(walk.timestamp, 40),
        steps: clampNumber(walk.steps, 0, 200000, 0),
        durationMinutes: clampNumber(walk.durationMinutes, 0, 1440, 0),
        distanceKm: clampNumber(walk.distanceKm, 0, 300, 0),
        caloriesBurnt: clampNumber(walk.caloriesBurnt, 0, 20000, 0),
        source: walk.source,
        deviceName: walk.deviceName ? clampString(walk.deviceName, 120) : undefined,
        avgHeartRateBpm:
          walk.avgHeartRateBpm !== undefined
            ? clampNumber(walk.avgHeartRateBpm, 25, 250, 72)
            : undefined,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveWearableDeviceCloud(
  uid: string,
  device: WearableDevice
): Promise<void> {
  const deviceId = sanitizeId(device.id);
  const path = `users/${uid}/wearables/${deviceId}`;
  const ref = doc(db, 'users', uid, 'wearables', deviceId);

  const mutableFields = stripUndefined({
    name: clampString(device.name || 'Bluetooth Accessory', 120),
    brand: device.brand,
    connected: Boolean(device.connected),
    batteryLevel:
      device.batteryLevel !== undefined
        ? clampNumber(device.batteryLevel, 0, 100, 100)
        : undefined,
    lastSyncedAt: device.lastSyncedAt ? clampString(device.lastSyncedAt, 40) : undefined,
    heartRateBpm:
      device.heartRateBpm !== undefined
        ? clampNumber(device.heartRateBpm, 25, 250, 72)
        : undefined,
    todayStepsSynced: clampNumber(device.todayStepsSynced, 0, 200000, 0),
    todayCaloriesBurntSynced: clampNumber(device.todayCaloriesBurntSynced, 0, 20000, 0),
    syncStatus: device.syncStatus,
    bleDeviceId: device.bleDeviceId ? clampString(device.bleDeviceId, 160) : undefined,
    manufacturer: device.manufacturer ? clampString(device.manufacturer, 120) : undefined,
    services: Array.isArray(device.services)
      ? device.services.slice(0, 12).map((s) => clampString(s, 60))
      : undefined,
    updatedAt: serverTimestamp(),
  });

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        ...mutableFields,
        ownerId: uid,
        id: deviceId,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteWearableDeviceCloud(uid: string, deviceId: string): Promise<void> {
  const safeId = sanitizeId(deviceId);
  const path = `users/${uid}/wearables/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'wearables', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleWeekCloud(
  uid: string,
  profile: UserProfile
): Promise<Record<string, DayRecord>> {
  const batch = writeBatch(db);
  const today = new Date();
  const createdDays: Record<string, DayRecord> = {};

  for (let i = 6; i >= 1; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateKey = d.toISOString().split('T')[0];
    const weightKg = parseFloat((profile.weightKg + i * 0.08).toFixed(1));
    const steps = Math.max(Math.round(7800 + Math.sin(i * 1.4) * 1800), 4500);
    const walkCalories = Math.round(steps * 0.04 * (weightKg / 70));
    const distanceKm = parseFloat(((steps * 0.74) / 1000).toFixed(2));
    const calorieIntake = Math.round(profile.dailyCalorieBudget - 120 + Math.cos(i) * 160);
    const waterMl = 2200 + (i % 3) * 250;

    const mealId = `sample-meal-${dateKey}`;
    const walkId = `sample-walk-${dateKey}`;

    const dayRef = doc(db, 'users', uid, 'days', dateKey);
    batch.set(dayRef, {
      ownerId: uid,
      date: dateKey,
      weightKg,
      waterMl,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const mealObj: MealEntry = {
      id: mealId,
      timestamp: `${dateKey}T13:30:00.000Z`,
      timeString: '01:30 PM',
      category: 'lunch',
      rawText: 'Sample balanced day meal plan (breakfast, lunch & dinner)',
      mealName: 'Balanced Daily Total (Sample)',
      totalCalories: calorieIntake,
      protein: Math.round((calorieIntake * 0.28) / 4),
      carbs: Math.round((calorieIntake * 0.44) / 4),
      fat: Math.round((calorieIntake * 0.28) / 9),
      fiber: 24,
      items: [
        {
          id: 'item-0',
          name: 'Daily meals combined',
          portion: 'Full day',
          calories: calorieIntake,
          protein: Math.round((calorieIntake * 0.28) / 4),
          carbs: Math.round((calorieIntake * 0.44) / 4),
          fat: Math.round((calorieIntake * 0.28) / 9),
        },
      ],
    };

    const walkObj: WalkLog = {
      id: walkId,
      timestamp: `${dateKey}T18:00:00.000Z`,
      steps,
      durationMinutes: Math.round(steps / 115),
      distanceKm,
      caloriesBurnt: walkCalories,
      source: 'wearable',
      deviceName: 'Bluetooth Watch (Sample)',
      avgHeartRateBpm: 94,
    };

    batch.set(doc(db, 'users', uid, 'days', dateKey, 'meals', mealId), {
      ...mealObj,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', uid, 'days', dateKey, 'walks', walkId), {
      ...walkObj,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    createdDays[dateKey] = {
      date: dateKey,
      weightKg,
      waterMl,
      meals: [mealObj],
      walks: [walkObj],
    };
  }

  try {
    await batch.commit();
    return createdDays;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/days`);
  }
}
