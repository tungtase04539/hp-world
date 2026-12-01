import { gitHas } from './helpers/env_gate.mjs';
// SHIP 19/11 (tests/e10_hermetic_census): tệp này đọc đối tượng Git ghim; thiếu đối tượng thì báo ENV rõ ràng thay vì lỗi khó hiểu.
for (const spec of [process.env.NQTAIL1_BASE, process.env.NQLOW1_BASE].filter(Boolean)) if (!gitHas(spec + '^{commit}')) throw new Error('ENV: thiếu đối tượng Git ' + spec);
await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const url=new URL('../js/lm/place_signs.js',import.meta.url);
const source=process.env.NQTAIL1_BASE?execFileSync('git',['show',process.env.NQTAIL1_BASE+':js/lm/place_signs.js'],{encoding:'utf8',timeout:10000}):fs.readFileSync(url,'utf8');
const api=await import('data:text/javascript;base64,'+Buffer.from(source.replace(/(from\s*['"])(\.[^'"]+)(['"])/g,(_,a,b,c)=>a+new URL(b,url).href+c)).toString('base64'));
const {PLACE_SIGN_GEOMETRY:G}=await import('../js/lm/place_sign_face.js');
const safe={road:false,water:false,insideSolid:false,obstructed:false,stairs:false,crossing:false,kerbDistance:2.5,walkable:true,sidewalk:true,y:2.25,surface:.25};
test('NQTAIL1 the nearest THPT sign post clears the actual gate axis by at least 1.6 m',()=>{
 for(const normal of [[0,1],[1,0],[.6,.8]]){
  const row=api.solveSignPlacement({id:'thptnq',entrance:[-198.25,274.6],normal},()=>safe);
  assert.ok(row);const dx=row.position[0]-row.entrance[0],dz=row.position[1]-row.entrance[1];
  const postDistances=[-1,1].map(sign=>Math.abs(dx*normal[1]-dz*normal[0]+sign*G.posts.spacing/2));
  assert.ok(Math.min(...postDistances)>=1.6-1e-9,JSON.stringify(postDistances));
  assert.ok(Math.min(...postDistances)<=2.5);assert.equal(row.onSidewalk,true);
  assert.deepEqual(row.normal,normal);
 }
});
test('NQTAIL1 keeps other entrances and placement rejection rules',()=>{
 for(const id of ['opera','cathedral','thcsnq'])assert.equal(api.solveSignPlacement({id,entrance:[0,0],normal:[0,1]},()=>safe).sideOffset,2);
 for(const key of ['road','water','insideSolid','obstructed','stairs','crossing'])assert.equal(api.solveSignPlacement({id:'thptnq',entrance:[0,0],normal:[0,1]},()=>({...safe,[key]:true})),null,key);
});
