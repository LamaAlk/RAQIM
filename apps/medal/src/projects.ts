// «مشاريعي»: one IndexedDB on the site, shared by the start screen (mawalid.html) and both generators.
// A project = { id, kind: 'book' | 'medal', name, updated, thumb, data }.
export type ProjectKind = 'book' | 'medal';
export interface StoredProject<T = unknown> {
  id: string;
  kind: ProjectKind;
  name: string;
  updated: number;
  thumb: string | null;
  data: T;
}

const DB = 'mawalid';
const STORE = 'projects';

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const q = indexedDB.open(DB, 1);
    q.onupgradeneeded = () => {
      if (!q.result.objectStoreNames.contains(STORE)) q.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}

export async function getProject<T>(id: string): Promise<StoredProject<T> | null> {
  const d = await open();
  return new Promise((res) => {
    const q = d.transaction(STORE).objectStore(STORE).get(id);
    q.onsuccess = () => res((q.result as StoredProject<T>) ?? null);
    q.onerror = () => res(null);
  });
}

export async function putProject(p: StoredProject): Promise<void> {
  const d = await open();
  await new Promise<void>((res, rej) => {
    const t = d.transaction(STORE, 'readwrite');
    t.objectStore(STORE).put(p);
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
  });
}

export const newProjectId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// the start screen, next to this app's folder
export const startScreenUrl = () => new URL('../mawalid.html', window.location.href.split('?')[0].replace(/[^/]*$/, '')).href;
