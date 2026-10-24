"""Build actual review sheets. Missing renders raise, never fabricate placeholders.

Review expects meshy/out/{sex}_{A,B,selected}/render/{view}.png.
Animation mode recursively reads render report.json files with sampled frames.
"""
import argparse
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path('C:/Users/Admin/hp-world-work')
VIEWS = ('front','q34','side','back','face')
W,H = 340,430
FONT = ImageFont.truetype('C:/Windows/Fonts/arial.ttf',19)
SMALL = ImageFont.truetype('C:/Windows/Fonts/arial.ttf',15)

def tile(path, label):
    im = Image.open(path).convert('RGB'); im.thumbnail((W,H-28),Image.Resampling.LANCZOS)
    out = Image.new('RGB',(W,H),(48,48,51)); out.paste(im,((W-im.width)//2,(H-28-im.height)//2))
    ImageDraw.Draw(out).text((8,H-25),label,font=SMALL,fill='white')
    return out

def compare(candidates=False):
    titles = ['Concept','Hunyuan HYBRID','Meshy A / multi-image','Meshy B / single-image']
    if not candidates: titles.append('Meshy selected / rigged')
    sheet = Image.new('RGB',(len(titles)*W,10*H+80),(40,40,43)); d = ImageDraw.Draw(sheet)
    for col,title in enumerate(titles):
        d.text((col*W+8,12),title,font=FONT,fill='white')
    d.text((12,43),'Original reference | same neutral lighting / cameras for 3D review',font=SMALL,fill='#ffcf80')
    for sexidx,(sex,cid) in enumerate((('male','N1_Nam'),('female','N1_Nu'))):
        for j,view in enumerate(VIEWS):
            reference = ROOT/'meshy/input'/f'{sex}_{view}{"" if view == "face" else "_cropped"}.png'
            paths = [reference,ROOT/'char/h3d/out/render_hybrid'/f'{cid}_{view}.png']
            paths += [ROOT/'meshy/out'/f'{sex}_{variant}'/'render'/f'{view}.png' for variant in (('A','B') if candidates else ('A','B','selected'))]
            for col,path in enumerate(paths): sheet.paste(tile(path,f'{sex} / {view}'),(col*W,80+(sexidx*5+j)*H))
    path = ROOT/('meshy/candidates.jpg' if candidates else 'char/meshy_compare.jpg'); sheet.save(path,quality=94); print(path)

def animation():
    rows = []
    for reportpath in sorted((ROOT/'meshy/out').rglob('report.json')):
        if reportpath.parent.name != 'render' or not reportpath.parent.parent.name.endswith('_selected'): continue
        data = json.loads(reportpath.read_text(encoding='utf-8'))
        groups = {}
        for frame in data.get('frames',[]): groups.setdefault(frame['action'],[]).append(frame)
        for name,frames in groups.items(): rows.append((reportpath.parent.parent.name,name,frames))
    if not rows: raise RuntimeError('No actual animation frames found')
    order = {name:index for index,name in enumerate(('Idle','Walk','Run','Wave','Phone','Sit','SitDown','Stand'))}
    rows.sort(key=lambda row:(0 if row[0].startswith('male') else 1,order.get(row[1],99),row[1]))
    sheet = Image.new('RGB',(3*W,80+len(rows)*H),(40,40,43)); d=ImageDraw.Draw(sheet)
    d.text((12,15),'Meshy animation / 3 frames per action',font=FONT,fill='white')
    for row,(tag,name,frames) in enumerate(rows):
        for col,frame in enumerate(frames[:3]):
            sheet.paste(tile(frame['path'],f'{tag}: {name} / frame {frame["frame"]}'),(col*W,80+row*H))
    path = ROOT/'char/meshy_anim_sheet.jpg'; sheet.save(path,quality=94); print(path)

if __name__ == '__main__':
    p=argparse.ArgumentParser();p.add_argument('--animation',action='store_true');p.add_argument('--candidates',action='store_true');args=p.parse_args()
    animation() if args.animation else compare(args.candidates)
