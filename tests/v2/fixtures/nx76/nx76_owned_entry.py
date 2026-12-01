# Per-attempt Linux subreaper; does not launch browsers or alter test arguments.
import ctypes,os,pathlib,signal,subprocess,sys,time,json
out=pathlib.Path(sys.argv[1]);cmd=sys.argv[2:];ctypes.CDLL(None).prctl(36,1,0,0,0)
received=[]
for s in (signal.SIGTERM,signal.SIGINT):signal.signal(s,lambda sig,frame:received.append(sig))
def sample():
 rows={}
 for d in pathlib.Path('/proc').iterdir():
  if not d.name.isdigit():continue
  try:
   text=(d/'stat').read_text();parts=text[text.rfind(')')+2:].split();rows[int(d.name)]={'pid':int(d.name),'ppid':int(parts[1]),'pgid':int(parts[2]),'start':parts[19],'state':parts[0]}
  except (OSError,ValueError,IndexError):pass
 return rows
child=subprocess.Popen(cmd);owned={};status=None;forced=False;stop_at=None;reaped=[]
while True:
 rows=sample();ids={child.pid}
 for _ in range(40):
  extra={pid for pid,row in rows.items() if row['ppid'] in ids or pid in owned}
  if extra<=ids:break
  ids|=extra
 for pid in ids:
  if pid in rows:owned.setdefault(pid,rows[pid])
 if status is None:
  code=child.poll()
  if code is not None:status=code
 while True:
  try:
   pid,code=os.waitpid(-1,os.WNOHANG)
   if not pid:break
   reaped.append({'pid':pid,'status':code})
   if pid==child.pid:status=os.waitstatus_to_exitcode(code);child.returncode=status
  except ChildProcessError:break
 alive=[row for pid,row in owned.items() if pid in rows and rows[pid]['start']==row['start'] and rows[pid]['state']!='Z']
 if status is not None and not alive:break
 if (received or status is not None) and stop_at is None:stop_at=time.monotonic();forced=bool(alive)
 if stop_at is not None:
  sig=signal.SIGKILL if time.monotonic()-stop_at>=3 else signal.SIGTERM
  for row in alive:
   try:os.kill(row['pid'],sig)
   except ProcessLookupError:pass
  if time.monotonic()-stop_at>=9:break
 time.sleep(.02)
rows=sample();remaining=[row for pid,row in owned.items() if pid in rows and rows[pid]['start']==row['start']]
result={'command':cmd,'pid':child.pid,'exit':status if status is not None and status>=0 else None,'signal':-status if status is not None and status<0 else None,'owned':list(owned.values()),'reaped':reaped,'remaining':remaining,'forcedCleanup':forced,'receivedSignals':received}
out.write_text(json.dumps(result,indent=2)+'\n');sys.exit(status if status is not None and status>=0 and not forced and not remaining else 1)
