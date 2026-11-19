"""NQWIN1: private local before/after evidence; no source-photo pixels enter the repo."""
import json,sys
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw
root=Path('/Users/macstudio/hp-world-work/jobs-out/WIN_SHARED')
label=sys.argv[1]
r=json.loads((root/(label+'_capture.json' if label.startswith('win2_') else 'capture_'+label+'.json')).read_text())
for run in r['runs']:
    assert run.get('ok') and not run['pageErrors'] and not run['errors'] and not run['http']
    for shot in run['shots']:
        cam=shot['camera']
        if cam in ('N124','N039','N037','N047'):continue
        before=sys.argv[2] if len(sys.argv)>2 else 'before-extra' if cam.startswith('D4_veranda_') else 'before'
        src=[root/f'{before}_T{run["tier"]}_{run["time"]}_{cam}.jpg',root/shot['file']]
        if not src[0].exists():
            print('PAIR_SOURCE_MISSING',cam,run['tier'],run['time']);continue
        canvas=Image.new('RGB',(1600,750),'#17212b');d=ImageDraw.Draw(canvas)
        d.text((20,16),f'NQWIN2 | {cam} | T{run["tier"]} | {run["time"]} | same fixed camera | Apple Metal | 0 page errors',fill='white')
        for i,p in enumerate(src):
            im=ImageOps.contain(Image.open(p).convert('RGB'),(780,680))
            canvas.paste(im,(i*800+10+(780-im.width)//2,58+(680-im.height)//2))
            d.text((i*800+18,38),('BEFORE d5c6fe7' if i==0 else 'AFTER '+r['version']['sha'][:9]),fill='white')
        out=root/f'{label}_pair_T{run["tier"]}_{run["time"]}_{cam}.jpg';canvas.save(out,quality=86,optimize=True)
        assert out.stat().st_size<=2_000_000
print('PAIRED_SHEETS_OK',label)
