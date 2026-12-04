import * as THREE from 'three';
import { SceneManager, deskDepthScale } from './SceneManager';
export type DeskCameraView='desk'|'top'|'top-close'|'front';
export type CameraView='front'|'top'|'angled'|'close';
const directions:Record<CameraView,THREE.Vector3>={
 front:new THREE.Vector3(0,.08,1),top:new THREE.Vector3(0,1,.001),angled:new THREE.Vector3(.65,.8,1),close:new THREE.Vector3(0,.45,1)
};
export class CameraManager {
 private focusId:string|null=null;
 private view:CameraView='angled';
 private fov=45;
 private padding=1.18;
 constructor(readonly manager:SceneManager){}
 focus(id:string,view:CameraView=this.view){
 const obj=this.manager.objects.get(id);if(!obj)throw Error('Unknown camera target: '+id);
 obj.updateWorldMatrix(true,true);
 const box=new THREE.Box3().setFromObject(obj);
 if(box.isEmpty())throw Error('Camera target has no geometry: '+id);
 const center=box.getCenter(new THREE.Vector3());
 const radius=Math.max(.01,box.getBoundingSphere(new THREE.Sphere()).radius);
 const vertical=THREE.MathUtils.degToRad(this.fov/2);
 const horizontal=Math.atan(Math.tan(vertical)*this.manager.camera.aspect);
 const distance=radius/Math.sin(Math.min(vertical,horizontal))*this.padding;
 const direction=directions[view].clone().normalize();
 this.focusId=id;this.view=view;
 this.manager.moveCamera(center.clone().addScaledVector(direction,distance),center,this.fov);
 }
 focusDesk(view:DeskCameraView,immediate=false,side=0,depth=0,lift=0){
 const table=this.manager.objects.get('table');
 if(!table)return;
 const target=table.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(THREE.MathUtils.clamp(side,-1,1)*2.65,-.12,.12));
 const fov=45;
 const overviewDistance=Math.max(6.65,5/(Math.tan(THREE.MathUtils.degToRad(fov/2))*Math.max(.1,this.manager.camera.aspect)*.90));
 const distance=view==='top-close' ? overviewDistance*.55 : overviewDistance;
 const elevation=THREE.MathUtils.degToRad(view==='top'||view==='top-close'?89.7:view==='front'?34:55);
 const screenUp=new THREE.Vector3(0,Math.cos(elevation),-Math.sin(elevation));
 target.addScaledVector(screenUp,THREE.MathUtils.clamp(lift,-1,1)*1.45);
 const offset=new THREE.Vector3(0,Math.sin(elevation),Math.cos(elevation)).multiplyScalar(distance * deskDepthScale(depth));
 this.manager.moveCamera(target.clone().add(offset),target,fov,{immediate,orbit:true});
 }
 setFov(value:number){if(!Number.isFinite(value))return;this.fov=THREE.MathUtils.clamp(value,15,90);if(this.focusId)this.focus(this.focusId)}
 setFraming(padding:number){if(!Number.isFinite(padding))return;this.padding=THREE.MathUtils.clamp(padding,1.01,4);if(this.focusId)this.focus(this.focusId)}
 setView(view:CameraView){this.view=view;if(this.focusId)this.focus(this.focusId,view)}
 overview(){this.focus('room','angled')}
 snapshot(){return {focusId:this.focusId,view:this.view,fov:this.fov,padding:this.padding}}
}

/** Transitional DOM adapter: preserve the interactive desk while its meshes are migrated. */
export class DeskCameraBridge {
 readonly camera=new THREE.PerspectiveCamera(45,1,.01,20000);
 private fovOverride:number|null=null;
 setFov(value:number|null){this.fovOverride=value===null?null:THREE.MathUtils.clamp(value,15,90)}
 project(width:number,height:number,pitch:number,offset:number,camY:number,camZ:number){
  const w=Math.max(1,width),h=Math.max(1,height);
  this.camera.aspect=w/h;
  this.camera.fov=this.fovOverride??THREE.MathUtils.radToDeg(2*Math.atan(h/3000));
  this.camera.updateProjectionMatrix();
  const perspective=h*this.camera.projectionMatrix.elements[5]/2;
  this.camera.position.set(-offset,-camY,perspective-camZ);
  this.camera.rotation.set(THREE.MathUtils.degToRad(-pitch*90),0,0);
  this.camera.updateMatrixWorld(true);
  return {perspective,transform:`translate3d(${offset}px, ${pitch*height*.8+camY}px, ${camZ}px) rotateX(${pitch*90}deg)`};
 }
}
