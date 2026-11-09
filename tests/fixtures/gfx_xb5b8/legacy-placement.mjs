// Run the real legacy generators through the end of placement, before meshes.
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import '../../../tests/net/register.mjs';
const {beginStreetLegacyPlacement,createStreetCoverage}=await import('../../../js/gfx/street/index.js');
import {ROADS_DT} from '../../../js/mapdata.js';
import {groundHeightNoDeck,isWater,lakeSD,ELEVATED_RI} from '../../../js/terrain.js';
const root=new URL('../../../',import.meta.url),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const hook=registerHooks({load(url,context,next){
 if(url.endsWith('/js/props.js?placement-probe')){
  let source=fs.readFileSync(new URL('js/props.js',root),'utf8');
  source=source.replace("import { STREET_ON, buildStreetDressing } from './gfx/street/index.js';",'const STREET_ON = true; const buildStreetDressing = (...args) => globalThis.__placementFactory(...args);');
  source=source.slice(0,source.indexOf('  const tPeds = performance.now();'))+`\n return {GS, SL, stoolI, paraI, cartI, aframeI, binI, hydI, sitI, standI, walkI, LIFE, bikeI, bikeCov, carI, coachI, coveredI};\n}`;
  return {format:'module',shortCircuit:true,source};
 }
 return next(url,context);
}});
const {buildProps,layRoadSurfaceY}=await import('../../../js/props.js?placement-probe');hook.deregister();
const roads=ROADS_DT.map((r,i)=>ELEVATED_RI.has(i)?{...r,c:'h'}:r),surfaceY=layRoadSurfaceY(roads,groundHeightNoDeck,2);
const context=()=>{const colliders=[];return {scene:{add(){}},ROADS_DT:roads,LAND_H:2,radius:1600,groundHeightNoDeck,isWater,lakeSD,surfaceY,colliders,addCollider:(x,z,r)=>colliders.push({x,z,r})};};
const entries=p=>[['seating',p.stoolI],['umbrellas',p.paraI],['carts',p.cartI],['standees',p.aframeI],['bins',p.binI],['stalls',p.LIFE.groundI],['umbrellas',p.LIFE.overI],...p.bikeI.map(a=>['bikes',a]),['bikes',p.bikeCov]];
const preserved=p=>[p.hydI,p.sitI,p.standI,p.walkI,p.carI,p.coachI,p.coveredI,p.LIFE.stallsRoad];
globalThis.__placementFactory=()=>null;
const baseCtx=context(),base=buildProps(baseCtx),coverage=createStreetCoverage(),items=[];
const item={seating:'stool_low',umbrellas:'umb_round',carts:'cart_food',standees:'sign_standee',bins:'bin_pedal',stalls:'stall_food',bikes:null};
for(const [cat,rows]of entries(base))for(const row of rows){
 if(row.road||cat==='stalls'&&row.v!==0||cat==='umbrellas'&&row.v!==undefined&&![0,1,4].includes(row.v))continue;
 const S=base.SL.sides.find(S=>{const X=base.SL.XS(S),dx=row.x-S.ax,dz=row.z-S.az,t=dx*S.ux+dz*S.uz,l=dx*S.nx+dz*S.nz;return t>=S.off&&t<S.off+S.n*3&&l>=X.curb-.4&&l<=X.fac+.4;});
 if(S)items.push({id:'replacement/'+items.length,side:`${S.ri}:${S.si}:${S.side}`,item:item[cat],kind:cat==='bikes'?'bike':'body',pass:cat==='bikes'?6:cat==='seating'?5:4,pose:{x:row.x,y:row.y,z:row.z}});
}
const sides=base.SL.sides.map(S=>({...S,id:`${S.ri}:${S.si}:${S.side}`,xs:base.SL.XS(S)})),plan={input:{sides},items};
coverage.replace(plan,true);
const planned={};for(const [cat,rows]of entries(base))planned[cat]=(planned[cat]??0)+rows.filter(r=>coverage.matches(cat,r)).length;
for(const [cat,n]of Object.entries(planned))assert.ok(n>0,cat+' real candidates');
let transaction;
globalThis.__placementFactory=()=>({beginLegacyPlacement(options){transaction=beginStreetLegacyPlacement(options,coverage);return transaction;},stageLegacyBuffers(){transaction.stageBuffers();}});
const candidateCtx=context(),candidate=buildProps(candidateCtx);transaction.sync(coverage);
assert.equal(hash(preserved(candidate)),hash(preserved(base)),'people/cars/hydrants/road stalls unchanged');
for(let i=0;i<entries(base).length;i++){
 const [cat,original]=entries(base)[i],actual=entries(candidate)[i][1];assert.deepEqual(actual,original.filter(r=>!coverage.matches(cat,r)),cat+' live placements');
}
const suppressed=transaction.snapshot();
coverage.replace(plan,false);transaction.sync(coverage);
for(let i=0;i<entries(base).length;i++)assert.deepEqual(entries(candidate)[i][1],entries(base)[i][1],'restore all candidates');
for(let i=0;i<base.SL.sides.length;i++)assert.deepEqual(candidate.SL.sides[i].occ,base.SL.sides[i].occ,'restore slot '+i);
const sort=rows=>rows.map(r=>JSON.stringify(r)).sort();assert.deepEqual(sort(candidateCtx.colliders),sort(baseCtx.colliders),'restore exact colliders');
console.log(JSON.stringify({planned,suppressed,restoredColliders:baseCtx.colliders.length,unrelatedHash:hash(preserved(base)),restored:true}));
