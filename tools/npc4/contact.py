from PIL import Image,ImageOps,ImageDraw,ImageFont
from pathlib import Path
R=Path('C:/Users/Admin/hp-world-work/npc4')
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',22)
labels=['Front','Side','Back','3/4','Face','Variant 1 + face B','Variant 2 + face B']
names=['front','side','back','q34','face','variant1','variant2']
w,h=220,330
sheet=Image.new('RGB',(7*w,6*(h+35)),(35,38,43));d=ImageDraw.Draw(sheet)
for row,id in enumerate(['P1','P2','P3','P4','P5','P6']):
 for col,(name,label) in enumerate(zip(names,labels)):
  f=R/'renders'/id/(name+'.png')
  if f.exists():
   im=Image.open(f).convert('RGB');sheet.paste(ImageOps.fit(im,(w,h)),(col*w,row*(h+35)))
  d.text((col*w+5,row*(h+35)+h+3),id+' '+label,font=font,fill='white')
sheet.save(R/'pilot_contact.jpg',quality=93)
# Keep generated concepts separately, clearly labeled as input rather than 3D output.
concept=Image.new('RGB',(4*w,6*(h+35)),(35,38,43));d=ImageDraw.Draw(concept)
for row,id in enumerate(['P1','P2','P3','P4','P5','P6']):
 for col,v in enumerate(['front','side','back','q34']):
  f=R/'concept'/f'npc4_{id}_{v}.png'
  if f.exists():concept.paste(ImageOps.fit(Image.open(f).convert('RGB'),(w,h)),(col*w,row*(h+35)))
  d.text((col*w+5,row*(h+35)+h+3),id+' CONCEPT '+v,font=font,fill='white')
concept.save(R/'concept_contact.jpg',quality=90)

motion=Image.new('RGB',(4*w,6*(h+35)),(35,38,43));d=ImageDraw.Draw(motion)
for row,id in enumerate(['P1','P2','P3','P4','P5','P6']):
 for col,frame in enumerate([0,24,47,66]):
  f=R/'renders'/id/'motion'/f'{frame:04d}.png'
  if f.exists():motion.paste(ImageOps.fit(Image.open(f).convert('RGB'),(w,h)),(col*w,row*(h+35)))
  d.text((col*w+5,row*(h+35)+h+3),id+' frame '+str(frame),font=font,fill='white')
motion.save(R/'motion_contact.jpg',quality=92)
