"""Measure one commit alone against the input runtime, without changing Git history."""
from common import *
from traffic_cd9_run import snapshot
import argparse,shutil,gzip,subprocess
p=argparse.ArgumentParser();p.add_argument('label');p.add_argument('commit');p.add_argument('--base',default='base-repro');a=p.parse_args()
base=SOURCES/a.base;target=SOURCES/a.label;assert not target.exists()
shutil.copytree(base/'js',target/'js')
patch=subprocess.check_output(['git','diff',a.commit+'^',a.commit,'--','js'],cwd=ROOT)
subprocess.run(['git','apply','--no-index','-'],input=patch,cwd=target,check=True)
d={'label':a.label,'base':a.base,'commit':a.commit,'files':{str(p.relative_to(target)):digest(p) for p in (target/'js').rglob('*.js')}}
save(target/'manifest.json',d);save(OUT/a.label/'source-manifest.json',d)
with gzip.open(OUT/a.label/'source.patch.gz','wb') as f:f.write(patch)
print(target)
