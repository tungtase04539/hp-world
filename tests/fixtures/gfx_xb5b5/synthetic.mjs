import {prepareStreetInput} from '../../../js/gfx/street/input.js';
import {createDressingState} from '../../../js/gfx/street/context.js';

export const profiles=['T3','T2','T2M','T1','T0'];
export const patterns=[
 ['food','pho','tube_house_g1'],['grocery','tap_hoa','tube_house_g2'],
 ['moto','sua_xe','tube_house_g3'],['retail','hoa_tuoi','single_storey'],
 ['residential',null,'collective'],['market','sap_cho','market_hall'],
 ['retail','cua_hang','warehouse'],['retail','hoa_tuoi','pagoda'],
 ['office','ngan_hang','highrise'],['moto','xe_may','tube_house_g2'],
 ['tea','tra','tube_house_g1'],['cafe','ca_phe','french_shophouse']
];
const emptyFP=()=>({D:{nB:0,nV:0,vStart:new Uint32Array([0]),dead:new Uint8Array(),edge:new Uint8Array()},grid:{at:()=>-1,near:()=>{}}});
export function inputFor({cells=[0,1,2,3],hour=18,lunar={day:1,confirmed:true},count=patterns.length,pattern=null,originOffset=15,...extra}={}){
 const sides=[],facades=[];
 for(const cell of cells){
  const ax=cell*300+originOffset,az=20,L=Math.max(75,count*4);
  const side={ri:600+cell,si:0,c:'s',side:1,ax,az,ux:1,uz:0,nx:0,nz:1,L,n:Math.ceil(L/3),off:0,ok:Array(Math.ceil(L/3)).fill(1),xs:{hw:1,curb:1,fac:8,sw:7,park:2}};
  sides.push(side);
  for(let i=0;i<count;i++){
   const [use,shop,family]=pattern??patterns[i%patterns.length],x=ax+2+i*4;
   facades.push({id:`wall_${cell}_${i}`,side:`${side.ri}:0:1`,A:[x-1.8,az+8],B:[x+1.8,az+8],normal:[0,-1],family,floors:3,groundUse:use,archImpost:4,
    bays:[{id:`bay_${cell}_${i}`,x,z:az+8,width:3.6,shopType:shop,isGate:true}],doors:[],gate:{bayId:`bay_${cell}_${i}`}});
  }
 }
 return prepareStreetInput({sides,facades,hour,lunar,events:[],panoSpots:[],groundY:(x,z)=>2+x*.002+z*.003,
  groundHeightNoDeck:()=>2,isWater:()=>false,inBuilding:()=>false,onCarriage:(x,z)=>z<21,openReal:()=>false,
  featured:()=>false,nearPano:()=>false,obstHit:()=>false,clearDisc:()=>true,...extra},{footprints:emptyFP()});
}
export function priorState(options={}){
 const state=createDressingState(inputFor(options));
 for(const S of state.input.sides){
  const cell=Math.floor((S.ax+8)/300)+':0',rowId=S.id+'/row',rowGroup=S.id+'/parking';
  const polygon=[[S.ax+2,24],[S.ax+14,24],[S.ax+14,25.4],[S.ax+2,25.4]];
  state.bikeRows.push({id:rowId,pass:6,kind:'bikeRow',bucket:'bikes_mid',groupId:rowGroup,side:S.id,cell,bayId:`bay_${S.ri-600}_5`,
   pose:{x:S.ax+8,y:state.input.groundY(S.ax+8,24.7),z:24.7,yaw:0},bodyFootprint:polygon,count:12,bounds:[S.ax+2,2,24,S.ax+14,4,25.4]});
  state.seats.push({id:S.id+'/tea',pass:5,kind:'seat',bucket:'quan_items',groupId:S.id+'/tea-set',side:S.id,cell:Math.floor((S.ax+32)/300)+':0',bayId:`bay_${S.ri-600}_10`,
   pose:{x:S.ax+32,y:state.input.groundY(S.ax+32,26),z:26,yaw:0},bodyFootprint:[[S.ax+31.5,25.5],[S.ax+32.5,25.5],[S.ax+32.5,26.5],[S.ax+31.5,26.5]],quan:'tra_da'});
  for(const offset of [18,46])state.items.push({id:S.id+'/pole'+offset,pass:1,kind:'pole',item:'pole_round_85',side:S.id,cell:Math.floor((S.ax+offset)/300)+':0',x:S.ax+offset,y:state.input.groundY(S.ax+offset,22.2),z:22.2,yaw:0});
  for(const [item,index] of [['bin_240',0],['bollard',8]])state.items.push({id:S.id+'/kerb/'+item,pass:4,kind:'clutter',item,bucket:'clutter',side:S.id,cell:Math.floor((S.ax+2+index*4)/300)+':0',bayId:`bay_${S.ri-600}_${index}`,
   pose:{x:S.ax+2+index*4,y:2,z:22,yaw:0}});
 }
 return state;
}
export function canonical(value){
 if(Array.isArray(value))return value.map(canonical);
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
 return value;
}
export function finiteTree(value){
 if(typeof value==='number'&&!Number.isFinite(value))throw Error('Nonfinite number');
 if(typeof value==='function'||value instanceof Map||value instanceof Set)throw Error('Nonserializable value');
 if(value&&typeof value==='object')for(const v of Object.values(value))finiteTree(v);
}
