import React from 'react';
import { Flame, Footprints, Droplets, Utensils, Plus, Activity, Heart, ArrowUpRight, TrendingDown, Clock, ShieldCheck, Sparkles } from 'lucide-react';
import { DayRecord, UserProfile, WearableDevice } from '../types';
import { triggerHaptic } from '../utils/bluetooth';

interface DailyDashboardProps {
  profile: UserProfile;
  todayRecord: DayRecord;
  wearables: WearableDevice[];
  onOpenMealLogger: () => void;
  onOpenWalkTracker: () => void;
  onOpenSchedule: () => void;
  onAddWater: (amountMl: number) => void;
  onOpenProfile?: () => void;
  bleConnectedName?: string | null;
  bleLiveHeartRate?: number | null;
}

export const DailyDashboard: React.FC<DailyDashboardProps> = ({
  profile,
  todayRecord,
  wearables,
  onOpenMealLogger,
  onOpenWalkTracker,
  onOpenSchedule,
  onAddWater,
  onOpenProfile,
  bleConnectedName,
  bleLiveHeartRate,
}) => {
  // Aggregate today's food intake
  const totalCaloriesIn = todayRecord.meals.reduce((sum, m) => sum + m.totalCalories, 0);
  const totalProtein = todayRecord.meals.reduce((sum, m) => sum + m.protein, 0);
  const totalCarbs = todayRecord.meals.reduce((sum, m) => sum + m.carbs, 0);
  const totalFat = todayRecord.meals.reduce((sum, m) => sum + m.fat, 0);

  // Aggregate today's walk & exercise burnt calories
  const totalSteps = todayRecord.walks.reduce((sum, w) => sum + w.steps, 0);
  const totalCaloriesBurnt = todayRecord.walks.reduce((sum, w) => sum + w.caloriesBurnt, 0);
  const totalDistanceKm = todayRecord.walks.reduce((sum, w) => sum + w.distanceKm, 0);

  const hasPlan = profile.isConfigured && profile.dailyCalorieBudget > 0;

  // Calorie formula:
  // Net = Consumed - Burnt
  // Remaining = Budget - Net
  const netCalories = Math.max(totalCaloriesIn - totalCaloriesBurnt, 0);
  const remainingCalories = hasPlan ? profile.dailyCalorieBudget - netCalories : 0;

  const connectedWatch = wearables.find((w) => w.connected);

  // Calorie progress percentage (consumed vs budget)
  const netPct = hasPlan ? Math.min(Math.round((netCalories / profile.dailyCalorieBudget) * 100), 120) : 0;

  // Macro percentages
  const proteinPct = profile.macroTargets.proteinGrams > 0 ? Math.min(Math.round((totalProtein / profile.macroTargets.proteinGrams) * 100), 150) : 0;
  const carbsPct = profile.macroTargets.carbsGrams > 0 ? Math.min(Math.round((totalCarbs / profile.macroTargets.carbsGrams) * 100), 150) : 0;
  const fatPct = profile.macroTargets.fatGrams > 0 ? Math.min(Math.round((totalFat / profile.macroTargets.fatGrams) * 100), 150) : 0;

  // Water percentage
  const waterPct = profile.waterTargetMl > 0 ? Math.min(Math.round((todayRecord.waterMl / profile.waterTargetMl) * 100), 150) : 0;

  return (
    <div className="space-y-4 pb-20">
      {/* Top Android Material Card: Primary Calorie & Net Burn Meter */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-slate-900 via-slate-900/95 to-slate-950 p-5 sm:p-6 border border-slate-800/80 shadow-2xl">
        {/* Subtle background glow */}
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-64 h-64 rounded-full bg-teal-500/10 blur-3xl pointer-events-none" />

        {/* Top Header of Card */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">Today&apos;s Calorie Balance</span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (onOpenProfile) {
                triggerHaptic('light');
                onOpenProfile();
              }
            }}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-700/60 text-[11px] text-emerald-300 font-semibold hover:border-emerald-500/40 transition"
          >
            <TrendingDown className="w-3.5 h-3.5 text-emerald-400" />
            <span>{hasPlan ? `Target: -${profile.targetWeightLossKg} kg Goal` : 'Set Your Goal'}</span>
          </button>
        </div>

        {/* Center Ring / Big Metric */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6 py-2">
          {/* Main Numbers */}
          <div className="text-center sm:text-left space-y-1">
            <span className="text-xs text-slate-400 font-medium block">Remaining Calorie Allowance</span>
            <div className="flex items-baseline justify-center sm:justify-start gap-2">
              <span className={`text-4xl sm:text-5xl font-black tracking-tight ${!hasPlan || remainingCalories >= 0 ? 'text-white' : 'text-rose-400'}`}>
                {!hasPlan ? 0 : remainingCalories >= 0 ? remainingCalories : `+${Math.abs(remainingCalories)}`}
              </span>
              <span className="text-base font-semibold text-slate-400">kcal</span>
            </div>
            <p className="text-xs text-slate-400">
              {!hasPlan ? (
                <span className="text-slate-300 font-medium">Set your body stats to calculate your daily calorie limit.</span>
              ) : remainingCalories >= 0 ? (
                <span className="text-emerald-400 font-medium">On track for your daily deficit!</span>
              ) : (
                <span className="text-rose-400 font-medium">Over budget by {Math.abs(remainingCalories)} kcal</span>
              )}
            </p>
            {!hasPlan && onOpenProfile && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('medium');
                  onOpenProfile();
                }}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 font-bold text-xs shadow-md shadow-emerald-500/20 hover:brightness-110 active:scale-95 transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Set Up Body Stats &amp; Goal</span>
              </button>
            )}
          </div>

          {/* SVG Progress Ring */}
          <div className="relative flex items-center justify-center">
            <svg className="w-36 h-36 -rotate-90 transform" viewBox="0 0 120 120">
              {/* Background circle */}
              <circle
                cx="60"
                cy="60"
                r="48"
                className="stroke-slate-800"
                strokeWidth="10"
                fill="transparent"
              />
              {/* Consumed arc */}
              <circle
                cx="60"
                cy="60"
                r="48"
                stroke="url(#emeraldGradient)"
                strokeWidth="10"
                strokeDasharray={2 * Math.PI * 48}
                strokeDashoffset={2 * Math.PI * 48 * (1 - Math.min(netPct / 100, 1))}
                strokeLinecap="round"
                fill="transparent"
                className="transition-all duration-700 ease-out"
              />
              <defs>
                <linearGradient id="emeraldGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#10b981" />
                  <stop offset="100%" stopColor="#06b6d4" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute flex flex-col items-center justify-center text-center">
              <Flame className="w-5 h-5 text-emerald-400" />
              <span className="text-lg font-extrabold text-white">{netPct}%</span>
              <span className="text-[10px] text-slate-400 font-medium">Budget Used</span>
            </div>
          </div>
        </div>

        {/* 3-Pillar Breakdown: Eaten, Burnt (Walking/Wearable), Net */}
        <div className="mt-5 grid grid-cols-3 gap-2 text-center pt-4 border-t border-slate-800/80">
          <div className="p-2.5 rounded-2xl bg-slate-950/60 border border-slate-800">
            <span className="text-[11px] text-slate-400 block font-medium">Intake (Eaten)</span>
            <span className="text-lg font-bold text-emerald-300 font-mono">{totalCaloriesIn}</span>
            <span className="text-[10px] text-slate-500 block">kcal</span>
          </div>

          <div className="p-2.5 rounded-2xl bg-slate-950/60 border border-slate-800">
            <span className="text-[11px] text-slate-400 block font-medium">Walk & Burnt</span>
            <span className="text-lg font-bold text-amber-400 font-mono">-{totalCaloriesBurnt}</span>
            <span className="text-[10px] text-slate-500 block">kcal minus</span>
          </div>

          <div className="p-2.5 rounded-2xl bg-slate-950/60 border border-slate-800">
            <span className="text-[11px] text-slate-400 block font-medium">Net Calories</span>
            <span className="text-lg font-bold text-white font-mono">{netCalories}</span>
            <span className="text-[10px] text-slate-500 block">of {profile.dailyCalorieBudget}</span>
          </div>
        </div>
      </div>

      {/* Quick Action Buttons (Android Floating Pills) */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          onClick={() => {
            triggerHaptic('medium');
            onOpenMealLogger();
          }}
          className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl bg-gradient-to-b from-emerald-500/15 to-emerald-500/5 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20 active:scale-95 transition shadow-sm"
        >
          <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
            <Utensils className="w-5 h-5" />
          </div>
          <span className="text-xs font-bold text-white">Log Meal</span>
          <span className="text-[10px] text-emerald-400/90 font-medium">AI auto-calc</span>
        </button>

        <button
          onClick={() => {
            triggerHaptic('medium');
            onOpenWalkTracker();
          }}
          className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl bg-gradient-to-b from-amber-500/15 to-amber-500/5 border border-amber-500/30 text-amber-300 hover:bg-amber-500/20 active:scale-95 transition shadow-sm"
        >
          <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
            <Footprints className="w-5 h-5" />
          </div>
          <span className="text-xs font-bold text-white">Walk & Steps</span>
          <span className="text-[10px] text-amber-400/90 font-medium">{totalSteps.toLocaleString()} done</span>
        </button>

        <button
          onClick={() => {
            triggerHaptic('medium');
            onOpenSchedule();
          }}
          className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl bg-gradient-to-b from-sky-500/15 to-sky-500/5 border border-sky-500/30 text-sky-300 hover:bg-sky-500/20 active:scale-95 transition shadow-sm"
        >
          <div className="p-2 rounded-xl bg-sky-500/20 text-sky-400">
            <Clock className="w-5 h-5" />
          </div>
          <span className="text-xs font-bold text-white">Meal Times</span>
          <span className="text-[10px] text-sky-400/90 font-medium">Full Schedule</span>
        </button>
      </div>

      {/* Macronutrients Breakdown Card */}
      <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-4 sm:p-5 shadow-lg">
        <div className="flex items-center justify-between mb-3.5">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs sm:text-sm font-bold text-white">Macronutrients Split</h3>
          </div>
          <span className="text-[11px] text-slate-400 font-medium">Target vs Consumed</span>
        </div>

        <div className="space-y-3">
          {/* Protein */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                Protein
              </span>
              <span className="font-mono text-slate-300">
                <strong className="text-white">{Math.round(totalProtein)}g</strong> / {profile.macroTargets.proteinGrams}g ({proteinPct}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-blue-400 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(proteinPct, 100)}%` }}
              />
            </div>
          </div>

          {/* Carbs */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                Carbohydrates
              </span>
              <span className="font-mono text-slate-300">
                <strong className="text-white">{Math.round(totalCarbs)}g</strong> / {profile.macroTargets.carbsGrams}g ({carbsPct}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(carbsPct, 100)}%` }}
              />
            </div>
          </div>

          {/* Fat */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                Healthy Fats
              </span>
              <span className="font-mono text-slate-300">
                <strong className="text-white">{Math.round(totalFat)}g</strong> / {profile.macroTargets.fatGrams}g ({fatPct}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-rose-500 to-pink-400 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(fatPct, 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Walking Activity & Hydration 2-Column Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {/* Walking & Wearable Card */}
        <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-4 shadow-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-xl bg-amber-500/20 text-amber-400">
                  <Footprints className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">Steps & Distance</h4>
                  <span className="text-[10px] text-slate-400 flex items-center gap-1">
                    {bleConnectedName ? (
                      <>
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        <span className="text-emerald-300 font-medium truncate">
                          {bleConnectedName}
                          {bleLiveHeartRate ? ` • ${bleLiveHeartRate} BPM` : ' (Live)'}
                        </span>
                      </>
                    ) : connectedWatch ? (
                      connectedWatch.name
                    ) : (
                      'No watch paired'
                    )}
                  </span>
                </div>
              </div>
              <button
                onClick={onOpenWalkTracker}
                className="text-amber-400 hover:text-amber-300 text-xs font-semibold flex items-center gap-0.5"
              >
                Track <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="my-2 flex items-baseline gap-2">
              <span className="text-2xl font-black text-white font-mono">{totalSteps.toLocaleString()}</span>
              <span className="text-xs text-slate-400">/ 10,000 steps</span>
            </div>

            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden mb-2">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-orange-400 rounded-full transition-all duration-500"
                style={{ width: `${Math.min((totalSteps / 10000) * 100, 100)}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-800/80">
            <span>Distance: <strong className="text-slate-200">{totalDistanceKm} km</strong></span>
            <span>Burnt: <strong className="text-amber-400">-{totalCaloriesBurnt} kcal</strong></span>
          </div>
        </div>

        {/* Hydration Card */}
        <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-4 shadow-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-xl bg-cyan-500/20 text-cyan-400">
                  <Droplets className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">Water Intake</h4>
                  <span className="text-[10px] text-slate-400">Metabolic support</span>
                </div>
              </div>
              <span className="text-cyan-400 font-bold text-xs font-mono">{waterPct}%</span>
            </div>

            <div className="my-2 flex items-baseline gap-2">
              <span className="text-2xl font-black text-white font-mono">{(todayRecord.waterMl / 1000).toFixed(1)}</span>
              <span className="text-xs text-slate-400">/ {(profile.waterTargetMl / 1000).toFixed(1)} Liters</span>
            </div>

            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden mb-2">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-blue-400 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(waterPct, 100)}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
            <span className="text-[11px] text-slate-400">{Math.round(todayRecord.waterMl / 250)} glasses logged</span>
            <div className="flex gap-1.5">
              <button
                onClick={() => {
                  triggerHaptic('light');
                  onAddWater(250);
                }}
                className="px-2.5 py-1 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-xs font-bold transition active:scale-95"
              >
                +250ml
              </button>
              <button
                onClick={() => {
                  triggerHaptic('light');
                  onAddWater(500);
                }}
                className="px-2.5 py-1 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-xs font-bold transition active:scale-95"
              >
                +500ml
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Today's Meals Timeline Summary */}
      <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-4 sm:p-5 shadow-lg">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Utensils className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs sm:text-sm font-bold text-white">Logged Meals Today ({todayRecord.meals.length})</h3>
          </div>
          <button
            onClick={onOpenMealLogger}
            className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add Food
          </button>
        </div>

        {todayRecord.meals.length === 0 ? (
          <div className="text-center py-6 border border-dashed border-slate-800 rounded-2xl">
            <p className="text-xs text-slate-400">No meals logged yet today.</p>
            <button
              onClick={onOpenMealLogger}
              className="mt-2.5 px-4 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/30 transition"
            >
              Enter what you ate
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {todayRecord.meals.map((meal) => (
              <div
                key={meal.id}
                className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between gap-3 hover:border-slate-700 transition"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-emerald-400 px-2 py-0.5 rounded-md">
                      {meal.category.replace('_', ' ')}
                    </span>
                    <span className="text-[11px] text-slate-500">{meal.timeString}</span>
                  </div>
                  <h4 className="text-xs font-bold text-white">{meal.mealName}</h4>
                  <p className="text-[11px] text-slate-400 line-clamp-1">{meal.rawText}</p>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-sm font-extrabold text-white font-mono">{meal.totalCalories}</span>
                  <span className="text-[10px] text-slate-400 block">kcal</span>
                  <div className="text-[9px] text-slate-500 font-mono">
                    P:{Math.round(meal.protein)}g • C:{Math.round(meal.carbs)}g • F:{Math.round(meal.fat)}g
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
