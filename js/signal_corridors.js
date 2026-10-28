const weights={p:5,s:4,t:3,r:2},mod=(x,C)=>((x%C)+C)%C;
const phaseWeight=p=>Math.max(...p.arms.filter(a=>a.inbound).map(a=>(weights[a.c]||1)*Math.min(a.lanesIn,3)));
export function coordinateSignals(junctions,ways,roads) {
  const js=junctions.filter(j=>j.plan?.phases.length===2),links=[],adj=js.map(()=>[]),parent=js.map((_,i)=>i);
  const find=i=>parent[i]===i?i:(parent[i]=find(parent[i]));
  const road=a=>roads[a.ri]||roads[ways[a.wi]?.ri]||ways[a.wi]||{};
  for(let i=0;i<js.length;i++)for(let k=i+1;k<js.length;k++){
    const a=js[i],b=js[k],L=Math.hypot(a.x-b.x,a.z-b.z);if(L<60||L>600)continue;
    let best=null;
    for(const aa of a.arms)for(const bb of b.arms){
      if(!['p','s','t'].includes(aa.c)||!['p','s','t'].includes(bb.c)||!road(aa).name||road(aa).name!==road(bb).name)continue;
      if((aa.d[0]*(b.x-a.x)+aa.d[1]*(b.z-a.z))/L<=.9||(bb.d[0]*(a.x-b.x)+bb.d[1]*(a.z-b.z))/L<=.9)continue;
      const w=Math.min(weights[aa.c],weights[bb.c]);if(!best||w>best.w)best={i,k,L,w,pa:aa.ph,pb:bb.ph};
    }
    if(best)links.push(best);
  }
  links.sort((a,b)=>b.w-a.w||a.L-b.L||a.i-b.i||a.k-b.k);
  for(const l of links){const a=find(l.i),b=find(l.k);if(a===b)continue;parent[b]=a;adj[l.i].push(l);adj[l.k].push(l);}
  const groups=new Map();js.forEach((j,i)=>{const k=find(i);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(i);});
  const weight=j=>j.arms.filter(a=>a.inbound).reduce((s,a)=>s+(weights[a.c]||0)*Math.min(a.lanesIn,3),0);
  for(const group of groups.values()){
    if(group.length<2)continue;
    const C=Math.max(...group.map(i=>js[i].plan.C));
    for(const i of group){
      const plan=js[i].plan,min=Math.max(12,C-58),ws=plan.phases.map(phaseWeight),sum=ws[0]+ws[1],available=C-10-2*min;
      const greens=ws.map(w=>min+Math.floor(available*w/sum));greens[0]+=C-10-greens[0]-greens[1];
      let cursor=0;plan.phases.forEach((p,k)=>{p.g0=cursor;p.g=greens[k];cursor+=p.g+5;});
      plan.C=C;plan.walk=plan.phases.map(p=>[mod(p.g0+p.g+5,C),mod(p.g0+C-5,C)]);
    }
    const root=group.toSorted((a,b)=>weight(js[b])-weight(js[a])||js[a].x-js[b].x||js[a].z-js[b].z)[0];
    js[root].plan.off=mod(js[root].plan.off,C);
    const seen=new Set([root]),queue=[root];
    for(const i of queue)for(const l of adj[i]){
      const k=l.i===i?l.k:l.i;if(seen.has(k))continue;seen.add(k);queue.push(k);
      const A=js[i].plan,B=js[k].plan,pa=A.phases[l.i===i?l.pa:l.pb],pb=B.phases[l.i===i?l.pb:l.pa],tau=l.L/8;
      let best=-1,chosen=0;
      for(let delta=0;delta<C;delta++){
        let ab=0,ba=0;
        for(let t=.5;t<pa.g;t++)if(mod(pa.g0+t-A.off+tau+delta-pb.g0,C)<pb.g)ab++;
        for(let t=.5;t<pb.g;t++)if(mod(pb.g0+t-delta+tau+A.off-pa.g0,C)<pa.g)ba++;
        const score=ab/pa.g+ba/pb.g;if(score>best+1e-9){best=score;chosen=delta;}
      }
      B.off=chosen;
    }
  }
}
