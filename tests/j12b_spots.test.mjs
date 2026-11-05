import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';
import {KITE_SPOTS,kiteSpotById,kiteSpotNear} from '../js/shared/kite_spots.js';
import {KITE_FIELDS} from '../js/shared/life2.js';
import {createSurvey,BASE_AZIMUTH} from '../tools/gen_kite_spots.mjs';
import {kiteObstacles,kiteObstacleAt} from '../js/hobby/kite_obst.js';
import {isWater,groundHeightNoDeck} from '../js/terrain.js';
import {CITYX_BOUNDS} from '../js/cityx_policy.js';
test('generated sites recompute dry clear discs, downwind sky, spacing and coverage from committed inputs',async()=>{
 const survey=await createSurvey(),core=KITE_SPOTS.filter(s=>s.zone==='core'),areas=new Map();
 assert.ok(core.length>=12);assert.ok(new Set(core.map(s=>s.area)).size>=5);assert.ok(core.some(s=>s.kind==='riverbank'));
 assert.ok(core.some(s=>s.id==='square'&&s.kind==='square'));assert.equal(new Set(KITE_SPOTS.map(s=>s.id)).size,KITE_SPOTS.length);
 for(let i=0;i<KITE_SPOTS.length;i++){
  const s=KITE_SPOTS[i];assert.equal(isWater(s.x,s.z),false,s.id);assert.ok(groundHeightNoDeck(s.x,s.z)>=1,s.id);
  assert.ok(s.r>=12&&survey.clearance(s.x,s.z)>=s.r,s.id+' clear disc');assert.equal(survey.skyClear(s.x,s.z),true,s.id+' sky');
  for(let j=0;j<i;j++)assert.ok(Math.hypot(s.x-KITE_SPOTS[j].x,s.z-KITE_SPOTS[j].z)>=40,s.id+' spacing');
  areas.set(s.area,(areas.get(s.area)||0)+1);assert.ok(areas.get(s.area)<=4,s.area);
  if(s.zone==='core')assert.ok(Math.hypot(s.x,s.z)+s.r<=1580.01);else assert.ok(s.x-s.r>=CITYX_BOUNDS.minX&&s.x+s.r<=CITYX_BOUNDS.maxX&&s.z-s.r>=CITYX_BOUNDS.minZ&&s.z+s.r<=CITYX_BOUNDS.maxZ);
  // Independent dense disc samples also inspect the actual obstacles, water and terrain.
  for(let dz=-s.r;dz<=s.r;dz+=2)for(let dx=-s.r;dx<=s.r;dx+=2){if(Math.hypot(dx,dz)>s.r)continue;
   assert.equal(survey.obstacleTop(s.x+dx,s.z+dz),0,s.id+' disc obstacle');assert.equal(isWater(s.x+dx,s.z+dz),false,s.id+' disc water');assert.ok(groundHeightNoDeck(s.x+dx,s.z+dz)>=1,s.id+' disc ground');
  }
  const table=kiteObstacles(s.id);assert.equal(table.length,288);
  for(let ring=10;ring<=55;ring+=5)for(let deg=-60;deg<=60;deg+=5){const a=BASE_AZIMUTH+deg*Math.PI/180;assert.ok(survey.obstacleTop(s.x+ring*Math.cos(a),s.z+ring*Math.sin(a))<=10,s.id+' sector');}
  // Encoded cells must conservatively include recomputed point heights.
  for(let bin=0;bin<24;bin++)for(let ring=0;ring<12;ring++){const a=(bin+.5)*Math.PI/12,d=ring*5+2.5,x=s.x+d*Math.cos(a),z=s.z+d*Math.sin(a);assert.ok(kiteObstacleAt(table,s,x,z)+.001>=survey.obstacleTop(x,z),s.id+' table');}
 }
});
test('legacy field radii remain 85 m; generated prompts and lease slack use their own clear discs',()=>{
 for(const s of KITE_FIELDS){assert.ok(kiteSpotById(s.id));assert.equal(kiteSpotNear({x:s.x+84.9,z:s.z},s.id),true);}
 for(const s of KITE_SPOTS.filter(s=>!KITE_FIELDS.some(l=>l.id===s.id))){assert.equal(kiteSpotNear({x:s.x+s.r+7.9,z:s.z},s.id),true);assert.equal(kiteSpotNear({x:s.x+s.r+8.1,z:s.z},s.id),false);}
 assert.equal(kiteSpotNear({x:0,z:0},'unknown'),false);assert.equal(kiteSpotNear({x:NaN,z:0},'square'),false);
});
test('F13: names omit single-field indices and distinguish multiple fields in both languages',()=>{
 const counts=new Map();for(const s of KITE_SPOTS)counts.set(s.area,(counts.get(s.area)||0)+1);
 for(const lang of ['vi','en'])assert.equal(new Set(KITE_SPOTS.map(s=>s[lang])).size,KITE_SPOTS.length);
 for(const s of KITE_SPOTS){
  if(counts.get(s.area)===1){assert.doesNotMatch(s.vi,/ · 1$/);assert.doesNotMatch(s.en,/ · 1$/);assert.equal(s.vi,s.area);}
  else{assert.match(s.vi,/ · bãi [1-4]$/);assert.match(s.en,/ · field [1-4]$/);}
 }
 assert.equal(kiteSpotById('square').id,'square');assert.equal(kiteSpotNear({x:60,z:80},'square'),true);
});
test('two generator runs produce byte-identical checked-in outputs',async()=>{
 const {writeFileSync}=await import('node:fs');
 const files=['js/shared/kite_spots.js','js/hobby/kite_obst.js'];const hashes=()=>files.map(f=>createHash('sha256').update(readFileSync(new URL('../'+f,import.meta.url),'utf8').replace(/\r\n/g,'\n')).digest('hex'));
 const buffers=files.map(f=>readFileSync(new URL('../'+f,import.meta.url)));
 try{
  const original=hashes();for(let i=0;i<2;i++){execFileSync(process.execPath,['tools/gen_kite_spots.mjs'],{cwd:new URL('../',import.meta.url),stdio:'pipe'});assert.deepEqual(hashes(),original);}
 }finally{
  for(const [i,f]of files.entries())writeFileSync(new URL('../'+f,import.meta.url),buffers[i]);
 }
});
