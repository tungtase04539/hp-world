// Boot-only plans: geometry and OSM tags, never client detectors, RNG or device tier.
const CLASS_W = Object.freeze({p:5,s:4,t:3,r:2});
const mod=(n,d)=>((n%d)+d)%d;
const dot=(a,b)=>a.d[0]*b.d[0]+a.d[1]*b.d[1];
const axisDistance=(a,b)=>Math.abs(mod(a-b+Math.PI/2,Math.PI)-Math.PI/2);
const hashOffset=(x,z,C)=>Math.round(mod(Math.sin(Math.round(x)*12.9898+Math.round(z)*78.233)*43758.5453,1)*C*10)/10;
const armWeight=a=>(CLASS_W[a.c]||1)*Math.min(a.lanesIn,3);
function split(J,C){
  const phases=J.plan.phases,n=phases.length,gmin=Math.max(12,C-58),spare=C-n*(gmin+5);
  const sum=phases.reduce((s,p)=>s+p.weight,0);
  const greens=phases.map(p=>gmin+Math.floor(spare*p.weight/sum));
  if(n===1)greens[0]=43;else greens[0]+=C-greens.reduce((s,g)=>s+g+5,0);
  let cursor=0;phases.forEach((p,i)=>{p.g0=cursor;p.g=greens[i];cursor+=p.g+5;});
  Object.assign(J.plan,{C,amber:3,allRed:2,walk:phases.map(p=>[mod(p.g0+p.g+5,C),mod(p.g0+C-5,C)])});
}
// Fraction of a platoon arriving on green at the corridor design speed, 8 m/s.
export function corridorPass(up,upPhase,down,downPhase,distance,downOffset=down.off){
  const p=up.phases[upPhase],q=down.phases[downPhase];let pass=0,total=0;
  for(let u=.25;u<p.g;u+=.5){const t=p.g0+u-up.off+distance/8;if(mod(t+downOffset-q.g0,down.C)<q.g)pass++;total++;}
  return pass/Math.max(1,total);
}
export function buildSignalPlans(junctions,ways=[],roads=[]){
  const signals=[];
  for(const J of junctions||[]){
    const arms=J.arms||[];
    for(const a of arms){
      const road=roads[a.ri??ways[a.wi]?.ri]||ways[a.wi]||{},tags=road.traffic||{},one=tags.oneway||0;
      a.inbound=!one||one===(a.dir>0?2:1);
      a.lanesIn=Math.max(1,one?tags.lanes||1:(a.dir>0?tags.backward:tags.forward)||Math.floor((tags.lanes||2)/2));
    }
    if(!J.signal||J.degenerate)continue;
    const inbound=arms.filter(a=>a.inbound&&CLASS_W[a.c]);if(!inbound.length)continue;
    const opposite=inbound.map((a,i)=>{let best=-1,value=-.8;inbound.forEach((b,k)=>{const d=dot(a,b);if(k!==i&&d<value){value=d;best=k;}});return best;});
    const used=new Set(),groups=[];
    inbound.forEach((a,i)=>{
      if(used.has(i))return;const k=opposite[i],members=[a];used.add(i);
      if(k>=0&&opposite[k]===i&&!used.has(k)){members.push(inbound[k]);used.add(k);}
      // Double-angle mean: summing opposite direction vectors cancels the road axis.
      const angles=members.map(b=>2*Math.atan2(b.d[1],b.d[0]));
      const axis=mod(Math.atan2(angles.reduce((s,t)=>s+Math.sin(t),0),angles.reduce((s,t)=>s+Math.cos(t),0))/2,Math.PI);
      groups.push({members,axis,weight:Math.max(...members.map(armWeight)),index:i});
    });
    groups.sort((a,b)=>b.weight-a.weight||a.index-b.index);
    const phases=[];
    for(const group of groups){
      let p=phases.find(p=>axisDistance(group.axis,p.axis)<=Math.PI/6);
      if(!p&&phases.length<3){p={axis:group.axis,weight:0,arms:[]};phases.push(p);}
      if(!p)p=phases.reduce((best,q)=>axisDistance(group.axis,q.axis)<axisDistance(group.axis,best.axis)?q:best);
      p.weight=Math.max(p.weight,group.weight);p.arms.push(...group.members);
      p.axis=mod(Math.atan2(p.arms.reduce((s,a)=>s+Math.sin(2*Math.atan2(a.d[1],a.d[0])),0),p.arms.reduce((s,a)=>s+Math.cos(2*Math.atan2(a.d[1],a.d[0])),0))/2,Math.PI);
    }
    phases.forEach((p,i)=>p.arms.forEach(a=>{a.ph=i;}));
    for(const a of arms)if(!a.inbound)a.ph=phases.reduce((best,p,i)=>axisDistance(Math.atan2(a.d[1],a.d[0]),p.axis)<axisDistance(Math.atan2(a.d[1],a.d[0]),phases[best].axis)?i:best,0);
    const high=phases.filter(p=>p.arms.some(a=>a.c==='p'||a.c==='s')).length;
    const C=phases.length===1?60:phases.length===3?75:high===2?84:high===1?72:60;
    J.plan={phases,off:hashOffset(J.x,J.z,C)};split(J,C);signals.push(J);
  }
  // Deterministic Kruskal forest, highest road class then shortest link.
  const eligible=signals.filter(j=>j.plan.phases.length===2),links=[];
  const name=a=>roads[a.ri??ways[a.wi]?.ri]?.name||ways[a.wi]?.name||'';
  for(let i=0;i<eligible.length;i++)for(let k=i+1;k<eligible.length;k++){
    const a=eligible[i],b=eligible[k],dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz);if(L<60||L>600)continue;
    const aa=a.arms.find(q=>['p','s','t'].includes(q.c)&&name(q)&&(q.d[0]*dx+q.d[1]*dz)/L>.9&&b.arms.some(r=>name(r)===name(q)&&(r.d[0]*dx+r.d[1]*dz)/L<-.9));
    const ba=aa&&b.arms.find(r=>name(r)===name(aa)&&(r.d[0]*dx+r.d[1]*dz)/L<-.9);
    if(aa&&ba)links.push({a,b,ap:aa.ph,bp:ba.ph,L,weight:Math.max(CLASS_W[aa.c],CLASS_W[ba.c])});
  }
  links.sort((a,b)=>b.weight-a.weight||a.L-b.L||a.a.x-b.a.x||a.a.z-b.a.z||a.b.x-b.b.x||a.b.z-b.b.z);
  const parent=new Map(eligible.map(j=>[j,j])),neighbours=new Map(eligible.map(j=>[j,[]]));
  const root=j=>{while(parent.get(j)!==j)j=parent.get(j);return j;};
  for(const link of links){const a=root(link.a),b=root(link.b);if(a===b)continue;parent.set(b,a);neighbours.get(link.a).push(link);neighbours.get(link.b).push(link);}
  const visited=new Set();
  for(const first of eligible){
    if(visited.has(first))continue;const tree=[],stack=[first];visited.add(first);
    while(stack.length){const a=stack.pop();tree.push(a);for(const l of neighbours.get(a)){const b=l.a===a?l.b:l.a;if(!visited.has(b)){visited.add(b);stack.push(b);}}}
    const C=Math.max(...tree.map(j=>j.plan.C));tree.forEach(j=>split(j,C));
    tree.sort((a,b)=>b.plan.phases.reduce((s,p)=>s+p.weight,0)-a.plan.phases.reduce((s,p)=>s+p.weight,0)||a.x-b.x||a.z-b.z);
    const seen=new Set([tree[0]]),queue=[tree[0]];tree[0].plan.off=hashOffset(tree[0].x,tree[0].z,C);
    for(let index=0;index<queue.length;index++){
      const a=queue[index];for(const link of neighbours.get(a)){
        const b=link.a===a?link.b:link.a;if(seen.has(b))continue;
        const ap=link.a===a?link.ap:link.bp,bp=link.a===a?link.bp:link.ap;let best=-Infinity,off=0;
        for(let delta=0;delta<C;delta++){
          const forward=corridorPass(a.plan,ap,b.plan,bp,link.L,delta),backward=corridorPass({...b.plan,off:delta},bp,a.plan,ap,link.L);
          const score=forward>=.25&&backward>=.25?forward+backward:-1;
          if(score>best+1e-9){best=score;off=delta;}
        }
        b.plan.off=off;b.plan.coordination={x:a.x,z:a.z,distance:link.L,phase:bp,parentPhase:ap};seen.add(b);queue.push(b);
      }
    }
  }
  return junctions;
}
