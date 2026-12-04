import * as THREE from 'three';
import { SceneManager } from './SceneManager';
export type LightKind='cone'|'spot'|'diffuse'|'strip'|'ring';
export type LightSettings={kind:LightKind;on:boolean;color:string;power:number;position:[number,number,number];target:[number,number,number];angle:number;distance:number;width:number;height:number};
export class LightManager {
 private lights=new Map<string,THREE.Group>();
 private ambient=new THREE.AmbientLight(0xffffff,.25);
 constructor(private manager:SceneManager){manager.scene.add(this.ambient)}
 setDarkness(percent:number){this.ambient.intensity=.25*(1-THREE.MathUtils.clamp(percent,0,100)/100)}
 set(id:string,s:LightSettings){
 this.remove(id);const group=new THREE.Group();group.position.fromArray(s.position);group.visible=s.on;
 const power=Math.max(0,s.power);const target=new THREE.Vector3().fromArray(s.target);
 if(s.kind==='strip'){const l=new THREE.RectAreaLight(s.color,power,Math.max(.01,s.width),Math.max(.01,s.height));group.add(l);group.lookAt(target)}
 else if(s.kind==='diffuse'||s.kind==='ring'){
 const count=s.kind==='ring'?8:1;
 for(let i=0;i<count;i++){const l=new THREE.PointLight(s.color,power/count,Math.max(0,s.distance),2);if(count>1)l.position.set(Math.cos(i*Math.PI/4)*s.width/2,0,Math.sin(i*Math.PI/4)*s.width/2);l.castShadow=count===1;l.shadow.mapSize.set(1024,1024);group.add(l)}
 }else{const l=new THREE.SpotLight(s.color,power,Math.max(0,s.distance),THREE.MathUtils.degToRad(THREE.MathUtils.clamp(s.angle,1,89)),s.kind==='spot'?.15:.55,2);l.target.position.copy(target).sub(group.position);group.add(l,l.target);l.castShadow=true;l.shadow.mapSize.set(1024,1024);l.shadow.bias=-.0001}
 this.manager.scene.add(group);if(s.kind==='strip')group.lookAt(target);this.lights.set(id,group);
 }
 remove(id:string){const g=this.lights.get(id);if(!g)return;g.traverse(o=>{if(o instanceof THREE.PointLight||o instanceof THREE.SpotLight)o.shadow.dispose();if(o instanceof THREE.Light)o.dispose()});g.removeFromParent();this.lights.delete(id)}
 clear(){for(const id of this.lights.keys())this.remove(id)}
 dispose(){this.clear();this.ambient.removeFromParent();this.ambient.dispose()}
}
