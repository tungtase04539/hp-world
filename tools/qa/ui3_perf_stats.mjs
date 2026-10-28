// Independent run/quartet bootstrap: never treat correlated frames as new runs.
export const VIEWS = Object.freeze([
  ['cam_spawn',0,60,0,.12,12],['street_s482',-165,482,0,.07,7],
  ['junction_quanhoa',-20,162,1.2,.09,9],['high_center',-150,150,.6,.55,160],['lake',-500,230,2.4,.45,120],
]);
export function percentile(values,p=.95) {
  if(!values.length||values.some(n=>!Number.isFinite(n)))throw new TypeError('Finite samples required');
  return [...values].sort((a,b)=>a-b)[Math.max(0,Math.ceil(values.length*p)-1)];
}
export const mean = values => values.reduce((a,b)=>a+b,0)/values.length;
export function compareQuartets(quartets,{iterations=2000,seed=314159}={}) {
  if(quartets.length<3)throw new Error('At least three complete OFF/ON/OFF/ON quartets required');
  if(quartets.some(q=>q.length!==4||q.some(n=>!Number.isFinite(n))))throw new TypeError('Invalid quartet');
  let state=seed>>>0;
  const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
  const old=quartets.map(q=>(q[0]+q[2])/2),current=quartets.map(q=>(q[1]+q[3])/2);
  const off=[],on=[],delta=[];
  for(let i=0;i<iterations;i++){
    let a=0,b=0;for(let j=0;j<quartets.length;j++){const k=Math.floor(random()*quartets.length);a+=old[k];b+=current[k];}
    a/=quartets.length;b/=quartets.length;off.push(a);on.push(b);delta.push(b-a);
  }
  const ci=v=>[percentile(v,.025),percentile(v,.975)];
  return {quartets:quartets.length,baseline:mean(old),current:mean(current),baselineCI95:ci(off),currentCI95:ci(on),delta:mean(current)-mean(old),deltaCI95:ci(delta),nonOverlapping:ci(off)[1]<ci(on)[0]||ci(on)[1]<ci(off)[0]};
}
export function metricDelta(before,after,seconds) {
  if(!(seconds>0))throw new TypeError('Positive observation duration required');
  const result={};
  for(const name of ['LayoutCount','RecalcStyleCount','LayoutDuration','RecalcStyleDuration','TaskDuration']) {
    if(!Number.isFinite(before[name])||!Number.isFinite(after[name]))throw new Error('Missing CDP metric '+name);
    result[name+'PerSecond']=(after[name]-before[name])/seconds;
  }
  result.JSHeapUsedSize=after.JSHeapUsedSize;
  return result;
}
