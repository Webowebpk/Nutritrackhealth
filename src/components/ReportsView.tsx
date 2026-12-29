import React, { useState } from 'react';
import { BarChart3, TrendingDown, Calendar, Download, Flame, Footprints, Droplets, Activity, CheckCircle2, FileText, ArrowRight, Sparkles, Scale } from 'lucide-react';
import { DayRecord, UserProfile } from '../types';
import { triggerHaptic } from '../utils/bluetooth';

interface ReportsViewProps {
  profile: UserProfile;
  days: Record<string, DayRecord>;
  onLoadSampleData?: () => Promise<void>;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ profile, days, onLoadSampleData }) => {
  const [tab, setTab] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [loadingSample, setLoadingSample] = useState(false);

  const todayStr = new Date().toISOString().split('T')[0];
  const todayRecord = days[todayStr] || {
    date: todayStr,
    meals: [],
    walks: [],
    waterMl: 0,
  };

  // Sort past 30 days chronologically
  const sortedDateKeys = Object.keys(days).sort();
  const past30Days = sortedDateKeys.slice(-30).map((k) => days[k]);
  const past7Days = sortedDateKeys.slice(-7).map((k) => days[k]);

  // Aggregate stats
  const calculateDayStats = (record: DayRecord) => {
    const intake = record.meals.reduce((sum, m) => sum + m.totalCalories, 0);
    const burnt = record.walks.reduce((sum, w) => sum + w.caloriesBurnt, 0);
    const steps = record.walks.reduce((sum, w) => sum + w.steps, 0);
    const net = Math.max(intake - burnt, 0);
    const deficit = profile.maintenanceCalories - net;
    const protein = record.meals.reduce((sum, m) => sum + m.protein, 0);
    const carbs = record.meals.reduce((sum, m) => sum + m.carbs, 0);
    const fat = record.meals.reduce((sum, m) => sum + m.fat, 0);
    return { intake, burnt, steps, net, deficit, protein, carbs, fat };
  };

  const todayStats = calculateDayStats(todayRecord);

  // 7-day aggregates
  const weeklyDaysCount = Math.max(past7Days.length, 1);
  const weeklyTotalBurnt = past7Days.reduce((sum, d) => sum + calculateDayStats(d).burnt, 0);
  const weeklyTotalSteps = past7Days.reduce((sum, d) => sum + calculateDayStats(d).steps, 0);
  const weeklyTotalDeficit = past7Days.reduce((sum, d) => sum + calculateDayStats(d).deficit, 0);
  const weeklyEstimatedFatLossKg = parseFloat((weeklyTotalDeficit / 7700).toFixed(2)); // ~7,700 kcal per 1kg fat

  // 30-day aggregates
  const monthlyDaysCount = Math.max(past30Days.length, 1);
  const monthlyTotalDeficit = past30Days.reduce((sum, d) => sum + calculateDayStats(d).deficit, 0);
  const monthlyEstimatedFatLossKg = parseFloat((monthlyTotalDeficit / 7700).toFixed(2));
  const monthlyTotalSteps = past30Days.reduce((sum, d) => sum + calculateDayStats(d).steps, 0);
  const hasPlan = profile.isConfigured && profile.dailyCalorieBudget > 0;
  const monthlyDaysMetBudget = hasPlan
    ? past30Days.filter((d) => calculateDayStats(d).net <= profile.dailyCalorieBudget).length
    : 0;
  const monthlyAdherencePct = hasPlan && past30Days.length > 0 ? Math.round((monthlyDaysMetBudget / past30Days.length) * 100) : 0;
  const earliestWeight = past30Days[0]?.weightKg ?? profile.weightKg;
  const weightDelta = parseFloat((profile.weightKg - earliestWeight).toFixed(1));

  // CSV Export
  const handleExportCSV = () => {
    triggerHaptic('success');
    const rows = [
      ['Date', 'Weight (kg)', 'Calorie Intake', 'Walking Burnt', 'Net Calories', 'Steps', 'Water (ml)'],
      ...past30Days.map((d) => {
        const s = calculateDayStats(d);
        return [
          d.date,
          d.weightKg || profile.weightKg,
          s.intake,
          s.burnt,
          s.net,
          s.steps,
          d.waterMl || 0,
        ];
      }),
    ];

    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map((e) => e.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `nutritrack_report_${profile.name.toLowerCase().replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4 pb-20">
      {/* Header and Period Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-emerald-400" />
            <span>Progress &amp; Analytics Reports</span>
          </h2>
          <p className="text-xs text-slate-400">
            Showing {past30Days.length} recorded day{past30Days.length === 1 ? '' : 's'} from your cloud account
          </p>
        </div>

        {onLoadSampleData && hasPlan && past30Days.length < 3 && (
          <button
            onClick={async () => {
              setLoadingSample(true);
              try {
                await onLoadSampleData();
              } finally {
                setLoadingSample(false);
              }
            }}
            disabled={loadingSample}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/30 text-xs font-semibold transition self-start sm:self-auto"
          >
            {loadingSample ? 'Loading...' : '+ Load Sample Week'}
          </button>
        )}

        {/* Tab switcher */}
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-slate-900 border border-slate-800 self-start sm:self-auto">
          {(['daily', 'weekly', 'monthly'] as const).map((t) => (
            <button
              key={t}
              onClick={() => {
                triggerHaptic('light');
                setTab(t);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold capitalize transition ${
                tab === t
                  ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t} Report
            </button>
          ))}
        </div>
      </div>

      {/* DAILY REPORT VIEW */}
      {tab === 'daily' && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-slate-900 border border-slate-800 p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                  Today&apos;s Full Ledger
                </span>
                <h3 className="text-base font-bold text-white mt-1">Daily Calorie & Activity Report</h3>
              </div>
              <span className="text-xs text-slate-400 font-mono">{todayStr}</span>
            </div>

            {/* Core numbers breakdown */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
              <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
                <span className="text-[10px] text-slate-400 block font-medium">Daily Limit</span>
                <span className="text-lg font-black text-white font-mono">{profile.dailyCalorieBudget}</span>
                <span className="text-[9px] text-slate-500 block">kcal goal</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
                <span className="text-[10px] text-slate-400 block font-medium">Food Intake</span>
                <span className="text-lg font-black text-emerald-300 font-mono">{todayStats.intake}</span>
                <span className="text-[9px] text-slate-500 block">kcal eaten</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
                <span className="text-[10px] text-slate-400 block font-medium">Walk & Burnt</span>
                <span className="text-lg font-black text-amber-400 font-mono">-{todayStats.burnt}</span>
                <span className="text-[9px] text-slate-500 block">kcal exercise</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
                <span className="text-[10px] text-slate-400 block font-medium">Net Calories</span>
                <span className="text-lg font-black text-white font-mono">{todayStats.net}</span>
                <span className="text-[9px] text-emerald-400 block font-semibold">
                  {profile.dailyCalorieBudget - todayStats.net >= 0 ? 'Within Budget' : 'Over Limit'}
                </span>
              </div>
            </div>

            {/* Calorie Deficit Bar */}
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-300">Net Fat Loss Deficit</span>
                <span className="font-mono text-emerald-400 font-bold">
                  {todayStats.deficit > 0 ? `-${todayStats.deficit} kcal deficit` : '+ Surplus'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Against your maintenance TDEE of {profile.maintenanceCalories} kcal, you created a net deficit of{' '}
                <strong>{todayStats.deficit} kcal</strong> today.
              </p>
            </div>

            {/* Macro Summary */}
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2.5 rounded-2xl bg-slate-950/60 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Protein Eaten</span>
                <span className="font-bold text-sky-400 text-sm font-mono">{Math.round(todayStats.protein)}g</span>
                <span className="text-[9px] text-slate-500 block">of {profile.macroTargets.proteinGrams}g</span>
              </div>
              <div className="p-2.5 rounded-2xl bg-slate-950/60 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Carbs Eaten</span>
                <span className="font-bold text-amber-400 text-sm font-mono">{Math.round(todayStats.carbs)}g</span>
                <span className="text-[9px] text-slate-500 block">of {profile.macroTargets.carbsGrams}g</span>
              </div>
              <div className="p-2.5 rounded-2xl bg-slate-950/60 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Fats Eaten</span>
                <span className="font-bold text-rose-400 text-sm font-mono">{Math.round(todayStats.fat)}g</span>
                <span className="text-[9px] text-slate-500 block">of {profile.macroTargets.fatGrams}g</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WEEKLY REPORT VIEW */}
      {tab === 'weekly' && (
        <div className="space-y-4">
          {/* Top Weekly Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-3xl bg-slate-900 border border-slate-800 flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-emerald-500/20 text-emerald-400">
                <TrendingDown className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-medium block">7-Day Fat Lost</span>
                <span className="text-xl font-black text-white font-mono">~{weeklyEstimatedFatLossKg} kg</span>
                <span className="text-[10px] text-emerald-400 block">-{weeklyTotalDeficit.toLocaleString()} kcal deficit</span>
              </div>
            </div>

            <div className="p-4 rounded-3xl bg-slate-900 border border-slate-800 flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-amber-500/20 text-amber-400">
                <Footprints className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-medium block">Weekly Steps</span>
                <span className="text-xl font-black text-white font-mono">{weeklyTotalSteps.toLocaleString()}</span>
                <span className="text-[10px] text-amber-400 block">Avg {Math.round(weeklyTotalSteps / weeklyDaysCount).toLocaleString()} / day</span>
              </div>
            </div>

            <div className="p-4 rounded-3xl bg-slate-900 border border-slate-800 flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-orange-500/20 text-orange-400">
                <Flame className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-medium block">Exercise Burnt</span>
                <span className="text-xl font-black text-white font-mono">-{weeklyTotalBurnt.toLocaleString()}</span>
                <span className="text-[10px] text-slate-400 block">Subtracted from food</span>
              </div>
            </div>
          </div>

          {/* 7-Day Visual Bar Chart */}
          <div className="rounded-3xl bg-slate-900 border border-slate-800 p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xs sm:text-sm font-bold text-white">7-Day Net Calorie vs Daily Limit ({profile.dailyCalorieBudget} kcal)</h3>
              <span className="text-[11px] text-emerald-400 font-semibold">Green = Within Deficit</span>
            </div>

            {past7Days.length === 0 ? (
              <div className="h-32 flex items-center justify-center text-xs text-slate-500 border-b border-slate-800">
                No meals or walks logged yet — add a meal or load a sample week above to see charts.
              </div>
            ) : (
              <div className="h-44 flex items-end gap-2 pt-6 pb-2 px-1 border-b border-slate-800">
                {past7Days.map((d, i) => {
                  const s = calculateDayStats(d);
                  const heightPct = hasPlan
                    ? Math.min(Math.round((s.net / (profile.dailyCalorieBudget * 1.3)) * 100), 100)
                    : 0;
                  const isUnder = hasPlan ? s.net <= profile.dailyCalorieBudget : true;
                  const dayName = new Date(d.date).toLocaleDateString(undefined, { weekday: 'short' });

                  return (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1 h-full justify-end group">
                      <div className="text-[9px] font-mono text-slate-400 opacity-0 group-hover:opacity-100 transition">
                        {s.net}
                      </div>
                      <div className="w-full max-w-[28px] bg-slate-800 rounded-t-xl overflow-hidden h-full flex items-end">
                        <div
                          className={`w-full rounded-t-xl transition-all duration-500 ${
                            isUnder
                              ? 'bg-gradient-to-t from-emerald-600 to-teal-400'
                              : 'bg-gradient-to-t from-rose-600 to-orange-400'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-semibold text-slate-400 mt-1">{dayName}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Daily Table Breakdown */}
            <div className="mt-4 space-y-2">
              {past7Days.map((d, i) => {
                const s = calculateDayStats(d);
                const isGoalMet = s.net <= profile.dailyCalorieBudget;
                return (
                  <div key={i} className="flex items-center justify-between text-xs p-2 rounded-xl bg-slate-950/50">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      <span className="font-semibold text-slate-300">{d.date}</span>
                      <span className="text-slate-500 font-mono">({s.steps.toLocaleString()} steps)</span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-mono text-slate-400">
                        In: {s.intake} | Out: -{s.burnt}
                      </span>
                      <span className={`font-mono font-bold ${isGoalMet ? 'text-emerald-400' : 'text-rose-400'}`}>
                        Net: {s.net} kcal
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MONTHLY REPORT VIEW */}
      {tab === 'monthly' && (
        <div className="space-y-4">
          {/* Top Monthly Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-3xl bg-slate-900 border border-slate-800 flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-emerald-500/20 text-emerald-400">
                <Scale className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-medium block">30-Day Estimated Fat Loss</span>
                <span className="text-xl font-black text-white font-mono">~{monthlyEstimatedFatLossKg} kg</span>
                <span className="text-[10px] text-emerald-400 block">Total deficit: {monthlyTotalDeficit.toLocaleString()} kcal</span>
              </div>
            </div>

            <div className="p-4 rounded-3xl bg-slate-900 border border-slate-800 flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-sky-500/20 text-sky-400">
                <Footprints className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-medium block">Monthly Total Steps</span>
                <span className="text-xl font-black text-white font-mono">{monthlyTotalSteps.toLocaleString()}</span>
                <span className="text-[10px] text-sky-400 block">
                  Avg ~{Math.round(monthlyTotalSteps / monthlyDaysCount).toLocaleString()} / day
                </span>
              </div>
            </div>

            <div className="p-4 rounded-3xl bg-slate-900 border border-slate-800 flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-amber-500/20 text-amber-400">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-medium block">Adherence Consistency</span>
                <span className="text-xl font-black text-white font-mono">{monthlyAdherencePct}%</span>
                <span className="text-[10px] text-emerald-400 block">
                  {monthlyDaysMetBudget} of {past30Days.length} days within limit
                </span>
              </div>
            </div>
          </div>

          {/* 30-Day Weight Curve Projection */}
          <div className="rounded-3xl bg-slate-900 border border-slate-800 p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Weight Trajectory &amp; Fat Reduction</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Start: {earliestWeight.toFixed(1)} kg → Current: {profile.weightKg} kg → Goal: {profile.targetWeightKg} kg
                </p>
              </div>
              <button
                onClick={handleExportCSV}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>

            {/* Sparkline Visual Simulation */}
            <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="flex justify-between text-[11px] text-slate-400 mb-2">
                <span>Earliest: {earliestWeight.toFixed(1)} kg</span>
                <span className="text-emerald-400 font-bold">
                  Current: {profile.weightKg} kg ({weightDelta <= 0 ? weightDelta : `+${weightDelta}`} kg)
                </span>
                <span className="text-sky-400">Target: {profile.targetWeightKg} kg</span>
              </div>

              {/* Visual trajectory bar with dots */}
              <div className="relative h-12 flex items-center">
                <div className="absolute w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all"
                    style={{ width: `${Math.min(Math.max(monthlyAdherencePct, 10), 100)}%` }}
                  />
                </div>
                <div className="absolute left-[35%] -top-1 w-4 h-4 rounded-full bg-emerald-400 ring-4 ring-slate-950 shadow-md" />
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1">
                <span>Start</span>
                <span>Current ({past30Days.length}d logged)</span>
                <span>Goal ({profile.targetWeightKg} kg)</span>
              </div>
            </div>

            {/* Monthly Clinical Summary Notice */}
            <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80 text-xs text-slate-300 leading-relaxed">
              <strong className="text-emerald-400">Dietitian Report Summary:</strong> Based on{' '}
              {past30Days.length} recorded day{past30Days.length === 1 ? '' : 's'} (avg deficit{' '}
              {Math.round(monthlyTotalDeficit / monthlyDaysCount)} kcal/day, avg{' '}
              {Math.round(monthlyTotalSteps / monthlyDaysCount).toLocaleString()} steps/day), your projected weekly change is{' '}
              {((monthlyTotalDeficit / monthlyDaysCount) * 7 / 7700).toFixed(2)} kg/week.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
