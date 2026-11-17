import * as THREE from 'three';
import EXTRA from '../../../content/match4v4/penalty_extra.json' with {type:'json'};
import { contentTable, contentText, uiFormat, setUiText } from '../../shared/ui_text.js';
import { PK, autoOrder, validOrder, packOrder, packAim, needleAt, ringDelta, unpackPenalty, ballAt } from '../../shared/match4v4/penalty.js';
import { M4_IN as I, M4_EV as E } from '../../shared/match4v4/consts.js';
import { fromLo32 } from '../../shared/match4v4/wire.js';
import { PENALTY, CAMERAS, FIELD } from '../../shared/match4v4/field.js';
import { on } from '../../gamehooks.js';
import { makeHumanoid } from '../../character.js';
import { createPitchGoals, penaltyWorld } from '../pitch_goals.js';

const extra=contentTable(EXTRA,'content/match4v4/penalty_extra.json');
const installs=new WeakMap(),stack=[];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const replayAt=1.25,celebrateAt=1.1;
const animationSeconds=(kick,now)=>{if(!kick)return -1;const elapsed=now-kick.at,cut=replayAt*1000;return (elapsed>=cut?elapsed-cut:elapsed)/1000;};
const lang=()=>globalThis.document?.documentElement?.lang==='en'?'en':'vi';
export function penaltyCaption(node,key,language='vi') {
  setUiText(node,contentText(extra,['strings',key],language));
}

