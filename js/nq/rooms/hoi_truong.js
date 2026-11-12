import * as THREE from 'three';
import DATA from '../../../content/nq/rooms/hoi_truong.json' with {type:'json'};
import {assertCell,L} from '../contract.js';
import {buildCellGroup,canvasTexture,checkTier,createTracker,instanced,measure,mergeParts} from '../kit.js';
import {buildStageShow} from '../show/stage_show.js';

const freeze=value=>{
  if(value&&typeof value==='object'&&!Object.isFrozen(value)) {
    for(const child of Object.values(value))freeze(child);
    Object.freeze(value);
  }
  return value;
};
const CELL=freeze(assertCell(DATA));
export const CELL_ID='nq_hoi_truong';
export const cellData=()=>CELL;
const STAGE=CELL.rects.find(rect=>rect.id==='stage');
const STEPS=CELL.rects.filter(rect=>rect.prop==='stage_steps');
// Parameterised copy of the special layout rules; no special-module import.
const STEP=.25,RADIUS=.3,EPS=1e-9;
const finite=(...values)=>values.every(Number.isFinite);
const inside=(x,z,rect,pad=0)=>x>=rect.x-pad-EPS&&x<=rect.x+rect.w+pad+EPS&&z>=rect.z-pad-EPS&&z<=rect.z+rect.d+pad+EPS;
let grid;
export function walkGrid() {
  if(grid)return grid;
  const blocks=CELL.seats.map(seat=>({x:seat.x-.125,z:seat.z-.31,w:.25,d:.62}));
  for(const rect of CELL.rects) {
    if(rect.prop==='proscenium') {
      blocks.push({x:rect.x,z:rect.z,w:rect.w,d:.3},{x:rect.x,z:rect.z+rect.d-.3,w:rect.w,d:.3});
    } else if(!['stage_platform','stage_steps'].includes(rect.prop)&&rect.o?.kind!=='decor')blocks.push(rect);
  }
  const cols=Math.round(CELL.W/STEP),rows=Math.round(CELL.D/STEP),blocked=[];
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++) {
    const x=(col+.5)*STEP,z=(row+.5)*STEP;
    blocked.push(x<RADIUS||z<RADIUS||x>CELL.W-RADIUS||z>CELL.D-RADIUS||blocks.some(rect=>inside(x,z,rect,RADIUS))?1:0);
  }
  return grid=freeze({cell:CELL_ID,step:STEP,cols,rows,W:CELL.W,D:CELL.D,blocked});
}
function canWalk(x,z) {
  if(!finite(x,z))return false;
  const g=walkGrid(),col=Math.floor(x/STEP),row=Math.floor(z/STEP);
  return col>=0&&row>=0&&col<g.cols&&row<g.rows&&g.blocked[row*g.cols+col]===0;
}
export function stageHeight(x,z) {
  if(!finite(x,z))throw new TypeError('nq_invalid_point');
  if(inside(x,z,STAGE))return STAGE.o.h;
  for(const step of STEPS)if(inside(x,z,step)) {
    const along=step.o.entry==='low_z'?(z-step.z)/step.d:(step.z+step.d-z)/step.d;
    return Math.max(0,Math.min(STAGE.o.h,along*STAGE.o.h));
  }
  return 0;
}
export function canStep(from,to) {
  if(!from||!to||!finite(from.x,from.z,to.x,to.z)||!canWalk(from.x,from.z)||!canWalk(to.x,to.z))return false;
  if(Math.hypot(to.x-from.x,to.z-from.z)>STEP+EPS)return false;
  const a=inside(from.x,from.z,STAGE),b=inside(to.x,to.z,STAGE);
  if(a!==b) {
    const outside=a?to:from;
    if(!STEPS.some(step=>inside(outside.x,outside.z,step)))return false;
  }
  return Math.abs(stageHeight(to.x,to.z)-stageHeight(from.x,from.z))<=.3+EPS;
}
export function reachable(from,to) {
  if(!from||!to||!finite(from.x,from.z,to.x,to.z)||!canWalk(from.x,from.z)||!canWalk(to.x,to.z))return false;
  const g=walkGrid(),start=Math.floor(from.z/STEP)*g.cols+Math.floor(from.x/STEP),end=Math.floor(to.z/STEP)*g.cols+Math.floor(to.x/STEP);
  const queue=[start],seen=new Set(queue);
  for(let k=0;k<queue.length;k++) {
    const n=queue[k];if(n===end)return true;
    const col=n%g.cols,row=Math.floor(n/g.cols),point={x:(col+.5)*STEP,z:(row+.5)*STEP};
    for(const [dx,dz]of [[-1,0],[1,0],[0,-1],[0,1]]) {
      const x=col+dx,z=row+dz,m=z*g.cols+x;
      if(x<0||z<0||x>=g.cols||z>=g.rows||seen.has(m)||g.blocked[m])continue;
      if(!canStep(point,{x:(x+.5)*STEP,z:(z+.5)*STEP}))continue;
      seen.add(m);queue.push(m);
    }
  }
  return false;
}

