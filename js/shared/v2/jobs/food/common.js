import {clampQuality,freezeData,ruleError,ruleFunction} from '../../econ.js';

export const FOOD_API_VERSION=1;
export const FOOD_EVENT_LIMITS=freezeData({maxEvents:2000,maxEventBytes:256,bodyLimit:262144,requestIdMaxLength:160});
const own=(o,k)=>Object.hasOwn(o,k);
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
const exact=(v,required,optional=[])=>record(v)&&required.every(k=>own(v,k))&&Reflect.ownKeys(v).every(k=>typeof k==='string'&&[...required,...optional].includes(k));
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const nonnegative=n=>finite(n)&&n>=0;
const id=s=>typeof s==='string'&&s.length>0&&s.length<=FOOD_EVENT_LIMITS.requestIdMaxLength&&/^[a-zA-Z0-9_.:-]+$/.test(s);
function jsonData(value,parents=new Set()){
  if(value===null||typeof value==='string'||typeof value==='boolean')return true;
  if(typeof value==='number')return finite(value);
  if(!Array.isArray(value)&&!record(value)||parents.has(value))return false;
  parents.add(value);
  const keys=Reflect.ownKeys(value);
  const ok=keys.every(k=>{
    if(Array.isArray(value)&&k==='length')return true;
    const descriptor=Object.getOwnPropertyDescriptor(value,k);
    return typeof k==='string'&&descriptor.enumerable&&own(descriptor,'value')&&jsonData(descriptor.value,parents);
  })&&(!Array.isArray(value)||Object.keys(value).length===value.length);
  parents.delete(value);return ok;
}
function schemaValid(s){
  if(!record(s)||!jsonData(s))return false;
  if(s.type==='number'||s.type==='range')return exact(s,['type','min','max'],['integer'])&&finite(s.min)&&finite(s.max)&&s.min<=s.max&&(s.integer===undefined||typeof s.integer==='boolean');
  if(s.type==='enum')return exact(s,['type','values'])&&Array.isArray(s.values)&&s.values.length>0&&s.values.every(x=>['string','boolean','number'].includes(typeof x)&&jsonData(x))&&new Set(s.values).size===s.values.length;
  if(s.type==='boolean')return exact(s,['type']);
  if(s.type==='array')return exact(s,['type','minLength','maxLength','items'])&&Number.isSafeInteger(s.minLength)&&Number.isSafeInteger(s.maxLength)&&s.minLength>=0&&s.maxLength>=s.minLength&&schemaValid(s.items);
  if(s.type==='object')return exact(s,['type','fields'],['optional'])&&record(s.fields)&&Object.values(s.fields).every(schemaValid)&&(s.optional===undefined||Array.isArray(s.optional)&&new Set(s.optional).size===s.optional.length&&s.optional.every(k=>typeof k==='string'&&own(s.fields,k)));
  return false;
}
function matches(value,s){
  if(s.type==='number'||s.type==='range')return finite(value)&&value>=s.min&&value<=s.max&&(!s.integer||Number.isSafeInteger(value));
  if(s.type==='enum')return s.values.includes(value);
  if(s.type==='boolean')return typeof value==='boolean';
  if(s.type==='array')return Array.isArray(value)&&value.length>=s.minLength&&value.length<=s.maxLength&&value.every(v=>matches(v,s.items));
  if(s.type==='object')return record(value)&&Object.keys(value).every(k=>own(s.fields,k))&&Object.entries(s.fields).every(([k,v])=>own(value,k)?matches(value[k],v):(s.optional||[]).includes(k));
  return false;
}
function measurementOnly(value){
  if(Array.isArray(value))return value.every(measurementOnly);
  if(record(value))return Object.entries(value).every(([key,v])=>!['money','score','quality','task'].includes(key)&&measurementOnly(v));
  return true;
}
function tolerance(t){
  if(!exact(t,['perfect','good']))return false;
  if(nonnegative(t.perfect))return t.good===null||nonnegative(t.good)&&t.good>=t.perfect;
  return schemaValid(t.perfect)&&(t.good===null||schemaValid(t.good));
}
function cueValid(c){
  return exact(c,['id','orderId','stationId','kind','visibleAtMs','targetAtMs','tol'])&&[c.id,c.orderId,c.stationId,c.kind].every(id)&&nonnegative(c.visibleAtMs)&&finite(c.targetAtMs)&&c.targetAtMs>c.visibleAtMs&&tolerance(c.tol);
}
const bytes=value=>new TextEncoder().encode(JSON.stringify(value)).length;

