// ROADCLEAR3 A: compose exact source undo into older, immutable road oracles.
// No fixtures or capture assertions change. Current geometry has separate tests.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {beforeRoadclear3} from './roadclear3_provenance.mjs';
const absolute=(source,url)=>source.replaceAll('import.meta.url',JSON.stringify(url.href)).replace(/from\s+(['"])(\.\.?\/[^'"]+)\1/g,(_,q,p)=>'from '+q+new URL(p,url).href+q);
const moduleURL=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
const file=new URL('../../../js/roadnet.js',import.meta.url);
const roadnet=moduleURL(absolute(beforeRoadclear3(fs.readFileSync(file,'utf8'),'js/roadnet.js'),file));
const captureFile=new URL('../cd12c/base_tables.mjs',import.meta.url);
let source=fs.readFileSync(captureFile,'utf8');
const anchor="const source=fs.readFileSync(path.join(root,'js/roadnet.js'),'utf8');";
assert.equal(source.split(anchor).length,2,'one historical capture read');
source=source.replace(anchor,"const source=beforeRoadclear3(fs.readFileSync(path.join(root,'js/roadnet.js'),'utf8'),'js/roadnet.js');");
// Keep NX79's existing observation/cancellation hook at the same return point
// when this exact source is evaluated as a data module instead of a file URL.
const done=' return {tables,net,graph,jc,data};';assert.equal(source.split(done).length,2);
source=source.replace(done,' await globalThis.__nx79CaptureBarrier?.({net,graph});'+done);
source="import {beforeRoadclear3} from '"+new URL('./roadclear3_provenance.mjs',import.meta.url).href+"';\n"+source;
export const {capture,tileHashes}=await import(moduleURL(absolute(source,captureFile)));
export async function legacyRingSurfaces(){
 const url=new URL('../../gfx/ring_lib/surface.mjs',import.meta.url),text=fs.readFileSync(url,'utf8'),anchor="import {buildRoadNet,MK} from '../../../js/roadnet.js';";
 assert.equal(text.split(anchor).length,2,'one ring roadnet import');
 return import(moduleURL(absolute(text.replace(anchor,"import {buildRoadNet,MK} from '"+roadnet+"';"),url)));
}
export async function legacyCityxTraffic(){
 const url=new URL('../../gen_cityx_traffic.mjs',import.meta.url),text=fs.readFileSync(url,'utf8'),anchor="import {buildRoadNet} from '../js/roadnet.js';";
 assert.equal(text.split(anchor).length,2,'one immutable traffic roadnet import');
 // Keep the old producer in this validator only. A global load hook would
 // leave old exports cached for later tests of the current landmark modules.
 return import(moduleURL(absolute(text.replace(anchor,"import {buildRoadNet} from '"+roadnet+"';"),url)));
}
