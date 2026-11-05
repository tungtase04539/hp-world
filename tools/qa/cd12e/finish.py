"""One bounded wait: proof gate, parallel final batch/suite, then quiet CPU.

Never starts a final harness if locality, wait or overlap evidence is incomplete.
The caller keeps the single process alive and can inspect its durable log.
"""
import argparse,datetime,gzip,json,os,shutil,subprocess,sys,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'cd10'))
from common import ROOT,OUT,save
parser=argparse.ArgumentParser();parser.add_argument('--resume',action='store_true');args=parser.parse_args()
deadline=datetime.datetime.fromisoformat('2026-11-05T17:35:45+00:00').timestamp()
def check_time():
 if time.time()>=deadline:raise SystemExit('E1c stop-and-report deadline reached')
def call(cmd):
 check_time();print('RUN',cmd,flush=True)
 r=subprocess.run(cmd,cwd=ROOT)
 if r.returncode:raise SystemExit(r.returncode)
while not (OUT/'lockstep/rest-complete.json').exists():
 check_time()
 for p in (OUT/'lockstep').glob('*.json.gz'):
  try:r=json.load(gzip.open(p,'rt'))
  except EOFError:continue
  if r['first'] or r['newOverlaps']:raise SystemExit('Failed locality/overlap gate: '+p.name)
 time.sleep(30)
call(['python3','tools/qa/cd12e/validate.py'])
if args.resume:
 while not (OUT/'e1c-final/full-complete.json').exists() or not (OUT/'tests/e1c-final-all.json').exists() or not json.loads((OUT/'tests/e1c-final-all.json').read_text())['complete']:
  check_time();time.sleep(30)
else:
 commands={
  'final-batch':['python3','tools/qa/cd10/run.py','e1c-final','--workers','3'],
  'final-all':['python3','tools/qa/cd10/slot.py','--','python3','tools/qa/traffic_cd9_tests.py','e1c-final-all']}
 running=[]
 for name,cmd in commands.items():
  log=(OUT/'progress'/(name+'.log')).open('w')
  p=subprocess.Popen(cmd,cwd=ROOT,stdout=log,stderr=subprocess.STDOUT);log.close();running.append((name,p))
  save(OUT/'progress'/(name+'.json'),{'pid':p.pid,'started':time.time(),'command':cmd})
 for name,p in running:
  code=p.wait();print(name,'exit',code,flush=True)
  if code:raise SystemExit(code)
for label in ['cd9','cd8','live']:call(['python3','tools/qa/cd10/analyze.py','compare',label,'e1c-final'])
call(['python3','tools/qa/cd12e/raw_equal.py'])
call(['python3','tools/qa/cd10/analyze.py','tests','e1c-base-all','e1c-final-all'])
shutil.copyfile(OUT/'analysis/test-comparison.json',OUT/'analysis/test-comparison-concurrent.json')
comparison=json.loads((OUT/'analysis/test-comparison.json').read_text())
if comparison['new']:
 save(OUT/'analysis/quiet-rerun-plan.json',{'reason':'new failure under concurrent simulation load; rerun the complete unchanged suite once after all simulations finish','newFailures':comparison['new'],'baseline':'e1c-base-all','initial':'e1c-final-all','repeat':'e1c-final-all-quiet','thresholdChanges':False})
 call(['python3','tools/qa/cd10/slot.py','--','python3','tools/qa/traffic_cd9_tests.py','e1c-final-all-quiet'])
 call(['python3','tools/qa/cd10/analyze.py','tests','e1c-base-all','e1c-final-all-quiet'])

call(['python3','tools/qa/cd10/slot.py','--','python3','tools/qa/traffic_cd9_tests.py','e1c-final-strict','--strict'])
call(['python3','tools/qa/cd12e/validate.py'])
call(['node','--max-old-space-size=512','--import','./tests/net/register.mjs','tools/qa/cd12e/census.mjs'])
call(['python3','tools/qa/cd10/perf.py','e1c','--before','/work/cd9-sources/base-repro','--after','/work/cd9-sources/e1c-final','--tiers','1,2','--pairs','2,2'])
save(OUT/'progress/measurements-complete.json',{'time':time.time(),'pass':True})
print('MEASUREMENTS COMPLETE',flush=True)
