"""Evidence sheet for eight matched street views on each of two GPUs."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json
R=Path('C:/Users/Admin/hp-world-work/imga');font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',20)
views=json.loads((R/'A_views.json').read_text())
sheet=Image.new('RGB',(2560,8*390),(235,235,230));d=ImageDraw.Draw(sheet)
for g,gpu in enumerate(['dgpu','igpu']):
 for i,v in enumerate(views):
  y=i*390
  for j,stage in enumerate(['before','after']):
   im=Image.open(R/f'{stage}-{gpu}'/(v['id']+'.png')).convert('RGB');im.thumbnail((640,360))
   label='RTX4060 T3/full' if gpu=='dgpu' else 'Radeon890M T1/lite'
   x=(g*2+j)*640;sheet.paste(im,(x,y+30));d.text((x+8,y+4),f'{label} {stage} {v["id"]}',font=font,fill='black')
sheet.save(R/'A_compare.jpg',quality=90)
