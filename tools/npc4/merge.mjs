// Merge clips only when node names and rest transforms agree. Keep first mesh/PBR.
import fs from 'node:fs';
import assert from 'node:assert/strict';
function readGlb(file){const b=fs.readFileSync(file),n=b.readUInt32LE(12);return {g:JSON.parse(b.subarray(20,20+n)),bin:b.subarray(28+n)};}
function writeGlb(file,g,bin){let j=Buffer.from(JSON.stringify(g));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]);bin=Buffer.concat([bin,Buffer.alloc((4-bin.length%4)%4)]);const h=Buffer.alloc(20),bh=Buffer.alloc(8);h.writeUInt32LE(0x46546c67);h.writeUInt32LE(2,4);h.writeUInt32LE(28+j.length+bin.length,8);h.writeUInt32LE(j.length,12);h.writeUInt32LE(0x4e4f534a,16);bh.writeUInt32LE(bin.length);bh.writeUInt32LE(0x004e4942,4);fs.writeFileSync(file,Buffer.concat([h,j,bh,bin]));}
export function merge(parts,file,expectedCount=9){
 const base=readGlb(parts[0].file);base.g.animations.forEach(a=>{assert(parts[0].names[a.name],`Unknown clip ${a.name}`);a.name=parts[0].names[a.name];});
 for(const part of parts.slice(1)){
  const {g,bin}=readGlb(part.file),offset=base.bin.length;
  const map=g.nodes.map(n=>{const ids=base.g.nodes.flatMap((b,i)=>b.name===n.name?[i]:[]);assert.equal(ids.length,1,`Ambiguous node ${n.name}`);const b=base.g.nodes[ids[0]];for(const k of ['translation','rotation','scale','matrix']){
   const defaults={translation:[0,0,0],rotation:[0,0,0,1],scale:[1,1,1]},x=n[k]??defaults[k],y=b[k]??defaults[k];
   if(x===undefined||y===undefined){assert.deepEqual(x,y,`Different rest ${n.name}/${k}`);continue;}
   const same=sign=>x.length===y.length&&x.every((v,j)=>Math.abs(v-sign*y[j])<=1e-4);
   assert(same(1)||(k==='rotation'&&same(-1)),`Different rest ${n.name}/${k}`);
  }return ids[0];});
  for(let i=0;i<g.nodes.length;i++){
   const parent=g.nodes.findIndex(n=>(n.children??[]).includes(i));
   const baseParent=base.g.nodes.findIndex(n=>(n.children??[]).includes(map[i]));
   assert.equal(parent<0?-1:map[parent],baseParent,`Different hierarchy ${g.nodes[i].name}`);
  }
  const v0=base.g.bufferViews.length,a0=base.g.accessors.length;
  base.g.bufferViews.push(...g.bufferViews.map(v=>({...v,buffer:0,byteOffset:(v.byteOffset??0)+offset})));
  base.g.accessors.push(...g.accessors.map(a=>{assert(!a.sparse,'Sparse accessor unsupported');return {...a,bufferView:a.bufferView+v0};}));
  assert.equal(g.animations.length,1);
  for(const a of g.animations)base.g.animations.push({...a,name:part.role,samplers:a.samplers.map(s=>({...s,input:s.input+a0,output:s.output+a0})),channels:a.channels.map(c=>({...c,target:{...c.target,node:map[c.target.node]}}))});
  base.bin=Buffer.concat([base.bin,bin]);
 }
 // Retarget can ignore "in place" and travel metres. Gameplay locomotion
 // keeps vertical bounce and all rotations while fixing horizontal root drift.
 for(const animation of base.g.animations.filter(a=>['Walk','Run','Carry','ElderWalk','StudentWalk'].includes(a.name))){
  for(const channel of animation.channels.filter(c=>c.target.path==='translation'&&base.g.nodes[c.target.node].name==='Hips')){
   const sampler=animation.samplers[channel.sampler],a=base.g.accessors[sampler.output],v=base.g.bufferViews[a.bufferView];
   assert.equal(a.componentType,5126);assert.equal(a.type,'VEC3');assert.notEqual(sampler.interpolation,'CUBICSPLINE');
   const offset=(v.byteOffset??0)+(a.byteOffset??0),stride=v.byteStride??12;
   const start=[base.bin.readFloatLE(offset),base.bin.readFloatLE(offset+8)];
   for(let i=0;i<a.count;i++){base.bin.writeFloatLE(start[0],offset+i*stride);base.bin.writeFloatLE(start[1],offset+i*stride+8);}
   if(a.min){a.min[0]=a.max[0]=start[0];a.min[2]=a.max[2]=start[1];}
  }
 }
 base.g.buffers=[{byteLength:base.bin.length}];assert.equal(base.g.animations.length,expectedCount);assert.equal(new Set(base.g.animations.map(a=>a.name)).size,expectedCount);writeGlb(file,base.g,base.bin);
}
