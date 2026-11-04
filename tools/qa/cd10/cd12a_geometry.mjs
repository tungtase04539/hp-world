import {setup} from '../../../tests/net/traffic_cd10_graph_fixture.mjs';
import {edgePoint} from '../../../js/roadgraph.js';
import {writeGzip} from '../traffic_cd8_stream.mjs';
const {graph,jc}=setup(),rows=[];
for(const [x,z]of [[-211,116],[670.1,24.9]]){
 const j=[...jc.state.keys()].find(j=>Math.hypot(j.x-x,j.z-z)<1);
 if(!j)throw Error('Missing geometric site');
 const arms=[];
 for(const [ref,c]of jc.walkControls){if(c.j!==j)continue;const e=graph.edges[ref>>1],p={};edgePoint(e,ref&1,e.L,p);
  arms.push({osmId:e.osmId,heading:Math.atan2(p.tx,p.tz),length:e.L,hw:e.hw,sw:e.sw,stop:c.stop,zebra:c.a.spec.zebra,phase:c.phase,
   plan:c.plan&&{C:c.plan.C,off:c.plan.off,amber:c.plan.amber,allRed:c.plan.allRed,walk:c.plan.walk,phases:c.plan.phases.length}});
 }
 rows.push({position:[j.x,j.z],signal:!!j.signal,members:j.members.length,court:jc.walkTurnbackBoxes.has(j),arms});
}
await writeGzip(process.argv[2],rows);
