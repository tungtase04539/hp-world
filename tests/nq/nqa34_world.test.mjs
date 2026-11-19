await import('../net/register.mjs');
// NQA34-A3 (design review 18/11/2026): visitors did not discover the flower stall,
// the class-photo corner and the school drum. One mesh / one atlas now carries
// their wayfinding plaques, the L1 plaque and prompt agree, the L1 chevrons lie
// in front of the door, the class photo is the only photo action (and still
// completes the visit's photo step), and the phone hand button names the action.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const THREE=await import('three');
const site=await import('../../js/nq/site.js');
const {SITE}=site;
const {anchorsFrom}=await import('../../js/nq/world/entrances.js');
const W=await import('../../js/nq/world/interactions.js');
const signs=await import('../../js/nq/world/door_signs.js');
const {yardLayout}=await import('../../js/nq/yard/decor.js');
const {drumPose,r1Frame,r1UV}=await import('../../js/lm/thptnq_r1_pose.js');
const {NQ_PLAN}=await import('../../js/lm/thptnq_plan.js');
const {measure}=await import('../../js/nq/kit.js');
const touchmath=await import('../../js/ui/touchmath.js');
const {createClassPhoto}=await import('../../js/nq/classphoto/ui.js');
const {createVisitTracker}=await import('../../js/nq/visit/tracker.js');
const {createNqEmitter}=await import('../../js/nq/glue/events.js');
const {makeHumanoid}=await import('../../js/character.js');

const root=new URL('../../',import.meta.url);
const read=file=>fs.readFileSync(new URL(file,root),'utf8');
const strings=JSON.parse(read('content/nq/world.json'));
const anchors=()=>anchorsFrom(site,{stalls:yardLayout(SITE).stalls});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const flush=()=>new Promise(resolve=>setImmediate(resolve));
// Fake 2D canvas (as hfh_door_entry): enough for CanvasTexture in Node; records copy.
function canvasKit() {
  const texts=[],made=[];
  const ctx=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='createLinearGradient'?()=>({addColorStop(){}}):k==='measureText'?s=>({width:String(s).length*10}):()=>{},set:(t,k,v)=>{t[k]=v;return true;}});
  ctx.fillText=s=>texts.push(s);
  return {texts,made,createCanvas:()=>{const c={width:0,height:0,getContext:()=>ctx};made.push(c);return c;}};
}

