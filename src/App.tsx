import React, { useState, useEffect, useRef } from 'react';
import {
  Flame,
  Utensils,
  Clock,
  Footprints,
  Watch,
  BarChart3,
  Wifi,
  Battery,
  Signal,
  PlusCircle,
  Loader2,
  Trash2,
  AlertTriangle,
  X,
} from 'lucide-react';
import { DayRecord, MealEntry, MealPlanSchedule, UserProfile, WalkLog, WearableDevice } from './types';
import { getEmptySchedule, getEmptyStarterProfile } from './utils/storage';
import {
  addMealEntryCloud,
  addWalkLogCloud,
  deleteMealEntryCloud,
  deleteWearableDeviceCloud,
  loadUserCloudData,
  saveUserProfileCloud,
  saveUserScheduleCloud,
  saveWearableDeviceCloud,
  seedSampleWeekCloud,
  upsertDaySummaryCloud,
} from './services/firestoreService';
import { useAuth } from './contexts/AuthContext';
import { AuthScreen } from './components/AuthScreen';
import { Header } from './components/Header';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProfileModal } from './components/ProfileModal';
import { AndroidGuideModal } from './components/AndroidGuideModal';
import { DailyDashboard } from './components/DailyDashboard';
import { MealLogger } from './components/MealLogger';
import { MealSchedule } from './components/MealSchedule';
import { WalkTracker } from './components/WalkTracker';
import { WearablesHub } from './components/WearablesHub';
import { ReportsView } from './components/ReportsView';
import { triggerHaptic } from './utils/bluetooth';
import { useBLEWatch } from './hooks/useBLEWatch';

