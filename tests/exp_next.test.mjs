import test from 'node:test';
import assert from 'node:assert/strict';
import {expansionMallEntrance} from '../js/interior/exp-mall.js';
import {EXP_MALL} from '../js/lm/exp_data.js';
import {residentTrafficRoads} from '../js/tiles/traffic.js';
import {buildRoadGraph} from '../js/roadgraph.js';
import {directionAllowed} from '../js/traffic_rules.js';
import {resolveTileCollisions} from '../js/tiles/collision.js';
test('mall entrance is outside actual solid and aligned with canopy station',()=>{
 const p=expansionMallEntrance(),q={x:p.x,z:p.z,y:2};
 resolveTileCollisions({collision:new Map([['mall',[{footprint:EXP_MALL,y:2,height:16.3}]]])},q);
 assert.equal(q.x,p.x);assert.equal(q.z,p.z);
 assert.equal(p.kind,'mall');assert.equal(p.soloOnly,true);
 assert.equal(p.label,'Trung tâm thương mại');
 assert(Math.abs(Math.hypot(p.x-p.wallX,p.z-p.wallZ)-1.4)<1e-8);
 assert(p.z<Math.min(EXP_MALL[0][1],EXP_MALL[30][1]));
});
test('resident traffic deduplicates OSM IDs, keeps core deck and drops new unverified bridges',()=>{
 const a={id:42,c:'s',pts:[[0,0],[0,-100]],kind:'deck'},
 b={id:'osm:way:43',c:'s',pts:[[2000,0],[2000,-100]],traffic:{oneway:2}};
 const stores={roadnet:new Map([['8_0',[{...a,id:'osm:way:42'},b,{...b,id:'bridge',bridge:true}]],['8_-1',[b]]])};
 const roads=residentTrafficRoads([a,{...b,id:'far'}],stores);
 assert.deepEqual(roads,[a,b]);assert.equal(roads[0].kind,'deck');
 const graph=buildRoadGraph(roads,{radius:Infinity});
 const edge=graph.edges.find(e=>e.osmId===b.id);
 assert.equal(directionAllowed(edge,0),false);assert.equal(directionAllowed(edge,1),true);
 stores.roadnet.clear();assert.deepEqual(residentTrafficRoads([a],stores),[a]);
});
