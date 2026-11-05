/** One owner budget table. Measurements are p95; null is not an allowance to invent a value.
 * evaluate(profile, stats.window(ms), {targetFps, profileSource}) never changes game quality.
 * CPU subsystem allocations are provisional limits: only render-side A/B can measure them.
 */
function freeze(o) { if (o && typeof o === 'object') { for (const v of Object.values(o)) freeze(v); Object.freeze(o); } return o; }
export const PROFILES = Object.freeze(['T3', 'T2', 'T2M', 'T1', 'T0']);
const keys = ['targetFps','cpuFrameMs','cpuRenderMs','gpuMs','callsTotal','callsMain','trisTotal','gpuMemMiB','maxRenderMP','dynresRange','gfx2TexMiB','programsOverBase','kitLodRadiusM','tilingTexRes','heroTexRes'];
const data = [
  [60,9,4,12,650,380,6e6,1536,3.7,[.75,1],384,12,[90,450],1024,2048],
  [60,10,4.5,12,500,320,4e6,1024,2.1,[.67,1],256,12,[70,400],1024,1024],
  [60,10,4,12,260,180,1.8e6,450,1.6,[.5,1],96,8,[40,300],512,1024],
  [60,12,5,13,180,140,1e6,300,.9,[.5,1],48,6,[25,250],512,null],
  [null,null,null,null,120,null,.4e6,200,.5,null,16,4,[null,180],256,null],
];
export const BUDGET = freeze(Object.fromEntries(PROFILES.map((p,i) => [p, {
  ...Object.fromEntries(keys.map((k,j) => [k,data[i][j]])), fallback30: 'battery-only',
}])));
const shares = { kits:.35, street:.15, veg:.10, landmarks:.10, traffic_npc_actors:.15, water_sky_hlod_cityx:.10, post_ui:.05 };
export const SHARES = freeze(Object.fromEntries(PROFILES.filter(p=>p!=='T0').map(p=>[p,{
  provisional:true, callsTotal:{...shares}, trisTotal:{...shares}, cpuRenderMs:{...shares},
}])));
export const SUBSYS_GROUP = freeze({buildings:'kits',street:'street',ground:'street',veg:'veg',landmarks:'landmarks',traffic:'traffic_npc_actors',npc:'traffic_npc_actors',actors:'traffic_npc_actors',water:'water_sky_hlod_cityx',sky:'water_sky_hlod_cityx',hlod:'water_sky_hlod_cityx',cityx:'water_sky_hlod_cityx',ui:'post_ui',other:null});
export function provisionalProfileFromTier(tier) { return ({0:'T0',1:'T1',2:'T2',3:'T3'})[tier] ?? 'T2'; }
export function budgetFor(profile, opts = {}) {
  if (!PROFILES.includes(profile)) throw new RangeError(`Unknown profile: ${profile}`);
  const target = opts.targetFps ?? BUDGET[profile].targetFps;
  if (target !== null && target !== 60 && target !== 120) throw new RangeError('targetFps must be 60 or 120');
  if (target === 120 && profile !== 'T3' && profile !== 'T2') throw new RangeError('120 fps is PC only (T3/T2)');
  const targetFps = profile === 'T0' ? null : target;
  return freeze({...BUDGET[profile],targetFps,frameMs:targetFps ? 1000/targetFps : null});
}
const finite = v => typeof v === 'number' && Number.isFinite(v);
export function evaluate(profile, sample = {}, opts = {}) {
  const b = budgetFor(profile, opts), rows = [];
  function row(key, value, unit, missing = 'missing') {
    const limit = b[key];
    const skipped = limit == null ? 'not-applicable' : !finite(value) ? missing : null;
    rows.push({key,value:finite(value)?value:null,limit,ok:skipped?null:value<=limit,unit,...(skipped?{skipped}:{})});
  }
  row('frameMs',sample.frameP95,'ms'); row('cpuFrameMs',sample.cpuFrameP95,'ms'); row('cpuRenderMs',sample.cpuRenderP95,'ms');
  row('gpuMs',sample.gpuP95,'ms','no-gpu-timer');
  row('callsTotal',sample.callsP95?.total,'calls'); row('callsMain',sample.callsP95?.main,'calls'); row('trisTotal',sample.trisP95?.total,'triangles');
  row('gpuMemMiB',[sample.texMiB,sample.geoMiB,sample.rtMiB].every(finite)?sample.texMiB+sample.geoMiB+sample.rtMiB:null,'MiB');
  row('maxRenderMP',sample.renderMP,'MP'); row('gfx2TexMiB',sample.gfx2TexMiB,'MiB');
  row('programsOverBase',finite(sample.programsBase)&&finite(sample.programs)?Math.max(0,sample.programs-sample.programsBase):null,'programs');
  const allocations=[];
  for(const [group,share] of Object.entries(SHARES[profile]?.callsTotal || {})) {
    for(const metric of ['callsTotal','trisTotal','cpuRenderMs']) {
      let value=null;
      // Correlated split-frame values, never a sum of independent subsystem percentiles.
      if(metric!=='cpuRenderMs' && sample.subsystems) {
        value=0;
        for(const [sys,s] of Object.entries(sample.subsystems)) if(SUBSYS_GROUP[sys]===group) value += metric==='callsTotal'?(s.callsMain+s.callsShadow):(s.trisMain+s.trisShadow);
      } else if(metric==='cpuRenderMs') value=sample.renderSideDeltas?.[group]?.cpuRenderMs ?? null;
      const limit=b[metric]*share;
      allocations.push({group,key:metric,share,limit,value,ok:finite(value)?value<=limit:null,provisional:true,...(!finite(value)?{skipped:'missing'}:{})});
    }
  }
  return {pass:sample.n===0?false:rows.every(r=>r.ok!==false),profile,targetFps:b.targetFps,
    ...(opts.profileSource?{profileSource:opts.profileSource}:{}),rows,shares:allocations};
}
