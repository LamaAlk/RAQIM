/**
 * Safety copy of this device's data, taken before an account replaces it
 * (signing in to another account, or a new account starting clean).
 * Kept in its own IndexedDB database so it is never overwritten by the app.
 */
import { AppState } from '../types';
import { CalendarSticker, loadCalendarStickers } from './stickerStorage';

const DB = 'RAQIM_DEVICE_BACKUPS';
const STORE = 'backups';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function backupDeviceData(state: AppState, reason: string): Promise<void> {
  try {
    const stickers: CalendarSticker[] = await loadCalendarStickers();
    const db = await open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put({ id: `backup_${Date.now()}`, reason, savedAt: Date.now(), state, stickers });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.error('Device backup failed', err);
  }
}
