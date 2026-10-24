"""Assemble identical-camera before/after crops into the requested review JPEG."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
ROOT=Path('C:/Users/Admin/hp-world-work')
R=ROOT/'meshy/out/polish_compare'
FONT='C:/Windows/Fonts/arial.ttf'
def font(n):return ImageFont.truetype(FONT,n)
rows=[('face_front','Cận mặt / chính diện'),('face_q34','Cận mặt / góc 3/4'),('axilla_wave','Nách khi vẫy tay / Wave khung 43'),('hand_front','Bàn tay / chính diện'),('hand_q34','Bàn tay / góc 3/4'),('wide_wave','Toàn thân khi vẫy tay')]
W=2000;cell=500;rh=538
sheet=Image.new('RGB',(W,100+rh*(len(rows)+1)),(36,39,44));d=ImageDraw.Draw(sheet)
d.text((20,10),'N1 Meshy — chỉnh mặt, nách, tay và tóc',font=font(29),fill='white')
for col,t in enumerate(['NAM — TRƯỚC','NAM — SAU','NỮ — TRƯỚC','NỮ — SAU']):d.text((col*cell+18,58),t,font=font(23),fill=(232,211,162))
for row,(view,label) in enumerate(rows):
 y=100+row*rh;d.text((16,y+5),label,font=font(23),fill='white')
 for col,(cid,phase) in enumerate([('Nam','before'),('Nam','after'),('Nu','before'),('Nu','after')]):sheet.paste(Image.open(R/f'{cid}_{phase}_{view}.png').convert('RGB').resize((cell,cell),Image.Resampling.LANCZOS),(col*cell,y+38))
y=100+len(rows)*rh;d.text((16,y+5),'Tóc nữ: nghiêng TRƯỚC / SAU; sau gáy TRƯỚC / SAU',font=font(23),fill='white')
for col,(view,phase) in enumerate([('hair_side','before'),('hair_side','after'),('hair_back','before'),('hair_back','after')]):sheet.paste(Image.open(R/f'Nu_{phase}_{view}.png').convert('RGB').resize((cell,cell),Image.Resampling.LANCZOS),(col*cell,y+38))
out=ROOT/'char/n1_polish_compare.jpg';sheet.save(out,quality=93);print(out)
