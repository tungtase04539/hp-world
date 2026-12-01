await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const THREE = await import('three');
const {makeHumanoid} = await import('../../js/character.js');
const {createNqUniform} = await import('../../js/nq/role/uniform.js');
const {createRolePicker} = await import('../../js/nq/role/picker.js');
const {createIdentity} = await import('../../js/nq/role/identity.js');
const {NQ_LOOKS, NQ_LOOK_STORAGE, nqCostumeKey, nqLookExtras, readSavedNqLook} = await import('../../js/shared/nq_looks.js');
const {compileRules, releaseText, checkContent} = await import('../../tools/build_pages.mjs');
// Keep the map-wide regression runnable against the pre-selector base too.
const policy = await import('../../js/nq/role/outfit.js').catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === new URL('../../js/nq/role/outfit.js', import.meta.url).href) return {};
  throw error;
});
const uniform = JSON.parse(readFileSync(new URL('../../content/nq/uniform.json', import.meta.url), 'utf8'));
const memory = value => {
  let raw = value;
  return {getItem: () => raw ?? null, setItem(key, value) { assert.equal(key, NQ_LOOK_STORAGE); raw = value; }};
};
function fixture({role = 'student', gender = 'female', api = true, fallback = false, storage = memory(), accept = true} = {}) {
  const rig = makeHumanoid(), events = [], canvases = [];
  rig.gender = gender; rig.n1Fallback = fallback; rig.n1SelectedReady = true; rig.n1Loading = false;
  const status = {loading:false, override:{key:null,active:false,error:null}};
  let currentRole = role, statusCalls = 0;
  rig.n1Status = () => { statusCalls++; return status; };
  rig.costumeOverride = () => status.override.key;
  if (api) rig.setCostumeOverride = key => {
    events.push(['override',key]); status.override = {key,active:key !== null,error:null}; return key === null || accept;
  };
  rig.setNqExtras = list => { events.push(['extras',list]); };
  rig.setClubUniform = badge => { events.push(['club',badge]); };
  for (const name of ['setOutfit','setGender','sit','animate']) rig[name] = () => { throw Error('controller must not call ' + name); };
  const makeCanvas = () => {
    const ops = [], context = new Proxy({}, {get: (obj, key) => key in obj ? obj[key] : key === 'measureText' ? () => ({width:100}) : (...args) => ops.push([key,...args]), set: (obj, key, value) => (obj[key] = value, true)});
    const canvas = {width:0,height:0,getContext:()=>context,setAttribute(){}};
    canvases.push({canvas,ops}); return canvas;
  };
  const control = createNqUniform({rig, getRole:()=>typeof currentRole === 'function' ? currentRole() : currentRole,
    getPlayer:()=>({x:999,z:999,mounted:true}), inSchool:()=>false, storage, makeCanvas});
  return {rig, control, events, status, storage, canvases, statusCalls:()=>statusCalls,
    role(value) { currentRole = value; }, ticks(n = 100) { for (let i = 0; i < n; i++) control.tick(.25); }};
}
function owned(t, options) { const f = fixture(options); t.after(()=>f.control.dispose()); return f; }
const calls = (f, kind) => f.events.filter(row=>row[0] === kind).map(row=>row[1]);
function shader(f) {
  const result = {uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
  f.rig.mesh.material.onBeforeCompile(result, {}); return result;
}

test('NQOD2 regression: the shader uniform stays worn outside school while mounted', t => {
  const f = owned(t, {api:false,gender:'male'});
  f.control.tick(.25);
  assert.equal(f.control.isWorn(), true, 'map-wide uniform must stay worn outside school and while mounted');
  assert.notEqual(f.rig.mesh.material.customProgramCacheKey().indexOf('-nq-uniform-v1'), -1);
});

test('NQOD2 policy shares the network allowlist and frozen allocation-free options', () => {
  assert.equal(policy.NQ_NET_LOOKS, NQ_LOOKS);
  assert.equal(policy.costumeKey, nqCostumeKey); assert.equal(policy.nqLookExtras, nqLookExtras);
  assert.deepEqual(policy.NQ_WEAR_LOOKS, NQ_LOOKS.filter(look=>look !== 'none'));
  assert.equal(policy.NQ_WEAR_LOOKS.length, NQ_LOOKS.length - 1);
  assert.ok(Object.isFrozen(policy.NQ_WEAR_LOOKS));
  for (const [role, options] of [['student',['hs','hsw','cn']],['alumni',['hs','hsw','cn','le']],['guest',[]],[null,[]]]) {
    assert.deepEqual(policy.lookOptions(role), options); assert.ok(Object.isFrozen(policy.lookOptions(role)));
    for (let i = 0; i < 100; i++) assert.equal(policy.lookOptions(role), policy.lookOptions(role));
  }
  for (const gender of ['male','female']) for (const look of NQ_LOOKS) assert.equal(policy.costumeKey(look,gender), nqCostumeKey(look,gender));
});

test('NQOD2 default/effective matrix preserves saved bow choice through gender and role changes', () => {
  for (const role of ['student','alumni','guest']) for (const gender of ['male','female']) {
    const fallback = role === 'student' ? gender === 'female' ? 'hs_bow' : 'hs' : role === 'alumni' ? 'le' : null;
    assert.equal(policy.defaultLook(role, gender), fallback);
    for (const saved of [null,'unknown',...NQ_LOOKS]) {
      const base = saved === 'hs_bow' ? 'hs' : saved;
      const offered = policy.lookOptions(role).includes(base);
      const expected = !offered ? fallback : saved === 'hs_bow' && gender === 'male' ? 'hs' : saved;
      assert.equal(policy.effectiveLook(saved,role,gender), expected, `${role}/${gender}/${saved}`);
    }
  }
  const saved = {look:'hs_bow'};
  assert.equal(policy.effectiveLook(saved.look,'student','male'), 'hs');
  assert.equal(policy.effectiveLook(saved.look,'student','female'), 'hs_bow');
  assert.deepEqual(saved, {look:'hs_bow'});
});

test('NQOD2 storage accepts legacy/invalid values, ignores unknown keys and preserves the legacy write', t => {
  for (const value of [undefined,'null','{','[]','{}','{"on":"false"}','{"on":true}','{"look":"unknown","bow":false}','{"look":"none"}']) {
    const f = owned(t, {storage:memory(value)});
    assert.equal(f.control.preference(), true); assert.equal(f.control.look(), 'hs_bow');
    f.control.setPreference(false);
    assert.deepEqual(JSON.parse(f.storage.getItem()), {on:false});
  }
  const f = owned(t, {storage:memory('{"on":false,"look":"hsw","bow":true,"extra":"ignored"}')});
  assert.equal(f.control.preference(), false); assert.equal(f.control.look(), 'hsw');
  f.control.setPreference(false);
  assert.deepEqual(JSON.parse(f.storage.getItem()), {on:false,look:'hsw'});
  f.role('guest'); f.control.setPreference(false);
  assert.deepEqual(JSON.parse(f.storage.getItem()), {on:false,look:'hsw'});
  f.role('student');
  f.control.setLook('cn');
  assert.deepEqual(JSON.parse(f.storage.getItem()), {on:true,look:'cn'});
  assert.deepEqual(readSavedNqLook(f.storage), {on:true,look:f.control.state().netLook});
  for (const value of ['none','invalid',null,undefined]) f.control.setLook(value);
  assert.equal(f.control.look(), 'cn');
});

test('NQOD2 chosen storage has exactly on/look and D1 reads the effective worn token', t => {
  const f = owned(t, {gender:'male'});
  f.control.setLook('hs_bow');
  assert.deepEqual(JSON.parse(f.storage.getItem()), {on:true,look:'hs'});
  assert.deepEqual(readSavedNqLook(f.storage), {on:true,look:'hs'});
  f.rig.gender = 'female'; f.control.tick(.25);
  assert.equal(f.control.look(), 'hs_bow');
  f.control.setBow(false);
  assert.deepEqual(JSON.parse(f.storage.getItem()), {on:true,look:'hs'});
  f.control.setBow(true);
  assert.deepEqual(readSavedNqLook(f.storage), {on:true,look:'hs_bow'});
  f.rig.gender = 'male'; f.control.tick(.25); f.control.setBow(false);
  f.rig.gender = 'female'; f.control.tick(.25); assert.equal(f.control.look(), 'hs_bow');
  f.control.setLook('hsw'); f.control.setBow(true); assert.equal(f.control.look(), 'hsw');
  f.control.setPreference(false);
  assert.deepEqual(JSON.parse(f.storage.getItem()), {on:false,look:'hsw'});
});

test('NQOD2 throwing storage, including its global getter, stays safe', t => {
  const f = owned(t, {storage:{getItem(){throw Error('read');},setItem(){throw Error('write');}}});
  assert.equal(f.control.preference(),true);
  assert.doesNotThrow(()=>{f.control.setLook('hsw');f.control.setPreference(false);f.control.setBow(true);});
  const descriptor = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  try {
    Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('unavailable');}});
    const rig = makeHumanoid(), control = createNqUniform({rig,getRole:()=>'student',getPlayer:()=>true,inSchool:()=>false});
    assert.doesNotThrow(()=>{control.setLook('cn');control.dispose();});
  } finally { if (descriptor) Object.defineProperty(globalThis,'localStorage',descriptor); else delete globalThis.localStorage; }
});

