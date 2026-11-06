import {definePlugin} from '../../jobs_api.js';
import {freezeData,ruleError,ruleFunction} from '../../econ.js';
import {checkFoodEvents,foodGrade} from './common.js';
import {foodPairTools as pair} from './banh_da_cua.js';

// Integrate exposed-side heat in task time. Wind changes the hot zone, while a
// bounded fan impulse adds heat to one zone. The reverse face receives none.
function rate(p,zone,at,fans){
  const g=p.grill,n=g.zones[1]-g.zones[0]+1;
  const shifted=g.wind?(zone+Math.floor(at/g.windPeriodMs))%n:zone;
  let heat=g.good.min+(g.good.max-g.good.min)*shifted/Math.max(1,n-1);
  for(const f of fans)if(f.zone===zone&&at>=f.atMs&&at<f.atMs+g.fanMs)heat+=g.target[1]-g.target[0];
  return heat/g.sideMs;
}
function heat(p,zone,from,to,fans){
  if(to<=from)return 0;
  const edges=[from,to],period=p.grill.windPeriodMs;
  if(p.grill.wind)for(let t=(Math.floor(from/period)+1)*period;t<to;t+=period)edges.push(t);
  for(const f of fans)for(const t of [f.atMs,f.atMs+p.grill.fanMs])if(t>from&&t<to)edges.push(t);
  edges.sort((a,b)=>a-b);let total=0;
  for(let i=1;i<edges.length;i++)total+=(edges[i]-edges[i-1])*rate(p,zone,(edges[i]+edges[i-1])/2,fans);
  return total;
}
function idealTime(p,from,zone,target,fans){
  let at=from,remaining=target;
  for(let i=0;i<2048;i++){
    const edges=[at+p.grill.sideMs*4];
    if(p.grill.wind)edges.push((Math.floor(at/p.grill.windPeriodMs)+1)*p.grill.windPeriodMs);
    for(const f of fans)for(const e of [f.atMs,f.atMs+p.grill.fanMs])if(e>at)edges.push(e);
    const end=Math.min(...edges),r=rate(p,zone,at+.0001,fans),amount=(end-at)*r;
    if(amount>=remaining)return Math.round(at+remaining/r);
    remaining-=amount;at=end;
  }
  throw Error('grill_timing_limit');
}
function plan(config,seed,rank,ctx){
  const start=pair.begin(config,seed,rank,ctx);if(start.ok===false)return start;
  const {task:t,random}=start,j=config.job,p=t.params,L=p.leadMs;
  const flip=j.beats.find(b=>b.id==='flip'),pate=j.beats.find(b=>b.id==='pate'),burn=j.beats.find(b=>b.id==='burn');
  if(!flip?.tol?.perfect||!flip.tol.good||!pate?.tol?.perfect||!burn?.failure||j.parameters.sidesPerStick!==2)return ruleError('invalid_grill_tuning');
  const rankSettings=j.ranks[rank],count=t.mode==='lesson'?1:(rankSettings.sticks??j.ranks.tho_ca.sticks)[0];
  p.scope='full';p.fullRecipe=true;p.serveFreshMs=L*j.stationIds.length*p.recipe.steps.length;
  p.grill={target:structuredClone(j.parameters.foods.banh_mi_que.donenessTarget),good:structuredClone(flip.tol.good),burnAbove:burn.failure.gt,
    zones:structuredClone(j.parameters.heatZones),sides:j.parameters.sidesPerStick,
    coverage:structuredClone(pate.tol),sideMs:L*j.parameters.slots[1]*j.parameters.sidesPerStick,
    wind:rank==='tho_ca'||rank==='chu',windPeriodMs:L*j.parameters.slots[1],fanMs:L*j.parameters.slots[0],
    maxStrokeSamples:j.parameters.slots[1],maxAttempts:p.recipe.steps.length};
  p.eventSchemas={};
  for(const kind of ['place','move','fan'])p.eventSchemas[kind]={cueKinds:kind==='place'?['place']:kind==='move'?['move','flip']:['fan','flip'],value:pair.number(...p.grill.zones,true)};
  p.eventSchemas.flip={cueKinds:['flip'],value:pair.number(0,1,true)};
  for(const kind of ['slit','sauce','wrap','serve'])p.eventSchemas[kind]={cueKinds:[kind]};
  p.eventSchemas.pate={cueKinds:['pate'],value:pair.gesture()};p.eventSchemas.discard={cueKinds:['flip']};
  const orders=Array.from({length:count},(_,i)=>pair.order(t,'o'+i,j.stationIds)),reserved=[],plans=[],fans=[];
  // Leave enough separation for real actions, including two near-simultaneous
  // sticks reaching their marks. Slot adjustment is reflected in heat below.
  function slot(at){let value=Math.round(at);while(reserved.some(t=>Math.abs(t-value)<p.minReactionMs))value+=p.minReactionMs;reserved.push(value);return value;}
  for(const [i,o]of orders.entries()){
    const zone=p.grill.zones[0]+Math.floor(random()*(p.grill.zones[1]-p.grill.zones[0]+1));
    const placeAt=slot(L*2+i*(L+config.validation.minReactionMs)),moveAt=slot(placeAt+L*2+L/4),next=(zone+1)%j.parameters.slots[1];
    plans.push({o,zone,next,placeAt,moveAt});
    pair.cue(t,o,'place','nuong_que',placeAt,{value:zone});pair.cue(t,o,'move','nuong_que',moveAt,{value:next});
  }
  if(p.grill.wind){
    const item=plans[0],atMs=slot(item.moveAt+L/2);fans.push({zone:item.next,atMs});pair.cue(t,item.o,'fan','nuong_que',atMs,{value:item.next});
  }
  const fixed=[...reserved],mid=(p.grill.target[0]+p.grill.target[1])/2;
  function workload(sideMs){
    p.grill.sideMs=sideMs;const used=[...fixed],rows=[];
    const free=at=>!used.some(t=>Math.abs(t-at)<p.minReactionMs);
    const reserve=at=>{let v=Math.round(at);while(!free(v))v+=p.minReactionMs;used.push(v);return v;};
    for(const plan of plans){
      const {zone,next,placeAt,moveAt}=plan;
      const initialHeat=heat(p,zone,placeAt,moveAt,fans);
      const turn=reserve(idealTime(p,moveAt,next,Math.max(0,mid-initialHeat),fans));
      const take=reserve(idealTime(p,turn,next,mid,fans));rows.push({...plan,turn,take});
    }
    for(const row of [...rows].sort((a,b)=>a.take-b.take)){
      row.slit=reserve(row.take+L);
      let end=Math.round(row.slit+L*3);
      while(!free(end)||!free(end-L*2))end+=p.minReactionMs;
      used.push(end,end-L*2);row.pate=end;
      row.sauce=reserve(end+L);row.wrap=reserve(row.sauce+L);row.serve=reserve(row.wrap+L);
    }
    return {rows,last:Math.max(...rows.map(r=>r.serve))};
  }
  // Scale heat to the stored shift length. Every order is slit, spread,
  // seasoned, wrapped and served straight after removal; there is no end wait.
  const target=p.minDurationS*1000+L*2;let lo=L,hi=t.durationS*1000;
  for(let i=0;i<24;i++){const value=(lo+hi)/2;if(workload(value).last<target)lo=value;else hi=value;}
  const fitted=workload(hi);if(fitted.last>t.durationS*1000-L)return ruleError('food_scene_too_dense');
  for(const row of fitted.rows){
    const {o}=row;
    pair.cue(t,o,'flip','nuong_que',row.turn,{value:0},structuredClone(flip.tol),row.placeAt);
    pair.cue(t,o,'flip','nuong_que',row.take,{value:1},structuredClone(flip.tol),row.turn);
    pair.cue(t,o,'slit','quet_pate',row.slit);
    pair.cue(t,o,'pate','quet_pate',row.pate,{input:'stroke',gestureMs:L*2},structuredClone(pate.tol));
    pair.cue(t,o,'sauce','quet_pate',row.sauce);
    pair.cue(t,o,'wrap','quet_pate',row.wrap);
    pair.cue(t,o,'serve','quet_pate',row.serve);
  }
  return pair.seal(t);
}
function replay(events,t,nowMs){
  if(!pair.guard(t,'banh_mi_que'))return pair.invalid(t,'invalid_food_task');
  const checked=checkFoodEvents(events,t);if(!checked.ok)return pair.invalid(t,checked.code);
  const requiresSauce=t.cues.some(c=>c.kind==='sauce');
  const p=t.params,cues=new Map(t.cues.map(c=>[c.id,c])),beats=new Map(),served=new Map(),flags=[],done=new Set(),fans=[];
  const sticks=new Map(t.orders.map(o=>[o.id,{orderId:o.id,zone:null,sides:[0,0],side:0,placed:false,removed:false,turned:false,
    burned:false,discarded:false,slit:false,sauce:false,stroke:null,coverage:0,wrapped:false,wrappedAt:null,served:false,attempts:0}]));
  let last=0;
  function advance(now){for(const s of sticks.values())if(s.placed&&!s.removed&&!s.discarded){s.sides[s.side]+=heat(p,s.zone,last,now,fans);if(s.sides.some(v=>v>p.grill.burnAbove))s.burned=true;}last=now;}
  const fail=code=>flags.push(code);
  for(const e of events){
    if(e.reactionMs<p.minReactionMs||last&&e.atMs-last<p.minReactionMs/4){fail('food_action_rate');break;}
    advance(e.atMs);
    const c=cues.get(e.payload.cueId),a=p.actions[c.id],s=sticks.get(c.orderId),v=e.payload.value;
    const utility=['move','fan','discard'].includes(e.kind)&&c.kind==='flip';
    if(e.kind!==a.kind&&!utility){fail('food_action_mismatch');break;}
    if(done.has(c.id)&&!utility&&e.kind!=='pate'&&!(e.kind==='place'&&s.discarded)){fail('repeated_food_action');break;}
    if(s.discarded&&e.kind!=='place'||s.served){fail('finished_stick_action');break;}
    switch(e.kind){
      case 'place':
        if(s.placed&&!s.discarded||s.attempts>=p.grill.maxAttempts){fail('place_sequence');break;}
        if(s.discarded){for(const q of t.cues)if(q.orderId===c.orderId)done.delete(q.id);Object.assign(s,{sides:[0,0],side:0,removed:false,turned:false,burned:false,discarded:false,slit:false,sauce:false,stroke:null,coverage:0,wrapped:false,wrappedAt:null});}
        s.attempts++;s.placed=true;s.zone=v;pair.mark(beats,c.id,pair.grade(e.atMs,c));done.add(c.id);break;
      case 'move':
        if(!s.placed||s.removed||v===s.zone){fail('move_sequence');break;}s.zone=v;
        if(!utility){pair.mark(beats,c.id,pair.grade(e.atMs,c));done.add(c.id);}break;
      case 'fan':
        if(!p.grill.wind||!s.placed||s.removed||fans.length>=p.grill.zones[1]+1){fail('fan_sequence');break;}
        fans.push({zone:v,atMs:e.atMs});if(!utility){pair.mark(beats,c.id,pair.grade(e.atMs,c));done.add(c.id);}break;
      case 'flip':{
        if(!s.placed||s.removed||v!==a.value||v===0&&s.turned){fail('flip_sequence');break;}
        const value=v===0?s.sides[0]:Math.min(...s.sides);
        const g=s.burned?'miss':foodGrade(Math.round(value*1e12)/1e12,c.tol);pair.mark(beats,c.id,g);done.add(c.id);
        if(v===0){s.side=1;s.turned=true;}else{s.removed=true;if(s.burned)s.discarded=true;}break;
      }
      case 'discard':
        if(!s.placed||s.removed||!s.burned){fail('discard_sequence');break;}s.removed=true;s.discarded=true;pair.mark(beats,c.id,'miss');done.add(c.id);break;
      case 'slit':
        if(!s.removed||s.slit||s.burned){fail('slit_sequence');break;}s.slit=true;pair.mark(beats,c.id,pair.grade(e.atMs,c));done.add(c.id);break;
      case 'pate':{
        if(!s.slit||s.wrapped){fail('pate_sequence');break;}
        if(v.phase==='start'){
          if(s.stroke?.active){fail('stroke_already_held');break;}
          const attempts=(s.stroke?.attempts??0)+1;if(attempts>p.grill.maxAttempts){fail('stroke_attempts');break;}
          s.stroke={active:true,attempts,start:e.atMs,points:[[v.x,v.y]]};
        }else if(!s.stroke?.active){fail('stroke_without_hold');break;}
        else if(v.phase==='cancel'){s.stroke.active=false;pair.mark(beats,c.id,'miss');}
        else{
          s.stroke.points.push([v.x,v.y]);if(s.stroke.points.length>p.grill.maxStrokeSamples){fail('stroke_samples');break;}
          if(v.phase==='end'){
            const pts=s.stroke.points,dir=Math.sign(pts.at(-1)[0]-pts[0][0]);
            const straight=pts.every(([x,y],i)=>Math.abs(y-pts[0][1])<=1-p.grill.coverage.perfect.fields.coverage.min&&(i===0||(x-pts[i-1][0])*dir>=0));
            s.coverage=straight?Math.round(Math.abs(pts.at(-1)[0]-pts[0][0])*1e12)/1e12:0;
            const g=foodGrade({coverage:s.coverage,oneStroke:straight&&e.atMs-s.stroke.start>=p.leadMs},p.grill.coverage);
            pair.mark(beats,c.id,g);s.stroke.active=false;done.add(c.id);
          }
        }break;
      }
      case 'sauce':
        if(!s.slit||!s.stroke||s.stroke.active||s.sauce||s.wrapped){fail('sauce_sequence');break;}s.sauce=true;pair.mark(beats,c.id,pair.grade(e.atMs,c));done.add(c.id);break;
      case 'wrap':
        if(!s.slit||s.stroke?.active||!s.stroke||requiresSauce&&!s.sauce||s.wrapped){fail('wrap_sequence');break;}s.wrapped=true;s.wrappedAt=e.atMs;pair.mark(beats,c.id,pair.grade(e.atMs,c));done.add(c.id);break;
      case 'serve':{
        if(!s.wrapped||s.served||e.atMs-s.wrappedAt>(p.serveFreshMs??p.leadMs*p.ui.stationIds.length*p.recipe.steps.length)){fail('serve_sequence');break;}s.served=true;pair.mark(beats,c.id,pair.grade(e.atMs,c));done.add(c.id);
        served.set(c.orderId,{served:true,onTime:Math.abs(e.atMs-c.targetAtMs)<=p.leadMs,
          completeRecipe:s.turned&&s.sides.every(v=>v>=p.grill.good.min&&v<=p.grill.good.max)&&s.coverage>=p.grill.coverage.perfect.fields.coverage.min&&done.has(t.cues.find(c=>c.orderId===s.orderId&&c.kind==='move').id)});break;
      }
      default:fail('unknown_food_action');
    }
    if(flags.length)break;
  }
  const now=Number.isFinite(nowMs)?Math.max(last,nowMs):last;advance(now);
  return pair.result(t,{sticks:[...sticks.values()],fans,zoneHeat:Array.from({length:p.grill.zones[1]+1},(_,zone)=>rate(p,zone,now,fans)*p.grill.sideMs),done:[...done]},beats,flags,served);
}
export const replayBanhMiQue=ruleFunction(replay);
export const createBanhMiQuePlugin=ruleFunction(opts=>{
  const config=pair.prepare('banh_mi_que',opts);if(config.ok===false)return config;
  return definePlugin({id:'banh_mi_que',group:'food',roles:config.job.roles,
    makeTask:ruleFunction((seed,rank,ctx)=>plan(config,seed,rank,ctx)),
    minDurationS:ruleFunction(t=>pair.guard(t,'banh_mi_que')?t.params.minDurationS:0),score:ruleFunction((events,t)=>replay(events,t))});
});
