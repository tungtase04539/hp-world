import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import {createHash} from 'node:crypto';
import {packed,hashInput} from './fixtures/gfx_xb8a/synthetic.mjs';
import {decodeHorizonTile,ensureHorizonTile,clearHorizonTileCache,mergeHorizonBuffers} from '../js/horizon_worker.js';
const hash=b=>createHash('sha256').update(new Uint8Array(b)).digest('hex');
test('XB8a remaps in place, roof normal boundary 89, lower index tie, deterministic bytes',async()=>{
 const {remapHorizonColours}=await import('../js/gfx/lod/horizon_buffers.js');const b=packed(),n=12,p=new Float32Array(b,4,n*3),normal=new Int8Array(b,4+n*12,n*3),c=new Uint8Array(b,4+n*15,n*3),before=new Uint8Array(b.slice(0,4+n*15));
 normal[1]=89;normal[4]=88;c.set([1,0,0,1,0,0]);const prefix=new Uint8Array(b.slice(0,4+n*15)),data={roofs:[[0,0,0],[2,0,0]],walls:[[2,0,0],[0,0,0]]};
 assert.equal(remapHorizonColours(p,normal,c,data),c);assert.deepEqual([...c.slice(0,6)],[0,0,0,2,0,0]);assert.equal(b.byteLength,4+n*18);assert.deepEqual(new Uint8Array(b,0,4+n*15),prefix);
 const copy=c.slice();remapHorizonColours(p,normal,c,data);assert.deepEqual(c,copy);assert.ok(before.length>0);
 assert.throws(()=>remapHorizonColours(p,normal,c.subarray(0,3),data),/length/);
});
test('XB8a worker mode caches are isolated in both orders, core/tall/adjoining bytes preserved',async t=>{
 const original=globalThis.fetch;t.after(()=>{globalThis.fetch=original;clearHorizonTileCache();});let calls=0;globalThis.fetch=async()=>{calls++;return new Response(packed());};
 const base=JSON.parse(await fs.readFile(new URL('./fixtures/gfx_xb8a/base.json',import.meta.url)));
 for(const order of [[undefined,'gfx2'],['gfx2',undefined]]){clearHorizonTileCache();const result={};for(const mode of order){const m={...hashInput,...(mode?{mode}:{})};const tile=await ensureHorizonTile(m);result[mode||'legacy']=tile;assert.equal(await ensureHorizonTile(m),tile);}
 const a=result.legacy,g=result.gfx2;assert.equal(hash(a.b),base.decoded);assert.notEqual(hash(a.b),hash(g.b),'mode changes authored colours');assert.deepEqual(new Uint8Array(a.b,0,4+a.n*15),new Uint8Array(g.b,0,4+g.n*15));assert.equal(g.b.byteLength,a.b.byteLength);assert.deepEqual(g.landmark,a.landmark);
 const merged=mergeHorizonBuffers([{...g,core:true},{...g,x:1,core:false}]);assert.equal(merged.n,24);assert.equal(merged.b.byteLength,4+24*18);assert.deepEqual([...merged.core.slice(0,12)],Array(12).fill(1));assert.deepEqual([...merged.core.slice(18,21)],[1,1,1]);assert.equal(new Float32Array(merged.b,4,72)[36],1000);
 }
 assert.equal(calls,4,'one decode per mode per order');
});
test('XB8a malformed packed buffers reject without cache publication',async t=>{const original=fetch;t.after(()=>{globalThis.fetch=original;clearHorizonTileCache();});for(const b of [new ArrayBuffer(0),new ArrayBuffer(3),new Uint8Array([9,0,0,0]).buffer]){clearHorizonTileCache();globalThis.fetch=async()=>new Response(b);await assert.rejects(decodeHorizonTile({...hashInput,mode:'gfx2'}),/Invalid HLOD/);}});

test('XB8a late legacy worker response for the same key cannot overwrite or remap the published gfx2 buffer',async t=>{
 const original={fetch:globalThis.fetch,self:globalThis.self},replies=[];
 globalThis.self={postMessage:m=>replies.push(m)};
 const worker=await import('../js/horizon_worker.js?xb8a-late-response');
 t.after(()=>{Object.assign(globalThis,original);worker.clearHorizonTileCache();});
 let releaseLegacy,enteredLegacy;const entered=new Promise(resolve=>{enteredLegacy=resolve;});let requests=0;
 globalThis.fetch=async url=>{requests++;if(url==='fixture:late-legacy'){enteredLegacy();return new Promise(resolve=>{releaseLegacy=()=>resolve(new Response(packed()));});}return new Response(packed());};
 // Start the old mode first and deliberately deliver it after gfx2 publishes.
 const late=self.onmessage({data:{...hashInput,url:'fixture:late-legacy',kind:'tile',id:1}});await entered;
 // This is the dispose/mode-change boundary: the old worker is still in flight,
 // but its decoded cache must not become the gfx2 entry after the boundary.
 worker.clearHorizonTileCache();
 const request={...hashInput,mode:'gfx2'};
 await self.onmessage({data:{...request,kind:'tile',id:2}});
 const gfx2=await worker.ensureHorizonTile(request),before=hash(gfx2.b);
 assert.deepEqual(replies.map(r=>r.id),[2],'gfx2 response is delivered first');
 assert.equal(hash(replies[0].b),before);assert.equal(requests,2);
 releaseLegacy();await late;
 assert.deepEqual(replies.map(r=>r.id),[2,1],'old request responds after gfx2');
 const legacy=await worker.ensureHorizonTile(hashInput);
 assert.notEqual(hash(legacy.b),before,'fixture must distinguish legacy from the remapped palette');
 assert.equal(hash(replies[1].b),hash(legacy.b));
 assert.strictEqual(await worker.ensureHorizonTile(request),gfx2,'late legacy publication cannot replace the gfx2 cache entry');
 assert.equal(hash(gfx2.b),before,'cached gfx2 bytes must not be remapped or mutated again');
 assert.equal(requests,2,'neither cache hit decodes/remaps again');
});
