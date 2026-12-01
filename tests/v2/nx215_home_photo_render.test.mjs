import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../net/register.mjs';
import {makeDocument,makeStorage,El} from '../net/dom_stub.mjs';
import {installCanvasStubs,signature,cellLayout} from './fixtures/nx54/legacy_snapshot.mjs';
// Namespace imports keep missing NX215 exports as individual base-red assertions.
const m=await import('../../js/interior/home.js');
const hostModule=await import('../../js/home.js');
const registry=await import('../../js/v2/registry.js');
const THREE=await import('three');
const shared=await import('../../js/shared/home.js');
const furniture=JSON.parse(fs.readFileSync(new URL('../../content/v2/furniture.json',import.meta.url)));
const tables=Object.fromEntries(['houses','economy','furniture'].map(name=>[name,JSON.parse(fs.readFileSync(new URL('../../content/v2/'+name+'.json',import.meta.url)))]));
const id=n=>`a1234567-1234-1234-1234-${String(n).padStart(12,'0')}`;
const jpeg='data:image/jpeg;base64,/9j/2Q==',jpeg2='data:image/jpeg;base64,/9j/AA==';
const frame=(photoId=id(1),extra={})=>({item:'khung_treo_l',wall:'B',u:4,y:1.1,photoId,...extra});
const flush=async()=>{for(let i=0;i<6;i++)await new Promise(resolve=>setImmediate(resolve));};
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const bitmap=()=>({width:160,height:160,closed:0,close(){this.closed++;}});
const photos=scene=>{const out=[];scene.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&o.material?.map?.isTexture)out.push(o);});return out;};
const approx=(actual,expected)=>actual.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<1e-6,`${i}: ${v} / ${expected[i]}`));
function scene(t,opts={}){
  installCanvasStubs();const view=m.createHomeScene({furniture,houseId:'apartment',cell:'canho',tier:1,...opts});
  t.after(()=>view.dispose());return view;
}
function wallPhotoMatrix(placement){
  const item=furniture.rows.find(r=>r.id===placement.item),bounds=shared.homeItemBounds(item),part=item.parts.find(p=>p.photo===true);
  const pose=placement.wall==='B'?new THREE.Matrix4().makeTranslation(placement.u,0,0):new THREE.Matrix4().makeTranslation(0,0,placement.u+bounds.w).multiply(new THREE.Matrix4().makeRotationY(-270*Math.PI/180));
  pose.multiply(new THREE.Matrix4().makeTranslation(-bounds.lo[0],placement.y-bounds.lo[1],0));
  const local=new THREE.Object3D();local.position.set(...part.p);local.rotation.set((part.rx??0)*Math.PI/180,(part.ry??0)*Math.PI/180,(part.rz??0)*Math.PI/180);local.scale.set(...part.s,1);local.updateMatrix();
  return pose.multiply(local.matrix).multiply(new THREE.Matrix4().makeTranslation(0,0,.002));
}

