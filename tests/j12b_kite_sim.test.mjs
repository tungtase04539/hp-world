import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createKiteState,launchKite,stepKite,kitePosition,resolveKite} from '../js/hobby/kite_sim.js';
import {kiteWind,kiteSkyOk,kiteEquilibrium,kiteSeaBreeze,KITE_WIND_BASE} from '../js/shared/kite.js';
import {kiteObstacleAt} from '../js/hobby/kite_obst.js';
const hand={x:0,y:1.18,z:0},wind={ms:5,dx:1,dz:0};
function tick(s,n,ms,steer=0,line=0){for(let i=0;i<n;i++){stepKite(s,1/60,ms,steer,line);kitePosition(s,wind,hand);resolveKite(s,1/60,0,-Infinity);}return s;}
test('steady wind reaches its equilibrium in six seconds',()=>{
 const s=tick(launchKite(createKiteState()),360,5);
 assert.equal(s.mode,'flying');assert.ok(Math.abs(s.theta-kiteEquilibrium(5,0))<.01);
});
test('light wind stalls, falls and lands; reeling supplies real apparent wind',()=>{
 const s=launchKite(createKiteState()),seen=new Set();
 for(let i=0;i<600;i++){tick(s,1,1.5);seen.add(s.mode);}
 for(const mode of ['stall','falling','landed'])assert.ok(seen.has(mode),mode);
 const saved=launchKite(createKiteState());saved.L=60;tick(saved,600,1.8,0,-1);
 assert.equal(saved.mode,'flying');assert.ok(saved.altitude>10);assert.ok(Math.abs(saved.reelSpeed-2.5)<1e-9);
 assert.ok(Math.abs(saved.L-35)<1e-9);
});
test('steering is bounded, changes azimuth, costs elevation and line stays within 3–60 m',()=>{
 const left=launchKite(createKiteState()),right=launchKite(createKiteState());
 for(let i=0;i<4000;i++){stepKite(left,1/60,7,-1,1);stepKite(right,1/60,7,1,-1);}
 assert.equal(left.phi,-1.25);assert.equal(right.phi,1.25);assert.equal(left.L,60);assert.equal(right.L,3);
 assert.ok(left.theta<kiteEquilibrium(7,0));
});
test('a low pass over the polar obstacle bin tangles, with no false obstacle beyond 60 m',()=>{
 const table=new Uint8Array(288),spot={x:0,z:0},s=launchKite(createKiteState());s.L=20;s.theta=.1;
 table[3]=16;kitePosition(s,wind,hand);
 const top=kiteObstacleAt(table,spot,s.x,s.z);assert.equal(top,8);resolveKite(s,1/60,0,top);
 assert.equal(s.mode,'tangled');assert.equal(kiteObstacleAt(table,spot,70,0),0);
});
test('high flight achievement latches after eight continuous seconds, never after broken intervals',()=>{
 const s=launchKite(createKiteState());s.L=40;let edges=0,last=false;
 for(let i=0;i<1500;i++){tick(s,1,5);if(s.experience&&!last)edges++;last=s.experience;}
 assert.equal(edges,1);assert.ok(s.best>10);
 const low=launchKite(createKiteState());low.y=11;resolveKite(low,7,0,-Infinity);low.y=9;resolveKite(low,1,0,-Infinity);low.y=11;resolveKite(low,7,0,-Infinity);assert.equal(low.experience,false);
});
test('wind is deterministic, normalized and bounded by the published gust formula',()=>{
 const weather={wind:.5,windVector:{x:1,z:.3}},a={ms:0,dx:0,dz:0},b={ms:0,dx:0,dz:0};
 const base=KITE_WIND_BASE+5+1.8+.8;
 for(let t=0;t<2_000_000;t+=1379){kiteWind(t,weather,15,1,a);kiteWind(t,weather,15,1,b);assert.deepEqual(a,b);assert.ok(a.ms>=base*.72&&a.ms<=base*1.28);assert.ok(Math.abs(Math.hypot(a.dx,a.dz)-1)<1e-12);}
 assert.equal(kiteSeaBreeze(0),0);assert.equal(kiteSeaBreeze(12),0);assert.equal(kiteSeaBreeze(15),1);assert.equal(kiteSeaBreeze(18),0);
 for(const hour of [0,6,12,16,21])assert.equal(kiteSkyOk({state:'clear',hour,wind:0,precipitation:0}),true);
 for(const state of ['thunderstorm','showers'])assert.equal(kiteSkyOk({state,precipitation:0}),false);
 assert.equal(kiteSkyOk({state:'drizzle',precipitation:.16}),false);
});
test('10,000 active simulation steps retain less than 64 KiB after GC',()=>{
 const code=`import {createKiteState,launchKite,stepKite,kitePosition,resolveKite} from './js/hobby/kite_sim.js';
 const s=launchKite(createKiteState()),w={ms:5,dx:1,dz:0},h={x:0,y:1.18,z:0};s.L=40;
 function run(){for(let i=0;i<10000;i++){stepKite(s,1/60,5,0,0);kitePosition(s,w,h);resolveKite(s,1/60,0,-Infinity);}}
 for(let i=0;i<10;i++)run();global.gc();const before=process.memoryUsage().heapUsed;run();global.gc();console.log(process.memoryUsage().heapUsed-before);`;
 const r=spawnSync(process.execPath,['--expose-gc','--input-type=module','-e',code],{cwd:new URL('../',import.meta.url),encoding:'utf8'});
 assert.equal(r.status,0,r.stderr);assert.ok(Number(r.stdout)<65536,r.stdout);
});
test('marked per-frame paths use reusable state, with no allocation expressions',()=>{
 const files=['js/shared/kite.js',...readdirSync(new URL('../js/hobby/',import.meta.url)).filter(f=>/^kite_.*\.js$/.test(f)).map(f=>'js/hobby/'+f)];
 let count=0;
 for(const file of files){const source=readFileSync(new URL('../'+file,import.meta.url),'utf8');for(const match of source.matchAll(/\/\/ @frame\r?\n([\s\S]*?)\/\/ @endframe/g)){
   count++;const body=match[1];assert.doesNotMatch(body,/\bnew\s|\.clone\s*\(|\.(?:map|filter)\s*\(|JSON\.|`/,file);
   assert.doesNotMatch(body,/(?:=|return|\()\s*(?:\[|\{)/,file+' literal');
 }}
 assert.ok(count>=15);
});

test('a failed three-second launch really falls in marginal wind, and a stronger pull can rescue it',()=>{
 const s=launchKite(createKiteState());tick(s,190,2.6);assert.equal(s.mode,'falling');tick(s,300,2.6);assert.equal(s.mode,'landed');
 const rescue=launchKite(createKiteState());tick(rescue,185,2.6);assert.equal(rescue.mode,'falling');tick(rescue,15,2.6,0,-1);assert.equal(rescue.mode,'flying');
});