test('NQOD2 costume keys, extras and immutable state stay stable over 100 ticks per look', t => {
  const f = owned(t, {role:'alumni'}), original = f.rig.mesh.material;
  for (const token of policy.NQ_WEAR_LOOKS) {
    f.control.setLook(token);
    const state = f.control.state(), setters = calls(f,'override').length, extras = calls(f,'extras').length, diagnostics = f.statusCalls();
    assert.equal(state.mode,'costume'); assert.equal(state.key,nqCostumeKey(token,'female'));
    assert.equal(state.netLook,token); assert.ok(NQ_LOOKS.includes(state.netLook)); assert.ok(Object.isFrozen(state));
    assert.equal(f.control.isWorn(),true); assert.equal(f.rig.mesh.material,original);
    assert.deepEqual(f.control.stats(),{materials:0,textures:0,clubSource:'none'});
    f.ticks();
    assert.equal(f.control.state(),state); assert.equal(calls(f,'override').length,setters);
    assert.equal(calls(f,'extras').length,extras); assert.equal(f.statusCalls(),diagnostics);
  }
  assert.deepEqual(calls(f,'override'), ['nq_hs','nq_hsw','nq_cn','nq_le']);
  assert.deepEqual(calls(f,'extras'), policy.NQ_WEAR_LOOKS.map(token=>nqLookExtras(token,'female')));
});

