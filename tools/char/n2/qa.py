"""Final evidence manifest; real MP4 decode and glTF audits, no network/GPU."""
from pathlib import Path
import json,hashlib,subprocess,shutil
ROOT=Path('C:/Users/Admin/hp-world-work/char/n2');OUT=ROOT.parent
files=[OUT/'n2_pilot_compare.jpg',OUT/'n2_PhuongDo_dong_tac.mp4',OUT/'n2_PhuongDo_Nam_dong_tac.mp4',OUT/'n2_PhuongDo_Nu_dong_tac.mp4',ROOT/'male_C.glb',ROOT/'female_C.glb']
r={'budget':json.loads((ROOT/'budget.json').read_text()),'identity':json.loads((ROOT/'identity_audit.json').read_text()),'validation':json.loads((ROOT/'validation.json').read_text()),'sources':json.loads((ROOT/'source/manifest.json').read_text()),'files':[],'motions':{}}
for p in files:
 assert p.is_file() and p.stat().st_size>0,p
 q={'file':str(p),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}
 if p.suffix=='.mp4':
  q['probe']=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration:stream=width,height,r_frame_rate,nb_frames','-of','json',str(p)],text=True))
  subprocess.run(['ffmpeg','-v','error','-i',str(p),'-f','null','-'],check=True)
  assert abs(float(q['probe']['format']['duration'])-20)<.1
  q['full_decode_passed']=True
 r['files'].append(q)
for sex in ['male','female']:
 source=json.loads((ROOT/'video_sources.json').read_text())[sex];m=json.loads((Path(source['folder'])/'motion.json').read_text());assert len(m['clips'])==10
 assert all(len(c['samples'])==20 for c in m['clips'])
 r['motions'][sex]={'renderer':source['renderer'],'clips':[c['name'] for c in m['clips']],'rendered_frames':sum(len(c['samples']) for c in m['clips']),'minimum_z':min(s['minimum_z'] for c in m['clips'] for s in c['samples'])}
r['free_disk_gib']=shutil.disk_usage('C:/').free/(1024**3);assert r['free_disk_gib']>45
assert r['budget']['used']==23 and r['budget']['image_usd']==0 and not r['budget']['uncertain']
assert all(v['errors']==0 and v['warnings']==0 for v in r['validation'])
(ROOT/'QA_SUMMARY.json').write_text(json.dumps(r,indent=2))
print(json.dumps({'used_credits':23,'image_usd':0,'free_disk_gib':r['free_disk_gib'],'files':[{k:v for k,v in f.items() if k!='probe'} for f in r['files']],'motions':r['motions']},indent=2))
