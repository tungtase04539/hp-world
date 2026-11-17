await import('../net/register.mjs');
const {default:test}=await import('node:test'),{default:assert}=await import('node:assert/strict');
const fs=await import('node:fs'),path=await import('node:path'),{pathToFileURL,fileURLToPath}=await import('node:url'),{spawnSync}=await import('node:child_process');
const root=process.env.TEST_TARGET_ROOT??fileURLToPath(new URL('../../',import.meta.url)),url=p=>pathToFileURL(path.join(root,p));
const patterns=await import(url('js/nq/world/drum_patterns.js')).catch(e=>{if(e.code==='ERR_MODULE_NOT_FOUND')return {};throw e;});
const runtime=await import(url('js/nq/world/drum.js')).catch(e=>{if(e.code==='ERR_MODULE_NOT_FOUND')return {};throw e;});
const THREE=await import('three'),{createNqSfx}=await import(url('js/nq/audio/sfx.js')),{createRoleTasks}=await import(url('js/nq/role/tasks.js'));

test('TRONG1 pure pose imports without a browser loader; merged migration versions are unique',async()=>{
  const r=spawnSync(process.execPath,['--input-type=module','-e',`const m=await import(${JSON.stringify(url('js/lm/thptnq_r1_pose.js').href)});if(typeof m.drumPose!=='function')throw Error('missing pose');`],{encoding:'utf8',timeout:15000});assert.equal(r.status,0,r.stderr);
  const {listMigrations}=await import(url('server/src/db/migrate.js')),list=listMigrations();assert.equal(new Set(list.map(m=>m.version)).size,list.length);
});
test('original frozen patterns strictly accelerate, preserve surfaces and finish with exactly nine beats',()=>{
  assert.ok(patterns.DRUM_PATTERNS,'BASE has no local drum interaction');
  for(const [id,p]of Object.entries(patterns.DRUM_PATTERNS)){
    assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.notes));assert.equal(p.notes[0].t,0);
    assert.ok(p.notes.some(n=>n.surface==='mat')&&p.notes.some(n=>n.surface==='tang'));
    for(let i=1;i<p.notes.length;i++)assert.ok(p.notes[i].t>p.notes[i-1].t);
    for(const section of new Set(p.notes.map(n=>n.section).filter(s=>s.startsWith('roll')))){
      const notes=p.notes.filter(n=>n.section===section),intervals=notes.slice(1).map((n,i)=>n.t-notes[i].t);
      for(let i=1;i<intervals.length;i++)assert.ok(intervals[i]<intervals[i-1]);
    }
  }
  const b=patterns.DRUM_PATTERNS.ba_hoi.notes;assert.equal(b.filter(n=>n.section==='nine'&&n.surface==='mat').length,9);
  assert.equal(new Set(b.filter(n=>n.section.startsWith('roll')).map(n=>n.section)).size,3);
  assert.ok(b.filter(n=>n.section==='roll1')[1].t-b.filter(n=>n.section==='roll1')[0].t<.5);
  assert.deepEqual(Object.fromEntries(Object.entries(patterns.DRUM_PATTERNS).map(([id,p])=>[id,p.notes.length])),{vao_lop:12,ra_choi:22,ba_hoi:42});
});
test('judge inclusive windows, wrong surfaces, missed notes, stray hits, accuracy and labels',()=>{
  assert.equal(typeof patterns.createRhythmJudge,'function');
  const notes=[{t:0,surface:'mat'},{t:1,surface:'tang'},{t:2,surface:'mat'}];
  for(const [offset,grade]of [[0,'perfect'],[.05,'perfect'],[-.05,'perfect'],[.08,'good'],[-.08,'good'],[.11,'good'],[-.11,'good']]){
    const j=patterns.createRhythmJudge(notes);assert.equal(j.hit({surface:'mat',t:offset}).grade,grade);
  }
  for(const offset of [-.15,.15]){const j=patterns.createRhythmJudge(notes);assert.equal(j.hit({surface:'mat',t:offset}),null);assert.equal(j.finish().miss,3);}
  const j=patterns.createRhythmJudge(notes);assert.equal(j.hit({surface:'mat',t:-2}),null);assert.equal(j.result().judged,0);
  assert.equal(j.hit({surface:'tang',t:0}).grade,'miss');assert.equal(j.hit({surface:'tang',t:1.08}).grade,'good');assert.equal(j.hit({surface:'mat',t:2}).grade,'perfect');assert.equal(j.result().accuracy,.5);assert.equal(j.result().label,'retry');
  assert.equal(j.hit({surface:'mat',t:2}),null,'a repeated input cannot rejudge a note');
  const earliest=patterns.createRhythmJudge([{t:0,surface:'mat'},{t:.18,surface:'tang'}]);assert.equal(earliest.hit({surface:'tang',t:.10}).i,0);assert.equal(earliest.result().miss,1);
  assert.deepEqual(earliest.advance(.291).map(r=>r.i),[1]);
  for(const p of Object.values(patterns.DRUM_PATTERNS)){const exact=patterns.createRhythmJudge(p);for(const n of p.notes)exact.hit(n);assert.equal(exact.result().accuracy,1);assert.equal(exact.result().label,'excellent');}
});

