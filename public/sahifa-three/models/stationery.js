// A sticky note and two pencils by the notebook.
import * as THREE from 'three';
import { TOP_Y } from './table.js';

export function stationery() {
  const group = new THREE.Group();
  group.name = 'stationery';
  const note = new THREE.Mesh(new THREE.BoxGeometry(.076, .0012, .076), new THREE.MeshStandardMaterial({ color: 0xf2dc6a, roughness: .85 }));
  note.position.set(.08, TOP_Y + .0006, .3); note.rotation.y = .25;
  note.castShadow = note.receiveShadow = true;
  group.add(note);
  [[-.52, .26, .35], [-.5, .29, .1]].forEach(([x, z, turn]) => {
    const pencil = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.0038, .0038, .16, 6), new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: .5 }));
    const tip = new THREE.Mesh(new THREE.ConeGeometry(.0038, .016, 6), new THREE.MeshStandardMaterial({ color: 0xe8cfa6, roughness: .7 }));
    tip.position.y = .088;
    pencil.add(body, tip);
    pencil.rotation.set(Math.PI / 2, 0, turn); pencil.position.set(x, TOP_Y + .0038, z);
    pencil.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    group.add(pencil);
  });
  return group;
}
