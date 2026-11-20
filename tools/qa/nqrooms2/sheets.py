"""Private owner photo | packaged base | packaged candidate, no photo assets shipped."""
import json,sys
from pathlib import Path
from PIL import Image,ImageDraw,ImageOps
out=Path('/Users/macstudio/hp-world-work/jobs-out/ROOMS2_SHARED')
photos=Path('/Users/macstudio/hp-world-work/macq/jobs/NQROOMS2/incoming/inputs/jobs-out/NQMAP/photos/orig/truong_nq/4_hanh_lang_lop_hoc')
before,after=sys.argv[1:3]
created=[]
for tier in [1,3]:
 for time in ['day','night']:
  for photo,camera in [('N047','N047'),('N048','N048'),('N050','N050')]:
   a=out/f'{before}_T{tier}_{time}_{camera}.jpg';b=out/f'{after}_T{tier}_{time}_{camera}.jpg'
   if not a.exists() or not b.exists():continue
   canvas=Image.new('RGB',(1920,680),'#eee9df');g=ImageDraw.Draw(canvas)
   g.text((18,12),f'NQROOMS2 | {photo} | tier {tier} | {time} | native Metal | identical before/after camera',fill='#243e35')
   for i,(p,title) in enumerate([(next(photos.glob(photo+'_*.jpg')),'Owner photograph (private)'),(a,'Before c56fea63b'),(b,'After '+after)]):
    image=ImageOps.contain(Image.open(p),(624,580));canvas.paste(image,(i*640+(640-image.width)//2,65+(580-image.height)//2));g.text((i*640+15,42),title,fill='#243e35')
   g.text((18,655),'Photo establishes furniture and teaching-wall direction; camera match is approximate. Phone tier runs on the Mac GPU.',fill='#243e35')
   p=out/f'{after}-sheet-{photo}-T{tier}-{time}.jpg';canvas.save(p,quality=86);assert p.stat().st_size<=2000000;created.append(p.name)
(out/f'{after}-sheets.json').write_text(json.dumps(created,indent=2)+'\n')
print(json.dumps(created))