export function showTimeline(startMs,nowMs) {
  if(!finite(startMs,nowMs))throw new TypeError('nq_invalid_time');
  const elapsed=nowMs-startMs;
  if(elapsed<0)return {state:'idle',tSec:0,complete:false};
  if(elapsed<5000)return {state:'preshow',tSec:0,complete:false};
  if(elapsed<65000)return {state:'show',tSec:(elapsed-5000)/1000,complete:false};
  return {state:'idle',tSec:60,complete:true};
}
const LIGHTS=freeze({idle:{house:1,stage:0},preshow:{house:.5,stage:.2},show:{house:.15,stage:1}});

function textures(tracker,canvas,lang) {
  const make=(width,height,draw)=>canvasTexture({width,height,draw,tracker,createCanvas:canvas});
  const wood=make(256,256,ctx=>{
    ctx.fillStyle='#f2dfc1';ctx.fillRect(0,0,256,256);
    for(let row=0;row<8;row++) {
      ctx.fillStyle=row%2?'#d7bd98':'#e4cdaa';ctx.fillRect(0,row*32,256,1);
      ctx.fillStyle='#c5a77d';ctx.fillRect((row%3)*81,row*32,1,32);
      for(let grain=0;grain<5;grain++) {ctx.fillStyle='rgba(114,80,43,.12)';ctx.fillRect((grain*43+row*17)%256,row*32+5+grain*4,70,1);}
    }
  });
  wood.wrapS=wood.wrapT=THREE.RepeatWrapping;wood.repeat.set(6,4);
  const wall=make(128,128,ctx=>{
    ctx.fillStyle='#fff9e9';ctx.fillRect(0,0,128,128);
    for(let i=0;i<128;i++){ctx.fillStyle=i%2?'rgba(148,127,87,.04)':'rgba(255,255,255,.1)';ctx.fillRect((i*37)%128,(i*19)%128,3,2);}
    ctx.fillStyle='#e8dbbe';ctx.fillRect(0,116,128,3);
  });
  wall.wrapS=wall.wrapT=THREE.RepeatWrapping;wall.repeat.set(6,2);
  const velvet=make(256,128,ctx=>{
    for(let x=0;x<256;x++) {
      const shade=Math.round(165+75*Math.cos(x*Math.PI/16));
      ctx.fillStyle=`rgb(${shade},${shade},${shade})`;ctx.fillRect(x,0,1,128);
    }
    ctx.fillStyle='rgba(20,8,12,.2)';ctx.fillRect(0,122,256,6);
  });
  const sign=make(1024,320,ctx=>{
    ctx.fillStyle='#263d55';ctx.fillRect(0,0,1024,320);
    ctx.strokeStyle='#d3af70';ctx.lineWidth=4;ctx.strokeRect(16,16,992,288);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff4d9';
    for(const [pair,y,size]of [[CELL.strings.title,112,76],[CELL.strings.backdrop,215,42]]) {
      const text=L(pair,lang);let font=size;
      do {ctx.font=`600 ${font}px "Be Vietnam Pro",sans-serif`;if(ctx.measureText(text).width<=930)break;font--;}while(font>16);
      ctx.fillText(text,512,y);
    }
  });
  return {wood,wall,velvet,sign};
}

