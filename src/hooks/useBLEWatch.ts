import { useCallback, useEffect, useRef, useState } from 'react';
import { Gender, WalkLog, WearableDevice } from '../types';
import {
  BLEDeviceSession,
  calculateCaloriesFromHeartRate,
  connectBLEFitnessDevice,
  triggerHaptic,
} from '../utils/bluetooth';
import { calculateDistanceKm, calculateWalkingCalories } from '../utils/calculations';

interface UseBLEWatchOptions {
  weightKg: number;
  age: number;
  gender: Gender;
  onDeviceConnected: (device: WearableDevice) => void;
  onDeviceDisconnected: (deviceId: string, deviceName: string) => void;
  onWorkoutSaved: (walk: WalkLog, meta: { deviceId: string | null; avgHr?: number; battery?: number | null }) => void;
}

export interface BLEWatchController {
  isScanning: boolean;
  scanError: string | null;
  statusMsg: string | null;
  setScanError: (msg: string | null) => void;
  setStatusMsg: (msg: string | null) => void;
  activeDeviceId: string | null;
  activeDeviceName: string | null;
  activeManufacturer: string | null;
  activeServices: string[];
  liveHeartRate: number | null;
  liveBattery: number | null;
  liveCadence: number | null;
  liveSpeedKmh: number | null;
  liveDistanceKm: number | null;
  liveEnergyKcal: number | null;
  contactDetected: boolean | undefined;
  isRecording: boolean;
  recordSeconds: number;
  recordedSteps: number;
  connect: (scanAllDevices: boolean) => Promise<void>;
  disconnect: (silent?: boolean) => void;
  toggleRecording: () => void;
}

