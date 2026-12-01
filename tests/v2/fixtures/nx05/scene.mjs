import * as THREE from 'three';
import { startWorldMeshes } from '../../../../js/v2/world_meshes.js';
import { startWorldMeshes as startBase } from '/__base/js/v2/world_meshes.js';
import { createWorldMaterialPort } from '../../../../js/v2/world_material_port.js';
import { createMaterialLibrary } from '../../../../js/gfx/materials/library.js';
import { fixture,tableNames,materialIds } from './runtime.mjs';

const read=async file=>{const r=await fetch(file);if(!r.ok)throw Error(file+': '+r.status);return r.json();};
const tables=Object.fromEntries(await Promise.all(tableNames.map(async n=>[n,await read(`/content/v2/${n}.json`)])));
const catalog=await read('/content/gfx/materials.json');
const renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
renderer.setSize(640,360);renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
document.body.append(renderer.domElement);
const gl=renderer.getContext(),buffers=new Set(),createBuffer=gl.createBuffer.bind(gl),deleteBuffer=gl.deleteBuffer.bind(gl);
let buffersCreated=0,buffersDeleted=0;
gl.createBuffer=(...args)=>{const b=createBuffer(...args);buffers.add(b);buffersCreated++;return b;};
gl.deleteBuffer=b=>{if(buffers.delete(b))buffersDeleted++;return deleteBuffer(b);};
const bufferStats=()=>({live:buffers.size,created:buffersCreated,deleted:buffersDeleted});
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(42,640/360,.1,1000);
const hemi=new THREE.HemisphereLight(0xd7edff,0x524b40,1),sun=new THREE.DirectionalLight(0xfff2da,2);
sun.position.set(7,14,9);scene.add(hemi,sun,sun.target);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(250,250),new THREE.MeshStandardMaterial({color:0x626e77,roughness:.9}));
floor.rotation.x=-Math.PI/2;scene.add(floor);
let session;
const snapshotShader=m=>{const s={vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader,uniforms:{}};m.onBeforeCompile(s);return {key:m.customProgramCacheKey(),vertex:s.vertexShader,fragment:s.fragmentShader,uniformNames:Object.keys(s.uniforms)};};
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(v=>v.toString(16).padStart(2,'0')).join('');
async function shape(world){return {
  plan:await digest(new TextEncoder().encode(JSON.stringify(world.plan))),
  objects:await digest(new TextEncoder().encode(JSON.stringify(world.stats().objects))),
  cells:world.stats().cells,
  meshes:await Promise.all(world.root.children.map(async mesh=>({name:mesh.name,bounds:[mesh.geometry.boundingBox,mesh.geometry.boundingSphere],
    attrs:Object.fromEntries(await Promise.all(['position','normal','uv','color','aSurface'].map(async k=>{const a=mesh.geometry.attributes[k==='color'&&mesh.geometry.attributes.nx05Paint?'nx05Paint':k].array;return [k,await digest(a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength))];}))),
  }))),
};}
const equal=(a,b,message)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(message);};
const viewSpecs=[
  {model:'ward_board',offset:[3,2.3,6],height:1.1},
  {model:'vending',offset:[2.7,1.7,5],height:1},
  {model:'tea_stall',offset:[3.8,2.5,5],height:.8},
  {model:'fuel_station',offset:[10,6,14],height:2},
  {model:'bench_stone',offset:[2.7,2,4],height:.3},
  {model:'ferry_pontoon',offset:[16,10,22],height:.5},
];
window.nx05={
  async setup(tier){
    if(session)throw Error('previous profile still live');
    const profile=tier===1?'T1':'T3',library=createMaterialLibrary({renderer,profile,catalog,capacities:8});await library.ready;
    const liveLeases=new Map(),acquire=library.acquire.bind(library),release=library.release.bind(library);
    library.acquire=async ids=>{const lease=await acquire(ids);liveLeases.set(lease,lease.slots.map(s=>s.uid));return lease;};
    library.release=lease=>{release(lease);liveLeases.delete(lease);};
    const refs=()=>{const rows={};for(const ids of liveLeases.values())for(const id of ids)rows[id]=(rows[id]||0)+1;return {leases:liveLeases.size,rows};};
    const before=library.stats(),portA=await createWorldMaterialPort({library,profile,materialIds}),portB=await createWorldMaterialPort({library,profile,materialIds});
    while(library.tick());
    const contexts={},worlds={};
    for(const key of ['base','legacy','portA','portB']){
      const f=fixture(tables,tier);f.ctx.scene=scene;contexts[key]=f;
      worlds[key]=(key==='base'?startBase:startWorldMeshes)(f.ctx,f.game,{document,materialPort:key==='portA'?portA:key==='portB'?portB:undefined});
      worlds[key].root.visible=false;
    }
    session={tier,profile,library,portA,portB,contexts,worlds,before,refs,programs:new Map(),counts:[],ledger:[]};
    const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    return {profile,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),views:viewSpecs.map(v=>v.model),initial:{A:portA.stats(),B:portB.stats(),library:library.stats(),refs:refs()}};
  },
  async view(model,hour){
    const s=session,spec=viewSpecs.find(v=>v.model===model),row=s.worlds.base.plan.find(p=>p.modelId===model&&(!p.sellerOnly));
    if(!row)throw Error('missing actual D7 placement '+model);
    for(const [key,f]of Object.entries(s.contexts)){Object.assign(f.pos,row.pose);f.setHour(hour);s.worlds[key].update();}
    const base=await shape(s.worlds.base);equal(await shape(s.worlds.legacy),base,'candidate legacy changed BASE geometry/calls/placements');equal(await shape(s.worlds.portA),base,'XB3 changed BASE geometry/calls/placements');
    const y=row.surface==='water_deck'||row.surface==='bank_water_access'?0:s.contexts.base.game.surfaceY(row.pose.x,row.pose.z);
    const target=new THREE.Vector3(row.pose.x,y+spec.height,row.pose.z),offset=new THREE.Vector3(...spec.offset).applyAxisAngle(new THREE.Vector3(0,1,0),row.pose.yaw);
    camera.position.copy(target).add(offset);camera.lookAt(target);camera.updateMatrixWorld();
    floor.position.set(row.pose.x,y-.015,row.pose.z);sun.position.copy(target).add(new THREE.Vector3(7,14,9));sun.target.position.copy(target);
    scene.background=new THREE.Color(hour===10?0xa8bfce:0x111d30);hemi.intensity=hour===10?1.3:.3;sun.intensity=hour===10?2.2:.45;
    s.current={model,hour,placement:row,camera:{position:camera.position.toArray(),target:target.toArray()},base};
    return s.current;
  },
  async draw(route){
    const s=session;
    for(const [key,w]of Object.entries(s.worlds))w.root.visible=key===route;
    await renderer.compileAsync(scene,camera);renderer.render(scene,camera);
    const w=s.worlds[route];
    for(const m of w.root.children){
      const program=snapshotShader(m.material);s.programs.set(program.key,program);
      if(route.startsWith('port')&&m.material.userData.nx05WorldClone&&m.geometry.attributes.gfxLayer){
        if(!program.vertex.includes('attribute float gfxLayer')||!program.vertex.includes('attribute vec3 gfxTint'))throw Error('clone lost XB3 vertex feed');
        const compiled=renderer.info.programs.find(p=>p.cacheKey.includes('nx05-world-surface-v1'));
        for(const key of ['gfxLayer','gfxTint','aSurface','nx05Paint'])if(!compiled?.getAttributes()[key])throw Error('cloned GPU program lost active attribute '+key);
      }
    }
    const gl=renderer.getContext(),pixels=new Uint8Array(640*360*4);gl.readPixels(0,0,640,360,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    const record={...s.current,base:undefined,route,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,pixelHash:await digest(pixels),
      owned:w.stats(),programs:renderer.info.programs.map(p=>({id:p.id,cacheKey:p.cacheKey,attributes:Object.keys(p.getAttributes()),runnable:p.diagnostics?.runnable??true})),
      emit:w.root.children.filter(m=>m.userData.materialClass==='emit').map(m=>m.material.emissiveIntensity)};
    if(record.programs.some(p=>!p.runnable))throw Error('non-runnable program');
    if(record.emit.some(v=>v!==(s.current.hour===21?1:0)))throw Error('incorrect local night emission');
    s.counts.push(record);return record;
  },
  async stream(){
    const s=session,original=await shape(s.worlds.portB),pos={...s.contexts.portB.pos},programCount=renderer.info.programs.length;
    let survivorPixels;
    for(let i=0;i<4;i++){
      for(const key of ['portA','portB']){Object.assign(s.contexts[key].pos,{x:10000,z:10000});s.worlds[key].update();if(s['port'+key.slice(-1)].stats().bindings)throw Error('cutoff binding leak');}
      for(const key of ['portA','portB']){Object.assign(s.contexts[key].pos,pos);s.worlds[key].update();}
      equal(await shape(s.worlds.portB),original,'stream return changed geometry');const drawn=await this.draw('portB');
      if(survivorPixels&&drawn.pixelHash!==survivorPixels)throw Error('stream return changed survivor pixels');survivorPixels=drawn.pixelHash;
      if(renderer.info.programs.length!==programCount)throw Error('new program on identical rebuild');
      s.ledger.push({step:'out-back-'+i,A:s.portA.stats(),B:s.portB.stats(),library:s.library.stats(),refs:s.refs(),buffers:bufferStats(),programCount:renderer.info.programs.length});
    }
    s.worlds.portA.dispose();s.portA.dispose();delete s.worlds.portA;delete s.contexts.portA;
    equal(await shape(s.worlds.portB),original,'owner A disposal changed owner B');const afterA=await this.draw('portB');if(afterA.pixelHash!==survivorPixels)throw Error('owner A disposal changed survivor pixels');
    s.ledger.push({step:'dispose-A',A:s.portA.stats(),B:s.portB.stats(),library:s.library.stats(),refs:s.refs(),buffers:bufferStats()});
    if(!s.portB.stats().bindings||!s.library.stats().pools.some(p=>p.used))throw Error('survivor lost lease');
    return s.ledger;
  },
  async finish(){
    const s=session;
    for(const w of Object.values(s.worlds))w.dispose();s.portA.dispose();s.portB.dispose();
    const after={A:s.portA.stats(),B:s.portB.stats(),library:s.library.stats(),refs:s.refs()};
    if(after.A.bindings||after.B.bindings||after.A.clones||after.B.clones||after.A.leases||after.B.leases||after.library.pools.some(p=>p.used))throw Error('teardown leaked binding/clone/lease');
    const result={tier:s.tier,profile:s.profile,counts:s.counts,ledger:s.ledger,programs:[...s.programs.values()],after};
    s.library.dispose();renderer.render(scene,camera);result.buffers=bufferStats();result.geometryCount=renderer.info.memory.geometries;
    if(result.buffers.live!==4||result.geometryCount!==1)throw Error('geometry/GPU attribute buffers did not return to the common floor baseline: '+JSON.stringify({buffers:result.buffers,geometries:result.geometryCount}));
    session=null;return result;
  },
  close(){floor.geometry.dispose();floor.material.dispose();renderer.dispose();if(buffers.size)throw Error('GPU buffers remain after renderer teardown');return bufferStats();},
};
