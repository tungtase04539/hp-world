import A2_IMPORT from '../../../content/nq/rooms/hanh_lang_a2.json' with {type:'json'};
import {contentTable,contentText,uiPlain} from '../../shared/ui_text.js';
import {NAMED_CORRIDOR_ID} from '../rooms/registry.js';
const A2=contentTable(A2_IMPORT,'content/nq/rooms/hanh_lang_a2.json');
import {CELL_IDS, EVENT_TYPES, L as localise, emit as emitNq} from '../contract.js';
import {POLY, inSite} from '../site.js';
import * as gamehooks from '../../gamehooks.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const valid=p=>p && Number.isFinite(p.x) && Number.isFinite(p.z);
function defaultEmit(type, detail) {
  const target=globalThis.window;
  if (typeof target?.dispatchEvent!=='function' || typeof (target.CustomEvent ?? globalThis.CustomEvent)!=='function') return false;
  return emitNq(type,detail,target);
}
function crossingPoint(a,b) {
  const dx=b.x-a.x,dz=b.z-a.z;
  let first=Infinity;
  for(let i=0;i<POLY.length;i++) {
    const p=POLY[i],q=POLY[(i+1)%POLY.length],ex=q[0]-p[0],ez=q[1]-p[1],den=dx*ez-dz*ex;
    if (Math.abs(den)<1e-12) continue;
    const px=p[0]-a.x,pz=p[1]-a.z,t=(px*ez-pz*ex)/den,u=(px*dz-pz*dx)/den;
    if(t>=0 && t<=1 && u>=0 && u<=1) first=Math.min(first,t);
  }
  return Number.isFinite(first)?{x:a.x+first*dx,z:a.z+first*dz}:b;
}

export function createNqInteractions({enabled=false,anchors,strings,L=localise,controller,flowers,photo,
  decorOn=()=>false,isIndoor=()=>false,emit=defaultEmit,now=()=>Date.now()}={}) {
  let disposed=false,previous=null,flagArmed=true,lastFlag=-Infinity,lastGate=-Infinity;
  const near=pos=>enabled && !disposed && valid(pos) && distance(pos,anchors.centre)<=150;
  function gateEnter(via,gate) {
    const time=now();
    if (!Number.isFinite(time) || time-lastGate<30000) return;
    lastGate=time;emit(EVENT_TYPES.gate_enter,{via,gate:gate.id});
  }
  function provider(pos,ctx) {
    if (!near(pos) || ctx?.pState?.ride || ctx?.pState?.mounted || isIndoor()) return [];
    const items=[];
    function offer(kind,key,anchor,run,title) {
      const d=distance(pos,anchor);
      if (d<=4) items.push({kind,label:(strings.prefix?L(strings.prefix):'<b>E</b> — ')+(title??L(strings.prompt[key])),d,run:()=>{
        if (!disposed) return run();
      }});
    }
    for(const gate of anchors.gates)offer('nq:gate','gate',gate,()=>gateEnter('prompt',gate));
    if(typeof controller?.enter==='function'){
      offer('nq:d1','d1',anchors.d1,()=>controller.enter(CELL_IDS.HANH_LANG));
      if(anchors.classroom)offer('nq:l1','d1',anchors.classroom,()=>controller.enter(CELL_IDS.HANH_LANG));
      if(anchors.namesakeClassrooms&&Math.abs((pos.y??0)-anchors.namesakeClassrooms.y)<1.2)offer('nq:l2','d1',anchors.namesakeClassrooms,()=>controller.enter(NAMED_CORRIDOR_ID),uiPlain(contentText(A2.strings,'entry',globalThis.document?.documentElement?.lang==='en'?'en':'vi')));
    }
    if(typeof flowers?.claim==='function' && decorOn())for(const stall of anchors.stalls)offer('nq:stall','stall',stall,()=>flowers.claim());
    if(typeof photo?.shoot==='function')offer('nq:photo','photo',anchors.photo,()=>photo.shoot(pos));
    return items;
  }
  function step(dt,pos) {
    if (!near(pos)) {previous=null;flagArmed=true;return;}
    if (isIndoor()) {previous=null;return;}
    const d=distance(pos,anchors.flag);
    if(d>10)flagArmed=true;
    if(d<=6 && flagArmed) {
      flagArmed=false;const time=now();
      if(Number.isFinite(time) && time-lastFlag>=60000) {lastFlag=time;emit(EVENT_TYPES.flag_visit,{});}
    }
    const inside=inSite(pos.x,pos.z);
    if(previous && !previous.inside && inside) {
      const crossing=crossingPoint(previous,pos);
      let gate=null,best=6;
      for(const candidate of anchors.gates) {
        const d=distance(crossing,candidate);
        if(d<=best) {best=d;gate=candidate;}
      }
      if(gate)gateEnter('walk',gate);
    }
    previous={x:pos.x,z:pos.z,inside};
  }
  return {provider,step,dispose(){if(disposed)return;disposed=true;previous=null;}};
}

export function installNqWorld(game,opts={}) {
  if(!opts.enabled)return()=>{};
  const hooks=game?.hooks ?? gamehooks,world=createNqInteractions(opts);
  const remove=hooks.addInteraction(world.provider);
  const offFrame=hooks.on?.('frame',(dt,time,ctx)=>world.step(dt,(ctx ?? game)?.pState?.pos));
  let disposed=false;
  return()=>{if(disposed)return;disposed=true;remove?.();offFrame?.();world.dispose();};
}
