import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
const roots={before:path.resolve(process.env.RAQIM_BEFORE_DIST||'/tmp/raqim-before/dist'),current:path.resolve('dist')};
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json','.woff':'font/woff','.woff2':'font/woff2','.glb':'model/gltf-binary','.hdr':'application/octet-stream'};
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  const [,which,...parts]=url.pathname.split('/');
  const root=roots[which];if(!root){res.writeHead(404);res.end();return;}
  const target=path.resolve(root,parts.join('/')||'index.html');
  if(target!==root&&!target.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  const body=await fs.readFile(target);
  res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(body);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(4180,'127.0.0.1',r));
let browser;
const results=[];
try{
 browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const which of ['before','current','current','before']){
  const context=await browser.newContext({viewport:{width:1180,height:820},deviceScaleFactor:2,hasTouch:true});
  const page=await context.newPage();
  const errors=[],failed=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>failed.push({url:r.url().slice(0,180),reason:r.failure()?.errorText}));
  await page.addInitScript(()=>{
   window.__deskObserved={firstCanvas:null,loaderSeen:false,ready:null,frames:[]};
   const step=t=>{
    const p=window.__deskObserved;
    const canvas=document.querySelector('[data-desk-projection="3d"] canvas');
    const loader=document.querySelector('.desk-loading-book');
    if(loader)p.loaderSeen=true;
    if(canvas&&p.firstCanvas===null)p.firstCanvas=performance.now();
    if(canvas&&p.loaderSeen&&!loader&&p.ready===null)p.ready=performance.now();
    if(p.ready!==null&&p.frames.length<61)p.frames.push(t);
    if(p.frames.length<61)requestAnimationFrame(step);
   };
   requestAnimationFrame(step);
  });
  try{
   await page.goto('http://127.0.0.1:4180/'+which+'/?profile=1',{waitUntil:'domcontentloaded',timeout:120000});
   await page.waitForFunction(()=>window.__deskObserved?.ready!==null&&window.__deskObserved?.ready!==undefined,undefined,{timeout:180000});
   await page.waitForFunction(()=>window.__deskObserved.frames.length>=61,undefined,{timeout:120000}).catch(()=>{});
   const data=await page.evaluate(()=>{
    const p=window.__deskObserved;
    const gaps=p.frames.slice(1).map((t,i)=>t-p.frames[i]).sort((a,b)=>a-b);
    const resources=performance.getEntriesByType('resource');
    return {readyMs:p.ready,firstCanvasMs:p.firstCanvas,frameMedianMs:gaps[Math.floor(gaps.length/2)]??null,frameP95Ms:gaps[Math.max(0,Math.ceil(gaps.length*.95)-1)]??null,resourceCount:resources.length,transferBytes:resources.reduce((sum,r)=>sum+(r.transferSize||0),0),profile:window.raqimPerformanceReport?.()??null};
   });
   results.push({which,...data,errors,failed});
   await page.screenshot({path:'desk-'+which+'.png',timeout:30000}).catch(()=>{});
  }catch(e){results.push({which,error:String(e),errors,failed});}
  finally{await context.close();}
 }
 console.log('RAQIM_FULL_DESK_BENCHMARK',JSON.stringify(results,null,2));
 await fs.writeFile('desk-benchmark.json',JSON.stringify(results,null,2));
 assert.ok(results.every(r=>Number.isFinite(r.readyMs)),'Full desk did not become ready in all runs');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
