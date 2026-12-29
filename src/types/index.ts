export type Gender = 'male' | 'female' | 'other';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

export type WeightLossPace = 'mild' | 'standard' | 'accelerated' | 'intensive';

export interface UserProfile {
  name: string;
  age: number;
  gender: Gender;
  heightCm: number;
  weightKg: number;
  targetWeightLossKg: number; // e.g. 5kg to lose
  targetWeightKg: number;     // weightKg - targetWeightLossKg
  pace: WeightLossPace;       // mild (-250), standard (-500), etc.
  activityLevel: ActivityLevel;
  dietaryPreference: string;  // 'Balanced', 'High Protein', 'Vegetarian', 'Vegan', 'Keto', 'Intermittent Fasting'
  wakeTime: string;          // e.g. '07:00'
  sleepTime: string;         // e.g. '23:00'
  dailyCalorieBudget: number; // calculated TDEE minus deficit
  maintenanceCalories: number; // TDEE
  bmr: number;
  macroTargets: {
    proteinGrams: number;
    carbsGrams: number;
    fatGrams: number;
    fiberGrams: number;
  };
  waterTargetMl: number;
  isConfigured: boolean;
}

export type MealCategory = 'breakfast' | 'morning_snack' | 'lunch' | 'evening_snack' | 'dinner' | 'late_snack';

export interface FoodItem {
  id: string;
  name: string;
  portion: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
}

export interface MealEntry {
  id: string;
  timestamp: string; // ISO string
  timeString: string; // e.g. '08:30 AM'
  category: MealCategory;
  rawText: string;
  mealName: string;
  totalCalories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  items: FoodItem[];
  healthTip?: string;
  glycemicIndex?: string;
}

export interface ScheduledMealItem {
  id: string;
  mealType: string;
  recommendedTime: string; // e.g. '08:00 AM'
  time24: string; // e.g. '08:00'
  title: string;
  description: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  benefits?: string;
  portionSuggestion?: string;
  isEaten?: boolean;
}

export interface MealPlanSchedule {
  planName: string;
  summary: string;
  targetCalories: number;
  estimatedDeficitKcal: number;
  projectedDaysToGoal: number;
  dailyWaterTargetMl: number;
  schedule: ScheduledMealItem[];
}

export interface WalkLog {
  id: string;
  timestamp: string;
  steps: number;
  durationMinutes: number;
  distanceKm: number;
  caloriesBurnt: number;
  source: 'manual' | 'pedometer' | 'wearable' | 'simulation';
  deviceName?: string;
  avgHeartRateBpm?: number;
}

export type WearableBrand = 'wear_os' | 'health_connect' | 'fitbit' | 'garmin' | 'polar' | 'apple_health' | 'bluetooth_generic';

export interface WearableDevice {
  id: string;
  name: string;
  brand: WearableBrand;
  connected: boolean;
  batteryLevel?: number;
  lastSyncedAt?: string;
  heartRateBpm?: number;
  todayStepsSynced: number;
  todayCaloriesBurntSynced: number;
  syncStatus: 'idle' | 'syncing' | 'connected' | 'error';
  bleDeviceId?: string;
  manufacturer?: string;
  services?: string[];
}

export interface DayRecord {
  date: string; // YYYY-MM-DD
  weightKg?: number;
  meals: MealEntry[];
  walks: WalkLog[];
  waterMl: number;
  notes?: string;
}
