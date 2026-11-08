// Self-authored XD2 test walls/slots, in metres; never a replacement world dataset.
import {prepareStreetInput} from '../../../js/gfx/street/input.js';
import {createDressingState,finishDressingPlan} from '../../../js/gfx/street/context.js';
import {reservePlacement} from '../../../js/gfx/street/layout.js';

export const families=['tube_house_g1','tube_house_g2','tube_house_g3','french_shophouse','collective','new_townhouse'];
export const emptyFootprints=()=>({D:{nB:0,nV:0,vStart:new Uint32Array([0]),dead:new Uint8Array(),edge:new Uint8Array()},grid:{at:()=>-1,near:()=>[]}});
export function fixture({count=24,sw=6,c='t',familyList=families,use='cafe',hour=9,overlays=[],anchors=true,events=null,frame=null,shopType=null,seed='xd2'}={}){
 const sides=[],facades=[];
 for(const [j,family] of familyList.entries()){
  const ax=24,az=j*330+30,ri=800+j,L=Math.max(6,count*3),wall=5+sw;
  sides.push({ri,si:0,c,side:-1,ax,az,ux:1,uz:0,nx:0,nz:1,L,n:count,off:0,ok:Array(count).fill(1),occ:Array(count).fill(0),mk:Array(count).fill(0),xs:{hw:5,curb:5,sw,fac:wall,park:5+.5*sw}});
  const bays=Array.from({length:count},(_,k)=>{
   const id=`${seed}-${family}-${k}`,x=ax+(k+.5)*3,z=az+wall;
   const upperAnchors=anchors?['ac','laundry','plants','cage'].map((kind,n)=>({id:id+'/upper-'+kind,kind,bayId:id,floor:n+1,pose:{x,y:6+n*3,z,yaw:Math.PI}})):[];
   return {id,x,y:2,z,width:3,archImpost:5.4,isGate:k===0,groundUse:use,shopType,signFrame:frame,upperAnchors};
  });
  facades.push({id:'wall-'+family,side:`${ri}:0:-1`,A:[ax,az+wall],B:[ax+L,az+wall],normal:[0,-1],footprint:[[ax,az+wall],[ax+L,az+wall],[ax+L,az+wall+9],[ax,az+wall+9]],family,floors:6,groundUse:use,overlays,bays,gate:{bayId:bays[0].id},doors:[]});
 }
 return {sides,facades,hour,events,panoSpots:[]};
}
export function inputFor(options={},extra={}){
 if(options.roadIndices)return prepareStreetInput({roadIndices:options.roadIndices,hour:options.hour??9,panoSpots:[],...extra});
 const raw=fixture(options);
 return prepareStreetInput({...raw,groundY:()=>2,inBuilding:()=>false,...extra},{footprints:emptyFootprints()});
}
export function stateFor(options={},extra={}){return createDressingState(inputFor(options,extra));}
export function denseInput(){
 const seed=fixture({familyList:['collective'],count:48,use:'gated',anchors:false}),sides=[],facades=[];
 for(let j=0;j<6;j++){
  const dz=j*25,S=structuredClone(seed.sides[0]),F=structuredClone(seed.facades[0]);
  S.ri=900+j;S.az+=dz;sides.push(S);F.id='dense-wall-'+j;F.side=`${S.ri}:0:-1`;F.floors=5;
  F.A[1]+=dz;F.B[1]+=dz;F.footprint=F.footprint.map(([x,z])=>[x,z+dz]);F.gate=null;
  F.bays.forEach((B,k)=>{B.id=`dense-${j}-${k}`;B.z+=dz;B.upperAnchors=Array.from({length:4},(_,n)=>({id:B.id+'/laundry-'+n,kind:'laundry',bayId:B.id,floor:n+1,pose:{x:B.x,y:6+n*3,z:B.z,yaw:Math.PI}}));});facades.push(F);
 }
 return prepareStreetInput({sides,facades,groundY:()=>2,inBuilding:()=>false,hour:10,panoSpots:[]},{footprints:emptyFootprints()});
}
export const placed=plan=>[...plan.items,...plan.facades];
export function run(facadePass,options={},extra={},cells=null){
 const state=stateFor(options,extra);
 if(cells)state.bays=state.bays.filter(B=>cells.includes(B.cell)).reverse();
 const result=facadePass.run(state);
 return {state,result,plan:finishDressingPlan(state,'T3')};
}
// Merge proposals, including locally losing proposals, before global reservation/seq.
export function combine(input,results,profile='T3'){
 const state=createDressingState(input),candidates=results.flatMap(r=>r.candidates).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const descriptors=new Map(state.signDescriptors.map(s=>[s.id,s]));
 for(const c of candidates)if(c.sign)descriptors.set(c.sign.id,c.sign);
 state.signDescriptors=[...descriptors.values()];
 for(const c of candidates){reservePlacement(state,c);if(c.sign)state.ownership.push({id:c.id,kind:'sign',signId:c.sign.id,replacementId:c.id,ready:false,...(c.ownerId?{ownerId:c.ownerId}:{})});}
 const diagnostics={...state.decisionDiagnostics};
 for(const {reason} of results.flatMap(r=>r.diagnostics))diagnostics[reason]=(diagnostics[reason]||0)+1;
 state.decisionDiagnostics=Object.fromEntries(Object.entries(diagnostics).sort(([a],[b])=>a<b?-1:a>b?1:0));
 return finishDressingPlan(state,profile);
}
