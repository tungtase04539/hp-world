"""Resume only unexecuted files of an interrupted whole suite; keep all results."""
import gzip,json,os,re,shutil,signal,subprocess,sys,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'cd10'))
from common import ROOT,OUT,save
from traffic_cd9_run import simulation_slot
label=sys.argv[1];summary=OUT/'tests'/f'{label}.json';d=json.loads(summary.read_text());root=Path(d['root'])
files=sorted(p for p in (root/'tests').rglob('*') if p.is_file() and p.name.endswith(('.test.mjs','.test.js')))
assert len(files)==d['files']
assert [str(p.relative_to(root)) for p in files[:d['completed']]]==[r['file'] for r in d['records']]
save(OUT/'progress'/(label+'-resume.json'),{'time':time.time(),'alreadyCompleted':d['completed'],'remaining':len(files)-d['completed'],'reason':'sequencer termination also closed its attached worker session; completed TAP and failures retained'})
with simulation_slot():
 for i,p in enumerate(files[d['completed']:],d['completed']):
  name=p.relative_to(root).as_posix();log=OUT/'tests'/label/f'{i:03d}-{p.name}.log';start=time.time();timeout=False
  cmd=d['command']+[name]
  with log.open('wb') as f:
   proc=subprocess.Popen(cmd,cwd=root,env={**os.environ,'NODE_OPTIONS':'--max-old-space-size=512'},stdout=f,stderr=subprocess.STDOUT,start_new_session=True)
   try:code=proc.wait(timeout=180)
   except subprocess.TimeoutExpired:os.killpg(proc.pid,signal.SIGKILL);code=proc.wait();timeout=True
  text=log.read_text();counts={k:int(v[-1]) if (v:=re.findall(r'^# '+k+r' (\d+)\s*$',text,re.M)) else 0 for k in d['counts']}
  failed=re.findall(r'^\s*not ok \d+ - (.+)$',text,re.M)
  if code and not failed:failed=['file did not complete']
  if timeout:failed.append('file exceeded wall timeout')
  for k,v in counts.items():d['counts'][k]+=v
  d['failures'].extend(name+' :: '+s for s in failed)
  with log.open('rb') as src,gzip.open(str(log)+'.gz','wb') as dst:shutil.copyfileobj(src,dst)
  log.unlink();d['records'].append(dict(file=name,exit=code,timedOut=timeout,seconds=time.time()-start,counts=counts,failures=failed,log=str(log)+'.gz'))
  d['completed']=len(d['records']);d['complete']=d['completed']==d['files'];save(summary,d)
  print(d['completed'],d['files'],name,code,flush=True)
