"""Wait for the mandatory proof, then run exactly one final matrix plus suite."""
import sys,time,subprocess,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'cd10'))
from common import OUT,ROOT,save
while not (OUT/'lockstep/complete.json').exists():time.sleep(10)
subprocess.run(['python3','tools/qa/cd12e/focused.py'],cwd=ROOT,check=True)
commands={
 'matrix':['python3','tools/qa/cd10/run.py','e1c-final','--workers','3'],
 'suite':['python3','tools/qa/cd10/slot.py','--','python3','tools/qa/traffic_cd9_tests.py','e1c-final-all']}
ps=[]
for label,cmd in commands.items():
 f=(OUT/('final-'+label+'.log')).open('w');p=subprocess.Popen(cmd,cwd=ROOT,stdout=f,stderr=subprocess.STDOUT);ps.append((label,p,f));print('started',label,p.pid,flush=True)
for label,p,f in ps:
 code=p.wait();f.close();save(OUT/('final-'+label+'-exit.json'),{'exit':code});print('finished',label,code,flush=True);assert code==0
for cmd in [
 ['python3','tools/qa/cd10/analyze.py','compare','cd9','e1c-final'],
 ['python3','tools/qa/cd10/analyze.py','tests','e1c-base-all','e1c-final-all'],
 ['python3','tools/qa/traffic_cd9_tests.py','e1c-final-strict','--strict']]:
 subprocess.run(cmd,cwd=ROOT,check=True)
save(OUT/'final-functional-complete.json',{'complete':True})