class Target {
  listeners=new Map();added=0;removed=0;
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type).add(fn);this.added++;}
  removeEventListener(type,fn){if(this.listeners.get(type)?.delete(fn))this.removed++;}
  dispatchEvent(e){for(const fn of this.listeners.get(e.type)??[])fn(e);}
}
class Element extends Target {
  constructor(tag){super();this.tagName=tag.toUpperCase();this.children=[];this.style={};this.attributes={};this.textContent='';}
  appendChild(el){this.children.push(el);el.parentNode=this;return el;}
  replaceChildren(){this.children=[];}
  setAttribute(k,v){this.attributes[k]=v;}
  remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null;}
  focus(){}
}
function host({actualUI=false,busy=false}={}){
  assert.equal(typeof runtime.createNqDrum,'function','BASE controller is absent');
  const doc=new Target();doc.hidden=false;doc.body=new Element('body');doc.head=new Element('head');doc.activeElement=doc.body;doc.createElement=t=>new Element(t);
  const win={matchMedia:()=>({matches:false})},scene=new THREE.Group(),foreR=new THREE.Group(),played=[],toasts=[],done=[],calls={taken:0,released:0,props:[]};let clock=1000,phase='free',prop=4,context=null;
  const hooks={addInteraction(fn){this.provider=fn;return()=>{this.provider=null;};},on(_type,fn){this.tick=fn;return()=>{this.tick=null;};}};
  const game={tier:3,scene,player:{foreR,propId:()=>prop,setProp(id){prop=id;calls.props.push(id);}},pState:{pos:{x:0,y:0,z:0},yaw:0},interior:{active:false},ui:{toast:t=>toasts.push(t)},place(x,z,yaw){Object.assign(this.pState.pos,{x,z});this.pState.yaw=yaw;}};
  const ui={menu(){},session(){},update(){},hit(){},result(){},close(){},toast:key=>toasts.push(key),dispose(){}};
  const options={game,THREE,hooks,doc,win,sfx:{play(cue,options){played.push({cue,options,at:clock});return true;}},tasks:{drumDone:row=>done.push(row)},getCeremony:()=>({phase}),now:()=>clock,claim(actions){if(busy)throw Error('input_context_busy');assert.equal(context,null);calls.taken++;context=actions;let off=false;return()=>{if(off)return;off=true;calls.released++;context=null;};}};
  const drum=runtime.createNqDrum({...options,...(actualUI?{}:{uiFactory:()=>ui})});
  const p=drum.pose;Object.assign(game.pState.pos,{...p.standPoint,y:2+p.floorY});game.pState.yaw=p.yaw;
  return {drum,game,doc,hooks,scene,foreR,played,toasts,done,calls,get prop(){return prop;},get actions(){return context;},setPhase:v=>phase=v,setNow:v=>clock=v,advance(ms){clock+=ms;drum.tick();},now:()=>clock,
    key(code){let prevented=0;doc.dispatchEvent({type:'keydown',code,timeStamp:clock,preventDefault(){prevented++;},stopImmediatePropagation(){}});return prevented;}};
}
test('vertical floor gate, facing and S9/L2 prompt competition',()=>{
  const h=host(),{drum,game}=h,p={...game.pState.pos};drum.tick();assert.equal(drum.provider(p).length,1);
  assert.equal(drum.provider({...p,y:p.y+4.05}).length,0);Object.assign(game.pState.pos,{y:p.y+4.05});assert.equal(drum.open(),false);game.pState.pos.y=p.y;
  game.pState.yaw+=Math.PI;assert.deepEqual(drum.provider(p),[]);game.pState.yaw-=Math.PI;
  const pose=drum.pose,u=[pose.axis[1],-pose.axis[0]];
  // A door at u=53.05, n=1.90, plus an upper-veranda door. The real hook chooses d.
  const door={x:pose.standPoint.x+u[0]*(53.05-pose.local.u)+pose.axis[0]*.30,z:pose.standPoint.z+u[1]*(53.05-pose.local.u)+pose.axis[1]*.30};
  for(const offset of [0,.4,.8])for(let a=0;a<Math.PI*2;a+=Math.PI/4){const q={...p,x:p.x+offset*Math.cos(a),z:p.z+offset*Math.sin(a)};game.pState.yaw=Math.atan2(pose.centre.x-q.x,pose.centre.z-q.z);const rows=[...drum.provider(q),{kind:'nq:L2',d:Math.hypot(q.x-door.x,q.z-door.z),run(){}}].sort((a,b)=>a.d-b.d);assert.equal(rows[0].kind,'nq:drum');}
  assert.equal(drum.provider({...p,x:p.x-u[0]*1.21,z:p.z-u[1]*1.21}).length,0);
  for(const phase of ['gather','flag']){h.setPhase(phase);assert.match(drum.provider(p)[0].label,/chào cờ/);assert.equal(drum.open(),false);}
  drum.dispose();assert.equal(h.doc.added,h.doc.removed);
});
test('one lease, one PC Space hit, immediate stray sound, stick and held prop restored',()=>{
  const h=host(),{drum}=h;drum.tick();const restParent=drum.stick.parent,rest=drum.stick.position.clone();
  assert.equal(drum.open(),true);assert.equal(h.prop,0);assert.ok(drum.stick.parent===h.scene);assert.equal(h.calls.taken,1);assert.equal(drum.open(),false);
  assert.equal(drum.choose('vao_lop'),true);h.advance(3000);assert.equal(drum.snapshot().state,'playing');
  assert.equal(h.key('Space'),1);assert.equal(h.played.length,1);assert.equal(h.played[0].cue,'drum_tung');assert.equal(drum.snapshot().result.perfect,1);
  h.advance(200);drum.strike('tang');assert.equal(h.played.length,2);assert.equal(drum.snapshot().result.judged,1);
  h.actions.C2();assert.equal(h.played.length,3);h.key('Escape');assert.equal(drum.snapshot().state,'idle');assert.equal(h.calls.released,1);assert.equal(h.prop,4);assert.equal(drum.stick.parent,restParent);assert.ok(drum.stick.position.distanceTo(rest)<1e-12);
  drum.dispose();drum.dispose();assert.equal(h.doc.added,h.doc.removed);assert.equal(h.hooks.provider,null);assert.equal(h.hooks.tick,null);
});
test('every abort path releases exactly once, including climbing stairs and ceremony entry',()=>{
  const aborts=[h=>h.key('Escape'),h=>h.drum.stop(),h=>{h.game.pState.pos.x+=3;h.drum.tick();},h=>{h.game.pState.pos.y+=.61;h.drum.tick();},h=>{h.game.interior.active=true;h.drum.tick();},h=>{h.game.pState.mounted={};h.drum.tick();},h=>{h.game.pState.ride=true;h.drum.tick();},h=>{h.doc.hidden=true;h.doc.dispatchEvent({type:'visibilitychange'});},h=>{h.setPhase('gather');h.drum.tick();},h=>{h.setPhase('flag');h.drum.tick();},h=>h.drum.dispose()];
  for(const state of ['menu','countdown','playing'])for(const abort of aborts){const h=host();h.drum.tick();h.drum.open();if(state!=='menu')h.drum.choose('vao_lop');if(state==='playing')h.advance(3000);abort(h);assert.equal(h.calls.taken,1);assert.equal(h.calls.released,1);assert.equal(h.prop,4);assert.equal(h.done.length,0);h.drum.dispose();assert.equal(h.doc.added,h.doc.removed);}
  const busy=host({busy:true});assert.equal(busy.drum.open(),false);assert.equal(busy.drum.snapshot().state,'idle');assert.equal(busy.prop,4);assert.equal(busy.calls.taken,0);assert.equal(busy.toasts.length,1);busy.drum.dispose();
});
test('perfect rounds for every pattern, replay, T1/T3 stick caps and bilingual DOM',()=>{
  for(const tier of [0,1,2,3]){const stick=runtime.createDrumStick(THREE,tier);assert.ok(stick.userData.triangles<=(tier>=2?40:tier===1?24:12));stick.geometry.dispose();stick.material.dispose();}
  const h=host({actualUI:true});
  for(const p of Object.values(patterns.DRUM_PATTERNS)){
    assert.equal(h.drum.open(),true);assert.equal(h.drum.choose(p.id),true);const origin=h.now()+3000;h.setNow(origin);h.drum.tick();
    for(const n of p.notes){h.setNow(origin+n.t*1000);h.drum.tick();h.drum.strike(n.surface,h.now());}
    h.setNow(origin+(p.duration+.12)*1000);h.drum.tick();const result=h.drum.snapshot();assert.equal(result.state,'result');assert.equal(result.result.accuracy,1);assert.equal(result.leased,false);assert.equal(h.prop,4);h.drum.stop();
  }
  assert.equal(h.done.length,3);h.drum.dispose();assert.equal(h.doc.head.children.length,0);assert.equal(h.doc.body.children.length,0);
  const copy=JSON.parse(fs.readFileSync(url('content/nq/drum.json'),'utf8'));for(const [key,row]of Object.entries(copy))for(const lang of ['vi','en'])assert.equal(typeof row[lang],'string',key+' '+lang);
  for(const file of ['drum.js','drum_ui.js','drum_patterns.js'])assert.doesNotMatch(fs.readFileSync(url('js/nq/world/'+file),'utf8'),/[\u00c0-\u024f\u1ea0-\u1ef9]/,'all authored UI copy lives in the content table');
});
test('owned content-table notifications survive closing a round and dispose cleanly',()=>{
  const h=host({actualUI:true});h.drum.open();h.drum.choose('vao_lop');h.key('Escape');
  assert.equal(h.doc.body.children.length,1);assert.equal(h.doc.body.children[0].attributes.role,'status');
  assert.match(h.doc.body.children[0].textContent,/trống|nhịp/);assert.equal(h.doc.head.children.length,1);
  h.drum.dispose();assert.equal(h.doc.body.children.length,0);assert.equal(h.doc.head.children.length,0);
});

