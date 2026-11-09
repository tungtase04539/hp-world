// Original synthetic pavement, expressed through the shipped XB5b1 ABI.
import {prepareStreetInput} from '../../../js/gfx/street/input.js';
export const emptyFP=()=>({D:{nB:0,nV:0,vStart:new Uint32Array([0]),dead:new Uint8Array(),edge:new Uint8Array()},grid:{at:()=>-1,near:()=>[]}});
export function world({count=12,hour=7,width=9,length=240,family='tube_house_g1',use='food',shop='pho',overlays=[],salt=0,angle=0,baysPerSide=8,gate=false,doors=[],poleLateral=4.35,junction=false,classCode='t',gateAlong=null,frontages=true,...callbacks}={}){
 const sides=[],facades=[],poleI=[];
 for(let i=0;i<count;i++){
  const ri=1000+salt+i,theta=junction&&i===1?angle+Math.PI/2:angle,ax=junction&&i===1?30+Math.cos(angle)*length:(i%4)*600+30,az=junction&&i===1?40+Math.sin(angle)*length:Math.floor(i/4)*600+40,ux=Math.cos(theta),uz=Math.sin(theta),nx=-uz,nz=ux,n=Math.floor(length/3),id=`${ri}:0:-1`;
  const at=(t,l)=>({x:ax+ux*t+nx*l,z:az+uz*t+nz*l});
  const S={ri,si:0,c:classCode,side:-1,ax,az,ux,uz,nx,nz,L:length,n,off:(length-n*3)/2,ok:Array(n).fill(1),xs:{curb:4,hw:4,sw:width,fac:4+width},overlays,
   ...(gate?{parkGate:{id:`gate${i}`,...at(gateAlong??length/2,4.35)}}:{})};
  sides.push(S);
  const bays=Array.from({length:baysPerSide},(_,j)=>({id:`bay${salt+i}_${j}`,...at((j+.5)*length/baysPerSide,4+width),width:length/baysPerSide,isGate:gate,shopType:shop,groundUse:use}));
  const a=at(0,4+width),b=at(length,4+width);
  facades.push({id:`wall${salt+i}`,side:id,A:[a.x,a.z],B:[b.x,b.z],normal:[-nx,0,-nz],family,floors:3,groundUse:use,overlays,bays,doors});
  for(let j=0;j<Math.floor(length/30);j++){const p=at(15+j*30,poleLateral);poleI.push({...p,y:2,heading:angle,kind:0,S});}
 }
 const raw={sides,facades:frontages?facades:[],poleI,hour,panoSpots:[],groundY:()=>2,inBuilding:()=>false,onCarriage:()=>false,nearPano:()=>false,clearDisc:()=>true,obstHit:()=>false,...callbacks};
 return prepareStreetInput(raw,{footprints:emptyFP()});
}
export function immutable(x){if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(immutable);Object.freeze(x);}return x;}
