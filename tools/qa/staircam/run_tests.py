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
for f in files:
 for mode in ['plain','preload']:
  log=out/'logs'/('direct-'+f.replace('/','_')+'-'+mode+'.log')
  cmd=['timeout','900','node']+(['--import','./tests/net/register.mjs']if mode=='preload'else[])+['--test',f]
  start=time.monotonic()
  with log.open('w')as fd:r=subprocess.run(cmd,cwd=root,env=env,stdout=fd,stderr=subprocess.STDOUT)
  row={'file':f,'mode':mode,'exit':r.returncode,'seconds':round(time.monotonic()-start,2),'log':str(log)};rows.append(row)
  (out/'direct-results.json').write_text(json.dumps(rows,indent=2)+'\n')
  print(json.dumps(row),flush=True)
