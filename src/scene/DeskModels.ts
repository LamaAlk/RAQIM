import * as THREE from 'three';
import {solid} from './GeometryFactory';
export function calendarModel(paper:THREE.Material,leather:THREE.Material){
 const root=new THREE.Group();
 const base=solid({width:2,height:.045,depth:1.7},leather,.02,4);base.position.y=-.025;root.add(base);
 const leaf=solid({width:1.9,height:.0025,depth:1.55},paper,.001,1);
 const pages=new THREE.InstancedMesh(leaf.geometry,paper,24);for(let i=0;i<24;i++)pages.setMatrixAt(i,new THREE.Matrix4().makeTranslation(0,i*.0027,.035));pages.instanceMatrix.needsUpdate=true;pages.castShadow=true;pages.receiveShadow=true;root.add(pages);
 const metal=new THREE.MeshPhysicalMaterial({color:0xb49a65,metalness:.85,roughness:.28});
 const ring=new THREE.TorusGeometry(.052,.009,12,40);
 const rings=new THREE.InstancedMesh(ring,metal,12);for(let i=0;i<12;i++)rings.setMatrixAt(i,new THREE.Matrix4().makeRotationY(Math.PI/2).setPosition(-.82+i*.149,.045,-.73));rings.instanceMatrix.needsUpdate=true;rings.castShadow=true;root.add(rings);
 return root;
}
export function tableModel(material: THREE.Material, width: number, depth: number, floorY: number) {
 const thickness = .22;
 const inset = .43;
 const legWidth = .36;
 const apronHeight = .31;
 const apronWidth = .15;
 const underside = -thickness / 2;
 const legHeight = underside - floorY;
 const legX = width / 2 - inset;
 const legZ = depth / 2 - inset;
 const surface = solid({ width, height: thickness, depth }, material, .045, 4);
 const supports = new THREE.Group();

 // All parts use the desktop tile's physical scale. The U axis follows
 // the long edge of each piece, including the upright grain on the legs.
 function orientWood(mesh: THREE.Mesh, longAxis: 'x' | 'y' | 'z') {
  const geometry = mesh.geometry;
  const { position, uv } = geometry.attributes;
  for (const { start, count, materialIndex } of geometry.groups) {
   const faceAxis = Math.floor((materialIndex ?? 0) / 2);
   for (let i = start; i < start + count; i++) {
    const vertex = geometry.index?.getX(i) ?? i;
    const x = position.getX(vertex), y = position.getY(vertex), z = position.getZ(vertex);
    const u = longAxis === 'y' && faceAxis !== 1 ? y
      : (longAxis === 'z' && faceAxis !== 2) || faceAxis === 0 ? -z : x;
    const v = faceAxis === 1 ? (longAxis === 'z' ? x : -z)
      : longAxis === 'y' ? (faceAxis === 0 ? -z : x) : y;
    uv.setXY(vertex, .5 + u / width, .5 + v / depth);
   }
  }
 }
 orientWood(surface, 'x');

 for (const x of [-legX, legX]) for (const z of [-legZ, legZ]) {
  const leg = solid({ width: legWidth, height: legHeight, depth: legWidth }, material, .025, 1);
  const positions = leg.geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
   const y = positions.getY(i);
   const taper = THREE.MathUtils.lerp(.70, 1, .5 + y / legHeight);
   positions.setXYZ(i, positions.getX(i) * taper, y, positions.getZ(i) * taper);
  }
  leg.geometry.computeVertexNormals();
  leg.position.set(x, underside - legHeight / 2, z);
  orientWood(leg, 'y');
  supports.add(leg);
 }

 const apronY = underside - apronHeight / 2 + .005;
 for (const z of [-legZ, legZ]) {
  const rail = solid({ width: 2 * legX, height: apronHeight, depth: apronWidth }, material, .018, 2);
  rail.position.set(0, apronY, z);
  orientWood(rail, 'x');
  supports.add(rail);
 }
 for (const x of [-legX, legX]) {
  const rail = solid({ width: apronWidth, height: apronHeight, depth: 2 * legZ }, material, .018, 2);
  rail.position.set(x, apronY, 0);
  orientWood(rail, 'z');
  supports.add(rail);
 }
 return { surface, supports };
}
