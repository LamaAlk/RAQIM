// What other tools add to the desk. «مولّد الأغلفة بالمسارات» (masarat.html) sends a whole book as a .glb over
// a BroadcastChannel named 'sahifa-three'; the book lands on the desk and is kept on this device (IndexedDB),
// so it is there again next time.
//   tool → { type: 'sahifa:add-book', name, glb: ArrayBuffer }     page → { type: 'sahifa:added', name }
//   page on start → { type: 'sahifa:ready' }
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TOP_Y } from './models/table.js';

const DB = 'sahifa-three', STORE = 'books';
const db = () => new Promise((res, rej) => {
  const q = indexedDB.open(DB, 1);
  q.onupgradeneeded = () => q.result.createObjectStore(STORE, { autoIncrement: true });
  q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
});
async function keep(item) {
  const d = await db();
  return new Promise((res, rej) => { const t = d.transaction(STORE, 'readwrite'); t.objectStore(STORE).add(item); t.oncomplete = res; t.onerror = () => rej(t.error); });
}
async function kept() {
  const d = await db();
  return new Promise((res) => { const q = d.transaction(STORE).objectStore(STORE).getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => res([]); });
}

// spots along the back of the desk, one per added book
const SPOTS = [[-.22, -.24], [.1, -.25], [.38, -.24], [-.05, -.26]];

export function addedBooks(scene, wake) {
  const shelf = new THREE.Group();
  shelf.name = 'added-books';
  scene.add(shelf);
  const loader = new GLTFLoader();

  const place = async (glb) => {
    const gltf = await loader.parseAsync(glb, '');
    const book = gltf.scene;
    book.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
    const box = new THREE.Box3().setFromObject(book), size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
    const holder = new THREE.Group();
    book.position.sub(new THREE.Vector3(centre.x, box.min.y, centre.z));   // stands on its own base, centred
    holder.add(book);
    const [x, z] = SPOTS[shelf.children.length % SPOTS.length];
    holder.position.set(x, TOP_Y, z);
    holder.rotation.y = (shelf.children.length % 2 ? -1 : 1) * .12;
    holder.userData.size = size.toArray();
    shelf.add(holder);
    wake();
  };

  kept().then(async (items) => { for (const it of items) await place(it.glb).catch((e) => console.warn('[صحيفة] كتاب محفوظ', e)); });

  const channel = new BroadcastChannel('sahifa-three');
  channel.onmessage = async (e) => {
    const d = e.data;
    if (d?.type !== 'sahifa:add-book' || !(d.glb instanceof ArrayBuffer)) return;
    try {
      await place(d.glb.slice(0));
      await keep({ name: d.name || 'كتاب', glb: d.glb, at: Date.now() });
      channel.postMessage({ type: 'sahifa:added', name: d.name });
    } catch (err) { console.warn('[صحيفة] ما انضاف الكتاب', err); }
  };
  channel.postMessage({ type: 'sahifa:ready' });
  addEventListener('pagehide', () => channel.close());
}
