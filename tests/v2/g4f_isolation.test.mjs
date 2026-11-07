import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {foodMiniGames,mountFoodJob} from '../../js/jobs4/food/index.js';
import {brandHits} from '../../tools/ci_brand_grep.mjs';

const root=new URL('../../',import.meta.url);
const own=['js/shared/v2/jobs/food/index.js','js/shared/v2/jobs/food/counter.js','js/shared/v2/jobs/food/authority.js','server/src/game/jobs4/food.js','js/v2/solo/food.js','js/jobs4/food/index.js'];
const inFood=p=>p.startsWith('js/shared/v2/jobs/food/')||p.startsWith('js/jobs4/food/')||own.includes(p);
const walk=dir=>readdirSync(new URL(dir,root),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(dir+e.name+'/'):e.isFile()?[dir+e.name]:[]);
test('G4f six immutable mini-game mounts dispatch only known jobs with typed errors',()=>{
  assert.ok(Object.isFrozen(foodMiniGames));assert.deepEqual(Object.keys(foodMiniGames).sort(),['banh_da_cua','banh_mi_que','ca_phe','nem_cua_be','phu_bep','tra_da']);
  for(const mount of Object.values(foodMiniGames))assert.equal(typeof mount,'function');
  assert.equal(mountFoodJob('unknown',{}).code,'unknown_job');assert.equal(mountFoodJob('banh_mi_que',{}).ok,false);
});
test('G4f flag-off scan finds no incoming food imports outside the explicit G4 boundary',()=>{
  for(const p of [...walk('js/'),...walk('server/src/'),'index.html']){
    if(inFood(p)||/^(?:js\/v2\/integration\/|server\/src\/game\/v2\/(?:integration|features)\/)/.test(p)||!/\.(?:m?js|html)$/.test(p))continue;
    assert.doesNotMatch(readFileSync(new URL(p,root),'utf8'),/(?:import|export)[^;\n]*(?:jobs\/food\/|jobs4\/food|solo\/food\.js|jobs_food)/,p);
  }
});
test('G4f importing every added runtime module registers no global, route, listener or timer',()=>{
  const modules=[...new Set([...walk('js/shared/v2/jobs/food/'),...walk('js/jobs4/food/'),...own])].filter(p=>p.endsWith('.js'));
  const code=`await import('three');
  const fail=()=>{throw Error('import side effect')};
  for(const key of ['window','document','navigator'])Object.defineProperty(globalThis,key,{configurable:true,get:fail});
  for(const key of ['setTimeout','setInterval','setImmediate','requestAnimationFrame','addEventListener'])globalThis[key]=fail;
  EventTarget.prototype.addEventListener=fail;
  const before=Reflect.ownKeys(globalThis);
  for(const file of ${JSON.stringify(modules)})await import('./'+file);
  if(JSON.stringify(before)!==JSON.stringify(Reflect.ownKeys(globalThis)))throw Error('new global');console.log('PASS inert G4f imports');`;
  const r=spawnSync(process.execPath,['--import','./tests/net/register.mjs','--input-type=module','-e',code],{cwd:root,encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/PASS inert G4f imports/);
});
test('G4f new modules use explicit ports without service owners, brands, pictographs or SVG text',()=>{
  for(const p of own){const s=readFileSync(new URL(p,root),'utf8');assert.deepEqual(brandHits(s),[],p);assert.doesNotMatch(s,/\p{Extended_Pictographic}|<(?:text|tspan)\b/u,p);
    assert.doesNotMatch(s,/from\s*['"][^'"]*(?:so16|npc12|shop4|services4)|localStorage|sessionStorage|proofs\.resolve|resolveOrder/,p);
    if(p.includes('/shared/'))assert.doesNotMatch(s,/\b(?:document|window|navigator)\b|node:|Date\.now|Math\.random|performance\.now/,p);
  }
});
test('G4f isolated stage uses actual G2 runner, G14 kit and scoped mount; shooter uses one helper session',()=>{
  const stage=readFileSync(new URL('tools/qa/g4f_stage.html',root),'utf8'),shots=readFileSync(new URL('tools/qa/g4f_shots.mjs',root),'utf8');
  for(const needle of ['createRunner','createV2Kit','createFoodPresentation','mountFoodJob','banh_mi_que'])assert.ok(stage.includes(needle),needle);
  assert.doesNotMatch(stage,/js\/main\.js|localStorage|setInterval/);assert.match(shots,/connectOverCDP/);assert.match(shots,/--helper/);assert.match(shots,/--out/);
  assert.doesNotMatch(shots,/chromium\.launch|video:|tracing\.start/);
});
