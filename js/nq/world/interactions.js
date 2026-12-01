import A2_IMPORT from '../../../content/nq/rooms/hanh_lang_a2.json' with {type:'json'};
import {contentTable,contentText,uiPlain} from '../../shared/ui_text.js';
import {NAMED_CORRIDOR_ID} from '../rooms/registry.js';
const A2=contentTable(A2_IMPORT,'content/nq/rooms/hanh_lang_a2.json');
import {CELL_IDS, EVENT_TYPES, L as localise, emit as emitNq} from '../contract.js';
import {POLY, SITE, inSite} from '../site.js';
import * as gamehooks from '../../gamehooks.js';
// NQENTER1: the only new eager room payload; builders stay behind the E action.
import ENTRIES_IMPORT from '../../../content/nq/entries.json' with {type:'json'};
import {uiFormat} from '../../shared/ui_text.js';
const ENTRIES=contentTable(ENTRIES_IMPORT,'content/nq/entries.json');
export const CAMPUS_ENTRIES=ENTRIES.rooms;
export function campusDoors(){return CAMPUS_ENTRIES.map(room=>({id:room.id,kind:'nq:room',anchor:room.door,cell:room.cell,room,y:room.door.y,radius:2.15,walk:false}));}
export function nearestCampusDoor(pos,yaw,doors=campusDoors()){
  if(!Number.isFinite(yaw))return null;
  let best=null,range=2.15;
  for(const door of doors){
    if(!onDoorFloor(door,pos))continue;
    const dx=door.anchor.x-pos.x,dz=door.anchor.z-pos.z,d=Math.hypot(dx,dz);
    if(d>range||d>.05&&(Math.sin(yaw)*dx+Math.cos(yaw)*dz)/d<.5)continue;
    best=door;range=d;
  }
  return best;
}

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

// HFH (owner 18/11): room doors. Prompts reach 6 m (the stage D1 door keeps its
// 4 m contract), each door only answers on its own floor, and the two classroom
// doors also enter when the player walks into the doorway (once per approach).
export const DOOR_PROMPT_RADIUS=6, DOOR_WALK_RADIUS=1.6, DOOR_REARM_RADIUS=4, DOOR_FLOOR_TOLERANCE=1.5, DOOR_FACING=.5;
const GROUND_Y=Number.isFinite(SITE.groundY)?SITE.groundY:2;
export function roomDoors(anchors) {
  const rows=[];
  // NQQA1: `via` names the room a door serves; the corridor then spawns the player at that room's door.
  const add=(id,kind,anchor,cell,{radius=DOOR_PROMPT_RADIUS,walk=false,title,via}={})=>{
    if(!valid(anchor))return;
    const yaw=Number.isFinite(anchor.yaw)?anchor.yaw*Math.PI/180:null;
    rows.push({id,kind,anchor,cell,radius,walk:walk&&yaw!==null,title,...(via?{via}:{}),y:Number.isFinite(anchor.y)?anchor.y:null,
      inward:yaw===null?null:{x:-Math.sin(yaw),z:-Math.cos(yaw)}});
  };
  add('d1','nq:d1',anchors?.d1,CELL_IDS.HANH_LANG,{radius:4});
  // NQA34: L1 opens the corridor to classroom 11; prompt and plaque both say so.
  add('L1','nq:l1',anchors?.classroom,CELL_IDS.HANH_LANG,{walk:true,title:'l1',via:CELL_IDS.LOP_HOC});
  add('L2','nq:l2',anchors?.namesakeClassrooms,NAMED_CORRIDOR_ID,{walk:true,title:'a2'});
  return rows;
}
// Upper-floor doors need the player on that deck; ground doors ignore positions
// without y (old callers) and reject a player standing on the floor above.
export function onDoorFloor(door,pos) {
  const y=pos?.y;
  if(door.y!==null)return Math.abs((Number.isFinite(y)?y:0)-door.y)<DOOR_FLOOR_TOLERANCE;
  return !Number.isFinite(y) || y<GROUND_Y+2.5;
}

// NQCAM2: where leaving the room puts the player — the spot they entered from (their floor), facing out of the door.
export function doorExit(door,pos) {
  if(!valid(pos))return undefined;
  return {x:pos.x,z:pos.z,...(Number.isFinite(pos.y)?{y:pos.y}:{}),...(Number.isFinite(door?.anchor?.yaw)?{yaw:door.anchor.yaw}:{})};
}
// What a door hands to controller.enter(): the NQCAM2 outdoor pose, plus the room it serves (NQQA1) when it names one.
const doorEntry=(door,pos)=>({exit:doorExit(door,pos),...(door.via?{via:door.via}:{}),...(door.room?{room:door.room}:{})});

