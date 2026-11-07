import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Scene, Group, Mesh, BoxGeometry, CircleGeometry, MeshBasicMaterial } from 'three';
import { collectContactCasters, createContactShadows } from '../js/gfx/shadow/contact.js';

test('XB4b contact audit names covered traffic/remote/player and uncovered props/tagged actors',()=>{
 const scene=new Scene(),npc=new Group();npc.name='npc_without_contact';npc.userData.gfxSys='npc';npc.add(new Mesh(new BoxGeometry(),new MeshBasicMaterial()));scene.add(npc);
 const lists={cars:[{x:1,z:2,heading:0}],bikes:[],bikesCov:[],walkI:[{x:4,z:5}],standI:[],sitI:[],stoolI:[],cartI:[]};const a=collectContactCasters({scene,propsLists:lists});
 for(const name of ['traffic','remote_avatars','player'])assert.ok(a.audit.some(r=>r.name===name&&r.covered));
 for(const name of ['cars','bikes','bikesCov','walkI','standI','sitI','stoolI','cartI','npc_without_contact'])assert.ok(a.audit.some(r=>r.name===name&&!r.covered));
 assert.equal(a.sources.find(s=>s.name==='cars').list,lists.cars);assert.equal(a.sources.find(s=>s.name===npc.name).object,npc);
});
test('XB4b one contact mesh reuses hp-kit-shadow and preallocated storage across refresh frames',()=>{
 const list=Array.from({length:1000},(_,i)=>({x:i%30,z:Math.floor(i/30),heading:i*.1})),casters=collectContactCasters({propsLists:{cars:list}});
 const api=createContactShadows({profile:'T3',casters,maxInstances:32}),mesh=api.mesh;assert.ok(mesh.isInstancedMesh);assert.equal(mesh.material.customProgramCacheKey(),'hp-kit-shadow');assert.equal(mesh.castShadow,false);const array=mesh.instanceMatrix.array,alpha=mesh.geometry.getAttribute('aShA').array,work=api.info().workBuffers;
 assert.doesNotMatch(api.update.toString(),/\bnew\b|Array\.from|\.(?:map|filter|slice|sort)\(/);
 for(let i=0;i<200;i++){api.update({camera:{position:{x:i*.2,y:1,z:0}}});assert.equal(mesh.instanceMatrix.array,array);assert.equal(mesh.geometry.getAttribute('aShA').array,alpha);assert.equal(api.info().workBuffers,work);assert.ok(mesh.count<=32);}
 const n=api.stats().refreshes;for(let i=0;i<50;i++)api.update({camera:{position:{x:39.8,y:1,z:0}}});assert.equal(api.stats().refreshes,n);api.dispose();
});
test('XB4b recognizes existing procedural/ridden disks, preserves uncovered siblings and follows selected actors',()=>{
 const scene=new Scene(),root=new Group();root.name='mixed_npc';root.userData.gfxSys='npc';scene.add(root);
 const covered=new Group(),actor=new Mesh(new BoxGeometry(1,2,1),new MeshBasicMaterial());covered.add(new Mesh(new CircleGeometry(.4),new MeshBasicMaterial({color:0,transparent:true,depthWrite:false})));root.add(covered,actor);scene.updateMatrixWorld();
 const casters=collectContactCasters({scene}),row=casters.audit.find(r=>r.name==='mixed_npc');assert.equal(row.existingBranches,1);assert.equal(row.uncoveredBranches,1);assert.equal(casters.records.length,1);
 const c=createContactShadows({profile:'T1',casters});c.update({camera:{position:{x:0,z:0}}});assert.equal(c.mesh.count,1);actor.position.x=3;scene.updateMatrixWorld();c.update({camera:{position:{x:0,z:0}}});assert.equal(c.mesh.instanceMatrix.array[12],3);c.dispose();
});
test('XB4b existing player/remote contacts are not duplicated and terrain height is queried for lists',()=>{
 const scene=new Scene(),player=new Group(),remote=new Mesh(new BoxGeometry(),new MeshBasicMaterial());player.name='player';player.userData.gfxSys='actors';remote.name='mp_walk';remote.userData.gfxSys='actors';
 player.add(new Mesh(new BoxGeometry(),new MeshBasicMaterial()),new Mesh(new CircleGeometry(.4),new MeshBasicMaterial({color:0,transparent:true,depthWrite:false})));scene.add(player,remote);
 const casters=collectContactCasters({scene,propsLists:{cars:[{x:2,z:4}]},world:{surfaceY:(x,z,y)=>x+z+y+1}});assert.equal(casters.records.length,1);
 const c=createContactShadows({profile:'T1',casters});c.update({camera:{position:{x:0,z:0}}});assert.equal(c.mesh.instanceMatrix.array[13],7);c.dispose();
});
test('XB4b modules import without browser globals and no game module imports shadows',async()=>{
 const before={window:globalThis.window,document:globalThis.document};delete globalThis.window;delete globalThis.document;
 try{for(const name of ['csm','cache','contact','index'])await import(`../js/gfx/shadow/${name}.js?inert`);}finally{Object.assign(globalThis,before);}
 function scan(dir){for(const row of fs.readdirSync(dir,{withFileTypes:true})){const p=dir+'/'+row.name;if(p==='js/gfx/shadow')continue;if(row.isDirectory())scan(p);else if(p.endsWith('.js'))assert.ok(['js/daynight.js','js/weatherfx.js','js/gfx/index.js','js/gfx/xb4_install.js'].includes(p)||!/from\s+['"][^'"]*(?:\/shadow\/|shadow\/index\.js)/.test(fs.readFileSync(p,'utf8')),p);}}
 scan('js');
});
