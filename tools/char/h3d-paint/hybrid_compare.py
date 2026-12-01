"""Same 4 columns x 10 rows as turn 3, substituting hybrid for MakeHuman."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from hybrid import concept_path

ROOT = Path('C:/Users/Admin/hp-world-work/char/h3d')
concept = Image.open(concept_path()).convert('RGB')
W, H = 340, 430
sheet = Image.new('RGB', (4*W, 10*H+80), (40,40,43))
d = ImageDraw.Draw(sheet)
font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 19)
small = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 15)
for col, title in enumerate(('Concept', 'Hunyuan projection', 'Paint turbo', 'HYBRID')):
    d.text((col*W+8,10), title, font=font, fill='white')
d.text((12,42), 'Existing Paint + depth-tested concept / close-up face; same rig, geometry, lighting', font=small, fill='#ffcf80')

def fit(im):
    im = im.convert('RGB')
    im.thumbnail((W,H-28), Image.Resampling.LANCZOS)
    tile = Image.new('RGB',(W,H),(48,48,51))
    tile.paste(im,((W-im.width)//2,(H-28-im.height)//2))
    return tile

for sex, cid in enumerate(('N1_Nam','N1_Nu')):
    for j, view in enumerate(('front','q34','side','back','face')):
        ref = concept.crop((0,715,220,990) if sex == 0 else (790,715,1005,990)) if view == 'face' else Image.open(ROOT/'input'/f'{cid}_{view}_plain.png')
        images = [ref]+[Image.open(ROOT/'out'/folder/f'{cid}_{view}.png') for folder in ('render','render_paint','render_hybrid')]
        row = sex*5+j
        for col, im in enumerate(images):
            sheet.paste(fit(im),(col*W,80+row*H))
            d.text((col*W+8,80+row*H+H-25), f'{cid} / {view}',font=small,fill='white')
sheet.save(ROOT.parent/'h3d_hybrid_compare.jpg',quality=94)
sheet.resize((1088,3504)).save(ROOT/'hybrid-comparison-small.jpg',quality=92)
