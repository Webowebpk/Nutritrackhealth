/**
 * Web Bluetooth GATT Fitness Watch & Accessory Integration
 * Supports:
 *  - Heart Rate Service (0x180D) -> BPM, Contact, Energy Expended, RR Intervals
 *  - Running Speed & Cadence (0x1814) -> Speed, Cadence (steps/min), Distance
 *  - Cycling Speed & Cadence (0x1816) -> Live cadence/speed presence
 *  - Fitness Machine Service (0x1826) -> Treadmill / Indoor Bike speed, kcal
 *  - Battery Service (0x180F) -> Real device battery percentage
 *  - Device Information (0x180A) -> Manufacturer & Model name
 */

import { Gender } from '../types';

export interface BLEFitnessTelemetry {
  heartRate?: number;
  contactDetected?: boolean;
  energyExpendedKcal?: number;
  rrIntervalMs?: number;
  cadenceSpm?: number;
  speedKmh?: number;
  totalDistanceKm?: number;
  batteryLevel?: number;
}

export interface BLEDeviceSession {
  bleDeviceId: string;
  deviceName: string;
  manufacturer?: string;
  model?: string;
  batteryLevel?: number;
  services: string[];
  disconnect: () => void;
}

export interface BLECompatibilityInfo {
  supported: boolean;
  secureContext: boolean;
  inIframe: boolean;
  isAndroid: boolean;
  reason?: string;
}

const FITNESS_OPTIONAL_SERVICES = [
  'heart_rate',
  'running_speed_and_cadence',
  'cycling_speed_and_cadence',
  'fitness_machine',
  'battery_service',
  'device_information',
  'generic_access',
];

export function getBLECompatibility(): BLECompatibilityInfo {
  const hasWindow = typeof window !== 'undefined';
  const hasNav = typeof navigator !== 'undefined';
  const supported = hasNav && 'bluetooth' in navigator;
  const secureContext = hasWindow ? window.isSecureContext : false;
  let inIframe = false;
  try {
    inIframe = hasWindow && window.self !== window.top;
  } catch {
    inIframe = true;
  }
  const isAndroid = hasNav && /android/i.test(navigator.userAgent);

  let reason: string | undefined;
  if (!secureContext) {
    reason = 'Bluetooth requires HTTPS (or localhost). Open the app over a secure HTTPS URL.';
  } else if (!supported) {
    reason =
      'This browser does not support Web Bluetooth. Use Chrome or Edge on Android, macOS, Windows, or ChromeOS to pair watches and fitness accessories.';
  }

  return { supported, secureContext, inIframe, isAndroid, reason };
}

export function isWebBluetoothSupported(): boolean {
  return getBLECompatibility().supported;
}

/**
 * Parse Heart Rate Measurement characteristic (0x2A37) per Bluetooth SIG spec
 */
function parseHeartRateMeasurement(value: DataView): {
  heartRate: number;
  contactDetected?: boolean;
  energyExpendedKcal?: number;
  rrIntervalMs?: number;
} {
  const flags = value.getUint8(0);
  const rate16Bits = (flags & 0x01) !== 0;
  const contactSupported = (flags & 0x04) !== 0;
  const contactDetected = contactSupported ? (flags & 0x02) !== 0 : undefined;
  const energyPresent = (flags & 0x08) !== 0;
  const rrPresent = (flags & 0x10) !== 0;

  let index = 1;
  let heartRate = 0;
  if (rate16Bits && value.byteLength >= index + 2) {
    heartRate = value.getUint16(index, true);
    index += 2;
  } else if (value.byteLength >= index + 1) {
    heartRate = value.getUint8(index);
    index += 1;
  }

  let energyExpendedKcal: number | undefined;
  if (energyPresent && value.byteLength >= index + 2) {
    const energyKj = value.getUint16(index, true);
    energyExpendedKcal = Math.round(energyKj * 0.239006);
    index += 2;
  }

  let rrIntervalMs: number | undefined;
  if (rrPresent && value.byteLength >= index + 2) {
    const rrRaw = value.getUint16(index, true);
    rrIntervalMs = Math.round((rrRaw / 1024) * 1000);
  }

  return { heartRate, contactDetected, energyExpendedKcal, rrIntervalMs };
}

