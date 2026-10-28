// Read the same authenticated snapshots as the app bodies. Never send commands,
// grant progress or manufacture counts when the connection is unavailable.
export async function readPhoneSummary(net){
  const [wallet,friends,stamps]=await Promise.allSettled([
    Promise.resolve().then(()=>net.economy?.()),
    Promise.resolve().then(()=>net.social?.http?.friends?.()),
    Promise.resolve().then(()=>net.tourStamps?.()),
  ]);
  const value=result=>result.status==='fulfilled'?result.value:null;
  const w=value(wallet),f=value(friends),s=value(stamps),summary={};
  if(w?.ok&&Number.isFinite(w.data?.balance))summary.balance=w.data.balance;
  if(f?.ok&&Array.isArray(f.friends))summary.friends=f.friends.filter(x=>x.online===true).length;
  if(s?.ok&&Array.isArray(s.data?.stamps))summary.stamps=new Set(s.data.stamps).size;
  return summary;
}
