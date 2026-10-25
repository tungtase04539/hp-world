"""Make a review sheet from the six paired views; screenshots remain outside Git."""
import json
import sys
from pathlib import Path
from html import escape
from PIL import Image, ImageDraw, ImageFont

out=Path(sys.argv[1] if len(sys.argv)>1 else 'C:/Users/Admin/hp-world-work/phaseD/fix-lamps-ref/after')
views=json.loads((out/'views.json').read_text(encoding='utf-8'))
font_path=Path('C:/Windows/Fonts/segoeui.ttf')
font=ImageFont.truetype(str(font_path),18) if font_path.exists() else ImageFont.load_default()
sheet=Image.new('RGB',(1280,60+len(views)*390),'#111722')
draw=ImageDraw.Draw(sheet)
draw.text((15,12),'FIX-LAMPS | BEFORE / AFTER | same camera, 04:48',(240,240,240),font=font)
html=['<!doctype html><meta charset="utf-8"><title>FIX-LAMPS</title><style>body{background:#111722;color:#eee;font:16px system-ui;max-width:1440px;margin:auto}img{width:49%}a{color:#9cf}section{margin:30px 0}code{white-space:pre-wrap}</style><h1>FIX-LAMPS</h1><p>Left: before. Right: after. Original placements are scanned before batching/culling.</p>']
for i,v in enumerate(views):
    label=v['id']+f" | ({v['x']:.1f}, {v['z']:.1f}), yaw {v['yaw']:.3f}"
    draw.text((12,65+i*390),label,fill='#eeeeee',font=font)
    for j,phase in enumerate(('before','after')):
        name=phase+'-'+v['id']+'.png'
        im=Image.open(out/name).convert('RGB').resize((640,360))
        sheet.paste(im,(j*640,90+i*390))
    html.append('<section><h2>'+escape(label)+'</h2>'+''.join(f'<a href="{p}-{v["id"]}.png"><img src="{p}-{v["id"]}.png"></a>' for p in ('before','after'))+'</section>')
html.append('<p><a href="source-string-on.png">String variant on</a> / <a href="source-string-off.png">String variant off</a> / <a href="audit-after.csv">All placements CSV</a> / <a href="audit-after.json">Full audit</a></p>')
sheet.save(out/'QUICK_SHEET.jpg',quality=92)
(out/'index.html').write_text('\n'.join(html),encoding='utf-8')
tour=sorted((out/'tour').glob('tour-*.png'))
if tour:
    contact=Image.new('RGB',(1280,210*((len(tour)+3)//4)),'#111722')
    pen=ImageDraw.Draw(contact)
    for i,p in enumerate(tour):
        x=(i%4)*320;y=(i//4)*210
        pen.text((x+4,y+2),p.stem.replace('tour-',''),fill='white',font=font)
        contact.paste(Image.open(p).convert('RGB').resize((320,180)),(x,y+27))
    contact.save(out/'tour'/'CONTACT.jpg',quality=90)
print(out/'QUICK_SHEET.jpg')
