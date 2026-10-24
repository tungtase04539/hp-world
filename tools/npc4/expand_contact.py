from pathlib import Path
from PIL import Image,ImageDraw
import json
root=Path('C:/Users/Admin/hp-world-work/npc4')
views=['station_morning','market_morning','lake_morning','quanhoa_day','opera_evening','lake_evening','station_night','school_afternoon']
canvas=Image.new('RGB',(1280,8*390),'#20242a');draw=ImageDraw.Draw(canvas)
for col,slot in enumerate(['dgpu','igpu']):
 d=json.loads((root/'expand'/('qa_'+slot)/'evidence.json').read_text(encoding='utf-8-sig'))
 records={v['id']:v for v in d['views']}
 for row,name in enumerate(views):
  file=root/'expand'/('qa_'+slot)/(name+'.jpg')
  if name not in records or not file.exists():raise RuntimeError('Missing final view: '+slot+'/'+name)
  im=Image.open(file).convert('RGB').resize((640,360));canvas.paste(im,(col*640,row*390))
  r=records[name]['samples'][-1];text=f"{slot} / TIER {d['tier']} / {name} / NPC {r['npc']['total']} / p95 {r['p95']:.1f} ms"
  draw.text((col*640+8,row*390+366),text,fill='white')
canvas.save(root/'expand_contact.jpg',quality=90)
print(root/'expand_contact.jpg')
