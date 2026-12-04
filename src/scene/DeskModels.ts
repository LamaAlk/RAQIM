import * as THREE from 'three';
import {solid} from './GeometryFactory';
export function calendarModel(paper:THREE.Material,leather:THREE.Material,ink?:THREE.Material){
 const root=new THREE.Group();
 const base=solid({width:2,height:.045,depth:1.7},leather,.02,4);base.position.y=-.025;root.add(base);
 // The stack is one volume. Pigmented edge bands keep the paper strata visible
 // without the sub-pixel gaps of 24 coplanar-looking sheets.
 const thickness=.0646;
 const geometry=new THREE.BoxGeometry(1.9,thickness,1.55,1,16,1);
 const position=geometry.attributes.position;
 const bands=new Float32Array(position.count*3);
 for(let i=0;i<position.count;i++){
  const row=Math.round((position.getY(i)/thickness+.5)*16);
  const shade=row%2===0?.93:1;
  bands.fill(shade,i*3,i*3+3);
 }
 geometry.setAttribute('color',new THREE.BufferAttribute(bands,3));
 const edge=new THREE.MeshStandardMaterial({color:'#e6d8bd',vertexColors:true,roughness:.9});
 const stack=new THREE.Mesh(geometry,[edge,edge,paper,edge,edge,edge]);
 stack.position.set(0,.03105,.035);
 stack.castShadow=stack.receiveShadow=true;
 root.add(stack);
 // the month from the basic calendar, printed on the top sheet
 if(ink){const sheet=new THREE.Mesh(new THREE.PlaneGeometry(1.9,1.55),ink);sheet.rotation.x=-Math.PI/2;sheet.position.set(0,.03105+thickness/2+.0007,.035);sheet.receiveShadow=true;sheet.raycast=()=>{};root.add(sheet)}
 const metal=new THREE.MeshPhysicalMaterial({color:0xb49a65,metalness:.85,roughness:.28});
 const ring=new THREE.TorusGeometry(.052,.009,12,40);
 const rings=new THREE.InstancedMesh(ring,metal,12);for(let i=0;i<12;i++)rings.setMatrixAt(i,new THREE.Matrix4().makeRotationY(Math.PI/2).setPosition(-.82+i*.149,.045,-.73));rings.instanceMatrix.needsUpdate=true;rings.castShadow=true;root.add(rings);
 return root;
}
