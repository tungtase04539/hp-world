import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {buildRoadNet} from '../../../js/roadnet.js';
import {roadDeps} from '../../gen_cityx.mjs';
import {CITYX_TILE as T,cityxInBounds} from '../../../js/cityx_policy.js';
const {roads,deps}=roadDeps(true),net=buildRoadNet(roads,{...deps,emitRadius:5100}),byCell=new Map();
for(const j of net.junctions)if(Math.hypot(j.x,j.z)>1600&&cityxInBounds(j.x,j.z)){const key=`${Math.floor(j.x/T)},${Math.floor(j.z/T)}`;if(!byCell.has(key))byCell.set(key,[]);byCell.get(key).push(j);}
const dir=new URL('../../../content/cityx/',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',dir))),rows=[];
for(const entry of manifest.tiles){const cell=JSON.parse(gunzipSync(fs.readFileSync(new URL(entry.file,dir))));const actual=byCell.get(entry.key)||[];rows.push({key:entry.key,shipped:cell.junctions.length,current:actual.length,equal:JSON.stringify(cell.junctions)===JSON.stringify(actual)});}
const out={cells:rows.length,stale:rows.filter(r=>!r.equal).length,rows};fs.writeFileSync(process.argv[2],JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify({cells:out.cells,stale:out.stale}));if(out.stale)process.exitCode=1;
