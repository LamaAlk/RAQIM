import * as THREE from 'three';
import { bendPage } from './GeometryFactory';
export class BookEngine {
 private frame=0;
 private opening=0;
 private turning=false;
 private disposed=false;
 constructor(private cover:THREE.Object3D,private page:THREE.Mesh<THREE.PlaneGeometry>,private width:number,private onPage:(direction:1|-1)=>void){}
 private animate(duration:number,step:(t:number)=>void,done:()=>void){
 cancelAnimationFrame(this.frame);const start=performance.now();
 const tick=(now:number)=>{if(this.disposed)return;const t=Math.min(1,(now-start)/duration);step(t*t*(3-2*t));if(t<1)this.frame=requestAnimationFrame(tick);else done()};
 this.frame=requestAnimationFrame(tick);
 }
 setOpen(open:boolean){if(this.turning||this.disposed)return;const from=this.opening,to=open?Math.PI:0;this.animate(650,t=>{this.opening=THREE.MathUtils.lerp(from,to,t);this.cover.rotation.z=this.opening},()=>{})}
 turn(direction:1|-1){if(this.turning||this.disposed||this.opening<Math.PI-.01)return;this.turning=true;this.page.visible=true;
 this.animate(850,t=>{const angle=direction===1?t*Math.PI:(1-t)*Math.PI;bendPage(this.page,this.width,angle,Math.sin(t*Math.PI)*.85)},()=>{this.page.visible=false;this.turning=false;this.onPage(direction)});
 }
 dispose(){this.disposed=true;cancelAnimationFrame(this.frame)}
}
