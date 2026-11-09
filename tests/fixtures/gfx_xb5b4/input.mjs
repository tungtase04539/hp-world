// Original synthetic metre-scale frontages, outside the measured core.
import {prepareStreetInput} from '../../../js/gfx/street/input.js';
import {createDressingState,finishDressingPlan} from '../../../js/gfx/street/context.js';

export function rawInput({cells=4,length=90,hour=12,use='moto',shopType='sua_xe',roadClass='t',density=-1,overlays=[],wet=false}={}){
 const sides=[],facades=[];
 for(let c=0;c<cells;c++){
  const ax=36020+c*600,az=36020,n=Math.floor(length/3),id=`${900+c}:0:1`;
  sides.push({ri:900+c,si:0,c:roadClass,side:1,ax,az,ux:1,uz:0,nx:0,nz:-1,L:length,n,off:0,ok:Array(n).fill(1),ev:Array(n).fill(null),vb:Array(n).fill(density),xs:{curb:3,hw:3,fac:12,sw:9,park:4},overlays});
  facades.push({id:'wall'+c,side:id,A:[ax,az-12],B:[ax+length,az-12],normal:[0,1],family:'tube_house_g2',floors:2,groundUse:use,overlays,
   bays:Array.from({length:n},(_,k)=>({id:`bay${c}/${String(k).padStart(3,'0')}`,x:ax+1.5+k*3,z:az-12,width:3,groundUse:use,shopType}))});
 }
 return {sides,facades,hour,weather:{wet:wet?1:0},panoSpots:[]};
}
export function normalized(raw=rawInput(),extra={}){
 return prepareStreetInput({...raw,groundY:(x,z)=>2+(x-36000)*.0001+(z-36000)*.0002,inBuilding:()=>false,onCarriage:()=>false,nearPano:()=>false,obstHit:()=>false,clearDisc:()=>true,...extra},
  {footprints:{D:{nB:0,nV:0,vStart:[0],edge:[],dead:[]},grid:{at:()=>-1,near:()=>{}}}});
}
export function stateFor(parked,raw=rawInput(),extra={}){
 const input=parked.prepareParkedInput(normalized(raw,extra),{densityAt:(x,z)=>{
  const S=raw.sides.find(s=>x>=s.ax&&x<s.ax+s.L&&Math.abs(z-s.az)<20);
  return S?.vb?.[Math.max(0,Math.min(S.n-1,Math.floor((x-S.ax)/3)))]??-1;
 }});
 return createDressingState(input);
}
export function run(parked,raw=rawInput(),cells=null,profile='T3',extra={}){
 const state=stateFor(parked,raw,extra);
 if(cells)state.bays=cells.flatMap(cell=>state.bays.filter(B=>B.cell===cell));
 parked.parkedPass.run(state);
 return finishDressingPlan(state,profile);
}

export function fakeRenderer(){
 const log=[],listeners=new Map();let target=null,viewport=[0,0,320,200],scissor=[0,0,320,200],scissorTest=false,clearColor=0x123456,clearAlpha=.7;
 const api={log,autoClear:true,toneMapping:0,outputColorSpace:'srgb',domElement:{addEventListener:(k,f)=>listeners.set(k,f),removeEventListener:(k,f)=>{if(listeners.get(k)===f)listeners.delete(k);}},
  getRenderTarget:()=>target,setRenderTarget:t=>{target=t;log.push(['target',!!t]);},
  getViewport:v=>v.set(...viewport),setViewport:(...a)=>{viewport=a.length===1?a[0].toArray():a;},
  getScissor:v=>v.set(...scissor),setScissor:(...a)=>{scissor=a.length===1?a[0].toArray():a;},
  getScissorTest:()=>scissorTest,setScissorTest:v=>{scissorTest=v;},
  getClearColor:c=>c.setHex(clearColor),getClearAlpha:()=>clearAlpha,setClearColor:(c,a)=>{clearColor=typeof c==='number'?c:c.getHex();if(a!==undefined)clearAlpha=a;},
  clear:()=>log.push(['clear']),render:(scene,camera)=>{scene.updateMatrixWorld(true);let tris=0,limbs=0,parked=0;
   scene.traverse(m=>{if(!m.isMesh)return;tris+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3;const k=m.geometry.getAttribute('aKit'),o=m.geometry.getAttribute('aOpt');
    if(k)for(let i=0;i<k.count;i++)limbs+=k.getZ(i)!==0;if(o)for(let i=0;i<o.count;i++)parked+=(Math.floor(o.getX(i)/4096)%2)===1;
   });log.push(['render',tris,limbs,parked,camera.isOrthographicCamera]);},
  snapshot:()=>({target,viewport:[...viewport],scissor:[...scissor],scissorTest,clearColor,clearAlpha,autoClear:api.autoClear,toneMapping:api.toneMapping,outputColorSpace:api.outputColorSpace}),
  event:k=>listeners.get(k)?.({preventDefault(){}}),listenerCount:()=>listeners.size};return api;
}
