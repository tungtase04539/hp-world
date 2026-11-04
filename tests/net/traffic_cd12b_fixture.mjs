import assert from 'node:assert/strict';
import {buildRoadGraph,edgePoint} from '../../js/roadgraph.js';
import {createJunctionControl} from '../../js/traffic_control.js';
import {vehicleHalfLength} from '../../js/traffic_rules.js';
export function setup(){
  // The 11 m rim link ends beyond margin 0 but within margin 2, exactly the
  // diagnosed chain/internal mismatch. Identifiers are found by geometry.
  const segments=[[-100,0,0,0],[0,0,11,0],[11,0,80,0],[80,0,180,0],
    [0,-100,0,0],[0,0,0,100],[80,-100,80,0],[80,0,80,100]];
  const roads=segments.map((v,i)=>({id:800000+i,c:'r',w:6,pts:[[v[0],v[1]],[v[2],v[3]]],traffic:{lanes:2}}));
  const graph=buildRoadGraph(roads,{radius:400});
  const junctions=[0,80].map(x=>({x,z:0,rad:10,h:2,nSt:4,signal:false,arms:[[1,0],[-1,0],[0,1],[0,-1]].map(d=>({c:'r',d,O:[x,0],hw:3,spec:{trim:5,zebra:false,stop:true}}))}));
  const jc=createJunctionControl(graph,{junctions});
  const at=(x,z)=>[...jc.state.keys()].find(j=>Math.hypot(j.x-x,j.z-z)<.01);
  const origin=at(0,0),downstream=at(80,0);assert.ok(origin&&downstream);
  const ref=(x0,z0,x1,z1)=>{
    for(let i=0;i<graph.edges.length;i++)for(const dir of [0,1]){const e=graph.edges[i],p={},q={};edgePoint(e,dir,0,p);edgePoint(e,dir,e.L,q);
      if(Math.hypot(p.x-x0,p.z-z0)<.1&&Math.hypot(q.x-x1,q.z-z1)<.1)return i*2+dir;
    }throw Error(`missing directed edge ${x0},${z0} -> ${x1},${z1}`);
  };
  const refs={entry:ref(-100,0,0,0),rim:ref(0,0,11,0),continuation:ref(11,0,80,0),exit:ref(80,0,180,0),cross:ref(0,-100,0,0),crossExit:ref(0,0,0,100)};
  function place(a,r,s){const p={};edgePoint(graph.edges[r>>1],r&1,s,p);Object.assign(a,{e:r>>1,dir:r&1,s,x:p.x-p.tz*a.latCur,z:p.z+p.tx*a.latCur,h:Math.atan2(p.tx,p.tz)});return a;}
  function vehicle(r,next,id){const c=jc.controls.get(r);assert.ok(c);return place({type:'bike',kind:'underbone',audioId:id,latCur:1.5,lat01:.5,lane:0,rb:4,prevRb:4,v:1,lim:8,stationary:0,controlPassed:null,next:{e:next>>1,dir:next&1,cos:1,turn:0}},r,c.stop-vehicleHalfLength({type:'bike'})-.7);}
  const owner=vehicle(refs.entry,refs.rim,1),front=vehicle(refs.entry,refs.crossExit,2);
  function admit(){jc.prepare([owner],0);jc.limit(owner,0);assert.ok(jc.state.get(origin).owners.has(owner));assert.equal(owner.movement.chain.at(-1).ref,refs.rim);return owner.movement;}
  function transfer(){owner.controlPassed=null;owner.next={e:refs.exit>>1,dir:refs.exit&1,cos:1,turn:0};place(owner,refs.continuation,jc.controls.get(refs.continuation).stop-1.75);
    jc.prepare([owner],1);jc.limit(owner,1);assert.ok(jc.state.get(downstream).owners.has(owner));assert.equal(owner.movement.junction,downstream);return owner.movement;}
  return {graph,jc,origin,downstream,refs,owner,front,place,vehicle,admit,transfer};
}