test('NQOD2 gender change keeps the key but reapplies extras once and restores saved bow', t => {
  const f = owned(t);
  f.control.wear(); f.rig.gender = 'male'; f.control.tick(.25); f.ticks();
  assert.equal(f.control.look(),'hs'); assert.deepEqual(f.control.state().extras,[]);
  f.rig.gender = 'female'; f.control.tick(.25); f.ticks();
  assert.equal(f.control.look(),'hs_bow'); assert.deepEqual(f.control.state().extras,['bow']);
  assert.deepEqual(calls(f,'override'),['nq_hs']); assert.deepEqual(calls(f,'extras'),[['bow'],[],['bow']]);
});

test('NQOD2 off/guest/dispose clear our override before club restore and extras removal', t => {
  for (const change of ['off','guest','dispose','remove']) {
    const f = owned(t), badge = {color:'#123456'};
    f.rig.setClubUniform(badge); f.control.wear(); f.events.length = 0;
    if (change === 'off') f.control.setPreference(false);
    else if (change === 'guest') { f.role('guest'); f.control.tick(.25); }
    else f.control[change]();
    assert.deepEqual(f.events,[['override',null],['club',badge],['extras',[]]]);
    assert.equal(f.control.isWorn(),false); assert.equal(f.control.state().netLook,'none');
    if (change !== 'remove') { const count=f.events.length; f.ticks(); assert.equal(f.events.length,count); }
  }
  const f = owned(t); f.control.remove(); f.control.dispose(); assert.deepEqual(calls(f,'override'),[]);
});

