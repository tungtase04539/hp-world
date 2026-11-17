import json from '../../../content/nq/drum.json' with {type:'json'};
import {contentTable,contentText,uiPlain} from '../../shared/ui_text.js';
import {PROP_ANCHOR} from '../../rp_props.js';
import {NQ_PLAN} from '../../lm/thptnq_plan.js';
import {drumPose,R1_SURVEY} from '../../lm/thptnq_r1_pose.js';
import {DRUM_PATTERNS,createRhythmJudge} from './drum_patterns.js';
import {createDrumUI} from './drum_ui.js';

const COPY=contentTable(json,'content/nq/drum.json');
export function createDrumStick(T,tier=1) {
  const p=[],c=[],colour=new T.Color(),put=(P,hex)=>{colour.setHex(hex);for(const a of P){p.push(...a);c.push(colour.r,colour.g,colour.b);}};
  if(tier===0){const a=.015,y0=-.60,y1=.15,V=[[-a,y0,-a],[a,y0,-a],[a,y1,-a],[-a,y1,-a],[-a,y0,a],[a,y0,a],[a,y1,a],[-a,y1,a]];for(const q of [[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]]){put(q.slice(0,3).map(i=>V[i]),0xc9a586);put([q[0],q[2],q[3]].map(i=>V[i]),0xc9a586);}}
  else{
    const n=tier>=2?5:3,profile=[[.020,0],[.015,.035],[.015,.73],[.019,.75]],v=(r,y,a)=>[Math.cos(a)*r,y-.60,Math.sin(a)*r];
    for(let k=0;k<3;k++)for(let i=0;i<n;i++){const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n,[r,y]=profile[k],[s,z]=profile[k+1],hex=k===0?0x775b46:0xc9a586;put([v(r,y,a),v(r,y,b),v(s,z,b)],hex);put([v(r,y,a),v(s,z,b),v(s,z,a)],hex);}
    for(const [r,y]of [profile[0],profile[3]])for(let i=0;i<n;i++)put([[0,y-.60,0],v(r,y,i*Math.PI*2/n),v(r,y,(i+1)*Math.PI*2/n)],y===0?0x775b46:0xc9a586);
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));geometry.setAttribute('color',new T.Float32BufferAttribute(c,3));geometry.computeVertexNormals();
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.74}),mesh=new T.Mesh(geometry,material);
  mesh.name='nq_drum_stick';mesh.castShadow=false;mesh.userData.noCull=true;mesh.userData.dyn=true;mesh.userData.triangles=p.length/9;
  return mesh;
}