test('NX215 Provides exports and source contracts',()=>{
  assert.equal(m.HOME_PHOTO_RENDER_VERSION,1);assert.equal(typeof m.photoFaceSlots,'function');
  for(const [file,patterns] of [
    ['js/interior/home.js',[/export const HOME_PHOTO_RENDER_VERSION\s*=\s*1/,/export function photoFaceSlots\(/,/photoDecoder/]],
    ['js/home.js',[/photoTiles/]],
  ]){const source=fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8');for(const pattern of patterns)assert.match(source,pattern);}
});

test('NX215 photoFaceSlots filters by category, flag, UUID and JPEG in layout order without mutation',()=>{
  assert.equal(typeof m.photoFaceSlots,'function');
  const photoItems=furniture.rows.filter(r=>r.category==='khung_anh'&&r.flags.photo>=1);
  assert.equal(photoItems.length,8);
  const layout=[{item:'tranh_phong_canh',photoId:id(20)},...photoItems.map((r,i)=>({item:r.id,photoId:id(8-i)})),{item:'lich_treo',photoId:id(21)}];
  const photoTiles=Object.fromEntries(Array.from({length:22},(_,i)=>[id(i),jpeg])),before=structuredClone({furniture,layout,photoTiles});
  assert.deepEqual(m.photoFaceSlots(furniture,layout,photoTiles),photoItems.map((_,i)=>({placement:i+1,photoId:id(8-i),dataUrl:jpeg})));
  assert.deepEqual({furniture,layout,photoTiles},before);
  assert.deepEqual(m.photoFaceSlots({rows:[{id:'disabled',category:'khung_anh',flags:{photo:0}}]},[{item:'disabled',photoId:id(1)}],{[id(1)]:jpeg}),[]);
});

test('NX215 photoFaceSlots bad inputs, duplicate IDs and malformed tiles stay paper; at most 12',()=>{
  assert.equal(typeof m.photoFaceSlots,'function');
  for(const args of [[null,[],{}],[{},[],{}],[{rows:{}},[],{}],[furniture,null,{}],[furniture,{},{}],[furniture,[],null],[furniture,[],[]],[furniture,[],'bad']])assert.deepEqual(m.photoFaceSlots(...args),[]);
  const layout=[null,{},frame(id(1).toUpperCase()),frame('bad'),frame(id(2)),frame(id(3)),frame(id(4)),frame(id(5)),frame(id(6)),frame(id(7)),frame(id(7))];
  const tiles={[id(1).toUpperCase()]:jpeg,[id(2)]:'data:image/png;base64,/9j/2Q==',[id(3)]:'https://invalid.test/tile.jpg',[id(4)]:'data:image/jpeg;base64,%%%%',[id(5)]:'data:image/jpeg;base64,',[id(7)]:jpeg};
  assert.deepEqual(m.photoFaceSlots(furniture,layout,tiles),[{placement:9,photoId:id(7),dataUrl:jpeg}]);
  assert.deepEqual(m.photoFaceSlots(furniture,[frame()],Object.create({[id(1)]:jpeg})),[]);
  const many=Array.from({length:15},(_,i)=>frame(id(i+1)));
  assert.equal(m.photoFaceSlots(furniture,many,Object.fromEntries(many.map(p=>[p.photoId,jpeg]))).length,12);
});

for(const tier of [0,1,2,3])test(`NX215 T${tier} one valid plus malformed tile adds one cropped quad on its authored photo plane`,async t=>{
  const decoded=[],view=scene(t,{tier,photoDecoder:async url=>{decoded.push(url);return bitmap();}}),plain=scene(t,{tier});
  const layout=[frame(),frame(id(2),{u:9})];
  plain.update({layout});const routes=plain.materialStats();
  view.update({layout,photoTiles:{[id(1)]:jpeg,[id(2)]:'not-a-jpeg'}});await flush();
  assert.deepEqual(decoded,[jpeg]);const quads=photos(view.scene);assert.equal(quads.length,1);
  const quad=quads[0],tex=quad.material.map;
  assert.equal(quad.material.type,'MeshBasicMaterial');assert.equal(tex.colorSpace,THREE.SRGBColorSpace);
  assert.equal(tex.generateMipmaps,false);assert.equal(tex.minFilter,THREE.LinearFilter);assert.equal(tex.magFilter,THREE.LinearFilter);
  approx(tex.repeat.toArray(),[1,.625]);approx(tex.offset.toArray(),[0,.1875]);
  view.scene.updateMatrixWorld(true);approx(quad.matrixWorld.elements,wallPhotoMatrix(layout[0]).elements);
  assert.equal((quad.geometry.index?.count??0)/3,2);
  for(const key of ['converted','local','bindings','byClass','byReason'])assert.deepEqual(view.materialStats()[key],routes[key]);
  assert.deepEqual(view.materialStats().photos,{quads:1,textures:1,geometries:1,materials:1});
  assert.equal(view.resources().length,plain.resources().length+3);
  for(const resource of [tex,quad.geometry,quad.material])assert.ok(view.resources().includes(resource));
  const resources=view.resources(),meshCount=view.scene.children[0].children.length;
  for(let i=0;i<3;i++){view.update({hour:12,photoTiles:{[id(1)]:jpeg,[id(2)]:'not-a-jpeg'}});view.animate(i);}
  assert.deepEqual(view.resources(),resources);assert.equal(view.scene.children[0].children.length,meshCount);assert.deepEqual(decoded,[jpeg]);
});

test('NX215 first board pin only, rotated wall and tilted surface use the same part matrices',async t=>{
  const layout=[frame(id(1),{item:'bang_ghim_anh',wall:'L',u:3}),{item:'home_table',x:3,z:4,rotation:1},{item:'khung_ban_go',host:1,slot:0,photoId:id(2)}];
  const view=scene(t,{photoDecoder:async()=>bitmap()});view.update({layout,photoTiles:{[id(1)]:jpeg,[id(2)]:jpeg}});await flush();
  const quads=photos(view.scene);assert.equal(quads.length,2);
  view.scene.updateMatrixWorld(true);approx(quads[0].matrixWorld.elements,wallPhotoMatrix(layout[0]).elements);
  const paper=view.scene.children[0].children.find(o=>o.isInstancedMesh&&o.name.includes(':p:decal'));
  assert.equal(paper.count,5,'all four board pins and the surface paper remain in the original batch');
  const authored=new THREE.Matrix4();paper.getMatrixAt(4,authored);authored.premultiply(paper.matrixWorld);authored.multiply(new THREE.Matrix4().makeTranslation(0,0,.002));
  approx(quads[1].matrixWorld.elements,authored.elements);
  assert.ok(Math.abs(quads[1].matrixWorld.elements[6])>0,'surface tilt is preserved');
  approx(quads[1].material.map.repeat.toArray(),[.09/.14,1]);
});

test('NX215 tile-only rebuild and dispose release texture, geometry, material and bitmap exactly once',async t=>{
  const images=[],view=scene(t,{photoDecoder:async()=>{const image=bitmap();images.push(image);return image;}});
  view.update({layout:[frame()],photoTiles:{[id(1)]:jpeg}});await flush();
  assert.equal(photos(view.scene).length,1);const old=photos(view.scene)[0],released=new Map();
  for(const r of [old.geometry,old.material,old.material.map]){released.set(r,0);r.addEventListener('dispose',()=>released.set(r,released.get(r)+1));}
  view.update({photoTiles:{[id(1)]:jpeg2}});await flush();
  assert.ok([...released.values()].every(n=>n===1));assert.equal(images[0].closed,1);
  const current=photos(view.scene)[0];assert.ok(current&&current!==old);const latest=[];
  for(const r of [current.geometry,current.material,current.material.map])r.addEventListener('dispose',()=>latest.push(r));
  view.dispose();view.dispose();assert.equal(latest.length,3);assert.equal(images[1].closed,1);assert.deepEqual(view.resources(),[]);
  assert.deepEqual(view.materialStats().photos,{quads:0,textures:0,geometries:0,materials:0});
});

test('NX215 in-place tile additions, replacements and removal also change the build signature',async t=>{
  const decoded=[],tiles={},view=scene(t,{photoDecoder:async url=>{decoded.push(url);return bitmap();}});
  view.update({layout:[frame()],photoTiles:tiles});await flush();assert.equal(photos(view.scene).length,0);
  tiles[id(1)]=jpeg;view.update({photoTiles:tiles});await flush();assert.equal(photos(view.scene).length,1);
  const old=photos(view.scene)[0];tiles[id(1)]=jpeg2;view.update({photoTiles:tiles});await flush();assert.notEqual(photos(view.scene)[0],old);
  delete tiles[id(1)];view.update({photoTiles:tiles});await flush();assert.equal(photos(view.scene).length,0);assert.deepEqual(decoded,[jpeg,jpeg2]);
});

test('NX215 12 hung photos render at every tier within the Home review call and triangle budgets',async t=>{
  const layout=[];
  for(let i=0;i<12;i++)layout.push({item:'khung_treo_s',cell:'nhapho_t1',wall:'B',u:1+i*.5,y:.3,photoId:id(i+1)});
  // Pick valid unoccupied wall spans in the real house; photoId is NX214's field.
  const plain=layout.map(({photoId,...p})=>p);
  assert.ok(shared.validLayoutV2(tables.houses,furniture,'townhouse',plain,{khung_treo_s:12}));
  const tiles=Object.fromEntries(layout.map(p=>[p.photoId,jpeg]));
  for(const tier of [0,1,2,3]){
    const view=scene(t,{houseId:'townhouse',cell:'nhapho_t1',tier,photoDecoder:async()=>bitmap()});
    view.update({layout,photoTiles:tiles});await flush();assert.equal(photos(view.scene).length,12);
    const census=signature(view);assert.ok(census.calls<=128);assert.ok(census.triangles<=10000);
  }
});

test('NX215 default decoder falls back to Image after bitmap rejection and silently keeps paper on image failure',async t=>{
  const oldBitmap=globalThis.createImageBitmap,oldImage=globalThis.Image;let fail=false,images=0;
  globalThis.createImageBitmap=async()=>{throw Error('bitmap rejected');};
  globalThis.Image=class {
    width=160;height=160;
    set src(value){assert.equal(value,jpeg);images++;queueMicrotask(()=>fail?this.onerror():this.onload());}
  };
  try{
    const view=scene(t);view.update({layout:[frame()],photoTiles:{[id(1)]:jpeg}});await flush();assert.equal(photos(view.scene).length,1);
    fail=true;const failed=scene(t),plain=scene(t);plain.update({layout:[frame()]});failed.update({layout:[frame()],photoTiles:{[id(1)]:jpeg}});await flush();
    assert.equal(photos(failed.scene).length,0);assert.deepEqual(signature(failed),signature(plain));assert.equal(images,2);
  }finally{if(oldBitmap===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=oldBitmap;if(oldImage===undefined)delete globalThis.Image;else globalThis.Image=oldImage;}
});

for(const change of ['dispose','layout','tile','away-and-back'])test(`NX215 stale async decode after ${change} cannot allocate or attach`,async t=>{
  const pending=[],view=scene(t,{photoDecoder:()=>{const d=deferred();pending.push(d);return d.promise;}});
  view.update({layout:[frame()],photoTiles:{[id(1)]:jpeg}});await flush();assert.equal(pending.length,1);
  if(change==='dispose')view.dispose();
  if(change==='layout')view.update({layout:[]});
  if(change==='tile')view.update({photoTiles:{[id(1)]:jpeg2}});
  if(change==='away-and-back'){view.update({layout:[]});view.update({layout:[frame()]});}
  await flush();const retained=view.resources(),late=bitmap();pending[0].resolve(late);await flush();
  assert.equal(photos(view.scene).length,0);assert.deepEqual(view.resources(),retained);assert.equal(late.closed,1);
  for(const d of pending.slice(1))d.reject(Error('end pending decode'));await flush();
});

test('NX215 rejected, throwing and empty decoders leave the exact paper scene without errors',async t=>{
  for(const photoDecoder of [()=>{throw Error('decode');},async()=>{throw Error('decode');},async()=>null,async()=>({width:0,height:0})]){
    const view=scene(t,{photoDecoder}),plain=scene(t);const layout=[frame()];
    plain.update({layout});view.update({layout,photoTiles:{[id(1)]:jpeg}});await flush();
    assert.equal(photos(view.scene).length,0);assert.deepEqual(signature(view),signature(plain));
  }
  assert.equal(m.HOME_PHOTO_RENDER_VERSION,1);
});

test('NX215 photo-free snapshots retain immutable BASE meshes, entries and resource census',async t=>{
  let decodes=0;const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/nx54/legacy_signature.json',import.meta.url)));
  for(const tier of [0,1,2,3]){
    const view=scene(t,{tier,photoDecoder:()=>{decodes++;throw Error('unexpected decode');}});
    view.update({layout:cellLayout(furniture,furniture.cells.canho),hour:12,people:[{x:1,z:1,cell:'canho'}]});view.animate(0);
    assert.deepEqual(signature(view),fixture[`T${tier}:canho`].day);
    const resources=view.resources();view.update({photoTiles:{[id(1)]:jpeg},hour:12});await flush();assert.deepEqual(view.resources(),resources);
    assert.deepEqual(signature(view),fixture[`T${tier}:canho`].day);
  }
  assert.equal(decodes,0);
});

const noop=()=>{};
function host({owner='me',solo=false,layout=[frame()],joinTiles,albumImage=async()=>({ok:false})}={}){
  const keys=['document','localStorage','sessionStorage','fetch','setInterval','clearInterval','createImageBitmap','Image'];
  const old=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
  const doc=makeDocument();doc.head=new El('head');doc.querySelectorAll=s=>doc.body.querySelectorAll(s);
  const create=doc.createElement;doc.createElement=tag=>{const e=create(tag);if(tag==='canvas')e.getContext=()=>new Proxy({measureText:s=>({width:String(s).length*12}),createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(t,k)=>t[k]??noop});return e;};
  globalThis.document=doc;globalThis.localStorage=makeStorage();globalThis.sessionStorage=makeStorage();
  globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(url,'utf8'))});
  const timers=new Map();let timer=0,adapter;
  globalThis.setInterval=fn=>(timers.set(++timer,fn),timer);globalThis.clearInterval=n=>timers.delete(n);
  const decodes=[];globalThis.createImageBitmap=async(blob,options)=>{assert.ok(blob instanceof Blob);assert.equal(blob.type,'image/jpeg');decodes.push({blob,options});return bitmap();};
  registry.init({v2:{search:'?v2=1'}});
  let currentAccount='me',room={owner,houseId:'apartment',cell:'canho',layout,revision:0,people:[{account_id:solo?'solo':'me',x:0,z:0,seat:null,cell:'canho'}],messages:[]};
  let tiles=joinTiles;const calls=[],errors=[],album=[];
  const state={read:async()=>({activeHome:{houseId:'apartment',layout:room.layout,revision:room.revision}})};
  const game={tier:1,pState:{pos:{x:0,z:0}},ui:{toast:e=>errors.push(e),registerModal:noop},releaseKeys:noop,
    net:{online:!solo,economyAccountId:()=>currentAccount,home:async(_path,body)=>{calls.push(body);return {ok:true,data:{...structuredClone(room),...(body.action==='join'&&tiles?{photoTiles:structuredClone(tiles)}:{})}};}},
    v2:{whenV2Ready:async()=>({content:{tables}}),solo:name=>name==='so'?{albumImage:async(...args)=>{album.push(args);return albumImage(...args);}}:name==='wallet'?{store:{},wallet:{}}:name==='home'?{state:()=>state.read()}:null},
    interior:{get active(){return !!adapter;},adopt:a=>{adapter=a;},transition:async fn=>fn()}};
  const home=hostModule.initHome(game);
  return {home,game,doc,errors,album,decodes,state,setRoom:r=>{room={...room,...r};},setTiles:v=>{tiles=v;},setAccount:v=>{currentAccount=v;},
    async poll(){assert.equal(timers.size,1);await [...timers.values()][0]();await flush();},
    capture(){let scene;home.render({getSize:v=>v.set(640,360),setRenderTarget:noop,render:s=>{scene=s;}});return scene;},
    async restore(){await home.leave();await flush();for(const k of keys)if(old[k]===undefined)delete globalThis[k];else globalThis[k]=old[k];}};
}