test('NQOD2 missing player and role changes remove the look; outside/mounted never gate it', t => {
  const rig = makeHumanoid(); let player = null;
  const control = createNqUniform({rig,getRole:()=>'student',getPlayer:()=>player,inSchool:()=>{throw Error('obsolete gate');},storage:null});
  t.after(()=>control.dispose()); control.tick(.25); assert.equal(control.isWorn(),false);
  player = {mounted:true,x:999,z:999}; control.tick(.25); assert.equal(control.isWorn(),true);
  player = null; control.tick(.25); assert.equal(control.state().netLook,'none');
});

test('NQOD2 false setter fails a key once per session and clears before shader/extras', t => {
  const f = owned(t,{accept:false}); f.control.wear();
  assert.equal(f.control.state().mode,'shader'); assert.equal(f.control.stats().materials,1);
  assert.deepEqual(f.events.slice(0,4),[['club',null],['override','nq_hs'],['override',null],['extras',['bow']]]);
  f.ticks(); f.control.setPreference(false); f.control.setLook('hs_bow'); f.ticks();
  assert.deepEqual(calls(f,'override'),['nq_hs',null]);
  f.control.setLook('cn'); assert.deepEqual(calls(f,'override'),['nq_hs',null,'nq_cn',null]);
});

test('NQOD2 override errors degrade even after loading settles ready', t => {
  const f = owned(t); f.rig.n1Loading = true; f.status.loading = true; f.control.wear();
  f.status.override.error = 'expected missing optional costume';
  f.rig.n1Loading = false; f.status.loading = false; f.rig.n1SelectedReady = true;
  f.control.tick(.25); assert.equal(f.control.state().mode,'shader'); f.ticks();
  assert.deepEqual(calls(f,'override'),['nq_hs',null]);
});

test('NQOD2 never-ready waits for loading and two settled ticks, then falls back once', t => {
  const f = owned(t); f.rig.n1SelectedReady = false; f.rig.n1Loading = true; f.status.loading = true;
  f.control.wear(); f.ticks(); assert.equal(f.control.state().mode,'costume');
  f.status.loading = false; f.rig.n1Loading = false;
  f.control.tick(.25); assert.equal(f.control.state().mode,'costume');
  f.control.tick(.25); assert.equal(f.control.state().mode,'shader');
  f.ticks(); assert.deepEqual(calls(f,'override'),['nq_hs',null]);
});

test('NQOD2 new D1 request invalidates the settled fast path and catches override errors', t => {
  const f = owned(t); f.control.wear(); f.ticks();
  f.rig.ready = Promise.resolve(); f.status.override.error = 'LOD request failed';
  f.control.tick(.25); assert.equal(f.control.state().mode,'shader');
});

