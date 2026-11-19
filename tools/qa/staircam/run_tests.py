"""STAIRCAM1: bounded, serial test files in plain and explicit-register modes."""
import json, os, pathlib, subprocess, sys, time
root=pathlib.Path(__file__).resolve().parents[3]
out=pathlib.Path('/Users/macstudio/hp-world-work/jobs-out/STAIRCAM1')
files=json.loads((out/'direct-tests.json').read_text())
priority=['tests/nqcollide6_stairs.test.mjs','tests/nqcollide7_natural_stairs.test.mjs','tests/hff_nq_camera.test.mjs','tests/nqcam2_camera.test.mjs','tests/nqcam2_exit.test.mjs','tests/nqcam3_camera.test.mjs','tests/nqcam3_views.test.mjs']
files=priority+[f for f in files if f not in priority]
rows=[]
tmp=pathlib.Path('/Users/macstudio/hp-world-work/tmp/STAIRCAM1/tests');tmp.mkdir(parents=True,exist_ok=True)
env={**os.environ,'TMPDIR':str(tmp),'HPW_NO_DEPLOY':'1','HPW_WRANGLER':'/usr/bin/false'}
base=root/'E/base-git'
def run(f,mode,which):
 log=out/'logs'/(which+'-'+f.replace('/','_')+'-'+mode+'.log')
 cwd=base if which=='base' else root
 target=str(root/f) if which=='base' and not (base/f).exists() else f
 cmd=['timeout','900','node']+(['--import','./tests/net/register.mjs']if mode=='preload'else[])+['--test',target]
 start=time.monotonic()
 with log.open('w')as fd:r=subprocess.run(cmd,cwd=cwd,env={**env,**({'TEST_TARGET_ROOT':str(base)}if which=='base'else{})},stdout=fd,stderr=subprocess.STDOUT)
 row={'tree':which,'file':f,'mode':mode,'exit':r.returncode,'seconds':round(time.monotonic()-start,2),'log':str(log)};rows.append(row)
 (out/'direct-results.json').write_text(json.dumps(rows,indent=2)+'\n')
 print(json.dumps(row),flush=True)
 return r.returncode
for f in files:
 for mode in ['plain','preload']:
  code=run(f,mode,'direct')
  if code or f.startswith('tests/staircam1_')or f=='tests/nqwall1_stairwell_closed.test.mjs':run(f,mode,'base')
for line in (out/'logs/selector-run.log').read_text().splitlines():
 if line.startswith('TEST_SELECT_FAILED '):
  f=line.split(' ',1)[1]
  if f not in files:
   for mode in ['plain','preload']:run(f,mode,'base')
