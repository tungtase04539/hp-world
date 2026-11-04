import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {capture} from './base_tables.mjs';
const rootAt=process.argv.indexOf('--root');
const {tables}=await capture(rootAt<0?process.cwd():process.argv[rootAt+1]),base=JSON.parse(fs.readFileSync('tests/net/traffic_cd12c_base_tables.json'));
const key=e=>JSON.stringify([e.osmId,e.ri,e.points]);
const old=new Map(base.edges.map(e=>[key(e),e]));
const newKeys=new Set(tables.edges.map(key));
const edges=tables.edges.flatMap(e=>{const b=old.get(key(e));return b&&b.id!==e.id?[{oldEdge:b.id,newEdge:e.id,oldKeys:[2*b.id,2*b.id+1],newKeys:[2*e.id,2*e.id+1],ri:e.ri,osmId:e.osmId,points:e.points}]:[];});
const removed=base.edges.filter(e=>!newKeys.has(key(e))),added=tables.edges.filter(e=>!old.has(key(e)));
const stops=[];for(const [k,rows]of Object.entries(base.stops))for(const [i,b]of rows.entries()){const a=tables.stops[k]?.[i];if(!a||a.s!==b.s||a.ref!==b.ref)stops.push({geometryKey:k,before:b,after:a||null});}
const result={edges,removed,added,stops};fs.writeFileSync(process.argv[2],gzipSync(JSON.stringify(result),{level:9}));console.log(JSON.stringify({renumberedEdges:edges.length,removed:removed.length,added:added.length,changedControlLabelsOrStops:stops.length}));
