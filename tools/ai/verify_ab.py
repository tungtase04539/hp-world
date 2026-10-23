"""Final GPU checks, serialized within each GPU slot. Run one process per GPU."""
from pathlib import Path
import subprocess,os,sys,json
gpu=sys.argv[1];q='full' if gpu=='dgpu' else 'lite';R=Path('C:/Users/Admin/hp-world-work/imga')
env=dict(os.environ,HPW_GPU=gpu,HPW_QA_EXTRA='&assetsrc=pages')
jobs=[('shoot',['tools/qa/shoot.mjs','--port','9802','--quality',q,'--views',str(R/'A_views.json'),'--out',str(R/f'after-{gpu}'),'--traffic','off','--perf','--qs','&assetsrc=pages']),('diag',['tools/diag.mjs','--port','9802','--quality',q]),('perf',['tools/perf.mjs','--port','9802','--quality',q,'--json',str(R/f'perf-after-{gpu}.json')]),('probe',['tools/qa/facade_probe.mjs','--port','9802','--quality',q,'--out',str(R/f'probe-{gpu}')]),('tour',['tools/tour.mjs','--port','9802','--quality',q,'--out',str(R/f'tour-{gpu}')])]
for name,args in jobs:
 with (R/f'{name}-{gpu}.log').open('w',encoding='utf8') as f:r=subprocess.run(['node']+args,env=env,stdout=f,stderr=subprocess.STDOUT)
 print(json.dumps(dict(gpu=gpu,check=name,code=r.returncode)),flush=True)
 if r.returncode:sys.exit(r.returncode)