export function createNqDrum({game,THREE,hooks=game.hooks,doc=globalThis.document,win=globalThis.window,
  parent=()=>game.scene,sfx,tasks,getCeremony=()=>({}),lang=()=> 'vi',storage,
  now=()=>performance.now(),claim=game.input?.claimContextActions,plan=NQ_PLAN,uiFactory=createDrumUI}={}) {
  const pose=drumPose(plan),groundY=(plan.Y0??NQ_PLAN.Y0)+pose.floorY;
  const stick=THREE?createDrumStick(THREE,game.tier??1):null,removers=[];
  const palm=THREE?new THREE.Vector3():null,tip=THREE?new THREE.Vector3():null,up=THREE?new THREE.Vector3(0,1,0):null,turn=THREE?new THREE.Quaternion():null;
  const hold={right:[-.22,1.25,.30],grip:1};
  let state='idle',dead=false,lease=null,pattern=null,judge=null,origin=0,hitAt=-Infinity,savedProp=null,attached=false,lastHit=null,holding=false;
  const text=key=>uiPlain(contentText(COPY,key,lang()));
  const toast=key=>ui.toast?.(key);
  const locked=()=>['gather','flag'].includes(getCeremony()?.phase);
  const distance=p=>Math.hypot(p.x-pose.standPoint.x,p.z-pose.standPoint.z);
  const outside=()=>!game.interior?.active&&!game.pState.mounted&&!game.pState.ride&&!doc?.hidden;
  const onFloor=p=>Number.isFinite(p?.y)&&Math.abs(p.y-groundY)<=.6;
  function facing(p){const yaw=game.pState.yaw??game.player?.group?.rotation?.y;if(!Number.isFinite(yaw))return false;const angle=Math.atan2(pose.centre.x-p.x,pose.centre.z-p.z)-yaw;return Math.cos(angle)>=.5-1e-9;}
  function eligible(p=game.pState.pos){return outside()&&onFloor(p)&&distance(p)<=1.2+1e-9&&facing(p);}
  function rest(){
    if(holding){holding=false;game.player?.setHold?.(null);}
    if(stick){const root=typeof parent==='function'?parent():parent;if(root?.add){root.add(stick);attached=true;const a=pose.stick.foot,b=pose.stick.top,v=new THREE.Vector3(b.x-a.x,b.y-a.y,b.z-a.z).normalize();stick.position.set(a.x+v.x*.60,(plan.Y0??NQ_PLAN.Y0)+a.y+v.y*.60,a.z+v.z*.60);stick.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v);}}
    if(savedProp!==null){const old=savedProp;savedProp=null;game.player?.setProp?.(old);}
  }
  function pickup(){
    if(!attached)rest();
    const rig=game.player;
    if(savedProp===null&&typeof rig?.propId==='function'){savedProp=rig.propId();if(savedProp)rig.setProp?.(0);}
    holding=true;placeStick();
  }
  function placeStick(){
    if(!stick||!holding)return;
    const rig=game.player,dt=now()-hitAt,amount=win?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?.valueOf()? .16:.65;
    const swing=dt<0||dt>=250?0:amount*(dt<=90?dt/90:1-(dt-90)/160);
    hold.right[1]=1.25-swing*.10;rig?.setHold?.(hold);
    if(!rig?.palmWorld?.('R',palm)){
      if(!rig?.foreR?.localToWorld)return;
      rig.foreR.localToWorld(palm.set(...PROP_ANCHOR.foreR));
    }
    // Keep the prop outside the procedural subtree hidden by N1. Convert the
    // world-space grip and swing direction into worldRoot's local coordinates.
    tip.set(0,Math.sin(-.4+swing),-Math.cos(-.4+swing));
    if(rig.group?.getWorldQuaternion)tip.applyQuaternion(rig.group.getWorldQuaternion(turn));
    else tip.applyAxisAngle(up,game.pState.yaw??0);
    tip.add(palm);stick.parent?.worldToLocal(palm);stick.parent?.worldToLocal(tip);
    stick.position.copy(palm);stick.quaternion.setFromUnitVectors(up,tip.sub(palm).normalize());
  }
  function release(){const off=lease;lease=null;try{off?.();}finally{rest();}}
  function take(){
    if(lease)return true;
    try{if(typeof claim!=='function')throw Error('input_context_unavailable');lease=claim({C1:()=>{},C2:()=>strike('mat')});return true;}
    catch{toast('busy');return false;}
  }
  function stop(reason='aborted'){
    if(state==='idle')return false;
    const scored=state==='result',wasPlaying=state==='playing'||state==='countdown';state='idle';release();ui.close();
    pattern=null;judge=null;lastHit=null;
    if(!scored&&wasPlaying&&reason)toast(reason);return true;
  }
  function open(){
    if(dead||state!=='idle'||!eligible())return false;
    if(locked()){toast('locked');return false;}
    if(!take())return false;
    sfx?.prepareDrum?.();state='menu';pickup();const p=game.pState.pos,yaw=Math.atan2(pose.centre.x-p.x,pose.centre.z-p.z);
    if(game.place)game.place(p.x,p.z,yaw);else if(Number.isFinite(game.pState.yaw))game.pState.yaw=yaw;
    ui.menu();return true;
  }
  function choose(id){
    if(dead||!['menu','result'].includes(state)||!DRUM_PATTERNS[id])return false;
    if(state==='result'){
      if(!outside()||!onFloor(game.pState.pos)||distance(game.pState.pos)>2.5){stop(null);toast('aborted');return false;}
    }else if(!eligible())return false;
    if(locked()){stop('ceremonyAbort');return false;}
    if(!take())return false;
    pickup();pattern=DRUM_PATTERNS[id];judge=createRhythmJudge(pattern);origin=now()+3000;hitAt=-Infinity;state='countdown';ui.session(pattern);tick();return true;
  }
  function strike(surface,stamp){
    if(dead||!['countdown','playing'].includes(state)||!outside()||!onFloor(game.pState.pos)||distance(game.pState.pos)>2.5||locked())return false;
    const at=now(),inputAt=Number.isFinite(stamp)&&Math.abs(stamp-at)<60000?stamp:at;
    // Sound starts on the input edge, independently of the judge or lane.
    const sounded=sfx?.play?.(surface==='mat'?'drum_tung':'drum_cac',{vel:1})??false;hitAt=at;
    const row=state==='playing'?judge.hit({surface,t:(inputAt-origin)/1000}):null;
    lastHit={surface,inputAt,requestedAt:at,sounded,audio:sfx?.lastDrumHit?.()??null,judgement:row};ui.hit(row);return row??true;
  }
  const ui=uiFactory({doc,lang,storage,onChoose:choose,onClose:()=>stop(),onAgain:choose,onHit:strike});
  function tick(){
    if(dead)return;
    if(!attached)rest();
    if(state==='idle')return;
    if(locked()){stop('ceremonyAbort');return;}
    if(!outside()||!onFloor(game.pState.pos)||distance(game.pState.pos)>2.5){stop();return;}
    placeStick();
    const t=(now()-origin)/1000;
    if(state==='countdown'&&t>=0)state='playing';
    if(state==='playing'){
      const missed=judge.advance(t);if(missed.length)ui.hit(missed.at(-1));
      if(t>pattern.duration+.110000001){const result=judge.finish();state='result';release();tasks?.drumDone?.({pattern:pattern.id,accuracy:result.accuracy});ui.result(pattern,result);return;}
    }
    if(state==='countdown'||state==='playing'){
      ui.update({state,t,result:judge.result()});
    }
  }
  function key(event){
    if(state==='idle'||dead)return;
    if(event.code==='Escape'){event.preventDefault?.();event.stopImmediatePropagation?.();stop();return;}
    if(state==='result')return;
    if(event.repeat||event.target?.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(event.target?.tagName))return;
    if(state==='menu'){
      if(['Enter','Space'].includes(event.code)&&event.target?.tagName==='BUTTON'&&event.target.closest?.('.nqDrum')){
        event.preventDefault?.();event.stopImmediatePropagation?.();event.target.click();
      }
      return;
    }
    const surface=['KeyJ','Space'].includes(event.code)?'mat':['KeyF','KeyK'].includes(event.code)?'tang':null;
    if(surface){event.preventDefault?.();event.stopImmediatePropagation?.();strike(surface,event.timeStamp);}
  }
  const visibility=()=>{if(doc.hidden)stop();};
  doc?.addEventListener?.('keydown',key,true);doc?.addEventListener?.('visibilitychange',visibility);
  removers.push(()=>doc?.removeEventListener?.('keydown',key,true),()=>doc?.removeEventListener?.('visibilitychange',visibility));
  const provider=p=>dead||state!=='idle'||!eligible(p)?[]:[{kind:'nq:drum',label:'<b>E</b> — '+text(locked()?'locked':'prompt'),d:Math.max(0,distance(p)-.05),run:open}];
  if(hooks?.addInteraction)removers.push(hooks.addInteraction(provider));
  if(hooks?.on)removers.push(hooks.on('frame',tick));
  function dispose(){if(dead)return;stop(null);dead=true;for(const off of removers.splice(0))off?.();ui.dispose();rest();stick?.removeFromParent();stick?.geometry.dispose();stick?.material.dispose();}
  return Object.freeze({open,choose,strike,tick,stop,dispose,provider,pose,stick,
    snapshot:()=>({state,pattern:pattern?.id??null,t:(now()-origin)/1000,result:judge?.result()??null,leased:!!lease,lastHit})});
}
