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
    # Contact sheets are presentation views; retain PNG for changed visual
    # comparisons and use JPEG for the unchanged compatibility matrix.
    if any(tag in name for tag in ['xiangqi','captures','knights','fish-bag','coach-landscape','coach-pc','flight-']):
        target=quality/Path(name).with_suffix('.jpg'); out.save(target,quality=88,optimize=True)
        old=quality/name
        if old.exists():old.unlink()
    else:out.save(quality/name,optimize=True)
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
                if profile!='landscape-t1' and kind.startswith('dark'):
                    out.resize((out.width*4,out.height*4),Image.Resampling.NEAREST).save(quality/(profile+'-'+table+'-'+kind+'-4x.png'),optimize=True)
            else:
                sheet(images,['Base RTX 4060','Final RTX 4060'],profile+'-'+table+'-'+kind+'.png',limit=450)
                if kind.startswith('knights') and profile!='landscape-t1':
                    bounds=(.22,.16,.59,.80) if profile=='pc-t3' else (.07,.24,.93,.72)
                    crops=[im.crop(tuple(round(v*(im.width if i%2==0 else im.height)) for i,v in enumerate(bounds))) for im in images]
                    out=Image.new('RGB',(max(im.width for im in crops)*2,max(im.height for im in crops)+24),(246,240,228));d=ImageDraw.Draw(out)
                    for n,im in enumerate(crops):out.paste(im,(n*crops[0].width,24));d.text((n*crops[0].width+8,6),['Base RTX','Final RTX'][n],fill=(31,43,45))
                    out.save(quality/(profile+'-'+table+'-'+kind+'-native.png'),optimize=True)
        files=[root/'raw'/'chess'/rev/'shots'/((('base-' if rev=='base' else '')+profile+'-'+table+'-ao-lease-crop.png')) for rev in ['base','final']]
        if all(f.exists() for f in files):sheet([Image.open(f) for f in files],['Base AO x0.3','Final AO x0.12'],profile+'-'+table+'-ao.png',limit=700)
    for hour in [10,21]:
        files=[root/'raw'/'chess'/rev/'shots'/((('base-' if rev=='base' else '')+profile+'-xiangqi-'+str(hour)+'.png')) for rev in ['base','final']]
        if all(f.exists() for f in files):sheet([Image.open(f) for f in files],['Base RTX','Final RTX'],profile+'-xiangqi-'+str(hour)+'.png',limit=450)
for hour in [10,21]:
    for name in ['idle','walk','run']:
        files=[root/'raw'/(rev+'-coach-portrait-'+str(hour)+'-'+name+'.png') for rev in ['base','final']]
        if all(f.exists() for f in files):sheet([Image.open(f).crop((0,120,1170,750)) for f in files],['Base RTX','Final RTX'],'coach-'+str(hour)+'-'+name+'.png',limit=450)
    files=[root/'raw'/(rev+'-fish-bag-'+str(hour)+'.png') for rev in ['base','final']]
    if all(f.exists() for f in files):sheet([Image.open(f) for f in files],['Base commerce entry','Final commerce entry'],'fish-bag-'+str(hour)+'.png',limit=390)
    for profile in ['landscape','pc']:
        files=[root/'raw'/(rev+'-coach-'+profile+'-'+str(hour)+'.png') for rev in ['base','final']]
        if all(f.exists() for f in files):sheet([Image.open(f) for f in files],['Base RTX','Final RTX'],'coach-'+profile+'-'+str(hour)+'.png',limit=450)
for rev in ['base','final']:
    files=[root/'raw'/(rev+'-coach-transition-'+label+'.png') for label in ['idle','touch-0','touch-1','touch-2','touch-3','touch-4','released']]
    if all(f.exists() for f in files):sheet([Image.open(f).crop((0,100,1170,750)) for f in files],[f.stem.split('transition-')[-1] for f in files],rev+'-coach-transition.png',limit=330,columns=4)
    for profile in ['portrait','landscape','pc']:
        for hour in [10,21]:
            files=[root/'raw'/(rev+'-kite-'+profile+'-'+str(hour)+'-square-r0-f'+str(f)+'.png') for f in [0,6,12,18,24,30,60,90]]
            available=[f for f in files if f.exists()]
            if available:sheet([Image.open(f) for f in available],[f.stem.split('-')[-1]+' (real rAF)' for f in available],rev+'-kite-'+profile+'-'+str(hour)+'.png',limit=180,columns=4)
            flights=[root/'raw'/(r+'-kite-'+profile+'-'+str(hour)+'-square-flight.png') for r in ['base','final']]
            if rev=='final' and all(f.exists() for f in flights):sheet([Image.open(f) for f in flights],['Base RTX','Final RTX'],'flight-'+profile+'-'+str(hour)+'.png',limit=450)
for kind,final in [('chess',root/'raw/chess/final/shots/pc-t3-lake-knights-21.png'),('kite',root/'raw/final-kite-portrait-10-square-flight.png'),('coach-day',root/'raw/final-coach-portrait-10-idle.png'),('coach-night',root/'raw/final-coach-portrait-21-idle.png')]:
    reference=root/'raw'/('reference-'+kind+'.png')
    if reference.exists() and final.exists():sheet([Image.open(reference),Image.open(final)],['Design reference','Final RTX 4060'],'reference-'+kind+'.png',limit=500)
for profile in ['portrait','landscape','pc']:
    for hour in [10,21]:
        files=[root/'raw'/(rev+'-kite-'+profile+'-'+str(hour)+'-square-r0-f'+str(frame)+'.png') for frame in [0,30,60] for rev in ['base','final']]
        if all(f.exists() for f in files):sheet([Image.open(f) for f in files],['Base f0','Final f0','Base f30','Final f30','Base f60','Final f60'],'kite-paired-'+profile+'-'+str(hour)+'.png',limit=180)
files=[root/'raw'/('final-kite-idle-'+str(hour)+'.png') for hour in [10,21]]
if all(f.exists() for f in files):sheet([Image.open(f).crop((0,180,1170,540)) for f in files],['Day idle strip','Night idle strip'],'kite-idle-contrast.png',limit=450)
manifest=[{'file':str(p.relative_to(root)),'bytes':p.stat().st_size} for p in quality.iterdir() if p.suffix in ['.png','.jpg']]
(root/'evidence'/'images.json').write_text(json.dumps(manifest,indent=2))
print(json.dumps({'images':len(manifest),'bytes':sum(p['bytes'] for p in manifest)}))
`;
const result=spawnSync('python',['-c',python,OUT],{encoding:'utf8'});console.log(result.stdout);if(result.status)throw Error(result.stderr);
