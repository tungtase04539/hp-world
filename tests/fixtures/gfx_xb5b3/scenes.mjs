// Original synthetic pavements; no copied world geometry or assets.
import {prepareStreetInput} from '../../../js/gfx/street/input.js';

export const emptyFootprints=()=>({D:{nB:0,nV:0,vStart:[0],dead:[],edge:[]},grid:{at:()=>-1,near:()=>{}}});
export function scene({count=12,hour=12,kind='mixed',width=8,length=180,start=20,rotate=0,extra={}}={}){
 const sides=[],facades=[],poleI=[];
 for(let i=0;i<count;i++){
  const ri=200+i,ax=start+(i%4)*600,az=20+Math.floor(i/4)*600,c=['p','s','t','r'][i%4];
  const ux=Math.cos(rotate),uz=-Math.sin(rotate),nx=uz,nz=-ux,curb=4,fac=curb+width;
  const point=(along,lat)=>({x:ax+ux*along+nx*lat,z:az+uz*along+nz*lat});
  const overlays=kind==='market'?['MARKET']:kind==='park'?['PARK_EDGE']:kind==='water'?['WATERFRONT']:[];
  const n=Math.floor(length/3),S={ri,si:0,c,side:1,ax,az,ux,uz,nx,nz,L:length,n,off:0,ok:Array(n).fill(1),xs:{curb,hw:curb,fac,sw:width,park:4.35},overlays};
  if(kind==='park')S.parkGate={id:'gate-'+i,...point(24,4.4),width:3};
  sides.push(S);
  const bays=[];
  for(let k=0;k<Math.floor(length/12);k++){
   const along=6+k*12,p=point(along,fac),sets=[['tea','tra'],['food','pho'],['drink_night','bia'],['cafe','ca_phe'],['food','banh_mi'],['market','sap_cho']];
   const [groundUse,shopType]=kind==='market'?['market','sap_cho']:kind==='office'?['office','ngan_hang']:kind==='grocery'?['grocery','tap_hoa']:sets[(i+k)%sets.length];
   bays.push({id:`b-${i}-${k}`,pose:{...p,y:2,yaw:Math.atan2(-nx,-nz)},width:12,groundUse,shopType,isGate:k===0,
    evidence:undefined});
   // Tree/corner facts travel through the existing XB5b1 evidence field.
   const slot=Math.round(along/3-.5);S.ev??=Array(n).fill(null);
   if(k%4===0)S.ev[slot]={anchors:[{id:`tree-${i}-${k}`,kind:'tree',...point(along+3,4.35),radius:.25}]};
   if(k%4===1)S.ev[slot]={anchors:[{id:`corner-${i}-${k}`,kind:'corner',...point(along+3,4.35)}]};
  }
  const A=point(0,fac),B=point(length,fac);
  facades.push({id:'f-'+i,side:`${ri}:0:1`,A:[A.x,A.z],B:[B.x,B.z],normal:[-nx,-nz],family:kind==='office'?'highrise':'tube_house_g1',floors:2,groundUse:'shop',bays,doors:[]});
  poleI.push({...point(9,4.35),y:2,heading:0,S});
 }
 const raw={sides,facades,poleI,hour,panoSpots:[],groundY:()=>2,inBuilding:()=>false,nearPano:()=>false,obstHit:()=>false,clearDisc:()=>true,...extra};
 return prepareStreetInput(raw,{footprints:emptyFootprints()});
}
