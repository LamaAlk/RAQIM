// The copper desk lamp: a weighted round base, a two-part arm, a cone shade, a warm bulb that lights the desk.
import * as THREE from 'three';
import { TOP_Y } from './table.js';

export function lamp() {
  const group = new THREE.Group();
  group.name = 'lamp';
  group.position.set(0.62, TOP_Y, -0.2);
  group.rotation.y = -0.6;

  const copper = new THREE.MeshStandardMaterial({ color: 0xb87348, metalness: 1, roughness: .32 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b211b, metalness: .6, roughness: .45 });
  const add = (mesh) => { mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return mesh; };

  add(new THREE.Mesh(new THREE.CylinderGeometry(.075, .085, .018, 48), copper)).position.y = .009;
  add(new THREE.Mesh(new THREE.SphereGeometry(.013, 20, 14), dark)).position.y = .024;

  // lower arm leans back, upper arm reaches forward over the desk
  const elbow = new THREE.Vector3(-.02, .3, -.04), head = new THREE.Vector3(.16, .38, .06);
  armBetween(new THREE.Vector3(0, .024, 0), elbow, copper, add);
  add(new THREE.Mesh(new THREE.SphereGeometry(.011, 20, 14), dark)).position.copy(elbow);
  armBetween(elbow, head, copper, add);

  // the shade points down and slightly forward
  const shade = new THREE.Group();
  shade.position.copy(head);
  shade.lookAt(head.clone().add(new THREE.Vector3(.08, -1, .3)));
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(.07, .02, .09, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0xb87348, metalness: 1, roughness: .3, side: THREE.DoubleSide }));
  cone.rotation.x = Math.PI / 2; cone.position.z = .045;
  cone.castShadow = true;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.018, 24, 16), new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 3 }));
  bulb.position.z = .035;
  shade.add(cone, bulb);
  group.add(shade);

  // its light
  const light = new THREE.SpotLight(0xffd6a0, 1.6, 1.8, Math.PI / 4.2, .7, 2);
  light.position.set(0, 0, .04);
  light.target.position.set(0, 0, 1);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.bias = -.0003; light.shadow.normalBias = .01; light.shadow.radius = 5;
  shade.add(light, light.target);
  return group;
}

function armBetween(a, b, material, add) {
  const len = a.distanceTo(b);
  const arm = add(new THREE.Mesh(new THREE.CylinderGeometry(.0055, .0055, len, 16), material));
  arm.position.copy(a).lerp(b, .5);
  arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
}
