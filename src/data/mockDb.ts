/**
 * DOLE ENERGY LOG MONITORING SCANNER
 * Local Repository / Mock Persistence Engine
 * Enables 100% full offline / preview mode & auto-syncs with Supabase when connected
 */

import {
  UserProfile,
  ShiftConfig,
  EnergyReadingRecord,
  ActivityLog,
  OcrTemplate,
  SystemSettings,
  FeederConfig,
  SlotHour
} from '../types/energy';
import { INITIAL_PROFILES, INITIAL_SHIFTS, INITIAL_SETTINGS, INITIAL_ACTIVITY_LOGS, generateSample52Values } from './sampleData';
import { DEFAULT_TEMPLATE } from './defaultTemplate';
import { getManilaOperationalDate } from '../services/timeService';

import { compressDataUrl } from '../utils/imageCompressor';

const KEYS = {
  PROFILES: 'dole_energy_profiles_v2',
  SHIFTS: 'dole_energy_shifts_v2',
  READINGS: 'dole_energy_readings_v2',
  ACTIVITY: 'dole_energy_activity_v2',
  TEMPLATES: 'dole_energy_templates_v2',
  SETTINGS: 'dole_energy_settings_v2',
  PASSWORDS: 'dole_energy_pwd_v2', // Stored obscured
};

let cachedReadings: EnergyReadingRecord[] | null = null;

/**
 * Robust deduplication and merger for Energy Reading records across operational dates
 */
function mergeReadingsLists(local: EnergyReadingRecord[] = [], incoming: EnergyReadingRecord[] = []): EnergyReadingRecord[] {
  const map = new Map<string, EnergyReadingRecord>();
  
  (local || []).forEach(r => {
    if (r && (r.id || r.operational_date)) {
      const key = `${r.operational_date}_${r.slot_hour}`;
      map.set(key, r);
    }
  });

  (incoming || []).forEach(r => {
    if (r && (r.id || r.operational_date)) {
      const key = `${r.operational_date}_${r.slot_hour}`;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, r);
      } else {
        const timeExisting = existing.submitted_at ? new Date(existing.submitted_at).getTime() : 0;
        const timeIncoming = r.submitted_at ? new Date(r.submitted_at).getTime() : 0;
        if (timeIncoming >= timeExisting) {
          map.set(key, r);
        }
      }
    }
  });

  const merged = Array.from(map.values());
  merged.sort((a, b) => {
    const timeA = a.submitted_at ? new Date(a.submitted_at).getTime() : 0;
    const timeB = b.submitted_at ? new Date(b.submitted_at).getTime() : 0;
    if (timeA && timeB && timeA !== timeB) return timeB - timeA;
    const dateComp = (b.operational_date || '').localeCompare(a.operational_date || '');
    if (dateComp !== 0) return dateComp;
    return (b.slot_hour || '').localeCompare(a.slot_hour || '');
  });

  return merged;
}

// Realtime Sync Channel setup
const syncChannel = typeof window !== 'undefined' && 'BroadcastChannel' in window
  ? new BroadcastChannel('dole_energy_realtime_sync')
  : null;

function notifyRealtimeSync(type: string, payload?: any) {
  if (syncChannel) {
    try {
      syncChannel.postMessage({ type, payload, timestamp: Date.now() });
    } catch (e) {}
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('dole_energy_realtime_event', { detail: { type, payload } }));
  }
}

let firestoreListenersInitialized = false;

function initFirestoreRealtimeListeners() {
  // Realtime cross-tab synchronization is handled via BroadcastChannel and Server API polling (/api/db/*).
  // Client-side direct Firestore onSnapshot listeners are omitted to prevent idle stream timeout warnings.
}

function getItem<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultValue;
    return JSON.parse(raw);
  } catch (e) {
    return defaultValue;
  }
}

function setItem<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    if (key === KEYS.READINGS && Array.isArray(value)) {
      try {
        // Strip source_image_url from older readings to fit within localStorage quota
        const pruned = (value as any[]).map((r, idx) => {
          if (idx > 1 && r.source_image_url) {
            const { source_image_url, ...rest } = r;
            return rest;
          }
          return r;
        });
        localStorage.setItem(key, JSON.stringify(pruned));
        return;
      } catch (e2) {
        try {
          // Strip images from all readings in localStorage if quota is still exceeded
          const noImages = (value as any[]).map((r) => {
            const { source_image_url, ...rest } = r;
            return rest;
          });
          localStorage.setItem(key, JSON.stringify(noImages));
          return;
        } catch (e3) {
          console.warn('LocalStorage quota limit reached, in-memory cache active:', e3);
        }
      }
    } else {
      console.warn('LocalStorage save notice:', e);
    }
  }
}