/**
 * Parse Running Speed & Cadence Measurement characteristic (0x2A53)
 */
function parseRSCMeasurement(value: DataView): {
  speedKmh?: number;
  cadenceSpm?: number;
  totalDistanceKm?: number;
} {
  if (value.byteLength < 4) return {};
  const flags = value.getUint8(0);
  const stridePresent = (flags & 0x01) !== 0;
  const distancePresent = (flags & 0x02) !== 0;

  const speedRaw = value.getUint16(1, true); // m/s with 1/256 resolution
  const speedMs = speedRaw / 256;
  const speedKmh = parseFloat((speedMs * 3.6).toFixed(2));
  const cadenceSpm = value.getUint8(3);

  let index = 4;
  if (stridePresent && value.byteLength >= index + 2) {
    index += 2;
  }

  let totalDistanceKm: number | undefined;
  if (distancePresent && value.byteLength >= index + 4) {
    const distanceDecimeters = value.getUint32(index, true);
    totalDistanceKm = parseFloat((distanceDecimeters / 10000).toFixed(2));
  }

  return { speedKmh, cadenceSpm, totalDistanceKm };
}

/**
 * Parse Treadmill Data characteristic (0x2ACD) from Fitness Machine Service (0x1826)
 */
function parseTreadmillData(value: DataView): {
  speedKmh?: number;
  totalDistanceKm?: number;
  energyExpendedKcal?: number;
  heartRate?: number;
} {
  if (value.byteLength < 4) return {};
  const flags = value.getUint16(0, true);
  let index = 2;

  const speedKmh = parseFloat((value.getUint16(index, true) * 0.01).toFixed(2));
  index += 2;

  // bit 1: average speed
  if (flags & 0x02) index += 2;

  let totalDistanceKm: number | undefined;
  // bit 2: total distance (uint24 meters)
  if ((flags & 0x04) && value.byteLength >= index + 3) {
    const meters =
      value.getUint8(index) |
      (value.getUint8(index + 1) << 8) |
      (value.getUint8(index + 2) << 16);
    totalDistanceKm = parseFloat((meters / 1000).toFixed(2));
    index += 3;
  }

  // bit 3: inclination + ramp angle
  if (flags & 0x08) index += 4;
  // bit 4: elevation gain
  if (flags & 0x10) index += 4;
  // bit 5: instantaneous pace
  if (flags & 0x20) index += 1;
  // bit 6: average pace
  if (flags & 0x40) index += 1;

  let energyExpendedKcal: number | undefined;
  // bit 7: expended energy (total 2 bytes, per hour 2 bytes, per min 1 byte)
  if ((flags & 0x80) && value.byteLength >= index + 5) {
    energyExpendedKcal = value.getUint16(index, true);
    index += 5;
  }

  let heartRate: number | undefined;
  // bit 8: heart rate
  if ((flags & 0x100) && value.byteLength >= index + 1) {
    heartRate = value.getUint8(index);
  }

  return { speedKmh, totalDistanceKm, energyExpendedKcal, heartRate };
}

/**
 * Read UTF-8 string characteristic safely
 */
async function readStringCharacteristic(
  service: any,
  characteristicUuid: string
): Promise<string | undefined> {
  try {
    const char = await service.getCharacteristic(characteristicUuid);
    const val: DataView = await char.readValue();
    return new TextDecoder().decode(val).trim() || undefined;
  } catch {
    return undefined;
  }
}

