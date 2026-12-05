import * as THREE from 'three';
import {solid} from './GeometryFactory';
export type StitchSettings={width?:number;insetScale?:number};
export function notebookModel(cover:THREE.Material,paper:THREE.Material,binding:THREE.Material,showBookmark=true,stitchSettings:StitchSettings={}){
 const root=new THREE.Group();
 const coverThread=new THREE.MeshPhysicalMaterial({color:0xb49a79,roughness:.94,sheen:.35});
 const threadWidth=THREE.MathUtils.clamp(stitchSettings.width??.0032,.0005,.012);
 const frameScale=THREE.MathUtils.clamp(stitchSettings.insetScale??.85,.5,.98);
 const stitchGeometry=new THREE.CapsuleGeometry(threadWidth/2,.012,3,6);
 const stitchUp=new THREE.Vector3(0,1,0);
 const stitchMatrix=new THREE.Matrix4();
 const stitchRotation=new THREE.Quaternion();
 const stitchScale=new THREE.Vector3(1,1,1);
 for(const side of [-1,1]){
 const board=solid({width:1,height:.035,depth:1.5},cover,.016,3);
 board.position.set(side*.502,-.068,0);board.rotation.z=side*.018;root.add(board);
 // Independent sparse saddle stitches following the inset cover perimeter.
 const outline=new THREE.Path();const x=.5*frameScale,z=.75*frameScale,r=.023*frameScale;
 outline.moveTo(-x+r,-z);outline.lineTo(x-r,-z);outline.quadraticCurveTo(x,-z,x,-z+r);outline.lineTo(x,z-r);outline.quadraticCurveTo(x,z,x-r,z);outline.lineTo(-x+r,z);outline.quadraticCurveTo(-x,z,-x,z-r);outline.lineTo(-x,-z+r);outline.quadraticCurveTo(-x,-z,-x+r,-z);
 const count=64;const stitches=new THREE.InstancedMesh(stitchGeometry,coverThread,count);
 for(let i=0;i<count;i++){const u=(i+.5)/count,p=outline.getPointAt(u),t=outline.getTangentAt(u);stitchRotation.setFromUnitVectors(stitchUp,new THREE.Vector3(t.x,0,t.y).normalize());stitchMatrix.compose(new THREE.Vector3(p.x,.018,p.y),stitchRotation,stitchScale);stitches.setMatrixAt(i,stitchMatrix)}
 stitches.name='notebook-cover-stitch-frame';stitches.userData={threadWidth,frameScale};stitches.instanceMatrix.needsUpdate=true;stitches.castShadow=true;stitches.receiveShadow=true;board.add(stitches);
 }
 const pageRise=(u:number,v:number)=>.085*(1-Math.exp(-u*9))-.05*u*u+.012*Math.pow(Math.abs(v),5)+.0025*Math.sin(u*Math.PI)*Math.cos(v*Math.PI*2);
 const edge=new THREE.MeshPhysicalMaterial({color:0xe1d3b9,roughness:.88,vertexColors:true,side:THREE.DoubleSide});
 function curvedSheet(across: number, along: number) {
 const sheet=new THREE.PlaneGeometry(.94,1.44,across,along);sheet.rotateX(-Math.PI/2);
 const p=sheet.attributes.position;
 for(let i=0;i<p.count;i++){const u=1-Math.pow(1-sheet.attributes.uv.getX(i),1.25);p.setX(i,u*.94-.47);sheet.attributes.uv.setX(i,u);p.setY(i,pageRise(u,p.getZ(i)/.72))}
 sheet.computeVertexNormals();
 return sheet;
 }
 // Close the three exposed edges of the text block. The horizontal bands are paper
 // pigments, so the curves still pick up their highlights and shadows from scene lights.
 const edgePositions:number[]=[],edgeColors:number[]=[],edgeIndices:number[]=[];
 const perimeter:[number,number][]=[];
 for(let i=0;i<=48;i++)perimeter.push([i/48,-1]);
 for(let i=1;i<=24;i++)perimeter.push([1,-1+i/12]);
 for(let i=47;i>=0;i--)perimeter.push([i/48,1]);
 const rows=48;
 for(const [column,[u,v]] of perimeter.entries()){
 for(let row=0;row<=rows;row++){
 const grain=.975+(row%2===0?-.035:.012)+.005*Math.sin(row*3+column*.15);
 const curl=pageRise(u,v);
 edgePositions.push(u*.94-.47,THREE.MathUtils.lerp(-.058+curl*.20,.019+curl,row/rows),v*.72);
 edgeColors.push(grain,grain,grain);
 if(column>0&&row>0){
 const index=column*(rows+1)+row;
 edgeIndices.push(index,index-1,index-rows-2,index,index-rows-2,index-rows-1);
 }
 }
 }
 const blockEdge=new THREE.BufferGeometry();
 blockEdge.setAttribute('position',new THREE.Float32BufferAttribute(edgePositions,3));
 blockEdge.setAttribute('color',new THREE.Float32BufferAttribute(edgeColors,3));
 blockEdge.setIndex(edgeIndices);blockEdge.computeVertexNormals();
 const sheet=curvedSheet(96,32);
 const stackSheet=curvedSheet(32,8);
 for(const side of [-1,1]){
 const group=new THREE.Group();group.position.x=side*.48;if(side<0)group.rotation.y=Math.PI;
 const folios=new THREE.InstancedMesh(stackSheet,paper,4);
 for(let i=0;i<folios.count;i++)folios.setMatrixAt(i,new THREE.Matrix4().makeTranslation(0,-.033+i*.013,0));
 folios.instanceMatrix.needsUpdate=true;folios.receiveShadow=true;group.add(folios);
 const edges=new THREE.Mesh(blockEdge,edge);edges.castShadow=true;edges.receiveShadow=true;group.add(edges);
 const top=new THREE.Mesh(sheet,paper);top.position.y=.019;top.castShadow=true;top.receiveShadow=true;group.add(top);
 root.add(group);
 }
 const spine=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,1.46,32),binding);spine.rotation.x=Math.PI/2;spine.position.y=-.025;root.add(spine);
 const thread=new THREE.MeshPhysicalMaterial({color:0x92724e,roughness:.85});
 for(let i=0;i<9;i++){const z=-.61+i*.15;const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(-.04,.044,z-.018),new THREE.Vector3(0,.029,z),new THREE.Vector3(.04,.044,z+.018)]);root.add(new THREE.Mesh(new THREE.TubeGeometry(curve,12,.003,6,false),thread))}
 if(showBookmark){
 const ribbon=new THREE.PlaneGeometry(.065,.48,4,32);ribbon.rotateX(-Math.PI/2);const rp=ribbon.attributes.position;for(let i=0;i<rp.count;i++){const z=rp.getZ(i);rp.setY(i,.012-.043*Math.sin((z+.24)/.48*Math.PI))}ribbon.computeVertexNormals();
 const bookmark=new THREE.Mesh(ribbon,new THREE.MeshPhysicalMaterial({color:0x8c1728,roughness:.65,sheen:1,sheenColor:new THREE.Color(0xb84450),side:THREE.DoubleSide}));bookmark.position.set(.02,0,.91);root.add(bookmark);
 }
 return root;
}
