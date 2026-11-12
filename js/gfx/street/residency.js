// Render ownership only. Descriptors and planner arrays are never modified.
const compare=(a,b)=>a<b?-1:a>b?1:0;
const distance=(bounds,p)=>Math.hypot(Math.max(bounds[0]-p.x,0,p.x-bounds[2]),Math.max(bounds[1]-p.z,0,p.z-bounds[3]));

export function streetResidencyCells(rows,boundsOf){
 const cells=new Map();
 for(const row of rows){
  const id=row.cell,b=boundsOf(row);let cell=cells.get(id);
  if(!cell){cell={id,rows:[],bounds:[Infinity,Infinity,-Infinity,-Infinity]};cells.set(id,cell);}
  cell.rows.push(row);cell.bounds=[Math.min(cell.bounds[0],b[0]),Math.min(cell.bounds[1],b[1]),Math.max(cell.bounds[2],b[2]),Math.max(cell.bounds[3],b[3])];
 }
 return [...cells.values()].sort((a,b)=>compare(a.id,b.id));
}
export function streetWireCells(wires){
 return streetResidencyCells(wires,wire=>{
  const b=[Infinity,Infinity,-Infinity,-Infinity];
  for(let i=0;i<wire.pts.length;i+=3){const x=Math.fround(wire.pts[i]),z=Math.fround(wire.pts[i+2]);b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],z);b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],z);}
  return b;
 });
}
export function disposeStreetGeometry(mesh){
 mesh.removeFromParent();mesh.geometry.dispose();
 for(const name of Object.keys(mesh.geometry.attributes))mesh.geometry.deleteAttribute(name);
 mesh.geometry.setIndex(null);mesh.dispose?.();
}

/** Admission uses full cell bounds and the existing category radius. Direction
 * and frustum tests remain submission policies; they cannot shorten residency.
 * No camera means no admissions. Evictions always precede admissions. */
export function createStreetResidency({categories,onAdmit=()=>undefined,onEvict=()=>{}}){
 const groups=new Map(),counts={admitted:0,evicted:0};let tick=0,closed=false;
 for(const [name,{cells,radius}]of Object.entries(categories)){
  if(!Number.isFinite(radius)||radius<0)throw Error('Finite street residency radius required');
  const ids=new Set();for(const cell of cells){
   if(ids.has(cell.id)||cell.bounds.length!==4||!cell.bounds.every(Number.isFinite))throw Error('Invalid street residency cell');ids.add(cell.id);
  }
  groups.set(name,{cells,radius,evictMarginM:Math.max(10,.1*radius),resident:new Map()});
 }
 const evict=(name,group,record)=>{onEvict(name,record.cell,record.resource);group.resident.delete(record.cell.id);record.resource=null;counts.evicted++;};
 function update(camera){
  if(closed)return false;
  const p=camera?.position??camera;if(p&&![p.x,p.y??0,p.z].every(Number.isFinite))throw Error('Finite street residency camera required');
  tick++;const admissions=[],victims=[];
  for(const [name,group]of groups){
   const ordered=group.cells.map(cell=>({cell,distance:p?(camera.isOrthographicCamera?0:distance(cell.bounds,p)):Infinity})).sort((a,b)=>a.distance-b.distance||compare(a.cell.id,b.cell.id));
   for(const row of ordered){
    const record=group.resident.get(row.cell.id),needed=row.distance<=group.radius;
    if(record){record.distance=row.distance;record.needed=needed;if(needed)record.used=tick;
     if(row.distance>group.radius+group.evictMarginM)victims.push({name,group,record});
    }else if(needed)admissions.push({name,group,...row});
   }
  }
  victims.sort((a,b)=>a.record.used-b.record.used||a.record.distance-b.record.distance||compare(a.record.cell.id,b.record.cell.id)||compare(a.name,b.name));
  for(const {name,group,record}of victims)evict(name,group,record);
  admissions.sort((a,b)=>a.distance-b.distance||compare(a.cell.id,b.cell.id)||compare(a.name,b.name));
  for(const {name,group,cell,distance}of admissions){
   const record={cell,distance,needed:true,used:tick,resource:onAdmit(name,cell)};group.resident.set(cell.id,record);counts.admitted++;
  }
  return victims.length+admissions.length>0;
 }
 const api={update,
  resident:name=>[...(groups.get(name)?.resident.values()??[])].sort((a,b)=>a.distance-b.distance||compare(a.cell.id,b.cell.id)),
  trim(fits){
   const victims=[...groups].flatMap(([name,group])=>[...group.resident.values()].filter(r=>!r.needed).map(record=>({name,group,record})))
    .sort((a,b)=>a.record.used-b.record.used||a.record.distance-b.record.distance||compare(a.record.cell.id,b.record.cell.id)||compare(a.name,b.name));
   for(const victim of victims){if(fits())return true;evict(victim.name,victim.group,victim.record);}return fits();
  },
  frameStats(){return {cells:new Set([...groups.values()].flatMap(g=>[...g.resident.keys()])).size,...counts,
   categories:Object.fromEntries([...groups].map(([name,g])=>[name,{radius:g.radius,evictMarginM:g.evictMarginM,cells:[...g.resident.keys()].sort(compare)}]))};},
  dispose(){if(closed)return;closed=true;for(const [name,g]of groups)for(const record of [...g.resident.values()])evict(name,g,record);groups.clear();}};
 return api;
}
