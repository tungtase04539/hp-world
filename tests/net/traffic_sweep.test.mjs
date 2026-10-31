import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRoadGraph} from '../../js/roadgraph.js';
import {laneTurnMode,laneTurnPoint} from '../../js/traffic_path.js';
import {createMovementConflicts} from '../../js/traffic_movements.js';

test('lateral bins retain the actual curve branch at an oblique DBP divergence',()=>{
 const g=buildRoadGraph([
  {c:'p',hw:8.45,traffic:{lanes:2},pts:[[-52,-676],[-177,-628]]},
  {c:'p',hw:6.5,traffic:{lanes:2,oneway:1},pts:[[-177,-628],[-211,-577]]},
  {c:'s',hw:5,traffic:{lanes:2},pts:[[-177,-628],[-245,-596]]},
 ]);
 const i=g.edges.findIndex(e=>e.xs[0]===-52),k=g.edges.findIndex(e=>e.xs.at(-1)===-245),e=g.edges[i],en=g.edges[k];
 const radius=7.23386553209275,entryLat=1.5056363636363628,exitLat=.8909090909090904;
 assert.equal(laneTurnMode(e,0,en,0,radius,entryLat,exitLat),'cubic');
 assert.equal(laneTurnMode(e,0,en,0,7,1.5,1),'quadratic','this fixture straddles the real branch boundary');
 const stop=e.L-18,controls=new Map([[i*2,{stop,j:{rad:12}}]]),conflicts=createMovementConflicts(g,controls);
 const m={approach:i*2,next:k*2,e:i,dir:0,nextE:k,nextDir:0,entryLane:0,exitLane:0,entryLat,exitLat,radius,type:'bike',halfLength:1.05,halfWidth:.48};
 const binned=conflicts.sweep(m),exact={};let maxError=0;
 for(const p of binned.points){const u=p.pos+stop-e.L;if(Math.abs(u)>radius-.5)continue;
  laneTurnPoint(e,0,en,0,u,radius,entryLat,exitLat,exact);
  maxError=Math.max(maxError,Math.hypot(p.x-exact.x,p.z-exact.z));
 }
 assert.ok(maxError<.35,`the binned sweep must track the actual body path (error ${maxError} m)`);
 assert.equal(conflicts.sweep(m),binned,'the selected geometry is cached');
});
