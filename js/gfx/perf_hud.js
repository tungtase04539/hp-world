/** DOM-only QA HUD. All periodic DOM writes happen at 2Hz; no text rasterization. */
import { qaAllowed } from '../qagate.js';
import { evaluate } from './budget.js';
import { resolveProfile } from './bench.js';
export function gpuStatusText(sample) {
  if(sample.gpuTimer==='none')return 'GPU: không đo được (thiếu timer)';
  return Number.isFinite(sample.gpuP95)?`GPU p95: ${sample.gpuP95.toFixed(1)} ms`:'GPU: đang chờ mẫu';
}
export function createHud({hp,stats,profileInfo=()=>resolveProfile(hp)}) {
  let root=null,body=null,timer=null,scanTimer=null,collapsed=false;
  const narrow=()=>typeof innerWidth==='number'&&innerWidth<900;
  const fmt=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'—';
  function scanMemory() {
    scanTimer=null;
    if(root && stats.bytes().pending)scanTimer=setTimeout(scanMemory,0);
  }
  function update() {
    if(!root||collapsed)return;
    const w=stats.window(2000),mem=stats.bytes(),info=profileInfo(),ev=evaluate(info.profile,{...w,...mem},info);
    // Advance cooperative slices independently of the 2Hz DOM update. Large scenes
    // must not take minutes to finish a scan just because the overlay writes slowly.
    if(mem.pending&&scanTimer===null)scanTimer=setTimeout(scanMemory,0);
    const color=key=>{const row=ev.rows.find(r=>r.key===key);return row?.ok===false?'#ff9b9b':row?.ok===true?'#a1e4ad':'#ddd';};
    const rows=[
      [`${info.profile} · ${info.profileSource} · tier ${hp.tier}`,null],
      [`${String(hp.gpu).slice(0,62)}`,null],
      [`fps p50/p95: ${fmt(w.frameP50?1000/w.frameP50:null)} / ${fmt(w.frameP95?1000/w.frameP95:null)}`,'frameMs'],
      [`Frame p95: ${fmt(w.frameP95)} ms`,'frameMs'],
      [`CPU frame: ${fmt(w.cpuFrameP95)} ms`,'cpuFrameMs'],[`CPU render: ${fmt(w.cpuRenderP95)} ms`,'cpuRenderMs'],
      [gpuStatusText(w),'gpuMs'],
      [`Calls main: ${fmt(w.callsP95.main,0)}`,'callsMain'],
      [`Calls shadow/post: ${fmt(w.callsP95.shadow,0)} / ${fmt(w.callsP95.post,0)}`,null],
      [`Calls tổng: ${fmt(w.callsP95.total,0)}`,'callsTotal'],
      [`Tris main/shadow/post: ${fmt(w.trisP95.main,0)}/${fmt(w.trisP95.shadow,0)}/${fmt(w.trisP95.post,0)}`,null],
      [`Tris tổng: ${fmt(w.trisP95.total,0)}`,'trisTotal'],
      [`Programs: ${w.programs}`,'programsOverBase'],
      [`MiB tex/geo/RT: ${fmt(mem.texMiB)}/${fmt(mem.geoMiB)}/${fmt(mem.rtMiB)}${mem.pending?' (đang quét)':''}`,'gpuMemMiB'],
      [`Scale: ${fmt(w.renderScale,2)} · DPR ${fmt(w.pixelRatio,2)} · ${fmt(w.renderMP,2)} MP`,'maxRenderMP'],
    ];
    const fragment=document.createDocumentFragment();
    for(const [text,key] of rows){const div=document.createElement('div');div.textContent=text;div.style.color=key?color(key):'#fff';fragment.append(div);}body.replaceChildren(fragment);
  }
  function show() {
    if(!qaAllowed())return false;if(root)return true;stats.start();
    root=document.createElement('aside');root.id='gfx-perf-hud';root.style.cssText='position:fixed;left:5px;top:5px;z-index:100001;max-width:calc(100vw - 20px);background:#101820e8;color:#fff;padding:6px;font:11px/1.4 monospace;pointer-events:none;box-sizing:border-box;overflow-wrap:anywhere';
    const toggle=document.createElement('button');toggle.type='button';toggle.textContent='Perf −';toggle.style.cssText='pointer-events:auto;font:inherit;color:white;background:#314452;border:1px solid #789';
    body=document.createElement('div');root.append(toggle,body);document.body.append(root);
    if(narrow()){collapsed=true;body.hidden=true;toggle.textContent='Perf +';}
    toggle.onclick=()=>{collapsed=!collapsed;body.hidden=collapsed;toggle.textContent=collapsed?'Perf +':'Perf −';};
    update();timer=setInterval(update,500);return true;
  }
  function hide(){clearInterval(timer);clearTimeout(scanTimer);scanTimer=null;root?.remove();root=null;body=null;}
  return {show,hide,get visible(){return !!root;}};
}
