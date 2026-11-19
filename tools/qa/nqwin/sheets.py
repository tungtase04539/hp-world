"""Private photo | packaged base | packaged candidate. Never writes into the dist."""
import json, sys, os
from pathlib import Path
from PIL import Image, ImageDraw
out=Path('/Users/macstudio/hp-world-work/jobs-out/WIN_SHARED')
attach=Path(os.environ['MAC_ATTACH_DIR'])/'jobs-out/NQMAP/photos/orig/truong_nq'
label=sys.argv[1] if len(sys.argv)>1 else 'veranda-close'
report=json.loads((out/(f'{label}_capture.json' if label.startswith('win2_') else f'capture_{label}.json')).read_text())
created=[]
for run in report['runs']:
 if not run.get('ok'): continue
 for shot in run['shots']:
  id=shot['camera']
  if id not in ['N124','N039','N037','N047']: continue
  prior='before-match' if id=='N047' and (label=='candidate' or label.startswith('win2_')) else 'before-close' if id in ['N124','N047'] else 'before'
  baseline=out/sys.argv[2] if len(sys.argv)>2 else out/f'capture_{prior}.json'
  br=json.loads(baseline.read_text())
  row=next(r for r in br['runs'] if r['tier']==run['tier'] and r['time']==run['time'])
  if not row.get('ok'): raise RuntimeError('unclean baseline')
  photo=next(p for d in attach.iterdir() if d.name.startswith(('3_','4_')) for p in d.glob(id+'_*.jpg'))
  before=out/next(s['file'] for s in row['shots'] if s['camera']==id)
  cv=Image.new('RGB',(1920,600),'#eee9de');g=ImageDraw.Draw(cv)
  g.text((18,12),f"{id} | T{run['tier']} | {run['time']} | Apple Metal | base d5c6fe7 | candidate {report['version']['sha'][:9]}",fill='#183d31')
  for j,(file,title) in enumerate([(photo,'Owner photo (private)'),(before,'Before'),(out/shot['file'],'After')]):
   im=Image.open(file);im.thumbnail((628,500));cv.paste(im,(j*640+(640-im.width)//2,55+(500-im.height)//2));g.text((j*640+15,37),title,fill='#183d31')
  note='Same camera in both packages; photos guide type/proportion, not pixel-perfect camera calibration.'
  if id=='N047' and label.startswith('win2_'): note+=' Old cream doorway overlay replaced by the numbered screen.'
  g.text((18,578),note,fill='#183d31')
  file=out/f'{label}_sheet_{id}_T{run["tier"]}_{run["time"]}.jpg';cv.save(file,quality=86);assert file.stat().st_size<=2_000_000;created.append(file.name)
(out/(f'{label}_sheets.json' if label.startswith('win2_') else f'sheets_{label}.json')).write_text(json.dumps(created,indent=2)+'\n')
print('NQWIN1_SHEETS',json.dumps(created))
