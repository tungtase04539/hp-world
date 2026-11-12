// Only current identities may establish parentage. A stale PID can be reused
// by another owner while a long-running monitor is still retaining its history.
export function ownedProcessIds(ps,owned,rootPid,rootStart){
  const ids=new Set([...owned.values()].filter(p=>ps.get(p.pid)?.start===p.start).map(p=>p.pid));
  if(rootStart!==undefined&&ps.get(rootPid)?.start===rootStart)ids.add(rootPid);
  const groupOwned=[...ids].some(id=>ps.get(id).pgid===rootPid);
  let changed=true;
  while(changed){
    const size=ids.size;
    for(const p of ps.values())if(ids.has(p.ppid)||(groupOwned&&p.pgid===rootPid))ids.add(p.pid);
    changed=ids.size!==size;
  }
  return ids;
}
