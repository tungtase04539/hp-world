"""Aggregate complete owner runs and retain all >120 s episodes as evidence."""
import argparse,gzip,json,hashlib
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('label',default='e2aB-diagnosis-base',nargs='?');a=p.parse_args()
base=Path('/work/evidence/e2aB')/a.label;rows=[]
for path in sorted(base.glob('*.owners.json.gz')):
 with gzip.open(path,'rt') as f:d=json.load(f)
 for c in d['cells']:
  if c['center'] is None:continue
  for h in c['longOwners']:
   h.pop('lastKey',None);h.pop('saved',None)
  rows.append({**c,'raw':str(path),'sha256':hashlib.sha256(path.read_bytes()).hexdigest()})
r={'label':a.label,'metric':'longest continuous time same agent in same junction owners Set','cells':rows}
with gzip.open('/work/evidence/e2aB/diagnosis.json.gz','wt') as f:json.dump(r,f)
for c in rows:
 outside=[h for h in c['longOwners'] if any(not s['body2']['intersects'] for s in h['snapshots'])]
 print(json.dumps({'tier':c['tier'],'index':c['index'],'center':c['center'],'prepares':c['prepares'],'maxHold':c['maxHold'],'longOwners':len(c['longOwners']),'outsideLongOwners':[{k:h[k] for k in ['id','duration','junction']} for h in outside]}))

long=[]
for c in rows:
 if (c['tier'],c['index']) not in [(3,25),(1,10)]:continue
 for h in c['longOwners']:
  s=h['last'];q=s['release'];failed=[]
  for key,message in [('kill','not killed'),('notApproach','still on approach'),('onLast','not last chain link'),('external','internal edge (margin 2)'),('pastThreshold','below release threshold'),('uncommitted','not an uncommitted approach')]:
   if not q[key]:failed.append(message)
  if q['uncommitted'] and not q['stopped']:failed.append('uncommitted but moving')
  long.append({'tier':c['tier'],'cell':c['index'],'id':h['id'],'type':h['type'],'junction':h['junction'],'duration':h['duration'],'start':h['start'],'end':h['end'],'open':h['open'],'movement':s['movement'],'actual':{k:s.get(k) for k in ['e','dir','s','controlPassed','v']},'body0':s['body0'],'body2':s['body2'],'releaseConditionFailures':failed,'held':s['held']})
with gzip.open('/work/evidence/e2aB/long-owners.json.gz','wt') as f:json.dump({'label':a.label,'samples':'last detailed sample per long interval; full detail history in diagnosis.json.gz','owners':long},f)
