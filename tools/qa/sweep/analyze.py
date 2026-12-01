"""Pixel heuristics are review candidates, not proof of missing textures or z-fighting."""
import json, sys, html, math
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageStat
import numpy as np

def metrics(a,b,c):
    # Lower scene band excludes sky; large clipped areas merit review.
    a=a.convert('RGB');b=b.convert('RGB');c=c.convert('RGB')
    box=(0,int(a.height*.28),a.width,a.height)
    pixels=np.asarray(a.crop(box));n=pixels.shape[0]*pixels.shape[1]
    white=float(np.mean(np.min(pixels,axis=2)>247))
    bright=float(np.mean((np.min(pixels,axis=2)>220)&((np.max(pixels,axis=2).astype(np.int16)-np.min(pixels,axis=2))<20)))
    black=float(np.mean(np.max(pixels,axis=2)<5))
    pink=float(np.mean((pixels[:,:,0]>200)&(pixels[:,:,2]>180)&(pixels[:,:,1]<65)))
    def changed(im):
        return float(np.mean(np.max(np.asarray(im.crop(box)),axis=2)>40))
    control=changed(ImageChops.difference(a,b));micro=changed(ImageChops.difference(b,c))
    return dict(white=white,bright=bright,black=black,pink=pink,control=control,micro=micro,excess=max(0,micro-control))

def main(out):
    rows=[];findings=[]
    for log in out.glob('*.jsonl'):
        for line in log.read_text(encoding='utf-8').splitlines():
            r=json.loads(line);f=out/r['file'];stem=f.with_suffix('')
            with Image.open(f) as a,Image.open(str(stem)+'-control.jpg') as b,Image.open(str(stem)+'-micro.jpg') as c:r['pixels']=metrics(a,b,c)
            candidates=list(r['findings']);m=r['pixels']
            for example in r.get('traffic',{}).get('examples',[]):
                kind,x,z=example
                if math.hypot(x-r['point']['x'],z-r['point']['z'])<80:
                    candidates.append(dict(type='actor-'+kind,score=82,detail={'actor':[x,z],'frozen':True,'review':'conservative collision test; verify live movement'},source='js/traffic.js spawnAgent / parkedHit'))
            for key,threshold,kind in [('white',.035,'saturated-surface'),('bright',.12,'bright-neutral-surface'),('black',.3,'black-texture-or-shadow'),('pink',.002,'pink-texture'),('excess',.015,'z-fighting-or-parallax')]:
                if m[key]>threshold:candidates.append(dict(type=kind,score=min(90,45+m[key]*150),detail=m,source='pixel heuristic; inspect mesh using __hp.pick'))
            # One highest-scoring candidate per view and spatial/type dedup below.
            for c in candidates:findings.append({**c,'view':r['id'],'file':r['file'],'point':r['point'],'quality':r['quality'],'tod':r['tod']})
            rows.append(r)
    for structural in out.glob('*-structural.json'):
        quality=structural.name.split('-')[0]
        for f in json.loads(structural.read_text(encoding='utf-8')).get('geometry',[]):
            if not f.get('detail',{}).get('samples'):continue
            v=f['detail']['samples'][0]['vertices'];x=sum(p[0] for p in v)/3;z=sum(p[2] for p in v)/3
            choices=[r for r in rows if r['quality']==quality and r['tod']=='day']
            if not choices:continue
            r=min(choices,key=lambda r:math.hypot(r['point']['x']-x,r['point']['z']-z))
            findings.append({**f,'score':55,'view':r['id'],'file':r['file'],'point':{'x':x,'z':z},'quality':quality,'tod':'day'})
    live_count=0
    for log in (out/'live').glob('*.json'):
        data=json.loads(log.read_text(encoding='utf-8'));quality=data['quality']
        for i,r in enumerate(data['rows']):
            live_count+=1
            for kind,x,z in r.get('traffic',{}).get('examples',[]):
                findings.append({'type':'live-actor-'+kind,'score':84,'source':'js/traffic.js check / movement / parkedHit','detail':{'actor':[x,z],'check':r['traffic'],'review':True},'view':f'live-{quality}-{i}','file':r['file'],'point':r['point'],'quality':quality,'tod':'day'})
    findings.sort(key=lambda r:r['score'],reverse=True)
    unique=[];seen=set()
    for f in findings:
        k=(f['type'],round(f['point']['x']/35),round(f['point']['z']/35))
        if k in seen:continue
        unique.append(f);seen.add(k)
    top=unique[:40]
    (out/'findings.json').write_text(json.dumps(dict(views=len(rows),live_views=live_count,candidates=len(findings),unique=len(unique),top=top,findings=unique),ensure_ascii=False,indent=2),encoding='utf-8')
    sheet=Image.new('RGB',(1200, len(top)//4*205+(205 if len(top)%4 else 0)), '#18202a');draw=ImageDraw.Draw(sheet)
    cards=[]
    for i,f in enumerate(top):
        p=f['point'];x=i%4*300;y=i//4*205
        with Image.open(out/f['file']) as im:im.thumbnail((298,166));sheet.paste(im,(x,y))
        label=f"{i+1}. {f['type']} ({p['x']},{p['z']})"
        draw.text((x+3,y+168),label,fill='white');draw.text((x+3,y+183),f"{f['quality']} {f['tod']} score={f['score']:.0f}",fill='white')
        cards.append(f'<article><h3>{html.escape(label)}</h3><a href="{f["file"]}"><img src="{f["file"]}"></a><p>{html.escape(f["view"])}</p><pre>{html.escape(json.dumps(f,ensure_ascii=False,indent=2))}</pre></article>')
    if top:sheet.save(out/'top40.jpg',quality=88)
    (out/'quick_review.html').write_text('<meta charset="utf-8"><title>QA sweep</title><style>body{background:#18202a;color:white;font:14px sans-serif}main{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}img{width:100%}pre{white-space:pre-wrap;font-size:11px}</style><h1>Top 40 review candidates</h1><p>Heuristics require visual confirmation. White/black can be legitimate; microcamera differences include parallax. Sign spelling requires manual review.</p><main>'+''.join(cards)+'</main>',encoding='utf-8')
    coverage=[]
    for r in rows:
        p=r['point'];label=f"{r['id']} ({p['x']}, {p['z']})"
        coverage.append(f'<article data-label="{html.escape(label,quote=True)}"><a href="{r["file"]}"><img loading="lazy" src="{r["file"]}"></a><p>{html.escape(label)}</p></article>')
    (out/'coverage.html').write_text('<meta charset="utf-8"><title>Sweep coverage</title><style>body{background:#18202a;color:white;font:13px sans-serif}main{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}img{width:100%}input{width:70%;padding:12px}</style><h1>All captured views</h1><a href="quick_review.html">Ranked suspects</a><p>Filter by quality, landmark, grid, water or coordinates:</p><input oninput="for(const c of document.querySelectorAll(\'article\'))c.hidden=!c.dataset.label.includes(this.value)"><main>'+''.join(coverage)+'</main>',encoding='utf-8')
    print(json.dumps(dict(views=len(rows),candidates=len(findings),unique=len(unique),top=len(top))))

if __name__=='__main__':main(Path(sys.argv[1]))
