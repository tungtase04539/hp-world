// Merge overlapping painted junction discs at the same road elevation. Members
// retain their real arm origins and pole positions; admission uses one box.
export function compoundBoxes(junctions) {
  const parent=junctions.map((_,i)=>i),find=i=>parent[i]===i?i:(parent[i]=find(parent[i]));
  for(let i=0;i<junctions.length;i++)for(let k=i+1;k<junctions.length;k++) {
    const a=junctions[i],b=junctions[k];
    if(!(a.signal||b.signal)||a.degenerate||b.degenerate||a.arms.length<3||b.arms.length<3||Math.abs((a.h??2)-(b.h??2))>1)continue;
    if(Math.hypot(a.x-b.x,a.z-b.z)<a.rad+b.rad)parent[find(k)]=find(i);
  }
  const groups=new Map();
  junctions.forEach((j,i)=>{const key=find(i);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(j);});
  return [...groups.values()].map(members=>{
    if(members.length===1)return members[0];
    const root=members.find(j=>j.signal)||members[0];
    return {...root,members,signal:members.some(j=>j.signal),arms:members.flatMap(j=>j.arms),
      rad:Math.max(...members.map(j=>Math.hypot(j.x-root.x,j.z-root.z)+j.rad)),
      nSt:members.reduce((n,j)=>n+(j.nSt??j.arms.length),0)};
  });
}
