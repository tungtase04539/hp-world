"""One-seed piece probes, with a quiet browser/CITYX handoff before simulations."""
import os,sys,time,subprocess,pathlib,json
os.environ['CD9_EVIDENCE']='/work/evidence/e3';os.environ['CD9_SOURCES']='/work/e3-sources'
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'cd10'))
from common import ROOT,SOURCES,OUT,save
from traffic_cd9_run import snapshot
label=sys.argv[1];source=snapshot(label)
# Seal immediately, then wait as a whole batch while the three sequential base
# shots finish. No simulation overlaps Chromium or the offline CITYX generator.
while True:
 cmds=subprocess.check_output(['ps','-eo','args'],text=True).splitlines()
 active=[x for x in cmds if x.startswith('node ') and ('/opt/box/game-shot.mjs' in x or 'tools/gen_cityx.mjs' in x)]
 if not active:break
 time.sleep(30)
for kind,cells,workers in [('harness','3,7;3,9;1,7;1,9;1,10;1,22',4),('headline','15,1,1;15,3,3',2)]:
 subprocess.run(['python3','tools/qa/cd10/run.py',label,'--kind',kind,'--cells',cells,'--workers',str(workers)],cwd=ROOT,check=True)
subprocess.run(['python3','tools/qa/cd10/analyze.py','compare','cd9',label],cwd=ROOT,check=True)
save(OUT/label/'probe-complete.json',{'label':label,'time':time.time()})
