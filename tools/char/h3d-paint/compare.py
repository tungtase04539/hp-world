"""Four-column review sheet. Missing Paint is explicitly marked, never substituted."""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path('C:/Users/Admin/hp-world-work/char/h3d')
concept = Image.open(next((ROOT.parent / 'concept').glob('*sunburst*.png'))).convert('RGB')
font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 19)
small = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 15)
W,H = 340,430
sheet = Image.new('RGB',(W*4,H*10+80),(40,40,43))
d = ImageDraw.Draw(sheet)
for col, title in enumerate(('Concept','MakeHuman v3','Hunyuan projection','Hunyuan Paint turbo')):
    d.text((col*W+8,10),title,font=font,fill='white')
result = json.loads((ROOT / 'paint-results.json').read_text(encoding='utf-8-sig'))
status = result['status']
d.text((12,42),f'Paint status: {status}; original rig/geometry retained only after successful export',font=small,fill='#ffcf80')
def fit(im):
    im = im.convert('RGB')
    im.thumbnail((W,H-28),Image.Resampling.LANCZOS)
    t = Image.new('RGB',(W,H),(48,48,51))
    t.paste(im,((W-im.width)//2,(H-28-im.height)//2))
    return t
for sex,cid in enumerate(('N1_Nam','N1_Nu')):
    for j,view in enumerate(('front','q34','side','back','face')):
        ref = concept.crop((0,715,220,990) if sex==0 else (790,715,1005,990)) if view=='face' else Image.open(ROOT/'input'/f'{cid}_{view}_plain.png')
        imgs = [ref,Image.open(ROOT.parent/'out_v3/render'/f'{cid}_{view}.png'),Image.open(ROOT/'out/render'/f'{cid}_{view}.png')]
        paint = ROOT/'out/render_paint'/f'{cid}_{view}.png'
        valid = status == 'painted' and paint.exists() and paint.stat().st_mtime >= result['started_at_epoch']
        if valid:
            imgs.append(Image.open(paint))
        row = sex*5+j
        for col,im in enumerate(imgs):
            sheet.paste(fit(im),(col*W,80+row*H))
        if not valid:
            d.text((3*W+20,80+row*H+H//2),f'NO PAINT RESULT ({status})',font=small,fill='#ffcf80')
        for col in range(4):
            d.text((col*W+8,80+row*H+H-25),f'{cid} / {view}',font=small,fill='white')
sheet.save(ROOT.parent/'h3d_paint_compare.jpg',quality=92)
sheet.resize((1088,3504)).save(ROOT/'paint-comparison-small.jpg',quality=90)