test('NX215 real Home keeps join tiles across poll, move, render and drops them on leave/rejoin',async()=>{
  const h=host({owner:'friend',joinTiles:{[id(1)]:jpeg}});
  try{
    await h.home.enter();await flush();assert.equal(h.home.active,true);let scene=h.capture();assert.equal(photos(scene).length,1);const quad=photos(scene)[0];
    for(let i=0;i<2;i++){await h.poll();assert.equal(photos(h.capture())[0],quad);}
    const arrow=h.doc.body.querySelector('.g7-movement').querySelectorAll('button')[0];await arrow.onclick();await flush();assert.equal(photos(h.capture())[0],quad);
    await h.home.leave();assert.equal(scene.children.length,0);h.setTiles(null);await h.home.enter();await flush();assert.equal(photos(h.capture()).length,0);
    assert.equal(h.album.length,0);assert.deepEqual(h.errors,[]);
  }finally{await h.restore();}
});

for(const solo of [false,true])test(`NX215 ${solo?'solo':'online owner'} fills each missing hung photo once via So and converts Blob`,async()=>{
  const h=host({solo,layout:[frame(),frame(id(2),{u:9})],joinTiles:solo?undefined:{[id(1)]:jpeg},albumImage:async()=>({ok:true,data:new Blob([Uint8Array.from([255,216,255,217])],{type:'image/jpeg'})})});
  try{
    await h.home.enter();await flush();assert.equal(h.home.active,true);assert.equal(photos(h.capture()).length,2);
    assert.deepEqual(h.album,solo?[[id(1),'tile'],[id(2),'tile']]:[[id(2),'tile']]);
    for(let i=0;i<3;i++){h.capture();if(!solo)await h.poll();else{await h.home.refreshV2();await flush();}}
    assert.equal(h.album.length,solo?2:1);assert.deepEqual(h.errors,[]);
  }finally{await h.restore();}
});

