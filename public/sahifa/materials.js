/* RAQIM book materials: a material-specific shading layer over the imported Blender PBR.
 * Classification comes from glTF extras (Blender custom property «raqim_material») when present,
 * otherwise from the material's name. The imported textures and factors are kept; each class only adds
 * what MeshPhysicalMaterial supports (ior, specular, clearcoat with its own mask and micro-normal,
 * sheen) plus small shader extensions where three has none (edge wear, thin-paper transmission, page
 * separation on the page block). Everything a path tracer cannot read is an extension on top of a
 * plain physical material, so the path tracer falls back to that material.
 * Her main notebook (binder_notebook) is never touched. */
import * as THREE from 'three';

const N = 256;
const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function canvasTexture(draw, srgb = false, repeat = 1) {
  const c = document.createElement('canvas'); c.width = c.height = N; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t;
}
/** a seamless height field → tangent-space normal map */
function normalFrom(height, strength) {
  return canvasTexture(g => {
    const img = g.createImageData(N, N), at = (x, y) => height[((y + N) % N) * N + ((x + N) % N)];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const nx = (at(x - 1, y) - at(x + 1, y)) * strength, ny = (at(x, y + 1) - at(x, y - 1)) * strength, l = Math.hypot(nx, ny, 1), o = (y * N + x) * 4;
      img.data[o] = (nx / l * .5 + .5) * 255; img.data[o + 1] = (ny / l * .5 + .5) * 255; img.data[o + 2] = (1 / l * .5 + .5) * 255; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
}
function pores(seed, count, rMin, rMax) {          // pebbled grain + pores: a height field
  const h = new Float32Array(N * N), r = rng(seed);
  for (let k = 0; k < count; k++) {
    const x = r() * N, y = r() * N, rad = rMin + r() * (rMax - rMin), depth = r() < .25 ? -1 : 1;
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      const d = Math.hypot(dx, dy) / rad; if (d > 1) continue;
      const i = ((Math.round(y + dy) + N) % N) * N + ((Math.round(x + dx) + N) % N); h[i] += depth * (1 - d * d) * .5;
    }
  }
  return h;
}
function noiseMask(seed, cells, lo, hi) {          // soft patches: where leather was polished by hands
  const r = rng(seed), lat = Float32Array.from({ length: cells * cells }, () => r());
  return canvasTexture(g => {
    const img = g.createImageData(N, N), f = t => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const gx = x / N * cells, gy = y / N * cells, x0 = Math.floor(gx), y0 = Math.floor(gy), tx = f(gx - x0), ty = f(gy - y0);
      const v = (lat[(y0 % cells) * cells + x0 % cells] * (1 - tx) + lat[(y0 % cells) * cells + (x0 + 1) % cells] * tx) * (1 - ty)
        + (lat[((y0 + 1) % cells) * cells + x0 % cells] * (1 - tx) + lat[((y0 + 1) % cells) * cells + (x0 + 1) % cells] * tx) * ty;
      const m = (lo + (hi - lo) * v) * 255, o = (y * N + x) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = m; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
}
let shared = null;
const textures = () => (shared ||= {
  leatherMicro: (() => { const t = normalFrom(pores(5, 1400, 1.2, 3.2), 1.6); t.repeat.set(6, 6); return t; })(),
  polishMask: (() => { const t = noiseMask(9, 6, .15, 1); t.repeat.set(1.5, 1.5); return t; })(),
});

/** which class a material belongs to */
export function classify(m) {
  const tag = m.userData?.raqim_material || m.userData?.gltfExtensions?.raqim_material;
  if (tag) return tag;
  const n = (m.name || '').toLowerCase();
  if (n.startsWith('binder_notebook')) return null;                          // never touched
  if (n === 'sbw_paper') return 'paper';
  if (n === 'sbw_gold') return 'gold_foil';
  if (n === 'sbw_elastic') return 'fabric';
  if (n === 'sbw_alligator') return 'polished_leather';
  if (n === 'sbw_monster' || n === 'sbw_zebra') return 'velvet';
  if (n === 'sbw_animal' || n === 'sbw_earthworm') return 'leather';
  return null;
}

/** edge wear from the cover's own UVs (each cover piece is unwrapped 0..1): the borders are rubbed smoother
 *  and slightly lighter. One material can serve the back, spine and front together. */
function edgeWear(mat, amount) {
  mat.userData.wear = { value: amount };
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uWear = mat.userData.wear;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWearUv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWearUv = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vWearUv; uniform float uWear;\nfloat raqimEdge(){ vec2 e = min(vWearUv, 1.0 - vWearUv); return 1.0 - smoothstep(0.0, 0.05, min(e.x, e.y)); }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, roughnessFactor * 0.62, raqimEdge() * uWear);')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.12 + 0.015, raqimEdge() * uWear * 0.6);');
  };
  mat.customProgramCacheKey = () => 'raqim-wear';
}

