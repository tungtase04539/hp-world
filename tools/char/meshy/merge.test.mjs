import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {merge} from './merge.mjs';
function fixture(file,nodes,target,value,name){
 const values=Array.isArray(value)?value:[value],width=Array.isArray(value)?3:1,count=values.length/width;
 const bin=Buffer.alloc(count*4+values.length*4);for(let i=0;i<count;i++)bin.writeFloatLE(i,i*4);values.forEach((v,i)=>bin.writeFloatLE(v,count*4+i*4));
 const g={asset:{version:'2.0'},buffers:[{byteLength:bin.length}],bufferViews:[{buffer:0,byteOffset:0,byteLength:count*4},{buffer:0,byteOffset:count*4,byteLength:values.length*4}],accessors:[{bufferView:0,componentType:5126,type:'SCALAR',count},{bufferView:1,componentType:5126,type:width===3?'VEC3':'SCALAR',count}],nodes,animations:[{name,samplers:[{input:0,output:1}],channels:[{sampler:0,target:{node:target,path:'translation'}}]}]};
 let j=Buffer.from(JSON.stringify(g));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]);const h=Buffer.alloc(20),b=Buffer.alloc(8);h.writeUInt32LE(0x46546c67);h.writeUInt32LE(2,4);h.writeUInt32LE(28+j.length+bin.length,8);h.writeUInt32LE(j.length,12);h.writeUInt32LE(0x4e4f534a,16);b.writeUInt32LE(bin.length);b.writeUInt32LE(0x004e4942,4);fs.writeFileSync(file,Buffer.concat([h,j,b,bin]));
}
test('merge remaps reordered nodes and appended sampler buffers without changing first skeleton',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'meshy-merge-')),a=path.join(dir,'a.glb'),b=path.join(dir,'b.glb'),out=path.join(dir,'out.glb');
 const nodes=[{name:'Hips',translation:[0,1,0]},{name:'Hand'}];
 fixture(a,nodes,0,3,'Library');fixture(b,[nodes[1],nodes[0]],0,7,'Generated');
 merge([{file:a,names:{Library:'Wave'}},{file:b,role:'Phone'}],out,2);
 const bytes=fs.readFileSync(out),n=bytes.readUInt32LE(12),g=JSON.parse(bytes.subarray(20,20+n)),bin=bytes.subarray(28+n);
 assert.deepEqual(g.nodes,nodes);assert.deepEqual(g.animations.map(x=>x.name),['Wave','Phone']);
 assert.equal(g.animations[1].channels[0].target.node,1);assert.equal(g.animations[1].samplers[0].output,3);
 assert.equal(bin.readFloatLE(g.bufferViews[3].byteOffset),7);assert.equal(bin.readFloatLE(g.bufferViews[1].byteOffset),3);
 fixture(b,[{name:'Hand'},{name:'Hips',translation:[0,2,0]}],0,7,'Generated');
 assert.throws(()=>merge([{file:a,names:{Library:'Wave'}},{file:b,role:'Phone'}],out,2),/Different rest/);
 fixture(b,[{...nodes[1],children:[1]},nodes[0]],0,7,'Generated');
 assert.throws(()=>merge([{file:a,names:{Library:'Wave'}},{file:b,role:'Phone'}],out,2),/Different hierarchy/);
 fixture(b,[nodes[1],nodes[0]],0,7,'Generated');
 assert.throws(()=>merge([{file:a,names:{Library:'Wave'}},{file:b,role:'Wave'}],out,2));
});

test('locomotion fixes only horizontal Hips drift and retains source archive and vertical bounce',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'meshy-root-')),a=path.join(dir,'a.glb'),out=path.join(dir,'out.glb');
 fixture(a,[{name:'Hips'}],0,[1,10,2,100,20,900],'Generated');const original=fs.readFileSync(a);
 merge([{file:a,names:{Generated:'Run'}}],out,1);
 const b=fs.readFileSync(out),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=b.subarray(28+n),v=g.bufferViews[1];
 assert.deepEqual(Array.from({length:6},(_,i)=>bin.readFloatLE(v.byteOffset+i*4)),[1,10,2,1,20,2]);
 assert.deepEqual(fs.readFileSync(a),original);
});
test('optional locomotion set keeps a new happy-walk in place without changing defaults',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'meshy-happy-')),a=path.join(dir,'a.glb'),out=path.join(dir,'out.glb');
 fixture(a,[{name:'Hips'}],0,[1,10,2,100,20,900],'Generated');
 const values=()=>{const b=fs.readFileSync(out),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=b.subarray(28+n);return Array.from({length:6},(_,i)=>bin.readFloatLE(g.bufferViews[1].byteOffset+i*4));};
 merge([{file:a,names:{Generated:'WalkHappy'}}],out,1);
 assert.deepEqual(values(),[1,10,2,100,20,900]);
 merge([{file:a,names:{Generated:'WalkHappy'}}],out,1,['Walk','Run','WalkHappy']);
 assert.deepEqual(values(),[1,10,2,1,20,2]);
});
