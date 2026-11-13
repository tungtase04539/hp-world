// Offline evidence helpers. No browser, clock, randomness, I/O or runtime consumer.
import {BUDGET,SHARES} from '../../js/gfx/budget.js';
import {cityxBudget} from '../../js/cityx_policy.js';
const MIB=1048576,TIERS={T3:3,T2:2,T2M:1,T1:1,T0:0};
const finite=(v,name)=>{if(!Number.isFinite(v)||v<0)throw new RangeError(name+' must be finite and nonnegative');return v;};
const compareKey=(a,b)=>{const x=a.split(',').map(Number),y=b.split(',').map(Number);return x[0]-y[0]||x[1]-y[1];};
const keyParts=key=>{if(typeof key!=='string'||!/^[-]?\d+,[-]?\d+$/.test(key))throw new RangeError('invalid cell key');return key.split(',').map(Number);};

/** XB8b2 item 6 replica, deliberately separate from any runtime admission decision.
 * d is the caller's square-distance, like cityxSelect. Each selection skips a
 * misfit and continues; combined selection also reserves the measured OFF env.
 */
export function xb8b2AdmitReplica({profile,envUsed,cells}){
  if(!(profile in TIERS))throw new RangeError('unknown profile '+profile);
  for(const k of ['calls','tris','bytes'])finite(envUsed?.[k],'envUsed.'+k);
  const total=BUDGET[profile],shares=SHARES[profile==='T0'?'T1':profile];
  const env={calls:shares.callsTotal.water_sky_hlod_cityx*total.callsTotal,tris:shares.trisTotal.water_sky_hlod_cityx*total.trisTotal,bytes:.10*total.gpuMemMiB*MIB};
  const legacy=cityxBudget(TIERS[profile]),budget={...legacy,calls:Math.min(legacy.calls,Math.floor(env.calls*.5)),triangles:Math.min(legacy.triangles,Math.floor(env.tris*.5)),bytes:env.bytes};
  const seen=new Set();
  const ordered=cells.map(c=>{keyParts(c.key);if(seen.has(c.key))throw new RangeError('duplicate cell '+c.key);seen.add(c.key);for(const k of ['d','calls','tris','bytes'])finite(c[k],'cell.'+k);return {...c};}).sort((a,b)=>a.d-b.d||compareKey(a.key,b.key));
  const binding=new Set();
  const select=combined=>{
    const used={calls:0,tris:0,bytes:0},keys=[];
    for(const c of ordered){
      if(c.d>=budget.radius){binding.add('radius');continue;}
      const reasons=[];
      if(keys.length>=budget.cells)reasons.push('cells');
      for(const k of ['calls','tris','bytes']){
        if(used[k]+c[k]>budget[k==='tris'?'triangles':k])reasons.push('budget.'+k);
        if(combined&&envUsed[k]+used[k]+c[k]>env[k])reasons.push('combined.'+k);
      }
      if(reasons.length){reasons.forEach(r=>binding.add(r));continue;}
      keys.push(c.key);for(const k of ['calls','tris','bytes'])used[k]+=c[k];
    }
    if(combined)for(const k of ['calls','tris','bytes'])if(envUsed[k]>env[k])binding.add('combined.'+k);
    return {keys,used};
  };
  const alone=select(false),combined=select(true);
  return {budget,environmentBudget:env,admittedBudgetOnly:alone.keys.length,admittedCombined:combined.keys.length,binding:[...binding].sort(),keys:{budgetOnly:alone.keys,combined:combined.keys},used:{budgetOnly:alone.used,combined:combined.used}};
}
function segmentDistance(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],n=dx*dx+dz*dz,t=n?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/n)):0;return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);}
function footprintDistance(x,z,p){let inside=false,min=Infinity;for(let i=0,j=p.length-1;i<p.length;j=i++){
  const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  min=Math.min(min,segmentDistance(x,z,a,b));}return inside?0:min;}
