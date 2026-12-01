"""Refresh metadata and dialect scores from canonical script; keep raw transcripts immutable."""
import json,pathlib,sys
P=pathlib.Path('C:/Users/Admin/hp-world-work/ai33/pilot');D=P/'voice_casual'
sys.path.insert(0,str(P/'voice_v2_prev'))
from pronunciation import dialect_wer
script=json.loads((D/'script.json').read_text(encoding='utf8'));sm={x['assetId']:x for x in script}
def save(p,x):p.write_text(json.dumps(x,ensure_ascii=False,indent=2),encoding='utf8')
for f in D.glob('length-*.json.results.json'):
 rows=json.loads(f.read_text(encoding='utf8'))
 for r in rows:r['job']['nl_intentional']=sm[r['job']['source']]['nl_intentional']
 save(f,rows)
 qf=pathlib.Path(str(f)+'.qa.json')
 if qf.exists():
  qa=json.loads(qf.read_text(encoding='utf8'));rm={r['assetId']:r for r in rows}
  for q in qa:q['wer']=dialect_wer(q['text'],q['transcript'],rm[q['assetId']]['job']['nl_intentional'])
  save(qf,qa)
f=D/'length-postprocess-report.json'
if f.exists():
 rows=json.loads(f.read_text(encoding='utf8'))
 for r in rows:
  x=sm[r['assetId']]
  for key in ['nl_intentional','ideaId','variant','previousIdeaId','previousVariant','reaction_scenario','situation']:
   if key in x:r[key]=x[key]
 save(f,rows)
print('Metadata and dialect scoring refreshed; audio and transcripts unchanged.')
