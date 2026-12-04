import * as THREE from 'three';
import {solid} from './GeometryFactory';
export function notebookModel(cover:THREE.Material,paper:THREE.Material,binding:THREE.Material){
 const root=new THREE.Group();
 const base=solid({width:2,height:.035,depth:1.5},cover,.016,4);base.position.y=-.065;root.add(base);
 const edge=new THREE.MeshPhysicalMaterial({color:0xc9c1ad,roughness:.9});
 function curvedSheet(across: number, along: number) {
 const sheet=new THREE.PlaneGeometry(.94,1.44,across,along);sheet.rotateX(-Math.PI/2);
 const p=sheet.attributes.position;
 for(let i=0;i<p.count;i++){const u=(p.getX(i)+.47)/.94;p.setY(i,.055*Math.exp(-u*7)+.018*Math.sin(Math.PI*u)+.008*Math.pow(Math.abs(p.getZ(i))/.72,4))}
 sheet.computeVertexNormals();
 return sheet;
 }
 const sheet=curvedSheet(40,6);
 const stackSheet=curvedSheet(12,1);
 for(const side of [-1,1]){
 const group=new THREE.Group();group.position.x=side*.48;if(side<0)group.rotation.y=Math.PI;
 for(const [mat,indices] of [[edge,[0,6,12,18]],[paper,Array.from({length:23},(_,j)=>j).filter(j=>j%6!==0)]] as [THREE.Material,number[]][]){const batch=new THREE.InstancedMesh(stackSheet,mat,indices.length);indices.forEach((j,i)=>batch.setMatrixAt(i,new THREE.Matrix4().makeTranslation(0,-.035+j*.003,0)));batch.instanceMatrix.needsUpdate=true;batch.receiveShadow=true;group.add(batch)}
 const top=new THREE.Mesh(sheet,paper);top.position.y=-.035+23*.003;top.castShadow=true;top.receiveShadow=true;group.add(top);
 root.add(group);
 }
 const spine=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,1.46,32),binding);spine.rotation.x=Math.PI/2;spine.position.y=-.025;root.add(spine);
 const thread=new THREE.MeshPhysicalMaterial({color:0x92724e,roughness:.85});
 for(let i=0;i<9;i++){const z=-.61+i*.15;const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(-.035,.035,z-.018),new THREE.Vector3(0,.065,z),new THREE.Vector3(.035,.035,z+.018)]);root.add(new THREE.Mesh(new THREE.TubeGeometry(curve,12,.003,6,false),thread))}
 const ribbon=new THREE.PlaneGeometry(.065,.48,4,32);ribbon.rotateX(-Math.PI/2);const rp=ribbon.attributes.position;for(let i=0;i<rp.count;i++){const z=rp.getZ(i);rp.setY(i,-.035-.04*Math.sin((z+.24)/.48*Math.PI))}ribbon.computeVertexNormals();
 const bookmark=new THREE.Mesh(ribbon,new THREE.MeshPhysicalMaterial({color:0x8c1728,roughness:.65,sheen:1,sheenColor:new THREE.Color(0xb84450),side:THREE.DoubleSide}));bookmark.position.set(.02,0,.79);root.add(bookmark);
 return root;
}
