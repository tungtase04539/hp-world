"""Wait once for functional work, then run the declared quiet cohorts serially."""
from shared import *
import argparse,time,subprocess
p=argparse.ArgumentParser();p.add_argument('label');p.add_argument('--timeout',type=int,default=1200);a=p.parse_args()
required=[OUT/a.label/'full-complete.json',OUT/'tests'/f'{a.label}-all.json',OUT/'tests'/f'{a.label}-strict.json',
          OUT/'motion'/f'{a.label}-complete.json',OUT/'motion'/f'{a.label}-unfiltered-complete.json',
          OUT/'motion/candidate-b-complete.json',OUT/'motion/candidate-b-unfiltered-complete.json',
          OUT/'p02-admission-long/headline-complete.json']
bridge_repair=(SOURCES/a.label/'js/bridge_pavement.js').exists()
if bridge_repair:required.extend([OUT/a.label/'bridge-geometry.json.gz',*[OUT/a.label/f'bridge-motion-s{s}.json.gz' for s in [1,2,3]]])
def done(path):
    if not path.exists():return False
    row=read(path)
    return row.get('complete',True) and not row.get('failures',[]) if 'counts' not in row else row['complete']
start=time.time()
while True:
    pending=[str(p) for p in required if not done(p)]
    active=[s for s in subprocess.check_output(['ps','-eo','args'],text=True).splitlines()
            if s.split() and Path(s.split()[0]).name=='node' and '/usr/local/bin/codex ' not in s]
    save(OUT/a.label/'quiet-wait.json',{'started':start,'checked':time.time(),'pending':pending,'activeNode':active})
    if not pending and not active:break
    if time.time()-start>=a.timeout:raise SystemExit('Functional work remains; no CPU pair started. Resume with the same protocol.')
    time.sleep(30)
for seed in ([1,2,3] if bridge_repair else []):
    motion=read(OUT/a.label/f'bridge-motion-s{seed}.json.gz')['motion']
    assert all(r['overlaps']==0 for r in motion['probes'] if r['name']=='final'),'Inspect bridge body overlaps before timing a candidate.'
commands=[
 ['tools/qa/cd11/motion_compare.py',a.label+'-unfiltered',a.label],
 ['tools/qa/cd10/perf.py',a.label,'--before',str(SOURCES/'cd9-rebuilt'),'--after',str(SOURCES/a.label),'--tiers','1,2','--pairs','4,4','--frames','48000'],
 ['tools/qa/cd10/perf.py','shape-perf-t2','--before',str(SOURCES/'cd9-rebuilt'),'--after',str(SOURCES/'p05-shape'),'--tiers','2','--pairs','4','--frames','48000'],
 ['tools/qa/cd10/boot.py','--before',str(SOURCES/(a.label+'-no-reuse')),'--after',str(SOURCES/a.label),'--label',a.label+'-boot']]
for command in commands:
    print('START',' '.join(command),flush=True)
    subprocess.run([sys.executable,*command],cwd=ROOT,check=True)
save(OUT/a.label/'measurement-pipeline-complete.json',{'started':start,'ended':time.time(),'commands':commands})
