import {createBoardAO} from './board-lighting.js';
import * as THREE from 'three';
import { on } from '../gamehooks.js';
import { createSeatState,createLeaveFlow,startAfterEffects } from './seat-state.js';
import { solveFraming,pickPlane,acceptsPick } from './board-math.js';
import { chooseSeat } from './tables.js';
import { createBoard3D } from './board3d.js';
import { createChessFX } from './chess-fx.js';
import { createBoardSound } from './board-sound.js';
import { createBoardHUD } from './board-hud.js';
import { loadBoardFonts } from './textures.js';
import { ease,clamp01 } from './fx-timeline.js';
import { copy } from './board-copy.js';
import { qaAllowed } from '../qagate.js';
const loadedModules=new Set(['board-boot','seat','seat-state','board-math','tables','board3d','chess-fx','board-sound','board-hud','textures','fx-timeline','fx-data','board-copy'].map(n=>'/js/act3d/'+n+'.js'));

export function initialGameChoice(preferred,available,chessAllowed) { return preferred==='chess'&&(!available||!chessAllowed)?'xiangqi':preferred; }

// npc4 rewrites visibility each frame. Camera layers keep this strictly local.
export function createSeatVisibility({scene,camera,player,table}) {
  const local=[],masks=[],cameraMask=camera.layers.mask,npcRoot=scene.getObjectByName('npc4_local'),actors=Array(64).fill(null),meshes=Array(64*128).fill(null),saved=new Uint32Array(64*128),counts=new Uint16Array(64),position=new THREE.Vector3();
  player.group.traverse(o=>{if(o.isMesh){local.push(o);masks.push(o.layers.mask);o.layers.set(1);}});camera.layers.disable(1);
  let nextAt=-Infinity,owner=0,disposed=false;
  // @frame
  function hideMesh(o){if(!o.isMesh)return;const start=owner*128;for(let j=0;j<counts[owner];j++)if(meshes[start+j]===o)return;if(counts[owner]>=128)return;const i=start+counts[owner]++;meshes[i]=o;saved[i]=o.layers.mask;o.layers.set(1);}
  // @frame
  function restoreActor(i){for(let j=0;j<counts[i];j++){const k=i*128+j;meshes[k].layers.mask=saved[k];meshes[k]=null;}counts[i]=0;actors[i]=null;}
  // @frame
  function inside(actor){actor.getWorldPosition(position);const x=position.x-table.x,z=position.z-table.z,cx=position.x-camera.position.x,cz=position.z-camera.position.z;return x*x+z*z<1.8*1.8||cx*cx+cz*cz<.9*.9;}
  // @frame
  function step(t){if(disposed||t<nextAt)return false;nextAt=t+250;if(!npcRoot)return true;
    for(let i=0;i<actors.length;i++)if(actors[i]&&(actors[i].parent!==npcRoot||!inside(actors[i])))restoreActor(i);
    for(let i=0;i<npcRoot.children.length;i++){const actor=npcRoot.children[i];if(actor.isInstancedMesh||!inside(actor))continue;let slot=-1,free=-1;for(let j=0;j<actors.length;j++){if(actors[j]===actor){slot=j;break;}if(!actors[j]&&free<0)free=j;}if(slot<0)slot=free;if(slot<0)continue;actors[slot]=actor;owner=slot;actor.traverse(hideMesh);}return true;
  }
  function dispose(){if(disposed)return;disposed=true;for(let i=0;i<local.length;i++)local[i].layers.mask=masks[i];for(let i=0;i<actors.length;i++)restoreActor(i);camera.layers.mask=cameraMask;}
  return {step,dispose};
}

