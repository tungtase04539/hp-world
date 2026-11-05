// Read-only geometric explanation of the preserved b7/b9 first-cause chains.
import fs from 'node:fs';
import {setup} from '../../../tests/net/traffic_cd10_graph_fixture.mjs';
import {scan,CHAINS} from '../cd12c/overlap.mjs';
const {graph,jc}=setup(),result={};
const arg=name=>{const i=process.argv.indexOf(name);return i<0?null:process.argv[i+1];};
const cell=arg('--cell'),edgeIds=arg('--edges');
const targets=[['b7',[199,505,506]],['b9',[661,662,663,664,665,668,669]]];
const groups=edgeIds?[[cell||'custom',edgeIds.split(',').map(Number)]]:cell?[[cell,targets.find(([name])=>name===cell)?.[1]||[]]]:targets;
for(const [name,ids] of groups){
 result[name]=ids.map(id=>{const e=graph.edges[id];return {id,road:e.ri,name:e.name,osm:e.osmId,L:e.L,hw:e.hw,oneway:e.oneway,
  points:Array.from(e.xs,(x,i)=>[x,e.zs[i]]),ends:[e.a,e.b].map(n=>({id:n,...graph.nodes[n]})),
  controls:[0,1].map(dir=>{const c=jc.controls.get(id*2+dir);return c&&{stop:c.stop,junction:[c.j.x,c.j.z,c.j.rad],members:c.j.members?.length,signal:c.j.signal,ring:jc.closedRoundabouts.has(c.j)}})};});
}
// Default b7/b9 rows are unchanged. The opt-in scan is a separate property.
if(process.argv.includes('--overlap')){
 result.overlap={};for(const [name,ids]of groups){const chain=CHAINS[name]||ids.flatMap(id=>Array.from(graph.edges[id].xs,(x,i)=>[x,graph.edges[id].zs[i]]));if(!chain.length)throw Error('Supply --edges for an unknown chain');result.overlap[name]=scan(graph,jc,chain);}
}
fs.writeFileSync(process.argv[2],JSON.stringify(result));
for(const [name,rows] of Object.entries(result))if(Array.isArray(rows))console.log(name,rows.map(({id,road,name,L,controls,ends})=>({id,road,name,L,controls,ends:ends.map(n=>[n.id,n.x,n.z,n.out])})));