export default function App() {
  const { user, authReady, isVerified, signOut } = useAuth();

  const [profile, setProfile] = useState<UserProfile>(() => getEmptyStarterProfile());
  const [schedule, setSchedule] = useState<MealPlanSchedule>(() => getEmptySchedule());
  const [wearables, setWearables] = useState<WearableDevice[]>([]);
  const [days, setDays] = useState<Record<string, DayRecord>>({});
  const [cloudLoading, setCloudLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const autoOpenedProfileForUidRef = useRef<string | null>(null);

  // Active view tab (supports PWA app-icon shortcut links like /?tab=meals)
  const [activeTab, setActiveTab] = useState<'dashboard' | 'meals' | 'schedule' | 'walk' | 'wearables' | 'reports'>(() => {
    const param = new URLSearchParams(window.location.search).get('tab');
    const valid = ['dashboard', 'meals', 'schedule', 'walk', 'wearables', 'reports'] as const;
    return valid.includes(param as (typeof valid)[number]) ? (param as (typeof valid)[number]) : 'dashboard';
  });

  // Modals
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isMealLoggerOpen, setIsMealLoggerOpen] = useState(false);
  const [isAndroidGuideOpen, setIsAndroidGuideOpen] = useState(false);
  const [isPhoneFrame, setIsPhoneFrame] = useState(false);

  // Current system time for simulated Android status bar
  const [currentTimeStr, setCurrentTimeStr] = useState('09:41');

  useEffect(() => {
    const updateTime = () => {
      const d = new Date();
      setCurrentTimeStr(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }));
    };
    updateTime();
    const timer = setInterval(updateTime, 30000);
    return () => clearInterval(timer);
  }, []);

  // Load user's private data from Firestore once authenticated & verified
  useEffect(() => {
    if (!authReady) return;

    if (!user || !isVerified) {
      setProfile(getEmptyStarterProfile());
      setSchedule(getEmptySchedule());
      setWearables([]);
      setDays({});
      setSyncError(null);
      setCloudLoading(false);
      autoOpenedProfileForUidRef.current = null;
      return;
    }

    let cancelled = false;
    setCloudLoading(true);
    setSyncError(null);

    const loadData = async () => {
      try {
        const cloud = await loadUserCloudData(user.uid);
        if (cancelled) return;

        if (cloud.profile) {
          setProfile(cloud.profile);
        } else {
          const fallbackName =
            user.displayName?.trim() || user.email?.split('@')[0] || 'NutriTrack User';
          setProfile(getEmptyStarterProfile(fallbackName));
          if (autoOpenedProfileForUidRef.current !== user.uid) {
            autoOpenedProfileForUidRef.current = user.uid;
            setIsProfileOpen(true);
          }
        }

        setSchedule(cloud.schedule ?? getEmptySchedule());
        setWearables(cloud.wearables);
        setDays(cloud.days);
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to load cloud data:', err);
          setSyncError('Could not load your saved data from the cloud. Please refresh or try again.');
        }
      } finally {
        if (!cancelled) {
          setCloudLoading(false);
        }
      }
    };

    loadData();
    return () => {
      cancelled = true;
    };
  }, [authReady, user?.uid, isVerified]);

  const handleSyncError = (err: unknown, message: string) => {
    console.error(message, err);
    setSyncError(message);
  };

  // App-level persistent Bluetooth watch session (survives tab switches!)
  const ble = useBLEWatch({
    weightKg: profile.weightKg,
    age: profile.age,
    gender: profile.gender,
    onDeviceConnected: (device) => {
      if (!user) return;
      setWearables((prev) => {
        const idx = prev.findIndex((d) => d.id === device.id);
        if (idx >= 0) {
          const existing = prev[idx];
          const copy = [...prev];
          copy[idx] = {
            ...existing,
            ...device,
            todayStepsSynced: existing.todayStepsSynced,
            todayCaloriesBurntSynced: existing.todayCaloriesBurntSynced,
          };
          saveWearableDeviceCloud(user.uid, copy[idx]).catch((err) =>
            handleSyncError(err, 'Failed to update Bluetooth device in the cloud.')
          );
          return copy;
        }
        saveWearableDeviceCloud(user.uid, device).catch((err) =>
          handleSyncError(err, 'Failed to save Bluetooth device to the cloud.')
        );
        return [device, ...prev];
      });
    },
    onDeviceDisconnected: (deviceId) => {
      if (!user) return;
      setWearables((prev) => {
        const idx = prev.findIndex((d) => d.id === deviceId);
        if (idx < 0) return prev;
        const updated: WearableDevice = {
          ...prev[idx],
          connected: false,
          syncStatus: 'idle',
        };
        const copy = [...prev];
        copy[idx] = updated;
        saveWearableDeviceCloud(user.uid, updated).catch((err) =>
          handleSyncError(err, 'Failed to update device status in the cloud.')
        );
        return copy;
      });
    },
    onWorkoutSaved: (walk, meta) => {
      if (!user) return;
      const dateKey = new Date().toISOString().split('T')[0];
      const safeW = profile.weightKg >= 20 ? profile.weightKg : undefined;
      const currentWater = days[dateKey]?.waterMl || 0;
      setDays((prevDays) => {
        const current = prevDays[dateKey] || {
          date: dateKey,
          weightKg: safeW,
          meals: [],
          walks: [],
          waterMl: 0,
        };
        return {
          ...prevDays,
          [dateKey]: { ...current, walks: [walk, ...current.walks] },
        };
      });
      addWalkLogCloud(user.uid, dateKey, walk, currentWater, safeW).catch((err) =>
        handleSyncError(err, 'Failed to sync Bluetooth workout to the cloud.')
      );
      if (meta.deviceId) {
        setWearables((prev) => {
          const idx = prev.findIndex((d) => d.id === meta.deviceId);
          if (idx < 0) return prev;
          const updated: WearableDevice = {
            ...prev[idx],
            heartRateBpm: meta.avgHr ?? prev[idx].heartRateBpm,
            batteryLevel: meta.battery ?? prev[idx].batteryLevel,
            lastSyncedAt: new Date().toISOString(),
            todayStepsSynced: prev[idx].todayStepsSynced + walk.steps,
            todayCaloriesBurntSynced: prev[idx].todayCaloriesBurntSynced + walk.caloriesBurnt,
          };
          const copy = [...prev];
          copy[idx] = updated;
          saveWearableDeviceCloud(user.uid, updated).catch((err) =>
            handleSyncError(err, 'Failed to update watch totals in the cloud.')
          );
          return copy;
        });
      }
    },
  });

  // Disconnect live Bluetooth watch cleanly only when signing out
  useEffect(() => {
    if (!user || !isVerified) {
      ble.disconnect(true);
    }
  }, [user, isVerified, ble.disconnect]);

  // Show loading indicator while checking auth state
  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-3 text-slate-300">
        <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
        <p className="text-xs font-medium tracking-wide">Connecting to NutriTrack...</p>
      </div>
    );
  }

  // Require Google / Gmail login (or verified email account)
  if (!user || !isVerified) {
    return <AuthScreen />;
  }

  // Show loading screen while fetching signed-in user's cloud records
  if (cloudLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-3 text-slate-300">
        <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
        <p className="text-xs font-medium tracking-wide">Loading your nutrition &amp; watch data...</p>
      </div>
    );
  }

  // Ensure today's record exists
  const todayStr = new Date().toISOString().split('T')[0];
  const safeWeightKg = profile.weightKg >= 20 ? profile.weightKg : undefined;
  const todayRecord: DayRecord = days[todayStr] || {
    date: todayStr,
    weightKg: safeWeightKg,
    meals: [],
    walks: [],
    waterMl: 0,
  };

  const updateTodayRecordState = (updater: (prev: DayRecord) => DayRecord) => {
    setDays((prevDays) => {
      const current = prevDays[todayStr] || {
        date: todayStr,
        weightKg: safeWeightKg,
        meals: [],
        walks: [],
        waterMl: 0,
      };
      return {
        ...prevDays,
        [todayStr]: updater(current),
      };
    });
  };

  // Handlers (optimistic UI + Cloud Firestore persistence)
  const handleSaveProfile = (updatedProfile: UserProfile) => {
    setProfile(updatedProfile);
    updateTodayRecordState((prev) => ({
      ...prev,
      weightKg: updatedProfile.weightKg,
    }));

    setSyncError(null);
    Promise.all([
      saveUserProfileCloud(user.uid, updatedProfile),
      upsertDaySummaryCloud(user.uid, todayStr, todayRecord.waterMl, updatedProfile.weightKg),
    ]).catch((err) => handleSyncError(err, 'Failed to save your profile to the cloud.'));
  };

  const handleSaveMeal = (meal: MealEntry) => {
    updateTodayRecordState((prev) => ({
      ...prev,
      meals: [meal, ...prev.meals],
    }));

    setSyncError(null);
    addMealEntryCloud(user.uid, todayStr, meal, todayRecord.waterMl, safeWeightKg).catch((err) =>
      handleSyncError(err, 'Failed to sync meal entry to the cloud.')
    );
  };

  const handleDeleteMeal = (mealId: string) => {
    triggerHaptic('light');
    updateTodayRecordState((prev) => ({
      ...prev,
      meals: prev.meals.filter((m) => m.id !== mealId),
    }));

    setSyncError(null);
    deleteMealEntryCloud(user.uid, todayStr, mealId).catch((err) =>
      handleSyncError(err, 'Failed to delete meal entry from the cloud.')
    );
  };

  const handleAddWalk = (walk: WalkLog) => {
    updateTodayRecordState((prev) => ({
      ...prev,
      walks: [walk, ...prev.walks],
    }));

    setSyncError(null);
    addWalkLogCloud(user.uid, todayStr, walk, todayRecord.waterMl, safeWeightKg).catch((err) =>
      handleSyncError(err, 'Failed to sync walk / workout log to the cloud.')
    );
  };

  const handleAddWater = (amountMl: number) => {
    const nextWaterMl = Math.max((todayRecord.waterMl || 0) + amountMl, 0);
    updateTodayRecordState((prev) => ({
      ...prev,
      waterMl: nextWaterMl,
    }));

    setSyncError(null);
    const waterWeight = todayRecord.weightKg && todayRecord.weightKg >= 20 ? todayRecord.weightKg : safeWeightKg;
    upsertDaySummaryCloud(user.uid, todayStr, nextWaterMl, waterWeight).catch(
      (err) => handleSyncError(err, 'Failed to update hydration in the cloud.')
    );
  };

  const handleUpdateSchedule = (newSchedule: MealPlanSchedule) => {
    setSchedule(newSchedule);
    setSyncError(null);
    saveUserScheduleCloud(user.uid, newSchedule).catch((err) =>
      handleSyncError(err, 'Failed to save your meal schedule to the cloud.')
    );
  };

  const handleSaveWearable = (device: WearableDevice) => {
    setWearables((prev) => {
      const idx = prev.findIndex((d) => d.id === device.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = device;
        return copy;
      }
      return [device, ...prev];
    });

    setSyncError(null);
    saveWearableDeviceCloud(user.uid, device).catch((err) =>
      handleSyncError(err, 'Failed to save Bluetooth device to the cloud.')
    );
  };

  const handleDeleteWearable = (deviceId: string) => {
    triggerHaptic('light');
    setWearables((prev) => prev.filter((d) => d.id !== deviceId));

    setSyncError(null);
    deleteWearableDeviceCloud(user.uid, deviceId).catch((err) =>
      handleSyncError(err, 'Failed to remove Bluetooth device from the cloud.')
    );
  };

  const handleLoadSampleData = async () => {
    setSyncError(null);
    try {
      const created = await seedSampleWeekCloud(user.uid, profile);
      setDays((prev) => ({ ...created, ...prev }));
    } catch (err) {
      handleSyncError(err, 'Failed to load sample week data.');
    }
  };

  // Render current tab content
  const renderTabContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <DailyDashboard
            profile={profile}
            todayRecord={todayRecord}
            wearables={wearables}
            onOpenMealLogger={() => setIsMealLoggerOpen(true)}
            onOpenWalkTracker={() => setActiveTab('walk')}
            onOpenSchedule={() => setActiveTab('schedule')}
            onAddWater={handleAddWater}
            onOpenProfile={() => setIsProfileOpen(true)}
            bleConnectedName={ble.activeDeviceName}
            bleLiveHeartRate={ble.liveHeartRate}
          />
        );
      case 'meals':
        return (
          <div className="space-y-4 pb-20">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
                  <Utensils className="w-5 h-5 text-emerald-400" />
                  <span>Meal &amp; Calorie Diary</span>
                </h2>
                <p className="text-xs text-slate-400">All meals logged today with nutrient breakdowns</p>
              </div>
              <button
                onClick={() => {
                  triggerHaptic('medium');
                  setIsMealLoggerOpen(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 font-bold text-slate-950 text-xs shadow-md shadow-emerald-500/20 active:scale-95 transition"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Log Food</span>
              </button>
            </div>

            {todayRecord.meals.length === 0 ? (
              <div className="text-center py-12 rounded-3xl bg-slate-900 border border-slate-800 p-6 space-y-3">
                <Utensils className="w-10 h-10 text-slate-600 mx-auto" />
                <h3 className="text-sm font-bold text-white">No meals logged yet today</h3>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Type or dictate what you ate (e.g. &apos;2 eggs, toast, black coffee&apos;) and NutriTrack will calculate calories, protein, carbs &amp; fat automatically!
                </p>
                <button
                  onClick={() => setIsMealLoggerOpen(true)}
                  className="mt-2 px-5 py-2.5 rounded-xl bg-emerald-500 font-bold text-slate-950 text-xs hover:bg-emerald-400 transition"
                >
                  Enter Your First Meal
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {todayRecord.meals.map((meal) => (
                  <div
                    key={meal.id}
                    className="p-4 rounded-3xl bg-slate-900 border border-slate-800 space-y-3 hover:border-slate-700 transition"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-md">
                          {meal.category.replace('_', ' ')}
                        </span>
                        <span className="text-xs text-slate-400">{meal.timeString}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="text-right">
                          <span className="text-base font-extrabold text-white font-mono">{meal.totalCalories}</span>
                          <span className="text-xs text-slate-400 ml-1">kcal</span>
                        </div>
                        <button
                          onClick={() => handleDeleteMeal(meal.id)}
                          className="p-1.5 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                          title="Delete meal"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <h4 className="text-sm font-bold text-white">{meal.mealName}</h4>
                      <p className="text-xs text-slate-300 mt-0.5">&ldquo;{meal.rawText}&rdquo;</p>
                    </div>

                    {/* Macros */}
                    <div className="grid grid-cols-4 gap-2 text-center text-xs">
                      <div className="p-1.5 rounded-xl bg-slate-950/80 border border-slate-800">
                        <span className="text-[9px] text-slate-400 block">Protein</span>
                        <span className="font-bold text-sky-400">{Math.round(meal.protein)}g</span>
                      </div>
                      <div className="p-1.5 rounded-xl bg-slate-950/80 border border-slate-800">
                        <span className="text-[9px] text-slate-400 block">Carbs</span>
                        <span className="font-bold text-amber-400">{Math.round(meal.carbs)}g</span>
                      </div>
                      <div className="p-1.5 rounded-xl bg-slate-950/80 border border-slate-800">
                        <span className="text-[9px] text-slate-400 block">Fat</span>
                        <span className="font-bold text-rose-400">{Math.round(meal.fat)}g</span>
                      </div>
                      <div className="p-1.5 rounded-xl bg-slate-950/80 border border-slate-800">
                        <span className="text-[9px] text-slate-400 block">Fiber</span>
                        <span className="font-bold text-emerald-400">{Math.round(meal.fiber)}g</span>
                      </div>
                    </div>

                    {meal.healthTip && (
                      <p className="text-[11px] text-slate-400 italic bg-slate-950/40 p-2 rounded-xl">
                        💡 {meal.healthTip}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      case 'schedule':
        return (
          <MealSchedule
            schedule={schedule}
            profile={profile}
            onUpdateSchedule={handleUpdateSchedule}
            onLogMealDirect={handleSaveMeal}
            onOpenProfile={() => setIsProfileOpen(true)}
          />
        );
      case 'walk':
        return (
          <WalkTracker
            profile={profile}
            walks={todayRecord.walks}
            onAddWalk={handleAddWalk}
          />
        );
      case 'wearables':
        return (
          <WearablesHub
            wearables={wearables}
            profile={profile}
            ble={ble}
            onSaveWearable={handleSaveWearable}
            onDeleteWearable={handleDeleteWearable}
            onSyncExerciseData={handleAddWalk}
          />
        );
      case 'reports':
        return (
          <ReportsView
            profile={profile}
            days={days}
            onLoadSampleData={handleLoadSampleData}
          />
        );
      default:
        return null;
    }
  };

  const appBody = (
    <div className="flex flex-col min-h-screen bg-slate-950 text-slate-100 selection:bg-emerald-500 selection:text-white">
      {/* Offline Status Badge */}
      <OfflineIndicator />

      {/* Android Top Status Bar (Mobile feel) */}
      <div className="flex items-center justify-between px-5 pt-2 pb-1 text-xs text-slate-400 select-none border-b border-slate-900/60 bg-slate-950">
        <span className="font-mono font-semibold text-slate-300">{currentTimeStr}</span>
        <div className="flex items-center gap-2">
          <Signal className="w-3.5 h-3.5 text-slate-300" />
          <Wifi className="w-3.5 h-3.5 text-slate-300" />
          <Battery className="w-4 h-4 text-emerald-400" />
        </div>
      </div>

      {/* Main Top Header */}
      <Header
        profile={profile}
        wearables={wearables}
        userEmail={user.email}
        userPhotoUrl={user.photoURL}
        onSignOut={signOut}
        onOpenProfile={() => setIsProfileOpen(true)}
        onOpenWearables={() => setActiveTab('wearables')}
        onOpenAndroidGuide={() => setIsAndroidGuideOpen(true)}
        isPhoneFrame={isPhoneFrame}
        onTogglePhoneFrame={() => setIsPhoneFrame(!isPhoneFrame)}
        bleConnectedName={ble.activeDeviceName}
        bleLiveHeartRate={ble.liveHeartRate}
      />

      {/* Non-blocking Cloud Sync Error Banner */}
      {syncError && (
        <div className="max-w-4xl w-full mx-auto px-3 sm:px-4 pt-3">
          <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{syncError}</span>
            </div>
            <button
              onClick={() => setSyncError(null)}
              className="p-1 rounded-lg hover:bg-rose-500/20 text-rose-300 transition"
              title="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main View Area */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-3 sm:p-4 md:p-6 overflow-y-auto">
        {renderTabContent()}
      </main>

      {/* Bottom Android Navigation Bar (fixed) */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-slate-950/90 backdrop-blur-xl border-t border-slate-800/80 pb-safe">
        <div className="max-w-md mx-auto grid grid-cols-6 py-1.5 px-2">
          {[
            { id: 'dashboard', label: 'Today', icon: Flame },
            { id: 'meals', label: 'Diary', icon: Utensils },
            { id: 'schedule', label: 'Schedule', icon: Clock },
            { id: 'walk', label: 'Walk', icon: Footprints },
            { id: 'wearables', label: 'Watch', icon: Watch },
            { id: 'reports', label: 'Reports', icon: BarChart3 },
          ].map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  triggerHaptic('light');
                  setActiveTab(item.id as 'dashboard' | 'meals' | 'schedule' | 'walk' | 'wearables' | 'reports');
                }}
                className={`flex flex-col items-center justify-center py-1 rounded-2xl transition active:scale-95 ${
                  isActive ? 'text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <div
                  className={`p-1.5 rounded-xl transition ${
                    isActive ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <span className="text-[10px] tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <ProfileModal
        isOpen={isProfileOpen}
        profile={profile}
        onSave={handleSaveProfile}
        onClose={() => setIsProfileOpen(false)}
      />

      <MealLogger
        isOpen={isMealLoggerOpen}
        onClose={() => setIsMealLoggerOpen(false)}
        onSaveMeal={handleSaveMeal}
      />

      <AndroidGuideModal
        isOpen={isAndroidGuideOpen}
        onClose={() => setIsAndroidGuideOpen(false)}
      />
    </div>
  );

  // Phone Frame Container (when toggled on desktop)
  if (isPhoneFrame) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-2 sm:p-6">
        <div className="relative w-full max-w-[430px] h-[92vh] max-h-[890px] rounded-[48px] bg-slate-950 border-[8px] border-slate-800 shadow-2xl overflow-hidden flex flex-col ring-1 ring-slate-700/50">
          {/* Android Punch Hole Camera */}
          <div className="absolute top-2 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-slate-900 border-2 border-slate-950 z-50 pointer-events-none" />
          <div className="flex-1 overflow-y-auto">{appBody}</div>
          {/* Android Bottom Navigation Pill */}
          <div className="h-4 bg-slate-950 flex items-center justify-center pointer-events-none">
            <div className="w-28 h-1 bg-slate-600 rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  return appBody;
}