function centroid(p){let area=0,x=0,z=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],n=a[0]*b[1]-b[0]*a[1];area+=n;x+=(a[0]+b[0])*n;z+=(a[1]+b[1])*n;}return Math.abs(area)>1e-8?[x/(3*area),z/(3*area)]:[p.reduce((n,a)=>n+a[0],0)/p.length,p.reduce((n,a)=>n+a[1],0)/p.length];}
/** Eight fixed selection rules; rows may be a halo Map/object or a flat fixture. */
export function selectInRingPoses(sectors,ledger,rows){
  const ss=Array.isArray(sectors)?sectors:sectors.sectors,ls=Array.isArray(ledger)?ledger:ledger.cells;
  const costs=new Map(ls.map(r=>[r.key,r.profiles?.T3?.tris??r.T3?.tris??0]));
  const eligible=ss.filter(s=>s.world==='in'&&s.cityx===false&&['A','B'].includes(s.ring)&&costs.get(s.key)>0);
  const dense=ring=>eligible.filter(s=>s.ring===ring).sort((a,b)=>costs.get(b.key)-costs.get(a.key)||compareKey(a.key,b.key));
  const mandatory=eligible.find(s=>s.key==='14,-15'&&s.ring==='B');
  const selected=[...dense('A').slice(0,4),mandatory,...dense('B').filter(s=>s.key!=='14,-15').slice(0,3)];
  if(!mandatory||selected.length!==8||selected.some(s=>!s))throw new Error('eight poses need four eligible cells per ring including 14,-15');
  return selected.map((s,i)=>{
    const [ix,iz]=keyParts(s.key),tile=450,cx=(ix+.5)*tile,cz=(iz+.5)*tile;
    const source=rows instanceof Map?rows.get(s.key):Array.isArray(rows)?rows:rows[s.key];
    const polys=(source??[]).map(r=>r.footprint).filter(p=>{if(!Array.isArray(p)||p.length<3)return false;if(!Array.isArray(rows))return true;let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;for(const [x,z]of p){minX=Math.min(minX,x);minZ=Math.min(minZ,z);maxX=Math.max(maxX,x);maxZ=Math.max(maxZ,z);}return maxX>=ix*tile-3&&minX<=(ix+1)*tile+3&&maxZ>=iz*tile-3&&minZ<=(iz+1)*tile+3;});
    if(!polys.length)throw new Error('pose has no footprints '+s.key);
    const candidates=[];
    for(let x=Math.ceil(ix*tile/15)*15;x<(ix+1)*tile;x+=15)for(let z=Math.ceil(iz*tile/15)*15;z<(iz+1)*tile;z+=15)candidates.push({x,z,d:(x-cx)**2+(z-cz)**2});
    candidates.sort((a,b)=>a.d-b.d||a.x-b.x||a.z-b.z);
    let point;
    for(const c of candidates){let clearance=Infinity;for(const p of polys){clearance=Math.min(clearance,footprintDistance(c.x,c.z,p));if(clearance<3-1e-9)break;}if(clearance>=3-1e-9){point={...c,clearanceM:clearance};break;}}
    if(!point)throw new Error('no clear 15 m grid pose '+s.key);
    const target=polys.map(centroid).sort((a,b)=>Math.hypot(a[0]-point.x,a[1]-point.z)-Math.hypot(b[0]-point.x,b[1]-point.z)||a[0]-b[0]||a[1]-b[1])[0];
    return {id:'ring_'+(i+1),key:s.key,ring:s.ring,x:point.x,z:point.z,clearanceM:point.clearanceM,yaw:Math.atan2(target[0]-point.x,target[1]-point.z),target,ledgerT3Tris:costs.get(s.key)};
  });
}
/** Count once per triangle, by world-space centroid in a half-open cell square. */
export function hlodUnderCells(positions,index,cells,tile){
  if(!Number.isFinite(tile)||tile<=0||positions.length%3)throw new RangeError('invalid positions/tile');
  const mask=new Set(cells.map(c=>{const key=typeof c==='string'?c:c.key;keyParts(key);return key;})),n=index?.length??positions.length/3;
  if(n%3)throw new RangeError('invalid triangle index length');let count=0;
  for(let i=0;i<n;i+=3){let x=0,z=0;for(let j=0;j<3;j++){const k=index?index[i+j]:i+j;if(!Number.isInteger(k)||k<0||k*3+2>=positions.length)throw new RangeError('triangle index out of bounds');if(!Number.isFinite(positions[k*3])||!Number.isFinite(positions[k*3+1])||!Number.isFinite(positions[k*3+2]))throw new RangeError('nonfinite position');x+=positions[k*3];z+=positions[k*3+2];}
    if(mask.has(Math.floor(x/3/tile)+','+Math.floor(z/3/tile)))count++;}
  return count;
}
/** The SPLIT post_ui bucket includes UI, unclassified scene draws and post deltas. */
export function postUiBreakdown(draws){
  const result={calls:0,tris:0,byPass:{},byGfxSys:{},byFamily:{},byMaterialType:{}};
  for(const d of draws){if(!['ui','other','post'].includes(d.gfxSys)&&d.pass!=='post')continue;finite(d.calls,'draw.calls');finite(d.tris,'draw.tris');result.calls+=d.calls;result.tris+=d.tris;
    for(const [axis,key]of [['byPass','pass'],['byGfxSys','gfxSys'],['byFamily','family'],['byMaterialType','materialType']]){const r=result[axis][d[key]??'unknown']??={calls:0,tris:0};r.calls+=d.calls;r.tris+=d.tris;}}
  return result;
}
function storageBytes(g){
  if(Number.isFinite(g.bytes)&&g.bytes>0)return g.bytes;
  const formats={32856:4,35907:4,34842:8,34836:16,33321:1,33323:2,33325:2,33326:4,33327:4,33328:8,32849:3,35905:3,34843:6,34837:12,33189:2,33190:4,36012:4,35056:4,36013:8};
  const calc=p=>{
    const w=p.width,h=p.height,d=p.depth??1;if(![w,h,d].every(n=>Number.isFinite(n)&&n>0))return 0;
    let bpp=formats[p.internalFormat];
    if(!bpp){const channelCount=({6408:4,6407:3,6403:1,33319:2,6402:1,34041:1})[p.format??p.internalFormat],channelBytes=({5121:1,5120:1,5126:4,5125:4,5124:4,5123:2,5122:2,5131:2,36193:2})[p.type];if(!channelCount||!channelBytes)return 0;bpp=p.type===34042?4:p.type===36269?8:channelCount*channelBytes;}
    let sum=0,levels=p.levels??(p.generatedMipmaps?Math.floor(Math.log2(Math.max(w,h)))+1:1);
    for(let l=0;l<levels;l++)sum+=Math.max(1,Math.floor(w/2**l))*Math.max(1,Math.floor(h/2**l))*(p.shrinkDepth?Math.max(1,Math.floor(d/2**l)):d)*bpp;
    return sum*(p.faces??(p.target===34067?6:1));
  };
  if(g.planes)return Object.values(g.planes).filter(p=>!g.generatedMipmaps||p.level===0).reduce((n,p)=>n+calc({...p,levels:g.generatedMipmaps?undefined:1,generatedMipmaps:g.generatedMipmaps,shrinkDepth:g.target===32879}),0);
  return calc({...g,shrinkDepth:g.target===32879});
}
/** Recover natural/video/cube image dimensions and observed GL storage; never
 * turn an unresolved descriptor into an asserted zero-byte allocation.
 */
