import * as THREE from 'three';

/** The frame of the desk scene: the camera may tilt and move as it likes, but what it sees stays
 *  inside these bounds. Nothing above the top of the board, and only a sliver past either side of
 *  the desk. All values are world units. */
export type ViewLimits = {
 /** Highest visible point on the wall (the top of the board frame). */
 top: number;
 /** Front faces of the board and of the wall; rays are tested against both. */
 planes: number[];
 /** The desk top, its left and right edges, and how much of the corner may show. */
 deskY: number;
 minX: number;
 maxX: number;
 margin: number;
};

const corners = [[-1, 1], [0, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]] as const;
const ray = new THREE.Vector3(), eye = new THREE.Vector3();

/** Where one viewport ray first lands: the desk plane or the wall planes, whichever is nearer. */
function landing(camera: THREE.PerspectiveCamera, nx: number, ny: number, limits: ViewLimits) {
 eye.copy(camera.position);
 ray.set(nx, ny, .5).unproject(camera).sub(eye).normalize();
 let t = Infinity;
 if (ray.y < -1e-6) t = Math.min(t, (limits.deskY - eye.y) / ray.y);
 for (const z of limits.planes) if (ray.z < -1e-6) t = Math.min(t, (z - eye.z) / ray.z);
 if (!Number.isFinite(t) || t <= 0) return null;
 return eye.clone().addScaledVector(ray, t);
}

function overflow(camera: THREE.PerspectiveCamera, limits: ViewLimits) {
 camera.updateMatrixWorld(true);
 camera.updateProjectionMatrix();
 let top = 0, left = 0, right = 0;
 for (const [nx, ny] of corners) {
  const p = landing(camera, nx, ny, limits);
  if (!p) { if (ny > 0) top = Infinity; continue; }
  top = Math.max(top, p.y - limits.top);
  left = Math.max(left, limits.minX - limits.margin - p.x);
  right = Math.max(right, p.x - limits.maxX - limits.margin);
 }
 return { top, left, right };
}

/** Pulls the camera back inside the frame: first narrows the lens if both sides overflow, then
 *  slides sideways, then tips the view down until the wall above the board is out of sight.
 *  Returns true when it changed anything. */
export function keepInsideView(camera: THREE.PerspectiveCamera, limits: ViewLimits) {
 let changed = false;
 let o = overflow(camera, limits);
 if (o.left > 1e-4 && o.right > 1e-4) {
  const wide = camera.fov;
  let lo = 2, hi = wide;
  for (let i = 0; i < 18; i++) {
   camera.fov = (lo + hi) / 2;
   const s = overflow(camera, limits);
   if (s.left > 1e-4 && s.right > 1e-4) hi = camera.fov; else lo = camera.fov;
  }
  camera.fov = lo; changed = true;
  o = overflow(camera, limits);
 }
 const shift = o.left > 1e-4 ? o.left : o.right > 1e-4 ? -o.right : 0;
 if (shift) {
  const x0 = camera.position.x;
  let lo = 0, hi = 1;
  for (let i = 0; i < 18; i++) {
   const k = (lo + hi) / 2;
   camera.position.x = x0 + shift * k * 1.5;
   const s = overflow(camera, limits);
   if ((shift > 0 ? s.left : s.right) > 1e-4) lo = k; else hi = k;
  }
  camera.position.x = x0 + shift * hi * 1.5; changed = true;
  o = overflow(camera, limits);
 }
 if (o.top > 1e-4) {
  const start = camera.quaternion.clone();
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(start);
  right.y = 0;
  if (right.lengthSq() < 1e-8) right.set(1, 0, 0);
  right.normalize();
  const tip = new THREE.Quaternion();
  let lo = 0, hi = Math.PI / 2;
  for (let i = 0; i < 20; i++) {
   const a = (lo + hi) / 2;
   camera.quaternion.copy(tip.setFromAxisAngle(right, -a).multiply(start));
   if (overflow(camera, limits).top > 1e-4) lo = a; else hi = a;
  }
  camera.quaternion.copy(tip.setFromAxisAngle(right, -hi).multiply(start));
  changed = true;
 }
 camera.updateMatrixWorld(true);
 camera.updateProjectionMatrix();
 return changed;
}
