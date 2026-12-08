import {addImage} from './asset-store.mjs';
import {newRecipe,defaultMap} from './material-core.mjs';
export const REFERENCE_LIBRARY=[
 {id:'cow-brown-short',label:'جلد بقر بني — وبر قصير',preset:'furShort',albedo:'cowhide-brown.webp',normal:'fur-normal-01.webp',furAlpha:'fur-alpha-combed.webp'},
 {id:'cow-black-combed',label:'جلد بقر أسود — ممشط',preset:'furLong',albedo:'cowhide-black.webp',normal:'fur-normal-02.webp',furAlpha:'fur-alpha-combed.webp'},
 {id:'cow-brown-tuft',label:'جلد بقر بني — وبر متكتل',preset:'furTuft',albedo:'cowhide-brown.webp',normal:'fur-normal-03.webp',furAlpha:'fur-alpha-loose.webp'}
];
// These are independent user-supplied reference maps, not a registered PBR scan set.
export async function loadLibraryRecipe(entry,baseURL){const r=newRecipe(entry.preset);for(const k of ['albedo','normal','furAlpha'])if(entry[k]){const response=await fetch(new URL(entry[k],baseURL));if(!response.ok)throw Error(`Missing library asset ${entry[k]}`);const b=await response.blob(),assetId=await addImage(b);r.maps[k]=defaultMap(assetId,k);if(k==='normal')r.maps[k].tileCM=3;}
 return r;
}