test('TRONG1F result returns gameplay keys and still closes with Escape',()=>{
  const h=host();h.drum.open();h.drum.choose('vao_lop');h.advance(3000+(patterns.DRUM_PATTERNS.vao_lop.duration+.2)*1000);
  assert.equal(h.drum.snapshot().state,'result');
  for(const code of ['Space','KeyJ','KeyF','KeyK'])assert.equal(h.key(code),0,code+' must reach gameplay after the lease was released');
  assert.equal(h.played.length,0);assert.equal(h.key('Escape'),1);assert.equal(h.drum.snapshot().state,'idle');h.drum.dispose();
});
test('TRONG1F replay accepts drift within 2.5 m and explains an invalid restart',()=>{
  for(const drift of [1.21,2.49,2.51]){
    const h=host();h.drum.open();h.drum.choose('vao_lop');h.advance(3000+(patterns.DRUM_PATTERNS.vao_lop.duration+.2)*1000);
    h.game.pState.pos.x+=drift;h.game.pState.yaw+=Math.PI;
    assert.equal(h.drum.choose('vao_lop'),drift<=2.5,'replay uses the playing radius, including after the player turns');
    if(drift>2.5){assert.deepEqual(h.toasts,['aborted']);assert.equal(h.calls.taken,1);}else{assert.equal(h.calls.taken,2);assert.equal(h.drum.snapshot().state,'countdown');}
    h.drum.dispose();assert.equal(h.calls.taken,h.calls.released);
  }
});
test('TRONG1F every adjacent phone note clears its neighbour at 390 px',()=>{
  const h=host({actualUI:true});h.drum.open();const measurements=[];
  const find=(el,cls)=>el.className?.split(' ').includes(cls)?el:el.children.map(e=>find(e,cls)).find(Boolean);
  for(const pattern of Object.values(patterns.DRUM_PATTERNS)){
    h.drum.choose(pattern.id);const root=h.doc.body.children.find(e=>e.className==='nqDrum'),lane=find(root,'nqDrumLane');
    // 390 - 24 outer margin - 2 border - 28 narrow-screen padding.
    lane.clientWidth=336;h.drum.tick();const dots=lane.children.slice(1);let minimum=Infinity;
    for(let i=1;i<dots.length;i++){
      const distance=(parseFloat(dots[i].style.left)-parseFloat(dots[i-1].style.left))*lane.clientWidth/100;
      const radii=(parseFloat(dots[i].style.width)+parseFloat(dots[i-1].style.width))/2;
      assert.ok(Number.isFinite(radii),'dot diameter must be derived in the actual DOM update');
      minimum=Math.min(minimum,distance-radii);assert.ok(distance-radii>=4-1e-8,pattern.id+' adjacent notes need 4 px clearance, including borders');
    }
    const mat=dots.find((e,i)=>pattern.notes[i].surface==='mat'),tang=dots.find((e,i)=>pattern.notes[i].surface==='tang');
    assert.equal(parseFloat(tang.style.width),parseFloat(mat.style.width)/2);
    measurements.push({id:pattern.id,minimumGapPx:minimum,diameterPx:parseFloat(mat.style.width)});
    h.advance(3000+(pattern.duration+.2)*1000);
  }
  const css=h.doc.head.children[0].textContent;assert.match(css,/font-family:inherit/);assert.match(css,/box-sizing:border-box/);
  console.log('TRONG1F_PHONE '+JSON.stringify(measurements));h.drum.dispose();
});

