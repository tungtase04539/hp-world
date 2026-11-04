// Includes adjacent pairs: sharing a node alone must not hide parallel bodies.
import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {capture} from './base_tables.mjs';
import {scan,CHAINS} from './overlap.mjs';
const result={};
for(const [label,spot]of [['e3-b7','b7'],['e3-b9','b9']]){
 const {graph,jc}=await capture('/work/e3-sources/'+label),r=scan(graph,jc,CHAINS[spot]);
 result[label]={...r,adjacentOverlaps:r.pairs.filter(p=>p.adjacent&&p.twoWay&&p.overlap>.5)};
}
fs.writeFileSync('/work/evidence/e3/attempt-overlaps.json.gz',gzipSync(JSON.stringify(result),{level:9}));
console.log(JSON.stringify(Object.fromEntries(Object.entries(result).map(([k,r])=>[k,{violations:r.violations.length,adjacentOverlaps:r.adjacentOverlaps}]))));