// UTF-8 FNV-1a followed by the harness-compatible unsigned LCG; state is private.
export const foodRandom=ruleFunction(seed=>{
  let state;
  if(typeof seed==='string'&&seed.length){state=2166136261;for(const b of new TextEncoder().encode(seed))state=Math.imul(state^b,16777619)>>>0;}
  else if(finite(seed)&&Number.isInteger(seed))state=seed>>>0;
  else return ruleError('invalid_seed');
  return Object.freeze(()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;});
});

export const makeCue=ruleFunction(c=>cueValid(c)?freezeData(structuredClone(c)):ruleError('invalid_cue'));
export const foodTiming=ruleFunction((atMs,cue)=>{
  if(!cueValid(cue)||!finite(atMs)||atMs<cue.visibleAtMs)return ruleError('invalid_timing');
  return freezeData({reactionMs:atMs-cue.visibleAtMs,accuracyMs:atMs-cue.targetAtMs});
});
export const foodGrade=ruleFunction((value,tol)=>{
  if(!tolerance(tol)||!jsonData(value))return ruleError('invalid_grade');
  if(typeof tol.perfect==='number'){
    if(!finite(value))return ruleError('invalid_grade');
    return Math.abs(value)<=tol.perfect?'perfect':tol.good!==null&&Math.abs(value)<=tol.good?'good':'miss';
  }
  return matches(value,tol.perfect)?'perfect':tol.good!==null&&matches(value,tol.good)?'good':'miss';
});

export const checkFoodEvents=ruleFunction((events,task)=>{
  if(!record(task)||!jsonData(task)||!finite(task.durationS)||task.durationS<=0||!finite(task.durationS*1000)||!Array.isArray(task.orders)||!Array.isArray(task.cues)||!Array.isArray(events))return ruleError('invalid_food_task');
  const limits={...FOOD_EVENT_LIMITS},overrides=task.params?.eventLimits;
  if(overrides!==undefined){
    if(!exact(overrides,[],['maxEvents','maxEventBytes','bodyLimit']))return ruleError('invalid_event_limits');
    for(const [key,value]of Object.entries(overrides)){
      if(!Number.isSafeInteger(value)||value<=0)return ruleError('invalid_event_limits');
      limits[key]=Math.min(limits[key],value);
    }
  }
  if(events.length>limits.maxEvents)return ruleError('too_many_events');
  const orders=new Map(),cues=new Map();
  for(const o of task.orders){
    if(!record(o)||!id(o.id)||!id(o.foodId)||orders.has(o.id)||!Array.isArray(o.stationIds)||!o.stationIds.length||!o.stationIds.every(id)||new Set(o.stationIds).size!==o.stationIds.length||!Array.isArray(o.steps))return ruleError('invalid_food_order');
    orders.set(o.id,o);
  }
  for(const c of task.cues){
    if(!cueValid(c)||cues.has(c.id)||!orders.has(c.orderId)||!orders.get(c.orderId).stationIds.includes(c.stationId)||c.targetAtMs>task.durationS*1000)return ruleError('invalid_food_cue');
    cues.set(c.id,c);
  }
  const schemas=task.params?.eventSchemas;
  if(schemas!==undefined){
    if(!record(schemas))return ruleError('invalid_event_schema');
    for(const [kind,s]of Object.entries(schemas)){
      if(!id(kind)||!exact(s,[],['cueKinds','value'])||s.cueKinds!==undefined&&(!Array.isArray(s.cueKinds)||!s.cueKinds.length||!s.cueKinds.every(id)||new Set(s.cueKinds).size!==s.cueKinds.length)||own(s,'value')&&!schemaValid(s.value))return ruleError('invalid_event_schema');
    }
  }
  const request=task.params?.requestIds;
  if(request!==undefined&&(!exact(request,['taskId','reqId'])||![request.taskId,request.reqId].every(s=>typeof s==='string'&&s.length>0&&s.length<=limits.requestIdMaxLength)))return ruleError('invalid_request_ids');
  let last=-1;
  for(const e of events){
    if(!exact(e,['atMs','reactionMs','kind','payload'])||!jsonData(e)||!nonnegative(e.atMs)||!nonnegative(e.reactionMs)||e.atMs<=last||e.atMs>task.durationS*1000||!id(e.kind))return ruleError('invalid_food_event');
    const p=e.payload;
    if(!exact(p,['cueId','orderId','stationId'],['value'])||![p.cueId,p.orderId,p.stationId].every(id)||!measurementOnly(p.value))return ruleError('invalid_food_payload');
    const c=cues.get(p.cueId);
    if(!c||p.orderId!==c.orderId||p.stationId!==c.stationId||e.atMs<c.visibleAtMs||e.reactionMs!==e.atMs-c.visibleAtMs)return ruleError('invalid_food_reference');
    if(schemas===undefined){if(e.kind!==c.kind||own(p,'value'))return ruleError('invalid_food_value');}
    else{
      if(!own(schemas,e.kind))return ruleError('unknown_food_event');
      const s=schemas[e.kind];
      if(s.cueKinds&&!s.cueKinds.includes(c.kind)||own(s,'value')!==own(p,'value')||own(s,'value')&&!matches(p.value,s.value))return ruleError('invalid_food_value');
    }
    if(bytes(e)>limits.maxEventBytes)return ruleError('food_event_too_large');
    last=e.atMs;
  }
  // Reserve the maximum escaped identifier size, even for short actual IDs.
  const reserved='\u0000'.repeat(limits.requestIdMaxLength);
  if(bytes({taskId:reserved,reqId:reserved,events})>limits.bodyLimit)return ruleError('food_request_too_large');
  return freezeData({ok:true});
});

