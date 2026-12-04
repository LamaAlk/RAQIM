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
