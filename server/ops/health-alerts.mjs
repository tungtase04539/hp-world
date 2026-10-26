// Read-only operational checks. The caller owns scheduling and alert delivery.
// Keep this outside the game process so a dead game can still raise an alert.
export async function checkOperationalHealth({probes,alerts}) {
 const checks={
  crash:async()=>!(await probes.server()),
  db:async()=>{const d=await probes.database();return !d.ok||d.outboxOldestSeconds>=300||d.outboxPending>=100;},
  storage:async()=>{const q=await probes.quota();return q.bytes>=q.maxBytes*0.8||q.objects>=q.maxObjects*0.8;},
  disk:async()=>{const d=await probes.disk();return d.freeBytes<5*1024**3||d.freeBytes/d.totalBytes<0.2;},
  tunnel:async()=>!(await probes.tunnel()),
  backup:async()=>!(await probes.backup()),
 };
 const result=[];
 for(const [kind,check] of Object.entries(checks)){
  let failed;try{failed=await check();}catch{failed=true;}
  if(failed)result.push({kind,sent:await alerts.send(kind,`Operational check failed: ${kind}`)});
 }
 return result;
}
