// صحيفة — the desk scene, built directly in three.js (one library, no other engine).
// Units are metres. The scene draws only when something changes (the camera moves or a texture arrives).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { setMaxAnisotropy } from './materials.js';
import { room } from './models/room.js';
import { table, TOP_Y } from './models/table.js';
import { notebook } from './models/notebook.js';
import { calendar } from './models/calendar.js';
import { lamp } from './models/lamp.js';
import { stationery } from './models/stationery.js';
import { addedBooks } from './added.js';
import { bookShelf } from './shelf.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));   // past 2× the eye sees no difference
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.AgXToneMapping;   // the same film response as her book viewers
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d0a08);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.22;   // enough reflected room light for leather, metal and paper to read as materials
pmrem.dispose();

// daylight from outside the right window: the wall around it shadows the room and the window's shape falls on the
// desk; it comes in low, so the shadows run long and stay faint
const key = new THREE.SpotLight(0xfff1e2, 45, 8, Math.PI / 7, .8, 2);
key.position.set(3.2, 2.05, -.3);
key.target.position.set(-.15, TOP_Y, -.05);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.bias = -.0004; key.shadow.normalBias = .003; key.shadow.radius = 6;
Object.assign(key.shadow.camera, { near: .3, far: 6 });   // near enough that the right wall itself casts (only the window lets light in)
// a faint cool fill from the window, no shadow, so the dark parts keep their shape
const sun = new THREE.DirectionalLight(0xdfe6f2, .14);
sun.position.set(-1.4, 2.6, 1.6);
sun.target.position.set(0, TOP_Y, 0);
scene.add(key, key.target, sun, sun.target, new THREE.HemisphereLight(0xeee8e0, 0x1a1510, 0.06));

scene.add(room(), table(), notebook(), calendar(), lamp(), stationery());

// camera: a little above and in front of the desk, looking down at it
const camera = new THREE.PerspectiveCamera(38, 1, .05, 30);
camera.position.set(0, 1.55, 1.05);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, TOP_Y, .02);
controls.enableDamping = true; controls.dampingFactor = .08;
controls.minDistance = .35; controls.maxDistance = 2.6;
controls.minPolarAngle = .05; controls.maxPolarAngle = 1.55;
controls.minAzimuthAngle = -1.1; controls.maxAzimuthAngle = 1.1;
controls.update();

// keys: 1 from above, 2 the desk, 3 the board
const VIEWS = {
  1: [new THREE.Vector3(0, 2.05, .03), new THREE.Vector3(0, TOP_Y, .02)],
  2: [new THREE.Vector3(0, 1.55, 1.05), new THREE.Vector3(0, TOP_Y, .02)],
  3: [new THREE.Vector3(0, 1.4, 1.0), new THREE.Vector3(0, 1.4, -.5)],
};
let glide = null;
function glideTo(position, target) {
  glide = { from: [camera.position.clone(), controls.target.clone()], to: [position, target], t: 0 };
  wake();
}
addEventListener('keydown', (e) => { const v = VIEWS[e.key]; if (v) glideTo(...v); });

// draw on demand
let frame = 0;
function wake() { if (!frame) frame = requestAnimationFrame(draw); }
let last = performance.now();
function draw(now) {
  frame = 0;
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  let moving = false;
  if (glide) {
    glide.t = Math.min(1, glide.t + dt / .8);
    const k = glide.t * glide.t * (3 - 2 * glide.t);
    camera.position.lerpVectors(glide.from[0], glide.to[0], k);
    controls.target.lerpVectors(glide.from[1], glide.to[1], k);
    if (glide.t >= 1) glide = null; else moving = true;
  }
  if (controls.update(dt)) moving = true;
  if (shelf.update(dt)) moving = true;
  // never under the desk: the eye stays above its surface
  if (camera.position.y < TOP_Y + .06) { camera.position.y = TOP_Y + .06; camera.lookAt(controls.target); }
  renderer.render(scene, camera);
  if (moving) wake();
}
controls.addEventListener('change', wake);
THREE.DefaultLoadingManager.onLoad = () => { wake(); document.getElementById('loading').classList.add('done'); };
THREE.DefaultLoadingManager.onProgress = wake;

function resize() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  wake();
}
addedBooks(scene, wake);
let shelf = { update: () => false };
bookShelf({ scene, camera, canvas, glideTo, wake, anisotropy: renderer.capabilities.getMaxAnisotropy() }).then((sh) => { shelf = sh; window.__sahifa.shelf = sh; wake(); });   // books sent from «مولّد الأغلفة بالمسارات»
new ResizeObserver(resize).observe(canvas);
resize();

// the page's text is drawn into canvases: draw again once the fonts have arrived
document.fonts?.ready.then(() => {
  scene.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) if (m.map?.isCanvasTexture) m.map.userData.redraw?.();
  });
  wake();
});

// free the GPU when the page goes away
addEventListener('pagehide', () => {
  scene.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); }
    if (o.isLight) o.shadow?.dispose();
  });
  scene.environment?.dispose();
  renderer.dispose();
});

window.__sahifa = { scene, camera, controls, renderer, wake, shelf };
