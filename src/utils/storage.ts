import { DayRecord, MealEntry, MealPlanSchedule, UserProfile, WalkLog, WearableDevice } from '../types';
import { calculateBMR, calculateCalorieBudget, calculateMacros, calculateTDEE } from './calculations';

const PROFILE_KEY = 'nutritrack_profile_v1';
const DAYS_KEY = 'nutritrack_days_v1';
const SCHEDULE_KEY = 'nutritrack_schedule_v1';
const WEARABLES_KEY = 'nutritrack_wearables_v1';

export function getEmptyStarterProfile(name = 'NutriTrack User'): UserProfile {
  return {
    name,
    age: 0,
    gender: 'male',
    heightCm: 0,
    weightKg: 0,
    targetWeightLossKg: 0,
    targetWeightKg: 0,
    pace: 'standard',
    activityLevel: 'moderate',
    dietaryPreference: 'Balanced Nutrition',
    wakeTime: '07:00 AM',
    sleepTime: '11:00 PM',
    bmr: 0,
    maintenanceCalories: 0,
    dailyCalorieBudget: 0,
    macroTargets: {
      proteinGrams: 0,
      carbsGrams: 0,
      fatGrams: 0,
      fiberGrams: 0,
    },
    waterTargetMl: 0,
    isConfigured: false,
  };
}

export function getEmptySchedule(): MealPlanSchedule {
  return {
    planName: 'No meal plan yet',
    summary: 'Set your body stats and weight goal first, then generate a personalized daily eating schedule.',
    targetCalories: 0,
    estimatedDeficitKcal: 0,
    projectedDaysToGoal: 0,
    dailyWaterTargetMl: 0,
    schedule: [],
  };
}

export function getDefaultProfile(): UserProfile {
  const age = 28;
  const gender = 'male';
  const heightCm = 175;
  const weightKg = 78;
  const targetWeightLossKg = 6;
  const targetWeightKg = weightKg - targetWeightLossKg;
  const pace = 'standard';
  const activityLevel = 'moderate';

  const bmr = calculateBMR(weightKg, heightCm, age, gender);
  const tdee = calculateTDEE(bmr, activityLevel);
  const { budget } = calculateCalorieBudget(tdee, pace, gender);
  const macros = calculateMacros(budget, weightKg);

  return {
    name: 'Alex Johnson',
    age,
    gender,
    heightCm,
    weightKg,
    targetWeightLossKg,
    targetWeightKg,
    pace,
    activityLevel,
    dietaryPreference: 'Balanced Nutrition',
    wakeTime: '07:00 AM',
    sleepTime: '11:00 PM',
    bmr,
    maintenanceCalories: tdee,
    dailyCalorieBudget: budget,
    macroTargets: {
      ...macros,
    },
    waterTargetMl: 2800,
    isConfigured: true,
  };
}