export function formatBLEServiceLabel(serviceKey: string): string {
  switch (serviceKey) {
    case 'heart_rate':
      return 'Heart Rate (0x180D)';
    case 'running_speed_and_cadence':
      return 'Running Cadence (0x1814)';
    case 'cycling_speed_and_cadence':
      return 'Cycling Sensor (0x1816)';
    case 'fitness_machine':
      return 'Fitness Machine (0x1826)';
    case 'battery_service':
      return 'Battery (0x180F)';
    case 'device_information':
      return 'Device Info (0x180A)';
    default:
      return serviceKey.replace(/_/g, ' ');
  }
}

export async function connectBLEFitnessDevice(
  options: {
    scanAllDevices?: boolean;
    onData: (data: BLEFitnessTelemetry) => void;
    onDisconnect?: () => void;
  }
): Promise<BLEDeviceSession> {
  const compat = getBLECompatibility();
  if (!compat.supported) {
    throw new Error(compat.reason || 'Web Bluetooth is not supported on this browser.');
  }

  const requestOpts = options.scanAllDevices
    ? {
        acceptAllDevices: true,
        optionalServices: FITNESS_OPTIONAL_SERVICES,
      }
    : {
        filters: [
          { services: ['heart_rate'] },
          { services: ['running_speed_and_cadence'] },
          { services: ['cycling_speed_and_cadence'] },
          { services: ['fitness_machine'] },
        ],
        optionalServices: FITNESS_OPTIONAL_SERVICES,
      };

  let device: any;
  try {
    // @ts-expect-error - navigator.bluetooth is provided by Web Bluetooth API
    device = await navigator.bluetooth.requestDevice(requestOpts);
  } catch (err: any) {
    if (err?.name === 'NotFoundError') {
      throw err;
    }
    if (err?.name === 'SecurityError') {
      throw new Error(
        'Bluetooth permission was blocked. On Android Chrome, allow Nearby Devices & Location permissions and try again.'
      );
    }
    if (err?.name === 'NotSupportedError') {
      throw new Error(
        'Web Bluetooth is not supported in this browser or context. Open NutriTrack in Chrome on Android over HTTPS.'
      );
    }
    throw new Error(err?.message || 'Could not open Bluetooth device picker.');
  }

  if (!device?.gatt) {
    throw new Error(
      'This device does not support Bluetooth GATT connections in Chrome. For Samsung Galaxy Watch, try an HR-broadcast app or log your watch activity directly.'
    );
  }

  let server: any;
  try {
    const connectPromise = device.gatt.connect();
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(
        () =>
          reject(
            new Error(
              'Connection timed out. If this is a Samsung Galaxy Watch or Wear OS watch already connected to your phone, it reserves its Bluetooth link for Galaxy Wearable and will not connect directly to Chrome.'
            )
          ),
        15000
      )
    );
    server = await Promise.race([connectPromise, timeoutPromise]);
  } catch (err: any) {
    if (err?.name === 'NetworkError') {
      throw new Error(
        'That device refused the Bluetooth GATT connection. Random nearby devices ("Unknown or Unsupported") and watches already bonded via Galaxy Wearable do not accept direct browser connections.'
      );
    }
    throw err;
  }

  const connectedServices: string[] = [];
  let batteryLevel: number | undefined;
  let manufacturer: string | undefined;
  let model: string | undefined;

  // 1. Battery Service (0x180F)
  try {
    const batteryService = await server.getPrimaryService('battery_service');
    const batteryChar = await batteryService.getCharacteristic('battery_level');
    const batteryVal: DataView = await batteryChar.readValue();
    batteryLevel = batteryVal.getUint8(0);
    connectedServices.push('battery_service');
    options.onData({ batteryLevel });
    try {
      await batteryChar.startNotifications();
      batteryChar.addEventListener('characteristicvaluechanged', (ev: any) => {
        const v: DataView = ev.target.value;
        options.onData({ batteryLevel: v.getUint8(0) });
      });
    } catch {
      // Some watches allow read but not notify on battery level
    }
  } catch {
    // Battery service optional
  }

  // 2. Device Information Service (0x180A)
  try {
    const infoService = await server.getPrimaryService('device_information');
    manufacturer = await readStringCharacteristic(infoService, 'manufacturer_name_string');
    model = await readStringCharacteristic(infoService, 'model_number_string');
    connectedServices.push('device_information');
  } catch {
    // Optional
  }

  // 3. Heart Rate Service (0x180D)
  try {
    const hrService = await server.getPrimaryService('heart_rate');
    const hrChar = await hrService.getCharacteristic('heart_rate_measurement');
    await hrChar.startNotifications();
    hrChar.addEventListener('characteristicvaluechanged', (ev: any) => {
      const parsed = parseHeartRateMeasurement(ev.target.value);
      options.onData(parsed);
    });
    connectedServices.push('heart_rate');
  } catch {
    // Not every Bluetooth watch exposes standard HR service
  }

  // 4. Running Speed & Cadence (0x1814)
  try {
    const rscService = await server.getPrimaryService('running_speed_and_cadence');
    const rscChar = await rscService.getCharacteristic('rsc_measurement');
    await rscChar.startNotifications();
    rscChar.addEventListener('characteristicvaluechanged', (ev: any) => {
      const parsed = parseRSCMeasurement(ev.target.value);
      options.onData(parsed);
    });
    connectedServices.push('running_speed_and_cadence');
  } catch {
    // Optional
  }

  // 5. Fitness Machine Service (0x1826) - Treadmill Data
  try {
    const ftmsService = await server.getPrimaryService('fitness_machine');
    const treadmillChar = await ftmsService.getCharacteristic('treadmill_data');
    await treadmillChar.startNotifications();
    treadmillChar.addEventListener('characteristicvaluechanged', (ev: any) => {
      const parsed = parseTreadmillData(ev.target.value);
      options.onData(parsed);
    });
    connectedServices.push('fitness_machine');
  } catch {
    // Optional
  }

  // 6. Cycling Speed & Cadence presence check (0x1816)
  try {
    await server.getPrimaryService('cycling_speed_and_cadence');
    connectedServices.push('cycling_speed_and_cadence');
  } catch {
    // Optional
  }

  const handleDisconnected = () => {
    if (options.onDisconnect) {
      options.onDisconnect();
    }
  };
  device.addEventListener('gattserverdisconnected', handleDisconnected);

  return {
    bleDeviceId: String(device.id || `ble-${Date.now()}`),
    deviceName: device.name || model || manufacturer || 'Bluetooth Fitness Device',
    manufacturer,
    model,
    batteryLevel,
    services: connectedServices,
    disconnect: () => {
      device.removeEventListener('gattserverdisconnected', handleDisconnected);
      if (device.gatt?.connected) {
        device.gatt.disconnect();
      }
    },
  };
}