function toPhysical(m) {
  if (m.isMeshPhysicalMaterial) return m;
  const p = new THREE.MeshPhysicalMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(p, m);
  p.name = m.name; p.userData = { ...m.userData };
  return p;
}

/** upgrade the classified materials of a loaded world; returns a report */
export function upgradeMaterials(world) {
  const T = textures(), done = new Map(), report = {};
  world.updateMatrixWorld(true);
  world.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    const src = o.material, kind = classify(src); if (!kind || kind === 'paper') return;   // paper has its own material
    let m = done.get(src);
    if (!m) {
      m = toPhysical(src); m.userData.raqimClass = kind; done.set(src, m);
      report[kind] = (report[kind] || 0) + 1;
      switch (kind) {
        case 'leather':
          Object.assign(m, { ior: 1.48, specularIntensity: .45, clearcoat: .08, clearcoatRoughness: .65, sheen: .05, sheenRoughness: .8 });
          m.clearcoatMap = T.polishMask; m.clearcoatNormalMap = T.leatherMicro; m.clearcoatNormalScale = new THREE.Vector2(.6, .6);
          break;
        case 'polished_leather':
          Object.assign(m, { ior: 1.48, specularIntensity: .55, clearcoat: .25, clearcoatRoughness: .38, roughness: Math.min(m.roughness, 1) * .75 });
          m.clearcoatMap = T.polishMask; m.clearcoatNormalMap = T.leatherMicro; m.clearcoatNormalScale = new THREE.Vector2(.35, .35);
          break;
        case 'velvet': case 'fuzz':
          Object.assign(m, { roughness: Math.max(.85, m.roughness), specularIntensity: .25, clearcoat: 0, sheen: 1, sheenRoughness: .75 });
          m.sheenColor = new THREE.Color(1, 1, 1); m.sheenColorMap = m.map;            // sheen tinted by the fur's own colour
          break;
        case 'fabric':
          Object.assign(m, { roughness: .85, specularIntensity: .3, sheen: .6, sheenRoughness: .7 }); m.sheenColor = m.color.clone();
          break;
        case 'gold_foil':
          Object.assign(m, { metalness: 1, roughness: .28, clearcoat: 0 }); m.color.set('#d9b24c');
          break;
      }
      m.needsUpdate = true;
    }
    o.material = m;
    if ((kind === 'leather' || kind === 'polished_leather') && !m.userData.wear && o.geometry.attributes.uv) edgeWear(m, kind === 'leather' ? .9 : .6);
  });
  return report;
}

/** paper: matte, fibrous, physically thin: light that reaches the back of a page shows through it,
 *  and the side of the page block shows the separate pages (fading out where they'd shimmer) */
export function upgradePaper(paper, { pagesPerUnit = 1800 } = {}) {
  Object.assign(paper, { metalness: 0, ior: 1.46, specularIntensity: .35, sheen: .1, sheenRoughness: .95, clearcoat: 0, transmission: 0 });
  paper.userData.thin = { trans: { value: .45 }, tint: { value: new THREE.Color('#ffe9c8') }, pages: { value: pagesPerUnit } };
  const prev = paper.onBeforeCompile;
  paper.onBeforeCompile = (sh, r) => {
    prev?.call(paper, sh, r);
    const U = paper.userData.thin; sh.uniforms.uThinTrans = U.trans; sh.uniforms.uThinTint = U.tint; sh.uniforms.uPages = U.pages;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPagePos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPagePos = position;');
    const lights = THREE.ShaderChunk.lights_physical_pars_fragment;
    const end = 'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );\n}';
    if (lights.includes(end))   // thin-surface diffuse transmission: the back-lit side of a page glows warm
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', lights.replace(end,
        'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );\n\treflectedLight.directDiffuse += uThinTrans * saturate( - dot( geometryNormal, directLight.direction ) ) * directLight.color * BRDF_Lambert( material.diffuseContribution ) * uThinTint;\n}'));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uThinTrans; uniform vec3 uThinTint; uniform float uPages; varying vec3 vPagePos;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        // the page block's sides: one thin shadowed seam per page, faded out where it would shimmer
        if ( vUp < 0.5 ) {
          float p = vPagePos.y * uPages, w = fwidth( p );
          float seam = 1.0 - smoothstep( 0.0, 0.18 + w, abs( fract( p ) - 0.5 ) * 2.0 - 0.6 );
          float fade = 1.0 - smoothstep( 0.35, 1.2, w );
          diffuseColor.rgb *= 1.0 - 0.22 * seam * fade;
          roughnessFactor = min( 1.0, roughnessFactor + 0.08 * fade );
        }`);
  };
  paper.customProgramCacheKey = () => 'raqim-paper';
  paper.needsUpdate = true;
}
