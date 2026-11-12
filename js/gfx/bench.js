/** Local QA bench, no transport. run() follows the same path as the URL entry.
 * Results contain only device/graphics counters and the named route, never player data.
 * startTracking() is opt-in: it tracks the otherwise write-only pinQuality QA setter.
 */
import { qaAllowed } from '../qagate.js';
import { evaluate, PROFILES, provisionalProfileFromTier } from './budget.js';
import { selectRoute, SCENE_IDS } from './bench_route.js';
import { BENCH_SCHEMA_VERSION } from './bench_schema.js';
const HEARTBEAT='hp3d.bench.soak';
const finite=v=>typeof v==='number'&&Number.isFinite(v);
// frameMs spans two rendered rAF starts. Exclude intervals overlapping the first
// second as well as a slow submission that starts there and completes later.
export function isTeleportHitch(sample, teleportedAt) {
  const begin=sample.at-(finite(sample.cpuFrameMs)?sample.cpuFrameMs:0);
  return begin-(finite(sample.frameMs)?sample.frameMs:0)<teleportedAt+1000;
}
export function parseBench(search) {
  const p=new URLSearchParams(search),b=p.get('bench');if(!b)return null;
  const scenes=b==='1'||b==='soak'?SCENE_IDS.slice():b.split(',');
  if(scenes.some(s=>!SCENE_IDS.includes(s)))throw new RangeError('bench scenes must be C1..C8');
  const dwell=p.has('benchdwell')?+p.get('benchdwell'):90/16,minutes=p.has('soakmin')?+p.get('soakmin'):15;
  if(!finite(dwell)||dwell<=1||dwell>600)throw new RangeError('benchdwell must be >1 and <=600 seconds');
  if(!finite(minutes)||minutes<=0||minutes>240)throw new RangeError('soakmin must be >0 and <=240');
  const fps=p.has('benchfps')?+p.get('benchfps'):null;if(fps!==null&&fps!==60)throw new RangeError('benchfps supports 60');
  const profile=p.get('qaProfile');if(profile&&!PROFILES.includes(profile))throw new RangeError('Unknown qaProfile');
  return {mode:b==='soak'?'soak':'route',scenes,dwell,minutes,fps,qaProfile:profile};
}
export function readInterruption(storage) {try{const h=JSON.parse(storage?.getItem(HEARTBEAT)||'null');return finite(h?.minute)&&h.minute>=0&&finite(h?.lastBeatAt)?{minute:h.minute,lastBeatAt:h.lastBeatAt}:null;}catch{return null;}}
export function writeHeartbeat(storage,h){try{storage?.setItem(HEARTBEAT,JSON.stringify(h));}catch{}}
export function clearHeartbeat(storage){try{storage?.removeItem(HEARTBEAT);}catch{}}
export async function withBenchFps(graphics,fps,dispatch,work) {
  const before={...graphics},lift=fps===60&&!graphics.battery;
  if(lift)dispatch({...before,fps:'60'});
  try{return await work({originalFps:before.fps??'auto',battery:!!before.battery,lifted:lift});}finally{if(lift)dispatch(before);}
}
export function resolveProfile(hp,qaProfile) {
  if(qaProfile){if(!PROFILES.includes(qaProfile))throw new RangeError('Unknown qaProfile');return {profile:qaProfile,profileSource:'qaProfile'};}
  const p=hp?.gfx?.profile,profile=typeof p==='string'?p:p?.id??p?.profile;
  if(PROFILES.includes(profile))return {profile,profileSource:'gfx.profile'};
  return {profile:provisionalProfileFromTier(hp?.tier),profileSource:'provisional-tier'};
}
export function deviceInfo(hp,stats) {
  const nav=globalThis.navigator||{},ua=nav.userAgent||'',w=globalThis.window||{};
  const platform=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&nav.maxTouchPoints>1)?'ios':/Android/.test(ua)?'android':/Windows|Mac|Linux/.test(ua)?'desktop':'other';
  const s=stats?.window(2000);
  return {tier:hp?.tier??0,gpu:hp?.gpu||'',platform,screen:{width:w.innerWidth||1,height:w.innerHeight||1,dpr:w.devicePixelRatio||1},hardwareConcurrency:nav.hardwareConcurrency||null,deviceMemory:nav.deviceMemory||null,
    // An extension with no completed query is still no measurement, never a fake zero.
    gpuTimer:s?.gpuP95==null?'none':s.gpuTimer,gpuMs:s?.gpuP95??null,cap:s?.cap??null,refreshHz:s?.refreshHz??null,refreshSource:s?.refreshSource||'rendered-frame-estimate'};
}
export function emptyWindow(){return {n:0,frameP50:null,frameP95:null,frameP99:null,frameMin:null,cpuFrameP50:null,cpuFrameP95:null,cpuRenderP95:null,gpuP95:null,callsP95:{main:null,shadow:null,post:null,total:null},trisP95:{main:null,shadow:null,post:null,total:null},programs:0,renderScale:1,droppedFrames:0,hostStalls:0};}
export function makeBenchResult(info={}) {
  const {profile='T0',profileSource='provisional-tier',...device}=info;
  return {schema:BENCH_SCHEMA_VERSION,mode:'route',startedAt:0,endedAt:0,routeSource:'bench_route',profile,profileSource,survived:false,abortReason:null,previousSoakInterrupted:null,
    device:{tier:0,gpu:'',platform:'other',screen:{width:1,height:1,dpr:1},hardwareConcurrency:null,deviceMemory:null,gpuTimer:'none',gpuMs:null,cap:null,refreshHz:null,...device},overall:emptyWindow(),evaluation:evaluate(profile,{}),scenes:[],minutes:[]};
}
const quantile=(a,p)=>{a.sort((x,y)=>x-y);return a.length?a[Math.max(0,Math.ceil(p*a.length)-1)]:null;};
// A bounded reservoir of actual steady frames: avoids averaging scene percentiles or retaining
// an unbounded 15-minute history. First 131072 frames (18 min at 120) fit without eviction.
const fmtLimit=v=>Number.isFinite(v)?String(Number(v.toFixed(3))):'—';
function accumulator(){return {frames:[],pending:[],limit:131072,truncated:false,refresh(stats){
  for(let i=this.pending.length-1;i>=0;i--){const s=this.pending[i],fresh=stats.sample(s.id);if(!fresh||fresh.gpuMs!==null){if(fresh)s.gpuMs=fresh.gpuMs;this.pending.splice(i,1);}}
},add(s){if(this.frames.length<this.limit){this.frames.push(s);if(s.gpuTimer==='webgl2'&&s.gpuMs===null)this.pending.push(s);}else this.truncated=true;},window(){
  const f=this.frames,p=(k,q=.95)=>quantile(f.map(s=>s[k]).filter(finite),q),last=f.at(-1)||{};
  return {...emptyWindow(),...last,n:f.length,frameP50:p('frameMs',.5),frameP95:p('frameMs'),frameP99:p('frameMs',.99),frameMin:p('frameMs',0),cpuFrameP50:p('cpuFrameMs',.5),cpuFrameP95:p('cpuFrameMs'),cpuRenderP95:p('cpuRenderMs'),gpuP95:p('gpuMs'),
    callsP95:Object.fromEntries(['main','shadow','post','other','total'].map(k=>[k,quantile(f.map(s=>s.calls[k]),.95)])),trisP95:Object.fromEntries(['main','shadow','post','other','total'].map(k=>[k,quantile(f.map(s=>s.tris[k]),.95)])),hostStalls:f.filter(s=>s.frameMs>100).length,reservoirTruncated:this.truncated};
}};}
export function createBench({hp,stats,hooks,graphics={},storage,now=()=>performance.now(),wall=()=>Date.now(),groundHeight=()=>0,dispatch=detail=>window.dispatchEvent(new CustomEvent('hp-graphics-change',{detail})),profileInfo=()=>resolveProfile(hp)}) {
  let running=false,starting=false,lastResult=null,activeRun=null,tracking=null,pinned=false,forced;
  const errorText=error=>String(error?.message??error);
  function startTracking(){
    if(tracking)return;
    // Base starts unpinned. URL install happens before any external QA client can call the setter.
    // If activated later, the base API offers no getter: record this limit in pinStateSource.
    const owner={originalPin:hp.pinQuality,originalForce:hp.weather?.force};tracking=owner;
    owner.pin=function(on=true){const value=owner.originalPin.call(this,on);pinned=!!value.pinned;return value;};
    hp.pinQuality=owner.pin;
    const p=new URLSearchParams(globalThis.location?.search||'');forced=p.get('weather')||null;
    if(owner.originalForce){owner.force=function(state,immediate){const ok=owner.originalForce.call(this,state,immediate);if(ok!==false)forced=state;return ok;};hp.weather.force=owner.force;}
  }
  function stopTracking(){
    const owner=tracking;if(!owner)return;tracking=null;
    const errors=[];
    try{if(hp.pinQuality===owner.pin)hp.pinQuality=owner.originalPin;}catch(error){errors.push(error);}
    try{if(owner.force&&hp.weather.force===owner.force)hp.weather.force=owner.originalForce;}catch(error){errors.push(error);}
    if(errors.length)throw new AggregateError(errors,'Bench tracking restore failed: '+errors.map(errorText).join('; '));
  }
  async function run(options={}) {
    if(!qaAllowed())throw new Error('Bench chỉ dùng trên máy cục bộ hoặc LAN với qa=1');
    if(running||starting)throw new Error('Bench is already running');
    let opts,info,result;starting=true;
    try {
      opts={mode:'route',scenes:SCENE_IDS.slice(),dwell:90/16,minutes:15,fps:null,...options};
      if(!finite(opts.dwell)||opts.dwell<=1||opts.dwell>600||!finite(opts.minutes)||opts.minutes<=0||opts.minutes>240)throw new RangeError('Invalid bench duration');
      info=opts.qaProfile?resolveProfile(hp,opts.qaProfile):profileInfo();
      if(!['route','soak'].includes(opts.mode)||!Array.isArray(opts.scenes))throw new RangeError('Invalid bench mode/scenes');
      result=makeBenchResult(info);
    }finally{starting=false;}
    const signal={cancelled:false,reason:new Error('Bench cancelled'),waits:new Set()};
    running=true;lastResult=result;activeRun=signal;
    const wasTracked=!!tracking;
    let runTracking=null,wasPinned,previousTime,previousWeather,captured=false,startedStats=false,previousGraphics=null,restoreFps=false;
    let off=null,offCamera=null,beat=null,tick=null,oldOcclude=null;
    const all=accumulator();let current=null,start=0,nextMinute=60000,lastMinute=0;const sceneData=[];
    const checkCancelled=()=>{if(signal.cancelled)throw signal.reason;};
    // Register before scheduling/suspending. A single settlement owns all timers and
    // the frame completion callback, including callbacks already queued by the host.
    const wait=setup=>new Promise((resolve,reject)=>{
      let settled=false,release=null;const timers=new Set();
      const clear=()=>{for(const timer of timers)clearTimeout(timer);timers.clear();const fn=release;release=null;fn?.();};
      const finish=(...errors)=>{if(settled)return;settled=true;signal.waits.delete(finish);clear();if(errors.length)reject(errors[0]);else resolve();};
      signal.waits.add(finish);
      try{checkCancelled();release=setup(finish,timers);}catch(error){finish(error);}
      if(settled)clear();
    });
    const memory=async()=>{
      checkCancelled();let b=stats.bytes();checkCancelled();
      while(b.pending){await wait((finish,timers)=>{timers.add(setTimeout(()=>finish(),0));});checkCancelled();b=stats.bytes();checkCancelled();}
      return {...b};
    };
    const cleanup=(step,work)=>{try{work();}catch(error){
      (result.cleanupErrors??=[]).push({step,message:errorText(error)});
      result.survived=false;result.abortReason??='Bench cleanup failed: '+step;
    }};
    try {
      try{startTracking();}finally{runTracking=tracking;}
      wasPinned=pinned;previousTime=hp.dayNight?.t;previousWeather=forced;captured=true;
      result.device=deviceInfo(hp,stats);result.mode=opts.mode;result.startedAt=wall();result.targetFps=60;result.measurementValid=!/SwiftShader|llvmpipe|software/i.test(hp.gpu||'');result.previousSoakInterrupted=readInterruption(storage);
      result.settings={fps:graphics.fps??'auto',battery:!!graphics.battery,cap:stats.sample()?.cap??null,pinStateSource:wasTracked?'tracked-qa-setter':'base-default-unobservable-before-activation'};
      checkCancelled();
      if(hp.interior?.active||hp.home?.active)throw new Error('Bench dừng: đang ở trong nhà/nội thất');
      const route=selectRoute(hp);result.routeSource=route.routeSource;
      const scenes=route.scenes.filter(s=>opts.scenes.includes(s.id));if(!scenes.length)throw new Error('Bench route has no matching scenes');
      hp.pinQuality(true);if(!stats.active){try{stats.start();}finally{startedStats=!!stats.active;}}oldOcclude=hp.camOcclusion?.();hp.camOcclusion?.(false);
      // run owns FPS restoration alongside the other restores, so a dispatch error
      // cannot replace its primary error or prevent the remaining cleanup actions.
      previousGraphics={...graphics};restoreFps=opts.fps===60&&!graphics.battery;
      if(restoreFps)dispatch({...previousGraphics,fps:'60'});
      result.settings={...result.settings,originalFps:previousGraphics.fps??'auto',battery:!!previousGraphics.battery,lifted:restoreFps};start=now();
      const live=()=>activeRun===signal&&!signal.cancelled;
      const beatNow=()=>{if(live())writeHeartbeat(storage,{startedAt:result.startedAt,lastBeatAt:wall(),minute:Math.floor((now()-start)/60000),'url-mode':'soak'});};
      if(opts.mode==='soak'){beatNow();beat=setInterval(beatNow,10000);}
      tick=setInterval(()=>{if(live())stats.bytes();},100);
      off=hooks.on('rendered',()=>{
        if(!live())return;
        const s=stats.sample();if(!s)return;
        if(current){if(isTeleportHitch(s,current.start))current.hitch=Math.max(current.hitch||0,s.frameMs??s.cpuFrameMs??0);else{current.data.add(s);all.add(s);}if(current.finish && now()>=current.until && current.data.frames.length){const finish=current.finish;current.finish=null;finish();}}
        const elapsed=now()-start;
        if(opts.mode==='soak'&&elapsed>=nextMinute){lastMinute=Math.floor(elapsed/60000);nextMinute=(lastMinute+1)*60000;const w=stats.window(60000),b=stats.bytes();result.minutes.push({minute:lastMinute,frameP50:w.frameP50,frameP95:w.frameP95,cpuFrameP95:w.cpuFrameP95,renderScale:w.renderScale,programs:w.programs,texMiB:b.texMiB,geoMiB:b.geoMiB,rtMiB:b.rtMiB,jsHeapMiB:globalThis.performance?.memory?.usedJSHeapSize/1048576||null,geometries:hp.renderer.info.memory?.geometries??null,textures:hp.renderer.info.memory?.textures??null});}
      });
      const deadline=opts.mode==='soak'?start+opts.minutes*60000:Infinity;
      do {
        for(const scene of scenes)for(const cameraName of ['walk','high']) {
          all.refresh(stats);
          if(now()>=deadline)break;
          checkCancelled();if(hp.interior?.active||hp.home?.active)throw new Error('Bench dừng: đang ở trong nhà/nội thất');
          const c=scene.cameras[cameraName],condition=scene.conditions.main;
          const hour=condition.hour??condition.time;if(!finite(hour))throw new Error(`Invalid time for ${scene.id}`);
          hp.setTime(hour/24);if(hp.weather.force(condition.weather??condition.state,true)===false)throw new Error('Bench dừng: thời tiết QA bị từ chối');
          const x=c.x??c.position?.[0],z=c.z??c.position?.[2];if(!finite(x)||!finite(z))throw new Error(`Invalid camera ${scene.id}`);
          if(hp.teleport(x,z,c.yaw??0,c.pitch??0,c.dist??.1)===false)throw new Error('Bench dừng: teleport bị từ chối (online thiếu QA)');
          const gy=groundHeight(x,z),height=c.height??(c.y!=null?c.y-gy:cameraName==='walk'?1.6:60);
          const cameraPose=()=>{if(!live())return;const cam=hp.camera;cam.position.set(x,gy+height,z);const pitch=c.pitch??(cameraName==='walk'?0:Math.PI/3),yaw=c.yaw??0;cam.lookAt(x+Math.sin(yaw)*Math.cos(pitch),gy+height-Math.sin(pitch),z+Math.cos(yaw)*Math.cos(pitch));cam.updateMatrixWorld();};
          const removeCamera=offCamera;offCamera=null;removeCamera?.();offCamera=hooks.on('camera',cameraPose);cameraPose();
          current={start:now(),hitch:null,data:accumulator(),until:Math.min(now()+opts.dwell*1000,deadline),finish:null};
          // A CPU renderer can miss the whole nominal dwell. Wait for at least one steady
          // rendered frame, up to 120s, and report extended wall time; never pass an empty scene.
          await wait((finish,timers)=>{
            const data=current;
            const nominal=setTimeout(()=>{if(data.data.frames.length)finish();},Math.max(0,data.until-now()));timers.add(nominal);
            const watchdog=setTimeout(()=>finish(new Error('Bench dừng: không có frame ổn định trong 120 s')),Math.max(opts.dwell*1000,120000));timers.add(watchdog);
            data.finish=finish;return ()=>{data.finish=null;};
          });
          checkCancelled();
          const data=current;current=null;
          const bytes=await memory();checkCancelled();data.data.refresh(stats);const window=data.data.window();sceneData.push(data.data);
          result.scenes.push({id:scene.id,camera:cameraName,conditions:condition,pose:{x,z,y:gy+height,yaw:c.yaw??0,pitch:c.pitch??0,height},stats:{...window,...bytes},bytes,nominalDwellSeconds:opts.dwell,actualDwellSeconds:(now()-data.start)/1000,teleportHitchMs:data.hitch,evaluation:evaluate(info.profile,{...window,...bytes},info)});
        }
      }while(opts.mode==='soak'&&now()<deadline);
      checkCancelled();result.survived=true;
    }catch(error){result.abortReason=errorText(error);result.survived=false;}
    finally {
      try {
        cleanup('waits',()=>{for(const finish of [...signal.waits])finish(signal.reason);current=null;});
        cleanup('rendered hook',()=>off?.());cleanup('camera hook',()=>offCamera?.());
        cleanup('heartbeat interval',()=>clearInterval(beat));cleanup('memory interval',()=>clearInterval(tick));
        cleanup('occlusion',()=>{if(oldOcclude!==null)hp.camOcclusion?.(oldOcclude);});
        cleanup('late GPU samples',()=>all.refresh(stats));
        for(let i=0;i<result.scenes.length;i++)cleanup('scene '+i,()=>{sceneData[i].refresh(stats);result.scenes[i].stats={...sceneData[i].window(),...result.scenes[i].bytes};result.scenes[i].evaluation=evaluate(info.profile,result.scenes[i].stats,info);});
        cleanup('overall counters',()=>{result.overall={...all.window(),...stats.bytes()};result.evaluation=evaluate(info.profile,result.overall,info);});
        cleanup('device counters',()=>{result.device=deviceInfo(hp,stats);result.device.gpuCapability=stats.window(2000).gpuTimer;result.device.gpuMs=result.overall.gpuP95;result.device.gpuTimer=result.overall.gpuP95==null?'none':'webgl2';});
        cleanup('end time',()=>{result.endedAt=wall();});
        cleanup('time',()=>{if(captured&&tracking===runTracking&&finite(previousTime))hp.setTime(previousTime);});
        cleanup('weather',()=>{if(captured&&tracking===runTracking&&runTracking.force&&hp.weather?.force===runTracking.force)hp.weather.force(previousWeather,true);});
        cleanup('pin',()=>{if(captured&&tracking===runTracking&&hp.pinQuality===runTracking.pin)hp.pinQuality(wasPinned);});
        cleanup('fps',()=>{if(restoreFps)dispatch(previousGraphics);});
        cleanup('stats',()=>{if(startedStats)stats.stop();});
        cleanup('tracking',()=>{if(!wasTracked&&tracking===runTracking)stopTracking();});
        if(signal.cancelled&&result.abortReason===null){result.abortReason=signal.reason.message;result.survived=false;}
        cleanup('result panel',()=>showBenchResult(result));
        if(result.survived)cleanup('heartbeat storage',()=>storage?.removeItem?.(HEARTBEAT));
        cleanup('result storage',()=>storage?.setItem?.('hp3d.bench.last',JSON.stringify(result)));
      } finally {if(activeRun===signal)activeRun=null;running=false;}
    }
    return result;
  }
  return {run,cancel(){const signal=activeRun;if(!signal||signal.cancelled)return;signal.cancelled=true;for(const finish of [...signal.waits])finish(signal.reason);},get running(){return running;},get result(){return lastResult;},startTracking,stopTracking};
}
export function showBenchResult(result) {
  if(!globalThis.document?.body)return;
  document.getElementById('gfx-bench-result')?.remove();
  const panel=document.createElement('section');panel.id='gfx-bench-result';panel.setAttribute('aria-label','Kết quả bench');
  panel.style.cssText='position:fixed;z-index:100000;inset:8px;max-width:620px;max-height:calc(100dvh - 16px);overflow:auto;background:#111e;color:#fff;padding:12px;font:12px/1.45 monospace;box-sizing:border-box;pointer-events:auto';
  const add=(tag,text,parent=panel)=>{const e=document.createElement(tag);e.textContent=text;parent.append(e);return e;};
  if(result.measurementValid===false)add('p','Renderer phần mềm: chỉ kiểm chức năng; không dùng timing để đánh giá máy.');
  add('strong',`Bench ${result.survived?'hoàn tất':'dừng'} · ${result.profile} (${result.profileSource})`);
  if(result.previousSoakInterrupted){const p=add('p',`SOAK TRƯỚC BỊ GIÁN ĐOẠN: phút ${result.previousSoakInterrupted.minute}; nhịp cuối ${new Date(result.previousSoakInterrupted.lastBeatAt).toISOString()}`);p.style.color='#ffd373';}
  if(result.abortReason)add('p',result.abortReason);
  const table=add('table','');table.style.width='100%';
  for(const row of result.evaluation.rows){const tr=add('tr','',table);add('td',row.key,tr);add('td',row.value===null?'—':Number(row.value.toFixed(2)).toLocaleString(),tr);const status=add('td',row.skipped||`${row.ok?'PASS':'FAIL'} / ${fmtLimit(row.limit)}`,tr);status.style.color=row.ok===false?'#ff9b9b':row.ok===true?'#a1e4ad':'#ccc';}
  for(const s of result.scenes){const tr=add('tr','',table);add('td',s.id+' '+s.camera,tr);add('td',`${s.stats.n} frames`,tr);add('td',s.evaluation.pass?'PASS':'FAIL',tr).style.color=s.evaluation.pass?'#a1e4ad':'#ff9b9b';}
  const details=add('details','');add('summary','Hàng ngân sách theo từng camera',details);for(const scene of result.scenes){add('strong',scene.id+' '+scene.camera,details);for(const row of scene.evaluation.rows){const line=add('div',`${row.key}: ${row.value??'—'} / ${fmtLimit(row.limit)} · ${row.skipped|| (row.ok?'PASS':'FAIL')}`,details);line.style.color=row.ok===false?'#ff9b9b':row.ok===true?'#a1e4ad':'#ccc';}}
  const area=add('textarea',JSON.stringify(result,null,2));area.value=JSON.stringify(result,null,2);area.readOnly=true;area.setAttribute('aria-label','JSON kết quả');area.style.cssText='width:100%;height:150px;box-sizing:border-box;color:#111;background:#fff;user-select:text';
  const copy=add('button','Chép');copy.onclick=async()=>{try{await navigator.clipboard.writeText(area.value);copy.textContent='Đã chép';}catch{area.focus();area.select();try{document.execCommand('copy');copy.textContent='Đã chọn / chép';}catch{copy.textContent='Chọn văn bản để chép';}}};
  add('button','Đóng').onclick=()=>panel.remove();document.body.append(panel);
}