test('NQFIX1 stick follows the visible N1 right palm in world space and returns to its stand',async()=>{
  const {makeN1Player}=await import('../../js/n1_character.js'),{configureN1Assets}=await import('../../js/n1_assets.js');
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js'),original=GLTFLoader.prototype.loadAsync;
  const model=JSON.parse(fs.readFileSync(url('tests/fixtures/linhseat/n1_skeletons.json'),'utf8')).models.find(m=>m.asset==='male'&&m.tier==='full');
  const source=new THREE.Group(),nodes=model.nodes.map(n=>{
    const o=n.bone?new THREE.Bone():new THREE.Group();o.name=n.name;o.position.fromArray(n.position);o.quaternion.fromArray(n.quaternion);o.scale.fromArray(n.scale);return o;
  });
  model.nodes.forEach((n,i)=>n.children.forEach(c=>nodes[i].add(nodes[c])));model.roots.filter(i=>model.nodes[i].name!=='char1').forEach(i=>source.add(nodes[i]));
  const geo=new THREE.BoxGeometry(.4,1.75,.25);geo.translate(0,.875,0);const count=geo.attributes.position.count,weights=new Float32Array(count*4);
  for(let i=0;i<count;i++)weights[i*4]=1;
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(new Uint16Array(count*4),4));geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  const mat=new THREE.MeshStandardMaterial(),mesh=new THREE.SkinnedMesh(geo,mat);source.add(mesh);source.updateMatrixWorld(true);mesh.bind(new THREE.Skeleton([nodes.find(n=>n.name==='Hips'),...nodes.filter(n=>n.isBone&&n.name!=='Hips')]));
  GLTFLoader.prototype.loadAsync=async()=>({scene:source,animations:[new THREE.AnimationClip('Idle',1,[])]});
  configureN1Assets({male:'nqfix1-male',female:'nqfix1-female'},s=>s,s=>s+'-lite');
  const h=host();let rig;
  try{
    rig=makeN1Player({gender:'male'});await rig.ready;h.game.player=rig;h.scene.position.set(7,1,-4);h.scene.add(rig.group);
    rig.group.position.copy(h.game.pState.pos);rig.group.rotation.y=h.game.pState.yaw;rig.tickN1(.05);
    assert.equal(rig.n1Ready,true);assert.equal(rig.mesh.visible,false,'the production procedural rig is hidden');
    h.drum.tick();const rest=h.drum.stick.getWorldPosition(new THREE.Vector3());assert.equal(h.drum.open(),true);h.drum.tick();
    for(const stage of ['menu','countdown','playing']){
      if(stage==='countdown')h.drum.choose('vao_lop');if(stage==='playing'){h.advance(3000);h.drum.strike('mat');h.advance(90);}
      for(const yaw of [h.game.pState.yaw,h.game.pState.yaw+.6]){
        rig.group.rotation.y=yaw;rig.tickN1(.05);h.drum.tick();
        assert.ok(h.drum.stick.parent===h.scene,'the stick must stay outside the hidden rig');
        for(let n=h.drum.stick;n;n=n.parent)assert.equal(n.visible,true);
        const palm=rig.palmWorld('R',new THREE.Vector3());assert.ok(palm);
        assert.ok(h.drum.stick.getWorldPosition(new THREE.Vector3()).distanceTo(palm)<1e-7,stage+' grip follows N1 every frame');
      }
    }
    const swung=h.drum.stick.quaternion.clone();h.advance(250);assert.ok(swung.angleTo(h.drum.stick.quaternion)>.1,'the hit changes the world-space stick direction');
    h.drum.stop();assert.ok(h.drum.stick.getWorldPosition(new THREE.Vector3()).distanceTo(rest)<1e-8);assert.equal(rig.propId(),0);
  }finally{h.drum.dispose();rig?.disposeN1();GLTFLoader.prototype.loadAsync=original;geo.dispose();mat.dispose();}
});

