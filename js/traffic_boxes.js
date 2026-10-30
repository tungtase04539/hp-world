// Same-level overlapping junctions share one reservation and one signal plan.
// Keep member discs: an enclosing circle alone would invent legal approaches.
// links (optional): road pieces [x0,z0,x1,z1]. Overlapping unsignalised junctions
// stay separate unless a piece starts inside one and ends inside another while
// lying wholly within one disc's margin: such a link has no room for a stop line
// outside both boxes, so the junctions must share one reservation.
export function compoundBoxes(junctions, links=null) {
  const js=junctions.filter(j=>!j.degenerate&&(j.nSt??j.arms.filter(a=>['p','s','t','r'].includes(a.c)).length)>=3);
  const parent=js.map((_,i)=>i),find=i=>parent[i]===i?i:(parent[i]=find(parent[i]));
  for(let i=0;i<js.length;i++)for(let k=i+1;k<js.length;k++){
    const a=js[i],b=js[k];
    if(Math.abs((a.h??2)-(b.h??2))<1&&Math.hypot(a.x-b.x,a.z-b.z)<a.rad+b.rad)parent[find(k)]=find(i);
  }
  const groups=new Map();js.forEach((j,i)=>{const k=find(i);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(j);});
  const inside=(j,x,z,m)=>(x-j.x)**2+(z-j.z)**2<=(j.rad+m)**2;
  const split=members=>{
    if(members.some(j=>j.signal))return [members];
    const up=members.map((_,i)=>i),f=i=>up[i]===i?i:(up[i]=f(up[i]));
    if(links)for(const [x0,z0,x1,z1] of links){
      const S=[],E=[],B=[];
      members.forEach((j,i)=>{if(inside(j,x0,z0,0))S.push(i);if(inside(j,x1,z1,0))E.push(i);if(inside(j,x0,z0,2)&&inside(j,x1,z1,2))B.push(i);});
      const all=[...new Set([...S,...E])];
      if(!B.length||all.length<2)continue;
      for(const i of [...all,...B])up[f(i)]=f(all[0]);
    }
    const out=new Map();members.forEach((j,i)=>{const r=f(i);if(!out.has(r))out.set(r,[]);out.get(r).push(j);});
    return [...out.values()];
  };
  return [...groups.values()].flatMap(split).map(members=>{
    if(members.length===1)return {...members[0],members};
    const x=members.reduce((s,j)=>s+j.x,0)/members.length,z=members.reduce((s,j)=>s+j.z,0)/members.length;
    return {...members.find(j=>j.signal),x,z,members,signal:members.some(j=>j.signal),
      rad:Math.max(...members.map(j=>Math.hypot(j.x-x,j.z-z)+j.rad)),
      nSt:members.reduce((s,j)=>s+(j.nSt??j.arms.length),0),arms:members.flatMap(j=>j.arms)};
  });
}
export function boxDistance(j,x,z) {
  if(!j.members)return Math.hypot(x-j.x,z-j.z);
  let d=Infinity;for(const m of j.members){const dx=x-m.x,dz=z-m.z;d=Math.min(d,dx*dx+dz*dz);}return Math.sqrt(d);
}
export function insideBox(j,x,z,margin=0) {
  if(!j.members){const dx=x-j.x,dz=z-j.z;return dx*dx+dz*dz<=(j.rad+margin)**2;}
  for(const m of j.members){const dx=x-m.x,dz=z-m.z;if(dx*dx+dz*dz<=(m.rad+margin)**2)return true;}return false;
}
