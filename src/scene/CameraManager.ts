import * as THREE from 'three';
import type { SceneManager } from './SceneManager';

export const deskLensRange = { min: 12, max: 85 } as const;

export const deskCameraAngles = { top: -84, front: -60 } as const;

export class CameraManager {
 private readonly position = new THREE.Vector3(0, 4.4, .61);
 private readonly look = new THREE.Vector3();
 private requestedTilt: number = deskCameraAngles.top;
 private focalLength: number | null = null;

 constructor(private readonly manager: SceneManager) {}

 tiltHead(degrees: number, immediate = false) {
  const angle = THREE.MathUtils.clamp(degrees, deskCameraAngles.top, deskCameraAngles.front);
  this.requestedTilt=angle;
  const radians = THREE.MathUtils.degToRad(angle);
  const progress = THREE.MathUtils.inverseLerp(deskCameraAngles.top, deskCameraAngles.front, angle);
  this.look.set(0, Math.sin(radians), -Math.cos(radians)).multiplyScalar(4.1).add(this.position);
  const aspect = Math.max(1, this.manager.camera.aspect);
  const tabletopFov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(.4, .78 / aspect)));
  const boardFov = Math.min(88, THREE.MathUtils.radToDeg(2 * Math.atan(1.28 / aspect)));
  const autoFov=THREE.MathUtils.lerp(tabletopFov, Math.max(tabletopFov, boardFov), progress);
  const fov=this.focalLength===null ? autoFov : THREE.MathUtils.radToDeg(
   2*Math.atan(this.manager.camera.getFilmHeight()/(2*this.focalLength)),
  );
  this.manager.moveCamera(this.position, this.look, fov, { immediate });
 }

 setFocalLength(value: number | null) {
  if(value!==null&&!Number.isFinite(value))return;
  this.focalLength=value===null ? null : THREE.MathUtils.clamp(value,deskLensRange.min,deskLensRange.max);
  this.fitViewport();
 }

 fitViewport() {
  this.tiltHead(this.requestedTilt, true);
 }

 dragDeskView(vertical: number) {
  this.tiltHead(THREE.MathUtils.radToDeg(this.manager.camera.rotation.x) - vertical * .24, true);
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
