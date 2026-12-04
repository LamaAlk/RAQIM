import { CanvasTexture, SRGBColorSpace } from 'three';
import type { DailyTimelineEntry, NotebookPaperStyle } from '../types';

export type NotebookAgenda = {
  entries: readonly DailyTimelineEntry[];
  paper: NotebookPaperStyle;
  font: string;
};

const pageWidth = 768;
const pageHeight = 1152;
const margin = 48;
const line = 44;
const hourHeight = 2 * line;
const arabicTime = new Intl.NumberFormat('ar-SA', { minimumIntegerDigits: 2, useGrouping: false });

export function paperVectors(ctx: CanvasRenderingContext2D, paper: NotebookPaperStyle) {
  ctx.strokeStyle = 'rgba(108,90,65,.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for(let x=0;x<pageWidth;x+=6){ctx.moveTo(x+.5,0);ctx.lineTo(x+.5,pageHeight);}
  for(let y=0;y<pageHeight;y+=6){ctx.moveTo(0,y+.5);ctx.lineTo(pageWidth,y+.5);}
  ctx.stroke();

  ctx.strokeStyle = 'rgba(76,95,98,.35)';
  ctx.fillStyle = 'rgba(76,95,98,.46)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for(let y=margin;y<=pageHeight-margin;y+=line){
    if(paper==='ruled'||paper==='grid'){
      ctx.moveTo(margin,y);ctx.lineTo(pageWidth-margin,y);
    }
    if(paper==='dotted')for(let x=margin;x<=pageWidth-margin;x+=line){
      ctx.moveTo(x+2,y);ctx.arc(x,y,2,0,Math.PI*2);
    }
  }
  if(paper==='grid')for(let x=pageWidth-margin;x>=margin;x-=line){
    ctx.moveTo(x,margin);ctx.lineTo(x,pageHeight-margin);
  }
  if(paper==='dotted')ctx.fill();else ctx.stroke();
}

async function photo(url?:string) {
  if(!url)return undefined;
  const image=new Image();
  image.src=url;
  try{await image.decode();return image}catch{return undefined}
}

function fitText(ctx:CanvasRenderingContext2D,text:string,x:number,y:number,width:number) {
  if(width<=0)return;
  const characters=Array.from(text.replace(/\s+/g,' ').trim());
  if(ctx.measureText(characters.join('')).width<=width){
    ctx.fillText(characters.join(''),x,y);
    return;
  }
  let lo=0,hi=characters.length;
  while(lo<hi){
    const mid=Math.ceil((lo+hi)/2);
    if(ctx.measureText(characters.slice(0,mid).join('')+'…').width<=width)lo=mid;else hi=mid-1;
  }
  if(lo>0)ctx.fillText(characters.slice(0,lo).join('')+'…',x,y);
}

export async function makeNotebookAgenda(agenda:NotebookAgenda, firstHour:0|12) {
  const canvas=document.createElement('canvas');
  canvas.width=pageWidth;canvas.height=pageHeight;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Notebook canvas unavailable');
  const hours=Array.from({length:12},(_,i)=>firstHour+i);
  const items=agenda.entries.filter(entry=>hours.includes(entry.hourNum));
  const font=`27px ${agenda.font}`;
  const [,images]=await Promise.all([
    document.fonts.load(font,'حدث ٠١٢٣٤٥٦٧٨٩').catch(()=>[]),
    Promise.all(items.map(async entry=>[entry,await photo(entry.imageDataUrl)] as const)),
  ]);
  const photos=new Map(images);
  paperVectors(ctx,agenda.paper);

  for(const hour of hours){
    const top=margin+(hour-firstHour)*hourHeight;
    ctx.direction='rtl';ctx.textAlign='right';ctx.font=font;
    ctx.fillStyle='#655349';
    ctx.fillText(arabicTime.format(hour)+':٠٠',pageWidth-margin,top+32);

    const events=items.filter(entry=>entry.hourNum===hour).sort((a,b)=>(a.startMinute??0)-(b.startMinute??0));
    const width=(pageWidth-2*margin-95)/Math.max(1,events.length);
    events.forEach((entry,index)=>{
      const right=pageWidth-margin-95-index*width;
      const left=right-width+5;
      ctx.save();
      ctx.beginPath();ctx.rect(left,top+4,width-8,hourHeight-8);ctx.clip();
      ctx.fillStyle=entry.colorHex||'#8d7354';ctx.globalAlpha=.24;
      ctx.fillRect(left,top+4,width-8,hourHeight-8);ctx.globalAlpha=1;
      const image=photos.get(entry);
      if(image){
        const inset=6, size=Math.min(70,width*.29);
        const scale=Math.max(size/image.width,size/image.height);
        const crop=size/scale;
        ctx.drawImage(image,(image.width-crop)/2,(image.height-crop)/2,crop,crop,left+inset,top+9,size,size);
      }
      const textWidth=width-(image?Math.min(70,width*.29)+24:18);
      ctx.fillStyle='#30231d';ctx.font=font;
      fitText(ctx,entry.title,right-8,top+34,textWidth);
      if(entry.note){
        ctx.font=`22px ${agenda.font}`;
        fitText(ctx,entry.note,right-8,top+68,textWidth);
      }
      ctx.restore();
    });
  }
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}