test('NQA34 plaques stand by the real stall, class-photo and drum anchors, with chevrons inside prompt reach',()=>{
  assert.equal(typeof signs.spotSpecs,'function','door_signs.js has no wayfinding plaques');
  const layout=yardLayout(SITE),spots=signs.spotSpecs(),by=Object.fromEntries(spots.map(s=>[s.id,s]));
  assert.deepEqual(spots.map(s=>s.id),['photo','drum','stall0','stall1']);
  assert.deepEqual(spots.map(s=>s.seasonal),[false,false,true,true],'only the stalls follow the decor season');
  assert.deepEqual(signs.SPOT_COPY,{spot0:'signs.stall',spot1:'signs.classPhoto',spot2:'signs.drum'});
  assert.deepEqual([by.stall0.sign,by.stall1.sign,by.photo.sign,by.drum.sign],['spot0','spot0','spot1','spot2']);
  assert.equal(strings.signs.stall.vi,'Quầy hoa tri ân');assert.equal(strings.signs.classPhoto.vi,'Góc chụp ảnh lớp');assert.equal(strings.signs.drum.vi,'Trống trường');
  for(const key of ['l1','stall','classPhoto','drum'])assert.ok(strings.signs[key].en.trim(),key+'/en');
  // Boards on the props themselves, facing the yard like the prop's lettered front.
  const centre=SITE.yard.centre;
  layout.stalls.forEach((stall,k)=>{
    const s=by['stall'+k];assert.ok(dist(s,stall)<.01,'stall board over stall '+k);assert.ok(s.boardY-signs.SPOT_H/2>2.75,'above the 2.73 m canopy');
    assert.ok(s.face.x*(centre.x-s.x)+s.face.z*(centre.z-s.z)>0,'faces the yard');
    assert.ok(dist(s.mat,stall)<4&&dist(s.mat,stall)>2.3,'chevrons inside the 4 m prompt, beyond the greeter');
    assert.ok(s.mat.to.x*(stall.x-s.mat.x)+s.mat.to.z*(stall.z-s.mat.z)>0,'chevrons point at the stall');
  });
  assert.ok(dist(by.photo,layout.photo)<.01);assert.ok(by.photo.boardY-signs.SPOT_H/2>2.75,'above the 2.75 m frame bar');
  assert.ok(dist(by.photo.mat,SITE.photo)<4,'chevrons inside the class-photo prompt');
  // Drum: hangs in the D8 arch bay in front of the drum, between the pier capitals
  // (they overhang the piers by 9 cm), under the arch soffit, above the camera's
  // line from the yard to the drum head (2.7 m keeps it out of the drum game view).
  const pose=drumPose(NQ_PLAN),host=NQ_PLAN.elements.D8,f=r1Frame(host),[u,n]=r1UV(f,[by.drum.x,by.drum.z]),bw=f.length/host.bays;
  const bay=Math.floor(pose.local.u/bw),pier=k=>Math.min(f.length-host.pierWidth/2,Math.max(host.pierWidth/2,k*bw));
  const overhang=host.capitalOverhang;
  assert.ok(u-signs.SPOT_W/2>pier(bay)+host.pierWidth/2+overhang&&u+signs.SPOT_W/2<pier(bay+1)-host.pierWidth/2-overhang,'board between the pier capitals');
  assert.ok(n>0&&n<host.pierDepth,'in the arch depth');
  // Arch soffit (campus arcade(): spring + rise*sin) over the board's two ends, above the veranda floor.
  const span=bw-host.pierWidth,rise=span*host.archRiseSpan,spring=host.upperFloor-rise-.24,soffit=at=>spring+rise*Math.sin(Math.PI*Math.max(0,Math.min(1,(at-bay*bw-host.pierWidth/2)/span)))-pose.floorY;
  const top=by.drum.boardY+signs.SPOT_H/2;
  assert.ok(top<soffit(u-signs.SPOT_W/2)-.1&&top<soffit(u+signs.SPOT_W/2)-.1,'under the arch soffit');
  assert.ok(by.drum.boardY-signs.SPOT_H/2>2.7,'above heads and the drum camera');
  assert.ok(Math.abs(u-pose.local.u)<1,'the drum is right behind it');
  assert.ok(by.drum.face.x*f.n[0]+by.drum.face.z*f.n[1]<-.99,'faces the yard');
  assert.ok(dist(by.drum.mat,pose.standPoint)<1.2,'chevrons end at the stand point');
  assert.ok(by.drum.mat.to.x*(pose.centre.x-by.drum.mat.x)+by.drum.mat.to.z*(pose.centre.z-by.drum.mat.z)>0);
});

test('NQA34 one draw call and one atlas no larger than the door-sign atlas; stall plaques follow the season',async()=>{
  // HFH atlas before this change: 512 x 408 RGBA without mipmaps.
  const before=512*408*4;
  assert.deepEqual(signs.ATLAS_SIZE,{width:512,height:408});
  const regions=Object.entries(signs.REGION);
  for(const [key,[x,y,w,h]] of regions)assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=512&&y+h<=408,key+' inside the atlas');
  for(let i=0;i<regions.length;i++)for(let j=i+1;j<regions.length;j++){
    const [ax,ay,aw,ah]=regions[i][1],[bx,by,bw,bh]=regions[j][1];
    assert.ok(ax+aw<=bx||bx+bw<=ax||ay+ah<=by||by+bh<=ay,regions[i][0]+' overlaps '+regions[j][0]);
  }
  for(const key of ['spot0','spot1','spot2'])assert.ok(Math.abs(signs.REGION[key][2]/signs.REGION[key][3]-signs.SPOT_W/signs.SPOT_H)<.02,key+' is not stretched');
  const kit=canvasKit();let decor=true;
  const made=signs.createDoorSigns({anchors:anchors(),surfaceY:()=>2.08,createCanvas:kit.createCanvas,seasonal:()=>decor});
  await made.ready;
  assert.equal(kit.made.length,1,'one canvas');assert.deepEqual([kit.made[0].width,kit.made[0].height],[512,408]);
  assert.equal(made.textureBytes(),before,'texture bytes unchanged');assert.equal(made.mesh.material.map.generateMipmaps,false);
  assert.deepEqual(measure(made.group),{calls:1,triangles:92});
  for(const text of ['Quầy hoa tri ân','Góc chụp ảnh lớp','Trống trường','Hành lang lớp học'])assert.ok(kit.texts.includes(text),text);
  const ranges=made.mesh.geometry.userData.nqSignRanges,g=made.mesh.geometry;
  assert.deepEqual(ranges,{doors:12,permanent:12+2*66,all:12+4*66});
  assert.equal(g.drawRange.count,ranges.all);
  decor=false;made.mesh.onBeforeRender();assert.equal(g.drawRange.count,ranges.permanent,'stalls packed away: their plaques are not drawn');
  decor=true;made.mesh.onBeforeRender();assert.equal(g.drawRange.count,ranges.all);
  // Photo board: two faces, front normal = face, back normal = -face (copy never mirrored).
  const pos=g.attributes.position,index=g.index,spot=made.spots.find(s=>s.id==='photo');
  const normal=q=>{const v=k=>new THREE.Vector3().fromBufferAttribute(pos,index.getX(ranges.doors+q*6+k));return new THREE.Vector3().crossVectors(v(1).sub(v(0)),v(2).sub(v(0))).normalize();};
  assert.ok(normal(0).x*spot.face.x+normal(0).z*spot.face.z>.99);assert.ok(normal(1).x*spot.face.x+normal(1).z*spot.face.z<-.99);
  made.dispose();
  const en=canvasKit(),english=signs.createDoorSigns({anchors:anchors(),lang:'en',createCanvas:en.createCanvas});
  for(const text of ['Thank-you flowers','Class photo corner','School drum','Classroom corridor'])assert.ok(en.texts.includes(text),text);english.dispose();
});