const grades=freezeData({perfect:1.25,good:1,ok:.9,miss:.8});
export const foodQuality=Object.freeze((input,economy)=>{
  const floor=clampQuality(economy,0);
  try{
    if(!record(input)||!Array.isArray(input.beats)||!Array.isArray(input.orders))return floor;
    const {beats,orders}=input;
    if(beats.some(b=>!exact(b,['grade','weight'])||!own(grades,b.grade)||!nonnegative(b.weight))||orders.some(o=>!exact(o,['served','onTime'])||typeof o.served!=='boolean'||typeof o.onTime!=='boolean'))return floor;
    const max=beats.reduce((m,b)=>Math.max(m,b.weight),0);
    const sum=max?beats.reduce((n,b)=>n+b.weight/max,0):0;
    const B=sum?beats.reduce((n,b)=>n+grades[b.grade]*(b.weight/max),0)/sum:floor;
    const O=orders.length ? .8+.45*orders.filter(o=>o.served&&o.onTime).length/orders.length : floor;
    // Binding food-quality tuning, independent of the economy's pay rules.
    return clampQuality(economy,.7*B+.3*O);
  }catch{return floor;}
});

export const foodTaskQuality=ruleFunction(({task,beats,orders}={},economy)=>{
  if(!record(task)||!Array.isArray(task.cues)||!Array.isArray(task.orders)||!Array.isArray(beats)||!Array.isArray(orders))return ruleError('invalid_food_quality');
  const expectedCues=new Set(),expectedOrders=new Set();
  for(const o of task.orders){if(!id(o.id)||expectedOrders.has(o.id))return ruleError('invalid_food_order');expectedOrders.add(o.id);}
  for(const c of task.cues){if(!id(c.id)||!expectedOrders.has(c.orderId)||expectedCues.has(c.id))return ruleError('invalid_food_cue');expectedCues.add(c.id);}
  const weights=task.params?.cueWeights??{};
  if(!record(weights)||Object.entries(weights).some(([k,v])=>!expectedCues.has(k)||!nonnegative(v)))return ruleError('invalid_food_weights');
  const bmap=new Map(),omap=new Map();
  for(const b of beats){if(!exact(b,['cueId','grade'])||!expectedCues.has(b.cueId)||bmap.has(b.cueId)||!own(grades,b.grade))return ruleError('invalid_food_beat');bmap.set(b.cueId,b.grade);}
  for(const o of orders){if(!exact(o,['orderId','served','onTime'])||!expectedOrders.has(o.orderId)||omap.has(o.orderId)||typeof o.served!=='boolean'||typeof o.onTime!=='boolean')return ruleError('invalid_food_order');omap.set(o.orderId,o);}
  const countedBeats=task.cues.map(c=>({cueId:c.id,grade:bmap.get(c.id)??'miss',weight:own(weights,c.id)?weights[c.id]:1}));
  const countedOrders=task.orders.map(o=>({orderId:o.id,served:omap.get(o.id)?.served??false,onTime:omap.get(o.id)?.onTime??false}));
  const quality=foodQuality({beats:countedBeats.map(({grade,weight})=>({grade,weight})),orders:countedOrders.map(({served,onTime})=>({served,onTime}))},economy);
  return freezeData({quality,beats:countedBeats,orders:countedOrders});
});
