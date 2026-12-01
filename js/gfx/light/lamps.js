import { LIGHT_DATA } from './light_data.js';
export const LAMP_TYPES = LIGHT_DATA.lamps;
export const POOL_MESH_NAMES = Object.freeze([/^props_lamp_pools$/, /^night_lamp_pools$/, /^night_parks_wash_\d+$/]);
export function seedFor(value){let h=2166136261;for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619);}h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;h=Math.imul(h,0x846ca68b);return (h^(h>>>16))>>>0;}
const unit=seed=>(seed>>>0)/4294967295;
const positionKey=p=>`${p.x},${p.z}`;
function cell(map,x,z,make=false){let row=map.get(x);if(!row&&make)map.set(x,row=new Map());let a=row?.get(z);if(!a&&make)row.set(z,a=[]);return a;}
function streetGroups(rows){
 const parents=rows.map((_,i)=>i),buckets=new Map();
 const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
 for(let i=0;i<rows.length;i++){
  const p=rows[i],cx=Math.floor(p.x/45),cz=Math.floor(p.z/45);
  for(let x=cx-1;x<=cx+1;x++)for(let z=cz-1;z<=cz+1;z++)for(const j of cell(buckets,x,z)||[]){
   const q=rows[j],angle=Math.abs(Math.atan2(Math.sin((p.heading||0)-(q.heading||0)),Math.cos((p.heading||0)-(q.heading||0))));
   if(p.c===q.c&&angle<=20*Math.PI/180&&Math.hypot(p.x-q.x,p.z-q.z)<=45)parents[root(i)]=root(j);
  }
  cell(buckets,cx,cz,true).push(i);
 }
 const groups=new Map();for(let i=0;i<rows.length;i++){const r=root(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(i);}
 const ids=new Map();for(const members of groups.values()){const keys=members.map(i=>positionKey(rows[i])).sort();const street=`${rows[members[0]].c||'p'}:${keys[0]}:${keys[keys.length-1]}`;for(const i of members)ids.set(i,street);}return ids;
}
/** Unculled inputs only. Positions supplied in metres; y is the foot elevation.
 * Props without y need installation's world.groundHeight adapter. */
export function collectLamps({propsLists={},weatherHeads=[],nightParks,extra=[]}={}){
 const list=[],cobra=propsLists.cobraI||[],streets=streetGroups(cobra);
 function add(source,type,p,x=p.x,y=p.y??LAMP_TYPES[type].headH,z=p.z,options={}){
  const id=p.id??`${source}:${positionKey(p)}`,seed=p.seed??seedFor(id);list.push({id,type,x,y,z,dirX:p.dirX??p.rx??0,dirZ:p.dirZ??p.rz??1,seed,source,...options});
 }
 for(let i=0;i<cobra.length;i++){
  const p=cobra[i],street=streets.get(i),type=unit(seedFor(street))<LIGHT_DATA.rules.coreHpsShare?'L_HPS_COBRA':'L_LED_COBRA';
  const rx=p.rx??Math.cos(p.heading||0),rz=p.rz??-Math.sin(p.heading||0);
  add('cobraI',type,p,p.x+rx*2.05,(p.y||0)+LAMP_TYPES[type].headH,p.z+rz*2.05,{street,dirX:rx,dirZ:rz}); // XD6 §7.1 reach 2.05, head 9.4.
 }
 for(const p of propsLists.poleLampI||[]){const rx=p.rx??-(p.S?.nx??-Math.cos(p.heading||0)),rz=p.rz??-(p.S?.nz??Math.sin(p.heading||0));const hps=unit(seedFor('pole:'+positionKey(p)))<LAMP_TYPES.L_POLE_ARM.alt.share;add('poleLampI','L_POLE_ARM',p,p.x+rx*1.7,(p.y||0)+LAMP_TYPES.L_POLE_ARM.headH,p.z+rz*1.7,{hps,dirX:rx,dirZ:rz});} // XD6 §7.1.
 for(const p of propsLists.ornI||[])add('ornI','L_HERITAGE_GLOBE',p,p.x,(p.y||0)+LAMP_TYPES.L_HERITAGE_GLOBE.headH,p.z);
 const propsIndex=createLampIndex(list),near=[];
 for(const p of weatherHeads){if(propsIndex.within(p.x,p.z,5,near).length)continue;
  // PROVISIONAL (XB10/XH1): absolute head-height thresholds when no foot source exists.
  const type=p.y>=18?'L_PORT_MAST':p.y>=8.5?'L_HPS_COBRA':p.y>=6?'L_POLE_ARM':'L_HERITAGE_GLOBE';add('weatherHeads',type,p);
 }
 for(const p of nightParks?.posts||[])add('nightParks','L_PARK_POST',p);
 for(const mesh of nightParks?.meshes||[]){
  if(!/^night_parks_posts_\d+$/.test(mesh.name)||!mesh.instanceMatrix)continue;
  const a=mesh.instanceMatrix.array,w=mesh.matrixWorld?.elements;
  for(let i=0;i<mesh.count;i++){const k=i*16,x=a[k+12],y=a[k+13]+Math.hypot(a[k+4],a[k+5],a[k+6])*.5,z=a[k+14];const p={x:w?w[0]*x+w[4]*y+w[8]*z+w[12]:x,y:w?w[1]*x+w[5]*y+w[9]*z+w[13]:y,z:w?w[2]*x+w[6]*y+w[10]*z+w[14]:z,id:`nightParks:${mesh.name}:${i}`};add('nightParks','L_PARK_POST',p);}
 }
 for(const p of extra){const t=LAMP_TYPES[p.type];if(!t)throw Error('xb4c: unknown lamp type '+p.type);const seed=p.seed??seedFor(p.id??'extra:'+positionKey(p)),cool=p.type==='L_PORT_MAST'?(p.cool??unit(seedFor('mast:'+seed))<t.alt.share):false;add('extra',p.type,p,p.x,p.y,p.z,{...p,seed,...(p.type==='L_PORT_MAST'?{cool,color:cool?t.alt.color:t.color}:{})});}
 return list;
}
/** Query storage belongs to caller; hash keys are numbers, never per-query strings. */
export function createLampIndex(list){
 const size=45,buckets=new Map();let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
 for(const p of list){const x=Math.floor(p.x/size),z=Math.floor(p.z/size);cell(buckets,x,z,true).push(p);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);}
 const d2=(p,x,z)=>(p.x-x)**2+(p.z-z)**2;
 function accept(p,x,z,n,out){const d=d2(p,x,z);let i=out.length;while(i>0&&(d<d2(out[i-1],x,z)||(d===d2(out[i-1],x,z)&&p.id<out[i-1].id)))i--;if(i>=n)return;for(let j=Math.min(out.length,n-1);j>i;j--)out[j]=out[j-1];out[i]=p;if(out.length>n)out.length=n;}
 function nearest(x,z,n,out){
  out.length=0;n=Math.min(list.length,Math.max(0,Math.floor(n)));if(!n)return out;
  const cx=Math.floor(x/size),cz=Math.floor(z/size),end=Math.max(Math.abs(cx-minX),Math.abs(cx-maxX),Math.abs(cz-minZ),Math.abs(cz-maxZ));
  if(end>64){for(const p of list)accept(p,x,z,n,out);return out;}
  for(let r=0;r<=end;r++){
   for(let i=cx-r;i<=cx+r;i++)for(let j=cz-r;j<=cz+r;j++){if(r&&i!==cx-r&&i!==cx+r&&j!==cz-r&&j!==cz+r)continue;const a=cell(buckets,i,j);if(a)for(const p of a)accept(p,x,z,n,out);}
   const edge=Math.min(x-(cx-r)*size,(cx+r+1)*size-x,z-(cz-r)*size,(cz+r+1)*size-z);
   if(out.length===n&&d2(out[n-1],x,z)<=edge*edge)break;
  }return out;
 }
 function within(x,z,r,out){out.length=0;const r2=r*r;if(r<0)return out;
  for(let i=Math.max(minX,Math.floor((x-r)/size));i<=Math.min(maxX,Math.floor((x+r)/size));i++)for(let j=Math.max(minZ,Math.floor((z-r)/size));j<=Math.min(maxZ,Math.floor((z+r)/size));j++){const a=cell(buckets,i,j);if(a)for(const p of a)if(d2(p,x,z)<=r2)out.push(p);}return out;
 }return {nearest,within};
}
/** realSeconds = elapsed unpaused real time since the eligible photocell edge.
 * Caller owns that clock, so this function is pure and worker-safe. */
