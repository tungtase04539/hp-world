"""Compose the owner review sheets; source concept is reference-only."""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import argparse
p=argparse.ArgumentParser(); p.add_argument('--root', required=True); a=p.parse_args()
r=Path(a.root); concept=Image.open(next((r/'concept').glob('*sunburst*.png'))).convert('RGB')
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',22)
def fit(im,w,h):
    im=im.copy(); im.thumbnail((w,h),Image.Resampling.LANCZOS)
    tile=Image.new('RGB',(w,h),(45,45,48)); tile.paste(im,((w-im.width)//2,(h-im.height)//2)); return tile
def render(cid,view,version): return Image.open(r/('out_v'+str(version))/'render'/(cid+'_'+view+'.png')).convert('RGB')
W,H=420,520
sheet=Image.new('RGB',(3*W,4*H+42),(35,35,38)); d=ImageDraw.Draw(sheet)
d.text((10,8),'Concept | Version 2 | Version 3',font=font,fill='white')
for k,cid in enumerate(('N1_Nam','N1_Nu')):
    x0=0 if k==0 else 800
    refs=[concept.crop((x0,0,x0+245,710)),concept.crop((0,715,220,990) if k==0 else (790,715,1005,990))]
    for j,view in enumerate(('front','face')):
        row=k*2+j
        for col,im in enumerate([refs[j],render(cid,view,2),render(cid,view,3)]): sheet.paste(fit(im,W,H),(col*W,42+row*H))
sheet.save(r/'n1v3_compare.jpg',quality=92)
cellw,cellh=350,690
sheet=Image.new('RGB',(4*cellw,2*(cellh+30)+42),(35,35,38)); d=ImageDraw.Draw(sheet)
d.text((10,8),'Version 3 - natural pose: front / three-quarter / side / rear',font=font,fill='white')
for row,cid in enumerate(('N1_Nam','N1_Nu')):
    for col,view in enumerate(('front','q34','side','back')):
        x,y=col*cellw,42+row*(cellh+30)
        sheet.paste(fit(render(cid,view,3),cellw,cellh),(x,y))
        d.text((x+8,y+cellh),cid+' '+view,font=font,fill='white')
sheet.save(r/'n1v3_sheet_views.jpg',quality=92)