export function validateAdapter(game) {
  if(game?.apiVersion!==1||game.pieceSet?.apiVersion!==1||game.grid?.apiVersion!=null&&game.grid.apiVersion!==1)throw new Error('board_api_version');
  for(const key of ['setOption','start','resume','snapshot','canSelect','targets','move','resign','clocks','tick','dispose'])if(typeof game[key]!=='function')throw new Error('board_adapter_'+key);
  for(const key of ['setKind','setPose','baseYaw','heightOf','radiusOf','commit','dispose'])if(typeof game.pieceSet[key]!=='function')throw new Error('board_pieces_'+key);
  if(game.pieceSet.capacity<32||!game.grid.toFR||!game.grid.fromFR)throw new Error('board_adapter_shape');return game;
}
export function createBoardInput(getGame,{select,marks,illegal,changed=()=>{}}) {
  let selected=-1,legal=[],busy=false;
  function clear(){selected=-1;legal=[];select(-1);marks(legal);}
  async function tap(cell){const game=getGame();if(!game||busy)return {ok:false};if(cell<0){clear();return {ok:false};}
    if(game.canSelect(cell)){selected=selected===cell?-1:cell;legal=selected<0?[]:game.targets(selected);select(selected);marks(legal);return {ok:true,selected};}
    if(selected<0)return {ok:false};if(!legal.some(t=>t.to===cell)){illegal(selected);return {ok:false,error:'illegal_move'};}
    const from=selected;clear();busy=true;try{return await game.move(from,cell);}finally{busy=false;changed();}
  }
  return {apiVersion:1,tap,clear,get selected(){return selected;},get legal(){return legal;},get busy(){return busy;},async play(from,to){clear();await tap(from);return tap(to);}};
}
export function createBoardHost({tier,lang,isTouch,reducedMotion,now,life,board,fx,hud,sound,machine,getGame,maxAnisotropy=1,alive=()=>true,changed=()=>{}}) {
  let lastAnimatedCell=-1;
  const host={apiVersion:1,THREE,tier,lang,isTouch,reducedMotion,now,maxAnisotropy,
    store:{apiVersion:1,get:key=>life.boards.get(key),set:(key,value)=>life.boards.set(key,value)},record:value=>life.boards.record(value),sound,
    setPieces(pieces){if(!alive())return;fx.stop?.();board.setPieces(pieces);changed();},
    async animateMove(move){if(!alive())return;lastAnimatedCell=move.to;if(machine.state==='paused'){board.setPieces(getGame().snapshot().pieces);return;}machine.transition('animating');board.select(-1);changed();await fx.run(move.capture?'capture':'move',move);if(!alive())return;if(move.check)await fx.run('check',{check:move.check});machine.transition('playing');changed();},
    async result(result){if(!alive())return;if(machine.phase==='choosing')machine.transition('playing');machine.transition('result');hud.busy(true);await fx.run(result.outcome,{...result,onResult:()=>{if(alive())hud.showResult(result,getGame()?.elder??true);}});if(alive()&&machine.phase==='result')hud.busy(false);},
    pickPromotion:(cell,variants)=>hud.pickPromotion(cell,variants),status:text=>hud.status(text),announce:text=>hud.announce(text),thinking:on=>hud.thinking(on),
    error(code){if(!alive())return;hud.status(code==='rollback'?copy('rollback',lang):code==='illegal_move'?copy('illegal',lang):life.errorText(code,lang==='en'));if(code==='rollback')board.wiggle(lastAnimatedCell);},
  };return host;
}
export async function createSession(ctx,{table,seat=0,game:initialGame='xiangqi',activityNow=Date.now,onEnd,qa=false,loading}) {
  performance.setResourceTimingBufferSize(3000);const {NIGHT_U}=await import('../daynight.js');await loadBoardFonts();
  const tier=ctx.tier??1,lang=document.documentElement.lang==='en'?'en':'vi',online=!!ctx.net?.online,isTouch=()=>!!ctx.isTouch?.();
  const motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
  const reducedMotion=()=>motionQuery.matches||document.documentElement.dataset.pcMotion==='reduce'||ctx.cam.reduceMotion===true;
  let dead=false,game=null,host=null,fx=null,hud=null,input=null,frameOff=null,cameraOff=null,mountOff=null,focusCell=-1,cameraDirty=true,phaseBefore='choosing',snapshotRef=null,started=false,gameTicket=0;
  let seatIndex=seat,orientation=0;
  const sound=createBoardSound(ctx.audio);sound.unlock();
  const tableRoot=ctx.scene.getObjectByName('life_'+table.id),groundY=tableRoot?.position.y??ctx.surfaceY(table.x,table.z,ctx.pState.pos.y),board=createBoard3D({tier,table,groundY,reducedMotion});ctx.scene.add(board.root);
  const camera=ctx.camera,savedCam={yaw:ctx.cam.yaw,pitch:ctx.cam.pitch,dist:ctx.cam.dist},baseFov=camera.fov,startPosition=camera.position.clone(),startQuaternion=camera.quaternion.clone();
  const boardAO=createBoardAO(tier);
  const visibility=createSeatVisibility({scene:ctx.scene,camera,player:ctx.player,table});
  const targetPosition=new THREE.Vector3(),target=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),matrix=new THREE.Matrix4(),targetQuaternion=new THREE.Quaternion(),origin=new THREE.Vector3(),direction=new THREE.Vector3(),inverse=new THREE.Quaternion(),projected=new THREE.Vector3(),projectedPitch=new THREE.Vector3(),point=new THREE.Vector3(),raycaster=new THREE.Raycaster(),ndc=new THREE.Vector2(),hit={x:0,y:0,z:0,cell:-1},projectOut={x:0,y:0};
  let framing=null,enterAt=performance.now(),viewW=innerWidth,viewH=innerHeight,lastOffsetX=NaN,lastOffsetY=NaN,lastViewW=0,lastViewH=0;
  const cleanups=[];const listen=(target,name,fn,options)=>{target.addEventListener(name,fn,options);cleanups.push(()=>target.removeEventListener(name,fn,options));};
  const machine=createSeatState(cleanup);machine.transition('seating');machine.transition('loading');
  function refresh(){if(!game||dead)return;const s=game.snapshot();if(!s)return;board.updateMarks(s,input?.legal||[],focusCell);snapshotRef=s;}
  function project(cell){board.point(cell,projected);board.boardGroup.localToWorld(projected);projected.project(camera);projectOut.x=(projected.x+1)*viewW/2;projectOut.y=(1-projected.y)*viewH/2;return projectOut;}
  function updateLayout(){viewW=innerWidth;viewH=innerHeight;framing=solveFraming({width:viewW,height:viewH,game:game?.id==='xiangqi'?'xiangqi':'chess',touch:isTouch()});cameraDirty=true;}
  function orient(){const near=game?.nearSide;orientation=((seatIndex===1?Math.PI:0)+(near==='black'||near==='dark'?Math.PI:0))%(2*Math.PI);board.orientation(orientation);board.setNearSide(()=>game?.nearSide);cameraDirty=true;}
  async function changeGame(id){
    if(dead||input?.busy)return;const ticket=++gameTicket;
    const room=chooseSeat(ctx.life.states.get(table.id),ctx.net?.economyAccountId?.(),online);
    if(id==='chess'&&!room.chessAllowed){hud.status(copy('occupied',lang));return;}
    let module;
    if(id==='fixture'){if(!qaAllowed()||!qa)return;module=await import('../../tests/fixtures/j13a_standing_adapter.mjs');loadedModules.add('/tests/fixtures/j13a_standing_adapter.mjs');}
    else if(id==='chess'){module=await import('./chess-game.js');loadedModules.add('/js/act3d/chess-game.js');}
    else {module=await import('./xq-game.js');module.bindLife(ctx);loadedModules.add('/js/act3d/xq-game.js');loadedModules.add('/js/act3d/xq-pieces.js');}
    if(dead||ticket!==gameTicket)return;
    if(module.available===false){hud.available(false);hud.status(copy('unavailable',lang));return;}
    if(game?.id==='chess')host.store.set('host-session:'+table.id+':chess',game.snapshot());
    sound.stop();fx.stop();input.clear();game?.dispose();game=null;started=false;snapshotRef=null;hud.clearResult();machine.transition('loading');
    if(id==='chess'||id==='fixture')seatIndex=0;
    try{const next=validateAdapter(await module.createGame(host,{tableId:table.id,seat:seatIndex,online}));if(dead||ticket!==gameTicket){next.dispose();return;}game=next;boardAO.gameChanged(game.id);board.bind(game);orient();updateLayout();hud.gameChanged(game,room.chessAllowed);machine.transition('choosing');started=await game.resume();if(started&&!game.snapshot().result)machine.transition('playing');
      ctx.life.boards.set('lastGame',id==='fixture'?'xiangqi':id);refresh();hud.status(started?'':copy('help',lang));if(game.grid.surface==='fold')sound.play('fold');
    }catch(error){hud.status(error.message==='board_api_version'?copy('unavailable',lang):error.message);if(id==='chess')hud.available(false);throw error;}
  }
  async function start(){if(!game||dead)return;sound.stop();sound.unlock();hud.clearResult();input.clear();machine.transition('choosing');hud.busy(true);try{await startAfterEffects(game,fx,()=>!dead);if(dead)return;started=game.started??true;if(game.id==='xiangqi'&&ctx.life.states.get(table.id)?.seat>=0)seatIndex=ctx.life.states.get(table.id).seat;if(started&&!game.snapshot().result){machine.transition('playing');document.dispatchEvent(new CustomEvent('hp3d:experience-complete',{detail:{source:table.id}}));}orient();refresh();hud.status('');}catch(e){host.error(e.message);}finally{if(!dead)hud.busy(false);}}
  async function option(key,value){if(!game)return;if(key==='labels')value=game.labelMode==='han'?'viet':'han';game.setOption(key,value);orient();refresh();}
  const requestLeave=createLeaveFlow({liveXiangqi:()=>game?.id==='xiangqi'&&game.started&&!game.snapshot().result,confirm:()=>hud.confirmLeave(),leave:async()=>{const r=await(game?.leave?game.leave():ctx.life.command(table.point,'leave'));if(!r?.ok)host.error(r?.error||'network');return r;},end:reason=>machine.end(reason)});
  hud=createBoardHUD({lang,isTouch,onLeave:requestLeave,onStart:start,onGame:id=>{void changeGame(id).catch(()=>{});},onOption:option,onFallback:()=>ctx.life.open(table.id),onResign:()=>game?.resign(),onTyped:text=>{const m=game?.parseTyped?.(text);if(m)void input.play(m.from,m.to);else hud.status(copy('illegal',lang));},onDraw:async()=>{if(game?.offerDraw){const r=await game.offerDraw();if(!r.accepted)hud.status(copy('drawDeclined',lang));}},project});
  fx=createChessFX({board,camera,tier,lang,sound,hud,reducedMotion});
  host=createBoardHost({tier,lang,isTouch,reducedMotion,maxAnisotropy:Math.min(16,ctx.renderer?.capabilities?.getMaxAnisotropy?.()||1),now:activityNow,life:ctx.life,board,fx,hud,sound,machine,getGame:()=>game,alive:()=>!dead,changed:refresh});
  input=createBoardInput(()=>game,{select:cell=>board.select(cell),marks:refresh,illegal:cell=>{board.wiggle(cell);hud.status(copy('illegal',lang));},changed:refresh});
  // @frame
  function cameraFrame(){
    if(dead||!framing)return;
    const t=performance.now(),u=reducedMotion()?1:ease('lift',(t-enterAt)/800),sign=seatIndex===1?-1:1;
    target.set(table.x,board.surfaceY,table.z);targetPosition.set(table.x,board.surfaceY+Math.sin(framing.pitch)*framing.distance,table.z+sign*Math.cos(framing.pitch)*framing.distance);
    matrix.lookAt(targetPosition,target,up);targetQuaternion.setFromRotationMatrix(matrix);
    camera.position.lerpVectors(startPosition,targetPosition,u);camera.quaternion.slerpQuaternions(startQuaternion,targetQuaternion,u);
    const fov=baseFov+(framing.fov-baseFov)*u,offsetX=framing.offsetX*u,offsetY=framing.offsetY*u;let changed=false;
    if(Math.abs(camera.fov-fov)>.00001){camera.fov=fov;changed=true;}
    if(offsetX!==lastOffsetX||offsetY!==lastOffsetY||viewW!==lastViewW||viewH!==lastViewH){camera.setViewOffset(viewW,viewH,offsetX,offsetY,viewW,viewH);lastOffsetX=offsetX;lastOffsetY=offsetY;lastViewW=viewW;lastViewH=viewH;}else if(changed)camera.updateProjectionMatrix();
    camera.updateMatrixWorld();visibility.step(t);cameraDirty=false;
  }
  function pick(x,y){
    if(!game)return -1;ndc.set(x/viewW*2-1,1-y/viewH*2);raycaster.setFromCamera(ndc,camera);origin.copy(raycaster.ray.origin);board.boardGroup.worldToLocal(origin);board.boardGroup.getWorldQuaternion(inverse).invert();direction.copy(raycaster.ray.direction).applyQuaternion(inverse);pickPlane(game.grid,origin,direction,0,hit);if(hit.cell<0)return -1;
    const p=project(hit.cell),sx=p.x,sy=p.y;board.point(hit.cell,projectedPitch);projectedPitch.x+=game.grid.pitchM;board.boardGroup.localToWorld(projectedPitch);projectedPitch.project(camera);const pitch=Math.hypot((projectedPitch.x+1)*viewW/2-sx,(1-projectedPitch.y)*viewH/2-sy);
    return acceptsPick(x-sx,y-sy,pitch)?hit.cell:-1;
  }
  let pointer=-1,pointerX=0,pointerY=0,moved=false;
  function pointerEvent(e){
    if(dead||machine.state==='hidden'||machine.state==='paused')return;
    if(e.type==='pointerdown'&&hud.outside(e.target)){if(e.target===ctx.renderer.domElement){e.stopPropagation();e.preventDefault();}return;}
    if(e.target!==ctx.renderer.domElement&&e.pointerId!==pointer)return;
    e.stopPropagation();if(e.cancelable)e.preventDefault();
    if(e.type==='pointerdown'){if(pointer>=0)return;pointer=e.pointerId;pointerX=e.clientX;pointerY=e.clientY;moved=false;}
    else if(e.pointerId===pointer){if(Math.hypot(e.clientX-pointerX,e.clientY-pointerY)>8)moved=true;if(e.type==='pointerup'||e.type==='pointercancel'){const tap=e.type==='pointerup'&&!moved;pointer=-1;if(tap)void input.tap(pick(e.clientX,e.clientY));}}
  }
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])listen(window,type,pointerEvent,{capture:true,passive:false});
  listen(window,'wheel',e=>{if(e.target===ctx.renderer.domElement&&machine.state!=='hidden'&&machine.state!=='paused'){e.preventDefault();e.stopPropagation();}},{capture:true,passive:false});
  listen(window,'keydown',e=>{
    if(dead||machine.state==='hidden'||machine.state==='paused')return;
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!hud.escape())void requestLeave();return;}
    if(e.target.matches?.('input,textarea,select'))return;
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(e.key)&&!e.target.closest?.('button')){
      e.preventDefault();e.stopPropagation();if(!game)return;
      if(e.key==='Enter'||e.key===' '){if(focusCell>=0)void input.tap(focusCell);return;}
      const fr=game.grid.toFR(focusCell>=0?focusCell:game.grid.fromFR(Math.floor(game.grid.files/2),0)),flip=game.nearSide==='black'||game.nearSide==='dark'?-1:1;
      if(e.key==='ArrowLeft')fr[0]-=flip;if(e.key==='ArrowRight')fr[0]+=flip;if(e.key==='ArrowUp')fr[1]+=flip;if(e.key==='ArrowDown')fr[1]-=flip;
      focusCell=game.grid.fromFR(Math.max(0,Math.min(game.grid.files-1,fr[0])),Math.max(0,Math.min(game.grid.ranks-1,fr[1])));refresh();
    }
  },true);
  listen(window,'resize',updateLayout);
  listen(document,'hp3d:phone-open',()=>{machine.phone(true);hud.hidden(true);ctx.releaseKeys?.();});
  listen(document,'hp3d:phone-close',()=>{machine.phone(false);hud.hidden(machine.state==='paused');});
  listen(document,'hp3d:activity-open',e=>{if(e.detail?.id==='activities'&&e.detail.point===table.id){machine.overlay(true);hud.hidden(true);input.clear();}else machine.end('other-activity');});
  listen(document,'hp3d:activity-close',()=>{machine.overlay(false);hud.hidden(machine.state==='hidden');});
  listen(document,'hp3d:experience-start',e=>{if(e.detail?.source!==table.id)machine.end('other-activity');});
  mountOff=on('mount',v=>{if(v)machine.end('mount');});
  function externalState(){if(dead)return;if(ctx.pState.mounted)machine.end('mount');else if(ctx.photoMode)machine.end('photo');else if(ctx.interior?.active||ctx.home?.active)machine.end('interior');}
  const monitor=setInterval(externalState,150);
  // @frame
  function frame(){if(dead)return;externalState();if(dead||!game)return;const t=performance.now();game.tick(activityNow());if(game.snapshot()!==snapshotRef)refresh();board.setNight(NIGHT_U.value);fx.step();board.step(t,fx.active?null:fx.clock.frozen);hud.update(game,game.snapshot(),machine.phase);}
  // @frame
  function renderFrame(){if(!dead)fx.drawOverlay(ctx.renderer);}
  frameOff=on('frame',frame);cameraOff=on('camera',cameraFrame);cleanups.push(on('rendered',renderFrame));
  document.body.classList.add('board3d-seated');loading?.remove();
  function cleanup(reason){
    if(dead)return;dead=true;gameTicket++;boardAO.dispose();visibility.dispose();
    if(game?.id==='chess')try{host.store.set('host-session:'+table.id+':chess',game.snapshot());}catch{}
    fx?.dispose();sound.dispose();input?.clear();game?.dispose();board.dispose();hud?.dispose();clearInterval(monitor);frameOff?.();cameraOff?.();mountOff?.();for(const fn of cleanups)fn();
    ctx.cam.yaw=savedCam.yaw;ctx.cam.pitch=savedCam.pitch;ctx.cam.dist=savedCam.dist;camera.fov=baseFov;camera.clearViewOffset();camera.updateProjectionMatrix();
    document.body.classList.remove('board3d-seated','board3d-muted');ctx.pState.sit=false;ctx.player.sit(false);ctx.releaseKeys?.();onEnd?.(reason);
  }
  const session={apiVersion:1,end:reason=>machine.end(reason),requestLeave,poseSeat:()=>seatIndex,get active(){return !dead;},get game(){return game;},
    state(){return {apiVersion:1,state:machine.state,phase:machine.phase,tableId:table.id,seat:seatIndex,game:game?.id,orientation,selected:input.selected,snapshot:game?.snapshot(),camera:framing,baseFov};},
    play:(from,to)=>input.play(from,to),loadPosition:async data=>{fx.stop();input.clear();const ok=await game?.qaLoad?.(data);if(ok){machine.transition('choosing');machine.transition('playing');refresh();}return !!ok;},
    fx:(kind,opts={})=>{const s=game.snapshot();let value={...opts};if(kind==='capture'||kind==='move'){value.from??=s.pieces.find(p=>p.side===game.nearSide)?.cell;value.to??=s.pieces.find(p=>p.side===game.farSide)?.cell;value.pieceId??=s.pieces.find(p=>p.cell===value.from)?.id;if(kind==='capture')value.capture??={pieceId:s.pieces.find(p=>p.cell===value.to)?.id,cell:value.to};}
      else if(kind==='check')value.check??=s.check||{kingCell:s.pieces.find(p=>p.kind==='k'&&p.side===game.farSide)?.cell??4,path:[s.pieces.find(p=>p.side===game.nearSide)?.cell??81,s.pieces.find(p=>p.kind==='k'&&p.side===game.farSide)?.cell??4]};
      else {value.kingCell??={near:s.pieces.find(p=>p.kind==='k'&&p.side===game.nearSide)?.cell??85,far:s.pieces.find(p=>p.kind==='k'&&p.side===game.farSide)?.cell??4};if(!Object.hasOwn(value,'matingWord'))value.matingWord={vi:game.id==='xiangqi'?'Chiếu bí!':'Chiếu hết!',en:'Checkmate!'};}
      void fx.run(kind,value);return true;},
    freezeFx:ms=>fx.freeze(ms),project:cell=>({...project(cell)}),
    stats(){const renderer=ctx.renderer,prior=renderer.info.autoReset;renderer.info.autoReset=false;board.root.visible=true;renderer.info.reset();renderer.render(ctx.scene,camera);fx.drawOverlay(renderer);const visible={...renderer.info.render};board.root.visible=false;renderer.info.reset();renderer.render(ctx.scene,camera);const hidden={...renderer.info.render};board.root.visible=true;renderer.info.autoReset=prior;return {apiVersion:1,tier,game:game?.id,visible,hidden,calls:visible.calls-hidden.calls,triangles:visible.triangles-hidden.triangles,loadedModules:[...new Set([...loadedModules,...performance.getEntriesByType('resource').filter(r=>/\/act3d\/|\/shared\/chess_rules/.test(r.name)).map(r=>new URL(r.name).pathname)])]};},
  };
  try{await loadBoardFonts();const chess=await import('./chess-game.js');loadedModules.add('/js/act3d/chess-game.js');const allowed=chooseSeat(ctx.life.states.get(table.id),ctx.net?.economyAccountId?.(),online).chessAllowed;hud.available(chess.available!==false,!allowed);initialGame=initialGameChoice(initialGame,chess.available!==false,allowed);await changeGame(initialGame);updateLayout();frame();return session;}catch(error){machine.end('destroy');throw error;}
}
