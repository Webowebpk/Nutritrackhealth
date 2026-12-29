import React, { useEffect, useState } from 'react';
import { X, Scale, Target, Flame, Activity, Clock, ShieldCheck, Sparkles, ChevronRight, Info } from 'lucide-react';
import { ActivityLevel, Gender, UserProfile, WeightLossPace } from '../types';
import {
  ACTIVITY_MULTIPLIERS,
  calculateBMR,
  calculateCalorieBudget,
  calculateMacros,
  calculateProjectedDays,
  calculateTDEE,
  PACE_CONFIG,
} from '../utils/calculations';
import { triggerHaptic } from '../utils/bluetooth';

interface ProfileModalProps {
  isOpen: boolean;
  profile: UserProfile;
  onSave: (updated: UserProfile) => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ isOpen, profile, onSave, onClose }) => {
  const [name, setName] = useState(profile.name);
  const [age, setAge] = useState(profile.age > 0 ? String(profile.age) : '');
  const [gender, setGender] = useState<Gender>(profile.gender);
  const [heightCm, setHeightCm] = useState(profile.heightCm > 0 ? String(profile.heightCm) : '');
  const [weightKg, setWeightKg] = useState(profile.weightKg > 0 ? String(profile.weightKg) : '');
  const [targetLossKg, setTargetLossKg] = useState(profile.isConfigured ? String(profile.targetWeightLossKg) : '');
  const [pace, setPace] = useState<WeightLossPace>(profile.pace);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(profile.activityLevel);
  const [dietaryPreference, setDietaryPreference] = useState(profile.dietaryPreference);
  const [wakeTime, setWakeTime] = useState(profile.wakeTime);
  const [sleepTime, setSleepTime] = useState(profile.sleepTime);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName(profile.name || '');
    setAge(profile.age > 0 ? String(profile.age) : '');
    setGender(profile.gender);
    setHeightCm(profile.heightCm > 0 ? String(profile.heightCm) : '');
    setWeightKg(profile.weightKg > 0 ? String(profile.weightKg) : '');
    setTargetLossKg(profile.isConfigured ? String(profile.targetWeightLossKg) : '');
    setPace(profile.pace);
    setActivityLevel(profile.activityLevel);
    setDietaryPreference(profile.dietaryPreference);
    setWakeTime(profile.wakeTime);
    setSleepTime(profile.sleepTime);
    setFormError(null);
  }, [isOpen, profile]);

  if (!isOpen) return null;

  const parsedAge = parseInt(age, 10);
  const parsedHeight = parseFloat(heightCm);
  const parsedWeight = parseFloat(weightKg);
  const parsedLoss = targetLossKg === '' ? 0 : parseFloat(targetLossKg);

  const hasValidStats =
    Number.isFinite(parsedAge) &&
    parsedAge >= 14 &&
    parsedAge <= 99 &&
    Number.isFinite(parsedHeight) &&
    parsedHeight >= 100 &&
    parsedHeight <= 240 &&
    Number.isFinite(parsedWeight) &&
    parsedWeight >= 25 &&
    parsedWeight <= 300;

  const safeLoss = Number.isFinite(parsedLoss) ? Math.max(0, Math.min(parsedLoss, Math.max(parsedWeight - 30, 0))) : 0;

  // Live calculations (only when user has entered valid body stats)
  const bmr = hasValidStats ? calculateBMR(parsedWeight, parsedHeight, parsedAge, gender) : 0;
  const tdee = hasValidStats ? calculateTDEE(bmr, activityLevel) : 0;
  const calcBudget = hasValidStats
    ? calculateCalorieBudget(tdee, pace, gender)
    : { budget: 0, deficit: 0, isFloored: false };
  const { budget, deficit, isFloored } = calcBudget;
  const { days, targetDate } =
    hasValidStats && safeLoss > 0
      ? calculateProjectedDays(safeLoss, pace)
      : { days: 0, targetDate: new Date() };
  const targetWeight = hasValidStats ? Math.max(parsedWeight - safeLoss, 25) : 0;
  const macros = hasValidStats
    ? calculateMacros(budget, parsedWeight)
    : { proteinGrams: 0, carbsGrams: 0, fatGrams: 0, fiberGrams: 0 };

  const handleSave = () => {
    if (!hasValidStats) {
      setFormError('Please enter valid age (14–99), height (100–240 cm), and current weight (25–300 kg).');
      return;
    }
    setFormError(null);
    triggerHaptic('success');
    const updated: UserProfile = {
      ...profile,
      name: name.trim() || 'NutriTrack User',
      age: parsedAge,
      gender,
      heightCm: parsedHeight,
      weightKg: parsedWeight,
      targetWeightLossKg: safeLoss,
      targetWeightKg: targetWeight,
      pace,
      activityLevel,
      dietaryPreference,
      wakeTime,
      sleepTime,
      bmr,
      maintenanceCalories: tdee,
      dailyCalorieBudget: budget,
      macroTargets: macros,
      waterTargetMl: Math.max(Math.round(parsedWeight * 35), 500),
      isConfigured: true,
    };
    onSave(updated);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-3xl bg-slate-900 border border-slate-800 p-5 sm:p-7 shadow-2xl text-slate-100 my-6 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 text-slate-950 font-bold shadow-md shadow-emerald-500/20">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white">Body Profile & Calorie Plan</h3>
              <p className="text-xs text-slate-400">Scientifically calibrated to your height, weight & goals</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Calculation Preview Banner */}
        <div className="mt-4 p-4 rounded-2xl bg-gradient-to-br from-slate-800/90 to-slate-900/90 border border-emerald-500/30 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-700/60">
            <div>
              <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">Your Daily Calorie Limit</span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-white tracking-tight">{hasValidStats ? budget : 0}</span>
                <span className="text-sm font-medium text-slate-400">kcal / day</span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Maintenance (TDEE)</span>
              <div className="text-lg font-bold text-slate-300">{hasValidStats ? tdee : 0} kcal</div>
              <span className="text-[10px] text-emerald-400 font-medium">
                {hasValidStats ? `-${deficit} kcal deficit` : 'Enter your stats below'}
              </span>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
            <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-800">
              <span className="text-[10px] text-slate-400 block">Target Weight</span>
              <span className="font-bold text-emerald-300 text-sm">{hasValidStats ? `${targetWeight} kg` : '--'}</span>
              <span className="text-[9px] text-slate-500 block">(-{safeLoss} kg)</span>
            </div>
            <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-800">
              <span className="text-[10px] text-slate-400 block">Projected Time</span>
              <span className="font-bold text-white text-sm">{days > 0 ? `${Math.round(days / 7)} weeks` : '--'}</span>
              <span className="text-[9px] text-slate-500 block">{days > 0 ? `${days} days` : 'Set goal kg'}</span>
            </div>
            <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-800">
              <span className="text-[10px] text-slate-400 block">Protein Target</span>
              <span className="font-bold text-sky-400 text-sm">{macros.proteinGrams}g</span>
              <span className="text-[9px] text-slate-500 block">Lean mass fuel</span>
            </div>
            <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-800">
              <span className="text-[10px] text-slate-400 block">Target Date</span>
              <span className="font-bold text-amber-300 text-sm">
                {days > 0 ? targetDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '--'}
              </span>
              <span className="text-[9px] text-slate-500 block">{days > 0 ? targetDate.getFullYear() : ''}</span>
            </div>
          </div>

          {hasValidStats && isFloored && (
            <div className="mt-2.5 flex items-center gap-2 p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300">
              <Info className="w-4 h-4 shrink-0" />
              <span>Calorie floor safeguard active to preserve metabolic health (min {gender === 'female' ? '1200' : '1500'} kcal).</span>
            </div>
          )}
        </div>

        {formError && (
          <div className="mt-3 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
            {formError}
          </div>
        )}

        {/* Inputs Form */}
        <div className="mt-5 space-y-4 text-xs">
          {/* Basic Info: Name, Gender, Age */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-400 font-medium mb-1">Your Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-slate-400 font-medium mb-1">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="w-full px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other / Non-binary</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-400 font-medium mb-1">Age (Years)</label>
              <input
                type="number"
                min={14}
                max={99}
                placeholder="e.g. 28"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Height & Weight */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-slate-400 font-medium">Height (cm)</label>
                <span className="text-[11px] text-slate-500 font-mono">
                  {Number.isFinite(parsedHeight) && parsedHeight >= 100
                    ? `${Math.floor(parsedHeight / 30.48)}'${Math.round((parsedHeight % 30.48) / 2.54)}"`
                    : '--'}
                </span>
              </div>
              <input
                type="number"
                min={100}
                max={240}
                placeholder="e.g. 175"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-slate-400 font-medium">Current Weight (kg)</label>
                <span className="text-[11px] text-slate-500 font-mono">
                  {Number.isFinite(parsedWeight) && parsedWeight >= 25
                    ? `${Math.round(parsedWeight * 2.20462)} lbs`
                    : '--'}
                </span>
              </div>
              <input
                type="number"
                step="0.5"
                min={25}
                max={300}
                placeholder="e.g. 75"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Goal: How many kgs to reduce? */}
          <div className="p-3.5 rounded-2xl bg-slate-800/50 border border-slate-700/80">
            <div className="flex items-center justify-between mb-2">
              <label className="text-white font-semibold flex items-center gap-1.5">
                <Target className="w-4 h-4 text-emerald-400" />
                How many kgs do you want to reduce?
              </label>
              <span className="text-emerald-400 font-bold font-mono text-sm">{safeLoss} kg</span>
            </div>

            <div className="flex gap-2 mb-2.5">
              {[0, 2, 5, 8, 10, 15].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setTargetLossKg(String(k));
                  }}
                  className={`flex-1 py-1.5 rounded-xl font-medium text-xs transition ${
                    safeLoss === k && targetLossKg !== ''
                      ? 'bg-emerald-500 text-slate-950 font-bold shadow-md shadow-emerald-500/20'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {k === 0 ? 'Maintain' : `${k} kg`}
                </button>
              ))}
            </div>

            <input
              type="range"
              min={0}
              max={30}
              step={0.5}
              value={safeLoss}
              onChange={(e) => setTargetLossKg(e.target.value)}
              className="w-full accent-emerald-500 h-2 bg-slate-700 rounded-lg cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 mt-1">
              <span>0 kg</span>
              <span>Target Weight: {hasValidStats ? `${targetWeight} kg` : '--'}</span>
              <span>30 kg</span>
            </div>
          </div>

          {/* Weight Loss Pace */}
          <div>
            <label className="block text-slate-400 font-medium mb-1.5">Weight Loss Pace</label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(PACE_CONFIG) as WeightLossPace[]).map((key) => {
                const conf = PACE_CONFIG[key];
                const active = pace === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setPace(key);
                    }}
                    className={`p-2.5 rounded-xl text-left border transition ${
                      active
                        ? 'bg-emerald-500/20 border-emerald-500 text-white'
                        : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs">{conf.label}</span>
                      <span className="text-[10px] text-emerald-400">-{conf.deficit} kcal</span>
                    </div>
                    <span className="text-[10px] text-slate-400 block mt-0.5">{conf.tag}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Activity Level */}
          <div>
            <label className="block text-slate-400 font-medium mb-1">Daily Activity Level</label>
            <select
              value={activityLevel}
              onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
              className="w-full px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
            >
              {(Object.keys(ACTIVITY_MULTIPLIERS) as ActivityLevel[]).map((level) => (
                <option key={level} value={level}>
                  {ACTIVITY_MULTIPLIERS[level].label} ({ACTIVITY_MULTIPLIERS[level].desc})
                </option>
              ))}
            </select>
          </div>

          {/* Dietary Preference & Timings */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-400 font-medium mb-1">Diet Style</label>
              <select
                value={dietaryPreference}
                onChange={(e) => setDietaryPreference(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="Balanced Nutrition">Balanced Nutrition</option>
                <option value="High Protein">High Protein</option>
                <option value="Vegetarian">Vegetarian</option>
                <option value="Vegan">Vegan</option>
                <option value="Intermittent Fasting 16:8">Intermittent Fasting (16:8)</option>
                <option value="Keto / Low Carb">Keto / Low Carb</option>
                <option value="Mediterranean">Mediterranean</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-400 font-medium mb-1">Wake Time</label>
              <input
                type="text"
                value={wakeTime}
                onChange={(e) => setWakeTime(e.target.value)}
                placeholder="07:00 AM"
                className="w-full px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-slate-400 font-medium mb-1">Sleep Time</label>
              <input
                type="text"
                value={sleepTime}
                onChange={(e) => setSleepTime(e.target.value)}
                placeholder="11:00 PM"
                className="w-full px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-medium hover:bg-slate-700 transition"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 font-bold text-slate-950 shadow-lg shadow-emerald-500/25 hover:brightness-110 active:scale-95 transition"
          >
            Save & Update Plan
          </button>
        </div>
      </div>
    </div>
  );
};
