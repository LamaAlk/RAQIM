import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {solid,framedBoard,bookPage,bendPage,triangleCount,MAX_TRIANGLES_PER_MESH} from '../src/scene/GeometryFactory';
import {createRoomGraph} from '../src/scene/SceneGraph';
import type {SceneManager} from '../src/scene/SceneManager';
test('geometry dimensions and page endpoints',()=>{
 const m=new THREE.MeshBasicMaterial();
 assert.throws(()=>solid({width:0,height:1,depth:1},m));
 const b=solid({width:2,height:3,depth:4},m);
 assert.deepEqual(new THREE.Box3().setFromObject(b).getSize(new THREE.Vector3()).toArray(),[2,3,4]);
 const frame=framedBoard(8,3,.2,.2,m,m);assert.equal(frame.children.length,5);
 const p=bookPage(2,3,m);bendPage(p,2,Math.PI,0);
 const pos=p.geometry.attributes.position;assert.ok(Math.abs(pos.getX(24)+2)<1e-6);
 b.geometry.dispose();p.geometry.dispose();frame.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose()});m.dispose();
});
test('room hierarchy, transform validation and cycle prevention',()=>{
 const scene=new THREE.Scene(),objects=new Map<string,THREE.Object3D>();
 const manager={scene,objects,register(id:string,o:THREE.Object3D,parent?:string){o.userData.sceneId=id;(parent?objects.get(parent)!:scene).add(o);objects.set(id,o);return o}} as unknown as SceneManager;
 const graph=createRoomGraph(manager);
 assert.equal(graph.get('board').parent,graph.get('wall'));
 assert.equal(graph.get('books').parent,graph.get('table'));
 assert.throws(()=>graph.attach('table','books'));
 assert.throws(()=>graph.transform('table',{position:[NaN,0,0]}));
 graph.transform('table',{position:[1,2,3]});
 assert.deepEqual(graph.get('books').getWorldPosition(new THREE.Vector3()).toArray(),[1,2,3]);
});

test('configurable geometry budget',()=>{
 const m=new THREE.MeshBasicMaterial();
 const low=bookPage(2,3,m);assert.equal(triangleCount(low.geometry),48);
 const high=bookPage(2,3,m,1000,1000);assert.equal(triangleCount(high.geometry),MAX_TRIANGLES_PER_MESH);
 const rounded=solid({width:2,height:3,depth:4},m,.1,2);assert.ok(triangleCount(rounded.geometry)>12);
 for(const mesh of [low,high,rounded])mesh.geometry.dispose();m.dispose();
});
