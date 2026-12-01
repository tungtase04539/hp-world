"""One declared whole-suite confirmation after strict; CPU remains last."""
import datetime,json,os,signal,subprocess,sys,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'cd10'))
from common import ROOT,OUT,save
deadline=datetime.datetime.fromisoformat('2026-11-05T17:35:45+00:00').timestamp()
def call(cmd):
 if time.time()>deadline:raise SystemExit('stop-and-report deadline')
 print('RUN',cmd,flush=True);r=subprocess.run(cmd,cwd=ROOT)
 if r.returncode:raise SystemExit(r.returncode)
while True:
 p=OUT/'tests/e1c-final-strict.json'
 if p.exists() and json.loads(p.read_text())['complete']:break
 if time.time()>deadline:raise SystemExit('strict did not finish')
 time.sleep(15)
# The old sequencer was suspended while strict's child ran. It cannot launch
# another simulation/CPU cohort; preserve its log and close it after the child.
old=json.loads((OUT/'progress/paused-sequencer.json').read_text())['pid']
try:os.kill(old,signal.SIGTERM);os.kill(old,signal.SIGCONT)
except ProcessLookupError:pass
call(['python3','tools/qa/cd10/slot.py','--','python3','tools/qa/traffic_cd9_tests.py','e1c-final-all-confirm'])
call(['python3','tools/qa/cd10/analyze.py','tests','e1c-base-all','e1c-final-all-confirm'])
call(['python3','tools/qa/cd12e/validate.py'])
call(['python3','tools/qa/cd10/perf.py','e1c','--before','/work/cd9-sources/base-repro','--after','/work/cd9-sources/e1c-final','--tiers','1,2','--pairs','2,2'])
save(OUT/'progress/measurements-complete.json',{'time':time.time(),'complete':True})
