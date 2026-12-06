import os, re, subprocess, shutil, math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import cairosvg, io
root=Path('asset-gallery'); root.mkdir(exist_ok=True)
paths=[Path(s) for s in subprocess.check_output(['git','ls-files','-z']).decode().split('\0') if re.search(r'\.(png|jpe?g|webp|svg|gif|avif|hdr)$',s,re.I)]
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',13)
bold=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',18)
def preview(p):
 if p.suffix.lower()=='.svg': return Image.open(io.BytesIO(cairosvg.svg2png(url=str(p),output_width=256,output_height=190)))
 if p.suffix.lower()=='.hdr':
  out=subprocess.check_output(['convert',str(p),'-auto-level','-resize','256x190','png:-'],stderr=subprocess.DEVNULL)
  return Image.open(io.BytesIO(out))
 return Image.open(p)
def category(p):
 s=str(p)
 if '/covers/' in s:return '02-covers'
 if '/textures/' in s:return '03-textures'
 if '/lighting/' in s:return '04-lighting'
 if '/binder/' in s or '/commode/' in s:return '05-model-maps'
 if '/plates/' in s:return '06-plates'
 return '01-brand-and-interface'
from collections import defaultdict
groups=defaultdict(list)
for p in paths:groups[category(p)].append(p)
for cat,items in sorted(groups.items()):
 cols=4; w=280; h=240
 canvas=Image.new('RGB',(cols*w,64+math.ceil(len(items)/cols)*h),'#f4f1ec')
 d=ImageDraw.Draw(canvas);d.text((18,17),f'RAQIM | {cat} | {len(items)} assets',fill='#26231e',font=bold)
 for i,p in enumerate(items):
  x=(i%cols)*w;y=64+(i//cols)*h
  d.rounded_rectangle((x+8,y+4,x+w-8,y+h-6),radius=7,fill='white',outline='#d5cfc5')
  try:
   im=preview(p).convert('RGBA');im.thumbnail((w-28,174))
   canvas.paste(im,(x+(w-im.width)//2,y+10+(174-im.height)//2),im)
  except Exception as e:
   d.text((x+18,y+85),'Preview unavailable',font=font,fill='#8a4230')
   print(p,e)
  label=p.name
  if len(label)>33:label=label[:30]+'...'
  d.text((x+15,y+190),label,fill='#24211d',font=font)
  d.text((x+15,y+211),f'{p.stat().st_size/1024:.1f} KB',fill='#655e54',font=font)
  dst=root/'originals'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,dst)
 canvas.save(root/(cat+'.png'))
print(f'Gallery: {len(paths)} image files; {len(groups)} contact sheets')