test('NQOD2 procedural/no API shader has per-look colours and only female hs has a badge', t => {
  for (const gender of ['male','female']) for (const reason of ['procedural','no-api','false']) {
    const f = owned(t,{gender,role:'alumni',api:reason !== 'no-api',fallback:reason === 'procedural',accept:reason !== 'false'});
    for (const token of policy.NQ_WEAR_LOOKS) {
      f.control.setLook(token);
      const effective = token === 'hs_bow' && gender === 'male' ? 'hs' : token;
      assert.equal(f.control.state().mode,'shader'); assert.equal(f.control.state().netLook,effective);
      const s = shader(f), row = uniform.looks[effective === 'hs_bow' ? 'hs' : effective];
      const colors = row.colors || (gender === 'female' ? row.colors_f : row.colors_m);
      assert.ok(s.uniforms.nqUniformShirt.value.equals(new THREE.Color(colors.shirt)));
      assert.ok(s.uniforms.nqUniformLowerColor.value.equals(new THREE.Color(colors.lower)));
      const texture = s.uniforms.nqUniformBadge.value;
      if (gender === 'female' && ['hs','hs_bow'].includes(effective)) {
        assert.equal(texture.isCanvasTexture,true); assert.ok(f.canvases.at(-1).ops.some(op=>op[0] === 'fillText'));
      } else {
        assert.equal(texture.image.width,1); assert.equal(texture.image.height,1); assert.deepEqual([...texture.image.data],[0,0,0,0]);
      }
      let disposed = 0; texture.addEventListener('dispose',()=>disposed++);
      const key = f.rig.mesh.material.customProgramCacheKey(); f.ticks();
      assert.equal(f.rig.mesh.material.customProgramCacheKey(),key); assert.match(key,/-nq-uniform-v1$/);
      f.control.remove(); assert.equal(disposed,1); assert.equal(f.control.stats().textures,0);
    }
    if (reason !== 'false') assert.deepEqual(calls(f,'override'),[]);
  }
});

test('NQOD2 changing from shader to costume removes every shader clone before the setter', t => {
  const f = owned(t,{fallback:true}), original = f.rig.mesh.material;
  f.control.setLook('cn'); assert.notEqual(f.rig.mesh.material,original);
  const setter = f.rig.setCostumeOverride;
  f.rig.setCostumeOverride = key => { assert.equal(f.rig.mesh.material,original); return setter(key); };
  f.rig.n1Fallback = false; f.control.tick(.25);
  assert.equal(f.control.state().mode,'costume'); assert.equal(f.control.stats().materials,0);
});

test('NQOD2 registry restores the last live owner; subscriptions fire only for state changes', t => {
  const previous = policy.outfitControl(), f = owned(t);
  assert.equal(policy.outfitControl(),f.control);
  const seen = [], off = f.control.subscribe(state=>seen.push(state));
  f.control.wear(); assert.equal(seen.length,1); f.ticks(); assert.equal(seen.length,1);
  f.control.setLook('cn'); assert.equal(seen.length,2); f.control.setLook('cn'); assert.equal(seen.length,2);
  f.rig.gender = 'male'; f.control.tick(.25); assert.equal(seen.length,3);
  f.control.setPreference(false); assert.equal(seen.length,4); f.control.setPreference(false); f.ticks(); assert.equal(seen.length,4);
  off(); f.control.setLook('hsw'); assert.equal(seen.length,4);
  const other = owned(t), latest = owned(t);
  other.control.dispose(); assert.equal(policy.outfitControl(),latest.control);
  latest.control.dispose(); assert.equal(policy.outfitControl(),f.control);
  f.control.dispose(); assert.equal(policy.outfitControl(),previous);
});

