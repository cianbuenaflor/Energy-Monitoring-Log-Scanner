/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Seed & Sample Data
 */

import { UserProfile, ShiftConfig, EnergyReadingRecord, ActivityLog, SystemSettings } from '../types/energy';

export const INITIAL_SHIFTS: ShiftConfig[] = [
  { id: 'shift_1', name: 'Morning', start_time: '07:00', end_time: '19:00', description: 'Morning Operational Shift (07:00 - 19:00)', is_active: true },
  { id: 'shift_2', name: 'Night', start_time: '19:00', end_time: '07:00', description: 'Night Operational Shift (19:00 - 07:00)', is_active: true },
];

export const INITIAL_PROFILES: UserProfile[] = [
  {
    id: 'user_admin',
    username: 'admin',
    full_name: 'Plant Supervisor',
    role: 'supervisor',
    assigned_shift: 'Morning',
    is_active: true,
    created_at: '2026-07-01T08:00:00Z',
    updated_at: '2026-07-01T08:00:00Z',
  },
  {
    id: 'user_op1',
    username: 'operator1',
    full_name: 'Operator 1',
    role: 'operator',
    assigned_shift: 'Morning',
    is_active: true,
    created_at: '2026-07-01T08:00:00Z',
    updated_at: '2026-07-01T08:00:00Z',
  },
  {
    id: 'user_op2',
    username: 'operator2',
    full_name: 'Operator 2',
    role: 'operator',
    assigned_shift: 'Night',
    is_active: true,
    created_at: '2026-07-01T08:00:00Z',
    updated_at: '2026-07-01T08:00:00Z',
  },
  {
    id: 'user_op3',
    username: 'operator3',
    full_name: 'Operator 3',
    role: 'operator',
    assigned_shift: 'Night',
    is_active: true,
    created_at: '2026-07-01T08:00:00Z',
    updated_at: '2026-07-01T08:00:00Z',
  },
];

export const INITIAL_SETTINGS: SystemSettings = {
  storeSourceImages: true,
  pythonOcrUrl: 'http://localhost:8000',
  useFallbackOcrWhenUnavailable: true,
  requireManualReview: true,
  timeFormat: '12h',
  timeboxWindowMinutes: 30,
  ROI_OCR_ENABLED: false,
  roiOcrComparisonMode: false,
};

export const INITIAL_ACTIVITY_LOGS: ActivityLog[] = [
  {
    id: 'log_1',
    user_id: 'user_admin',
    user_name: 'Plant Supervisor',
    action: 'SYSTEM_INITIALIZED',
    entity_type: 'SYSTEM',
    processing_method: 'System',
    status: 'Success',
    metadata: { note: 'DOLE Energy Log Scanner initialized' },
    created_at: '2026-07-27T01:00:00Z',
  },
];

/**
 * Generate a complete 52-field sample reading values map
 */
export function generateSample52Values(slot: string, isRandom = false): Record<string, number> {
  const baseV = 230 + (isRandom ? (Math.random() * 4 - 2) : 0);
  const baseA = 45 + (isRandom ? (Math.random() * 10 - 5) : 0);
  const baseKW = 10.2 + (isRandom ? (Math.random() * 2 - 1) : 0);
  const baseHz = 60.0;

  const result: Record<string, number> = {
    main_voltage_vab: parseFloat(baseV.toFixed(1)),
    main_current_a1: parseFloat((baseA * 3).toFixed(1)),
    main_active_power_kw: parseFloat((baseKW * 10).toFixed(1)),
    main_frequency_hz: baseHz,
  };

  const slotHourNum = parseInt(slot, 10) / 100;

  for (let f = 1; f <= 12; f++) {
    const fV = baseV + (f % 3) * 0.5;
    const fA = baseA + f * 1.2;
    const fKW = baseKW + f * 0.4;
    const fKWh = 12500 + slotHourNum * 12.5 + f * 45;

    result[`feeder_${f}_voltage_vab`] = parseFloat(fV.toFixed(1));
    result[`feeder_${f}_current_a1`] = parseFloat(fA.toFixed(1));
    result[`feeder_${f}_active_power_kw`] = parseFloat(fKW.toFixed(1));
    result[`feeder_${f}_energy_kwh`] = parseFloat(fKWh.toFixed(1));
  }

  return result;
}
