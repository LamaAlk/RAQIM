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
import { travelersNotebooks } from './models/travelers.js';
import { addedBooks } from './added.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));   // past 2× the eye sees no difference
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1b1510);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.22;
pmrem.dispose();

// window light from the front left: the one soft shadow of the room
const sun = new THREE.DirectionalLight(0xfff2e0, 2.0);
sun.position.set(-1.4, 2.6, 1.6);
sun.target.position.set(0, TOP_Y, 0);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -1.1, right: 1.1, top: 1.1, bottom: -1.1, near: .5, far: 6 });
sun.shadow.bias = -.0002; sun.shadow.normalBias = .02; sun.shadow.radius = 4;
scene.add(sun, sun.target, new THREE.HemisphereLight(0xf3e6d2, 0x2a1d14, 0.14));

scene.add(room(), table(), notebook(), calendar(), lamp(), travelersNotebooks(), stationery());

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
addEventListener('keydown', (e) => {
  const v = VIEWS[e.key]; if (!v) return;
  glide = { from: [camera.position.clone(), controls.target.clone()], to: v, t: 0 };
  wake();
});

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
addedBooks(scene, wake);   // books sent from «مولّد الأغلفة بالمسارات»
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

window.__sahifa = { scene, camera, controls, renderer, wake };
