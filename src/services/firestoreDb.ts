import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import fs from 'fs';
import path from 'path';

export interface ServerDbStore {
  profiles: any[];
  readings: any[];
  activityLogs: any[];
  passwords: Record<string, string>;
  settings: any;
  shifts: any[];
  templates: any[];
}

const DB_FILE_PATH = path.join(process.cwd(), 'server_db_store.json');

function loadLocalStore(): ServerDbStore {
  try {
    if (fs.existsSync(DB_FILE_PATH)) {
      const raw = fs.readFileSync(DB_FILE_PATH, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (e) {
    // Ignore read error
  }
  return {
    profiles: [],
    readings: [],
    activityLogs: [],
    passwords: {},
    settings: null,
    shifts: [],
    templates: []
  };
}

let memoryStore: ServerDbStore = loadLocalStore();

function saveLocalStore(store: ServerDbStore) {
  memoryStore = store;
  try {
    fs.writeFileSync(DB_FILE_PATH, JSON.stringify(store, null, 2), 'utf-8');
  } catch (e) {
    // Ignore write error
  }
}

let isQuotaExceeded = false;

function handleFirestoreError(method: string, err: any) {
  const isQuota = err?.message?.includes('Quota limit exceeded') || err?.code === 'resource-exhausted';
  const isPermission = err?.message?.includes('PERMISSION_DENIED') || err?.code === 'permission-denied' || err?.code === '7';
  if (isQuota || isPermission) {
    if (!isQuotaExceeded) {
      console.warn(`[Firestore] ${method}: Firebase ${isQuota ? 'quota limit' : 'permission'} notice. Falling back to local disk storage.`);
      isQuotaExceeded = true;
    }
  } else {
    console.warn(`[Firestore] ${method} notice:`, err?.message || err);
  }
}

/**
 * Seed initial data from server_db_store.json or defaults if Firestore is empty
 */
export async function seedFirestoreIfEmpty(): Promise<void> {
  if (isQuotaExceeded) return;
  try {
    const profilesSnap = await getDocs(collection(db, 'profiles'));
    if (!profilesSnap.empty) {
      console.log('Firestore database already contains profiles data. Skipping seed.');
      return;
    }

    console.log('Firestore is empty. Seeding initial data...');
    const initialStore = memoryStore;

    // Seed Profiles
    if (initialStore.profiles && initialStore.profiles.length > 0) {
      for (const p of initialStore.profiles) {
        if (p.id) {
          await setDoc(doc(db, 'profiles', p.id), p);
        }
      }
    }

    // Seed Passwords
    if (initialStore.passwords && typeof initialStore.passwords === 'object') {
      for (const [username, pwd] of Object.entries(initialStore.passwords)) {
        await setDoc(doc(db, 'passwords', username.toLowerCase()), {
          username: username.toLowerCase(),
          password: pwd
        });
      }
    }

    // Seed Readings
    if (initialStore.readings && initialStore.readings.length > 0) {
      for (const r of initialStore.readings) {
        if (r.id) {
          await setDoc(doc(db, 'readings', r.id), r);
        }
      }
    }

    // Seed Activity Logs
    if (initialStore.activityLogs && initialStore.activityLogs.length > 0) {
      for (const log of initialStore.activityLogs) {
        if (log.id) {
          await setDoc(doc(db, 'activityLogs', log.id), log);
        }
      }
    }

    // Seed Settings
    if (initialStore.settings) {
      await setDoc(doc(db, 'settings', 'system_settings'), initialStore.settings);
    }

    console.log('Firestore initial seeding completed successfully.');
  } catch (err) {
    handleFirestoreError('seedFirestoreIfEmpty', err);
  }
}

// --- PROFILES ---
export async function fsGetProfiles(): Promise<any[]> {
  if (isQuotaExceeded) return memoryStore.profiles || [];
  try {
    const snap = await getDocs(collection(db, 'profiles'));
    const profiles: any[] = [];
    snap.forEach(d => profiles.push(d.data()));
    memoryStore.profiles = profiles;
    saveLocalStore(memoryStore);
    return profiles;
  } catch (e) {
    handleFirestoreError('fsGetProfiles', e);
    return memoryStore.profiles || [];
  }
}

export async function fsSaveProfile(profile: any): Promise<void> {
  if (!profile || !profile.id) return;
  const list = memoryStore.profiles ? [...memoryStore.profiles] : [];
  const idx = list.findIndex(p => p.id === profile.id);
  if (idx >= 0) list[idx] = profile;
  else list.push(profile);
  memoryStore.profiles = list;
  saveLocalStore(memoryStore);

  if (isQuotaExceeded) return;
  try {
    await setDoc(doc(db, 'profiles', profile.id), profile);
  } catch (e) {
    handleFirestoreError('fsSaveProfile', e);
  }
}

export async function fsDeleteProfile(id: string): Promise<void> {
  if (!id) return;
  memoryStore.profiles = (memoryStore.profiles || []).filter(p => p.id !== id);
  saveLocalStore(memoryStore);

  if (isQuotaExceeded) return;
  try {
    await deleteDoc(doc(db, 'profiles', id));
  } catch (e) {
    handleFirestoreError('fsDeleteProfile', e);
  }
}

// --- PASSWORDS ---
export async function fsGetPasswords(): Promise<Record<string, string>> {
  if (isQuotaExceeded) return memoryStore.passwords || {};
  try {
    const snap = await getDocs(collection(db, 'passwords'));
    const pwds: Record<string, string> = {};
    snap.forEach(d => {
      const data = d.data();
      if (data.username && data.password) {
        pwds[data.username.toLowerCase()] = data.password;
      }
    });
    memoryStore.passwords = pwds;
    saveLocalStore(memoryStore);
    return pwds;
  } catch (e) {
    handleFirestoreError('fsGetPasswords', e);
    return memoryStore.passwords || {};
  }
}

export async function fsSavePassword(username: string, password: string): Promise<void> {
  if (!username) return;
  const uname = username.toLowerCase();
  memoryStore.passwords = { ...(memoryStore.passwords || {}), [uname]: password };
  saveLocalStore(memoryStore);

  if (isQuotaExceeded) return;
  try {
    await setDoc(doc(db, 'passwords', uname), { username: uname, password });
  } catch (e) {
    handleFirestoreError('fsSavePassword', e);
  }
}

function sanitizeReadingForFirestore(record: any): any {
  if (!record) return record;
  const clean = { ...record };
  if (clean.source_image_url && typeof clean.source_image_url === 'string' && clean.source_image_url.length > 200000) {
    clean.source_image_url = clean.source_image_url.substring(0, 50000);
  }
  return clean;
}

function mergeServerReadings(local: any[] = [], incoming: any[] = []): any[] {
  const map = new Map<string, any>();
  
  (local || []).forEach(r => {
    if (r && (r.id || r.operational_date)) {
      const key = r.id || `${r.operational_date}_${r.slot_hour}`;
      map.set(key, r);
    }
  });

  (incoming || []).forEach(r => {
    if (r && (r.id || r.operational_date)) {
      const key = r.id || `${r.operational_date}_${r.slot_hour}`;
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

// --- READINGS ---
export async function fsGetReadings(): Promise<any[]> {
  try {
    if (!isQuotaExceeded) {
      try {
        const snap = await getDocs(collection(db, 'readings'));
        const firestoreReadings: any[] = [];
        snap.forEach(d => firestoreReadings.push(d.data()));
        firestoreReadings.sort((a, b) => {
          const timeA = a.submitted_at ? new Date(a.submitted_at).getTime() : 0;
          const timeB = b.submitted_at ? new Date(b.submitted_at).getTime() : 0;
          if (timeA && timeB && timeA !== timeB) return timeB - timeA;
          const dateComp = (b.operational_date || '').localeCompare(a.operational_date || '');
          if (dateComp !== 0) return dateComp;
          return (b.slot_hour || '').localeCompare(a.slot_hour || '');
        });
        memoryStore.readings = firestoreReadings;
        saveLocalStore(memoryStore);
        return firestoreReadings;
      } catch (e) {
        handleFirestoreError('fsGetReadings', e);
      }
    }
    return memoryStore.readings || [];
  } catch (e) {
    handleFirestoreError('fsGetReadings', e);
    return memoryStore.readings || [];
  }
}

export async function fsSaveReading(record: any): Promise<void> {
  if (!record || !record.id) return;
  const list = memoryStore.readings ? [...memoryStore.readings] : [];
  const idx = list.findIndex(r => r.id === record.id || (r.operational_date === record.operational_date && r.slot_hour === record.slot_hour));
  if (idx >= 0) list[idx] = record;
  else list.unshift(record);
  memoryStore.readings = list;
  saveLocalStore(memoryStore);

  if (isQuotaExceeded) return;
  try {
    await setDoc(doc(db, 'readings', record.id), sanitizeReadingForFirestore(record));
  } catch (e) {
    handleFirestoreError('fsSaveReading', e);
  }
}

export async function fsDeleteReading(id: string): Promise<void> {
  if (!id) return;
  memoryStore.readings = (memoryStore.readings || []).filter(r => r.id !== id);
  saveLocalStore(memoryStore);

  if (isQuotaExceeded) return;
  try {
    await deleteDoc(doc(db, 'readings', id));
  } catch (e) {
    handleFirestoreError('fsDeleteReading', e);
  }
}

// --- ACTIVITY LOGS ---
export async function fsGetActivityLogs(): Promise<any[]> {
  if (isQuotaExceeded) return memoryStore.activityLogs || [];
  try {
    const snap = await getDocs(collection(db, 'activityLogs'));
    const logs: any[] = [];
    snap.forEach(d => logs.push(d.data()));
    logs.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    memoryStore.activityLogs = logs;
    saveLocalStore(memoryStore);
    return logs;
  } catch (e) {
    handleFirestoreError('fsGetActivityLogs', e);
    return memoryStore.activityLogs || [];
  }
}

export async function fsSaveActivityLog(log: any): Promise<void> {
  if (!log || !log.id) return;
  const list = memoryStore.activityLogs ? [...memoryStore.activityLogs] : [];
  list.unshift(log);
  memoryStore.activityLogs = list;
  saveLocalStore(memoryStore);

  if (isQuotaExceeded) return;
  try {
    await setDoc(doc(db, 'activityLogs', log.id), log);
  } catch (e) {
    handleFirestoreError('fsSaveActivityLog', e);
  }
}

export async function fsDeleteActivityLog(id: string): Promise<void> {
  if (!id) return;
  memoryStore.activityLogs = (memoryStore.activityLogs || []).filter(l => l.id !== id);
  saveLocalStore(memoryStore);

  if (isQuotaExceeded) return;
  try {
    await deleteDoc(doc(db, 'activityLogs', id));
  } catch (e) {
    handleFirestoreError('fsDeleteActivityLog', e);
  }
}

// --- SETTINGS ---
export async function fsGetSettings(): Promise<any> {
  if (isQuotaExceeded) return memoryStore.settings;
  try {
    const snap = await getDoc(doc(db, 'settings', 'system_settings'));
    if (snap.exists()) {
      memoryStore.settings = snap.data();
      saveLocalStore(memoryStore);
      return memoryStore.settings;
    }
  } catch (e) {
    handleFirestoreError('fsGetSettings', e);
  }
  return memoryStore.settings;
}

export async function fsSaveSettings(settings: any): Promise<void> {
  if (!settings) return;
  memoryStore.settings = settings;
  saveLocalStore(memoryStore);

  if (isQuotaExceeded) return;
  try {
    await setDoc(doc(db, 'settings', 'system_settings'), settings);
  } catch (e) {
    handleFirestoreError('fsSaveSettings', e);
  }
}

// --- FULL STORE SYNC ---
export async function fsGetFullStore(): Promise<ServerDbStore> {
  const [profiles, passwords, readings, activityLogs, settings] = await Promise.all([
    fsGetProfiles(),
    fsGetPasswords(),
    fsGetReadings(),
    fsGetActivityLogs(),
    fsGetSettings()
  ]);

  return {
    profiles,
    passwords,
    readings,
    activityLogs,
    settings,
    shifts: [],
    templates: []
  };
}
