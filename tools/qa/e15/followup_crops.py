"""E15FU comparison crops with explicit inputs and no historical attach dependency."""
import argparse,json
from pathlib import Path
from images import crop_pair

p=argparse.ArgumentParser()
p.add_argument('--evidence',default='/work/evidence/e15fu')
args=p.parse_args();e=Path(args.evidence);out=e/'crops';out.mkdir(parents=True,exist_ok=True)
rows=[]
b=json.loads((e/'bench-base/metrics.json').read_text())
a={r['name']:r for r in json.loads((e/'bench-after/metrics.json').read_text())}
for before in b:
    after=a[before['name']];boxes=[r['box'] for r in before['rois']+after['rois']]
    left=max(0,min(v[0] for v in boxes)-8);top=max(0,min(v[1] for v in boxes)-8)
    right=min(639,max(v[2] for v in boxes)+8);bottom=min(359,max(v[3] for v in boxes)+8)
    roi=[left,top,right-left+1,bottom-top+1];name=before['name']
    panels=[e/'bench-base'/(name+'.png'),e/'bench-after'/(name+'.png')];target=out/(name+'.png')
    crop_pair(*panels,target,roi)
    rows.append({'file':str(target),'panels':list(map(str,panels)),'roi':roi,'scale':2,'filter':'nearest'})
for tier in [1,3]:
    world=e/f'world-t{tier}';summary=world/'summary.json'
    if not summary.exists():continue
    shots=json.loads(summary.read_text())['shots']
    before=next((s for s in shots if s['time']==10 and s['version']=='before'),None)
    after=next((s for s in shots if s['time']==10 and s['version']=='after'),None)
    if before and after:
        assert before['id']==after['id'] and before['camera']==after['camera'] and before['exposure']==after['exposure'],'unmatched world A/B'
        boxes=[s['lampBox'] for s in [before,after]]
        left=max(0,int(min(v[0] for v in boxes))-8);top=max(0,int(min(v[1] for v in boxes))-8)
        right=min(639,int(max(v[2] for v in boxes))+9);bottom=min(359,int(max(v[3] for v in boxes))+9)
        roi=[left,top,right-left+1,bottom-top+1];panels=[world/s['file'] for s in [before,after]];target=out/f'world_t{tier}_day.png'
        crop_pair(*panels,target,roi);rows.append({'file':str(target),'panels':list(map(str,panels)),'roi':roi,'scale':2,'filter':'nearest','actor':before['id']})
    for shot in shots:
        if shot['time']!=21:continue
        box=shot['lampBox'];left=max(0,int(box[0])-12);top=max(0,int(box[1])-12)
        right=min(639,int(box[2])+13);bottom=min(359,int(box[3])+13)
        roi=[left,top,right-left+1,bottom-top+1];panel=world/shot['file'];target=out/('world_'+shot['file'])
        # After-only inspection crop, never claimed as an A/B comparison.
        from images import read_png,write_png
        w,h,pixels=read_png(panel);x,y,rw,rh=roi
        crop=[pixels[(y+j//2)*w+x+i//2] for j in range(rh*2) for i in range(rw*2)]
        write_png(target,rw*2,rh*2,crop)
        rows.append({'file':str(target),'panels':[str(panel)],'roi':roi,'scale':2,'filter':'nearest','afterOnly':True,'actor':shot['id']})
(out/'inventory.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2))
print(json.dumps({'benchPairs':len(b),'crops':len(rows),'out':str(out)}))
