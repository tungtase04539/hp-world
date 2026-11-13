// Pure offline policy helpers. No runtime consumer and no I/O.
import {BUDGET,PROFILES} from '../../js/gfx/budget.js';
import {horizonBudget,horizonRingCount,horizonSector,HORIZON_RING_BOUNDS} from '../../js/horizon_policy.js';
import {discCells,worstNeedCells} from './ring_regions.mjs';

const FAMILIES=['O0','O1','O2','O3','O1+O2','O1+O3','O2+O3','O1+O2+O3'];
const SHARE_KEYS=['kits','street','veg','landmarks','traffic_npc_actors','water_sky_hlod_cityx','post_ui'];
const TIERS={T3:3,T2:2,T2M:1,T1:1,T0:0};
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);

export function validateRingChoice(c){
  const errors=[];
  const shape=(v,keys,at)=>{
    if(!object(v)){errors.push(at+': object required');return false;}
    for(const k of Object.keys(v))if(!keys.includes(k))errors.push(at+'.'+k+': unknown key');
    for(const k of keys)if(!Object.hasOwn(v,k))errors.push(at+'.'+k+': required');
    return true;
  };
  if(!shape(c,['schema','option','decidedBy','profiles'],'choice'))return {ok:false,errors};
  if(c.schema!=='hp.gfx.ring-choice/1')errors.push('choice.schema');
  if(!FAMILIES.includes(c.option))errors.push('choice.option');
  if(!['claude','owner'].includes(c.decidedBy))errors.push('choice.decidedBy');
  if(shape(c.profiles,PROFILES,'profiles'))for(const p of PROFILES){
    const v=c.profiles[p],at='profiles.'+p;
    if(!shape(v,['on','ringLod1RadiusM','hlod','cards','streamSlices','shares','ringMemMiB'],at))continue;
    if(typeof v.on!=='boolean')errors.push(at+'.on');
    const current=BUDGET[p].kitLodRadiusM[1],half=Math.ceil(current*.5),radius=v.ringLod1RadiusM;
    // The specified half-radius sweep has a 5 m phase for T3/T1 (225/125),
    // followed by 10 m steps. Retain ordinary 10 m choices as well.
    if(radius!==null&&(!Number.isInteger(radius)||radius<10||radius>current||radius%10!==0&&!(radius>=half&&(radius-half)%10===0)))errors.push(at+'.ringLod1RadiusM');
    if(!['whole','window'].includes(v.cards))errors.push(at+'.cards');
    if(![1,2,4,8].includes(v.streamSlices))errors.push(at+'.streamSlices');
    if(v.ringMemMiB!==null&&(typeof v.ringMemMiB!=='number'||!Number.isFinite(v.ringMemMiB)||v.ringMemMiB<0))errors.push(at+'.ringMemMiB');
    if(v.hlod!==null&&shape(v.hlod,['maxRadiusM','rings','simplifyRings'],at+'.hlod')){
      const h=v.hlod;
      if(!Number.isInteger(h.maxRadiusM)||h.maxRadiusM<=0||h.maxRadiusM>10000)errors.push(at+'.hlod.maxRadiusM');
      if(!Number.isInteger(h.rings)||h.rings<1||h.rings>4)errors.push(at+'.hlod.rings');
      if(!Array.isArray(h.simplifyRings)||new Set(h.simplifyRings).size!==h.simplifyRings.length||h.simplifyRings.some(r=>!Number.isInteger(r)||r<0||r>=h.rings))errors.push(at+'.hlod.simplifyRings');
    }
    if(v.shares!==null&&shape(v.shares,['callsTotal','trisTotal'],at+'.shares'))for(const metric of ['callsTotal','trisTotal']){
      const map=v.shares[metric];if(!shape(map,SHARE_KEYS,at+'.shares.'+metric))continue;
      const values=SHARE_KEYS.map(k=>map[k]);
      if(values.some(n=>typeof n!=='number'||!Number.isFinite(n)||n<.02))errors.push(at+'.shares.'+metric+': finite shares >= 0.02 required');
      if(!Number.isFinite(values.reduce((a,b)=>a+b,0))||Math.abs(values.reduce((a,b)=>a+b,0)-1)>1e-9)errors.push(at+'.shares.'+metric+': sum must be 1');
    }
  }
  return {ok:errors.length===0,errors};
}

// Include the exact ceil(half-radius) endpoint and its 10 m steps, as well as
// the ordinary 10 m lattice. Also retain the smallest legal radius that reduces the current cell count,
// even when it lies below that half-radius sweep (T0 cannot drop below four).
export function radiusSweep(profile){
  const current=BUDGET[profile]?.kitLodRadiusM[1];if(!current)throw new RangeError('unknown profile');
  const values=[current];
  for(let r=Math.ceil(current*.5);r<=current;r+=10)values.push(r);
  for(let r=Math.ceil(current*.5/10)*10;r<=current;r+=10)values.push(r);
  const count=worstNeedCells(current).count;
  for(let r=10;r<current;r+=10)if(worstNeedCells(r).count<count){values.push(r);break;}
  return [...new Set(values)].sort((a,b)=>a-b);
}

