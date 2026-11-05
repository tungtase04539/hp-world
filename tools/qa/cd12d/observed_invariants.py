"""Report frozen observer safety separately from the unrun admission invariants."""
import gzip,json
from pathlib import Path
E=Path('/work/evidence')
def read(p):
 with gzip.open(p,'rt') as f:return json.load(f)
rows=[]
for label in ['base-repro','e2b-p1']:
 for p in sorted((E/label/'harness').glob('*.json.gz')):
  if '.diag.' in p.name:continue
  d=read(p)
  for c in d['cells']:rows.append({'label':label,'kind':'harness','tier':d['tier'],'index':c['index'],'overlapSamples':c['overlapSamples'],'cycleSamples':c['cycleSamples']})
 for p in sorted((E/label/'matrix-15').glob('*.json.gz')):
  if '.diag.' in p.name:continue
  d=read(p)
  for area,c in enumerate(d['results']):rows.append({'label':label,'kind':'headline','tier':c['tier'],'seed':d['seed'],'area':area,'globalMetrics':c['globalMetrics'],'check':c['check']})
with gzip.open(E/'e2b/observer-safety.json.gz','wt') as f:json.dump({'admissionInvariant':'not run: no retained piece','rows':rows},f)
print(json.dumps({'rows':len(rows),'harnessOverlapSum':sum(r.get('overlapSamples',0) for r in rows)}))
