// غرفة بليندر — the BlenderKit «Room Interior» scene (by Zoro.D.Uchiha) with only the room, the desk, the cabinet above
// it, the window and the lights kept, and its Cycles lighting translated to three.js.
//
// What the Blender scene lights with, and what each became here (Blender Z-up → three Y-up: x, z, −y):
//  · World: a flat grey 0.051, strength 1          → background and a uniform ambient of the same radiance
//  · Ten round ceiling downlights, emission 1000   → ten downward SpotLights; intensity = radiance × disc area
//    (white, on a ~10 cm disc)                       (a Lambertian disc throws light like a wide cone with soft edge);
//                                                    the two over the desk cast shadows
//  · A cove LED strip all round the tray ceiling,  → four RectAreaLights the strip's length and height, turned up
//    emission 700 (white, 3.5 cm tall)               into the cove, so the ceiling takes the glow as in Cycles
//  · Cycles paths: 12 bounces, diffuse 4           → a one-bounce light probe: the lit room is captured from its
//                                                    middle into a cube map, twice, and used as the environment
//  · View transform ACES 2.0, exposure 0           → ACES filmic tone mapping, exposure 1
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
const ambient = new THREE.AmbientLight(new THREE.Color().setRGB(1, 1, 1), WORLD * Math.PI);
scene.add(ambient);

const B = (x, y, z) => new THREE.Vector3(x, z, -y);   // a Blender point in three's frame

// ten downlights: disc of emission 1000 at the ceiling (z 4.0), radius ≈ 5 cm
const DISC_AREA = Math.PI * .05 * .05;
[[-3.34, 3.74], [-3.34, 1.72], [-3.34, -.29], [-3.34, -2.3], [1.85, 3.74], [.92, 4.58], [-2.15, 4.58], [1.85, 1.73], [1.85, -.28], [1.85, -2.29]]
  .forEach(([x, y], i) => {
    const s = new THREE.SpotLight(0xffffff, 1000 * DISC_AREA, 0, Math.PI / 2.15, 1, 2);
    s.position.copy(B(x, y, 3.985));
    s.target.position.copy(B(x, y, 0));
    if (i === 4 || i === 7) {   // the two over the desk
      s.castShadow = true;
      s.shadow.mapSize.set(1024, 1024);
      s.shadow.bias = -.0004; s.shadow.normalBias = .02; s.shadow.radius = 5;
      s.shadow.camera.near = .2; s.shadow.camera.far = 6;
    }
    scene.add(s, s.target);
  });

// the cove strip: four sides of the tray ceiling at z 4.13, 3.5 cm tall, emission 700, facing into the room;
// here each one leans up into the cove so its light lands on the ceiling first
const cove = [
  { at: B(-.71, 4.63, 4.13), len: 5.36, face: B(0, -1, 0) },
  { at: B(-.71, -3.32, 4.13), len: 5.36, face: B(0, 1, 0) },
  { at: B(1.97, .66, 4.13), len: 7.95, face: B(-1, 0, 0) },
  { at: B(-3.39, .66, 4.13), len: 7.95, face: B(1, 0, 0) },
];
for (const c of cove) {
  const l = new THREE.RectAreaLight(0xffffff, 700 * .35, c.len, .035);
  l.position.copy(c.at);
  l.lookAt(c.at.clone().add(c.face.clone().multiplyScalar(1)).add(new THREE.Vector3(0, .9, 0)));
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
  bounceLight();
  document.getElementById('loading').classList.add('done');
});

// one-bounce light: capture the lit room from its middle and light the room with it (twice, so the second capture
// already holds the first bounce)
function bounceLight() {
  const target = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
  const cube = new THREE.CubeCamera(.05, 30, target);
  cube.position.copy(B(-.65, .5, 2.0));
  scene.add(cube);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let env = null;
  for (let pass = 0; pass < 2; pass++) {
    cube.update(renderer, scene);
    const next = pmrem.fromCubemap(target.texture);
    scene.environment = next.texture;
    env?.dispose(); env = next;
  }
  pmrem.dispose(); target.dispose(); scene.remove(cube);
}

renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
window.__room = { scene, camera, controls, renderer };
