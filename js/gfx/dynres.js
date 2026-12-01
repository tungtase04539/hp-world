/** Pure frame-time controller. No timers, DOM, renderer calls or GPU queries. */
const percentile = (values, q) => {
  if(!values.length)return null;
  const a=values.slice().sort((x,y)=>x-y);return a[Math.max(0,Math.ceil(a.length*q)-1)];
};
export function createDynres({ range=[.5,1], step=.05, holdMs=1000, now=()=>performance.now(), fixed=false, pinned=null } = {}) {
  let limits=[...range], scale=limits[1], pinValue=null, windowStart=now(), lastMove=-Infinity;
  let samples=[],stableMs=0,probe=null,backoffMs=0,raiseAfter=-Infinity,cpuBound=0,isCpuBound=false,overBudget=false;
  let lastWindow=null;const moves=[];
  const clamp = x => Math.min(limits[1],Math.max(limits[0],x));
  const round = x => Math.round(x*1000000)/1000000;
  function move(value,reason,at) {
    const next=round(clamp(value));if(next===scale)return;
    scale=next;lastMove=at;moves.push({at,scale,reason,backoffMs,...lastWindow});if(moves.length>128)moves.shift();
  }
  function pin(value) {
    pinValue=value===null?null:clamp(Number.isFinite(+value)?+value:1);
    probe=null;stableMs=0;samples=[];windowStart=now();
    if(pinValue!==null)move(pinValue,'pin',windowStart);
    else if(fixed)move(1,'fixed',windowStart);
    return scale;
  }
  function push({frameMs,cpuMs,gpuMs=null,targetMs=1000/60,cpuBudgetMs=12,gpuBudgetMs=13}) {
    const at=now();
    if(Number.isFinite(frameMs)&&frameMs>0&&Number.isFinite(cpuMs)&&cpuMs>=0)samples.push({frameMs,cpuMs,gpuMs});
    if(at-windowStart<holdMs)return scale;
    const duration=at-windowStart;windowStart=at;
    const frameP90=percentile(samples.map(x=>x.frameMs),.9),cpuP90=percentile(samples.map(x=>x.cpuMs),.9);
    const gpuP90=percentile(samples.map(x=>x.gpuMs).filter(x=>Number.isFinite(x)),.9);samples=[];
    if(frameP90===null)return scale;
    isCpuBound=cpuP90>cpuBudgetMs;
    if(isCpuBound)cpuBound++;
    overBudget=frameP90>targetMs*1.05;
    lastWindow={frameP90,cpuP90,gpuP90,targetMs,overBudget,cpuBound:isCpuBound};
    if(fixed||pinValue!==null)return scale;
    if(probe && at-probe.at>=holdMs) {
      const previous=probe.previous;probe=null;
      if(overBudget&&!isCpuBound) {
        backoffMs=backoffMs?Math.min(60000,backoffMs*2):10000;raiseAfter=at+backoffMs;
        move(previous,'probe-revert',at);stableMs=0;return scale;
      }
    }
    if(overBudget) {
      stableMs=0;
      const gpuBound=gpuP90!==null?gpuP90>gpuBudgetMs:!isCpuBound;
      if(!isCpuBound&&gpuBound&&at-lastMove>=holdMs)move(scale-step,'load',at);
    } else if(frameP90<=targetMs) {
      stableMs+=duration;
      if(stableMs>=3000 && at>=raiseAfter && at-lastMove>=holdMs && scale<limits[1]) {
        const previous=scale;move(scale+step,'probe',at);probe={previous,at};stableMs=0;
      }
    } else stableMs=0;
    return scale;
  }
  function setRange(next) { limits=[...next];scale=round(clamp(scale));if(pinValue!==null)pinValue=clamp(pinValue);probe=null;stableMs=0; }
  if(pinned!==null)pin(pinned);
  return {push,pin,setRange,history:(n=50)=>n>0?moves.slice(-n):[],get scale(){return scale;},get floor(){return limits[0];},
    get range(){return [...limits];},get pinned(){return fixed||pinValue!==null;},get cpuBound(){return cpuBound;},get isCpuBound(){return isCpuBound;},
    get overBudget(){return overBudget;},get probing(){return probe!==null;},get backoffMs(){return backoffMs;},get window(){return lastWindow;}};
}
