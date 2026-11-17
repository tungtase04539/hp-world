await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const THREE=await import('three');
const {SITE,POLY,inSite}=await import('../../js/nq/site.js');
const {classPhotoSlots,classPhotoCamera}=await import('../../js/nq/classphoto/slots.js');
const {CLASS_PHOTO_SIZE,classPhotoFrame,classPhotoNpcLimit,classPhotoSpec,createClassPhotoStage}=await import('../../js/nq/classphoto/stage.js');
const {createClassPhotoSession}=await import('../../js/nq/classphoto/session.js');
const {createClassPhoto}=await import('../../js/nq/classphoto/ui.js');
const {makeHumanoid}=await import('../../js/character.js');
const {uiPlain}=await import('../../js/shared/ui_text.js');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const ID='10000000-0000-4000-8000-000000000001';
const view=(shootAt=null)=>({id:ID,hostNetId:1,joinUntil:20000,shootAt,participants:[{netId:1,pose:'wave',slot:0},{netId:2,pose:'clap',slot:1}],self:{slot:0,pose:'wave'}});

function host({tier=3,search='?nq2011sync=1',online=true}={}) {
  const events=new Map(),providers=[],requests=[],stages=[],drawn=[],downloads=[],emitted=[],fonts=[],revoked=[],geometries=[],renders=[],reads=[],disposedTargets=[],elements=[];
  const hooks={on(k,fn){if(!events.has(k))events.set(k,new Set());events.get(k).add(fn);return()=>events.get(k).delete(fn);},emit(k,...args){for(const fn of [...(events.get(k)??[])])fn(...args);},addInteraction(fn){providers.push(fn);return()=>providers.splice(providers.indexOf(fn),1);}};
  const find=(n,fn)=>[n,...n.children.flatMap(c=>all(c))].find(fn),all=n=>[n,...n.children.flatMap(all)];
  class Element {
    constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.style={};this.listeners=new Map();this.attributes={};this.hidden=false;this.textContent='';}
    append(...children){for(const c of children){c.parentNode=this;this.children.push(c);}}
    replaceChildren(...nodes){for(const c of this.children)c.parentNode=null;this.children=[];this.append(...nodes);}
    remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}
    setAttribute(k,v){this.attributes[k]=String(v);}
    addEventListener(k,fn){if(!this.listeners.has(k))this.listeners.set(k,new Set());this.listeners.get(k).add(fn);}
    removeEventListener(k,fn){this.listeners.get(k)?.delete(fn);}
    click(){if(this.disabled)return;for(const fn of this.listeners.get('click')??[])fn({target:this});this.onclick?.();if(this.tagName==='A'&&this.download)downloads.push(this.download);}
    focus(){doc.activeElement=this;}
    querySelector(q){return find(this,n=>q==='button'?n.tagName==='BUTTON':n.dataset.classphotoControl===/="([^"]+)"/.exec(q)?.[1]);}
    getContext(){return new Proxy({drawImage(){throw Error('classphoto must copy the fixed target, not the portrait display');},createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
      putImageData(image){drawn.push({position:game.player.group.position.clone(),photoMode:!!game.photoMode,stage:stages.at(-1),width:image.width,height:image.height,top:image.data[0],bottom:image.data[(image.height-1)*image.width*4]});},fillText:t=>drawn.push(t),measureText:t=>({width:t.length*12})},{get:(t,k)=>k in t?t[k]:()=>{}});}
    toBlob(fn,type){assert.equal(type,'image/png');fn(new Blob(['png'],{type}));}
  }
  const doc=new Element('document');doc.head=new Element('head');doc.body=new Element('body');doc.createElement=tag=>{const el=new Element(tag);elements.push(el);return el;};doc.fonts={load:async f=>fonts.push(f)};
  const win={URL:{createObjectURL:()=> 'blob:nqtt3-'+downloads.length,revokeObjectURL:url=>revoked.push(url)}};
  let at=0,phase=null,server={enabled:true,now:0,session:null,nearby:[]};
  const net={online,conn:online?'live':'offline',social:{myNetId:()=>1},ra:()=>({positions:()=>[{netId:2,hidden:false},{netId:3,hidden:false},{netId:4,hidden:true}],isHidden:id=>id===4}),
    photoStage(spec){stages.push(spec);return true;},async nqClassPhotoApi(method='GET',body){requests.push({path:'/v1/nq/classphoto',method,body});return {ok:true,data:{...server,now:at}};}};
  const game={net,tier,scene:new THREE.Scene(),pState:{pos:{x:SITE.photo.x,y:2,z:SITE.photo.z},mounted:null,ride:null},interior:{active:false},photoMode:null,renderer:{domElement:{width:1280,height:720}},player:makeHumanoid({hat:null}),releaseKeys(){}};
  let renderTarget=null;
  Object.assign(game.renderer,{outputColorSpace:THREE.SRGBColorSpace,toneMapping:THREE.NoToneMapping,toneMappingExposure:1,
    getRenderTarget:()=>renderTarget,setRenderTarget:target=>{renderTarget=target;},render:(scene,camera)=>renders.push({target:renderTarget,scene,camera}),
    readRenderTargetPixels(target,x,y,width,height,pixels){assert.equal(target,renderTarget);reads.push({target,width,height});pixels[0]=17;pixels[(height-1)*width*4]=29;
      for(const item of [renders.at(-2).target,target])item.addEventListener('dispose',()=>disposedTargets.push(item));}});
  game.player.group.position.set(SITE.photo.x,2,SITE.photo.z);game.scene.add(game.player.group);hooks.on('emote',id=>game.player.playEmote(id));
  const options={game,hooks,win,doc,site:SITE,tier,search,now:()=>at,lang:()=> 'vi',emit:(...args)=>emitted.push(args),identity:{get:()=>({khoa:'2025–2028'})},anchors:{photo:SITE.photo},colliders:()=>[],getPhase:()=>phase,
    makeHumanoid:look=>{const rig=makeHumanoid(look);rig.mesh.geometry.addEventListener('dispose',()=>geometries.push('disposed'));return rig;}};
  return {options,game,hooks,doc,win,requests,stages,drawn,downloads,emitted,fonts,revoked,providers,geometries,renders,reads,disposedTargets,all,
    advance:ms=>at+=ms,now:()=>at,setPhase:p=>phase=p,setServer:d=>server=d,
    frame(dt=.1){hooks.emit('frame',dt);hooks.emit('rendered');},
    listenerCount:()=>[doc,...elements].reduce((n,el)=>n+[...el.listeners.values()].reduce((sum,v)=>sum+v.size,0),0),
    count:()=>[...events.values()].reduce((n,v)=>n+v.size,0),cleanup(){game.player.mesh.geometry.dispose();game.player.blob.geometry.dispose();game.player.blob.material.dispose();}};
}
test('NQTT3 slots clear every live yard collider by .3m, inside POLY, spacing >=.6; camera rays avoid walls',async()=>{
  const h=host(),{createYardDecor}=await import('../../js/nq/yard/decor.js');
  const yard=createYardDecor({tier:3,site:SITE,canvas:()=>h.doc.createElement('canvas'),lang:'vi'}),slots=classPhotoSlots(SITE),colliders=yard.colliders();
  assert.equal(slots.length,12);assert.equal(POLY.length,6);
  const pointDistance=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(p.x-a[0]-t*dx,p.z-a[1]-t*dz);};
  for(const p of slots){assert.ok(inSite(p.x,p.z));for(const c of colliders)for(let i=0;i<c.ring.length;i++)assert.ok(pointDistance(p,c.ring[i],c.ring[(i+1)%c.ring.length])>=.3-1e-6,c.kind);}
  for(let i=0;i<12;i++)for(let j=i+1;j<12;j++)assert.ok(Math.hypot(slots[i].x-slots[j].x,slots[i].z-slots[j].z)>=.6);
  assert.ok(Math.abs(slots[6].y-slots[0].y-.35)<1e-10);
  const camera=classPhotoCamera(SITE);
  for(const p of slots)for(let i=1;i<50;i++){const t=i/50,point={x:camera.x+(p.x-camera.x)*t,z:camera.z+(p.z-camera.z)*t};assert.ok(inSite(point.x,point.z));for(const [a,b]of [[SITE.wingFaces.eastN.a,SITE.wingFaces.eastN.b],[SITE.wingFaces.main.a,SITE.wingFaces.main.b]])assert.ok(pointDistance(point,[a.x,a.z],[b.x,b.z])>.3);}
  yard.dispose();h.cleanup();
});
test('NQTT3 all 12 shoulder/hand bounds fit portrait .46, square and landscape1.78 with margin',t=>{
  for(const id of [1,3]){
    const rig=makeHumanoid({hat:null,backpack:null});rig.playEmote(id);
    for(let i=0;i<8;i++){rig.animate(.1,0,0,0);rig.tickEmote(.1);}rig.group.updateMatrixWorld(true);rig.mesh.skeleton?.update();
    const box=new THREE.Box3().setFromObject(rig.group,true);assert.ok(Math.max(Math.abs(box.min.x),Math.abs(box.max.x))<=.65);assert.ok(Math.max(Math.abs(box.min.z),Math.abs(box.max.z))<=.45);assert.ok(box.max.y<=1.95);
    t.diagnostic(JSON.stringify({pose:id,min:box.min.toArray(),max:box.max.toArray()}));rig.mesh.geometry.dispose();rig.mesh.skeleton?.dispose();rig.blob.geometry.dispose();rig.blob.material.dispose();
  }
  for(const aspect of [.46,1,1.78]){
    const cfg=classPhotoCamera(SITE,aspect),camera=new THREE.PerspectiveCamera(cfg.fov,aspect,.1,400);camera.position.set(cfg.x,cfg.y,cfg.z);camera.lookAt(cfg.target.x,cfg.target.y,cfg.target.z);camera.updateMatrixWorld(true);
    for(const slot of classPhotoSlots(SITE))for(const x of [-.65,.65])for(const z of [-.45,.45])for(const y of [0,1.95]){
      const p=new THREE.Vector3(slot.x+Math.cos(slot.yaw)*x+Math.sin(slot.yaw)*z,slot.y+y,slot.z-Math.sin(slot.yaw)*x+Math.cos(slot.yaw)*z).project(camera);
      assert.ok(Math.abs(p.x)<.92,JSON.stringify({aspect,p}));assert.ok(p.y<.92&&p.y>-.80,JSON.stringify({aspect,p}));
    }
  }
});
test('NQTT3 frame uses UiText cohort/school forms in both languages',()=>{
  assert.equal(uiPlain(classPhotoFrame('2025–2028')),'Khóa 2025–2028 · 20/11/2026');assert.equal(uiPlain(classPhotoFrame(null)),'THPT Ngô Quyền · 20/11/2026');
  assert.equal(uiPlain(classPhotoFrame('2025–2028','en')),'Class of 2025–2028 · 20/11/2026');assert.match(uiPlain(classPhotoFrame('not a cohort','en')),/High School/);
});
test('NQTT3 effective keep excludes nearby nonparticipants and blocks, tier only changes NPC fill',()=>{
  const h=host(),s=view(5000);s.participants.push({netId:4,pose:'wave',slot:2});const spec=classPhotoSpec(s,h.game.net,classPhotoSlots(SITE));assert.deepEqual([...spec.keep],[2]);
  for(const tier of [0,1,2,3]){const stage=createClassPhotoStage({...h.options,tier});stage.begin(view(5000));assert.equal(stage.stats().npcs,Math.min(classPhotoNpcLimit(tier),10));
    const root=h.game.scene.getObjectByName('nq_classphoto_students'),colours=root.children[0].children.find(n=>n.isSkinnedMesh).geometry.attributes.color;
    let light=0;for(let i=0;i<colours.count;i++)if(colours.getX(i)>.6&&colours.getY(i)>.6&&colours.getZ(i)>.6)light++;assert.ok(light>=colours.count*.1,'at least ten percent of stand-in vertices show the light uniform');stage.dispose();}
  h.cleanup();
});
test('NQTT3 portrait capture uses one fixed 16:9 target, own slot in frame, download/event once',async()=>{
  const h=host(),before=h.game.player.group.position.clone(),pState=structuredClone(h.game.pState),stage=createClassPhotoStage(h.options),s=view(5000);
  h.game.renderer.domElement.width=390;h.game.renderer.domElement.height=844;
  stage.begin(s);stage.warm(s);for(let i=0;i<8;i++)h.hooks.emit('frame',.1);
  const result=stage.capture(s);await flush();
  // Simulate main's player update before the final frame hook (R12).
  h.game.player.group.position.set(10,2,10);h.frame();assert.equal(await result,true);
  const shot=h.drawn.find(x=>typeof x==='object');assert.deepEqual(shot.position,new THREE.Vector3(...Object.values(classPhotoSlots(SITE)[0]).slice(0,3)));assert.ok(shot.photoMode);assert.deepEqual([...shot.stage.keep],[2]);
  assert.deepEqual([shot.width,shot.height],[1600,900]);assert.deepEqual([shot.top,shot.bottom],[29,17],'render-target rows are flipped for the PNG');assert.equal(h.reads.length,1);
  assert.equal(h.renders[0].scene,h.game.scene);assert.equal(h.renders[0].camera.aspect,CLASS_PHOTO_SIZE.aspect);assert.equal(h.disposedTargets.length,2);assert.equal(h.game.renderer.getRenderTarget(),null);assert.deepEqual(h.game.renderer.domElement,{width:390,height:844});
  assert.deepEqual(h.game.player.group.position,new THREE.Vector3(10,2,10));assert.deepEqual(h.game.pState,pState);assert.equal(h.game.photoMode,null);assert.equal(h.stages.at(-1),null);
  assert.equal(h.downloads.length,1);assert.match(h.downloads[0],/^NgoQuyen-AnhLop-/);assert.deepEqual(h.emitted,[['photo_taken',{spot:'nq_class_photo'}]]);assert.ok(h.fonts.includes('600 32px "Be Vietnam Pro"'));
  assert.ok(h.drawn.includes('Khóa 2025–2028 · 20/11/2026'));h.frame();assert.equal(h.downloads.length,1);assert.equal(stage.stats().npcs,0);assert.equal(h.geometries.length,10);
  stage.dispose();assert.equal(h.doc.body.children.length,0);assert.equal(h.revoked.length,1);assert.notDeepEqual(before,h.game.player.group.position);h.cleanup();
});
test('NQTT3 E opens privacy panel only; explicit Join button opts in, no names or text inputs',async()=>{
  const h=host();h.setServer({enabled:true,now:0,session:null,nearby:[{id:ID,hostNetId:2,count:1,joinUntil:20000}]});const ui=createClassPhoto(h.options);await ui.session.poll();
  const action=h.providers[0](h.game.pState.pos)[0];assert.equal(action.kind,'nq:class_photo_join');action.run();await flush();assert.ok(!h.requests.some(r=>r.method==='POST'));
  const nodes=h.all(h.doc.body);assert.ok(nodes.some(n=>n.textContent==='Chỉ ai bấm Vào ảnh mới có trong ảnh. Thẻ tên được ẩn.'));assert.ok(!nodes.some(n=>['INPUT','TEXTAREA'].includes(n.tagName)));
  nodes.find(n=>n.dataset.classphotoControl==='join').click();await flush();assert.deepEqual(h.requests.find(r=>r.method==='POST').body,{op:'join',id:ID,pose:'wave'});
  ui.dispose();assert.equal(h.providers.length,0);assert.equal(h.doc.body.children.length,0);assert.equal(h.doc.head.children.length,0);h.cleanup();
});
test('NQTT3 ceremony, mounted, riding, indoor and another photo refuse start/join',async()=>{
  for(const change of [h=>h.setPhase('gather'),h=>h.setPhase('flag'),h=>h.game.pState.mounted={},h=>h.game.pState.ride={},h=>h.game.interior.active=true,h=>h.game.photoMode={camera:{}}]){
    const h=host(),ui=createClassPhoto(h.options);change(h);assert.equal(await ui.action('start'),false);assert.equal(await ui.action('join',{id:ID}),false);assert.ok(!h.requests.some(r=>r.method==='POST'));ui.dispose();h.cleanup();
  }
});
test('NQTT3F countdown clears the consent panel and keeps an accessible cancel dock even after closing',async()=>{
  for(const open of [false,true]){
    const h=host({search:'?nq2011sync=0'}),ui=createClassPhoto(h.options);
    if(open)ui.show();
    await ui.action('start');
    const nodes=h.all(h.doc.body),panel=nodes.find(n=>n.dataset.nqClassphoto==='panel'),dock=nodes.find(n=>n.dataset.nqClassphoto==='countdown-dock'),counter=nodes.find(n=>n.dataset.nqClassphoto==='countdown');
    assert.ok(panel.hidden,'the large consent panel is hidden during framing');assert.ok(dock&&!dock.hidden);
    assert.equal(counter.textContent,'5');assert.equal(counter.attributes['aria-live'],'assertive');
    assert.ok(h.all(dock).some(n=>n.textContent==='1 bạn đã vào ảnh'));
    const cancel=h.all(dock).find(n=>n.tagName==='BUTTON');assert.equal(cancel.textContent,'Hủy');
    h.advance(2000);h.frame();assert.equal(counter.textContent,'3');cancel.click();await flush();
    assert.equal(ui.session.snapshot().state,'idle');assert.ok(dock.hidden);assert.equal(h.downloads.length,0);
    ui.dispose();assert.equal(h.doc.body.children.length,0);h.cleanup();
  }
});
test('NQTT3 offline solo completes same countdown, NPC staging and download with no network',async()=>{
  for(const options of [{online:false},{search:'?nq2011sync=0'},{online:false,noRemote:true}]){
    const h=host(options);if(options.noRemote){h.game.net.ra=()=>null;h.game.net.photoStage=()=>false;}
    const ui=createClassPhoto(h.options),countdown=h.all(h.doc.body).find(n=>n.dataset.nqClassphoto==='countdown'),announcements=[];
    Object.defineProperty(countdown,'textContent',{get:()=>announcements.at(-1)??'',set:value=>announcements.push(value)});
    assert.equal(await ui.action('start'),true);assert.equal(ui.session.snapshot().state,'countdown');assert.equal(ui.stage.stats().npcs,11);
    for(let i=0;i<5;i++)h.frame(.016);assert.deepEqual(announcements,['5'],'aria-live announces a second once, even when multiple frames render it');
    for(let i=0;i<3;i++){h.advance(1000);h.frame();}h.advance(1200);h.frame();for(let i=0;i<8;i++){h.advance(100);h.frame();}await flush();h.frame();await flush();assert.deepEqual(announcements,['5','4','3','2','1']);assert.equal(ui.session.snapshot().state,'done');assert.equal(h.downloads.length,1);assert.equal(h.requests.length,0);ui.dispose();assert.equal(h.requests.length,0);h.cleanup();
  }
});
test('NQTT3 capture refuses an online client whose remote visibility cannot be staged',async()=>{
  const h=host();h.game.net.photoStage=()=>false;const stage=createClassPhotoStage(h.options);
  assert.equal(await stage.capture(view(5000)),false);assert.equal(h.downloads.length,0);assert.equal(stage.stats().npcs,0);stage.dispose();h.cleanup();
});
test('NQTT3 polling distances and disabled 10-minute backoff, offset countdown and lazy shoot',async()=>{
  const h=host(),states=[],s=createClassPhotoSession({...h.options,net:h.game.net,getPosition:()=>h.game.pState.pos,onChange:x=>states.push(x)});
  h.game.pState.pos.x=SITE.photo.x+31;s.tick();await flush();assert.equal(h.requests.length,0);
  h.game.pState.pos.x=SITE.photo.x+20;s.tick();await flush();assert.equal(h.requests.length,1);h.advance(2999);s.tick();await flush();assert.equal(h.requests.length,1);h.advance(1);s.tick();await flush();assert.equal(h.requests.length,2);
  h.setServer({enabled:false});h.advance(3000);s.tick();await flush();const n=h.requests.length;h.advance(599999);s.tick();await flush();assert.equal(h.requests.length,n);h.advance(1);s.tick();await flush();assert.equal(h.requests.length,n+1);s.dispose();h.cleanup();
});
test('NQTT3 dispose during a pending capture releases stage, rigs, handlers and no later download',async()=>{
  const h=host(),base=h.count(),stage=createClassPhotoStage(h.options),s=view(5000);stage.begin(s);stage.warm(s);const p=stage.capture(s);await flush();stage.dispose();assert.equal(await p,false);h.frame();assert.equal(h.count(),base);assert.equal(h.downloads.length,0);assert.equal(h.game.photoMode,null);assert.equal(h.game.scene.children.length,1);h.cleanup();
});
test('NQTT3 production network method sends JSON only to the classphoto endpoint',async()=>{
  const src=fs.readFileSync(new URL('../../js/net/net.js',import.meta.url),'utf8'),start=src.indexOf("    async nqClassPhotoApi("),end=src.indexOf('    photoStage(',start);assert.ok(start>0&&end>start);
  const fetches=[],api=vm.runInNewContext('({'+src.slice(start,end)+'})',{mode:'online',conn:'live',cfg:{http:'http://fixture'},session:{ensureAccess:async()=>({ok:true,token:'fixture-only'})},AbortSignal,
    fetch:async(url,opts)=>{fetches.push({url,opts});return {ok:true,json:async()=>({enabled:true})};}});
  for(const [method,body]of [['GET',undefined],['POST',{op:'start',pose:'wave'}],['POST',{op:'join',id:ID,pose:'clap'}]])assert.equal((await api.nqClassPhotoApi(method,body)).ok,true);
  for(const f of fetches){assert.equal(f.url,'http://fixture/v1/nq/classphoto');if(f.opts.body){assert.equal(f.opts.headers['content-type'],'application/json');assert.equal(typeof JSON.parse(f.opts.body).op,'string');assert.doesNotMatch(f.opts.body,/image|data:|blob/);}}
  for(const file of ['ui','session','stage'])assert.doesNotMatch(fs.readFileSync(new URL('../../js/nq/classphoto/'+file+'.js',import.meta.url),'utf8'),/hp-photo-shot|\.platform\s*\(|\bfetch\s*\(/);
});
test('NQTT3 final consent read cancels a kicked client before any capture',async()=>{
  const h=host();h.setServer({enabled:true,now:0,session:view(5000),nearby:[]});let captures=0;
  const s=createClassPhotoSession({...h.options,net:h.game.net,getPosition:()=>h.game.pState.pos,onCapture:()=>{captures++;}});
  await s.poll();h.setServer({enabled:true,session:null,nearby:[]});h.advance(5000);s.tick();await flush();await flush();
  assert.equal(captures,0);assert.equal(s.snapshot().state,'idle');s.dispose();h.cleanup();
});
test('NQTT3 late capture waits for visible pose peak; changed consent fills only free slots',async()=>{
  const h=host(),stage=createClassPhotoStage(h.options),s=view(5000);stage.begin(s);assert.equal(stage.stats().npcs,10);
  const changed={...s,participants:[s.participants[0]]};stage.begin(changed);assert.equal(stage.stats().npcs,11);
  const p=stage.capture(changed);await flush();for(let i=0;i<7;i++)h.frame(.1);assert.equal(h.downloads.length,0);
  h.frame(.1);assert.equal(await p,true);assert.equal(h.downloads.length,1);stage.dispose();h.cleanup();
});
test('NQTT3 locks appearing mid-countdown cancel staging, and disposed font waits cannot download',async()=>{
  const h=host(),ui=createClassPhoto({...h.options,search:'?nq2011sync=0'});await ui.action('start');assert.ok(ui.stage.stats().npcs>0);
  h.setPhase('flag');h.frame();await flush();assert.equal(ui.stage.stats().npcs,0);assert.equal(ui.session.snapshot().state,'idle');ui.dispose();
  let load;h.doc.fonts.load=()=>new Promise(resolve=>load=resolve);const stage=createClassPhotoStage(h.options),p=stage.capture(view(5000));stage.dispose();load();await flush();assert.equal(await p,false);assert.equal(h.downloads.length,0);h.cleanup();
});
test('NQTT3 a ceremony lock introduced after frame placement prevents the rendered copy',async()=>{
  for(const competing of [false,true]){
    const h=host(),before=h.game.player.group.position.clone(),other={camera:{}};let allowed=true;const stage=createClassPhotoStage({...h.options,canCapture:()=>allowed}),s=view(5000);
    stage.begin(s);stage.warm(s);for(let i=0;i<8;i++)h.hooks.emit('frame',.1);
    const result=stage.capture(s);await flush();const off=h.hooks.on('frame',()=>{if(competing)h.game.photoMode=other;else allowed=false;});h.frame();
    assert.equal(await result,false);assert.equal(h.downloads.length,0);assert.equal(h.drawn.length,0);assert.equal(h.game.photoMode,competing?other:null);assert.deepEqual(h.game.player.group.position,before);assert.equal(stage.stats().npcs,0);off();stage.dispose();h.cleanup();
  }
});
test('NQTT3 original bilingual NFC content and every module passes release text gate',async()=>{
  const {checkContent,releaseText,compileRules}=await import('../../tools/build_pages.mjs'),{scanContentPairs}=await import('../../tools/check_i18n_content.mjs');
  const json=fs.readFileSync(new URL('../../content/nq/classphoto.json',import.meta.url),'utf8');assert.equal(json.normalize('NFC'),json);assert.equal(JSON.parse(json).schema,'nq.classphoto/1');assert.deepEqual(scanContentPairs(JSON.parse(json),{file:'content/nq/classphoto.json'}),[]);
  const rules=compileRules(JSON.parse(fs.readFileSync(new URL('../../tools/pages_manifest.json',import.meta.url))));
  for(const name of ['slots','session','stage','ui']){const file='js/nq/classphoto/'+name+'.js',src=fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8');assert.deepEqual(checkContent(file,releaseText(file,src).check,rules,src).errors,[],file);}
});

async function finishPhoto(h,ui) {
  h.advance(4200);h.frame();
  for(let i=0;i<8;i++){h.advance(100);h.frame();}
  await flush();h.frame();await flush();
  assert.equal(ui.session.snapshot().state,'done');
}
test('NQFIX1 solo capture can leave locally and take a second photo without an API',async()=>{
  const h=host({online:false}),ui=createClassPhoto(h.options);delete h.game.net.nqClassPhotoApi;
  try{
    for(let round=1;round<=2;round++){
      assert.equal(await ui.action('start'),true);await finishPhoto(h,ui);assert.equal(h.downloads.length,round);
      assert.equal(await ui.action('leave'),true);assert.equal(ui.session.snapshot().state,'idle');assert.equal(ui.session.snapshot().session,null);
    }
    assert.deepEqual(h.requests,[]);
  }finally{ui.dispose();h.cleanup();}
});
test('NQFIX1 online capture can leave locally after server expiry at 61 seconds and start again',async()=>{
  const h=host({search:''}),ui=createClassPhoto(h.options),calls=[];let remote=null;
  h.game.net.nqClassPhotoApi=async(method,body)=>{
    calls.push({method,body});
    if(method==='POST'&&body.op==='leave')return {ok:false,status:404,error:'not_found'};
    if(method==='POST'&&body.op==='start')remote={...view(h.now()+5000),id:ID+calls.length};
    if(remote&&h.now()>=remote.shootAt+60000)remote=null;
    return {ok:true,data:{enabled:true,now:h.now(),session:remote,nearby:[]}};
  };
  try{
    assert.equal(await ui.action('start'),true);await finishPhoto(h,ui);h.advance(61000);h.frame();await flush();
    assert.equal(await ui.action('leave'),true);assert.equal(ui.session.snapshot().state,'idle');assert.equal(ui.session.snapshot().session,null);
    assert.ok(!calls.some(c=>c.body?.op==='leave'),'done is local even when the API would return 404');
    assert.equal(await ui.action('start'),true);await finishPhoto(h,ui);assert.equal(h.downloads.length,2);
  }finally{ui.dispose();h.cleanup();}
});
test('NQFIX1 done with no server session offers both a new photo and a nearby join',async()=>{
  const h=host({search:'?nq2011sync=0'}),ui=createClassPhoto(h.options);
  try{
    ui.show();await ui.action('start');await finishPhoto(h,ui);
    assert.ok(h.all(h.doc.body).some(n=>n.dataset.classphotoControl==='start'));
  }finally{ui.dispose();h.cleanup();}
  const online=host(),other=createClassPhoto(online.options);online.setServer({enabled:true,session:view(5000),nearby:[]});
  try{
    other.show();await other.session.poll();await finishPhoto(online,other);
    online.setServer({enabled:true,session:null,nearby:[{id:ID+'new',count:1,joinUntil:online.now()+20000}]});online.advance(1000);online.frame();await flush();
    assert.equal(other.session.snapshot().state,'done');assert.ok(online.all(online.doc.body).some(n=>n.dataset.classphotoControl==='join'));
  }finally{other.dispose();online.cleanup();}
});
test('NQFIX1 sync defaults ON and unavailable start falls back to a complete solo NPC photo',async t=>{
  for(const [label,response]of [
    ['enabled:false',{ok:true,data:{enabled:false}}],['404',{ok:false,status:404,error:'not_found'}],
    ['server off',{ok:false,status:503,error:'nq_classphoto_off'}],['offline',{ok:false,error:'offline'}],
    ['network',{ok:false,error:'network'}],['throw',null]
  ])await t.test(label,async()=>{
    const h=host({search:''}),ui=createClassPhoto(h.options),calls=[];
    h.game.net.nqClassPhotoApi=async(method,body)=>{calls.push({method,body});if(response===null)throw Error('offline');return response;};
    try{
      assert.equal(await ui.action('start'),true);assert.equal(calls[0].body.op,'start','empty query uses sync ON');
      assert.equal(ui.session.snapshot().solo,true);assert.equal(ui.stage.stats().npcs,11);await finishPhoto(h,ui);assert.equal(h.downloads.length,1);
      assert.equal(calls.length,1,'solo countdown does not poll or send leave');
    }finally{ui.dispose();h.cleanup();}
  });
});
test('NQFIX1 disabled discovery still offers the explicit start that falls back locally',async()=>{
  const h=host({search:''});h.setServer({enabled:false});const ui=createClassPhoto(h.options);
  try{await ui.session.poll();ui.show();await flush();const start=h.all(h.doc.body).find(n=>n.dataset.classphotoControl==='start');assert.ok(start);start.click();await flush();assert.equal(ui.session.snapshot().solo,true);}
  finally{ui.dispose();h.cleanup();}
});
test('NQFIX1 empty query starts an enabled server session with sync ON',async()=>{
  const h=host({search:''});h.setServer({enabled:true,session:view(),nearby:[]});const ui=createClassPhoto(h.options);
  try{assert.equal(await ui.action('start'),true);assert.equal(ui.session.snapshot().state,'hosting');assert.equal(ui.session.snapshot().solo,false);assert.equal(h.requests[0].body.op,'start');}
  finally{ui.dispose();h.cleanup();}
});
test('NQFIX1 fallback preserves explicit account, consent and rate refusals',async()=>{
  for(const [status,error]of [[401,'unauthorized'],[403,'not_at_spot'],[409,'session_exists'],[429,'rate_limited']]){
    const h=host({search:''}),ui=createClassPhoto(h.options);h.game.net.nqClassPhotoApi=async()=>({ok:false,status,error});
    try{assert.equal(await ui.action('start'),false);assert.equal(ui.session.snapshot().solo,false);assert.equal(h.downloads.length,0);}
    finally{ui.dispose();h.cleanup();}
  }
});
test('NQFIX1 dispose removes the countdown cancel and every replaced panel listener',async()=>{
  const h=host({search:'?nq2011sync=0'}),ui=createClassPhoto(h.options);
  try{ui.show();await ui.action('start');await ui.action('leave');ui.show();assert.ok(h.listenerCount()>0);ui.dispose();assert.equal(h.listenerCount(),0);}
  finally{ui.dispose();h.cleanup();}
});
