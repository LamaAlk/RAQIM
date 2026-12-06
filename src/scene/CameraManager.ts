import * as THREE from 'three';
import type { CameraAxis, CameraField, CameraTransform, SceneManager } from './SceneManager';

export const deskLensRange = { min: 12, max: 85 } as const;

export const deskCameraAngles = { top: -84, front: -60 } as const;

export class CameraManager {
 private readonly position = { x: 0, y: 4.4, z: .61 };
 private requestedTilt: number = deskCameraAngles.top;
 private focalLength: number | null = null;
 private manual = false;
 private locks = new Set<string>();
 setLocks(locks:readonly string[]){this.locks=new Set(locks)}
 private constrain(next:CameraTransform):CameraTransform {const current=this.manager.readTransform();for(const field of ['position','rotation'] as const)for(const axis of ['x','y','z'] as const)if(this.locks.has(`${field}.${axis}`))next[field][axis]=current[field][axis];return next;}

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

 tiltHead(degrees: number, immediate = false, bypassLocks = false) {
  this.manual=false;
  this.requestedTilt=THREE.MathUtils.clamp(degrees,deskCameraAngles.top,deskCameraAngles.front);
  const target:CameraTransform={position:{...this.position},rotation:{x:this.requestedTilt,y:0,z:0}};
  this.manager.moveCameraTransform(bypassLocks?target:this.constrain(target),this.fieldOfView(),immediate);
 }

 edit(field: CameraField, axis: CameraAxis, value: number) {
  if(!Number.isFinite(value)||this.locks.has(`${field}.${axis}`))return;
  this.manual=true;
  this.manager.setTransform(field,axis,value);
  this.requestedTilt=this.manager.readTransform().rotation.x;
  this.fitViewport();
 }

 recall(transform: CameraTransform, bypassLocks=false) {
  this.manual=true;
  this.requestedTilt=transform.rotation.x;
  this.manager.moveCameraTransform(bypassLocks?{position:{...transform.position},rotation:{...transform.rotation}}:this.constrain({position:{...transform.position},rotation:{...transform.rotation}}),this.fieldOfView());
 }

 setFocalLength(value: number | null, bypassLocks=false) {
  if((!bypassLocks&&this.locks.has('lens'))||(value!==null&&!Number.isFinite(value)))return;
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
  const old=new THREE.Euler().setFromQuaternion(camera.quaternion,'YXZ');
  for(const axis of ['x','y','z'] as const)if(this.locks.has(`rotation.${axis}`))look[axis]=old[axis];
  if(!this.locks.has('rotation.z'))look.z=old.z;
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
  const move=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion).multiplyScalar(amount);
  for(const axis of ['x','y','z'] as const)if(this.locks.has(`position.${axis}`))move[axis]=0;
  camera.position.add(move);
  camera.updateMatrixWorld(true);
  this.manual=true;
 }
}
