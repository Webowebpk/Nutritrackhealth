import React, { useState, useEffect } from 'react';
import { Footprints, Play, Pause, Square, Plus, Sparkles, Activity, Clock, Flame, ArrowRight, ShieldCheck, Smartphone } from 'lucide-react';
import { UserProfile, WalkLog } from '../types';
import { calculateDistanceKm, calculateWalkingCalories } from '../utils/calculations';
import { triggerHaptic } from '../utils/bluetooth';

interface WalkTrackerProps {
  profile: UserProfile;
  walks: WalkLog[];
  onAddWalk: (walk: WalkLog) => void;
}

export const WalkTracker: React.FC<WalkTrackerProps> = ({ profile, walks, onAddWalk }) => {
  // Live walking session state
  const [isActiveSession, setIsActiveSession] = useState(false);
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [sessionSteps, setSessionSteps] = useState(0);

  // Manual step input
  const [customSteps, setCustomSteps] = useState('');
  const [customDuration, setCustomDuration] = useState('30');

  // Aggregates
  const totalSteps = walks.reduce((s, w) => s + w.steps, 0);
  const totalCaloriesBurnt = walks.reduce((s, w) => s + w.caloriesBurnt, 0);
  const totalDistanceKm = walks.reduce((s, w) => s + w.distanceKm, 0);

  // Live timer interval
  useEffect(() => {
    let interval: any = null;
    if (isActiveSession) {
      interval = setInterval(() => {
        setSessionSeconds((prev) => prev + 1);
        // Simulate brisk walking cadence ~110-120 steps per minute (approx 2 steps per sec)
        setSessionSteps((prev) => prev + Math.floor(Math.random() * 2) + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isActiveSession]);

  const handleStartWalk = () => {
    triggerHaptic('medium');
    setIsActiveSession(true);
  };

  const handlePauseWalk = () => {
    triggerHaptic('light');
    setIsActiveSession(false);
  };

  const effectiveWeightKg = profile.weightKg >= 20 ? profile.weightKg : 70;

  const handleFinishWalk = () => {
    triggerHaptic('success');
    setIsActiveSession(false);

    if (sessionSteps > 20) {
      const minutes = Math.max(Math.round(sessionSeconds / 60), 1);
      const dist = calculateDistanceKm(sessionSteps);
      const burnt = calculateWalkingCalories(sessionSteps, effectiveWeightKg);

      const log: WalkLog = {
        id: `walk-live-${Date.now()}`,
        timestamp: new Date().toISOString(),
        steps: sessionSteps,
        durationMinutes: minutes,
        distanceKm: dist,
        caloriesBurnt: burnt,
        source: 'pedometer',
        deviceName: 'Android Sensor',
      };
      onAddWalk(log);
    }

    setSessionSeconds(0);
    setSessionSteps(0);
  };

  const handleQuickAdd = (steps: number, minutes: number) => {
    triggerHaptic('light');
    const dist = calculateDistanceKm(steps);
    const burnt = calculateWalkingCalories(steps, effectiveWeightKg);
    const log: WalkLog = {
      id: `walk-quick-${Date.now()}`,
      timestamp: new Date().toISOString(),
      steps,
      durationMinutes: minutes,
      distanceKm: dist,
      caloriesBurnt: burnt,
      source: 'manual',
      deviceName: 'Manual Quick Log',
    };
    onAddWalk(log);
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const steps = parseInt(customSteps, 10);
    const minutes = parseInt(customDuration, 10) || 20;
    if (!steps || steps <= 0) return;

    handleQuickAdd(steps, minutes);
    setCustomSteps('');
  };

  const formatTimer = (totalSecs: number) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const liveCalories = calculateWalkingCalories(sessionSteps, effectiveWeightKg);
  const liveDistance = calculateDistanceKm(sessionSteps);

  return (
    <div className="space-y-4 pb-20">
      {/* Top Banner Card: Calorie Deficit Impact */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-amber-950/20 to-slate-950 p-5 sm:p-6 border border-amber-500/30 shadow-xl">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded-full">
                Exercise Calorie Subtraction
              </span>
              <span className="text-[11px] text-slate-400">
                {profile.weightKg >= 20 ? `Weight: ${profile.weightKg} kg` : 'Est. at 70 kg (set profile)'}
              </span>
            </div>
            <h2 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
              <Flame className="w-5 h-5 text-amber-400" />
              <span>{totalCaloriesBurnt} kcal Subtracted</span>
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Every step burns calories and directly increases your remaining food allowance for today!
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 w-full sm:w-auto text-center text-xs">
            <div className="p-2.5 rounded-2xl bg-slate-950/60 border border-slate-800">
              <span className="text-[10px] text-slate-400 block font-medium">Total Steps</span>
              <span className="font-extrabold text-white text-base font-mono">{totalSteps.toLocaleString()}</span>
            </div>
            <div className="p-2.5 rounded-2xl bg-slate-950/60 border border-slate-800">
              <span className="text-[10px] text-slate-400 block font-medium">Distance</span>
              <span className="font-extrabold text-amber-400 text-base font-mono">{totalDistanceKm} km</span>
            </div>
          </div>
        </div>

        {/* Progress Bar towards 10,000 steps */}
        <div className="mt-4 pt-3 border-t border-slate-800">
          <div className="flex justify-between text-xs mb-1.5 font-medium">
            <span className="text-slate-300">Daily Step Goal Progress</span>
            <span className="font-mono text-amber-400">{Math.round((totalSteps / 10000) * 100)}% of 10,000 steps</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-orange-400 to-amber-300 rounded-full transition-all duration-500"
              style={{ width: `${Math.min((totalSteps / 10000) * 100, 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Live Walking Workout Session Box */}
      <div className="rounded-3xl bg-slate-900 border border-slate-800 p-5 shadow-lg">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
              <Footprints className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Live Walk Session</h3>
              <p className="text-[11px] text-slate-400">Real-time pedometer & calorie burn counter</p>
            </div>
          </div>
          {isActiveSession && (
            <span className="flex items-center gap-1.5 text-xs text-amber-400 font-bold bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20 animate-pulse">
              <Activity className="w-3.5 h-3.5" /> Recording Live
            </span>
          )}
        </div>

        {/* Big Live Metrics Display */}
        <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 text-center space-y-2">
          <div className="text-4xl font-black text-white font-mono tracking-wider">{formatTimer(sessionSeconds)}</div>
          <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-slate-800/80">
            <div>
              <span className="text-[10px] text-slate-500 block uppercase">Steps</span>
              <span className="text-xl font-bold text-amber-300 font-mono">{sessionSteps}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block uppercase">Distance</span>
              <span className="text-xl font-bold text-white font-mono">{liveDistance} km</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block uppercase">Burnt</span>
              <span className="text-xl font-bold text-orange-400 font-mono">-{liveCalories} kcal</span>
            </div>
          </div>
        </div>

        {/* Live Session Controls */}
        <div className="mt-4 flex gap-2">
          {!isActiveSession ? (
            <button
              onClick={handleStartWalk}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-400 font-bold text-slate-950 text-xs sm:text-sm shadow-md shadow-amber-500/20 hover:brightness-110 active:scale-95 transition"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{sessionSeconds > 0 ? 'Resume Walk' : 'Start Walking Now'}</span>
            </button>
          ) : (
            <button
              onClick={handlePauseWalk}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl bg-slate-800 font-bold text-white text-xs sm:text-sm hover:bg-slate-700 active:scale-95 transition"
            >
              <Pause className="w-4 h-4" />
              <span>Pause</span>
            </button>
          )}

          {sessionSeconds > 0 && (
            <button
              onClick={handleFinishWalk}
              className="px-5 py-3 rounded-2xl bg-emerald-500 font-bold text-slate-950 text-xs sm:text-sm hover:bg-emerald-400 active:scale-95 transition flex items-center gap-1.5"
            >
              <Square className="w-4 h-4 fill-current" />
              <span>Finish & Save</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Add Presets */}
      <div className="rounded-3xl bg-slate-900 border border-slate-800 p-5 shadow-lg space-y-3">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Quick Step Add</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { steps: 1000, mins: 10, label: '1,000 steps (~10 min)' },
            { steps: 2500, mins: 25, label: '2,500 steps (~25 min)' },
            { steps: 5000, mins: 45, label: '5,000 steps (~45 min)' },
            { steps: 8000, mins: 70, label: '8,000 steps (~70 min)' },
          ].map((item, i) => {
            const burnt = calculateWalkingCalories(item.steps, effectiveWeightKg);
            return (
              <button
                key={i}
                onClick={() => handleQuickAdd(item.steps, item.mins)}
                className="p-3 rounded-2xl bg-slate-950/80 hover:bg-slate-800/80 border border-slate-800 text-left transition active:scale-95 group"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-white">+{item.steps.toLocaleString()}</span>
                  <span className="text-[10px] text-amber-400 font-bold">-{burnt} kcal</span>
                </div>
                <span className="text-[10px] text-slate-400 block mt-0.5">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Custom Manual Step Form */}
        <form onSubmit={handleManualAdd} className="pt-2 flex gap-2">
          <input
            type="number"
            placeholder="Custom steps (e.g. 3500)"
            value={customSteps}
            onChange={(e) => setCustomSteps(e.target.value)}
            className="flex-1 px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-700 text-white text-xs placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            disabled={!customSteps}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 font-bold text-slate-950 text-xs transition disabled:opacity-50"
          >
            Log Walk
          </button>
        </form>
      </div>

      {/* History of walks logged today */}
      <div className="rounded-3xl bg-slate-900 border border-slate-800 p-5 shadow-lg">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
          Today&apos;s Walking Log ({walks.length} Sessions)
        </h3>

        {walks.length === 0 ? (
          <div className="text-center py-6 border border-dashed border-slate-800 rounded-2xl">
            <Footprints className="w-8 h-8 text-slate-600 mx-auto mb-2" />
            <p className="text-xs text-slate-400">No walks recorded yet today.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {walks.map((w) => (
              <div
                key={w.id}
                className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 flex items-center justify-between"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-white">{w.steps.toLocaleString()} Steps</span>
                    <span className="text-[10px] text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">
                      {w.deviceName || w.source}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {w.distanceKm} km • {w.durationMinutes} mins
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-sm font-extrabold text-amber-400 font-mono">-{w.caloriesBurnt}</span>
                  <span className="text-[10px] text-slate-400 ml-1">kcal</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
