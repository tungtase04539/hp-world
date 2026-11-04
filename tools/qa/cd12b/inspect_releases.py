import gzip,json,argparse
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('label');a=p.parse_args()
for path in sorted((Path('/work/evidence/e2aB')/a.label).glob('*.owners.json.gz')):
 with gzip.open(path,'rt') as f:d=json.load(f)
 for c in d['cells']:
  if c['center'] is None:continue
  print(path.name,'max',c['maxHold'],'prepares',c['prepares'])
  for r in c.get('releasesOutsideLegacyConditions',c.get('releasesByNewRule',[]))[:15]:print(json.dumps({k:r[k] for k in ['at','id','type','e','dir','s','v','junction','movement','activeMovement','laneReservations','held']}))
