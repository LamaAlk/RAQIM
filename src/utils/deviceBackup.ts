/**
 * Safety copy of this device's data, taken before an account replaces it
 * (signing in to another account, or a new account starting clean).
 * Kept in its own IndexedDB database so it is never overwritten by the app.
 *
 * Only the newest few are kept: a copy was once taken on every app start while signed in, and they
 * piled up to hundreds of megabytes on a device.
 */
import { AppState } from '../types';
import { CalendarSticker, loadCalendarStickers } from './stickerStorage';

const DB = 'RAQIM_DEVICE_BACKUPS';
const STORE = 'backups';
const KEEP = 5;
const LAST_UID = 'RAQIM_BACKUP_LAST_UID_V1';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Deletes all but the newest KEEP copies. */
export async function pruneDeviceBackups(): Promise<void> {
  try {
    const db = await open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      const req = store.getAllKeys();
      req.onsuccess = () => {
        const keys = (req.result as string[]).slice().sort(); // backup_<time>: oldest first
        for (const key of keys.slice(0, Math.max(0, keys.length - KEEP))) store.delete(key);
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch (err) {
    console.error('Pruning device backups failed', err);
  }
}

/**
 * Takes a copy only when the data on this device is really about to be replaced: a different
 * account than last time, or a new account. Re-opening the app as the same account takes none.
 */
export async function backupDeviceData(state: AppState, reason: string, uid?: string): Promise<void> {
  try {
    if (uid && reason === 'sign-in' && localStorage.getItem(LAST_UID) === uid) return;
    if (uid) localStorage.setItem(LAST_UID, uid);
    const stickers: CalendarSticker[] = await loadCalendarStickers();
    const db = await open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put({ id: `backup_${Date.now()}`, reason, savedAt: Date.now(), state, stickers });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    await pruneDeviceBackups();
  } catch (err) {
    console.error('Device backup failed', err);
  }
}
