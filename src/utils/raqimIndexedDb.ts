import {
  AppState,
  CustomDuaItem,
  ProjectPlan,
  StickerCategory,
} from '../types';
import { LibraryDhikrItem, LibraryVerseItem } from '../data/libraryData';

export type RaqimPhotoCategory = 'background' | 'frame' | 'sticker';

export interface SyncedPhotoAsset {
  id: string;
  name: string;
  category: RaqimPhotoCategory;
  stickerCategory?: StickerCategory;
  dataUrl: string;
  mimeType: string;
  addedAt: number;
}

export interface RaqimSyncedDatasetBundle {
  duas: CustomDuaItem[];
  dhikr: LibraryDhikrItem[];
  verses: LibraryVerseItem[];
  projects: ProjectPlan[];
  photos: SyncedPhotoAsset[];
  customState: Partial<AppState> | null;
}

const DB_NAME = 'raqim_data_v1';
const DB_VERSION = 1;
const STORE_DATASETS = 'datasets';
const STORE_PHOTOS = 'photos';

export type DatasetKey = 'duas' | 'dhikr' | 'verses' | 'projects' | 'customState' | 'studioSky';

function openRaqimDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_DATASETS)) {
        db.createObjectStore(STORE_DATASETS, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
        db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open raqim_data_v1'));
  });
}

export async function saveRaqimDataset<T>(key: DatasetKey, value: T): Promise<void> {
  const db = await openRaqimDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_DATASETS, 'readwrite');
    tx.objectStore(STORE_DATASETS).put({ key, value, updatedAt: Date.now() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getRaqimDataset<T>(key: DatasetKey): Promise<T | null> {
  try {
    const db = await openRaqimDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(STORE_DATASETS, 'readonly');
      const req = tx.objectStore(STORE_DATASETS).get(key);
      req.onsuccess = () => {
        const rec = req.result as { key: string; value: T } | undefined;
        resolve(rec ? rec.value : null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function getSyncedPhotos(): Promise<SyncedPhotoAsset[]> {
  try {
    const db = await openRaqimDb();
    return await new Promise<SyncedPhotoAsset[]>((resolve, reject) => {
      const tx = db.transaction(STORE_PHOTOS, 'readonly');
      const req = tx.objectStore(STORE_PHOTOS).getAll();
      req.onsuccess = () => {
        const rows = (req.result as SyncedPhotoAsset[]) || [];
        rows.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function loadRaqimSyncedData(): Promise<RaqimSyncedDatasetBundle> {
  const [duas, dhikr, verses, projects, customState, photos] = await Promise.all([
    getRaqimDataset<CustomDuaItem[]>('duas'),
    getRaqimDataset<LibraryDhikrItem[]>('dhikr'),
    getRaqimDataset<LibraryVerseItem[]>('verses'),
    getRaqimDataset<ProjectPlan[]>('projects'),
    getRaqimDataset<Partial<AppState>>('customState'),
    getSyncedPhotos(),
  ]);

  return {
    duas: Array.isArray(duas) ? duas : [],
    dhikr: Array.isArray(dhikr) ? dhikr : [],
    verses: Array.isArray(verses) ? verses : [],
    projects: Array.isArray(projects) ? projects : [],
    photos: Array.isArray(photos) ? photos : [],
    customState: customState && typeof customState === 'object' ? customState : null,
  };
}

export interface DataImportSummary {
  filesProcessed: number;
  duasAdded: number;
  dhikrAdded: number;
  versesAdded: number;
  projectsAdded: number;
  stateMerged: boolean;
  bundle: RaqimSyncedDatasetBundle;
}