test('NQA34 the L1 plaque and prompt name the corridor it opens, and its chevrons lie in front of the door',()=>{
  const a=anchors(),controller={enter(){}};
  const w=W.createNqInteractions({enabled:true,anchors:a,strings,controller});
  const r=a.classroom.yaw*Math.PI/180,out={x:a.classroom.x+Math.sin(r)*3,z:a.classroom.z+Math.cos(r)*3};
  const item=w.provider(out,{}).find(i=>i.kind==='nq:l1');
  assert.equal(item.label,'<b>E</b> — Vào hành lang lớp học');assert.equal(item.short,'Vào hành lang');
  assert.ok(item.label.includes(strings.signs.l1.vi.toLowerCase()),'prompt repeats the plaque wording');
  assert.ok(strings.prompt.l1.en.toLowerCase().includes(strings.signs.l1.en.toLowerCase()));
  // The stage door keeps its own wording.
  assert.equal(w.provider({x:a.d1.x+1,z:a.d1.z},{}).find(i=>i.kind==='nq:d1').label,'<b>E</b> — Vào hành lang');w.dispose();
  const specs=signs.doorSpecs(a),l1=specs.find(s=>s.id==='L1'),index=specs.indexOf(l1);
  const g=signs.doorGeometry(specs,()=>2.08),pos=g.attributes.position;
  // NQWIN2 task C: the atlas numbered screen replaces the plaque/leaf; one mat quad per door.
  let first=0;for(let i=0;i<index;i++)first+=specs[i].mat?1:0;
  const mat=first*4;
  for(let i=mat;i<mat+4;i++){
    const d=(pos.getX(i)-l1.x)*l1.inward.x+(pos.getZ(i)-l1.z)*l1.inward.z;
    assert.ok(d<l1.wall-.1,'mat vertex '+(i-mat)+' is '+d.toFixed(2)+' m past the anchor: behind the doorway leaf');
    assert.ok(pos.getY(i)>=2.08+.04,'above the 2.08 m veranda paving');
  }
});

