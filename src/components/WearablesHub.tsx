import React, { useRef, useState } from 'react';
import {
  Activity,
  Bluetooth,
  BluetoothOff,
  RefreshCw,
  CheckCircle2,
  ShieldCheck,
  Heart,
  Watch,
  BatteryCharging,
  Radio,
  Smartphone,
  AlertCircle,
  Sparkles,
  Play,
  Square,
  Trash2,
  Search,
  Info,
  Gauge,
  PlusCircle,
} from 'lucide-react';
import { UserProfile, WalkLog, WearableDevice } from '../types';
import {
  calculateCaloriesFromHeartRate,
  formatBLEServiceLabel,
  getBLECompatibility,
  triggerHaptic,
} from '../utils/bluetooth';
import { calculateDistanceKm, calculateWalkingCalories } from '../utils/calculations';
import { BLEWatchController } from '../hooks/useBLEWatch';

interface WearablesHubProps {
  wearables: WearableDevice[];
  profile: UserProfile;
  ble: BLEWatchController;
  onSaveWearable: (device: WearableDevice) => void;
  onDeleteWearable: (deviceId: string) => void;
  onSyncExerciseData: (walk: WalkLog) => void;
}

export const WearablesHub: React.FC<WearablesHubProps> = ({
  wearables,
  profile,
  ble,
  onSaveWearable,
  onDeleteWearable,
  onSyncExerciseData,
}) => {
  const {
    isScanning,
    scanError,
    statusMsg: syncStatusMsg,
    setScanError,
    setStatusMsg: setSyncStatusMsg,
    activeDeviceId,
    activeDeviceName,
    activeServices,
    liveHeartRate,
    liveBattery,
    liveCadence,
    liveSpeedKmh,
    liveEnergyKcal,
    contactDetected,
    isRecording,
    recordSeconds,
    recordedSteps,
  } = ble;

  // Quick Log from Samsung Health / Galaxy Watch (for watches that don't broadcast BLE 0x180D)
  const [quickWatchName, setQuickWatchName] = useState('Samsung Galaxy Watch');
  const [quickSteps, setQuickSteps] = useState('');
  const [quickMinutes, setQuickMinutes] = useState('30');
  const [quickAvgHr, setQuickAvgHr] = useState('');
  const [quickCalories, setQuickCalories] = useState('');
  const quickFormRef = useRef<HTMLDivElement | null>(null);

  const compat = getBLECompatibility();
  const effectiveWeightKg = profile.weightKg >= 20 ? profile.weightKg : 70;
  const effectiveAge = profile.age >= 14 ? profile.age : 28;

  const handleToggleDevice = (device: WearableDevice) => {
    triggerHaptic('light');
    const nextConnected = !device.connected;
    if (!nextConnected && (activeDeviceId === device.id || activeDeviceName === device.name)) {
      ble.disconnect(true);
    }
    onSaveWearable({
      ...device,
      connected: nextConnected,
      syncStatus: nextConnected ? 'connected' : 'idle',
      lastSyncedAt: new Date().toISOString(),
    });
  };

  const handleOpenQuickLogForDevice = (device: WearableDevice) => {
    triggerHaptic('light');
    setQuickWatchName(device.name);
    quickFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleSaveWatchActivity = (e: React.FormEvent) => {
    e.preventDefault();
    const stepsNum = Math.max(parseInt(quickSteps, 10) || 0, 0);
    const minsNum = Math.max(parseInt(quickMinutes, 10) || 0, 0);
    const hrNum = quickAvgHr ? parseInt(quickAvgHr, 10) : undefined;
    const explicitKcal = quickCalories ? parseInt(quickCalories, 10) : 0;

    if (stepsNum <= 0 && minsNum <= 0 && explicitKcal <= 0) {
      setScanError('Enter steps, active minutes, or burnt calories from your watch / Samsung Health.');
      return;
    }

    setScanError(null);
    const validHr = hrNum && hrNum >= 35 && hrNum <= 230 ? hrNum : undefined;
    const duration = minsNum > 0 ? minsNum : Math.max(Math.round(stepsNum / 110), 1);
    const dist = calculateDistanceKm(stepsNum);
    const burnt =
      explicitKcal > 0
        ? explicitKcal
        : validHr && minsNum > 0
        ? calculateCaloriesFromHeartRate(validHr, minsNum, effectiveWeightKg, effectiveAge, profile.gender)
        : calculateWalkingCalories(Math.max(stepsNum, duration * 70), effectiveWeightKg);

    const cleanName = quickWatchName.trim() || 'Samsung Galaxy Watch';
    const isWearOs = /galaxy|samsung|wear\s?os|pixel\s?watch/i.test(cleanName);

    onSyncExerciseData({
      id: `walk-watch-${Date.now()}`,
      timestamp: new Date().toISOString(),
      steps: stepsNum,
      durationMinutes: duration,
      distanceKm: dist,
      caloriesBurnt: burnt,
      source: 'wearable',
      deviceName: cleanName,
      avgHeartRateBpm: validHr,
    });

    const existing = wearables.find((w) => w.name.toLowerCase() === cleanName.toLowerCase());
    if (existing) {
      onSaveWearable({
        ...existing,
        connected: true,
        syncStatus: 'connected',
        lastSyncedAt: new Date().toISOString(),
        heartRateBpm: validHr ?? existing.heartRateBpm,
        todayStepsSynced: existing.todayStepsSynced + stepsNum,
        todayCaloriesBurntSynced: existing.todayCaloriesBurntSynced + burnt,
      });
    } else {
      onSaveWearable({
        id: `watch-${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}-${Date.now()}`,
        name: cleanName,
        brand: isWearOs ? 'wear_os' : 'health_connect',
        connected: true,
        lastSyncedAt: new Date().toISOString(),
        heartRateBpm: validHr,
        todayStepsSynced: stepsNum,
        todayCaloriesBurntSynced: burnt,
        syncStatus: 'connected',
      });
    }

    setQuickSteps('');
    setQuickAvgHr('');
    setQuickCalories('');
    triggerHaptic('success');
    setSyncStatusMsg(
      `Saved ${stepsNum.toLocaleString()} steps (-${burnt} kcal${validHr ? `, ${validHr} BPM` : ''}) from ${cleanName}.`
    );
    setTimeout(() => setSyncStatusMsg(null), 5000);
  };

  const activeWatch = wearables.find((w) => w.connected);
  const currentBpm = liveHeartRate || activeWatch?.heartRateBpm || null;
  const formatTimer = (secs: number) =>
    `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;

  const getHrZone = (bpm: number | null) => {
    if (!bpm) return { label: 'Waiting for sensor', color: 'text-slate-400' };
    if (bpm < 60) return { label: 'Resting / Recovery', color: 'text-sky-400' };
    if (bpm < 105) return { label: 'Light / Fat Burn Zone', color: 'text-emerald-400' };
    if (bpm < 145) return { label: 'Aerobic / Cardio', color: 'text-amber-400' };
    return { label: 'Peak / High Intensity', color: 'text-rose-400' };
  };
  const hrZone = getHrZone(currentBpm);

  return (
    <div className="space-y-4 pb-20">
      {/* Main Bluetooth Pairing Hero Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-emerald-950/20 to-slate-950 p-5 sm:p-6 border border-emerald-500/30 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                Bluetooth GATT Hub
              </span>
              <span className="text-[11px] text-slate-400">Watches • Bands • HR Straps • Treadmills</span>
            </div>
            <h2 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
              <Watch className="w-5 h-5 text-emerald-400" />
              <span>Pair Fitness Watch &amp; Accessories</span>
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-xl">
              Connect real Bluetooth Low Energy smartwatches, heart-rate straps, foot pods, and gym machines to stream live BPM, battery, cadence, and active calories.
            </p>
          </div>
        </div>

        {/* Compatibility Notice (iframe / unsupported browser) */}
        {!compat.supported && (
          <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <span>{compat.reason}</span>
          </div>
        )}

        {compat.supported && compat.inIframe && (
          <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-sky-500/10 border border-sky-500/30 text-sky-200 text-[11px]">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-400" />
            <span>
              <strong>Preview Tip:</strong> Some browsers restrict Bluetooth scanning inside embedded frames. If the device picker doesn&apos;t open, launch this app in a standalone Chrome tab (or install it on Android).
            </span>
          </div>
        )}

        {/* Two Real Scan Buttons */}
        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => ble.connect(true)}
            disabled={isScanning || !compat.supported}
            className="flex-1 min-w-[200px] px-4 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 font-bold text-slate-950 text-xs shadow-md shadow-emerald-500/20 hover:brightness-110 active:scale-95 transition disabled:opacity-50 flex items-center justify-center gap-2"
            title="Best for Samsung Galaxy Watch, Amazfit, Mi Band, Noise, boAt & Wear OS watches"
          >
            <Search className={`w-4 h-4 ${isScanning ? 'animate-pulse' : ''}`} />
            <span>{isScanning ? 'Opening Bluetooth Picker...' : 'Scan All Bluetooth Devices'}</span>
          </button>

          <button
            onClick={() => ble.connect(false)}
            disabled={isScanning || !compat.supported}
            className="flex-1 min-w-[180px] px-4 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs border border-slate-700 active:scale-95 transition disabled:opacity-50 flex items-center justify-center gap-2"
            title="Filtered scan for heart-rate straps & devices advertising 0x180D"
          >
            <Bluetooth className={`w-4 h-4 text-emerald-400 ${isScanning ? 'animate-pulse' : ''}`} />
            <span>HR Strap / Fitness Filter</span>
          </button>

          {activeDeviceName && (
            <button
              onClick={() => ble.disconnect()}
              className="px-4 py-3 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-semibold text-xs border border-rose-500/30 flex items-center justify-center gap-1.5 transition"
            >
              <BluetoothOff className="w-4 h-4" />
              <span>Disconnect</span>
            </button>
          )}
        </div>

        {/* Honest Samsung Galaxy Watch / Wear OS Guidance */}
        <div className="p-3.5 rounded-2xl bg-slate-950/75 border border-amber-500/30 text-xs space-y-2">
          <div className="flex items-start gap-2">
            <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-amber-200">
                Samsung Galaxy Watch or already paired to your phone?
              </p>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Watches connected via <strong>Galaxy Wearable / Wear OS</strong> hold an active OS Bluetooth link and stop broadcasting standard Heart Rate (<code className="text-slate-200">0x180D</code>) to Chrome. That&apos;s why Chrome&apos;s picker spins or only lists random nearby devices (like <em>&ldquo;Unknown or Unsupported Device&rdquo;</em>).
              </p>
              <ul className="text-[11px] text-slate-300 space-y-1 pt-1 list-disc list-inside">
                <li>
                  <strong>Live BPM via Bluetooth:</strong> Install a Wear OS HR-broadcast app on your watch (e.g. <em>Heart for Bluetooth</em> or <em>Heart Rate Broadcast</em>), start broadcasting, then tap <strong>Connect Fitness Watch / HR Strap</strong> above.
                </li>
                <li>
                  <strong>Samsung Health / Galaxy Watch steps &amp; kcal:</strong> Log your real watch totals directly using the form below.
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Live Telemetry Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-slate-800">
          <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-slate-400 font-medium">Heart Rate</span>
              <Heart className={`w-3.5 h-3.5 ${currentBpm ? 'text-rose-400 fill-current animate-pulse' : 'text-slate-600'}`} />
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-black text-white font-mono">{currentBpm ?? '--'}</span>
              <span className="text-[10px] text-slate-400">BPM</span>
            </div>
            <span className={`text-[10px] font-semibold block truncate ${hrZone.color}`}>{hrZone.label}</span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-slate-400 font-medium">Cadence / Speed</span>
              <Gauge className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-black text-white font-mono">{liveCadence ?? '--'}</span>
              <span className="text-[10px] text-slate-400">SPM</span>
            </div>
            <span className="text-[10px] text-slate-400 block">
              {liveSpeedKmh !== null ? `${liveSpeedKmh} km/h` : 'Foot pod / watch'}
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-slate-400 font-medium">Battery</span>
              <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-black text-white font-mono">
                {liveBattery ?? activeWatch?.batteryLevel ?? '--'}
              </span>
              <span className="text-[10px] text-slate-400">%</span>
            </div>
            <span className="text-[10px] text-slate-400 block truncate">
              {contactDetected === false ? 'Strap loose' : activeDeviceName ? 'Live GATT' : 'Idle'}
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-slate-400 font-medium">Active Link</span>
              <Radio className={`w-3.5 h-3.5 ${activeDeviceName ? 'text-emerald-400' : 'text-slate-600'}`} />
            </div>
            <span className="text-xs font-bold text-white block truncate mt-1">
              {activeDeviceName || activeWatch?.name || 'None paired'}
            </span>
            <span className="text-[10px] text-emerald-400 block mt-0.5">
              {activeDeviceName ? `${activeServices.length} GATT services` : 'Ready to pair'}
            </span>
          </div>
        </div>

        {/* Live Workout Recorder Bar & Detected Profiles when BLE connected */}
        {activeDeviceName && (
          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-emerald-500/40 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    Connected &amp; Active Across Tabs — {activeDeviceName}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-300 font-mono mt-1">
                  <span>Time: <strong className="text-white">{formatTimer(recordSeconds)}</strong></span>
                  <span>Steps: <strong className="text-amber-400">{recordedSteps}</strong></span>
                  {liveEnergyKcal !== null && (
                    <span>Kcal: <strong className="text-emerald-400">{liveEnergyKcal}</strong></span>
                  )}
                </div>
              </div>
              <button
                onClick={ble.toggleRecording}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 ${
                  isRecording
                    ? 'bg-rose-500 text-white hover:bg-rose-400'
                    : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                }`}
              >
                {isRecording ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                <span>{isRecording ? 'Stop & Save to Cloud' : 'Start Live Workout'}</span>
              </button>
            </div>

            <div className="pt-2 border-t border-slate-800/80 text-[11px]">
              {activeServices.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-slate-400 mr-1">Detected profiles:</span>
                  {activeServices.map((svc) => (
                    <span
                      key={svc}
                      className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-medium"
                    >
                      {formatBLEServiceLabel(svc)}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-amber-200/90 leading-relaxed">
                  <strong>No standard browser fitness profiles found on this watch.</strong> It will stay connected while you switch tabs, but live BPM/battery stay <code>--</code> unless the watch runs a Bluetooth HR-broadcast app. Use <strong>Log Samsung Health / Watch Activity</strong> below to enter your watch&apos;s real stats.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {syncStatusMsg && (
        <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{syncStatusMsg}</span>
        </div>
      )}

      {scanError && (
        <div className="flex items-start gap-2 p-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{scanError}</span>
        </div>
      )}

      {/* Direct Log from Samsung Health / Galaxy Watch / Wear OS */}
      <div
        ref={quickFormRef}
        className="rounded-3xl bg-slate-900 border border-slate-800 p-5 shadow-lg space-y-3"
      >
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" />
            <span>Log Samsung Health / Watch Activity</span>
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Enter your exact steps, heart rate, or calories burnt from Samsung Health, Galaxy Watch, Fitbit, Amazfit, or Garmin.
          </p>
        </div>

        <form onSubmit={handleSaveWatchActivity} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-slate-400 mb-1 font-medium">Watch / Health App Name</label>
              <input
                type="text"
                list="watch-presets"
                value={quickWatchName}
                onChange={(e) => setQuickWatchName(e.target.value)}
                placeholder="Samsung Galaxy Watch"
                className="w-full px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
              <datalist id="watch-presets">
                <option value="Samsung Galaxy Watch" />
                <option value="Samsung Health" />
                <option value="Galaxy Fit 3" />
                <option value="Amazfit Watch" />
                <option value="Garmin Watch" />
                <option value="Fitbit" />
                <option value="Google Health Connect" />
              </datalist>
            </div>
            <div>
              <label className="block text-slate-400 mb-1 font-medium">Steps from Watch</label>
              <input
                type="number"
                min={0}
                value={quickSteps}
                onChange={(e) => setQuickSteps(e.target.value)}
                placeholder="e.g. 5200"
                className="w-full px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-slate-400 mb-1 font-medium">Minutes</label>
              <input
                type="number"
                min={0}
                value={quickMinutes}
                onChange={(e) => setQuickMinutes(e.target.value)}
                placeholder="30"
                className="w-full px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1 font-medium">Avg HR (BPM)</label>
              <input
                type="number"
                min={35}
                max={230}
                value={quickAvgHr}
                onChange={(e) => setQuickAvgHr(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1 font-medium">Kcal Burnt</label>
              <input
                type="number"
                min={0}
                value={quickCalories}
                onChange={(e) => setQuickCalories(e.target.value)}
                placeholder="Auto-calc"
                className="w-full px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 hover:brightness-110 active:scale-95 transition shadow-md shadow-emerald-500/20"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Save Watch Activity to Cloud</span>
          </button>
        </form>
      </div>

      {/* Saved / Configured Accessories List */}
      <div className="rounded-3xl bg-slate-900 border border-slate-800 p-5 shadow-lg space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Your Saved Watches &amp; Accessories ({wearables.length})
          </h3>
          <span className="text-[11px] text-emerald-400 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Synced to Account
          </span>
        </div>

        {wearables.length === 0 ? (
          <div className="text-center py-8 border border-dashed border-slate-800 rounded-2xl space-y-2">
            <Bluetooth className="w-8 h-8 text-slate-600 mx-auto" />
            <p className="text-xs text-slate-300 font-semibold">No Bluetooth accessories paired yet</p>
            <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
              Tap <strong>Connect Fitness Watch / HR Strap</strong> above to pair your watch, chest strap, foot pod, or treadmill.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {wearables.map((device) => {
              const isDeviceLive = activeDeviceId === device.id;
              return (
              <div
                key={device.id}
                className={`p-4 rounded-2xl border transition ${
                  isDeviceLive
                    ? 'bg-slate-950/85 border-emerald-500/60 shadow-sm'
                    : device.connected
                    ? 'bg-slate-950/80 border-slate-700 shadow-sm'
                    : 'bg-slate-950/40 border-slate-800 opacity-75'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-2.5 rounded-xl ${
                        isDeviceLive
                          ? 'bg-emerald-500/25 text-emerald-300'
                          : device.connected
                          ? 'bg-slate-800 text-emerald-400'
                          : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      <Watch className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-bold text-white">{device.name}</h4>
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${
                            isDeviceLive
                              ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/40'
                              : device.connected
                              ? 'bg-slate-800 text-slate-300'
                              : 'bg-slate-800 text-slate-500'
                          }`}
                        >
                          {isDeviceLive ? 'Live Connected' : device.connected ? 'Saved' : 'Offline'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400 mt-0.5">
                        {device.manufacturer && <span>{device.manufacturer}</span>}
                        {device.batteryLevel !== undefined && (
                          <span className="flex items-center gap-1">
                            <BatteryCharging className="w-3 h-3 text-emerald-400" />
                            {device.batteryLevel}%
                          </span>
                        )}
                        <span>
                          Synced: <strong className="text-slate-200">{device.todayStepsSynced.toLocaleString()} steps</strong>
                        </span>
                        {device.heartRateBpm && (
                          <span>
                            HR: <strong className="text-rose-300">{device.heartRateBpm} BPM</strong>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    {device.connected && (
                      <button
                        onClick={() => handleOpenQuickLogForDevice(device)}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition active:scale-95"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Log Watch Data</span>
                      </button>
                    )}

                    <button
                      onClick={() => handleToggleDevice(device)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                        device.connected
                          ? 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                          : 'bg-emerald-500 text-slate-950 font-bold hover:bg-emerald-400'
                      }`}
                    >
                      {device.connected ? 'Pause' : 'Activate'}
                    </button>

                    <button
                      onClick={() => onDeleteWearable(device.id)}
                      className="p-1.5 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                      title="Remove device"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Supported Standards Notice */}
      <div className="rounded-2xl bg-slate-900/60 border border-slate-800/80 p-4 text-xs text-slate-400 space-y-1.5">
        <span className="font-semibold text-slate-300 flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          Real Bluetooth Low Energy &amp; Android Watch Compatibility
        </span>
        <p className="leading-relaxed">
          Works with Polar, Garmin, Wahoo, Coospo, Amazfit, Wear OS watches, Bluetooth heart-rate chest straps, running foot pods, and FTMS-compatible treadmills via standard Web Bluetooth GATT profiles (<code className="text-slate-300">0x180D</code>, <code className="text-slate-300">0x1814</code>, <code className="text-slate-300">0x1826</code>, <code className="text-slate-300">0x180F</code>).
          Paired devices and workouts are securely synced to your private Google/Gmail account.
        </p>
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 pt-1">
          <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
          <span>On Android phones, ensure Location &amp; Bluetooth permissions are granted to Chrome.</span>
        </div>
      </div>
    </div>
  );
};
