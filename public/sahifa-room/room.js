// غرفة بليندر — the BlenderKit «Room Interior» scene (by Zoro.D.Uchiha) with only the room, the desk, the cabinet above
// it, the window and the lights kept, and its Cycles lighting translated to three.js.
//
// What the Blender scene lights with, and what each became here (Blender Z-up → three Y-up: x, z, −y):
//  · World: a flat grey 0.051, strength 1          → background and environment of that same grey
//  · Ten ceiling downlights, emission 1000 on a    → ten downward SpotLights, intensity 1000 × 0.00576 = 5.76,
//    0.00576 m² disc facing straight down            all casting shadows
//  · A cove LED strip all round the tray ceiling,  → four RectAreaLights of the strip's length × 0.035 m, intensity
//    emission 700, facing into the room              700, facing the same way as the strip
//  · View transform ACES 2.0, exposure 0           → ACES filmic tone mapping (three's only ACES), exposure 1
//  · Camera: 20 mm lens on a 36 mm sensor          → 84° across the wider side of the window
// The materials are the scene's own (oak, painted wall, floor tiles, curtains, glass) exported as glTF; the normal
// maps Blender fed through bump nodes are added back by hand.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

RectAreaLightUniformsLib.init();
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const WORLD = .05088;   // Blender world colour (linear)
const scene = new THREE.Scene();
scene.background = new THREE.Color().setRGB(WORLD, WORLD, WORLD, THREE.LinearSRGBColorSpace);
// the world: a uniform grey all round, lighting the room as Blender's world does
{
  const worldScene = new THREE.Scene();
  worldScene.background = scene.background.clone();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(worldScene).texture;
  pm.dispose();
}

const B = (x, y, z) => new THREE.Vector3(x, z, -y);   // a Blender point in three's frame

// ten downlights: each a 0.00576 m² disc of emission 1000 at z 3.989, facing down
const DISC_AREA = .00576;
[[-3.34, 3.74], [-3.34, 1.72], [-3.34, -.29], [-3.34, -2.3], [1.85, 3.74], [.92, 4.58], [-2.15, 4.58], [1.85, 1.73], [1.85, -.28], [1.85, -2.29]]
  .forEach(([x, y], i) => {
    const s = new THREE.SpotLight(0xffffff, 1000 * DISC_AREA, 0, 1.5, 1, 2);
    s.position.copy(B(x, y, 3.985));
    s.target.position.copy(B(x, y, 0));
    s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024);
    s.shadow.bias = -.0004; s.shadow.normalBias = .02; s.shadow.radius = 4;
    s.shadow.camera.near = .05; s.shadow.camera.far = 12;
    scene.add(s, s.target);
  });

// the cove strip: four sides of the tray ceiling at z 4.13, 3.5 cm tall, emission 700, facing into the room
const cove = [
  { at: B(-.71, 4.63, 4.13), len: 5.36, face: B(0, -1, 0) },
  { at: B(-.71, -3.32, 4.13), len: 5.36, face: B(0, 1, 0) },
  { at: B(1.97, .66, 4.13), len: 7.95, face: B(-1, 0, 0) },
  { at: B(-3.39, .66, 4.13), len: 7.95, face: B(1, 0, 0) },
];
for (const c of cove) {
  const l = new THREE.RectAreaLight(0xffffff, 700, c.len, .035);
  l.position.copy(c.at);
  l.lookAt(c.at.clone().add(c.face));
  scene.add(l);
}

// camera: Blender's, 20 mm on a 36 mm sensor (84° on the wider side)
const camera = new THREE.PerspectiveCamera(60, 1, .05, 100);
camera.position.set(-3.068, 2.317, -4.84);
const controls = new OrbitControls(camera, canvas);
controls.target.set(-1.622, 2.158, -2.216);
controls.enableDamping = true;
controls.update();

function resize() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const half = Math.atan(18 / 20);   // half the angle across the wider side
  camera.fov = THREE.MathUtils.radToDeg(2 * (w >= h ? Math.atan(Math.tan(half) / camera.aspect) : half));
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);
resize();

// the room
const tl = new THREE.TextureLoader();
const normalFor = { 'Plain White Painted Wall': 'wall-normal.jpg', 'Polished Oak Wood': 'wood-normal.jpg' };
new GLTFLoader().load('./room_interior.glb', (gltf) => {
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    for (const m of [].concat(o.material)) {
      const n = normalFor[m.name];
      if (n && m.map && !m.normalMap) {
        const t = tl.load(`./tex/${n}`);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.channel = m.map.channel; t.repeat.copy(m.map.repeat); t.offset.copy(m.map.offset); t.rotation = m.map.rotation;
        t.anisotropy = renderer.capabilities.getMaxAnisotropy();
        m.normalMap = t; m.needsUpdate = true;
      }
      if (m.map) m.map.anisotropy = renderer.capabilities.getMaxAnisotropy();
      if (m.name === 'Gray Floor Tile') {   // the floor without colour: no tile picture, a plain neutral grey
        m.map = null; m.normalMap = null; m.color.setRGB(.42, .42, .42, THREE.LinearSRGBColorSpace); m.roughness = .55; m.needsUpdate = true;
      }
      if (m.name === 'Glass' || m.name.startsWith('Ccl Net')) o.castShadow = false;   // light passes the glass and the net
    }
  });
  scene.add(gltf.scene);
  document.getElementById('loading').classList.add('done');
});

renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
window.__room = { scene, camera, controls, renderer };
