from pathlib import Path
from PIL import Image,ImageDraw
root=Path('C:/Users/Admin/hp-world-work/npc4')
out=Image.new('RGB',(1440,1152),'#20242a');draw=ImageDraw.Draw(out)
for row,id in enumerate(['P7','P8']):
 for col,view in enumerate(['front','side','back','face']):
  p=root/'renders'/id/(view+'.png')
  if not p.exists():continue
  im=Image.open(p).convert('RGB');im.thumbnail((360,540));out.paste(im,(col*360,row*576));draw.text((col*360+8,row*576+544),id+' '+view+' / actual GLB CPU render',fill='white')
out.save(root/'expand_bases_contact.jpg',quality=90)
