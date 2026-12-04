import { MaterialManager, type SurfaceKind } from './MaterialManager';
import { PARTS, readParts, partColor, partMaterial, type PartKey, type PartsState } from '../utils/partsStore';
import { finishColor, finishMaps } from './SurfaceMaps';
import { materialTile } from '../utils/materialLibrary';
const kinds:Record<PartKey,SurfaceKind>={'notebook-cover':'leather','notebook-paper':'paper','notebook-binding':'leather','calendar-paper':'paper','calendar-leather':'leather',whiteboard:'paper','board-frame':'wood',pins:'metal',notes:'paper',table:'wood',wall:'paper'};
const finishes = {
 table: 'wood', wall: 'plaster', 'notebook-paper': 'paper', 'calendar-paper': 'paper',
} as const;
const previewColors: Partial<Record<PartKey,string>> = {
 wall:'#dedbd5', 'notebook-paper':'#f2e9d7', 'notebook-cover':'#543422',
 'notebook-binding':'#5b3528', 'calendar-paper':'#e8dfcc', 'calendar-leather':'#424d43',
};
export type PreviewCover = { colorUrl?: string; normalUrl?: string };
export class RaqimMaterialBridge {
 readonly manager:MaterialManager;
 private signatures=new Map<string,string>();
 private notebookCover:PreviewCover={};
 setNotebookCover(cover:PreviewCover){this.notebookCover=cover;return this.sync()}
 private listener=()=>{void this.sync().catch(this.onError)};
 constructor(private onError:(error:unknown)=>void=console.error,anisotropy=8,maxTextureSize=4096){
 this.manager=new MaterialManager(anisotropy,maxTextureSize);
 for(const p of PARTS)this.manager.create(p.key,kinds[p.key]);
 window.addEventListener('raqim-parts-change',this.listener);
 }
 async sync(state:PartsState=readParts()){
 const tasks:Promise<void>[]=[];
 for(const p of PARTS){
 const l=state.looks?.[p.key]||{},lib=partMaterial(p.key,state),pattern=l.repeatPattern||{};
 const finish=l.mat==='none'?undefined:finishes[p.key as keyof typeof finishes];
 const color=state.colors[p.key]||previewColors[p.key]||partColor(p.key,state);
 const cover=p.key==='notebook-cover'?this.notebookCover:undefined;
 const source=l.img||cover?.colorUrl||(lib?materialTile(lib):finish?finishColor(finish,color):null);
 const maps=finish&&!l.img&&!lib?.image?finishMaps(finish):null;
 const repeat=100/Math.max(1,l.scale??100);
 this.manager.update(p.key,{color:source?'#ffffff':partColor(p.key,state),repeatX:repeat,repeatY:repeat,rotation:pattern.angle??0,mirrorX:!!pattern.mirror,mirrorY:!!pattern.mirror,flipX:!!pattern.flipX,flipY:!!pattern.flipY,roughness:(l.rough??(cover?.normalUrl?83:finish==='wood'?60:finish?94:70))/100,sheen:cover?.normalUrl?.length ? .42 : 0,clearcoat:(l.sheen??0)/100,bumpScale:(l.reliefDepth??50)/100*.03,resolution:l.textureResolution??0});
 for(const [kind,url] of [['map',source],['bumpMap',l.bump||null],['normalMap',l.bump?null:cover?.normalUrl??maps?.normal??null],['roughnessMap',maps?.roughness??null]] as const){
 const key=p.key+'/'+kind,signature=JSON.stringify([url,l.textureResolution??0]);
 if(this.signatures.get(key)===signature)continue;
 this.signatures.set(key,signature);
 tasks.push(this.manager.setMap(p.key,kind,url).catch(error=>{if(this.signatures.get(key)===signature)this.signatures.delete(key);throw error}));
 }
 }
 await Promise.all(tasks);
 }
 get(key:PartKey){return this.manager.get(key)}
 dispose(){window.removeEventListener('raqim-parts-change',this.listener);this.manager.dispose();this.signatures.clear()}
}