export function lampActivity({sunEl,rising=false,cloud=0,precipitation=0,realSeconds=0,lamp}){
 const r=LIGHT_DATA.rules,t=LAMP_TYPES[lamp.type],storm=sunEl<r.stormBelow&&cloud>=r.cloudAtLeast&&precipitation>=r.precipitationAtLeast;
 const eligible=storm||(rising?sunEl<=r.morningAbove:sunEl<r.eveningBelow);
 const elapsed=realSeconds-(storm?0:unit(lamp.seed||0)*r.staggerSeconds); // XD6 §2.5: the 0–90s stagger belongs to the evening rule.
 const hps=lamp.hps||lamp.type==='L_HPS_COBRA'||(lamp.type==='L_PORT_MAST'&&!lamp.cool);
 const color=lamp.type==='L_PORT_MAST'&&lamp.cool?t.alt.color:(hps?LAMP_TYPES.L_HPS_COBRA:t).color||[1,1,1];
 if(!eligible||elapsed<0)return {on:false,intensity:0,color};
 if(!hps)return {on:true,intensity:1,color};const warm=LIGHT_DATA.city.hpsWarmup,u=Math.max(0,Math.min(1,elapsed/warm.seconds)),s=u*u*(3-2*u);
 return {on:true,intensity:warm.intensityStart+(1-warm.intensityStart)*s,color:color.map((c,i)=>warm.colorStart[i]+(c-warm.colorStart[i])*s)};
}
function curve(rows,h){for(let i=1;i<rows.length;i++)if(h<=rows[i][0]){const a=rows[i-1],b=rows[i],u=(h-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*u;}return rows[rows.length-1][1];}
export function cityActivity(hours){const h=((hours%24)+24)%24;return {windowsLit:curve(LIGHT_DATA.city.windowsLit,h),shopsOpen:curve(LIGHT_DATA.city.shopsOpen,h)};}