class Events {
  listeners = new Map();
  addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type,new Set()); this.listeners.get(type).add(fn); }
  removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
  dispatchEvent(event) { for (const fn of [...this.listeners.get(event.type) ?? []]) fn(event); }
  count() { return [...this.listeners.values()].reduce((n, list)=>n+list.size,0); }
}
class Element extends Events {
  constructor(tag,doc) { super(); Object.assign(this,{tagName:tag.toUpperCase(),ownerDocument:doc,children:[],style:{},attributes:{},value:'',hidden:false,disabled:false,textContent:''}); }
  appendChild(child) { child.parentNode=this; this.children.push(child); return child; }
  remove() { if (this.parentNode) this.parentNode.children=this.parentNode.children.filter(child=>child !== this); this.parentNode=null; }
  setAttribute(key,value) { this.attributes[key]=String(value); }
  getAttribute(key) { return this.attributes[key] ?? null; }
  focus() { this.ownerDocument.activeElement=this; }
  click() { if (!this.disabled) this.dispatchEvent({type:'click',target:this}); }
}
const elements = root => [root,...root.children.flatMap(elements)];
function pickerFixture(t,{gender='female',role=null,lang='vi',control=true}={}) {
  const doc = new Events(); doc.createElement=tag=>new Element(tag,doc); doc.body=doc.createElement('body'); doc.activeElement=doc.body;
  const identity=createIdentity({storage:null,now:()=>Date.parse('2026-11-20T00:30:00+07:00')});
  if (role) identity.set({role,name:'Nguyễn Văn An',khoa:role==='student'?'2024–2027':'1990–1993'});
  const f = owned(t,{gender,role:()=>identity.get()?.role}), picker=createRolePicker({doc,identity,L:pair=>pair[lang],outfits:()=>control ? f.control : null});
  t.after(()=>picker.dispose()); picker.open();
  const all=()=>elements(doc.body), by=(attr,value)=>all().find(el=>el.getAttribute(attr) === value);
  return {...f,picker,doc,identity,all,by,choose:role=>{by('data-role',role).click();by('data-field','name').value='Nguyễn Văn An';by('data-field','year').value=role==='student'?'2024':'1990';},outfit:token=>by('data-outfit',token),bow:()=>by('data-outfit-bow','')};
}

test('NQOD2 picker hides outfits before choice, for guests and without a controller', t => {
  for (const control of [false,true]) {
    const f=pickerFixture(t,{control}); assert.equal(f.all().filter(el=>el.getAttribute('data-outfit')).length,0);
    f.choose('guest'); assert.equal(f.all().filter(el=>el.getAttribute('data-outfit')).length,0); assert.equal(f.bow(),undefined);
    if (!control) { f.choose('student'); assert.equal(f.all().filter(el=>el.getAttribute('data-outfit')).length,0); }
  }
});

test('NQOD2 picker options, gender labels, bow visibility and touch sizes work in vi/en', t => {
  for (const gender of ['male','female']) for (const lang of ['vi','en']) {
    const f=pickerFixture(t,{gender,lang});
    for (const role of ['student','alumni']) {
      f.choose(role);
      const options=f.all().filter(el=>el.getAttribute('data-outfit'));
      assert.equal(options.length,policy.lookOptions(role).length);
      assert.deepEqual(options.map(el=>el.getAttribute('data-outfit')),policy.lookOptions(role));
      for (const button of options) { assert.ok(parseFloat(button.style.minHeight)>=44); assert.equal(button.style.width,'100%'); }
      if (role === 'alumni') assert.equal(f.outfit('le').textContent,uniform.looks.le[gender === 'female' ? 'label_f' : 'label_m'][lang]);
      assert.equal(f.outfit('hsw').textContent,uniform.looks.hsw.label[lang]);
      f.outfit('hs').click();
      if (gender === 'female') {
        assert.equal(f.bow().getAttribute('aria-pressed'),'true'); assert.equal(f.bow().textContent,uniform.bow[lang]); assert.ok(parseFloat(f.bow().style.minHeight)>=44);
        f.bow().click(); assert.equal(f.bow().getAttribute('aria-pressed'),'false');
      } else assert.equal(f.bow(),undefined);
      f.outfit('hsw').click(); assert.equal(f.bow(),undefined);
      f.outfit('cn').click(); assert.equal(f.bow(),undefined);
    }
  }
});

