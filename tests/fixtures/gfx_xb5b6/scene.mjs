import {createDressingState,finishDressingPlan} from '../../../js/gfx/street/context.js';
import {facadePass} from '../../../js/gfx/street/facade.js';
import {kerbPass} from '../../../js/gfx/street/kerb.js';
import {seatingPass} from '../../../js/gfx/street/seating.js';
import {parkedPass} from '../../../js/gfx/street/parked.js';
import {clutterPass} from '../../../js/gfx/street/clutter.js';
import {decalsPass,finishStreetDecalPlan} from '../../../js/gfx/street/decals.js';
import {poles} from '../../../js/gfx/street/poles.js';
import {wires} from '../../../js/gfx/street/wires.js';
import {world} from '../gfx_xb5b3/pavement.mjs';
import {frontageInput} from '../gfx_xb5b2/frontages.mjs';
import {fakeRenderer} from '../gfx_xb5b4/input.mjs';
import {recording} from '../gfx_xb5b7/recording.mjs';

export const empty=profile=>({profile,items:[],wires:[],facades:[],signs:[],bikes:[],bikeRows:[],seats:[],decals:[],input:{sides:[],bays:[]}});
export function sourceState(kind='mixed'){
 const input=['facade','blade'].includes(kind)?frontageInput({count:12,sw:10,width:3,pitch:6,use:'food',hour:7,frame:kind==='blade'?'blade':null}).input:
  world({count:1,length:75,baysPerSide:12,width:10,use:kind==='market'?'market':'food',shop:kind==='market'?'sap_cho':'pho',hour:7,overlays:kind==='market'?['MARKET']:[]});
 const state=createDressingState(input);poles.run(state);wires.run(state);
 for(const pass of [facadePass,kerbPass,seatingPass,parkedPass,clutterPass,decalsPass])pass.run(state);
 return state;
}
export function planFor(kind='mixed',profile='T3'){return finishStreetDecalPlan(sourceState(kind),profile);}
export function rendererDouble(){
 const renderer=fakeRenderer(),events=new EventTarget(),listeners=new Map();
 renderer.domElement={height:360,addEventListener(k,f){events.addEventListener(k,f);if(!listeners.has(k))listeners.set(k,new Set());listeners.get(k).add(f);},removeEventListener(k,f){events.removeEventListener(k,f);listeners.get(k)?.delete(f);}};
 renderer.event=k=>events.dispatchEvent(new Event(k,{cancelable:true}));renderer.listenerCount=()=>[...listeners.values()].reduce((n,s)=>n+s.size,0);
 renderer.initTexture=()=>{};renderer.copyTextureToTexture=()=>{};renderer.capabilities={getMaxAnisotropy:()=>1};return renderer;
}
export function signOptions(){const record=recording();return {record,options:{...record.options,autoSchedule:true,registerWarm:undefined}};}
export {finishDressingPlan};
