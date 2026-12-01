// Original metre-scale FRONT-edge fixtures, passed through the production RB adapter.
import {makeFootprintGrid, EDGE, STYLE} from '../../../js/buildings_data.js';
import {stableId} from '../../../js/gfx/kits/signature.js';
import {prepareStreetInput} from '../../../js/gfx/street/input.js';

export function frontageInput({count=72,sw=5,family='tube_house_g1',use='cafe',frame=null,
  overlays=[],hour=10,anchors=true,events=[],seed=0,className='t',width=3,pitch=6,
  ground=2,gate=false,archImpost=4.5,mutate=null,callbacks={}}={}){
 const fac=5+sw,z=Math.fround(fac),length=Math.max(12,count*pitch+6),n=Math.floor(length/3);
 const D={nB:count,nV:count*4,vStart:new Uint32Array(count+1),x:new Float32Array(count*4),z:new Float32Array(count*4),
  edge:new Uint8Array(count*4),dead:new Uint8Array(count),floors:new Uint8Array(count).fill(4),
  style:new Uint8Array(count).fill(STYLE.TUBE),info:new Uint8Array(count).fill(1),seed:new Uint16Array(count)};
 const sides=[{ri:71,si:0,c:className,side:-1,ax:0,az:0,ux:1,uz:0,nx:0,nz:1,L:length,n,off:0,
  ok:Array(n).fill(1),sw,w:10,xs:{curb:5,hw:5,fac,sw,park:5.8}}];
 const records=[],facades=[];
 for(let k=0;k<count;k++){
  const x=Math.fround(3+k*pitch),P=[[x-width/2,z+8],[x+width/2,z+8],[x+width/2,z],[x-width/2,z]].map(p=>p.map(Math.fround));
  D.vStart[k]=k*4;D.seed[k]=(seed+k*137)%65536;
  P.forEach((p,j)=>{D.x[k*4+j]=p[0];D.z[k*4+j]=p[1];D.edge[k*4+j]=j===2?EDGE.FRONT:EDGE.BACK;});
  const id=stableId('rb',D.seed[k],P),bayId=id+'/e2/b0';
  const rec={index:k,id,footprint:P,family,groundUse:use,archImpost,edgeRoles:['back','back','front','back'],overlays};
  const upper=anchors?[
   {id:bayId+'/ac',item:'ac_unit',pose:{x,y:ground+5,z}},
   {id:bayId+'/laundry',item:'laundry_line',pose:{x,y:ground+7,z}},
   {id:bayId+'/plants',item:'balcony_plants',pose:{x,y:ground+8,z}},
   {id:bayId+'/cage',item:'bird_cage',pose:{x,y:ground+10,z}},
  ]:[];
  const bay={id:bayId,x,z,y:ground,width,signFrame:frame,isGate:gate,upperAnchors:upper};
  const f={buildingId:id,edge:2,bays:[bay]};
  mutate?.({k,x,z,ground,rec,bay,front:f});records.push(rec);facades.push(f);
 }
 D.vStart[count]=count*4;
 const grid=makeFootprintGrid(D),raw={sides,records,facades,hour,events,panoSpots:[],
  groundY:()=>ground,groundHeightNoDeck:()=>ground,isWater:()=>false,ELEVATED_RI:new Set(),
  clearDisc:(x,z)=>grid.at(x,z)<0&&z>=5,nearPano:()=>false,...callbacks};
 return {input:prepareStreetInput(raw,{footprints:{D,grid}}),raw,D,footprints:{D,grid}};
}

export const allFamilies=['tube_house_g1','tube_house_g2','tube_house_g3','french_shophouse',
 'collective','single_storey','new_townhouse'];
