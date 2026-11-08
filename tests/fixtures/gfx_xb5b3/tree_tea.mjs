import {prepareStreetInput} from '../../../js/gfx/street/input.js';
import {world} from './pavement.mjs';

// Coordinates copied from mapdata.TREES (OSM natural=tree); only the surrounding
// pavement/frontages are synthetic. Species are not present in that source.
const sites=[
 [1032,-141.9,326.8], [1101,1322.3,1176.2],
 [1226,-1864.9,-826.1], [1310,2052.8,-265],
];
export function treeTeaOptions(){
 const sides=[],facades=[],treeAnchors=[];
 for(const [ri,x,z] of sites){
  const id=ri+':0:-1',ax=x-45,az=z-10,L=120;
  sides.push({ri,si:0,c:'t',side:-1,ax,az,ux:1,uz:0,nx:0,nz:1,L,n:40,off:0,ok:Array(40).fill(1),xs:{curb:4,hw:4,sw:9,fac:13}});
  facades.push({id:'tree-wall-'+ri,side:id,A:[ax,az+13],B:[ax+L,az+13],normal:[0,0,-1],family:'tube_house_g1',floors:2,groundUse:'residential',
   bays:Array.from({length:4},(_,i)=>({id:'tree-bay-'+ri+'-'+i,x:ax+(i+.5)*30,z:az+13,width:30,groundUse:'residential'})),doors:[]});
  treeAnchors.push({id:'osm-tree:'+x+':'+z,kind:'tree',x,z});
 }
 return {count:0,hour:17,sides,facades,poleI:[],treeAnchors};
}
const emptyFP=()=>({D:{nB:0,nV:0,vStart:new Uint32Array([0]),edge:new Uint8Array(),dead:new Uint8Array()},grid:{at:()=>-1,near:()=>[]}});
export function inputIdentityCases(treeAnchors){
 const supplied=world({count:1,length:90,baysPerSide:2,hour:17,...(treeAnchors?{treeAnchors}:{})});
 const raw={hour:17,panoSpots:[],planTable:null,groundY:()=>2,flat:()=>true,inBuilding:()=>false,onCarriage:()=>false,nearPano:()=>false,clearDisc:()=>true,obstHit:()=>false};
 return {
  supplied,
  road:prepareStreetInput({...raw,roadIndices:[0]},{footprints:emptyFP()}),
  sl:prepareStreetInput({...raw,SL:{sides:supplied.sides}},{footprints:emptyFP()}),
 };
}
