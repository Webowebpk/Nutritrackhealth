import { ActivityLevel, Gender, UserProfile, WeightLossPace } from '../types';

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, { factor: number; label: string; desc: string }> = {
  sedentary: { factor: 1.2, label: 'Sedentary', desc: 'Little or no exercise, desk job' },
  light: { factor: 1.375, label: 'Lightly Active', desc: 'Light exercise / sports 1-3 days/week' },
  moderate: { factor: 1.55, label: 'Moderately Active', desc: 'Moderate exercise 3-5 days/week' },
  active: { factor: 1.725, label: 'Very Active', desc: 'Hard exercise 6-7 days/week' },
  very_active: { factor: 1.9, label: 'Extremely Active', desc: 'Physical job or twice daily training' },
};

export const PACE_CONFIG: Record<WeightLossPace, { deficit: number; weeklyLossKg: number; label: string; tag: string }> = {
  mild: { deficit: 250, weeklyLossKg: 0.25, label: 'Gentle (0.25 kg/week)', tag: 'Sustainable & Easy' },
  standard: { deficit: 500, weeklyLossKg: 0.5, label: 'Recommended (0.5 kg/week)', tag: 'Optimal Fat Loss' },
  accelerated: { deficit: 750, weeklyLossKg: 0.75, label: 'Fast (0.75 kg/week)', tag: 'Requires Focus' },
  intensive: { deficit: 1000, weeklyLossKg: 1.0, label: 'Aggressive (1.0 kg/week)', tag: 'Maximum Safe Cap' },
};

export function calculateBMR(weightKg: number, heightCm: number, age: number, gender: Gender): number {
  if (gender === 'male') {
    return Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + 5);
  } else if (gender === 'female') {
    return Math.round(10 * weightKg + 6.25 * heightCm - 5 * age - 161);
  } else {
    const maleBmr = 10 * weightKg + 6.25 * heightCm - 5 * age + 5;
    const femaleBmr = 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
    return Math.round((maleBmr + femaleBmr) / 2);
  }
}

export function calculateTDEE(bmr: number, activityLevel: ActivityLevel): number {
  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel]?.factor || 1.2;
  return Math.round(bmr * multiplier);
}

export function calculateCalorieBudget(
  tdee: number,
  pace: WeightLossPace,
  gender: Gender
): { budget: number; deficit: number; isFloored: boolean } {
  const requestedDeficit = PACE_CONFIG[pace].deficit;
  const rawBudget = tdee - requestedDeficit;
  const minFloor = gender === 'female' ? 1200 : 1500;

  if (rawBudget < minFloor) {
    return {
      budget: minFloor,
      deficit: Math.max(tdee - minFloor, 0),
      isFloored: true,
    };
  }

  return {
    budget: Math.round(rawBudget),
    deficit: requestedDeficit,
    isFloored: false,
  };
}

export function calculateProjectedDays(targetWeightLossKg: number, pace: WeightLossPace): { days: number; targetDate: Date } {
  const weeklyLoss = PACE_CONFIG[pace].weeklyLossKg;
  if (targetWeightLossKg <= 0 || weeklyLoss <= 0) {
    return { days: 0, targetDate: new Date() };
  }
  const weeks = targetWeightLossKg / weeklyLoss;
  const days = Math.round(weeks * 7);
  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() + days);
  return { days, targetDate };
}

export function calculateMacros(dailyCalories: number, weightKg: number) {
  // Protein: ~2g per kg bodyweight, capped at 32% of calories
  let proteinGrams = Math.round(weightKg * 2.0);
  let proteinCals = proteinGrams * 4;
  if (proteinCals > dailyCalories * 0.35) {
    proteinGrams = Math.round((dailyCalories * 0.30) / 4);
    proteinCals = proteinGrams * 4;
  }

  // Fat: 28% of calories
  const fatCals = dailyCalories * 0.28;
  const fatGrams = Math.round(fatCals / 9);

  // Carbs: remainder
  const carbCals = Math.max(dailyCalories - (proteinCals + fatCals), 0);
  const carbsGrams = Math.round(carbCals / 4);

  // Fiber: 14g per 1000 kcal
  const fiberGrams = Math.round((dailyCalories / 1000) * 14);

  return {
    proteinGrams,
    carbsGrams,
    fatGrams,
    fiberGrams,
  };
}

export function calculateWalkingCalories(steps: number, userWeightKg: number): number {
  if (steps <= 0) return 0;
  // Basal baseline ~0.04 kcal / step for standard 70kg adult
  const cals = steps * 0.04 * (userWeightKg / 70);
  return Math.round(cals);
}

export function calculateDistanceKm(steps: number): number {
  // Average step stride ~ 0.74 meters
  return parseFloat(((steps * 0.74) / 1000).toFixed(2));
}

export function formatTimeAgo(timestamp: string): string {
  const diff = Date.now() - new Date(timestamp).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
