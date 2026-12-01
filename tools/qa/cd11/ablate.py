"""Seal an explicit counterfactual for display-state or isolated boot proof."""
from shared import *
import argparse,shutil,subprocess,gzip,fcntl
from traffic_cd9_run import verify_snapshot
from source_patch import source_diff
p=argparse.ArgumentParser();p.add_argument('source');p.add_argument('label');p.add_argument('mode',choices=['unfiltered','no-reuse']);a=p.parse_args()
source=SOURCES/a.source;target=SOURCES/a.label;assert not target.exists()
with (SOURCES/(a.source+'.snapshot.lock')).open('a+') as lock:
    fcntl.flock(lock,fcntl.LOCK_EX)
    verify_snapshot(source)
    shutil.copytree(source/'js',target/'js')
path=target/'js/traffic.js';s=path.read_text()
if a.mode=='unfiltered':
    old="const pose=a.type==='walk'?a:advanceTrafficPose(a,dt);";new='const pose=a;'
else:
    old='const reuse=prepared?.roads===roads&&prepared.radius===PLAY_R;';new='const reuse=false; // Isolated CD11 boot counterfactual.'
assert s.count(old)==1;path.write_text(s.replace(old,new))
manifest={'label':a.label,'source':a.source,'counterfactual':a.mode,'files':{str(p.relative_to(target)):digest(p) for p in (target/'js').rglob('*.js')}}
save(target/'manifest.json',manifest);save(OUT/a.label/'source-manifest.json',manifest)
patch=source_diff(source,target);assert patch
with gzip.open(OUT/a.label/'source.patch.gz','wb') as f:f.write(patch)
print(target)