export function classifyUnsizedTexture(desc){
  const estimate=desc.estimatedBytes??desc.estimate??0;
  if(Number.isFinite(estimate)&&estimate>0)return {classification:'sized',bytes:estimate,method:'stats.js'};
  const observed=desc.gl?storageBytes(desc.gl):0;
  if(observed>0)return {classification:'unsized-recovered',bytes:observed,method:'observed-gl'};
  const flags=desc.flags??{},image=desc.image??{};
  const bpp=desc.format===1026?(desc.type===1012?2:4):desc.format===1027?(desc.type===1015?8:4):(({1021:1,1022:3,1023:4,1028:1,1030:2,1032:3,1033:4})[desc.format]??4)*([1011,1012,1016].includes(desc.type)?2:[1013,1014,1015].includes(desc.type)?4:1);
  const size=i=>(i?.width||i?.naturalWidth||i?.videoWidth||0)*(i?.height||i?.naturalHeight||i?.videoHeight||0)*(i?.depth||1)*bpp;
  let bytes=(flags.Cube||flags.isCubeTexture)?(image.faces??[]).reduce((n,i)=>n+size(i),0):size(image);
  if(desc.generateMipmaps)bytes*=4/3;
  return Number.isFinite(bytes)&&bytes>0?{classification:'unsized-recovered',bytes,method:'image-dimensions'}:{classification:'unresolved',bytes:null,method:'no-sized-image-or-observed-storage'};
}
export function explainMemLeft(optionsRow,envRow){
  const profile=optionsRow.profile;if(!BUDGET[profile])throw new RangeError('unknown profile '+profile);
  const envBytes=envRow.allocatedBytes??envRow.allocation?.allocatedBytes??envRow.bytes;finite(envBytes,'environment bytes');
  const allowanceMiB=.1*BUDGET[profile].gpuMemMiB,residentMiB=allowanceMiB-envBytes/MIB;
  return {profile,allowanceMiB,environmentMiB:envBytes/MIB,residentMiB,recordedMiB:optionsRow.residentMiB??null,differenceMiB:optionsRow.residentMiB==null?null:residentMiB-optionsRow.residentMiB,cardsMiB:optionsRow.cardsMiB??null,cardsSubtracted:false,binding:residentMiB<0?'combined environment bytes':'none',formula:'0.10 * gpuMemMiB - environment allocated bytes / 1048576'};
}