export function createNqInteractions({enabled=false,anchors,strings,L=localise,controller,flowers,
  decorOn=()=>false,isIndoor=()=>false,emit=defaultEmit,now=()=>Date.now(),allRooms=false}={}) {
  let disposed=false,previous=null,flagArmed=true,lastFlag=-Infinity,lastGate=-Infinity,wasIndoor=false;
  const doors=allRooms?campusDoors():roomDoors(anchors),armed=new Map(doors.map(d=>[d.id,false]));
  const near=pos=>enabled && !disposed && valid(pos) && distance(pos,anchors.centre)<=150;
  const a2Title=()=>uiPlain(contentText(A2.strings,'entry',L(A2.strings.entry)===A2.strings.entry.en?'en':'vi'));
  function gateEnter(via,gate) {
    const time=now();
    if (!Number.isFinite(time) || time-lastGate<30000) return;
    lastGate=time;emit(EVENT_TYPES.gate_enter,{via,gate:gate.id});
  }
  function provider(pos,ctx) {
    if (!near(pos) || ctx?.pState?.ride || ctx?.pState?.mounted || isIndoor()) return [];
    const items=[];
    // `short` (NQA34) is the label the touch hand button shows; the lean phone
    // HUD hides the prompt line itself.
    function offer(kind,key,anchor,run,title,radius=4) {
      const d=distance(pos,anchor),short=strings.short?.[key];
      // NQMISC2: facing a stall deliberately outranks its nearby greeter.
      const yaw=ctx?.pState?.yaw,aim=Number.isFinite(yaw)&&d>0?(Math.sin(yaw)*(anchor.x-pos.x)+Math.cos(yaw)*(anchor.z-pos.z))/d:-1;
      const priority=kind==='nq:stall'&&aim>=.5?-1:d;
      if (d<=radius) items.push({kind,label:(strings.prefix?L(strings.prefix):'<b>E</b> — ')+(title??L(strings.prompt[key])),...(short?{short:L(short)}:{}),d:priority,run:()=>{
        if (!disposed) return run();
      }});
    }
    for(const gate of anchors.gates)offer('nq:gate','gate',gate,()=>gateEnter('prompt',gate));
    if(typeof controller?.enter==='function'){
      if(allRooms){ // NQENTER1: one nearest, facing, floor-matched door on keyboard and touch.
        const door=nearestCampusDoor(pos,ctx?.pState?.yaw,doors);
        if(door){
          const lang=L(ENTRIES.touch)===ENTRIES.touch.en?'en':'vi',room=contentText(door.room,'label',lang);
          // The existing touch HUD accepts at most 20 characters; named rooms use their number.
          const short=door.room.type==='namesake classroom'?uiFormat(contentText(ENTRIES,'numberTouch',lang),{number:contentText(door.room,'number',lang)}):uiFormat(contentText(ENTRIES,'touch',lang),{room});
          items.push({kind:door.kind,label:uiPlain(uiFormat(contentText(ENTRIES,'enter',lang),{room})),short:uiPlain(short),shortText:short,d:distance(pos,door.anchor),run:()=>!disposed&&controller.enter(door.cell,doorEntry(door,ctx?.pState?.pos??pos))});
        }else { // Preserve the existing courtyard tour entrance and its four-room visit.
          const legacy=roomDoors(anchors).find(row=>row.id==='d1');
          if(legacy&&onDoorFloor(legacy,pos))offer(legacy.kind,'d1',legacy.anchor,()=>controller.enter(legacy.cell,doorEntry(legacy,ctx?.pState?.pos??pos)),undefined,legacy.radius);
        }
      }else for(const door of doors)if(onDoorFloor(door,pos))offer(door.kind,'d1',door.anchor,()=>controller.enter(door.cell,doorEntry(door,ctx?.pState?.pos ?? pos)),door.title==='a2'?a2Title():door.title==='l1'&&strings.prompt.l1?L(strings.prompt.l1):undefined,door.radius);
    }
    if(typeof flowers?.claim==='function' && decorOn())for(const stall of anchors.stalls)offer('nq:stall','stall',stall,()=>flowers.claim());
    // NQA34: no standalone photo prompt. The class photo (classphoto/ui.js) is the
    // one photo action at this corner and emits the journey's photo_taken fact.
    return items;
  }
  // Walk-in entry: armed only after the player was seen outdoors beyond the
  // re-arm radius (or off that floor), so spawning/exiting at a door, standing
  // still or strolling along the veranda never enters; facing the door does.
  function walkIn(pos,pState) {
    if(typeof controller?.enter!=='function' || pState?.mounted || pState?.ride)return;
    const facing=Number.isFinite(pState?.yaw)?{x:Math.sin(pState.yaw),z:Math.cos(pState.yaw)}:null;
    for(const door of doors) {
      if(!door.walk)continue;
      const d=distance(pos,door.anchor);
      if(!onDoorFloor(door,pos) || d>DOOR_REARM_RADIUS) {armed.set(door.id,true);continue;}
      if(!armed.get(door.id) || d>DOOR_WALK_RADIUS || !facing)continue;
      if(facing.x*door.inward.x+facing.z*door.inward.z<DOOR_FACING)continue;
      armed.set(door.id,false);
      try { const r=controller.enter(door.cell,doorEntry(door,pos)); r?.catch?.(()=>{}); } catch { /* controller reports its own failure */ }
      return;
    }
  }
  function step(dt,pos,pState) {
    if (!near(pos)) {previous=null;flagArmed=true;for(const id of armed.keys())armed.set(id,true);return;}
    if (isIndoor()) {previous=null;wasIndoor=true;return;}
    if (wasIndoor) {wasIndoor=false;for(const id of armed.keys())armed.set(id,false);}
    walkIn(pos,pState);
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
  const offFrame=hooks.on?.('frame',(dt,time,ctx)=>{const p=(ctx ?? game)?.pState;world.step(dt,p?.pos,p);});
  let disposed=false;
  return()=>{if(disposed)return;disposed=true;remove?.();offFrame?.();world.dispose();};
}