export function useBLEWatch({
  weightKg,
  age,
  gender,
  onDeviceConnected,
  onDeviceDisconnected,
  onWorkoutSaved,
}: UseBLEWatchOptions): BLEWatchController {
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const activeSessionRef = useRef<BLEDeviceSession | null>(null);
  const activeDeviceIdRef = useRef<string | null>(null);
  const activeDeviceNameRef = useRef<string | null>(null);
  const manualDisconnectRef = useRef(false);

  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);
  const [activeDeviceName, setActiveDeviceName] = useState<string | null>(null);
  const [activeManufacturer, setActiveManufacturer] = useState<string | null>(null);
  const [activeServices, setActiveServices] = useState<string[]>([]);

  const [liveHeartRate, setLiveHeartRate] = useState<number | null>(null);
  const [liveBattery, setLiveBattery] = useState<number | null>(null);
  const [liveCadence, setLiveCadence] = useState<number | null>(null);
  const [liveSpeedKmh, setLiveSpeedKmh] = useState<number | null>(null);
  const [liveDistanceKm, setLiveDistanceKm] = useState<number | null>(null);
  const [liveEnergyKcal, setLiveEnergyKcal] = useState<number | null>(null);
  const [contactDetected, setContactDetected] = useState<boolean | undefined>(undefined);

  // Live Workout recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordedSteps, setRecordedSteps] = useState(0);
  const recordedHrSamplesRef = useRef<number[]>([]);
  const startDistanceRef = useRef<number | null>(null);

  // Refs for smooth 1s timer & latest callbacks without stale closures
  const liveHeartRateRef = useRef<number | null>(null);
  const liveCadenceRef = useRef<number | null>(null);
  const liveBatteryRef = useRef<number | null>(null);
  const liveDistanceRef = useRef<number | null>(null);
  const liveEnergyRef = useRef<number | null>(null);
  const recordSecondsRef = useRef(0);
  const recordedStepsRef = useRef(0);

  const callbacksRef = useRef({
    weightKg,
    age,
    gender,
    onDeviceConnected,
    onDeviceDisconnected,
    onWorkoutSaved,
  });
  callbacksRef.current = {
    weightKg,
    age,
    gender,
    onDeviceConnected,
    onDeviceDisconnected,
    onWorkoutSaved,
  };

  useEffect(() => {
    liveHeartRateRef.current = liveHeartRate;
  }, [liveHeartRate]);

  useEffect(() => {
    liveCadenceRef.current = liveCadence;
  }, [liveCadence]);

  useEffect(() => {
    liveBatteryRef.current = liveBattery;
  }, [liveBattery]);

  useEffect(() => {
    liveDistanceRef.current = liveDistanceKm;
  }, [liveDistanceKm]);

  useEffect(() => {
    liveEnergyRef.current = liveEnergyKcal;
  }, [liveEnergyKcal]);

  // Smooth single workout interval (does not restart when new BPM packets arrive)
  useEffect(() => {
    if (!isRecording) return;
    const timer = setInterval(() => {
      recordSecondsRef.current += 1;
      setRecordSeconds(recordSecondsRef.current);

      const cad = liveCadenceRef.current;
      const hr = liveHeartRateRef.current;
      if (cad && cad > 0) {
        recordedStepsRef.current += Math.round(cad / 60);
        setRecordedSteps(recordedStepsRef.current);
      } else if (hr && hr > 85) {
        recordedStepsRef.current += 1;
        setRecordedSteps(recordedStepsRef.current);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  const clearActiveState = useCallback(() => {
    activeSessionRef.current = null;
    activeDeviceIdRef.current = null;
    activeDeviceNameRef.current = null;
    setActiveDeviceId(null);
    setActiveDeviceName(null);
    setActiveManufacturer(null);
    setActiveServices([]);
    setIsRecording(false);
    setLiveHeartRate(null);
    setLiveBattery(null);
    setLiveCadence(null);
    setLiveSpeedKmh(null);
    setLiveDistanceKm(null);
    setLiveEnergyKcal(null);
    setContactDetected(undefined);
    liveHeartRateRef.current = null;
    liveCadenceRef.current = null;
    liveBatteryRef.current = null;
    liveDistanceRef.current = null;
    liveEnergyRef.current = null;
  }, []);

  const disconnect = useCallback(
    (silent = false) => {
      const prevId = activeDeviceIdRef.current;
      const prevName = activeDeviceNameRef.current;
      manualDisconnectRef.current = true;
      if (activeSessionRef.current) {
        activeSessionRef.current.disconnect();
      }
      clearActiveState();
      if (prevId && prevName && !silent) {
        triggerHaptic('light');
        callbacksRef.current.onDeviceDisconnected(prevId, prevName);
        setStatusMsg(`Disconnected ${prevName}.`);
      }
    },
    [clearActiveState]
  );

  // Clean up only if the whole App unmounts
  useEffect(() => {
    return () => {
      manualDisconnectRef.current = true;
      if (activeSessionRef.current) {
        activeSessionRef.current.disconnect();
        activeSessionRef.current = null;
      }
    };
  }, []);

  const connect = useCallback(
    async (scanAllDevices: boolean) => {
      triggerHaptic('medium');
      setScanError(null);
      setStatusMsg(null);
      setIsScanning(true);

      try {
        if (activeSessionRef.current) {
          manualDisconnectRef.current = true;
          activeSessionRef.current.disconnect();
          clearActiveState();
        }
        manualDisconnectRef.current = false;

        let initialHr: number | undefined;

        const session = await connectBLEFitnessDevice({
          scanAllDevices,
          onData: (data) => {
            if (data.heartRate !== undefined && data.heartRate > 0) {
              initialHr = data.heartRate;
              setLiveHeartRate(data.heartRate);
              liveHeartRateRef.current = data.heartRate;
              recordedHrSamplesRef.current = [
                ...recordedHrSamplesRef.current.slice(-300),
                data.heartRate,
              ];
            }
            if (data.contactDetected !== undefined) {
              setContactDetected(data.contactDetected);
            }
            if (data.batteryLevel !== undefined) {
              setLiveBattery(data.batteryLevel);
              liveBatteryRef.current = data.batteryLevel;
            }
            if (data.cadenceSpm !== undefined) {
              setLiveCadence(data.cadenceSpm);
              liveCadenceRef.current = data.cadenceSpm;
            }
            if (data.speedKmh !== undefined) {
              setLiveSpeedKmh(data.speedKmh);
            }
            if (data.totalDistanceKm !== undefined) {
              if (startDistanceRef.current === null) {
                startDistanceRef.current = data.totalDistanceKm;
              }
              setLiveDistanceKm(data.totalDistanceKm);
              liveDistanceRef.current = data.totalDistanceKm;
            }
            if (data.energyExpendedKcal !== undefined) {
              setLiveEnergyKcal(data.energyExpendedKcal);
              liveEnergyRef.current = data.energyExpendedKcal;
            }
          },
          onDisconnect: () => {
            const wasManual = manualDisconnectRef.current;
            const droppedId = activeDeviceIdRef.current;
            const droppedName = activeDeviceNameRef.current || 'Bluetooth device';
            clearActiveState();
            if (!wasManual) {
              if (droppedId) {
                callbacksRef.current.onDeviceDisconnected(droppedId, droppedName);
              }
              setStatusMsg(
                `${droppedName} disconnected (the watch may have gone to sleep or switched back to Galaxy Wearable). Tap Scan All Bluetooth Devices to reconnect.`
              );
            }
          },
        });

        const cleanId = `ble-${session.bleDeviceId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || Date.now()}`;
        activeSessionRef.current = session;
        activeDeviceIdRef.current = cleanId;
        activeDeviceNameRef.current = session.deviceName;

        setActiveDeviceId(cleanId);
        setActiveDeviceName(session.deviceName);
        setActiveManufacturer(session.manufacturer ?? null);
        setActiveServices(session.services);
        if (session.batteryLevel !== undefined) {
          setLiveBattery(session.batteryLevel);
          liveBatteryRef.current = session.batteryLevel;
        }

        const deviceRecord: WearableDevice = {
          id: cleanId,
          name: session.deviceName,
          brand: /galaxy|samsung|wear\s?os/i.test(session.deviceName) ? 'wear_os' : 'bluetooth_generic',
          connected: true,
          batteryLevel: session.batteryLevel,
          lastSyncedAt: new Date().toISOString(),
          heartRateBpm: initialHr ?? liveHeartRateRef.current ?? undefined,
          todayStepsSynced: 0,
          todayCaloriesBurntSynced: 0,
          syncStatus: 'connected',
          bleDeviceId: session.bleDeviceId,
          manufacturer: session.manufacturer,
          services: session.services,
        };
        callbacksRef.current.onDeviceConnected(deviceRecord);
        triggerHaptic('success');

        const serviceSummary =
          session.services.length > 0
            ? `Active profiles: ${session.services.join(', ').replace(/_/g, ' ')}.`
            : 'Connected — stays linked while you switch tabs! Note: this watch did not expose standard browser heart-rate/fitness profiles (0x180D/0x1814/0x1826), so tiles stay "--" unless it broadcasts HR.';
        setStatusMsg(`Connected to ${session.deviceName}! ${serviceSummary}`);
      } catch (err: any) {
        if (err?.name !== 'NotFoundError') {
          setScanError(err?.message || 'Unable to pair Bluetooth device.');
        }
      } finally {
        setIsScanning(false);
      }
    },
    [clearActiveState]
  );

  const toggleRecording = useCallback(() => {
    triggerHaptic('medium');
    if (!isRecording) {
      recordSecondsRef.current = 0;
      recordedStepsRef.current = 0;
      setRecordSeconds(0);
      setRecordedSteps(0);
      recordedHrSamplesRef.current = liveHeartRateRef.current ? [liveHeartRateRef.current] : [];
      startDistanceRef.current = liveDistanceRef.current;
      setIsRecording(true);
      return;
    }

    setIsRecording(false);
    const { weightKg: wKg, age: uAge, gender: uGender } = callbacksRef.current;
    const effWeight = wKg >= 20 ? wKg : 70;
    const effAge = uAge >= 14 ? uAge : 28;
    const mins = Math.max(Math.round(recordSecondsRef.current / 60), 1);
    const samples = recordedHrSamplesRef.current;
    const avgHr =
      samples.length > 0
        ? Math.round(samples.reduce((a, b) => a + b, 0) / samples.length)
        : liveHeartRateRef.current || undefined;

    const currentDist = liveDistanceRef.current;
    const startDist = startDistanceRef.current;
    const stepsFinal = recordedStepsRef.current;
    const deltaDist =
      currentDist !== null && startDist !== null && currentDist > startDist
        ? parseFloat((currentDist - startDist).toFixed(2))
        : calculateDistanceKm(stepsFinal);

    const energy = liveEnergyRef.current;
    const burnt =
      energy && energy > 0
        ? energy
        : avgHr
        ? calculateCaloriesFromHeartRate(avgHr, mins, effWeight, effAge, uGender)
        : calculateWalkingCalories(Math.max(stepsFinal, mins * 80), effWeight);

    const log: WalkLog = {
      id: `walk-ble-${Date.now()}`,
      timestamp: new Date().toISOString(),
      steps: Math.max(stepsFinal, mins * 60),
      durationMinutes: mins,
      distanceKm: deltaDist,
      caloriesBurnt: burnt,
      source: 'wearable',
      deviceName: activeDeviceNameRef.current || 'Bluetooth Watch',
      avgHeartRateBpm: avgHr,
    };

    callbacksRef.current.onWorkoutSaved(log, {
      deviceId: activeDeviceIdRef.current,
      avgHr,
      battery: liveBatteryRef.current,
    });

    triggerHaptic('success');
    setStatusMsg(
      `Saved ${mins}-min workout (${burnt} kcal burnt${avgHr ? `, avg ${avgHr} BPM` : ''}) to your cloud diary!`
    );
    setTimeout(() => setStatusMsg(null), 5000);
  }, [isRecording]);

  return {
    isScanning,
    scanError,
    statusMsg,
    setScanError,
    setStatusMsg,
    activeDeviceId,
    activeDeviceName,
    activeManufacturer,
    activeServices,
    liveHeartRate,
    liveBattery,
    liveCadence,
    liveSpeedKmh,
    liveDistanceKm,
    liveEnergyKcal,
    contactDetected,
    isRecording,
    recordSeconds,
    recordedSteps,
    connect,
    disconnect,
    toggleRecording,
  };
}
