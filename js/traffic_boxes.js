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
    // Keep a large overlapping disc group split. A city-wide transitive
    // overlap is not evidence that all of its junctions share one stop line.
    const diameter=Math.max(...members.flatMap(a=>members.map(b=>Math.hypot(a.x-b.x,a.z-b.z))));
    // A two-disc overlap has a usable stop line on each side; the exceptional
    // case is a compact three-way cluster whose short connectors otherwise
    // leave a vehicle between two boxes.
    if(members.length!==3||diameter>60)return members.map(j=>[j]);
    const up=members.map((_,i)=>i),f=i=>up[i]===i?i:(up[i]=f(up[i]));
    if(links)for(const link of links){
      const [x0,z0,x1,z1]=link, length=Number.isFinite(link[4])?link[4]:Math.hypot(x1-x0,z1-z0);
      const S=[],E=[],B=[];
      members.forEach((j,i)=>{if(inside(j,x0,z0,0))S.push(i);if(inside(j,x1,z1,0))E.push(i);if(inside(j,x0,z0,2)&&inside(j,x1,z1,2))B.push(i);});
      const all=[...new Set([...S,...E])];
      // A longer connector has room for two independent approaches and must
      // retain separate stop lines.
      if(!B.length||all.length<2||length>=Math.min(...B.map(i=>members[i].rad+(members.every(j=>j.virtual)?6:3))))continue;
      for(const i of [...all,...B])up[f(i)]=f(all[0]);
    }
    const out=new Map();members.forEach((j,i)=>{const r=f(i);if(!out.has(r))out.set(r,[]);out.get(r).push(j);});
    return [...out.values()].flatMap(group=>group.length===3?[group]:group.map(j=>[j]));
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
