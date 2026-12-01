import os,sys,time,json,pathlib,subprocess,signal,ctypes,shutil
# Linux subreaper: retain responsibility for orphaned grandchildren on cancellation.
ctypes.CDLL(None).prctl(36,1,0,0,0)
out=pathlib.Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=False)
cap=float(sys.argv[2]);cmd=sys.argv[3:];start=time.time();owned={};peak=0;kill_at=None;reason=None
scratch=out/'scratch';scratch.mkdir();env=dict(os.environ);env.pop('NODE_TEST_CONTEXT',None);env['TMPDIR']=str(scratch.resolve())
def mem():
 r={}
 for name in ['memory.current','memory.peak','memory.events','memory.max']:
  try:r[name]=(pathlib.Path('/sys/fs/cgroup')/name).read_text().strip()
  except OSError:r[name]=None
 return r
before=mem();container_sample_peak=0;aggregate_peak=0;sent={}
def processes():
 rows={}
 for item in pathlib.Path('/proc').iterdir():
  if not item.name.isdigit():continue
  try:
   s=(item/'stat').read_text();a=s[s.rfind(')')+2:].split();rows[int(item.name)]={'ppid':int(a[1]),'pgrp':int(a[2]),'state':a[0],'start':a[19],'rss':int(a[21])*os.sysconf('SC_PAGE_SIZE')}
  except (OSError,ValueError,IndexError):pass
 return rows
def killed(signum,_frame):
 global reason,kill_at
 if reason is None:reason=signal.Signals(signum).name;kill_at=time.time()
for s in [signal.SIGTERM,signal.SIGINT]:signal.signal(s,killed)
with (out/'tap.log').open('w') as log:
 p=subprocess.Popen(cmd,stdout=log,stderr=subprocess.STDOUT,env=env,start_new_session=True)
 (out/'ownership.json').write_text(json.dumps({'root_pid':p.pid,'root_group':p.pid,'started':start})+'\n');recorded_ids=set()
 while True:
  rows=processes();ids={p.pid}|{pid for pid,r in rows.items() if r['ppid']==os.getpid()};changed=True
  aggregate_ids={int(env.get('NX74_JOB_PID',str(os.getpid())))};aggregate_changed=True
  while aggregate_changed:
   size=len(aggregate_ids);aggregate_ids.update(pid for pid,r in rows.items() if r['ppid'] in aggregate_ids);aggregate_changed=size!=len(aggregate_ids)
  aggregate_peak=max(aggregate_peak,sum(r['rss'] for pid,r in rows.items() if pid in aggregate_ids))
  try:container_sample_peak=max(container_sample_peak,int((pathlib.Path('/sys/fs/cgroup')/'memory.current').read_text()))
  except (OSError,ValueError):pass
  while changed:
   prev=len(ids);ids.update(pid for pid,r in rows.items() if r['ppid'] in ids or r['pgrp']==p.pid or pid in owned and owned[pid]['start']==r['start']);changed=len(ids)>prev
  current={pid:rows[pid] for pid in ids if pid in rows}
  owned.update(current)
  if set(owned)!=recorded_ids:
   (out/'ownership.json').write_text(json.dumps({'root_pid':p.pid,'root_group':p.pid,'started':start,'owned':owned})+'\n');recorded_ids=set(owned)
  peak=max(peak,sum(r['rss'] for r in current.values()))
  if reason is None and time.time()-start>cap:reason='timeout';kill_at=time.time()
  if reason:
   sig=signal.SIGTERM if time.time()-kill_at<5 else signal.SIGKILL
   for pid,r in current.items():
    key=(pid,r['start'])
    if sent.get(key)==sig:continue
    try:os.kill(pid,sig);sent[key]=sig
    except ProcessLookupError:pass
  code=p.poll()
  if code is not None:
   # poll() may reap a process that was running in the earlier /proc snapshot.
   # Confirm live descendants from a fresh snapshot before signalling or failing.
   refreshed=processes()
   current={pid:r for pid,r in refreshed.items() if r['ppid']==os.getpid() or pid in owned and owned[pid]['start']==r['start']}
   owned.update(current)
  alive=[pid for pid,r in current.items() if r['state']!='Z']
  if code is not None and not alive:break
  if code is not None and reason is None:reason='descendants_after_parent';kill_at=time.time()
  time.sleep(.05)
 code=p.wait()
reaped=[];reap_deadline=time.monotonic()+2
while True:
 try:
  pid,status=os.waitpid(-1,os.WNOHANG)
  if not pid:
   # A fresh zombie snapshot can precede waitpid readiness. Await collection;
   # retain a bounded failure if the recorded child cannot be reaped.
   if time.monotonic()>=reap_deadline:break
   time.sleep(.01);continue
  reaped.append({'pid':pid,'status':status})
 except ChildProcessError:break
rows=processes();left=[pid for pid,r in owned.items() if pid in rows and rows[pid]['start']==r['start']]
temp_entries=[str(f.relative_to(scratch)) for f in scratch.rglob('*')]
if not left and not temp_entries:shutil.rmtree(scratch)
result={'command':cmd,'started':start,'ended':time.time(),'duration_s':time.time()-start,'exit':code if code>=0 else None,'signal':signal.Signals(-code).name if code<0 else None,'reason':reason,'process_tree_rss_peak_bytes':peak,'aggregate_process_tree_rss_peak_bytes':aggregate_peak,'aggregate_root_pid':int(env.get('NX74_JOB_PID',str(os.getpid()))),'sampling_ms':50,'container_sample_peak_bytes':container_sample_peak,'container_peak_scope':'memory.peak is cgroup lifetime, sampled current is command interval','container_before':before,'container_after':mem(),'owned':owned,'reaped':reaped,'remaining':left,'owned_groups':sorted({r['pgrp'] for r in owned.values()}),'scratch_entries_before_remove':temp_entries,'scratch_removed':not scratch.exists()}
(out/'result.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({k:v for k,v in result.items() if k not in ['owned','container_before','container_after']}),flush=True)
sys.exit(0 if code==0 and not reason and not left and not temp_entries else 1)
