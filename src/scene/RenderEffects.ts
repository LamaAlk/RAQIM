import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SceneManager } from './SceneManager';
export class RenderEffects {
 readonly composer:EffectComposer;
 private output=new OutputPass();
 constructor(private manager:SceneManager){
 const {renderer,scene,camera}=manager;
 this.composer=new EffectComposer(renderer);
 this.composer.addPass(new RenderPass(scene,camera));
 this.composer.addPass(this.output);
 }
 resize(w:number,h:number){this.composer.setPixelRatio(this.manager.renderer.getPixelRatio());this.composer.setSize(w,h)}
 render(){this.composer.render()}
 dispose(){this.output.dispose();this.composer.dispose()}
}