export function getDefaultSchedule(): MealPlanSchedule {
  return {
    planName: 'Balanced Fat Loss & Metabolism Plan',
    summary: 'Optimized 5-meal timed schedule distributing 1,850 kcal to sustain steady glucose, high energy, and fat burning.',
    targetCalories: 1850,
    estimatedDeficitKcal: 500,
    projectedDaysToGoal: 84,
    dailyWaterTargetMl: 2800,
    schedule: [
      {
        id: 'sch-1',
        mealType: 'Breakfast',
        recommendedTime: '08:00 AM',
        time24: '08:00',
        title: 'High-Protein Scrambled Eggs & Avocado Toast',
        description: '2 whole eggs + 1 egg white scrambled with spinach, served over 1 slice toasted artisan sourdough with 1/4 sliced avocado and black coffee.',
        calories: 380,
        protein: 22,
        carbs: 26,
        fat: 18,
        benefits: 'High bioavailable protein triggers peptide YY to keep morning cravings away.',
        portionSuggestion: '1 breakfast plate',
        isEaten: false,
      },
      {
        id: 'sch-2',
        mealType: 'Mid-Morning Snack',
        recommendedTime: '11:00 AM',
        time24: '11:00',
        title: 'Greek Yogurt with Blueberries & Chia',
        description: '150g non-fat plain Greek yogurt with 1/2 cup fresh wild blueberries and 1 tsp chia seeds.',
        calories: 160,
        protein: 16,
        carbs: 18,
        fat: 3,
        benefits: 'Sustains steady brain glucose and provides gut-beneficial probiotics.',
        portionSuggestion: '1 cup (180g)',
        isEaten: false,
      },
      {
        id: 'sch-3',
        mealType: 'Lunch',
        recommendedTime: '01:30 PM',
        time24: '13:30',
        title: 'Herb Grilled Chicken Quinoa Salad Bowl',
        description: '150g grilled chicken breast strips with 3/4 cup cooked quinoa, mixed greens, cherry tomatoes, cucumbers, and 1 tbsp lemon-vinaigrette.',
        calories: 520,
        protein: 44,
        carbs: 45,
        fat: 14,
        benefits: 'Slow-digesting complex carbs and lean protein support active afternoon recovery.',
        portionSuggestion: '1 large bowl (380g)',
        isEaten: false,
      },
      {
        id: 'sch-4',
        mealType: 'Pre-Walk / Evening Snack',
        recommendedTime: '05:00 PM',
        time24: '17:00',
        title: 'Green Tea & Roasted Almonds with Apple',
        description: '1 medium crisp Fuji apple with 12 raw whole almonds and freshly brewed green tea.',
        calories: 190,
        protein: 4,
        carbs: 24,
        fat: 9,
        benefits: 'Light natural fructose and EGCG antioxidants fuel your evening steps.',
        portionSuggestion: '1 snack set',
        isEaten: false,
      },
      {
        id: 'sch-5',
        mealType: 'Dinner',
        recommendedTime: '08:00 PM',
        time24: '20:00',
        title: 'Baked Atlantic Salmon with Roasted Vegetables',
        description: '150g wild-caught salmon fillet seasoned with dill and lemon, paired with roasted asparagus, zucchini, and steamed sweet potato medallions.',
        calories: 510,
        protein: 38,
        carbs: 32,
        fat: 22,
        benefits: 'Rich in anti-inflammatory Omega-3 fatty acids to aid overnight muscle repair.',
        portionSuggestion: '1 dinner plate',
        isEaten: false,
      },
    ],
  };
}

export function getDefaultWearables(): WearableDevice[] {
  return [
    {
      id: 'w-1',
      name: 'Galaxy Watch 6 (Wear OS)',
      brand: 'wear_os',
      connected: true,
      batteryLevel: 82,
      lastSyncedAt: new Date().toISOString(),
      heartRateBpm: 72,
      todayStepsSynced: 4350,
      todayCaloriesBurntSynced: 184,
      syncStatus: 'connected',
    },
    {
      id: 'w-2',
      name: 'Google Health Connect',
      brand: 'health_connect',
      connected: true,
      batteryLevel: undefined,
      lastSyncedAt: new Date(Date.now() - 15 * 60000).toISOString(),
      heartRateBpm: 74,
      todayStepsSynced: 4350,
      todayCaloriesBurntSynced: 184,
      syncStatus: 'connected',
    },
    {
      id: 'w-3',
      name: 'Bluetooth Heart Rate Strap',
      brand: 'bluetooth_generic',
      connected: false,
      batteryLevel: 95,
      todayStepsSynced: 0,
      todayCaloriesBurntSynced: 0,
      syncStatus: 'idle',
    },
  ];
}

