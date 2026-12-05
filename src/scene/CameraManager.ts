import * as THREE from 'three';
import type { CameraAxis, CameraField, CameraTransform, SceneManager } from './SceneManager';

export const deskLensRange = { min: 12, max: 85 } as const;

export const deskCameraAngles = { top: -84, front: -60 } as const;

export class CameraManager {
 private readonly position = { x: 0, y: 4.4, z: .61 };
 private requestedTilt: number = deskCameraAngles.top;
 private focalLength: number | null = null;
 private manual = false;

 constructor(private readonly manager: SceneManager) {}

 private fieldOfView() {
  if(this.focalLength!==null)return THREE.MathUtils.radToDeg(
   2*Math.atan(this.manager.camera.getFilmHeight()/(2*this.focalLength)),
  );
  const angle=THREE.MathUtils.clamp(this.requestedTilt,deskCameraAngles.top,deskCameraAngles.front);
  const progress=THREE.MathUtils.inverseLerp(deskCameraAngles.top,deskCameraAngles.front,angle);
  const aspect=Math.max(1,this.manager.camera.aspect);
  const tabletopFov=THREE.MathUtils.radToDeg(2*Math.atan(Math.max(.4,.78/aspect)));
  const boardFov=Math.min(88,THREE.MathUtils.radToDeg(2*Math.atan(1.28/aspect)));
  return THREE.MathUtils.lerp(tabletopFov,Math.max(tabletopFov,boardFov),progress);
 }

 tiltHead(degrees: number, immediate = false) {
  this.manual=false;
  this.requestedTilt=THREE.MathUtils.clamp(degrees,deskCameraAngles.top,deskCameraAngles.front);
  this.manager.moveCameraTransform({
   position:this.position,rotation:{x:this.requestedTilt,y:0,z:0},
  },this.fieldOfView(),immediate);
 }

 edit(field: CameraField, axis: CameraAxis, value: number) {
  if(!Number.isFinite(value))return;
  this.manual=true;
  this.manager.setTransform(field,axis,value);
  this.requestedTilt=this.manager.readTransform().rotation.x;
  this.fitViewport();
 }

 recall(transform: CameraTransform) {
  this.manual=true;
  this.requestedTilt=transform.rotation.x;
  this.manager.moveCameraTransform(transform,this.fieldOfView());
 }

 setFocalLength(value: number | null) {
  if(value!==null&&!Number.isFinite(value))return;
  this.focalLength=value===null ? null : THREE.MathUtils.clamp(value,deskLensRange.min,deskLensRange.max);
  this.fitViewport();
 }

 fitViewport() {
  this.manager.setCameraFov(this.fieldOfView());
 }

 /** Free look: drag turns the head left/right about the vertical and up/down, at any angle, with no
  *  switch of view on the way (the horizon stays level). */
 dragDeskView(horizontal: number, vertical: number) {
  const camera=this.manager.camera;
  this.manager.releaseCamera();
  const look=new THREE.Euler().setFromQuaternion(camera.quaternion,'YXZ');
  look.y-=THREE.MathUtils.degToRad(horizontal*.24);
  look.x=THREE.MathUtils.clamp(look.x-THREE.MathUtils.degToRad(vertical*.24),-Math.PI/2+.01,Math.PI/2-.01);
  look.z=0;
  camera.quaternion.setFromEuler(look);
  camera.updateMatrixWorld(true);
  this.manual=true;
  this.requestedTilt=this.manager.readTransform().rotation.x;
  this.fitViewport();
 }

 /** Walk the camera forward (positive) or back along where it looks. */
 dolly(amount: number) {
  const camera=this.manager.camera;
  this.manager.releaseCamera();
  camera.position.addScaledVector(new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion),amount);
  camera.updateMatrixWorld(true);
  this.manual=true;
 }
}

export class DeskCameraBridge {
 readonly camera=new THREE.PerspectiveCamera(45,1,.01,20000);
 private fovOverride:number|null=null;
 setFov(value:number|null){this.fovOverride=value===null?null:THREE.MathUtils.clamp(value,15,90)}
 project(width:number,height:number,pitch:number,offset:number,camY:number,camZ:number,rotation={x:0,y:0,z:0}){
  const w=Math.max(1,width),h=Math.max(1,height);
  this.camera.aspect=w/h;
  this.camera.fov=this.fovOverride??THREE.MathUtils.radToDeg(2*Math.atan(h/3000));
  this.camera.updateProjectionMatrix();
  const perspective=h*this.camera.projectionMatrix.elements[5]/2;
  this.camera.position.set(-offset,-camY,perspective-camZ);
  this.camera.rotation.set(THREE.MathUtils.degToRad(rotation.x-pitch*90),THREE.MathUtils.degToRad(rotation.y),THREE.MathUtils.degToRad(rotation.z));
  this.camera.updateMatrixWorld(true);
  return {perspective,transform:`translate3d(${offset}px, ${pitch*height*.8+camY}px, ${camZ}px) rotateZ(${-rotation.z}deg) rotateY(${-rotation.y}deg) rotateX(${pitch*90-rotation.x}deg)`};
 }
}
