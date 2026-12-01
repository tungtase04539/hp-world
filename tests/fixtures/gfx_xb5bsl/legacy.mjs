// XB5bSLFU: dispatch callbacks are taped independently of the checkpoint clock.
import {capturedInput} from '../gfx_xb5b8/captured.mjs';
import {frontageInput} from './input.mjs';
export function legacyFixture(kind='wires',observe=()=>{}){
 const preparedStreetInput=frontageInput({count:1}).input;
 let legacyInput;
 if(kind==='wires')legacyInput=capturedInput();
 else{
  const S=preparedStreetInput.sides[0];
  legacyInput={sides:[S],trafoI:Array.from({length:96},(_,k)=>({S,kind:2,x:3+k*6,z:8,heading:0})),spans:[],
   clearDisc:()=>true,inBuilding:()=>false,obstHit:()=>false,openReal:()=>true,featured:()=>false,groundY:()=>2,wideAt:()=>false,crossSection:()=>S.xs};
 }
 for(const [name,fn] of Object.entries(legacyInput))if(typeof fn==='function')legacyInput[name]=(...args)=>{
  observe([name,args.map(a=>a&&typeof a==='object'?(a.ri!==undefined?'S:'+a.ri+':'+a.si+':'+a.side:'P:'+a.x+':'+a.z):a)]);
  return fn(...args);
 };
 return {preparedStreetInput,legacyInput};
}
export const legacyProjection=state=>({items:state.items,wires:state.wires,colliders:state.colliders,stats:state.stats,seq:state.seq,
 anchors:state.anchors.map(({id,slot,downgrade,top,contacts})=>({id,slot,downgrade,top,contacts}))});
export function rawFixture(observe=()=>{}){
 const {raw}=frontageInput({count:1});
 return {...raw,sides:raw.sides.map(S=>({...S,L:768,n:256,ok:undefined})),records:[],facades:[],planTable:null,
  footprints:{D:{nB:0,nV:0,vStart:new Uint32Array(1),edge:[],dead:[]},grid:{at:()=>-1,near:()=>[]}},
  flat:()=>{observe();return true;},featured:()=>false,inBuilding:()=>false,onCarriage:()=>false,clearDisc:()=>true,obstHit:()=>false};
}