// All poses are solved from the revealed clock, including a backwards seek.
export function penaltyPose(start,snapshot,seat,kick,now) {
  const f=PENALTY[start.slot],side=f.side,yaw=FIELD.th+side*Math.PI/2;
  if(!snapshot||snapshot.phase===PK.phase.ORDER){
    const p=seat===0?f.kicker:seat===4?f.keeper:f.waiting[(seat>>2)*3+seat%4-1];
    return {...p,y:2,yaw,sit:false};
  }
  const elapsed=animationSeconds(kick,now);
  if(seat===snapshot.kicker){
    const run=elapsed<0?0:clamp(elapsed/.30,0,1),p=penaltyWorld(start.slot,{x:0,y:0,z:PK.spot+.8*(1-run)});
    return {...p,yaw,sit:false};
  }
  if(seat===snapshot.keeper){
    const recover=clamp((elapsed-celebrateAt)/.25,0,1),fraction=(elapsed<0?0:clamp((elapsed-.18)/.58,0,1))*(1-recover),smooth=fraction*fraction*(3-2*fraction),box=kick?.box??4;
    const x=((box%3)-1)*1.75*smooth,row=Math.floor(box/3),lift=(row-1)*.32*smooth+Math.sin(Math.PI*fraction)*.28;
    const p=penaltyWorld(start.slot,{x,y:Math.max(-.12,lift),z:.2});
    return {...p,yaw:yaw+Math.PI,sit:false,roll:-(box%3-1)*.85*smooth};
  }
  const waiting=Array.from({length:8},(_,i)=>i).filter(i=>i!==snapshot.kicker&&i!==snapshot.keeper).indexOf(seat),p=f.waiting[waiting];
  return {x:p.x,y:2,z:p.z,yaw,sit:false};
}
function poseRig(rig,role,kick,seconds,seat,team) {
  if(!rig)return;
  for(const name of ['torso','armL','armR','foreL','foreR','legL','legR','shinL','shinR'])if(rig[name])rig[name].rotation.set(0,0,0);
  if(kick&&seconds>celebrateAt){
    const cheer=(kick.points>0?team:1-team)===(seat>>2);
    if(rig.armL)rig.armL.rotation.x=cheer?-2.6:.45;if(rig.armR)rig.armR.rotation.x=cheer?-2.6:.45;
    if(rig.torso)rig.torso.rotation.x=cheer?-.08:.2;
  }else if(role==='kicker'){
    const run=seconds>=0&&seconds<.30?Math.sin(seconds*36):0,kickAngle=seconds>=.22&&seconds<.65?Math.sin((seconds-.22)/.43*Math.PI):0;
    if(rig.legL)rig.legL.rotation.x=run*.6;if(rig.legR)rig.legR.rotation.x=-run*.6-kickAngle*1.05;
    if(rig.shinR)rig.shinR.rotation.x=kickAngle*.7;if(rig.torso)rig.torso.rotation.x=-.12;
    if(rig.armL)rig.armL.rotation.z=.3;if(rig.armR)rig.armR.rotation.z=-.3;
  }else if(role==='keeper'){
    const f=seconds>=0?clamp((seconds-.18)/.58,0,1):0;
    if(rig.armL)rig.armL.rotation.z=.75+f*.7;if(rig.armR)rig.armR.rotation.z=-.75-f*.7;
    if(rig.legL)rig.legL.rotation.z=.18;if(rig.legR)rig.legR.rotation.z=-.18;
  }
}
function createActors(scene,tier) {
  const rigs=[0,1].map(()=>makeHumanoid({shirt:0x96a3ab,shorts:0x34455b}));
  for(const r of rigs){r.blob.visible=false;r.group.visible=false;scene.add(r.group);}
  const source=rigs[0],material=new THREE.MeshLambertMaterial({vertexColors:true}),dummy=new THREE.Object3D(),colour=new THREE.Color(),v=new THREE.Vector3();
  // Bake the three shared waiting poses once. Instancing keeps celebration
  // cost bounded without eight per-frame skeleton/vertex updates on phones.
  const waiting=['neutral','cheer','console'].map((name,index)=>{
    poseRig(source,'waiting',index?{points:1}:null,2,index===2?4:0,0);source.group.updateMatrixWorld(true);source.mesh.skeleton.update();
    const geometry=source.mesh.geometry.clone(),position=geometry.attributes.position;
    for(let i=0;i<position.count;i++){v.fromBufferAttribute(position,i);source.mesh.applyBoneTransform(i,v);position.setXYZ(i,v.x,v.y,v.z);}geometry.computeVertexNormals();geometry.computeBoundingSphere();
    const mesh=new THREE.InstancedMesh(geometry,material,8);mesh.name='m4-penalty-waiting-'+name;mesh.frustumCulled=false;mesh.count=0;scene.add(mesh);return mesh;
  });
  poseRig(source,'waiting',null,0,0,0);let disposed=false;
  return {frame(start,s,kick,now,mask){
    if(disposed||!s)return;for(const mesh of waiting)mesh.count=0;let active=0;const seconds=animationSeconds(kick,now),celebrating=kick&&seconds>celebrateAt;
    for(let seat=0;seat<8;seat++)if(mask&(1<<seat)){
      const p=penaltyPose(start,s,seat,kick,now),role=seat===s.kicker?'kicker':seat===s.keeper?'keeper':'waiting';
      if(role!=='waiting'&&active<2){const rig=rigs[active++];rig.group.visible=true;rig.group.position.set(p.x,p.y,p.z);rig.group.rotation.set(0,p.yaw,p.roll||0);poseRig(rig,role,kick,seconds,seat,s.team);}
      else{const cheer=celebrating&&(kick.points>0?s.team:1-s.team)===(seat>>2),mesh=waiting[celebrating?(cheer?1:2):0];
        dummy.position.set(p.x,p.y+(cheer?.04*Math.sin((seconds-celebrateAt)*12):0),p.z);dummy.rotation.set(0,p.yaw,0);dummy.scale.setScalar(.96);dummy.updateMatrix();mesh.setMatrixAt(mesh.count,dummy.matrix);mesh.setColorAt(mesh.count++,colour.setHex(seat<4?0xcc6770:0x608cce));}
    }for(let i=active;i<2;i++)rigs[i].group.visible=false;for(const mesh of waiting){mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
  },stats:()=>({tier,calls:waiting.filter(mesh=>mesh.count>0).length+rigs.filter(r=>r.group.visible).length,waiting:waiting.reduce((n,mesh)=>n+mesh.count,0)}),
  dispose(){if(disposed)return;disposed=true;for(const mesh of waiting){scene.remove(mesh);mesh.dispose();mesh.geometry.dispose();}material.dispose();for(const r of rigs){scene.remove(r.group);r.mesh.geometry.dispose();r.mesh.skeleton.dispose();r.blob.geometry.dispose();r.blob.material.dispose();r.disposeHelmet?.();}}};
}
export default {
  id:'penalty',modeId:2,
  install(env){
    if(!env.penalty||!env.scene)return {participant:()=>null};
    const old=installs.get(env.scene);if(old){old.refs++;stack.push(old);return old.binding;}
    const entry={refs:1,furniture:createPitchGoals(env),scene:env.scene};
    entry.binding={participant:(_start,seat,instance)=>instance?.participant?.(seat)??null};
    installs.set(env.scene,entry);stack.push(entry);return entry.binding;
  },
  uninstall(){const e=stack.pop();if(e&&--e.refs===0){e.furniture.dispose();installs.delete(e.scene);}},
  create(env,start){
    const {match}=env,seat=start.mySeat??-1,team=seat<0?0:seat>>2,scene=env.scene,doc=env.ctx?.renderer?.domElement?.ownerDocument||globalThis.document;
    let entry=scene?installs.get(scene):null,s=null,kick=null,disposed=false,ax=0,ay=450,localShot=false,localDive=false,localGuess=false,localGold=false,popup=null,popupUntil=0,
      proxyMask=0,root=null,caption=null,pad=null,power=null,powerCtx=null,shotButton=null,goldButton=null,goldLabel=null,orderPanel=null,orderStatus=null,orderSent=false,lastRole='',selects=[],boxButtons=[];
    const hud={mode:'penalty',r:0,b:0,remaining:20,timeKey:'pk.timer',statusKey:'pk.order.mate',vars:{s:20,n:1},popup:null,controls:[]};
    const actors=scene?createActors(scene,env.tier??1):null,aimVector=new THREE.Vector3(),cameraEye=new THREE.Vector3(),cameraTarget=new THREE.Vector3(),desiredEye=new THREE.Vector3(),desiredTarget=new THREE.Vector3();
    let cameraReady=false,earlyAt=0,focusedTags=null,tagsWereVisible=false;
    const send=(kind,a,event,b=s?.turn??0)=>!disposed&&seat>=0&&!!match.send(kind,a,b,event);
    const role=()=>!s?'none':s.phase===PK.phase.ORDER?'order':seat===s.kicker?'kicker':seat===s.keeper?'keeper':'waiting';
    function element(tag,parent,style){const n=doc.createElement(tag);if(style)n.style.cssText=style;parent?.append(n);return n;}
    function button(parent,text,handler){const b=element('button',parent,'min-width:56px;min-height:48px;border:1px solid #8aa3b9;border-radius:8px;color:#f6fafc;background:#284d69;font:inherit;padding:8px;touch-action:manipulation;');b.type='button';setUiText(b,text);b.addEventListener('click',handler);return b;}
    if(doc?.body?.append&&env.content){
      root=element('section',doc.body,'position:fixed;z-index:44;left:50%;transform:translateX(-50%);bottom:max(78px,env(safe-area-inset-bottom));width:min(460px,94vw);box-sizing:border-box;padding:10px;border-radius:14px;background:#102b40ee;color:#f4f7f9;font:600 15px "Be Vietnam Pro",sans-serif;pointer-events:auto;');root.className='m4-penalty-panel';
      caption=element('div',root,'min-height:24px;text-align:center;margin-bottom:6px;');
      orderPanel=element('div',root);const defaults=autoOrder(start.netIds?.map((id,i)=>id&&!(start.npcMask&(1<<i)))||[],team);
      for(const key of ['shootOrder','keepOrder']){const title=element('div',orderPanel,'margin:5px 0;');setUiText(title,contentText(extra,['strings',key],lang()));const row=element('div',orderPanel,'display:grid;grid-template-columns:repeat(5,1fr);gap:4px;'),items=[];
        for(let i=0;i<5;i++){const select=element('select',row,'width:100%;min-height:44px;font:inherit;color:#fff;background:#24475e;border:1px solid #8aa3b9;border-radius:5px;');
          for(let j=0;j<4;j++){const option=element('option',select);option.value=''+j;setUiText(option,uiFormat(contentText(extra,['strings','seat'],lang()),{n:j+1}));}select.value=''+defaults[i];items.push(select);
        }selects.push(items);
      }
      orderStatus=element('div',orderPanel,'min-height:22px;margin:6px 0;');button(orderPanel,contentText(extra,['strings','confirm'],lang()),e=>input('order',e));
      pad=element('div',root,'position:relative;width:100%;height:132px;border:2px solid #e7efdf;border-radius:3px;background:#3a775f66;touch-action:none;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);');pad.className='m4-penalty-grid';
      for(const box of [6,7,8,3,4,5,0,1,2]){const b=element('button',pad,'min-height:44px;border:1px solid #d4e5df88;color:#edf4ed;background:transparent;font:600 16px sans-serif;touch-action:none;');b.type='button';setUiText(b,uiFormat(contentText(extra,['strings','box'],lang()),{n:box+1}));b.addEventListener('pointerdown',e=>{if(role()==='keeper'||role()==='waiting'){e.preventDefault();input(role()==='keeper'?'dive':'guess',e,box);}});boxButtons.push(b);}
      pad.addEventListener('pointermove',e=>{if(role()==='kicker'&&(e.pointerType==='mouse'||e.buttons))aimFromPad(e);});
      pad.addEventListener('pointerdown',e=>{if(role()==='kicker'){e.preventDefault();pad.setPointerCapture?.(e.pointerId);aimFromPad(e);if(e.pointerType==='mouse')input('shot',e);}});
      power=element('canvas',root,'display:block;width:100%;height:32px;margin:7px 0;pointer-events:none;');power.width=440;power.height=32;powerCtx=power.getContext('2d');
      const actions=element('div',root,'display:flex;gap:8px;justify-content:center;');shotButton=button(actions,contentText(extra,['strings','shoot'],lang()),e=>input('shot',e));goldButton=button(actions,contentText(env.content.hud,['strings','pk.gold.can'],lang()),e=>input('gold',e));
      const star=element('span',null,'display:inline-block;width:16px;height:16px;margin-right:6px;vertical-align:middle;background:#f9d46a;clip-path:polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 94%,50% 72%,21% 94%,32% 57%,2% 35%,39% 35%);');star.setAttribute('aria-hidden','true');goldLabel=element('span');goldButton.replaceChildren(star,goldLabel);
    }
    function aimFromPad(e){const r=pad.getBoundingClientRect();ax=clamp(Math.round((e.clientX-r.left)/r.width*2000-1000),-1000,1000);ay=clamp(Math.round((1-(e.clientY-r.top)/r.height)*1000),0,1000);}
    function aimFromScene(e){
      if(disposed||role()!=='kicker'||s?.phase!==PK.phase.CHOOSE||localShot||!env.camera)return;
      const canvas=env.ctx?.renderer?.domElement;if(!canvas)return;const r=canvas.getBoundingClientRect();
      aimVector.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1,.5).unproject(env.camera);
      const origin=env.camera.position,dir=aimVector.sub(origin).normalize(),f=PENALTY[start.slot],C=Math.cos(FIELD.th),S=Math.sin(FIELD.th);
      const denominator=C*dir.x-S*dir.z;if(Math.abs(denominator)<1e-5)return;
      const distance=(f.goal.u-C*(origin.x-FIELD.x)+S*(origin.z-FIELD.z))/denominator;if(distance<=0)return;
      const x=origin.x+dir.x*distance,z=origin.z+dir.z*distance,d=S*(x-FIELD.x)+C*(z-FIELD.z);
      ax=clamp(Math.round(-f.side*d/(PK.width*.65)*1000),-1000,1000);ay=clamp(Math.round((origin.y+dir.y*distance-2)/(PK.height*1.15)*1000),0,1000);
    }
    const canvas=env.ctx?.renderer?.domElement;
    const pointerMove=e=>{if(e.pointerType==='mouse'||e.buttons)aimFromScene(e);};
    const pointerDown=e=>{if(role()==='kicker'&&s?.phase===PK.phase.CHOOSE&&!localShot){aimFromScene(e);e.preventDefault();e.stopImmediatePropagation();if(e.pointerType==='mouse')input('shot',e);}};
    canvas?.addEventListener('pointermove',pointerMove,true);canvas?.addEventListener('pointerdown',pointerDown,true);
    function input(action,event,value){
      if(disposed||seat<0||!s)return false;
      if(action==='order'&&s.phase===PK.phase.ORDER&&seat%4===0&&!orderSent&&!(s.orderLocked&(1<<team))){
        const orders=selects.length?selects.map(row=>row.map(n=>+n.value)):[autoOrder(start.netIds,team),autoOrder(start.netIds,team)];
        if(!orders.every(validOrder)){if(orderStatus)setUiText(orderStatus,contentText(extra,['strings','invalidOrder'],lang()));return false;}
        orderSent=send(I.ORDER,packOrder(orders[0]),event,packOrder(orders[1]));if(orderSent&&orderStatus)setUiText(orderStatus,contentText(extra,['strings','confirmed'],lang()));return orderSent;
      }
      if(s.phase!==PK.phase.CHOOSE)return false;
      if(action==='aim'&&role()==='kicker'&&!localShot){ax=clamp(value.ax,-1000,1000);ay=clamp(value.ay,0,1000);return true;}
      if(action==='shot'&&role()==='kicker'&&!localShot&&!(s.locked&1)){localShot=send(I.SHOT,packAim(ax,ay),event);return localShot;}
      if(action==='dive'&&role()==='keeper'&&!localDive&&!(s.locked&2)){if(!Number.isInteger(value)||value<0||value>8)return false;localDive=send(I.DIVE,value,event);return localDive;}
      if(action==='guess'&&role()==='waiting'&&!localGuess){localGuess=send(I.GUESS,value,event);return localGuess;}
      if(action==='gold'&&role()==='kicker'&&!localShot&&!localGold&&!s.gold&&!(s.goldUsed&(1<<team))&&!s.sudden){localGold=send(I.GOLD,0,event);return localGold;}
      return false;
    }
    function focusTags(){
      // The renderer deliberately exposes its tag mesh. A close tag can fill
      // the phone goal view; suppress that draw only while this camera owns it.
      // Bodies, names, blocks and renderer pose buffers are untouched.
      const tags=env.ctx?.net?.ra?.()?.tags?.mesh;
      if(tags&&!focusedTags){focusedTags=tags;tagsWereVisible=tags.visible;}
      if(focusedTags)focusedTags.visible=false;
    }
    const offCamera=seat>=0&&env.camera?on('camera',camera=>{if(!disposed&&s&&cameraReady){
      focusTags();
      camera.position.copy(cameraEye);camera.lookAt(cameraTarget);camera.updateMatrixWorld(true);
    }}):()=>{};
    function frame(dt,now){
      if(disposed||!s)return;
      entry=scene?installs.get(scene):null;
      const turnStart=fromLo32(s.turnStartLo32,now),end=fromLo32(s.turnEndLo32,now),r=role(),seconds=animationSeconds(kick,now);
      const pair=Math.floor(Math.max(0,s.turn)/2)+1;
      hud.remaining=Math.max(0,Math.ceil((end-now)/1000));hud.vars={s:hud.remaining,n:pair};hud.r=s.scoreR;hud.b=s.scoreB;
      const locked=r==='kicker'&&(localShot||s.locked&1)||r==='keeper'&&(localDive||s.locked&2);
      const touch=typeof env.ctx?.isTouch==='function'?env.ctx.isTouch():env.isTouch;
      hud.statusKey=s.gold||localGold?'pk.gold.on':locked?'pk.locked':s.phase===PK.phase.ORDER?'pk.order.mate':r==='kicker'?(touch?'pk.shoot.touch':'pk.shoot'):r==='keeper'?'pk.keep':'pk.wait';
      hud.popup=now<popupUntil?(earlyAt&&now>=earlyAt?'pk.early':popup):null;
      if(root){
        const order=s.phase===PK.phase.ORDER,cap=seat%4===0&&seat>=0;
        orderPanel.hidden=!order||!cap;pad.hidden=order||s.phase!==PK.phase.CHOOSE;power.hidden=order||s.phase!==PK.phase.CHOOSE||r==='waiting';
        pad.style.display=pad.hidden?'none':'grid';power.style.display=power.hidden?'none':'block';
        if(r!=='kicker')pad.style.backgroundImage='none';
        shotButton.hidden=r!=='kicker'||order;goldButton.hidden=r!=='kicker'||order;shotButton.disabled=!!locked;goldButton.disabled=!!locked||!!(s.goldUsed&(1<<team))||!!s.sudden||localGold;
        setUiText(goldLabel,contentText(env.content.hud,['strings',touch?'pk.gold.can.touch':'pk.gold.can'],lang()));
        for(const b of boxButtons){b.style.pointerEvents=r==='kicker'?'none':'auto';b.disabled=!!locked||localGuess;}
        if(order)setUiText(caption,cap?uiFormat(contentText(env.content.hud,['strings','pk.order'],lang()),{s:hud.remaining}):contentText(env.content.hud,['strings','pk.order.mate'],lang()));
        else if(s.phase===PK.phase.REVEAL&&kick?.outcome===PK.outcome.BAR)setUiText(caption,contentText(extra,['strings','bar'],lang()));
        else if(s.phase===PK.phase.REVEAL&&kick?.outcome===PK.outcome.OVER)setUiText(caption,contentText(extra,['strings','over'],lang()));
        else if(s.sudden)setUiText(caption,uiFormat(contentText(extra,['strings','suddenTurn'],lang()),{n:pair-PK.kicks}));
        else setUiText(caption,uiFormat(contentText(env.content.hud,['strings','pk.turn'],lang()),{n:pair}));
        if(s.phase===PK.phase.CHOOSE&&r==='kicker'&&powerCtx){const c=powerCtx;c.clearRect(0,0,440,32);c.fillStyle='#b4554b';c.fillRect(0,5,440,22);c.fillStyle='#dfb44f';c.fillRect(440*.28,5,440*.44,22);c.fillStyle='#55b689';c.fillRect(440*.42,5,440*.16,22);c.fillStyle='#fff';c.fillRect(needleAt(now,turnStart)*436,0,4,32);
          pad.style.backgroundImage='radial-gradient(circle at '+(ax+1000)/20+'% '+(100-ay/10)+'%,#ffe797 0 4px,transparent 5px)';
        }else if(s.phase===PK.phase.CHOOSE&&r==='keeper'&&powerCtx){const c=powerCtx;c.clearRect(0,0,440,32);c.strokeStyle=Math.abs(ringDelta(now,turnStart))<=PK.onTimeMs?'#75edac':'#eed58b';c.lineWidth=3;c.beginPath();c.arc(220,16,3+Math.abs(ringDelta(now,turnStart))/500*12,0,Math.PI*2);c.stroke();}
        if(r!==lastRole){lastRole=r;root.dataset.role=r;}
      }
      if(kick&&entry){
        const flightTime=Math.max(0,seconds-.30);let p=ballAt(kick,flightTime);
        if(flightTime>kick.flight){const after=flightTime-kick.flight;
          if(kick.outcome===PK.outcome.GOAL)p={x:kick.p.x,y:Math.max(PK.radius,kick.p.y-after*1.8),z:-Math.min(1.8,after*3)};
          else if(kick.outcome===PK.outcome.POST||kick.outcome===PK.outcome.BAR)p={x:kick.p.x*(1-Math.min(.4,after*.5)),y:Math.max(PK.radius,kick.p.y-after*2),z:Math.min(3,after*4)};
          else if(kick.outcome===PK.outcome.SAVE)p={x:kick.p.x*.9,y:Math.max(PK.radius,kick.p.y-after*2),z:Math.min(1.3,after*2)};
          else p={x:kick.p.x,y:Math.max(PK.radius,kick.p.y-after*2),z:-Math.min(3,after*5)};
        }
        entry.furniture.ball(start.slot,p);entry.furniture.impact(start.slot,kick.p,kick.outcome===PK.outcome.GOAL?flightTime-kick.flight:-1);
      }else entry?.furniture.ball(start.slot,{x:0,y:PK.radius,z:PK.spot});
      actors?.frame(start,s,kick,now,start.npcMask|proxyMask);
      if(seat>=0){const p=penaltyPose(start,s,seat,kick,now);if(env.rig){poseRig(env.rig,r,kick,seconds,seat,s.team);if(env.rig.group)env.rig.group.rotation.z=p.roll||0;}
        if(kick&&(now-kick.at)/1000>=replayAt){const c=CAMERAS[start.slot].penalty.side;desiredEye.set(c.eye.x,c.eye.y,c.eye.z);const target=penaltyWorld(start.slot,{x:0,y:1.1,z:3});desiredTarget.set(target.x,target.y,target.z);}
        else{const eye=penaltyWorld(start.slot,{x:0,y:1.8,z:PK.spot+4}),target=penaltyWorld(start.slot,{x:0,y:1.15,z:0});desiredEye.set(eye.x,eye.y,eye.z);desiredTarget.set(target.x,target.y,target.z);}
        if(!cameraReady){cameraEye.copy(desiredEye);cameraTarget.copy(desiredTarget);cameraReady=true;}else{const a=1-Math.exp(-Math.min(.05,Math.max(0,dt))/.30);cameraEye.lerp(desiredEye,a);cameraTarget.lerp(desiredTarget,a);}
        // Remote tags rebuild after the camera hook and before mode frames.
        if(env.camera)focusTags();
      }
    }
    return {
      tick(vals,serverMs){const next=unpackPenalty(vals);if(s?.turn!==next.turn){localShot=localDive=localGuess=localGold=false;kick=null;earlyAt=0;}
        s=next;if(s.phase===PK.phase.ORDER)orderSent=!!(s.orderLocked&(1<<team));frame(0,serverMs);},
      event(vals){const [event,a,b]=vals,now=match.serverNow();
        if(event===PK.event.EARLY){earlyAt=now+1500;popupUntil=now+PK.revealMs;return;}
        if(event===PK.event.REVEAL){kick={turn:a,outcome:b,p:{x:vals[3]/PK.mm,y:vals[4]/PK.mm},zone:vals[5],box:vals[6],dive:fromLo32(vals[7],now),press:fromLo32(vals[8],now),gold:!!vals[9],points:vals[10],at:fromLo32(vals[13],now),flight:vals[14]/PK.mm};
          popup=b===PK.outcome.GOAL?(kick.gold?'pk.goal2':'pk.goal'):b===PK.outcome.SAVE?'pk.save':b===PK.outcome.POST?'pk.post':b===PK.outcome.OVER?'pk.bar':b===PK.outcome.WIDE?'pk.wide':null;
        }else if(event===PK.event.GOLD)popup='pk.gold.on';else if(event===PK.event.SUDDEN)popup='pk.sudden';else if(event===PK.event.EARLY)popup='pk.early';else if(event===PK.event.AUTO)popup='pk.auto';else if(event===PK.event.GUESS)popup='pk.guess.ok';
        else if(event===E.MATE_LOST)proxyMask|=1<<a;else if(event===E.MATE_BACK)proxyMask&=~(1<<a);else return;
        popupUntil=now+PK.revealMs;
      },
      key(e){if(disposed||seat<0||e.repeat||e.type==='keyup')return false;
        if(e.code==='Space')return input('shot',e);if(e.code==='KeyQ')return input('gold',e);
        const n=/^(?:Digit|Numpad)([1-9])$/.exec(e.code);return n?input(role()==='keeper'?'dive':'guess',e,+n[1]-1):false;
      },input,frame,hud:()=>hud,tutorialSteps:()=>['C-T1','C-T2','C-T3'],participant:i=>penaltyPose(start,s,i,kick,match.serverNow()),
      stats:()=>({furniture:entry?.furniture.stats(),actors:actors?.stats(),camera:kick&&(match.serverNow()-kick.at)>1250?'B':'A'}),
      dispose(){if(disposed)return;disposed=true;offCamera();canvas?.removeEventListener('pointermove',pointerMove,true);canvas?.removeEventListener('pointerdown',pointerDown,true);root?.remove();actors?.dispose();
        if(focusedTags)focusedTags.visible=tagsWereVisible;
        if(env.rig){poseRig(env.rig,'waiting',null,0,seat,team);if(env.rig.group)env.rig.group.rotation.z=0;}s=null;kick=null;}
    };
  }
};
