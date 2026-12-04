import * as THREE from 'three';
export function lampModel(kind:'board'|'corner'|'notebook'){
 const root=new THREE.Group();
 const brass=new THREE.MeshPhysicalMaterial({color:0xb48a49,metalness:.85,roughness:.28});
 const inner=new THREE.MeshPhysicalMaterial({color:0xf6e6c5,roughness:.45,side:THREE.DoubleSide});
 const bulb=new THREE.MeshPhysicalMaterial({color:0xfff0d0,emissive:0xffdb9a,emissiveIntensity:1.8});
 const radius=kind==='board'?.28:kind==='corner'?.30:.16;
 const height=kind==='board'?.24:kind==='corner'?5.05:.43;
 function mesh(g:THREE.BufferGeometry,m:THREE.Material,x=0,y=0,z=0){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;root.add(o);return o}
 if(kind!=='board'){
 mesh(new THREE.CylinderGeometry(radius*.65,radius*.75,.045,64),brass,0,.023);
 mesh(new THREE.CylinderGeometry(.018,.022,height-.045,32),brass,0,height/2);
 }
 const shadeY=kind==='board'?0:height;
 const profile=[new THREE.Vector2(radius,0),new THREE.Vector2(radius*.98,.025),new THREE.Vector2(radius*.84,.09),new THREE.Vector2(radius*.55,.16),new THREE.Vector2(.035,.19),new THREE.Vector2(.025,.17),new THREE.Vector2(radius*.52,.145),new THREE.Vector2(radius*.81,.075),new THREE.Vector2(radius*.95,0),new THREE.Vector2(radius,0)];
 mesh(new THREE.LatheGeometry(profile,96),brass,0,shadeY);
 mesh(new THREE.CylinderGeometry(radius*.94,radius*.94,.008,64,1,true),inner,0,shadeY+.015);
 mesh(new THREE.SphereGeometry(.045,32,16),bulb,0,shadeY+.065);
 const light=new THREE.SpotLight(0xffe5bc,kind==='board'?13:kind==='corner'?28:23,kind==='board'?5:7,Math.PI/3,.65,2);
 light.position.set(0,shadeY-.015,0);light.target.position.set(kind==='corner'?-2:kind==='notebook'?-.25:0,kind==='corner'?-1:shadeY-1,kind==='board'?-.3:0);light.castShadow=true;light.shadow.mapSize.set(1024,1024);light.shadow.bias=-.0002;root.add(light,light.target);
 return root;
}
