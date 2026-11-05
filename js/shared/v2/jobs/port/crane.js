import { definePlugin } from '../../jobs_api.js';
import { freezeData } from '../../econ.js';
import { PORT_DESIGN } from './design.js';
import { portRandom } from './common.js';
import { replayCraneTrack } from './crane_physics.js';

const finite=Number.isFinite;
const vector=v=>Array.isArray(v)&&v.length===3&&v.every(finite);
const canonical=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const fail=code=>freezeData({quality:.8,valid:false,flags:[code]});
const clone=v=>structuredClone(v);
const legalId=s=>typeof s==='string'&&/^[a-zA-Z0-9_:-]{1,64}$/.test(s);

export const makeRoleTask = Object.freeze((seed,role,ctx={})=>{
  const design=ctx.design??PORT_DESIGN,random=portRandom(seed),rank=ctx.rank??'hoc_viec';
  if(role!=='lai_cau')throw TypeError('invalid_crane_role');
  if(!['hoc_viec','tho','tho_ca','chu'].includes(rank))throw TypeError('invalid_crane_rank');
  const row=ctx.jobsTable?.rows?.find(r=>r.id==='lai_cau');
  if(!row||!ctx.jobsTable.validation||!Array.isArray(row.shiftMinutes))throw TypeError('jobsTable_rows_required');
  const shiftMinutes=ctx.shiftMinutes??row.shiftMinutes[0];
  if(!finite(shiftMinutes)||shiftMinutes<row.shiftMinutes[0]||shiftMinutes>row.shiftMinutes[1])throw RangeError('invalid_shift_duration');
  const apprentice=rank==='hoc_viec',master=rank==='tho_ca'||rank==='chu',kind=ctx.kind??'port_task';
  if(!['port_task','ca_tau_round'].includes(kind))throw TypeError('invalid_task_kind');
  const scenario=clone(ctx.scenario??{}),weather=clone(ctx.weather??{kind:master?'wind':'clear'}),anchor=clone(ctx.anchor??{});
  weather.kind=weather.kind??weather.state??(master?'wind':'clear');
  // This is a local practice course, not a surveyed world position.
  const approach=design.tuning.tasks.approachDistanceM,distance=approach[0]+random()*(approach[1]-approach[0]);
  const defaultSize=apprentice?'c20':random()<.5?'c20':'c40';
  const raw=scenario.orders??[{id:'box_1',size:defaultSize,from:[0,0,0],to:apprentice?[0,0,distance]:[distance,0,0],loaded:!apprentice,yaw:0,targetYaw:0}];
  if(!Array.isArray(raw)||raw.length<design.tuning.tasks.minimumOperations||raw.length>design.tuning.props.maxInstancesPerBatch)throw TypeError('invalid_orders');
  const orders=raw.map(o=>({id:o.id,size:o.size,from:clone(o.from),to:clone(o.to),loaded:apprentice?false:o.loaded!==false,yaw:o.yaw??0,targetYaw:o.targetYaw??o.yaw??0}));
  if(new Set(orders.map(o=>o.id)).size!==orders.length||orders.some(o=>!legalId(o.id)||!design.props.iso[o.size]||!vector(o.from)||!vector(o.to)||!finite(o.yaw)||!finite(o.targetYaw)||(apprentice&&o.size!=='c20')))throw TypeError('invalid_order');
  const obstacles=clone(scenario.obstacles??[]);
  if(!Array.isArray(obstacles)||obstacles.some(o=>!legalId(o.id)||!vector(o.position)||(!design.props.iso[o.size]&&(!vector(o.bounds)||o.bounds.some(v=>v<=0)))||(o.yaw!==undefined&&!finite(o.yaw))))throw TypeError('invalid_obstacle');
  // Required 1 m clearance above the tallest solid intersecting the task-local path.
  for(const o of orders){const d=design.props.iso[o.size],hx=d.W/2,hz=d.L/2;
    const path={minX:Math.min(o.from[0],o.to[0])-hx,maxX:Math.max(o.from[0],o.to[0])+hx,minZ:Math.min(o.from[2],o.to[2])-hz,maxZ:Math.max(o.from[2],o.to[2])+hz};
    let top=Math.max(o.from[1],o.to[1]);
    for(const b of [...obstacles,...orders.filter(x=>x.id!==o.id).map(x=>({id:x.id,size:x.size,position:x.from,yaw:x.yaw}))]){
      const bd=design.props.iso[b.size]??{W:b.bounds[0],H:b.bounds[1],L:b.bounds[2]},co=Math.abs(Math.cos(b.yaw??0)),si=Math.abs(Math.sin(b.yaw??0)),bx=(co*bd.W+si*bd.L)/2,bz=(si*bd.W+co*bd.L)/2;
      if(b.position[0]+bx>path.minX&&b.position[0]-bx<path.maxX&&b.position[2]+bz>path.minZ&&b.position[2]-bz<path.maxZ)top=Math.max(top,b.position[1]+bd.H);
    }o.clearanceY=top+1;
  }
  const occupiedTargets=clone(scenario.occupiedTargets??[]);
  if(!Array.isArray(occupiedTargets)||occupiedTargets.some(id=>!orders.some(o=>o.id===id)))throw TypeError('invalid_occupied_target');
  const kindCrane=apprentice?'rtg_trainer':'sts_crane',dimensions=design.props.props[kindCrane].dims;
  const pivotY=apprentice?dimensions.liftM:dimensions.girderUndersideM;
  const first=orders[0],H=design.props.iso[first.size].H;
  const start=scenario.start??{x:first.from[0],z:first.from[2],yaw:first.yaw};
  const ropeM=scenario.ropeM??pivotY-first.from[1]-H-1;
  const groundY=scenario.groundY??Math.min(0,...orders.flatMap(o=>[o.from[1],o.to[1]]));
  const limits={x:apprentice?[-dimensions.spanM/2,dimensions.spanM/2]:[-design.props.props.sts_crane.dims.backreachM,design.props.props.sts_crane.dims.railGaugeM+design.props.props.sts_crane.dims.outreachM],
    z:[Math.min(...orders.flatMap(o=>[o.from[2],o.to[2]]))-distance,Math.max(...orders.flatMap(o=>[o.from[2],o.to[2]]))+distance]};
  if(![start.x,start.z,start.yaw,groundY,ropeM].every(finite)||ropeM<design.tuning.crane.ropeMinM||ropeM>design.tuning.crane.ropeMaxM||
    orders.some(o=>[o.from,o.to].some(p=>p[0]<limits.x[0]||p[0]>limits.x[1]||p[1]<groundY||p[1]+design.props.iso[o.size].H+1>pivotY-design.tuning.crane.ropeMinM)))throw TypeError('unreachable_crane_course');
  const durationMs=shiftMinutes*60000,windTrack=[];
  // D5 gusts last 1–3 s. Use the seeded stream and G3a's bounded acceleration.
  if(master&&!apprentice&&weather.kind!=='clear') {
    for(let atMs=0;atMs<durationMs;){const durationMs=1000+random()*2000,angle=random()*Math.PI*2,strength=random()*design.tuning.crane.maxWindAccelerationMs2;
      windTrack.push({atMs,durationMs,x:Math.cos(angle)*strength,z:Math.sin(angle)*strength});atMs+=durationMs;}
  }
  const speed=design.tuning.crane.design,derived=orders.reduce((sum,o)=>sum+Math.abs(o.to[0]-o.from[0])/speed.trolleySpeedMs+Math.abs(o.to[2]-o.from[2])/speed.gantrySpeedMs+
    (2*o.clearanceY-o.to[1]-o.from[1])/speed.hoistLoadedMs+2/speed.hoistEmptyMs,0);
  const standardDurationS=durationMs/1000,minimumDurationS=Math.max(derived,standardDurationS*design.tuning.scoring.minimumStandardTimeFraction);
  if(minimumDurationS>standardDurationS)throw TypeError('course_exceeds_shift');
  const generation={shiftMinutes,shiftRange:clone(row.shiftMinutes),validation:clone(ctx.jobsTable.validation),scenario,weather,anchor,gameHour:ctx.gameHour??(master?21:12),kind};
  return freezeData({version:1,kind,jobId:'lai_cau',role,seed,rank,durationMs,standardDurationS,minimumDurationS,
    controls:{keys:['fine'],axes:['gantry','trolley','hoist'],taps:{command:orders.map(o=>o.id),lock:orders.map(o=>o.id),camera:['toggle'],finish:['shift']}},
    cues:orders.map(o=>({atMs:0,c:'command',id:o.id})),requiredOperations:orders.flatMap(o=>[o.id+'_command',o.id+'_lock',o.id+'_lift',o.id+'_place',o.id+'_unlock',o.id+'_clear']),
    crane:{kind:kindCrane,pivotY,ropeM,start:clone(start),limits},orders,obstacles,occupiedTargets,groundY,
    windTrack,predictorSeconds:apprentice?.8:0,cellGuides:!apprentice,gameHour:generation.gameHour,weather,scenario,anchor,
    spreaderDepthM:design.props.props.spreader.dims.depthM,
    rules:{crane:design.tuning.crane,simulation:design.tuning.simulation,iso:design.props.iso,beats:design.tuning.beats.lai_cau,grades:design.tuning.scoring.grades},
    validation:clone(ctx.jobsTable.validation),generation});
});
function authentic(task) {
  try {
    const g=task.generation;
    const rebuilt=makeRoleTask(task.seed,task.role,{...g,rank:task.rank,jobsTable:{rows:[{id:'lai_cau',shiftMinutes:g.shiftRange}],validation:g.validation}});
    return canonical(rebuilt)===canonical(task);
  }catch{return false;}
}
export const scoreCraneRole = Object.freeze((events,task)=>{
  if(!authentic(task))return fail('task_substitution');
  try {const r=replayCraneTrack(events,task,{track:false});return freezeData({quality:r.quality,valid:r.valid,flags:r.flags});}
  catch{return fail('invalid_log');}
});
export const cranePlugin = definePlugin({id:'lai_cau',group:'port',roles:['lai_cau'],
  makeRoleTask,
  makeTask:(seed,rank,ctx={})=>makeRoleTask(seed,ctx.role??'lai_cau',{...ctx,rank}),
  minDurationS:task=>finite(task?.minimumDurationS)?task.minimumDurationS:0,
  score:(events,task)=>task?.kind==='ca_tau_round'?fail('group_round_task'):scoreCraneRole(events,task)});
