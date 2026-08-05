/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Authoritative Time & Recording Window Service
 * Enforces Asia/Manila (UTC+8) time zone & configurable timebox recording window (default 30 minutes)
 */

import { SlotHour, ReadingStatus } from '../types/energy';

export const SLOT_HOURS: SlotHour[] = [
  '0100', '0200', '0300', '0400', '0500', '0600',
  '0700', '0800', '0900', '1000', '1100', '1200',
  '1300', '1400', '1500', '1600', '1700', '1800',
  '1900', '2000', '2100', '2200', '2300', '2400'
];

/**
 * Gets configured timebox window duration in minutes from saved settings (default: 30 minutes)
 */
export function getSystemWindowMinutes(): number {
  if (typeof window === 'undefined') return 30;
  try {
    const raw = localStorage.getItem('dole_energy_settings_v2');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.timeboxWindowMinutes === 'number' && parsed.timeboxWindowMinutes > 0 && parsed.timeboxWindowMinutes <= 60) {
        return parsed.timeboxWindowMinutes;
      }
    }
  } catch (e) {}
  return 30;
}

/**
 * Gets current Date object adjusted to Asia/Manila timezone (UTC+8)
 */
export function getManilaNow(): Date {
  const now = new Date();
  const manilaStr = now.toLocaleString('en-US', { timeZone: 'Asia/Manila' });
  const parsed = new Date(manilaStr);
  return isNaN(parsed.getTime()) ? now : parsed;
}

/**
 * Format date as YYYY-MM-DD in Manila timezone
 */
export function getManilaOperationalDate(date: Date = getManilaNow()): string {
  try {
    return date.toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
  } catch (e) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}

/**
 * Formats a Date object as a human-readable Manila time string (e.g., "08:14:22 AM" or "14:14:22")
 */
export function formatManilaTime(date: Date = getManilaNow(), timeFormat: '12h' | '24h' = '12h'): string {
  return date.toLocaleTimeString('en-US', {
    timeZone: 'Asia/Manila',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: timeFormat !== '24h'
  });
}

/**
 * Formats full timestamp as "July 27, 2026 • 2:43:17 PM" or "July 27, 2026 • 14:43:17"
 */
export function formatFullTimestamp(date: Date | string = getManilaNow(), timeFormat: '12h' | '24h' = '12h'): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return String(date);
  const dateFormatted = d.toLocaleDateString('en-US', {
    timeZone: 'Asia/Manila',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });
  const timeFormatted = formatManilaTime(d, timeFormat);
  return `${dateFormatted} • ${timeFormatted}`;
}

/**
 * Formats a Date object as human readable date (e.g., "Monday, July 27, 2026")
 */
export function formatManilaDate(date: Date = getManilaNow()): string {
  return date.toLocaleDateString('en-US', {
    timeZone: 'Asia/Manila',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

/**
 * Converts SlotHour string to integer hour (1..24)
 */
export function slotToHourInt(slot: SlotHour): number {
  return parseInt(slot, 10) / 100;
}

/**
 * Converts integer hour (1..24) to SlotHour string
 */
export function hourIntToSlot(hour: number): SlotHour {
  if (hour === 0) return '2400';
  const padded = String(hour * 100).padStart(4, '0');
  return padded as SlotHour;
}

/**
 * Calculates current active slot hour based on Manila time
 * Recording window is open for the configured timebox duration (default: 30 minutes)
 */
export function getCurrentActiveSlot(
  manilaNow: Date = getManilaNow(),
  windowMinutes: number = getSystemWindowMinutes()
): {
  activeSlot: SlotHour;
  minutesRemaining: number;
  secondsRemaining: number;
  isWindowOpen: boolean;
} {
  const hour = manilaNow.getHours();
  const minutes = manilaNow.getMinutes();
  const seconds = manilaNow.getSeconds();

  const activeSlot = hourIntToSlot(hour);
  const isWindowOpen = minutes < windowMinutes;

  let totalSecondsLeft = 0;
  if (isWindowOpen) {
    totalSecondsLeft = (windowMinutes - 1 - minutes) * 60 + (59 - seconds);
  }

  const minutesRemaining = Math.max(0, Math.floor(totalSecondsLeft / 60));
  const secondsRemaining = Math.max(0, totalSecondsLeft % 60);

  return { activeSlot, minutesRemaining, secondsRemaining, isWindowOpen };
}

/**
 * Determines status for a specific slot hour given completed records
 * Enforces configured recording window duration (default 30 minutes) per slot.
 */
export function getSlotStatus(
  slot: SlotHour,
  operationalDate: string,
  completedSlots: Set<SlotHour>,
  manilaNow: Date = getManilaNow(),
  windowMinutes: number = getSystemWindowMinutes()
): {
  status: ReadingStatus;
  isClickable: boolean;
  minutesLeft: number;
  secondsLeft: number;
} {
  // If this slot is already recorded/completed for this operational date, always return completed
  if (completedSlots.has(slot)) {
    return { status: 'completed', isClickable: false, minutesLeft: 0, secondsLeft: 0 };
  }

  const currentDate = getManilaOperationalDate(manilaNow);

  // If viewing a past operational date
  if (operationalDate < currentDate) {
    return { status: 'missed', isClickable: false, minutesLeft: 0, secondsLeft: 0 };
  }

  // If viewing a future date
  if (operationalDate > currentDate) {
    return { status: 'upcoming', isClickable: false, minutesLeft: 0, secondsLeft: 0 };
  }

  // Same operational date: Check current time vs slot
  const slotHourInt = slotToHourInt(slot);
  const rawHour = manilaNow.getHours();
  const currentHour = rawHour === 0 ? 24 : rawHour;
  const currentMin = manilaNow.getMinutes();
  const currentSec = manilaNow.getSeconds();

  // 1. Is this slot the current active hour right now?
  if (currentHour === slotHourInt) {
    if (currentMin < windowMinutes) {
      const totalSecsLeft = (windowMinutes - 1 - currentMin) * 60 + (59 - currentSec);
      return {
        status: 'active',
        isClickable: true,
        minutesLeft: Math.max(0, Math.floor(totalSecsLeft / 60)),
        secondsLeft: Math.max(0, totalSecsLeft % 60)
      };
    } else {
      // Window expired after windowMinutes (e.g. 30 mins)
      return { status: 'missed', isClickable: false, minutesLeft: 0, secondsLeft: 0 };
    }
  }

  // 2. Has this slot's hour passed?
  if (currentHour > slotHourInt) {
    return { status: 'missed', isClickable: false, minutesLeft: 0, secondsLeft: 0 };
  }

  // 3. Otherwise, slot is upcoming
  return { status: 'upcoming', isClickable: false, minutesLeft: 0, secondsLeft: 0 };
}

/**
 * Returns formatted countdown string like "24:12"
 */
export function formatCountdown(mins: number, secs: number): string {
  const m = String(mins).padStart(2, '0');
  const s = String(secs).padStart(2, '0');
  return `${m}:${s}`;
}
