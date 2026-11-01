// Read-only geometric explanation of the preserved b7/b9 first-cause chains.
import fs from 'node:fs';
import {setup} from '../../../tests/net/traffic_cd10_graph_fixture.mjs';
const {graph,jc}=setup(),result={};
for(const [name,ids] of [['b7',[199,505,506]],['b9',[661,662,663,664,665,668,669]]]){
 result[name]=ids.map(id=>{const e=graph.edges[id];return {id,road:e.ri,name:e.name,osm:e.osmId,L:e.L,hw:e.hw,oneway:e.oneway,
  points:Array.from(e.xs,(x,i)=>[x,e.zs[i]]),ends:[e.a,e.b].map(n=>({id:n,...graph.nodes[n]})),
  controls:[0,1].map(dir=>{const c=jc.controls.get(id*2+dir);return c&&{stop:c.stop,junction:[c.j.x,c.j.z,c.j.rad],members:c.j.members?.length,signal:c.j.signal,ring:jc.closedRoundabouts.has(c.j)}})};});
}
fs.writeFileSync(process.argv[2],JSON.stringify(result));
for(const [name,rows] of Object.entries(result))console.log(name,rows.map(({id,road,name,L,controls,ends})=>({id,road,name,L,controls,ends:ends.map(n=>[n.id,n.x,n.z,n.out])})));