export function optionGrid(){
  const radiusVariants=[{id:'current',radii:{}}];
  // Independent profile sweeps avoid an exponential product of unrelated
  // device choices; every radius is evaluated on each relevant profile.
  for(const p of PROFILES)for(const r of radiusSweep(p))if(r!==BUDGET[p].kitLodRadiusM[1])radiusVariants.push({id:p+'-'+r,radii:{[p]:r}});
  const hlodVariants=[6000,10000].flatMap(maxRadiusM=>['outer','current'].map(mode=>({id:maxRadiusM+'-'+mode,maxRadiusM,mode})));
  const rows=[];
  for(const option of FAMILIES)for(const rv of option.includes('O1')?radiusVariants:[radiusVariants[0]])for(const hv of option.includes('O2')?hlodVariants:[null])for(const cards of ['whole','window']){
    const profiles=Object.fromEntries(PROFILES.map(p=>[p,{on:true,ringLod1RadiusM:rv.radii[p]??(option.includes('O1')?BUDGET[p].kitLodRadiusM[1]:null),
      hlod:hv?{maxRadiusM:hv.maxRadiusM,rings:4,simplifyRings:hv.mode==='outer'?[...new Set([...(TIERS[p]===0?[0]:[]),1,2,3])]:TIERS[p]===0?[0]:[]}:null,
      cards,streamSlices:1,shares:null,ringMemMiB:null}]));
    rows.push({id:[option,rv.id,hv?.id??'current',cards].join('/'),placeholder:option.includes('O3')?'shares to be filled by RB1':null,
      schema:'hp.gfx.ring-choice/1',option,decidedBy:'claude',profiles});
  }
  return rows;
}

export function hlodSelect(tiles,x,z,altitude,tier,{maxRadiusM=horizonBudget(tier).radius,rings=horizonRingCount(tier),bounds=HORIZON_RING_BOUNDS}={}){
  const radius=maxRadiusM+Math.min(1500,Math.max(0,altitude)*2),limit=horizonBudget(tier).limit,selected=[];
  for(const source of tiles){
    const dx=source.x*1000+500-x,dz=source.z*1000+500-z,d=Math.hypot(dx,dz);if(d>radius)continue;
    let ring=bounds.length-2;for(let i=0;i<bounds.length-1;i++)if(d<=bounds[i+1]){ring=i;break;}
    if(ring>=rings)continue;
    const sector=horizonSector(dx,dz);selected.push({...source,key:`${source.x}_${source.z}`,d,ring,sector,group:`r${ring}s${sector}`});
  }
  return selected.sort((a,b)=>a.d-b.d||a.x-b.x||a.z-b.z).slice(0,limit);
}

export function windowCells(radius,sectors=null,origin=[0,0]){
  if(!Number.isFinite(radius)||radius<0||radius>1800)throw new RangeError('invalid radius');
  const [x,z]=Array.isArray(origin)?origin:[origin?.x,origin?.z];
  const cells=discCells(x,z,radius);
  if(sectors===null||sectors===undefined)return cells;
  const keys=new Set([...sectors].map(s=>typeof s==='string'?s:s.key));
  return cells.filter(key=>keys.has(key));
}

/** Every distinct closed-disc tile mask over one grid period. This is the
 * rounded-square arrangement used by worstNeedCells, retaining every face,
 * edge and vertex rather than only its maximum. Translation covers the ring.
 */
export function windowPatterns(radius){
  if(!Number.isFinite(radius)||radius<=0||radius>1800)throw new RangeError('invalid radius');
  const tile=450,n=Math.ceil(radius/tile)+1,cs=[],lines=[],xs=[0,tile];
  const unique=values=>[...new Set(values.map(v=>Math.round(v*1e9)/1e9))].sort((a,b)=>a-b);
  const mids=values=>unique([...values,...values.slice(1).map((v,i)=>(v+values[i])/2)]);
  for(let i=-n;i<=n+1;i++)for(let j=-n;j<=n+1;j++)cs.push([i*tile,j*tile]);
  for(let i=-n;i<=n+1;i++)for(const sign of [-1,1])lines.push(i*tile+sign*radius);
  for(const [x,z]of cs){xs.push(x-radius,x+radius);for(const y of [0,tile,...lines]){const d=radius**2-(y-z)**2;if(d>=0)xs.push(x-Math.sqrt(d),x+Math.sqrt(d));}}
  for(let i=0;i<cs.length;i++)for(let j=i+1;j<cs.length;j++){
    const a=cs[i],b=cs[j],dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz);if(d>2*radius||d===0)continue;
    const h=Math.sqrt(Math.max(0,radius**2-d*d/4)),mx=(a[0]+b[0])/2;xs.push(mx-h*dz/d,mx+h*dz/d);
  }
  const patterns=new Map();xs.push(...lines);
  for(const x of mids(unique(xs.filter(x=>x>=0&&x<=tile)))){
    const ys=[0,tile,...lines];for(const [cx,cz]of cs){const d=radius**2-(x-cx)**2;if(d>=-1e-7){const y=Math.sqrt(Math.max(0,d));ys.push(cz-y,cz+y);}}
    for(const z of mids(unique(ys.filter(y=>y>=0&&y<=tile)))){
      const keys=windowCells(radius,null,[x,z]),signature=keys.join(';');
      if(!patterns.has(signature))patterns.set(signature,{phase:[x,z],offsets:keys.map(k=>k.split(',').map(Number))});
    }
  }
  return [...patterns].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,p],id)=>({id,...p}));
}
