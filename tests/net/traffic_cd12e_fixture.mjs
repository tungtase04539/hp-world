// Real closure slices: supply only inaccessible context, never substitute crossing logic.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {edgePoint} from '../../js/roadgraph.js';
import {signalState,trafficNow} from '../../js/traffic_rules.js';
import {SIDEWALK_W} from '../../js/xsection.js';
const source=fs.readFileSync(new URL('../../js/traffic.js',import.meta.url),'utf8');
export const HC=8;
export const hk=(x,z)=>(Math.floor(x/HC)+4096)*8192+Math.floor(z/HC)+4096;
export function crossingHarness(graph,jc,{fp=null,hmap=new Map()}={}){
  const start=source.indexOf('  function courtWait('),end=source.indexOf('  function recoverStopped(',start);
  assert.ok(start>0&&end>start);
  const offsetPoint=(e,dir,s,lat,p)=>{edgePoint(e,dir,s,p);p.x-=p.tz*lat;p.z+=p.tx*lat;};
  return new Function('junctionControl','edges','nodes','edgePoint','signalState','trafficNow','offsetPoint','SIDEWALK_W','fp','hmap','hk','HC',
    'const _p={},_q={},world={},agents=[],hasRecoveryView=false,observer={x:0,y:3,z:0},recoverySphere={center:{set(){}}},recoveryFrustum={intersectsSphere:()=>true};\n'+
    'const outerSide=(dir,e)=>(dir===0?1:-1)*-e.partner;\n'+
    'const place=(a,p)=>offsetPoint(edges[a.e],a.dir,a.s,a.latCur,p);\n'+
    source.slice(source.indexOf('  function latFor('),source.indexOf('  const dirOK ='))+source.slice(start,end)+
    '\nreturn {cross:stepCrossing,exit:typeof stepRetired==="function"?stepRetired:null};')
    (jc,graph.edges,graph.nodes,edgePoint,signalState,trafficNow,offsetPoint,SIDEWALK_W,fp,hmap,hk,HC);
}
export function walkerLimitHarness(wmap){
  const start=source.indexOf('  function walkerLimit('),end=source.indexOf('  // NGƯỜI CHƠI',start);
  assert.ok(start>0&&end>start);
  return new Function('wmap','hk','HC',source.slice(start,end)+'\nreturn walkerLimit;')(wmap,hk,HC);
}
export function site(jc,x,z){const j=[...jc.state.keys()].find(j=>Math.hypot(j.x-x,j.z-z)<1);assert.ok(j);return j;}
export function approach(graph,jc,j,osmId,heading){
  const found=[...jc.walkControls].find(([ref,c])=>{
    if(c.j!==j||graph.edges[ref>>1].osmId!==osmId)return false;
    const p={};edgePoint(graph.edges[ref>>1],ref&1,graph.edges[ref>>1].L,p);
    return Math.cos(Math.atan2(p.tx,p.tz)-heading)>.99;
  });assert.ok(found,`approach osm=${osmId} heading=${heading}`);return {ref:found[0],c:found[1]};
}
export function walker(graph,ref,c,{mouth=false,walkV=1.1,lat01=.75,side=1}={}){
  const e=graph.edges[ref>>1],p={},lat=side*(e.hw+Math.max(.6,e.sw*lat01));
  const a={type:'walk',audioId:1,e:ref>>1,dir:ref&1,side,walkV,lat01,latCur:lat,rb:Math.abs(lat)+4,
    v:walkV,lim:walkV,crossDone:false,crossing:null,roundWaitAt:null,next:null,y:2};
  if(mouth){
    const node=graph.nodes[a.dir?e.a:e.b];edgePoint(e,a.dir,e.L,p);
    const next=node.out.find(out=>{if((out>>1)===a.e)return false;const q={};edgePoint(graph.edges[out>>1],out&1,0,q);return p.tx*q.tx+p.tz*q.tz>.7;});
    assert.notEqual(next,undefined);a.next={e:next>>1,dir:next&1,cos:1};a.s=e.L-a.rb-1;
  }else a.s=c.stop+2.6;
  offset(a,p);return a;
  function offset(a,p){edgePoint(e,a.dir,a.s,p);a.x=p.x-p.tz*lat;a.z=p.z+p.tx*lat;a.h=Math.atan2(p.tx,p.tz);}
}