test('NQOD2 picker saves through identity validation, applies the token and turns wearing on', t => {
  const f=pickerFixture(t); f.control.setPreference(false); f.choose('student');
  f.outfit('hs').click(); f.bow().click();
  const input=f.by('data-field','year'); input.value='bad';
  f.by('data-action','save').click(); assert.equal(f.control.preference(),false); assert.equal(f.identity.get(),null);
  input.value='2024'; f.by('data-action','save').click();
  assert.equal(f.control.preference(),true); assert.equal(f.control.look(),'hs'); assert.equal(f.control.isWorn(),true);
  f.picker.open('panel'); assert.equal(f.bow().getAttribute('aria-pressed'),'false');
  f.bow().click(); f.by('data-action','save').click(); assert.equal(f.control.look(),'hs_bow');
  f.picker.open('panel'); f.outfit('hsw').click(); f.by('data-action','save').click();
  assert.equal(f.control.look(),'hsw'); assert.deepEqual(readSavedNqLook(f.storage),{on:true,look:'hsw'});
});

test('NQOD2 picker preselects a saved base or role default and cancel/Escape never apply a draft', t => {
  const f=pickerFixture(t,{role:'alumni'}); f.control.setLook('le');
  assert.equal(f.outfit('le').getAttribute('aria-pressed'),'true');
  f.choose('student'); assert.equal(f.outfit('hs').getAttribute('aria-pressed'),'true'); assert.ok(f.bow());
  f.outfit('cn').click(); f.by('data-action','close').click(); assert.equal(f.control.look(),'le');
  f.picker.open('panel'); f.outfit('hsw').click();
  f.doc.dispatchEvent({type:'keydown',key:'Escape',preventDefault(){}}); assert.equal(f.control.look(),'le');
  f.control.setLook('hs_bow'); f.picker.open('panel');
  assert.equal(f.outfit('hs').getAttribute('aria-pressed'),'true'); assert.equal(f.bow().getAttribute('aria-pressed'),'true');
});

test('NQOD2 picker traps Tab, gives new buttons a focus ring and cleans replaced listeners', t => {
  const f=pickerFixture(t); f.choose('student');
  const removed = f.all().filter(el=>el.getAttribute('data-outfit')); f.outfit('hsw').click();
  assert.ok(removed.every(el=>el.count() === 0));
  const target=f.outfit('hsw'); target.dispatchEvent({type:'focus'}); assert.match(target.style.boxShadow,/3px/);
  target.dispatchEvent({type:'blur'}); assert.equal(target.style.boxShadow,'none'); target.focus();
  let wrapped=false; f.doc.dispatchEvent({type:'keydown',key:'Tab',shiftKey:true,preventDefault(){wrapped=true;}});
  assert.equal(wrapped,false,'outfit buttons belong to the trap rather than being treated as outside it');
  f.by('data-role','student').focus();
  f.doc.dispatchEvent({type:'keydown',key:'Tab',shiftKey:true,preventDefault(){}}); assert.equal(f.doc.activeElement,f.by('data-action','close'));
  f.doc.dispatchEvent({type:'keydown',key:'Tab',shiftKey:false,preventDefault(){}}); assert.equal(f.doc.activeElement,f.by('data-role','student'));
  const detached=f.all(); f.picker.dispose(); assert.equal(f.doc.count(),0); assert.ok(detached.every(el=>el.count() === 0));
});

test('NQOD2 pure policy and runtime honour shared extras ownership and typed content gates', () => {
  const policySource=readFileSync(new URL('../../js/nq/role/outfit.js',import.meta.url),'utf8');
  assert.deepEqual([...policySource.matchAll(/from\s+['"]([^'"]+)['"]/g)].map(row=>row[1]),['../../shared/nq_looks.js']);
  const rules=compileRules(JSON.parse(readFileSync(new URL('../../tools/pages_manifest.json',import.meta.url),'utf8')));
  for (const file of ['js/nq/role/uniform.js','js/nq/role/picker.js']) {
    const source=readFileSync(new URL('../../'+file,import.meta.url),'utf8');
    assert.doesNotMatch(source,/regalia|\.setOutfit\(|\.setGender\(|\.sit\(|\.animate\(/);
    assert.deepEqual(checkContent(file,releaseText(file,source).check,rules,source).errors,[],file);
  }
});
