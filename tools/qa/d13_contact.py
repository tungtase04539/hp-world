from pathlib import Path
from PIL import Image, ImageDraw
import json
import sys

root=Path(__file__).resolve().parents[3]
results=root/'d13-results'
slot=sys.argv[1] if len(sys.argv)>1 else 'igpu'
for tier in ['lite','auto','full']:
    a=results/f'{slot}-{tier}-before1'
    b=results/f'{slot}-{tier}-after1'
    if not (a/'measurements.json').exists() or not (b/'measurements.json').exists():continue
    ar=json.loads((a/'measurements.json').read_text());br=json.loads((b/'measurements.json').read_text())
    if ar.get('weatherPinned')!='clear' or br.get('weatherPinned')!='clear':continue
    ids=[r['view']['id'] for r in ar['rows']]
    ids=[v for v in ids if (a/f'{v}.png').exists() and (b/f'{v}.png').exists()]
    for page in range((len(ids)+7)//8):
        batch=ids[page*8:page*8+8]
        canvas=Image.new('RGB',(1280,4*210),'#20242a');d=ImageDraw.Draw(canvas)
        for i,name in enumerate(batch):
            for side,folder in enumerate([a,b]):
                x=(i%2*2+side)*320;y=i//2*210
                canvas.paste(Image.open(folder/f'{name}.png').convert('RGB').resize((320,180)),(x,y))
                d.text((x+5,y+184),f'{tier} / {name} / {"A" if side==0 else "B"}',fill='white')
        canvas.save(root/f'd13-contact-{slot}-{tier}-{page}.jpg',quality=92)
    ea=results/f'{slot}-{tier}-beforeExtra1';eb=results/f'{slot}-{tier}-afterExtra1'
    if (ea/'street_extra_4.png').exists() and (eb/'street_extra_4.png').exists():
        canvas=Image.new('RGB',(1280,630),'#20242a');d=ImageDraw.Draw(canvas)
        for i in range(5):
            for side,folder in enumerate([ea,eb]):
                x=(i%2*2+side)*320;y=i//2*210
                canvas.paste(Image.open(folder/f'street_extra_{i}.png').convert('RGB').resize((320,180)),(x,y))
                d.text((x+4,y+184),f'{slot}/{tier} street_extra_{i} / {"A" if side==0 else "B"}',fill='white')
        canvas.save(root/f'd13-contact-{slot}-{tier}-street.jpg',quality=92)
a=results/'igpu-lite-before1';b=results/'igpu-lite-afterH'
if all((folder/'far_7.png').exists() and json.loads((folder/'measurements.json').read_text()).get('weatherPinned')=='clear' for folder in [a,b]):
    canvas=Image.new('RGB',(1280,840),'#20242a');d=ImageDraw.Draw(canvas)
    for i in range(8):
        for side,folder in enumerate([a,b]):
            x=(i%2*2+side)*320;y=i//2*210
            canvas.paste(Image.open(folder/f'far_{i}.png').convert('RGB').resize((320,180)),(x,y));d.text((x+5,y+184),f'far_{i} / {"baseline" if side==0 else "horizon experiment"}',fill='white')
    canvas.save(root/'d13-horizon-contact.jpg',quality=92)
tour=root/'d13-tour'
shots=sorted(tour.glob('tour-*.png'))
if shots:
    canvas=Image.new('RGB',(1280,((len(shots)+3)//4)*210),'#20242a');d=ImageDraw.Draw(canvas)
    for i,p in enumerate(shots):
        x=i%4*320;y=i//4*210;canvas.paste(Image.open(p).convert('RGB').resize((320,180)),(x,y));d.text((x+4,y+184),p.stem,fill='white')
    canvas.save(root/'d13-tour-contact.jpg',quality=92)
print('wrote D13 comparison sheets to',root)
