import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const tracked=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
const asset=/\.(png|jpe?g|webp|gif|svg|avif|ktx2|hdr|exr|fbx|obj|glb|gltf|mtl|stl|3ds|dae)$/i;
const text=/\.(tsx?|jsx?|mjs|cjs|css|scss|html?|json|webmanifest|md|txt|ya?ml)$/i;
const sources=tracked.filter(p=>text.test(p)&&!p.includes('lock')&&!p.startsWith('scripts/asset-reference-audit')).map(p=>({path:p,body:fs.readFileSync(p,'utf8').toLowerCase()}));
const dynamic=sources.filter(s=>/import\.meta\.glob|require\.context|new url\(\s*`|(?:import|fetch)\(\s*`/.test(s.body)&&/asset|texture|material|model|cover|\.webp|\.glb|\.fbx|\.obj/.test(s.body));
const report=tracked.filter(p=>asset.test(p)).map(p=>{
 const file=path.basename(p).toLowerCase(),stem=file.replace(/\.[^.]+$/,'');
 const refs=sources.filter(s=>s.path!==p&&(s.body.includes(file)||s.body.includes(stem))).map(s=>s.path);
 const inScope=/^src\/assets\/(textures|covers|plates|lighting|binder|commode)\//.test(p)||(/^src\/assets\//.test(p)&&/\.(fbx|obj|glb|gltf|stl|3ds|dae)$/i.test(p));
 // Any dynamic loader touching assets makes unmatched files uncertain. Public files
 // remain protected because their external links and service-worker usage may not be visible.
 const possibleDynamic=dynamic.map(s=>s.path);
 const status=refs.length?'referenced':!inScope?'protected':possibleDynamic.length?'needs-review':'unreferenced';
 return {path:p,bytes:fs.statSync(p).size,status,refs,possibleDynamic:status==='needs-review'?possibleDynamic:[]};
});
const candidates=report.filter(x=>x.status==='unreferenced');
const totals={files:report.length,bytes:report.reduce((n,x)=>n+x.bytes,0),candidates:candidates.length,candidateBytes:candidates.reduce((n,x)=>n+x.bytes,0)};
fs.writeFileSync('asset-audit.json',JSON.stringify({totals,assets:report},null,2));
console.log(JSON.stringify({totals,candidates},null,2));
if(process.argv.includes('--prune')&&candidates.length){
 execFileSync('git',['rm','--',...candidates.map(x=>x.path)],{stdio:'inherit'});
}