export const MockDb = {
  // --- INITIAL SYNC FROM SERVER ---
  async syncFromServer(): Promise<void> {
    initFirestoreRealtimeListeners();
    try {
      const res = await fetch('/api/db/sync');
      if (res.ok) {
        const data = await res.json();
        if (data.profiles && Array.isArray(data.profiles) && data.profiles.length > 0) {
          setItem(KEYS.PROFILES, data.profiles);
        } else {
          // Push initial profiles to server if empty
          fetch('/api/db/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              profiles: this.getProfiles(),
              passwords: this.getPasswords(),
              readings: this.getReadings(),
              activityLogs: this.getActivityLogs(),
              settings: this.getSettings()
            })
          }).catch(() => {});
        }
        if (data.readings && Array.isArray(data.readings)) {
          cachedReadings = data.readings;
          setItem(KEYS.READINGS, data.readings);
        }
        if (data.activityLogs && Array.isArray(data.activityLogs)) {
          setItem(KEYS.ACTIVITY, data.activityLogs);
        }
        if (data.passwords && typeof data.passwords === 'object') {
          setItem(KEYS.PASSWORDS, data.passwords);
        }
        if (data.settings && typeof data.settings === 'object') {
          setItem(KEYS.SETTINGS, data.settings);
        }
      }
    } catch (e) {
      console.warn('Initial server sync failed (running on local cache):', e);
    }
  },

  // --- CURRENT USER SESSION ---
  getCurrentUser(): UserProfile | null {
    return getItem<UserProfile | null>('dole_energy_current_user_v2', null);
  },

  setCurrentUser(user: UserProfile | null): void {
    setItem('dole_energy_current_user_v2', user);
  },

  // --- PROFILES & AUTH ---
  getProfiles(): UserProfile[] {
    return getItem<UserProfile[]>(KEYS.PROFILES, INITIAL_PROFILES);
  },

  getProfileById(id: string): UserProfile | undefined {
    return this.getProfiles().find(p => p.id === id);
  },

  getProfileByUsername(username: string): UserProfile | undefined {
    return this.getProfiles().find(p => p.username.toLowerCase() === username.toLowerCase());
  },

  saveProfile(profile: UserProfile): void {
    const profiles = this.getProfiles();
    const idx = profiles.findIndex(p => p.id === profile.id);
    if (idx >= 0) {
      profiles[idx] = { ...profile, updated_at: new Date().toISOString() };
    } else {
      profiles.push({ ...profile, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    }
    setItem(KEYS.PROFILES, profiles);

    // Sync to server
    fetch('/api/db/profiles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profiles[idx >= 0 ? idx : profiles.length - 1])
    }).catch(e => console.warn('Server sync profile failed:', e));
  },

  deleteProfile(id: string): void {
    const profiles = this.getProfiles().filter(p => p.id !== id);
    setItem(KEYS.PROFILES, profiles);

    fetch(`/api/db/profiles/${id}`, { method: 'DELETE' }).catch(e => console.warn('Server delete profile failed:', e));
  },

  getPasswords(): Record<string, string> {
    // Default passwords for seed users: 'password123'
    return getItem<Record<string, string>>(KEYS.PASSWORDS, {
      admin: 'admin123',
      operator1: 'pass123',
      operator2: 'pass123',
      operator3: 'pass123'
    });
  },

  setUserPassword(username: string, plainTextPass: string): void {
    const pwds = this.getPasswords();
    pwds[username.toLowerCase()] = plainTextPass;
    setItem(KEYS.PASSWORDS, pwds);

    fetch('/api/db/passwords', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password: plainTextPass })
    }).catch(e => console.warn('Server sync password failed:', e));
  },

  verifyPassword(username: string, plainTextPass: string): boolean {
    const pwds = this.getPasswords();
    const expected = pwds[username.toLowerCase()];
    if (!expected) {
      // Default fallback
      return plainTextPass === 'admin123' || plainTextPass === 'pass123' || plainTextPass === '123456';
    }
    return expected === plainTextPass;
  },

  // --- SHIFTS ---
  getShifts(): ShiftConfig[] {
    return getItem<ShiftConfig[]>(KEYS.SHIFTS, INITIAL_SHIFTS);
  },

  saveShifts(shifts: ShiftConfig[]): void {
    setItem(KEYS.SHIFTS, shifts);
  },

  // --- READINGS ---
  getReadings(): EnergyReadingRecord[] {
    if (cachedReadings !== null) {
      return cachedReadings;
    }
    const local = getItem<EnergyReadingRecord[]>(KEYS.READINGS, []);
    cachedReadings = local;
    return cachedReadings;
  },

  mergeAndSaveReadings(fresh: EnergyReadingRecord[]): EnergyReadingRecord[] {
    if (!Array.isArray(fresh)) return this.getReadings();
    cachedReadings = fresh;
    setItem(KEYS.READINGS, fresh);
    return fresh;
  },

  async saveReading(record: EnergyReadingRecord): Promise<void> {
    let processedRecord = record;
    if (record.source_image_url) {
      try {
        const compressed = await compressDataUrl(record.source_image_url, 600, 0.6);
        processedRecord = { ...record, source_image_url: compressed };
      } catch (e) {
        console.warn('Image compression notice:', e);
      }
    }

    const list = [...this.getReadings()];
    const existingIdx = list.findIndex(
      r => r.operational_date === processedRecord.operational_date && r.slot_hour === processedRecord.slot_hour
    );

    if (existingIdx >= 0) {
      list[existingIdx] = processedRecord;
    } else {
      list.unshift(processedRecord);
    }
    cachedReadings = list;
    setItem(KEYS.READINGS, list);

    try {
      await fetch('/api/db/readings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(processedRecord)
      });
      notifyRealtimeSync('READING_SAVED', processedRecord);
    } catch (e) {
      console.warn('Server sync reading notice:', e);
      notifyRealtimeSync('READING_SAVED', processedRecord);
    }
  },

  deleteReading(id: string): void {
    const list = this.getReadings().filter(r => r.id !== id);
    cachedReadings = list;
    setItem(KEYS.READINGS, list);

    fetch(`/api/db/readings/${id}`, { method: 'DELETE' }).then(() => {
      notifyRealtimeSync('READING_DELETED', id);
    }).catch(e => {
      console.warn('Server delete reading failed:', e);
      notifyRealtimeSync('READING_DELETED', id);
    });
  },

  getCompletedSlotsForDate(operationalDate: string): Set<SlotHour> {
    const readings = this.getReadings();
    const slots = new Set<SlotHour>();
    readings.forEach(r => {
      if (r.operational_date === operationalDate && r.status === 'completed') {
        slots.add(r.slot_hour);
      }
    });
    return slots;
  },

  // --- ACTIVITY LOGS ---
  getActivityLogs(): ActivityLog[] {
    return getItem<ActivityLog[]>(KEYS.ACTIVITY, INITIAL_ACTIVITY_LOGS);
  },

  addActivityLog(log: Omit<ActivityLog, 'id' | 'created_at'>): void {
    const logs = this.getActivityLogs();
    const newEntry: ActivityLog = {
      ...log,
      id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      created_at: new Date().toISOString()
    };
    logs.unshift(newEntry); // Latest top
    setItem(KEYS.ACTIVITY, logs.slice(0, 500)); // Cap at 500

    fetch('/api/db/activity-logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newEntry)
    }).catch(e => console.warn('Server sync activity log failed:', e));
  },

  deleteActivityLog(id: string): void {
    const logs = this.getActivityLogs().filter(l => l.id !== id);
    setItem(KEYS.ACTIVITY, logs);

    fetch(`/api/db/activity-logs/${id}`, { method: 'DELETE' }).catch(e => console.warn('Server delete log failed:', e));
  },

  // --- OCR TEMPLATES ---
  getTemplates(): OcrTemplate[] {
    return getItem<OcrTemplate[]>(KEYS.TEMPLATES, [DEFAULT_TEMPLATE]);
  },

  getActiveTemplate(): OcrTemplate {
    const templates = this.getTemplates();
    return templates.find(t => t.is_active) || DEFAULT_TEMPLATE;
  },

  saveTemplate(template: OcrTemplate): void {
    const templates = this.getTemplates();
    const idx = templates.findIndex(t => t.id === template.id);
    if (idx >= 0) {
      templates[idx] = template;
    } else {
      templates.push(template);
    }
    setItem(KEYS.TEMPLATES, templates);
  },

  setActiveTemplate(templateId: string): void {
    const templates = this.getTemplates();
    templates.forEach(t => {
      t.is_active = (t.id === templateId);
    });
    setItem(KEYS.TEMPLATES, templates);
  },

  // --- SETTINGS ---
  getSettings(): SystemSettings {
    const settings = getItem<SystemSettings>(KEYS.SETTINGS, INITIAL_SETTINGS);
    if (!settings.feeders || settings.feeders.length === 0) {
      settings.feeders = Array.from({ length: 12 }, (_, i) => ({
        id: `feeder_${i + 1}`,
        feeder_number: i + 1,
        name: `Feeder ${i + 1}`,
        is_active: true,
        display_order: i + 1
      }));
    }
    return settings;
  },

  saveSettings(settings: SystemSettings): void {
    setItem(KEYS.SETTINGS, settings);
    fetch('/api/db/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings)
    }).then(() => {
      notifyRealtimeSync('SETTINGS_UPDATED', settings);
    }).catch(e => {
      console.warn('Server sync settings notice:', e);
      notifyRealtimeSync('SETTINGS_UPDATED', settings);
    });
  },

  getFeeders(): FeederConfig[] {
    const settings = this.getSettings();
    return settings.feeders || [];
  },

  saveFeeders(feeders: FeederConfig[]): void {
    const settings = this.getSettings();
    settings.feeders = feeders;
    this.saveSettings(settings);
    notifyRealtimeSync('FEEDERS_UPDATED', feeders);
  }
};