class Param {calls=[];setValueAtTime(v,t){this.calls.push(['set',v,t]);}linearRampToValueAtTime(v,t){this.calls.push(['linear',v,t]);}exponentialRampToValueAtTime(v,t){this.calls.push(['exp',v,t]);}cancelScheduledValues(){}}
class AudioNode {constructor(ctx,kind){this.ctx=ctx;this.kind=kind;ctx.nodes.push(this);this.frequency=new Param();this.gain=new Param();this.Q=new Param();this.starts=[];this.stops=[];}connect(){}disconnect(){this.disconnected=true;}start(t){this.starts.push(t);}stop(t){this.stops.push(t);}}
class AudioContext {static all=[];constructor(){this.nodes=[];this.currentTime=0;this.sampleRate=44100;this.state='running';this.destination={};AudioContext.all.push(this);}createGain(){return new AudioNode(this,'gain');}createOscillator(){return new AudioNode(this,'oscillator');}createBufferSource(){return new AudioNode(this,'buffer');}createBiquadFilter(){return new AudioNode(this,'filter');}createBuffer(ch,len,rate){const data=new Float32Array(len);return {getChannelData:()=>data,length:len,sampleRate:rate};}close(){return Promise.resolve();}advance(t){this.currentTime=t;for(const n of this.nodes)if(!n.ended&&n.stops.length&&Math.min(...n.stops)<=t){n.ended=true;n.onended?.();}}}
const sources=c=>c.nodes.filter(n=>n.starts.length);
test('procedural hit recipes, scheduled time, voice stealing, mute and cue stop recovery',()=>{
  const doc=new Target();doc.hidden=false;let muted=false,level=1;AudioContext.all=[];
  const sfx=createNqSfx({AudioContext,doc,settings:()=>({muted,master:level,sfx:1})});
  assert.equal(sfx.play('drum_tung'),true,'BASE rejects the new cue');const c=AudioContext.all.at(-1),first=sources(c);assert.equal(first.length,3);
  const pitch=first.filter(n=>n.kind==='oscillator')[0].frequency.calls;assert.ok(pitch.some(([k,v])=>k==='set'&&v>=88&&v<=96));assert.ok(pitch.some(([k,v,t])=>k==='exp'&&v===60&&Math.abs(t-.12)<1e-8));
  assert.ok(first.every(n=>Math.min(...n.stops)<=.9));assert.ok(first.find(n=>n.kind==='buffer').stops[0]<=.025);
  for(let i=0;i<12;i++)assert.equal(sfx.play('drum_tung'),true);assert.ok(sfx.active()<=9);assert.ok(first.some(n=>n.stops.includes(0)),'oldest hit is stolen');
  const before=sources(c).length;assert.equal(sfx.play('drum_cac',{when:.5}),true);const cac=sources(c).slice(before);assert.ok(cac.length<=2);assert.ok(cac.every(n=>n.starts[0]===.5&&n.stops[0]-.5<=.080000001));
  assert.ok(cac[0].buffer.getChannelData(0).some(v=>v!==0));
  sfx.stopAll();assert.equal(sfx.play('drum_tung'),true,'ceremony stop does not mute later hits');
  muted=true;let count=c.nodes.length;assert.equal(sfx.play('drum_tung'),false);assert.equal(c.nodes.length,count);muted=false;level=0;assert.equal(sfx.play('drum_cac'),false);assert.equal(c.nodes.length,count);level=1;doc.hidden=true;assert.equal(sfx.play('drum_cac'),false);assert.equal(c.nodes.length,count);sfx.dispose();assert.equal(doc.added,doc.removed);
});
test('menu warms the audio context without sources; muted preparation allocates no nodes',()=>{
  const doc=new Target();let muted=true;AudioContext.all=[];
  const sfx=createNqSfx({AudioContext,doc,settings:()=>({muted,master:1,sfx:1})});
  assert.equal(sfx.prepareDrum(),false);assert.equal(AudioContext.all.length,0);
  muted=false;assert.equal(sfx.prepareDrum(),true);assert.equal(AudioContext.all.length,1);
  const ctx=AudioContext.all[0];assert.equal(sources(ctx).length,0);assert.equal(sfx.active(),0);
  assert.equal(sfx.play('drum_tung'),true);assert.equal(AudioContext.all.length,1);assert.equal(sources(ctx).length,3);sfx.dispose();
});
test('dense ba_hoi hits preserve melody scheduling and future offline notes',()=>{
  const doc=new Target();const timers=[];let ctx;
  const sfx=createNqSfx({AudioContext,doc,settings:()=>({muted:false,master:1,sfx:1}),schedule:(fn,ms)=>{timers.push({fn,at:(ctx?.currentTime??0)+ms/1000});return fn;},cancel:()=>{}});
  assert.equal(sfx.startMelody(),true);ctx=AudioContext.all.at(-1);const initial=sources(ctx).filter(n=>n.type==='triangle').length;
  for(let t=0;t<12;t+=.18){ctx.advance(t);while(timers.length&&timers[0].at<=t){timers.shift().fn();}assert.equal(sfx.play('drum_tung'),true);assert.ok(sfx.active()<=24);}
  assert.ok(sources(ctx).filter(n=>n.type==='triangle').length>initial,'melody keeps scheduling at later bar boundaries');sfx.dispose();
  const offline=createNqSfx({AudioContext,doc,settings:()=>({muted:false,master:1,sfx:1})});for(const n of patterns.DRUM_PATTERNS.ba_hoi.notes)assert.equal(offline.play(n.surface==='mat'?'drum_tung':'drum_cac',{when:n.t}),true);
  const c=AudioContext.all.at(-1);assert.ok(sources(c).some(n=>n.starts[0]>20));offline.dispose();
});
test('student drum duty completes once per VN day, never for another role or below 70 percent',()=>{
  for(const role of ['student','alumni','guest']){
    const records=[],data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},events=new Target();let time=Date.parse('2026-11-16T06:00:00Z');
    const tasks=createRoleTasks({identity:{get:()=>({role,at:time})},storage,events,now:()=>time,emit:row=>records.push(row)});tasks.start();
    assert.equal(tasks.drumDone({pattern:'vao_lop',accuracy:.699}),false);
    assert.equal(tasks.drumDone({pattern:'vao_lop',accuracy:.70}),role==='student');assert.equal(records.length,role==='student'?1:0);
    assert.equal(tasks.drumDone({pattern:'ba_hoi',accuracy:1}),false);
    if(role==='student'){assert.ok(tasks.progress().done.includes('drum'));assert.equal(records[0].type,'role_task');assert.ok(tasks.available().includes('drum'));time+=86400000;assert.equal(tasks.drumDone({pattern:'ba_hoi',accuracy:1}),true);}
    tasks.stop();assert.equal(events.added,events.removed);
  }
});
