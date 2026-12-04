import * as THREE from 'three';
import { DEFAULT_PART_LOOKS, readParts, type PartLook } from '../utils/partsStore';

const woodProjection = /* glsl */ `
uniform sampler2D woodColorMap;
uniform sampler2D woodHeightMap;
uniform mat3 woodColorUv;
uniform mat3 woodHeightUv;
uniform vec3 woodTint;
uniform float woodColorEnabled;
uniform float woodRelief;
uniform float woodRoughness;
varying vec3 vWoodPosition;
varying vec3 vWoodNormal;

vec4 sampleWood(sampler2D tex, mat3 uvTransform, vec3 weights) {
  vec3 p = vWoodPosition;
  vec2 side = (uvTransform * vec3(p.zy, 1.0)).xy;
  vec2 top = (uvTransform * vec3(p.xz, 1.0)).xy;
  vec2 front = (uvTransform * vec3(p.xy, 1.0)).xy;
  return texture2D(tex, side) * weights.x + texture2D(tex, top) * weights.y
       + texture2D(tex, front) * weights.z;
}
`;

export function commodeWoodSources(look: PartLook) {
  const defaults = DEFAULT_PART_LOOKS.table!;
  const color = !!(look.img || (look.mat && look.mat !== 'none')) && (
    look.img !== defaults.img || look.scale !== defaults.scale ||
    JSON.stringify(look.repeatPattern) !== JSON.stringify(defaults.repeatPattern) ||
    look.brightness !== undefined || look.contrast !== undefined || look.saturation !== undefined
  );
  return { color, height: !!look.bump && (color || look.bump !== defaults.bump || look.reliefDepth !== defaults.reliefDepth) };
}

/** Coordinates are captured in the table's rest pose so its grain travels with each drawer. */
export function projectCommodeWood(mesh: THREE.Mesh) {
  const positions = mesh.geometry.getAttribute('position');
  const normals = mesh.geometry.getAttribute('normal');
  const woodPositions = new Float32Array(positions.count * 3);
  const woodNormals = new Float32Array(positions.count * 3);
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  const point = new THREE.Vector3();
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld)
      .multiplyScalar(.36).toArray(woodPositions, i * 3);
    point.fromBufferAttribute(normals, i).applyNormalMatrix(normalMatrix).toArray(woodNormals, i * 3);
  }
  mesh.geometry.setAttribute('woodPosition', new THREE.BufferAttribute(woodPositions, 3));
  mesh.geometry.setAttribute('woodNormal', new THREE.BufferAttribute(woodNormals, 3));
}

export function bindCommodeWood(material: THREE.MeshStandardMaterial, editable: THREE.MeshPhysicalMaterial, fallback: THREE.Texture) {
  const uniforms = {
    woodColorMap: { value: fallback },
    woodHeightMap: { value: fallback },
    woodColorUv: { value: new THREE.Matrix3() },
    woodHeightUv: { value: new THREE.Matrix3() },
    woodTint: { value: new THREE.Color() },
    woodColorEnabled: { value: 0 },
    woodRelief: { value: 0 },
    woodRoughness: { value: -1 },
  };
  let lastState: ReturnType<typeof readParts> | undefined;
  let projectColor = false, projectHeight = false;
  const aspect = new THREE.Matrix3();
  const updateProjection = (texture: THREE.Texture, matrix: THREE.Matrix3) => {
    texture.updateMatrix();
    const { width, height } = texture.image as { width: number; height: number };
    matrix.copy(texture.matrix).multiply(aspect.makeScale(1, width / height));
  };
  material.onBeforeRender = () => {
    const state = readParts();
    if (state !== lastState) {
      lastState = state;
      const look = state.looks?.table ?? {};
      const sources = commodeWoodSources(look);
      projectColor = sources.color;
      projectHeight = sources.height;
      uniforms.woodTint.value.set(state.colors.table || '#ffffff');
      uniforms.woodRoughness.value = look.rough === undefined ? -1 : look.rough / 100;
    }

    const color = projectColor ? editable.map : null;
    const height = projectHeight ? editable.bumpMap : null;
    uniforms.woodColorMap.value = color ?? fallback;
    uniforms.woodHeightMap.value = height ?? fallback;
    if (color) updateProjection(color, uniforms.woodColorUv.value);
    if (height) updateProjection(height, uniforms.woodHeightUv.value);
    uniforms.woodColorEnabled.value = Number(!!color);
    uniforms.woodRelief.value = height ? editable.bumpScale : 0;
  };

  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 woodPosition;
        attribute vec3 woodNormal;
        varying vec3 vWoodPosition;
        varying vec3 vWoodNormal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWoodPosition = woodPosition;
        vWoodNormal = woodNormal;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${woodProjection}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float woodMask = 1.0 - smoothstep(0.10, 0.40, texture2D(metalnessMap, vMetalnessMapUv).b);
        vec3 woodWeights = pow(abs(normalize(vWoodNormal)), vec3(5.0));
        woodWeights /= max(dot(woodWeights, vec3(1.0)), 0.0001);
        vec3 grain = diffuseColor.rgb;
        if (woodColorEnabled > 0.5) {
          vec4 projectedGrain = sampleWood(woodColorMap, woodColorUv, woodWeights);
          grain = mix(grain, projectedGrain.rgb, smoothstep(0.0, 0.30, projectedGrain.a));
        }
        float grainSignal = dot(grain, vec3(0.2126, 0.7152, 0.0722));
        float grainEdge = smoothstep(0.025, 0.15, fwidth(grainSignal));
        diffuseColor.rgb = mix(diffuseColor.rgb, grain * woodTint, woodMask);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float woodRough = woodRoughness < 0.0 ? roughnessFactor : woodRoughness;
        roughnessFactor = mix(roughnessFactor, clamp(woodRough - grainEdge * 0.15, 0.18, 1.0), woodMask);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float heightSignal = grainSignal * 0.005 * woodColorEnabled;
        if (woodRelief > 0.0) {
          heightSignal += sampleWood(woodHeightMap, woodHeightUv, woodWeights).r * woodRelief;
        }
        vec3 right = normalize(dFdx(-vViewPosition));
        vec3 up = normalize(dFdy(-vViewPosition));
        vec3 crossX = cross(up, normal);
        vec3 crossY = cross(normal, right);
        float determinant = dot(right, crossX);
        vec3 grainNormal = normalize(max(abs(determinant), 0.0001) * normal
          - sign(determinant) * (dFdx(heightSignal) * crossX + dFdy(heightSignal) * crossY));
        normal = normalize(mix(normal, grainNormal, woodMask));`);
  };
}
