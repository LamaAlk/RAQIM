import * as THREE from 'three';
import { solid } from './GeometryFactory';

export function lampModel(kind: 'board' | 'corner' | 'notebook') {
  const root = new THREE.Group();
  const brass = new THREE.MeshPhysicalMaterial({
    color: 0xb18849, metalness: .64, roughness: .29, clearcoat: .18,
  });
  const trim = new THREE.MeshPhysicalMaterial({ color: 0x775126, metalness: .57, roughness: .31 });
  const diffuser = new THREE.MeshStandardMaterial({
    color: 0xffeac7, emissive: 0xffbe68, emissiveIntensity: 2.6, roughness: .52,
  });

  function mesh(g: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z = 0) {
    const object = new THREE.Mesh(g, material);
    object.position.set(x, y, z);
    object.castShadow = material !== diffuser;
    object.receiveShadow = true;
    root.add(object);
    return object;
  }

  function cylinder(radius: number, height: number, x: number, y: number, z = 0, material: THREE.Material = brass) {
    return mesh(new THREE.CylinderGeometry(radius, radius, height, 24), material, x, y, z);
  }

  function housing(width: number, height: number, depth: number, x: number, y: number, z: number, material: THREE.Material) {
    const object = solid({ width, height, depth }, material, .012, 1);
    object.position.set(x, y, z);
    object.castShadow = material !== diffuser;
    root.add(object);
  }

  const light = new THREE.SpotLight(0xffe3ba, 18, 8, Math.PI / 3, .73, 2);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.normalBias = .009;

  if (kind === 'board') {
    housing(.48, .23, .042, 0, .055, -.15, trim);
    for (const x of [-.13, .13]) {
      const mountingArm = cylinder(.019, .23, x, .1, -.03);
      mountingArm.rotation.x = Math.PI / 2;
    }
    const bar = cylinder(.075, 3.5, 0, .12, .06);
    bar.rotation.z = Math.PI / 2;
    housing(3.23, .026, .074, 0, .051, .066, diffuser);
    light.position.set(0, .028, .09);
    light.target.position.set(0, -1.06, -.26);
    light.intensity = 16;
    light.angle = Math.PI * .39;
  } else if (kind === 'corner') {
    cylinder(.36, .095, 0, .05, 0, trim);
    cylinder(.31, .045, 0, .115);
    cylinder(.067, .11, 0, .185);
    cylinder(.035, 4.37, 0, 2.39);
    cylinder(.023, .83, .11, 3.95);
    for (const y of [3.58, 4.38]) housing(.20, .078, .10, .025, y, 0, brass);
    const elbow = new THREE.CubicBezierCurve3(
      new THREE.Vector3(0, 4.55, 0), new THREE.Vector3(0, 5.12, 0),
      new THREE.Vector3(-.22, 5.17, 0), new THREE.Vector3(-.66, 5.17, 0),
    );
    mesh(new THREE.TubeGeometry(elbow, 20, .033, 10), brass, 0, 0);
    housing(.73, .115, .39, -.88, 5.145, 0, brass);
    housing(.60, .023, .31, -.91, 5.078, 0, diffuser);
    cylinder(.008, .25, -.56, 4.98, .12, trim);
    mesh(new THREE.SphereGeometry(.02, 12, 8), brass, -.56, 4.85, .12);
    light.position.set(-.91, 5.048, 0);
    light.target.position.set(-2.0, 3.8, .35);
    light.intensity = 24;
  } else {
    // A turned base in golden copper: a rounded foot, a soft shoulder and a collar for the stem.
    const goldCopper = new THREE.MeshPhysicalMaterial({
      color: 0xd39558, metalness: 1, roughness: .23, clearcoat: .4, clearcoatRoughness: .14,
    });
    const baseProfile = [
      [0, 0], [.152, 0], [.159, .004], [.163, .013], [.162, .027], [.156, .039], [.145, .048],
      [.125, .056], [.095, .062], [.06, .068], [.042, .074], [.036, .084], [.034, .11], [0, .11],
    ];
    mesh(new THREE.LatheGeometry(baseProfile.map(([r, y]) => new THREE.Vector2(r, y)), 64), goldCopper, 0, 0);
    const foot = mesh(new THREE.TorusGeometry(.157, .0045, 8, 64), goldCopper, 0, .03);
    foot.rotation.x = Math.PI / 2;
    const originalStemHeight = .34;
    const stemHeight = originalStemHeight * 2;
    const headLift = stemHeight - originalStemHeight;
    cylinder(.018, stemHeight, 0, .088 + stemHeight / 2);
    cylinder(.11, .024, 0, .425 + headLift);
    cylinder(.022, .104, 0, .483 + headLift);
    cylinder(.10, .029, 0, .545 + headLift);
    cylinder(.022, .037, 0, .571 + headLift);
    cylinder(.09, .012, 0, .522 + headLift, 0, diffuser);
    const glass = new THREE.MeshPhysicalMaterial({
      color: 0x654638, transmission: .83, thickness: .024,
      roughness: .18, ior: 1.48, side: THREE.DoubleSide,
    });
    const profile = [[.19, .389], [.19, .411], [.183, .45], [.166, .486], [.137, .512], [.098, .535]];
    const dome = mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 48), glass, 0, headLift);
    dome.castShadow = false;
    const rim = mesh(new THREE.TorusGeometry(.189, .003, 6, 48), brass, 0, .388 + headLift);
    rim.rotation.x = Math.PI / 2;
    const oldEmitterY = .381;
    const oldTarget = new THREE.Vector3(-.38, -.65, .05);
    // Keep the beam centred where it met the desktop before the stem was raised.
    const tabletopIntersection = oldEmitterY / (oldEmitterY - oldTarget.y);
    light.position.set(0, oldEmitterY + headLift, 0);
    light.target.position.set(oldTarget.x * tabletopIntersection, 0, oldTarget.z * tabletopIntersection);
    light.intensity = 19;
  }

  root.add(light, light.target);
  return root;
}
