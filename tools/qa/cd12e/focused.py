"""Keep TAP and actual assertion failures from both immutable runtime sides."""
import sys,os,subprocess,gzip,re,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'cd10'))
from common import OUT,ROOT,save
from traffic_cd9_run import simulation_slot
rows=[]
for label,root in [('base',Path('/work/base-wt')),('final',ROOT)]:
 cmd=['node','--import','./tests/net/register.mjs','--test','--test-concurrency=1','--test-reporter=tap','tests/net/traffic_cd12e_signal_retire.test.mjs','tests/net/traffic_cd12e_integration.test.mjs']
 start=time.time()
 with simulation_slot():p=subprocess.run(cmd,cwd=root,env={**os.environ,'HP_TIER':'3'},stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
 out=OUT/'focused'/('focused-'+label+'.tap.gz')
 with gzip.open(out,'wb') as f:f.write(p.stdout)
 text=p.stdout.decode();row={'version':label,'root':str(root),'exit':p.returncode,'seconds':time.time()-start,'command':cmd,'failures':re.findall(r'^not ok \d+ - (.+)$',text,re.M),'counts':{k:int(v[-1]) if (v:=re.findall(r'^# '+k+r' (\d+)',text,re.M)) else 0 for k in ['tests','pass','fail','skipped','todo']}}
 rows.append(row);print(row,flush=True)
 assert row['counts']['tests']==13
 assert (p.returncode!=0 and row['counts']['fail']==10) if label=='base' else p.returncode==0
save(OUT/'focused/summary.json',rows)