// Generate realistic 30-day past history for rich Weekly & Monthly reports
export function generateSeedHistory(profile: UserProfile): Record<string, DayRecord> {
  const records: Record<string, DayRecord> = {};
  const today = new Date();

  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];

    // Progressive weight loss from starting weight down to current weight
    const progressFraction = (30 - i) / 30;
    const pastWeight = parseFloat((profile.weightKg + 2.1 - progressFraction * 2.1).toFixed(1));

    // Daily steps variance around 7,500 - 11,000 steps
    const stepVariance = (Math.sin(i * 1.3) * 2200) + (Math.cos(i * 0.7) * 1100);
    const steps = Math.max(Math.round(8200 + stepVariance), 4500);
    const walkCalories = Math.round(steps * 0.04 * (pastWeight / 70));
    const distanceKm = parseFloat(((steps * 0.74) / 1000).toFixed(2));

    // Calorie intake variance around budget
    const calorieIntake = Math.round(profile.dailyCalorieBudget + Math.sin(i * 1.1) * 180);
    const pGrams = Math.round((calorieIntake * 0.28) / 4);
    const cGrams = Math.round((calorieIntake * 0.44) / 4);
    const fGrams = Math.round((calorieIntake * 0.28) / 9);

    const meals: MealEntry[] = [
      {
        id: `meal-seed-b-${i}`,
        timestamp: `${dateStr}T08:15:00.000Z`,
        timeString: '08:15 AM',
        category: 'breakfast',
        rawText: 'Scrambled eggs with toasted bread and green tea',
        mealName: 'Scrambled Eggs & Toast',
        totalCalories: Math.round(calorieIntake * 0.25),
        protein: Math.round(pGrams * 0.26),
        carbs: Math.round(cGrams * 0.28),
        fat: Math.round(fGrams * 0.28),
        fiber: 3,
        items: [
          { id: '1', name: 'Eggs', portion: '2 whole', calories: 140, protein: 12, carbs: 1, fat: 10 },
          { id: '2', name: 'Whole wheat toast', portion: '1 slice', calories: 80, protein: 4, carbs: 15, fat: 1 },
        ],
      },
      {
        id: `meal-seed-l-${i}`,
        timestamp: `${dateStr}T13:30:00.000Z`,
        timeString: '01:30 PM',
        category: 'lunch',
        rawText: 'Chicken rice bowl with steamed greens',
        mealName: 'Chicken Rice Bowl',
        totalCalories: Math.round(calorieIntake * 0.38),
        protein: Math.round(pGrams * 0.42),
        carbs: Math.round(cGrams * 0.40),
        fat: Math.round(fGrams * 0.35),
        fiber: 5,
        items: [
          { id: '3', name: 'Grilled Chicken', portion: '150g', calories: 240, protein: 38, carbs: 0, fat: 7 },
          { id: '4', name: 'Rice', portion: '1 cup', calories: 210, protein: 4, carbs: 45, fat: 0 },
        ],
      },
      {
        id: `meal-seed-d-${i}`,
        timestamp: `${dateStr}T20:00:00.000Z`,
        timeString: '08:00 PM',
        category: 'dinner',
        rawText: 'Salmon fillet with roast asparagus',
        mealName: 'Salmon & Asparagus',
        totalCalories: Math.round(calorieIntake * 0.37),
        protein: Math.round(pGrams * 0.32),
        carbs: Math.round(cGrams * 0.32),
        fat: Math.round(fGrams * 0.37),
        fiber: 4,
        items: [
          { id: '5', name: 'Salmon', portion: '140g', calories: 260, protein: 28, carbs: 0, fat: 15 },
        ],
      },
    ];

    const walks: WalkLog[] = [
      {
        id: `walk-seed-${i}`,
        timestamp: `${dateStr}T18:00:00.000Z`,
        steps,
        durationMinutes: Math.round(steps / 115),
        distanceKm,
        caloriesBurnt: walkCalories,
        source: i % 2 === 0 ? 'wearable' : 'pedometer',
        deviceName: i % 2 === 0 ? 'Galaxy Watch 6' : 'Android Pedometer',
      },
    ];

    records[dateStr] = {
      date: dateStr,
      weightKg: pastWeight,
      meals,
      walks,
      waterMl: 2200 + ((i * 150) % 800),
    };
  }

  return records;
}

export function loadProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load profile', e);
  }
  const defaultProfile = getDefaultProfile();
  saveProfile(defaultProfile);
  return defaultProfile;
}

export function saveProfile(profile: UserProfile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch (e) {
    console.error('Failed to save profile', e);
  }
}

export function loadDays(profile: UserProfile): Record<string, DayRecord> {
  try {
    const raw = localStorage.getItem(DAYS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Object.keys(parsed).length > 0) return parsed;
    }
  } catch (e) {
    console.error('Failed to load days', e);
  }
  const seed = generateSeedHistory(profile);
  saveDays(seed);
  return seed;
}

export function saveDays(days: Record<string, DayRecord>) {
  try {
    localStorage.setItem(DAYS_KEY, JSON.stringify(days));
  } catch (e) {
    console.error('Failed to save days', e);
  }
}

export function loadSchedule(): MealPlanSchedule {
  try {
    const raw = localStorage.getItem(SCHEDULE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load schedule', e);
  }
  const defaultSchedule = getDefaultSchedule();
  saveSchedule(defaultSchedule);
  return defaultSchedule;
}

export function saveSchedule(schedule: MealPlanSchedule) {
  try {
    localStorage.setItem(SCHEDULE_KEY, JSON.stringify(schedule));
  } catch (e) {
    console.error('Failed to save schedule', e);
  }
}

export function loadWearables(): WearableDevice[] {
  try {
    const raw = localStorage.getItem(WEARABLES_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load wearables', e);
  }
  const defaults = getDefaultWearables();
  saveWearables(defaults);
  return defaults;
}

export function saveWearables(wearables: WearableDevice[]) {
  try {
    localStorage.setItem(WEARABLES_KEY, JSON.stringify(wearables));
  } catch (e) {
    console.error('Failed to save wearables', e);
  }
}
