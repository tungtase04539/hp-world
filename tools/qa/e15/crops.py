"""200% nearest-neighbour inspection crops, base left / E15 right / audit rightmost."""
from pathlib import Path
import json, sys
sys.path.insert(0,str(Path(__file__).parent))
from images import crop_pair
E=Path('/work/evidence/e15');O=Path('/work/evidence/quality/e15');O.mkdir(parents=True,exist_ok=True)
rows=[]
base=json.loads((E/'bench-base/metrics.json').read_text());after={r['name']:r for r in json.loads((E/'bench-after/metrics.json').read_text())}
for b in base:
    a=after[b['name']];boxes=[r['box'] for r in b['rois']+a['rois']];x=max(0,min(r[0] for r in boxes)-8);y=max(0,min(r[1] for r in boxes)-8);right=min(639,max(r[2] for r in boxes)+8);bottom=min(359,max(r[3] for r in boxes)+8);roi=[x,y,right-x+1,bottom-y+1]
    out=O/('bench_'+b['name']+'.png');f1=E/'bench-base'/(b['name']+'.png');f2=E/'bench-after'/(a['name']+'.png');crop_pair(f1,f2,out,roi)
    rows.append({'file':str(out),'panels':[str(f1),str(f2)],'roi':roi,'scale':2,'filter':'nearest','source':'projected lens union + 8px'})
for tier in [1,3]:
    b=E/f'veh-base-t{tier}/summary.json';a=E/f'veh-after-t{tier}/summary.json'
    if not b.exists() or not a.exists():continue
    bs=json.loads(b.read_text())['shots'];aa=json.loads(a.read_text())['shots']
    for i,(u,v) in enumerate(zip(bs,aa)):
        kind='bike' if u['type'] in ['bike','motorbike'] else 'car';ref=Path(f'/work/attach/A17-in/ref/t{tier}_night__veh_{kind}.png');roi=[120,105,360,190];out=O/f'world_t{tier}_{i:02d}_{kind}.png';f1=b.parent/u['file'];f2=a.parent/v['file']
        if not f1.exists() or not f2.exists():continue
        crop_pair(f1,f2,out,roi,ref)
        rows.append({'file':str(out),'panels':[str(f1),str(f2),str(ref)],'roi':roi,'scale':2,'filter':'nearest','reference':'Audit normalized to 640x360 by nearest sampling before crop; context reference, different traffic agent.','base_agent':u,'after_agent':v})
for tier,time in [(1,21),(3,21),(3,10)]:
    b=E/f'bridge-base-t{tier}-{time}';a=E/f'bridge-after-t{tier}-{time}'
    for name in ['driver','quarter']:
        if not (b/(name+'.png')).exists() or not (a/(name+'.png')).exists():continue
        roi=[160,80,320,220];out=O/f'bridge_t{tier}_{time}_{name}.png';crop_pair(b/(name+'.png'),a/(name+'.png'),out,roi);rows.append({'file':str(out),'panels':[str(b/(name+'.png')),str(a/(name+'.png'))],'roi':roi,'scale':2,'filter':'nearest'})
(O/'crops.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2))
print(json.dumps({'crops':len(rows),'bytes':sum(p.stat().st_size for p in O.glob('*'))}))

# Audit reference panels are contextual, with independent ROIs, never photometry inputs.
from images import read_png,write_png
for tier in [1,3]:
    for kind,model in [('car','sedan'),('bike','underbone')]:
        name=f't{tier}_{model}_rear_night';br=next(r for r in base if r['name']==name);ar=after[name];boxes=[r['box'] for r in br['rois']+ar['rois']]
        x=max(0,min(r[0] for r in boxes)-8);y=max(0,min(r[1] for r in boxes)-8);rw=min(639,max(r[2] for r in boxes)+8)-x+1;rh=min(359,max(r[3] for r in boxes)+8)-y+1
        inputs=[(E/'bench-base'/(name+'.png'),[x,y,rw,rh]),(E/'bench-after'/(name+'.png'),[x,y,rw,rh]),(Path(f'/work/attach/A17-in/ref/t{tier}_night__veh_{kind}.png'),[200,120,250,160])]
        panels=[]
        for path,roi in inputs:
            iw,ih,p=read_png(path);rx,ry,ww,hh=roi;s=iw/640;panels.append((ww*2,hh*2,[p[min(ih-1,int((ry+j//2)*s))*iw+min(iw-1,int((rx+i//2)*s))] for j in range(hh*2) for i in range(ww*2)]))
        width=sum(q[0] for q in panels);height=max(q[1] for q in panels);pixels=[]
        for yy in range(height):
            for ww,hh,pp in panels:pixels.extend(pp[yy*ww:(yy+1)*ww] if yy<hh else [(18,22,28)]*ww)
        out=O/f'audit_t{tier}_{kind}_rear.png';write_png(out,width,height,pixels)
        rows.append({'file':str(out),'panels':[{'file':str(f),'roi':roi,'normalizeWidth':640} for f,roi in inputs],'scale':2,'filter':'nearest','reference':'Contextual A17 image; different agent and camera. Not a photometry comparison.'})
(O/'crops.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2))
