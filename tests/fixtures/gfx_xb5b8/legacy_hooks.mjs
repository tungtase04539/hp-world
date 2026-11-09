// Exercise the actual source placement closures without booting an entire city.
import fs from 'node:fs';
import vm from 'node:vm';
const props=fs.readFileSync(new URL('../../../js/props.js',import.meta.url),'utf8');
export function circleGrid(){
 const source=props.slice(props.indexOf('function makeCircleGrid('),props.indexOf('// =====================================================================================================================\n// 5.'));
 return vm.runInNewContext(source+'\nmakeCircleGrid');
}
export function foodHook(context){
 const a=props.indexOf('  function placeFood('),b=props.indexOf('  // 2) theo bằng chứng',a);
 return vm.runInNewContext(props.slice(a,b)+'\nplaceFood',context);
}
export function ambientHook(context){
 const a=props.indexOf('  // 2) theo bằng chứng'),b=props.indexOf('  // thùng rác +',a);
 vm.runInNewContext(props.slice(a,b),context);
}
export function replayHook(context){
 const a=props.indexOf('  if (GS) GS.setLegacyReplaySink('),b=props.indexOf('  const tInst = performance.now();',a);
 vm.runInNewContext(props.slice(a,b),context);
}
export function legacyContext(gate){
 const S={ri:1,si:0,side:1,ax:100,az:100,ux:1,uz:0,nx:0,nz:1,n:8,L:24,off:0,ok:Array(8).fill(1),occ:Array(8).fill(0),fore:Array(8).fill(0),mk:Array(8).fill(0),ev:Array(8).fill(null)};
 const obst=circleGrid()(),colliders=[];
 const context={GS:{placeLegacy:gate.place},legacyPeopleObst:obst.snapshot(),obst,sides:[S],stoolI:[],paraI:[],cartI:[],aframeI:[],sitI:[],standI:[],binI:[],
  XS:()=>({sw:3,fac:8,curb:5}),cellPos:(S,k,lat)=>[S.ax+k*3,S.az+lat],parkingLine:()=>5.3,facadeLine:()=>8,
  inBuilding:()=>false,clearPt:()=>true,openSpace:()=>false,headZ:(x,z)=>Math.atan2(x,z),OCC_POLE:1,OCC_SHOP:2,
  ctx:{addCollider:(x,z,r)=>colliders.push({x,z,r})},Math,hash3:(_x,_z,salt)=>salt===56?.1:salt===62?.5:salt===63?.5:.1};
 return {S,context,colliders};
}
