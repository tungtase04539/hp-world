// Same-level overlapping junctions share one reservation and one signal plan.
// Keep member discs: an enclosing circle alone would invent legal approaches.
export function compoundBoxes(junctions) {
  const js=junctions.filter(j=>!j.degenerate&&(j.nSt??j.arms.filter(a=>['p','s','t','r'].includes(a.c)).length)>=3);
  const parent=js.map((_,i)=>i),find=i=>parent[i]===i?i:(parent[i]=find(parent[i]));
  for(let i=0;i<js.length;i++)for(let k=i+1;k<js.length;k++){
    const a=js[i],b=js[k];
    if(Math.abs((a.h??2)-(b.h??2))<1&&Math.hypot(a.x-b.x,a.z-b.z)<a.rad+b.rad)parent[find(k)]=find(i);
  }
  const groups=new Map();js.forEach((j,i)=>{const k=find(i);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(j);});
  return [...groups.values()].flatMap(members=>members.some(j=>j.signal)?[members]:members.map(j=>[j])).map(members=>{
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