/**
 * Estimate active calories burned per session from Heart Rate using the Keytel equation.
 */
export function calculateCaloriesFromHeartRate(
  avgHeartRateBpm: number,
  durationMinutes: number,
  weightKg: number,
  age: number,
  gender: Gender
): number {
  if (avgHeartRateBpm < 50 || durationMinutes <= 0) return 0;
  let kcalPerMin = 0;
  if (gender === 'female') {
    kcalPerMin =
      (-20.4022 + 0.4472 * avgHeartRateBpm - 0.1263 * weightKg + 0.074 * age) / 4.184;
  } else {
    kcalPerMin =
      (-55.0969 + 0.6309 * avgHeartRateBpm + 0.1988 * weightKg + 0.2017 * age) / 4.184;
  }
  return Math.max(Math.round(kcalPerMin * durationMinutes), 1);
}

/**
 * Trigger Android haptic feedback if available
 */
export function triggerHaptic(type: 'light' | 'medium' | 'success' | 'warning' = 'light') {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      if (type === 'light') navigator.vibrate(12);
      else if (type === 'medium') navigator.vibrate(28);
      else if (type === 'success') navigator.vibrate([15, 40, 25]);
      else if (type === 'warning') navigator.vibrate([40, 60, 40]);
    } catch {
      // Ignore vibration error on non-touch devices
    }
  }
}
