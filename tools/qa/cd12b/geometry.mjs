// Geometric identifiers for diagnosis and geometry-selected regression fixtures.
import {setup} from '../../../tests/net/traffic_cd10_graph_fixture.mjs';
const {graph,jc}=setup();
const centers=[[-541,-470],[-615,-353],[1104,-456],[1119.574705882353,-445.81117647058824]];
for(const [x,z]of centers){const j=[...jc.state.keys()].sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0];
 const edges=new Set();for(const [ref,c]of jc.controls)if(c.j===j){edges.add(ref>>1);for(const r of graph.nodes[(ref&1)?graph.edges[ref>>1].a:graph.edges[ref>>1].b].out)edges.add(r>>1);}
 console.log(JSON.stringify({junction:{x:j.x,z:j.z,rad:j.rad,signal:j.signal,members:j.members?.length},controls:[...jc.controls].filter(([r,c])=>c.j===j).map(([r,c])=>({ref:r,stop:c.stop,d:c.a.d})),edges:[...edges].map(i=>{const e=graph.edges[i];return {id:i,osmId:e.osmId,L:e.L,a:e.a,b:e.b,xs:[...e.xs],zs:[...e.zs],c:e.c,oneway:e.oneway};})}));
}