// Trimmed copy of the nqtt3 class-photo host (fake DOM + renderer).
function photoHost() {
  const events=new Map(),providers=[],downloads=[],toasts=[];
  const hooks={on(k,fn){if(!events.has(k))events.set(k,new Set());events.get(k).add(fn);return()=>events.get(k).delete(fn);},emit(k,...args){for(const fn of [...(events.get(k)??[])])fn(...args);},addInteraction(fn){providers.push(fn);return()=>providers.splice(providers.indexOf(fn),1);}};
  const all=n=>[n,...n.children.flatMap(all)];
  class Element {
    constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.style={};this.listeners=new Map();this.attributes={};this.hidden=false;this.textContent='';}
    append(...children){for(const c of children){c.parentNode=this;this.children.push(c);}}
    replaceChildren(...nodes){for(const c of this.children)c.parentNode=null;this.children=[];this.append(...nodes);}
    remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}
    setAttribute(k,v){this.attributes[k]=String(v);}
    addEventListener(k,fn){if(!this.listeners.has(k))this.listeners.set(k,new Set());this.listeners.get(k).add(fn);}
    removeEventListener(k,fn){this.listeners.get(k)?.delete(fn);}
    click(){if(this.disabled)return;for(const fn of this.listeners.get('click')??[])fn({target:this});this.onclick?.();if(this.tagName==='A'&&this.download)downloads.push(this.download);}
    focus(){}
    querySelector(q){return all(this).find(n=>q==='button'?n.tagName==='BUTTON':n.dataset.classphotoControl===/="([^"]+)"/.exec(q)?.[1]);}
    getContext(){return new Proxy({createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),measureText:t=>({width:t.length*12})},{get:(t,k)=>k in t?t[k]:()=>{}});}
    toBlob(fn,type){fn(new Blob(['png'],{type}));}
  }
  const doc=new Element('document');doc.head=new Element('head');doc.body=new Element('body');doc.createElement=tag=>new Element(tag);doc.fonts={load:async()=>{}};
  const win=new EventTarget();win.URL={createObjectURL:()=> 'blob:nqa34',revokeObjectURL(){}};win.CustomEvent=CustomEvent;
  let at=0,renderTarget=null;
  const game={net:{online:false,conn:'offline',social:{myNetId:()=>1}},tier:1,scene:new THREE.Scene(),pState:{pos:{x:SITE.photo.x,y:2,z:SITE.photo.z},mounted:null,ride:null},interior:{active:false},photoMode:null,
    player:makeHumanoid({hat:null}),releaseKeys(){},ui:{toast:text=>toasts.push(text)},
    renderer:{domElement:{width:1280,height:720},outputColorSpace:THREE.SRGBColorSpace,toneMapping:THREE.NoToneMapping,toneMappingExposure:1,
      getRenderTarget:()=>renderTarget,setRenderTarget:t=>{renderTarget=t;},render(){},readRenderTargetPixels(){}}};
  game.player.group.position.set(SITE.photo.x,2,SITE.photo.z);game.scene.add(game.player.group);hooks.on('emote',id=>game.player.playEmote(id));
  const bus=createNqEmitter(win);
  const options={game,hooks,win,doc,site:SITE,tier:1,search:'?nq2011sync=0',now:()=>at,lang:()=> 'vi',emit:bus.emit,identity:{get:()=>null},anchors:{photo:SITE.photo},colliders:()=>[],getPhase:()=>null,makeHumanoid};
  return {options,game,hooks,doc,win,providers,downloads,toasts,all,advance:ms=>at+=ms,frame(dt=.1){hooks.emit('frame',dt);hooks.emit('rendered');},
    cleanup(){game.player.mesh.geometry.dispose();game.player.blob.geometry.dispose();game.player.blob.material.dispose();}};
}