test('NX215 owner deduplicates pending album reads; failed reads can retry later but total is bounded at 12',async()=>{
  const gate=deferred();let result=gate.promise;const h=host({albumImage:()=>result});
  try{
    await h.home.enter();await flush();assert.equal(h.album.length,1);
    await h.poll();h.capture();assert.equal(h.album.length,1);
    gate.resolve({ok:false});await flush();result=Promise.resolve({ok:false});
    for(let i=0;i<20;i++)await h.poll();
    assert.equal(h.album.length,12);assert.equal(photos(h.capture()).length,0);assert.deepEqual(h.errors,[]);
  }finally{gate.resolve({ok:false});await h.restore();}
});

test('NX215 guest never reads album even with missing, invalid or non-photo bindings',async()=>{
  const h=host({owner:'friend',layout:[frame(),{item:'lich_treo',photoId:id(2)},{item:'home_chair',x:2,z:2,rotation:0,photoId:id(3)}],albumImage:()=>assert.fail('guest album call')});
  try{await h.home.enter();await flush();for(let i=0;i<3;i++){h.capture();await h.poll();}assert.equal(h.album.length,0);assert.equal(photos(h.capture()).length,0);assert.deepEqual(h.errors,[]);assert.equal(m.HOME_PHOTO_RENDER_VERSION,1);}
  finally{await h.restore();}
});

