"""E2aB serial TAP on sealed runtime, in one CD9 slot, with fresh test hashes."""
import sys,argparse,gzip,json,os,shutil,subprocess,time,hashlib,re
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'cd10'))
from common import ROOT,OUT
from traffic_cd9_run import simulation_slot
p=argparse.ArgumentParser();p.add_argument('label');p.add_argument('--source',required=True);p.add_argument('tests',nargs='+');a=p.parse_args()
target=Path('/work/e2aB-focused')/a.label;assert not target.exists()
shutil.copytree(Path(a.source)/'js',target/'js');shutil.copytree(ROOT/'lib',target/'lib');shutil.copytree(ROOT/'tests',target/'tests')
dest=OUT/'e2aB/tests';dest.mkdir(parents=True,exist_ok=True)
cmd=['node','--max-old-space-size=512','--import','./tests/net/register.mjs','--test','--test-concurrency=1','--test-reporter=tap',*a.tests]
with simulation_slot():
 started=time.time()
 with gzip.open(dest/(a.label+'.tap.gz'),'wt') as f:
  proc=subprocess.Popen(cmd,cwd=target,env={**os.environ,'NODE_OPTIONS':'--max-old-space-size=512'},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
  lines=[]
  for line in proc.stdout:f.write(line);lines.append(line)
  code=proc.wait()
s=''.join(lines)
r={'label':a.label,'source':a.source,'command':cmd,'exit':code,'seconds':time.time()-started,'counts':{k:int(v[-1]) if (v:=re.findall(r'^# '+k+r' (\d+)\s*$',s,re.M)) else 0 for k in ['tests','pass','fail','skipped','todo']},'failed':re.findall(r'^\s*not ok \d+ - (.+)$',s,re.M),'testSHA256':{p:hashlib.sha256((target/p).read_bytes()).hexdigest() for p in a.tests+['tests/net/traffic_cd12b_fixture.mjs']},'runtimeSHA256':hashlib.sha256((target/'js/traffic_control.js').read_bytes()).hexdigest()}
(dest/(a.label+'.json')).write_text(json.dumps(r,indent=1));print(json.dumps(r));shutil.rmtree(target)
raise SystemExit(code)
