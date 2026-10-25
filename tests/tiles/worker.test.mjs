import test from 'node:test';
import assert from 'node:assert/strict';
import {brotliCompressSync} from 'node:zlib';
import {createHash} from 'node:crypto';

test('actual Worker handler verifies hash, enforces response limit and transfers CPU geometry',async t=>{
 const saved={self:globalThis.self,fetch:globalThis.fetch};t.after(()=>Object.assign(globalThis,saved));
 const tile={version:1,id:'8_0',bbox:[2000,0,2250,250],...Object.fromEntries(['roads','sidewalks','kerbs','junctions','buildings','landuse','water','trees','props','labels'].map(k=>[k,[]]))};
 tile.buildings=[{id:'b',p:[[2010,10],[2020,10],[2020,20],[2010,20]],holes:[],height:10}];
 const raw=Buffer.from(JSON.stringify(tile)),h=Buffer.alloc(12);h.write('HPDT');h.writeUInt16LE(1,4);h.writeUInt16LE(1,6);h.writeUInt32LE(raw.length,8);
 const packed=Buffer.concat([h,brotliCompressSync(raw)]),sha256=createHash('sha256').update(packed).digest('hex');
 let output,transfer;
 globalThis.self={postMessage(value,buffers){output=value;transfer=buffers;}};
 globalThis.fetch=async()=>new Response(packed);
 await import('../../js/tiles/worker.js');
 await self.onmessage({data:{id:1,url:'http://fixture/8_0.bin',sha256,maxBytes:packed.length}});
 assert.equal(output.id,1);assert.equal(output.result.id,'8_0');assert.equal(output.result.meshes.length,1);assert.equal(transfer.length,2);assert(output.result.meshes[0].normals.every(Number.isFinite));
 await self.onmessage({data:{id:2,url:'http://fixture',sha256:'0'.repeat(64),maxBytes:packed.length}});assert.match(output.error,/checksum/);
 await self.onmessage({data:{id:3,url:'http://fixture',sha256,maxBytes:1}});assert.match(output.error,/byte limit/);
});
