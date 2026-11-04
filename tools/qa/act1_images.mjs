// Pillow only rearranges/crops existing real-GPU pixels; it never renders game
// content. Zooms use nearest-neighbour, and the paired crops stay lossless.
import {spawnSync} from 'node:child_process';
import {OUT} from './act1_common.mjs';
const python=String.raw`
from pathlib import Path
from PIL import Image, ImageOps, ImageDraw
import json, sys
root=Path(sys.argv[1]); quality=root/'evidence'/'quality'; quality.mkdir(parents=True,exist_ok=True)
def sheet(images,labels,name,limit=650,columns=2):
    thumbs=[]
    for im in images:
        im=im.convert('RGB'); im.thumbnail((limit,limit*2),Image.Resampling.LANCZOS); thumbs.append(im)
    width=max(i.width for i in thumbs); height=max(i.height for i in thumbs)+30
    out=Image.new('RGB',(width*columns,height*((len(thumbs)+columns-1)//columns)),(246,240,228)); d=ImageDraw.Draw(out)
    for n,(im,label) in enumerate(zip(thumbs,labels)):
        x=n%columns*width; y=n//columns*height; d.text((x+8,y+8),label,fill=(31,43,45));out.paste(im,(x,y+30))
    out.save(quality/name,optimize=True)
for profile in ['portrait-t1','landscape-t1','pc-t3']:
    for table in ['opera','lake']:
        for kind in ['captures','captures-day','knights-21','knights-10','dark-on-dark-crop','dark-on-light-crop','light-on-dark-crop']:
            files=[root/'raw'/'chess'/rev/'shots'/((('base-' if rev=='base' else '')+profile+'-'+table+'-'+kind+'.png')) for rev in ['base','final']]
            if not all(f.exists() for f in files):continue
            images=[Image.open(f) for f in files]
            if 'crop' in kind:
                width=max(i.width for i in images);height=max(i.height for i in images)
                out=Image.new('RGB',(width*2,height+24),(246,240,228));d=ImageDraw.Draw(out)
                for n,im in enumerate(images):out.paste(im,(n*width,24));d.text((n*width+8,6),['Base RTX','Final RTX'][n],fill=(31,43,45))
                out.save(quality/(profile+'-'+table+'-'+kind+'-1x.png'),optimize=True)
                out.resize((out.width*4,out.height*4),Image.Resampling.NEAREST).save(quality/(profile+'-'+table+'-'+kind+'-4x.png'),optimize=True)
            else:sheet(images,['Base RTX 4060','Final RTX 4060'],profile+'-'+table+'-'+kind+'.png')
for hour in [10,21]:
    for name in ['idle','walk','run']:
        files=[root/'raw'/(rev+'-coach-portrait-'+str(hour)+'-'+name+'.png') for rev in ['base','final']]
        if all(f.exists() for f in files):sheet([Image.open(f).crop((0,120,1170,750)) for f in files],['Base RTX','Final RTX'],'coach-'+str(hour)+'-'+name+'.png',limit=585)
for rev in ['base','final']:
    for profile in ['portrait','landscape','pc']:
        for hour in [10,21]:
            files=[root/'raw'/(rev+'-kite-'+profile+'-'+str(hour)+'-square-r0-f'+str(f)+'.png') for f in [0,6,12,18,24,30,60,90]]
            available=[f for f in files if f.exists()]
            if available:sheet([Image.open(f) for f in available],[f.stem.split('-')[-1]+' (real rAF)' for f in available],rev+'-kite-'+profile+'-'+str(hour)+'.png',limit=260,columns=4)
manifest=[{'file':str(p.relative_to(root)),'bytes':p.stat().st_size} for p in quality.glob('*.png')]
(root/'evidence'/'images.json').write_text(json.dumps(manifest,indent=2))
print(json.dumps({'images':len(manifest),'bytes':sum(p['bytes'] for p in manifest)}))
`;
const result=spawnSync('python',['-c',python,OUT],{encoding:'utf8'});console.log(result.stdout);if(result.status)throw Error(result.stderr);