test('NQA34 no standalone photo prompt: the solo class photo completes the visit photo step and confirms the moment',async()=>{
  const a=anchors(),shots=[];
  const w=W.createNqInteractions({enabled:true,anchors:a,strings,photo:{shoot:p=>shots.push(p)},controller:{enter(){}},flowers:{claim(){}},decorOn:()=>true});
  for(const p of [a.photo,{x:a.photo.x+2,z:a.photo.z+1},a.stalls[0]])assert.deepEqual(w.provider(p,{}).filter(i=>i.kind==='nq:photo'),[],'standalone photo prompt is still offered');
  assert.deepEqual(shots,[]);assert.equal(strings.prompt.photo,undefined);w.dispose();
  assert.doesNotMatch(read('js/nq/world/interactions.js'),/nq:photo'/);

  const h=photoHost(),values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
  const tracker=createVisitTracker({content:JSON.parse(read('content/nq/visit.json')),events:h.win,storage,now:()=>Date.parse('2026-11-20T08:00:00+07:00')});
  h.win.dispatchEvent(new CustomEvent('hp3d:nq',{detail:{type:'gate_enter'}}));
  const step=()=>tracker.progress().steps.find(s=>s.id==='photo').done;
  assert.equal(step(),false);
  const ui=createClassPhoto(h.options);
  // The corner offers exactly one photo action; the phone hand button calls it "Ảnh lớp".
  const rotation=(await import('../../js/nq/classphoto/slots.js')).classPhotoSlots(SITE)[0].yaw;
  const offer={x:SITE.photo.x+Math.cos(rotation)*2.8+Math.sin(rotation)*1.8,z:SITE.photo.z-Math.sin(rotation)*2.8+Math.cos(rotation)*1.8};
  const items=h.providers.flatMap(p=>p(offer,{}));
  assert.deepEqual(items.map(i=>[i.kind,i.label,i.short]),[['nq:class_photo','Mở bảng ảnh lớp','Ảnh lớp']]);
  assert.equal(await ui.action('start'),true);assert.equal(ui.session.snapshot().state,'countdown');
  for(let i=0;i<3;i++){h.advance(1000);h.frame();}h.advance(1200);h.frame();for(let i=0;i<8;i++){h.advance(100);h.frame();}await flush();for(let i=0;i<18;i++)h.frame();await flush();
  assert.equal(ui.session.snapshot().state,'done');assert.equal(h.downloads.length,1,'photo handed to the player');
  assert.equal(step(),true,'the class photo did not report the visit photo step');
  // The preview covers the toast line: the confirmation follows its Close button.
  assert.deepEqual(h.toasts,[]);
  const preview=h.all(h.doc.body).find(n=>n.className==='nq-classphoto-preview');
  preview.children.find(n=>n.tagName==='BUTTON').click();
  assert.deepEqual(h.toasts,['Đã lưu khoảnh khắc ngày trở về.']);
  ui.dispose();tracker.dispose();h.cleanup();
});

test('NQA34 the phone hand button names the in-range action instead of the generic "Dùng"',()=>{
  assert.equal(typeof touchmath.contextHint,'function','touchmath.js has no contextHint');
  const {contextHint,contextKey}=touchmath;
  assert.equal(contextHint({kind:'nq:stall',short:' Nhận hoa '}),'Nhận hoa');
  for(const act of [null,undefined,{},{short:''},{short:5},{short:'<b>E</b>'},{short:'x'.repeat(21)}])assert.equal(contextHint(act),'');
  assert.equal(contextKey({kind:'nq:stall',short:'Nhận hoa'}),'ctxUse','the generic key stays the fallback');
  const a=anchors(),w=W.createNqInteractions({enabled:true,anchors:a,strings,controller:{enter(){}},flowers:{claim(){}},decorOn:()=>true});
  const short=(p,kind)=>w.provider(p,{}).find(i=>i.kind===kind)?.short;
  assert.equal(short(a.stalls[0],'nq:stall'),'Nhận hoa');assert.equal(short(a.gates[0],'nq:gate'),'Vào trường');assert.equal(short(a.d1,'nq:d1'),'Vào hành lang');
  const l2=a.namesakeClassrooms;assert.equal(short({x:l2.x,z:l2.z,y:l2.y},'nq:l2'),'Vào hành lang');w.dispose();
  for(const value of Object.values(strings.short))for(const lang of ['vi','en'])assert.ok(contextHint({short:value[lang]}),JSON.stringify(value));
  assert.match(read('js/nq/world/drum.js'),/kind:'nq:drum',label:[^}]*short:text\('prompt'\)/);
  assert.equal(JSON.parse(read('content/nq/drum.json')).prompt.vi,'Đánh trống');
  // touch.js relabels on a changed hint and exposes it to the lean HUD style.
  const touch=read('js/ui/touch.js');
  assert.match(touch,/hint === lastHint/);assert.match(touch,/els\.ctx\.dataset\.hint = lastHint/);assert.match(touch,/delete els\.ctx\.dataset\.hint/);
  const css=read('css/lean-hud.css'),rule=/body\.touch:not\(\.touch-pc\) #touchControls #ctxBtn\[data-hint\]::after \{([^}]*)\}/.exec(css);
  assert.ok(rule,'lean HUD has no hint pill');assert.match(rule[1],/content: attr\(data-hint\)/);assert.match(rule[1],/bottom: calc\(100% - 8px\)/,'on the button rim: the vehicle button sits only 24 px above in landscape');
  // The 64 px hero button itself is unchanged (44 px minimum target).
  assert.match(css,/:is\(#ctxBtn, #btnHorn\) \{ right: var\(--touch-right\); bottom: var\(--lean-bottom\); width: 64px !important; height: 64px !important;/);
});