export function buildCell({tier=1,now=()=>performance.now(),emit=()=>{},canvas=()=>globalThis.document.createElement('canvas'),lang='vi',blobs=tier>=2}={}) {
  checkTier(tier);
  // A numeric clock is also useful for the JSON-configured NQ00 cell viewer.
  if(!(typeof now==='function'||Number.isFinite(now))||typeof emit!=='function'||typeof canvas!=='function')throw new TypeError('nq_invalid_options');
  const clock=typeof now==='function'?now:()=>now;
  const readTime=value=>{if(!Number.isFinite(value))throw new TypeError('nq_invalid_time');return value;};
  const initial=readTime(clock()),tracker=createTracker();
  let base,show,disposed=false;
  try {
    base=buildCellGroup({...CELL,rects:CELL.rects.filter(rect=>rect.prop!=='curtain')},{tier});
    const group=base.group,tex=textures(tracker,canvas,lang);
    group.traverse(node=>{
      if(!node.isMesh)return;
      const cls=node.userData.nqMaterialClass;
      if(cls==='wood'||cls==='floor')node.material.map=tex.wood;
      if(cls==='stucco')node.material.map=tex.wall;
    });
    const seats=instanced([...CELL.parts.chair,...(tier>0?CELL.parts.chair_detail:[])],CELL.palette,{tier,tracker,transforms:CELL.seats.map(seat=>({x:seat.x-.125,z:seat.z-.31,w:.25,d:.62}))});
    for(const mesh of seats.children){mesh.userData.nqSeats=true;mesh.name='nq_seats_'+mesh.userData.nqMaterialClass;}
    group.add(seats);
    const curtains=[];
    for(const [index,z]of [2,10].entries()) {
      const curtain=new THREE.Group(),cloth=mergeParts(CELL.parts.curtain,CELL.palette,{tier,tracker});
      curtain.name=index?'nq_curtain_s':'nq_curtain_n';curtain.userData.nqCurtain=true;curtain.position.set(3.7,0,z);
      if(index)cloth.position.z=-4;
      for(const mesh of cloth.children){mesh.material.map=tex.velvet;mesh.material.side=THREE.DoubleSide;}
      curtain.add(cloth);curtains.push(curtain);group.add(curtain);
    }
    const label=new THREE.Mesh(tracker.own(new THREE.PlaneGeometry(6.4,2)),tracker.own(new THREE.MeshBasicMaterial({map:tex.sign,toneMapped:false})));
    label.name='nq_hall_backdrop';label.position.set(.16,3.3,6);label.rotation.y=Math.PI/2;group.add(label);
    const house=new THREE.HemisphereLight('#fff2d8','#727b85',1.8);house.name='nq_house_light';
    const stageLight=new THREE.SpotLight('#ffe6bb',0,12,Math.PI/4.5,.8,1.4);
    stageLight.name='nq_stage_light';stageLight.position.set(5.6,5.2,6);stageLight.target.position.set(1.8,1.2,6);
    stageLight.castShadow=false;group.add(house,stageLight,stageLight.target);
    const lamp=group.children.find(node=>node.userData.nqMaterialClass==='emissive');
    show=buildStageShow({tier,blobs});group.add(show.group);
    let showState='idle',showTime=0,sequence=null,stateAt=initial,curtain=0,curtainFrom=0,curtainAt=initial,curtainTarget=0;
    const sample=at=>curtain=curtainTarget>curtainFrom?Math.min(curtainTarget,curtainFrom+Math.max(0,at-curtainAt)/2500):Math.max(curtainTarget,curtainFrom-Math.max(0,at-curtainAt)/2500);
    function state(state,at) {
      sample(at);curtainFrom=curtain;curtainAt=at;curtainTarget=state==='show'?1:0;
      showState=state;stateAt=at;
    }
    function renderState(at) {
      sample(at);
      for(const curtainGroup of curtains)curtainGroup.scale.z=1-.82*curtain;
      house.intensity=1.8*LIGHTS[showState].house;stageLight.intensity=34*LIGHTS[showState].stage;
      if(lamp)lamp.material.color.setScalar(Math.max(.035,LIGHTS[showState].stage));
      showTime=showState==='show'?Math.max(0,Math.min(60,(at-stateAt)/1000)):0;
      show.update(showState,showTime);group.updateMatrixWorld(true);
    }
    function update(nowMs) {
      if(disposed)return;
      const at=readTime(nowMs===undefined?clock():nowMs);let complete=false;
      if(sequence) {
        const start=sequence.start;
        if(sequence.phase===0&&at>=start){state('preshow',start);sequence.phase=1;}
        if(sequence.phase===1&&at>=start+5000){state('show',start+5000);sequence.phase=2;}
        if(sequence.phase===2&&at>=start+65000){state('idle',start+65000);sequence=null;complete=true;}
      }
      renderState(at);
      if(complete)emit('show_watched',{showId:CELL_ID});
    }
    function setShowState(value) {
      if(typeof value!=='string'||!Object.hasOwn(LIGHTS,value))throw new TypeError('nq_invalid_show_state');
      if(disposed)return;
      const at=readTime(clock());sequence=null;
      if(value!==showState)state(value,at);
      renderState(at);
    }
    function startShow(nowMs) {
      if(disposed)return;
      const at=readTime(clock()),start=nowMs===undefined?at:readTime(nowMs);
      state('idle',at);sequence={start,phase:0};update(at);
    }
    const info={
      get showState(){return showState;},get showTime(){return showTime;},get curtain(){return curtain;},
      get lights(){return LIGHTS[showState];}
    };
    renderState(initial);
    return {group,cell:CELL,info,update,setShowState,startShow,stats:()=>measure(group),dispose(){
      if(disposed)return;disposed=true;sequence=null;
      show.dispose();base.dispose();tracker.dispose();
    }};
  } catch(error) {show?.dispose();base?.dispose();tracker.dispose();throw error;}
}
