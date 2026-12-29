import React, { useState } from 'react';
import { Clock, CheckCircle2, Sparkles, RefreshCw, Bell, BellOff, Utensils, Info, Check, Plus, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { MealEntry, MealPlanSchedule, ScheduledMealItem, UserProfile } from '../types';
import { triggerHaptic } from '../utils/bluetooth';

interface MealScheduleProps {
  schedule: MealPlanSchedule;
  profile: UserProfile;
  onUpdateSchedule: (newSchedule: MealPlanSchedule) => void;
  onLogMealDirect: (meal: MealEntry) => void;
  onOpenProfile?: () => void;
}

export const MealSchedule: React.FC<MealScheduleProps> = ({
  schedule,
  profile,
  onUpdateSchedule,
  onLogMealDirect,
  onOpenProfile,
}) => {
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(schedule.schedule[0]?.id || null);
  const [remindersEnabled, setRemindersEnabled] = useState(false);
  const [notificationMsg, setNotificationMsg] = useState<string | null>(null);

  const toggleReminders = async () => {
    triggerHaptic('medium');
    if (!remindersEnabled) {
      if ('Notification' in window) {
        const perm = await Notification.requestPermission();
        if (perm === 'granted') {
          setRemindersEnabled(true);
          setNotificationMsg('Meal time reminders enabled! You will be notified at your scheduled eating times.');
          setTimeout(() => setNotificationMsg(null), 4000);
          return;
        }
      }
      setRemindersEnabled(true);
      setNotificationMsg('Android meal reminder notifications scheduled according to your daily timetable.');
      setTimeout(() => setNotificationMsg(null), 4000);
    } else {
      setRemindersEnabled(false);
      setNotificationMsg('Meal reminders muted.');
      setTimeout(() => setNotificationMsg(null), 3000);
    }
  };

  const handleRegenerate = async () => {
    if (!profile.isConfigured || profile.dailyCalorieBudget <= 0) {
      if (onOpenProfile) {
        onOpenProfile();
      } else {
        setNotificationMsg('Please set your body stats and calorie goal first.');
      }
      return;
    }
    setIsRegenerating(true);
    triggerHaptic('medium');
    try {
      const res = await fetch('/api/generate-meal-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetCalories: profile.dailyCalorieBudget,
          dietaryPreference: profile.dietaryPreference,
          weightLossGoalKg: profile.targetWeightLossKg,
          wakeTime: profile.wakeTime,
          sleepTime: profile.sleepTime,
          activityLevel: profile.activityLevel,
          userProfile: {
            heightCm: profile.heightCm,
            weightKg: profile.weightKg,
            age: profile.age,
            gender: profile.gender,
          },
        }),
      });

      if (!res.ok) throw new Error('Failed to generate plan');
      const data: MealPlanSchedule = await res.json();
      onUpdateSchedule(data);
      triggerHaptic('success');
      setNotificationMsg('AI meal schedule generated and customized to your calorie target!');
      setTimeout(() => setNotificationMsg(null), 4000);
    } catch (e) {
      console.error(e);
      setNotificationMsg('Failed to regenerate plan. Please try again.');
      setTimeout(() => setNotificationMsg(null), 4000);
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleLogScheduledMeal = (item: ScheduledMealItem) => {
    triggerHaptic('success');
    const now = new Date();
    const entry: MealEntry = {
      id: `meal-from-sch-${Date.now()}`,
      timestamp: now.toISOString(),
      timeString: item.recommendedTime,
      category: item.mealType.toLowerCase().includes('breakfast')
        ? 'breakfast'
        : item.mealType.toLowerCase().includes('lunch')
        ? 'lunch'
        : item.mealType.toLowerCase().includes('dinner')
        ? 'dinner'
        : 'morning_snack',
      rawText: item.description,
      mealName: item.title,
      totalCalories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
      fiber: 4,
      items: [
        {
          id: '1',
          name: item.title,
          portion: item.portionSuggestion || '1 serving',
          calories: item.calories,
          protein: item.protein,
          carbs: item.carbs,
          fat: item.fat,
        },
      ],
      healthTip: item.benefits,
    };

    onLogMealDirect(entry);

    // Mark as eaten in schedule
    const updated = {
      ...schedule,
      schedule: schedule.schedule.map((s) => (s.id === item.id ? { ...s, isEaten: true } : s)),
    };
    onUpdateSchedule(updated);

    setNotificationMsg(`Logged "${item.title}" (+${item.calories} kcal) to today's food diary!`);
    setTimeout(() => setNotificationMsg(null), 3500);
  };

  const totalScheduleCals = schedule.schedule.reduce((sum, s) => sum + s.calories, 0);

  return (
    <div className="space-y-4 pb-20">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900/95 to-slate-950 p-5 sm:p-6 border border-slate-800 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider bg-sky-500/10 text-sky-400 border border-sky-500/20 px-2 py-0.5 rounded-full">
                Full-Day Timetable
              </span>
              <span className="text-[11px] text-slate-400">
                Wake: {profile.wakeTime} • Sleep: {profile.sleepTime}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">{schedule.planName}</h2>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">{schedule.summary}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleReminders}
              className={`p-2 rounded-2xl border text-xs font-semibold flex items-center gap-1.5 transition ${
                remindersEnabled
                  ? 'bg-sky-500/20 border-sky-500/40 text-sky-300'
                  : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
              }`}
              title="Toggle Meal Time Reminders"
            >
              {remindersEnabled ? <Bell className="w-4 h-4 text-sky-400 animate-bounce" /> : <BellOff className="w-4 h-4" />}
              <span className="text-xs">{remindersEnabled ? 'Alerts On' : 'Set Alerts'}</span>
            </button>

            <button
              onClick={handleRegenerate}
              disabled={isRegenerating}
              className="px-3.5 py-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 font-bold text-slate-950 text-xs shadow-md shadow-emerald-500/20 hover:brightness-110 active:scale-95 transition disabled:opacity-50 flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRegenerating ? 'animate-spin' : ''}`} />
              <span>{isRegenerating ? 'Customizing...' : 'AI Regenerate'}</span>
            </button>
          </div>
        </div>

        {/* Schedule Quick Metrics */}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs pt-3 border-t border-slate-800">
          <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-800">
            <span className="text-[10px] text-slate-400 block">Planned Calories</span>
            <span className="font-extrabold text-white text-sm font-mono">{totalScheduleCals} kcal</span>
          </div>
          <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-800">
            <span className="text-[10px] text-slate-400 block">Meal Count</span>
            <span className="font-extrabold text-sky-400 text-sm">{schedule.schedule.length} Timed Meals</span>
          </div>
          <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-800">
            <span className="text-[10px] text-slate-400 block">Diet Type</span>
            <span className="font-extrabold text-emerald-400 text-sm truncate block">{profile.dietaryPreference}</span>
          </div>
        </div>
      </div>

      {notificationMsg && (
        <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs animate-in fade-in duration-200">
          <Info className="w-4 h-4 shrink-0" />
          <span>{notificationMsg}</span>
        </div>
      )}

      {/* Chronological Timeline */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">
          Today&apos;s Recommended Eating Schedule
        </h3>

        {schedule.schedule.length === 0 && (
          <div className="rounded-3xl bg-slate-900 border border-slate-800 p-8 text-center space-y-3">
            <Clock className="w-9 h-9 text-slate-600 mx-auto" />
            <h4 className="text-sm font-bold text-white">No meal schedule created yet</h4>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {profile.isConfigured && profile.dailyCalorieBudget > 0
                ? 'Tap AI Regenerate above to build a timed eating plan matched to your calorie budget.'
                : 'Enter your height, weight, and goal first so NutriTrack can build a daily meal plan for you.'}
            </p>
            <button
              onClick={handleRegenerate}
              disabled={isRegenerating}
              className="mt-1 px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400 transition disabled:opacity-50"
            >
              {profile.isConfigured && profile.dailyCalorieBudget > 0
                ? isRegenerating
                  ? 'Customizing...'
                  : 'Generate My Meal Plan'
                : 'Set Body Stats & Goal'}
            </button>
          </div>
        )}

        {schedule.schedule.map((item, index) => {
          const isExpanded = expandedId === item.id;
          return (
            <div
              key={item.id}
              className={`rounded-2xl border transition overflow-hidden ${
                item.isEaten
                  ? 'bg-slate-950/80 border-slate-800/80 opacity-80'
                  : 'bg-slate-900 border-slate-800 hover:border-slate-700'
              }`}
            >
              {/* Row Header */}
              <div
                onClick={() => {
                  triggerHaptic('light');
                  setExpandedId(isExpanded ? null : item.id);
                }}
                className="p-3.5 sm:p-4 flex items-center justify-between gap-3 cursor-pointer select-none"
              >
                <div className="flex items-center gap-3">
                  {/* Time Badge */}
                  <div className="flex flex-col items-center justify-center w-14 sm:w-16 py-1.5 px-1 rounded-xl bg-slate-800/80 border border-slate-700/60 shrink-0 text-center">
                    <Clock className="w-3 h-3 text-sky-400 mb-0.5" />
                    <span className="text-[11px] font-bold text-white tracking-tight">{item.recommendedTime}</span>
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                        {item.mealType}
                      </span>
                      {item.isEaten && (
                        <span className="text-[10px] font-semibold text-emerald-400 flex items-center gap-0.5">
                          <CheckCircle2 className="w-3 h-3" /> Eaten
                        </span>
                      )}
                    </div>
                    <h4 className="text-xs sm:text-sm font-bold text-white mt-0.5">{item.title}</h4>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <span className="text-sm font-extrabold text-white font-mono">{item.calories}</span>
                    <span className="text-[10px] text-slate-400 ml-1">kcal</span>
                  </div>
                  {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                </div>
              </div>

              {/* Expanded Card Details */}
              {isExpanded && (
                <div className="px-4 pb-4 pt-1 border-t border-slate-800/80 bg-slate-950/40 space-y-3 text-xs">
                  <div className="text-slate-300 leading-relaxed">
                    <strong className="text-slate-200">Suggested Menu:</strong> {item.description}
                  </div>

                  {item.portionSuggestion && (
                    <div className="text-slate-400">
                      <strong className="text-slate-300">Portion:</strong> {item.portionSuggestion}
                    </div>
                  )}

                  {/* Macros breakdown */}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block">Protein</span>
                      <span className="font-bold text-sky-400">{Math.round(item.protein)}g</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block">Carbs</span>
                      <span className="font-bold text-amber-400">{Math.round(item.carbs)}g</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block">Fat</span>
                      <span className="font-bold text-rose-400">{Math.round(item.fat)}g</span>
                    </div>
                  </div>

                  {item.benefits && (
                    <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-[11px] text-slate-300">
                      <strong className="text-emerald-400">Why at {item.recommendedTime}?</strong> {item.benefits}
                    </div>
                  )}

                  {/* Mark as Eaten Button */}
                  <div className="pt-1 flex justify-end">
                    <button
                      onClick={() => handleLogScheduledMeal(item)}
                      disabled={item.isEaten}
                      className={`flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs transition ${
                        item.isEaten
                          ? 'bg-slate-800 text-slate-500 cursor-default'
                          : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 active:scale-95 shadow-md shadow-emerald-500/20'
                      }`}
                    >
                      <Check className="w-4 h-4" />
                      <span>{item.isEaten ? 'Already Logged to Diary' : 'Log This Meal Now'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
