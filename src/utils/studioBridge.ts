/**
 * The bridge between «استديو مسطور» (the external studio: public/sahifa/mas6or.html) and مسطور.
 * Whatever the studio sends (a camera shot, a material read from PBR maps) is kept in this browser's
 * IndexedDB «aan-studio» / «out» — the same origin as the app — and appears in the materials folder
 * under «من الاستديو». A BroadcastChannel tells an open app the moment something new arrives.
 */
export type StudioItem = { id: string; label: string; url: string; kind: 'shot' | 'material'; ts: number };

const DB = 'aan-studio';
const STORE = 'out';
export const STUDIO_CHANNEL = 'aan-studio';
export const STUDIO_URL = './sahifa/mas6or.html';

const open = () =>
  new Promise<IDBDatabase>((res, rej) => {
    const q = indexedDB.open(DB, 1);
    q.onupgradeneeded = () => {
      if (!q.result.objectStoreNames.contains(STORE)) q.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });

const cache = new Map<string, StudioItem>();

/** Everything the studio has sent, newest first (also fills the lookup used when a swatch is dropped). */
export async function listStudio(): Promise<StudioItem[]> {
  try {
    const db = await open();
    const all = await new Promise<StudioItem[]>((res) => {
      const q = db.transaction(STORE).objectStore(STORE).getAll();
      q.onsuccess = () => res((q.result as StudioItem[]) || []);
      q.onerror = () => res([]);
    });
    all.sort((a, b) => b.ts - a.ts);
    cache.clear();
    for (const it of all) cache.set('studio:' + it.id, it);
    return all;
  } catch {
    return [];
  }
}

export async function removeStudio(id: string): Promise<void> {
  try {
    const db = await open();
    await new Promise<void>((res) => {
      const t = db.transaction(STORE, 'readwrite');
      t.objectStore(STORE).delete(id);
      t.oncomplete = () => res();
      t.onerror = () => res();
    });
    cache.delete('studio:' + id);
  } catch {
    /* nothing kept */
  }
}

/** A dropped swatch id «studio:…» → its picture. */
export const studioCoverById = (id?: string) => {
  const it = id ? cache.get(id) : undefined;
  return it ? { id, label: it.label, url: it.url } : undefined;
};

/** Call back whenever the studio sends something. */
export function onStudio(cb: () => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  const ch = new BroadcastChannel(STUDIO_CHANNEL);
  ch.onmessage = () => cb();
  return () => ch.close();
}
