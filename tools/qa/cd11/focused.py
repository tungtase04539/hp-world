"""Run new assertions on an immutable runtime copy through the shared slots."""
from shared import *
from traffic_cd9_run import simulation_slot
import argparse,gzip,shutil,subprocess,time,re,json
p=argparse.ArgumentParser();p.add_argument('label');p.add_argument('--source',required=True);p.add_argument('tests',nargs='+');a=p.parse_args()
source=Path(a.source);target=Path('/work/cd11-focused')/a.label
assert not target.exists(),'use a fresh label for a changed test/source'
shutil.copytree(source/'js',target/'js',copy_function=os.link)
shutil.copytree(ROOT/'lib',target/'lib',copy_function=os.link)
shutil.copytree(ROOT/'tests',target/'tests')
dest=OUT/'focused';dest.mkdir(exist_ok=True)
cmd=['node','--max-old-space-size=512','--import','./tests/net/register.mjs','--test','--test-concurrency=1','--test-reporter=tap',*a.tests]
save(dest/(a.label+'-source.json'),{'source':str(source),'files':read(source/'manifest.json')['files'],
     'tests':{str(p.relative_to(target)):digest(p) for p in (target/'tests').rglob('*') if p.is_file()}})
with simulation_slot():
    started=time.time()
    with gzip.open(dest/(a.label+'.tap.gz'),'wt') as log:
        proc=subprocess.Popen(cmd,cwd=target,env={**os.environ,'NODE_OPTIONS':'--max-old-space-size=512'},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
        lines=[]
        for line in proc.stdout:log.write(line);lines.append(line)
        code=proc.wait()
text=''.join(lines)
counts={k:int(v[-1]) if (v:=re.findall(r'^# '+k+r' (\d+)\s*$',text,re.M)) else 0 for k in ['tests','pass','fail','cancelled','skipped']}
data={'label':a.label,'source':str(source),'command':cmd,'exit':code,'started':started,'ended':time.time(),'counts':counts,
      'complete':counts['tests']>0 and counts['tests']==sum(counts[k] for k in ['pass','fail','cancelled','skipped']),
      'failed':re.findall(r'^\s*not ok \d+ - (.+)$',text,re.M),'passed':re.findall(r'^\s*ok \d+ - (.+)$',text,re.M)}
save(dest/(a.label+'.json'),data);print({k:v for k,v in data.items() if k in ['label','exit','counts','complete','failed']})
shutil.rmtree(target)
raise SystemExit(code)