test('NX215 owner change clears join cache and late owner fill cannot leak into another epoch',async()=>{
  const gate=deferred(),h=host({joinTiles:{[id(1)]:jpeg},layout:[frame(),frame(id(2),{u:9})],albumImage:()=>gate.promise});
  try{
    await h.home.enter();await flush();assert.equal(h.album.length,1);assert.equal(photos(h.capture()).length,1);
    h.setRoom({owner:'friend'});await h.poll();assert.equal(photos(h.capture()).length,0);
    await h.home.leave();h.setTiles(null);await h.home.enter();await flush();const newer=h.capture();
    gate.resolve({ok:true,data:new Blob([Uint8Array.from([255,216,255,217])],{type:'image/jpeg'})});await flush();
    assert.equal(h.capture(),newer);assert.equal(photos(newer).length,0);assert.equal(h.album.length,1);assert.deepEqual(h.errors,[]);
  }finally{gate.resolve({ok:false});await h.restore();}
});

test('NX215 account identity change ignores pending owner data and clears previously joined tiles',async()=>{
  const gate=deferred(),h=host({joinTiles:{[id(1)]:jpeg},layout:[frame(),frame(id(2),{u:9})],albumImage:()=>gate.promise});
  try{
    await h.home.enter();await flush();assert.equal(h.album.length,1);assert.equal(photos(h.capture()).length,1);
    h.setAccount('other');gate.resolve({ok:true,data:new Blob([Uint8Array.from([255,216,255,217])],{type:'image/jpeg'})});await flush();
    assert.equal(photos(h.capture()).length,0);
  }finally{gate.resolve({ok:false});await h.restore();}
});

test('NX215 an account change during join cannot publish the previous viewer tiles',async()=>{
  const gate=deferred(),requested=deferred(),h=host({owner:'friend',joinTiles:{[id(1)]:jpeg}}),call=h.game.net.home;
  h.game.net.home=async(path,body)=>{const result=await call(path,body);if(body.action==='join'){requested.resolve();await gate.promise;}return result;};
  try{
    const entering=h.home.enter();await requested.promise;h.setAccount('other');gate.resolve();await entering;await flush();
    assert.equal(h.home.active,false,'the join response belongs to the account that made the request');assert.equal(h.home.snapshot,null);assert.equal(h.decodes.length,0);assert.equal(h.album.length,0);
  }finally{gate.resolve();await h.restore();}
});
