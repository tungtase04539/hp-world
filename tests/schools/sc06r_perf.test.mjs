await import('../net/register.mjs');

const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const THREE = await import('three');
const {initSchools, STREAM, CALL_CAP} = await import('../../js/schools/index.js');
const {texBudget, createSchoolAtlas} = await import('../../js/schools/tex.js');
const {buildMassing, buildDetail, createSchoolMaterials} = await import('../../js/schools/build.js');
const {SCHOOLS} = await import('../../js/schools/data.js');
const {SIGN_SLOTS, signProfile, createSchoolSignAtlas, createSchoolSignMesh} = await import('../../js/schools/signs.js');
const {createFlagLayer} = await import('../../js/schools/flags.js');
const {createDecorLayer} = await import('../../js/schools/decor.js');
const {parseCeremonyTable} = await import('../../js/nq/shared/ceremony.js');
const {contentTable} = await import('../../js/shared/ui_text.js');
const {subsystemOf, RULES, tagRoots} = await import('../../js/gfx/subsys.js');
const root = new URL('../../', import.meta.url);
const read = file => JSON.parse(fs.readFileSync(new URL(file, root), 'utf8'));
const names = contentTable(read('content/schools/names.json'), 'content/schools/names.json');
const decorTable = contentTable(read('content/schools/decor.json'), 'content/schools/decor.json');
const ceremonyTable = parseCeremonyTable(read('content/nq/ceremony.json'));
const longest = Object.values(names).map(row => row.vi).sort((a, b) => b.length - a.length)[0];
const levels = ['mn', 'th', 'thcs', 'thpt', 'voc', 'lc'];

function documentStub() {
  const painted = [], clears = [], listeners = new Map(), fontListeners = new Set();
  const face = {family:'Be Vietnam Pro', weight:'700', status:'loaded', unicodeRange:'U+0000-FFFF'};
  const fonts = {load:async()=>[face], [Symbol.iterator]:function*(){yield face;},
    addEventListener:(_type, fn)=>fontListeners.add(fn), removeEventListener:(_type, fn)=>fontListeners.delete(fn)};
  function createCanvas(w = 0, h = 0) {
    const canvas = {width:w, height:h};
    const target = {font:'', measureText(text) {
      const px = Number.parseFloat(this.font.replace(/^700\s+/, '')) || 32;
      return {width:text.length * px * .52, actualBoundingBoxAscent:px * .72, actualBoundingBoxDescent:px * .17};
    }, fillText(text, x, y) {painted.push({canvas, text, x, y, font:this.font});},
    clearRect(...rect) {clears.push({canvas, rect});}};
    const ctx = new Proxy(target, {get:(object, key)=>key in object ? object[key] : ()=>{}});
    canvas.getContext = ()=>ctx; return canvas;
  }
  return {fonts, painted, clears, fontListeners, createCanvas,
    createElement(tag) {assert.equal(tag, 'canvas'); return createCanvas();},
    addEventListener(type, fn) {if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(fn);},
    removeEventListener(type, fn) {listeners.get(type)?.delete(fn);}};
}
function campus(i) {
  const x = (i % 4) * 12, z = Math.floor(i / 4) * 16;
  return {id:'sc06r_' + i, lv:levels[i % levels.length], zone:'core', synth:0, seed:2011 + i,
    poly:[x-25,z,x+25,z,x+25,z+48,x-25,z+48],
    blocks:[{ring:[x-22,z+35,x+22,z+35,x+22,z+44,x-22,z+44],fl:4}],
    gate:{x,z,th:Math.PI,w:6,d:4}, flag:{x,z:z+9},
    road:[[x-80,z-4],[x+80,z-4]], roads:[[x-80,z-4,x+80,z-4,2,2]]};
}
async function setup(tier) {
  const scene = new THREE.Scene(), world = {colliders:[], lmMasses:[]}, doc = documentStub();
  const schools = Array.from({length:STREAM[tier].K}, (_, i)=>campus(i));
  const injectedNames = contentTable(Object.fromEntries(schools.map(s=>[s.id,{vi:longest,en:'SCHOOL'}])), 'content/schools/names.json');
  const h = initSchools(world, {scene, tier, schools, names:injectedNames, decorTable, ceremonyTable,
    anchors:[], viewer:()=>({x:18,z:8}), addCollider:(x,z,r)=>world.colliders.push({x,z,r}), lmSolid() {},
    groundHeightNoDeck:()=>0, now:()=>Date.parse('2026-11-20T09:00:00+07:00'), clock:()=>0, doc, flagOn:true});
  // Production world.freezeStatic enables opaque school casters before the first tick.
  if(tier>=2)scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  for (let i=0;i<100;i++) h.tick(1/60, i/60);
  assert.equal(h.stats().resident, STREAM[tier].K, 'full residency');
  assert.equal(h.debug().signSlots, STREAM[tier].K);
  return {h, scene, world, doc, schools, schoolRoot:scene.getObjectByName('lmp_school_root')};
}
function drawObjects(f) {
  const rows=[];
  f.schoolRoot.traverseVisible(o=>{
    if (!(o.isMesh || o.isLine || o.isPoints || o.isSprite) || o.material?.visible === false) return;
    if (o.isInstancedMesh && o.count === 0) return;
    const count = Math.min(o.geometry.drawRange.count, o.geometry.index?.count ?? o.geometry.attributes.position.count);
    if (count > 0) rows.push(o);
  }); return rows.sort((a,b)=>a.name.localeCompare(b.name,'en'));
}
function textures(f) {
  const seen = new Map();
  f.schoolRoot.traverse(o=>{
    for (const mat of [o.material].flat().filter(Boolean)) for (const value of Object.values(mat)) {
      if (!value?.isTexture || seen.has(value)) continue;
      const name = value.name || o.name + '.map';
      seen.set(value, {name, w:value.image.width, h:value.image.height, mips:value.generateMipmaps,
        MiB:value.image.width * value.image.height * 4 * (value.generateMipmaps ? 4/3 : 1) / 2**20});
    }
  });
  return [...seen.values()].sort((a,b)=>a.name.localeCompare(b.name,'en'));
}
function ledger(f) {
  return drawObjects(f).map(o=>({object:o.name, material:o.material.name, main:1, shadow:Number(o.castShadow)}));
}
const observations = [];

test('SC06R T1 school texture ledger', async()=>{
  const f = await setup(1);
  const {h} = f;
  try {const mib = h.stats().texMiB;
    assert.ok(mib <= 1.80, 'SC06R T1 school textures ' + mib + ' MiB > 1.80');
  } finally {f.h.dispose();}
});

for (const tier of [0,1,2,3]) {
  test('SC06R T' + tier + ' exact runtime textures and main/shadow ledger', async()=>{
    const f=await setup(tier);
    try {
      const high=tier>=2, rows=textures(f), calls=ledger(f), stats=f.h.stats();
      observations.push({tier,stats,textures:rows,calls});
      const row=(name,w,h,mips)=>({name,w,h,mips,MiB:w*h*4*(mips?4/3:1)/2**20});
      const expected=[row('lmp_school_atlas',high?1024:512,tier===0?256:tier===1?384:1024,true),
        row('lmp_school_signs.map',high?1024:512,tier===1?256:high?1024:512,false),
        row('lmp_school_decor_banner.map',high?1024:512,high?128:64,true),
        row('lmp_school_decor_bunting.map',high?256:128,high?32:16,true),
        ...(tier?[row('lmp_school_flag_cloth.map',64,64,true)]:[])].sort((a,b)=>a.name.localeCompare(b.name,'en'));
      assert.deepEqual(rows,expected);
      const sum=rows.reduce((n,r)=>n+r.MiB,0); assert.ok(Math.abs(stats.texMiB-sum)<1e-12);
      // These ten T3 S objects cover the native attribution. B-C had no I draws.
      // The anonymous world.js:8667 W caster remains a separate foreign owner.
      const objects=['massing',...(tier?['roof']:[]),'detail_solid',...(high?['detail_ground','detail_foliage']:[]),
        'signs','flag_pole',...(tier?['flag_cloth']:[]),'decor_banner','decor_bunting'];
      const material = name => ['massing','roof','detail_solid','detail_ground','detail_foliage'].includes(name)
        ? 'lmp_school_' + (name==='massing'?'facade':name) : '';
      assert.deepEqual(calls,objects.map(name=>({object:'lmp_school_'+name,material:material(name),main:1,shadow:0})).sort((a,b)=>a.object.localeCompare(b.object,'en')));
      assert.equal(stats.calls,calls.length); assert.ok(calls.length<=CALL_CAP[tier]);
      assert.equal(calls.reduce((n,r)=>n+r.shadow,0),0);
      assert.deepEqual(Object.keys(stats),['built','resident','calls','tris','texMiB']);
      assert.ok(Object.isFrozen(CALL_CAP));
      assert.equal(f.schoolRoot.userData.gfxSys,'landmarks');
      for (const o of drawObjects(f)) {
        assert.equal(o.castShadow,false,o.name); assert.equal(subsystemOf(o),'landmarks',o.name);
        assert.equal(RULES.find(([,re])=>re.test(o.name))?.[0],'landmarks');
      }
      tagRoots(f.scene,{}); for (const o of drawObjects(f)) assert.equal(subsystemOf(o),'landmarks');
      const resources=new Set(); f.schoolRoot.traverse(o=>{
        if(o.geometry)resources.add(o.geometry);
        for(const m of [o.material].flat().filter(Boolean)){resources.add(m);for(const t of Object.values(m))if(t?.isTexture)resources.add(t);}
      });
      const disposed=new Set();for(const r of resources)r.addEventListener('dispose',()=>disposed.add(r));
      f.h.dispose(); for(const r of resources)assert.ok(disposed.has(r),'dispose '+r.type);
      assert.equal(f.doc.fontListeners.size,0);assert.equal(f.h.stats().texMiB,0);
    } finally {f.h.dispose();}
  });

  test('SC06R T' + tier + ' runtime sign pixels keep slot dimensions and minimum ink', async()=>{
    const f=await setup(tier);
    try {
      const sign=f.scene.getObjectByName('lmp_school_signs'),canvas=sign.material.map.image,p=signProfile(tier);
      const signs=f.doc.painted.filter(row=>row.canvas===canvas);
      assert.ok(signs.length>=STREAM[tier].K); assert.equal(canvas.width,p.slotW);
      assert.equal(canvas.height/(tier===1?STREAM[1].K:SIGN_SLOTS),p.slotH);
      assert.ok(p.slotH>=64);
      for(const clear of f.doc.clears.filter(row=>row.canvas===canvas))assert.deepEqual(clear.rect.slice(2),[p.slotW,p.slotH]);
      const bySlot=new Map();
      for(const paint of signs){const px=Number.parseFloat(paint.font.replace(/^700\s+/,''));
        assert.ok(px>=p.slotH*.24);const slot=Math.floor(paint.y/p.slotH),local=paint.y-slot*p.slotH;
        assert.ok(local-px*.72>=p.slotH*.12-1e-6);assert.ok(local+px*.17<=p.slotH*.88+1e-6);
        const values=bySlot.get(slot)??[];values.push(paint.text);bySlot.set(slot,values);
      }
      for(const lines of bySlot.values())assert.equal(lines.join(' '),longest);
    } finally {f.h.dispose();}
  });
}

test('SC06R compact atlas has one cell layout for every build vertex and both night states',()=>{
  const doc=documentStub(),atlas=createSchoolAtlas({tier:1,compact:true,createCanvas:doc.createCanvas});
  const mats=createSchoolMaterials({tier:1,atlas});
  try {
    assert.deepEqual([atlas.texture.image.width,atlas.texture.image.height],[512,384]);
    assert.equal(atlas.texture.generateMipmaps,true);
    for(const school of [...levels.map((lv,i)=>({...campus(i),lv})),...SCHOOLS]) {
      const {lv}=school,cells=atlas.cells[lv];
      for(const state of ['day','night']) {
        const cell=cells[state];assert.ok(cell[0]>=0&&cell[1]>=0&&cell[0]+.25<=1&&cell[1]+1/3<=1+1e-12);
      }
      const mass=buildMassing([school],{tier:1,layout:atlas.layout}), detail=buildDetail(school,{tier:1,layout:atlas.layout});
      for(let v=0;v<mass.facade.position.length/3;v++) {
        const tile=[...mass.facade.tile.subarray(v*2,v*2+2)];
        assert.ok(tile.every((n,j)=>Math.abs(n-cells.day[j])<1e-6),'wall cell '+lv);
        for(const state of ['day','night'])for(let axis=0;axis<2;axis++) {
          const local=((mass.facade.uv[v*2+axis]%1)+1)%1;
          const span=axis?1/3:.25,sample=cells[state][axis]+Math.min(.99,Math.max(.01,local))*span;
          assert.ok(sample>cells[state][axis]&&sample<cells[state][axis]+span);
        }
      }
      for(const packet of [detail.far.solid,detail.near.solid])for(let v=0;v<packet.position.length/3;v++) {
        // The yard is the only atlas-coordinate detail surface; other solids are vertex-coloured.
        if(Math.abs(packet.position[v*3+1]-.025)>1e-6||packet.normal[v*3+1]<.99)continue;
        for(let axis=0;axis<2;axis++)assert.ok(packet.uv[v*2+axis]>atlas.cells.yard[axis]&&packet.uv[v*2+axis]<atlas.cells.yard[axis]+(axis?1/3:.25));
      }
    }
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <uv_vertex>',fragmentShader:'#include <common>\n#include <map_fragment>'};
    mats.facade.onBeforeCompile(shader);
    assert.deepEqual(shader.uniforms.uSchoolAtlasPx.value.toArray(),[512,384]);
    assert.deepEqual(shader.uniforms.uSchoolCell.value.toArray(),[.25,1/3]);
    assert.equal(mats.roof.map,null);assert.equal(mats.detail.solid.map,null);
    assert.deepEqual(atlas.cells.white,[.75,0]);assert.deepEqual(atlas.cells.yard,[.5,0]);
  } finally {atlas.dispose();mats.facade.dispose();mats.roof.dispose();for(const m of Object.values(mats.detail))m.dispose();}
});

test('SC06R library defaults preserve SC03/SC04/SC05 and eight-slot LRU',async()=>{
  for(const tier of [0,1,2,3]) {
    const doc=documentStub(),atlas=createSchoolAtlas({tier,createCanvas:doc.createCanvas});
    const signs=createSchoolSignAtlas({tier,names,createCanvas:doc.createCanvas,fontSet:doc.fonts});
    const flags=createFlagLayer({tier,table:decorTable,createCanvas:doc.createCanvas});
    const decor=createDecorLayer({tier,table:decorTable,createCanvas:doc.createCanvas,fontSet:doc.fonts});
    try {
      const page=tier>=2?1024:512;
      assert.deepEqual(signProfile(tier),{page,slotW:page,slotH:page/8,texMiB:tier>=2?4:1});
      assert.deepEqual([atlas.texture.image.width,atlas.texture.image.height],[page,tier===0?256:page]);
      assert.deepEqual(texBudget(tier).canvases,[{role:'facade',w:page,h:tier===0?256:page,mips:true}]);
      assert.equal(atlas.texture.generateMipmaps,true); assert.equal(signs.stats().texMiB,tier>=2?4:1);
      const gates=[{id:'gate',x:0,z:0,th:0,w:6}];flags.setInstances(gates);decor.setGates(gates);decor.setOn(true);
      assert.equal(flags.stats().calls,tier?2:1);assert.equal(decor.stats().calls,2);
      const ids=Object.keys(names).slice(0,9),entries=ids.slice(0,8).map(id=>signs.acquire(id));
      assert.equal(new Set(entries.map(e=>e.slot)).size,8);signs.release(ids[0]);
      assert.equal(signs.acquire(ids[8]).slot,entries[0].slot);assert.equal(signs.stats().evictions,1);
    } finally {atlas.dispose();signs.dispose();flags.dispose();decor.dispose();}
  }
});

test('SC06R compact sign slots preserve LRU, UVs and disposal',async()=>{
  const doc=documentStub(),signs=createSchoolSignAtlas({tier:1,names,slotCount:4,createCanvas:doc.createCanvas,fontSet:doc.fonts});
  const mesh=createSchoolSignMesh(signs,{maxInstances:4});
  try {
    await Promise.resolve();await Promise.resolve();await Promise.resolve();
    const ids=Object.keys(names).slice(0,5),entries=ids.slice(0,4).map(id=>signs.acquire(id));
    assert.equal(signs.stats().texMiB,.5);
    for(let i=0;i<4;i++) {
      const [u0,v0,u1,v1]=signs.uvRect(i);assert.equal((u1-u0)*512,511);assert.equal((v1-v0)*256,63);
      mesh.set(i,{slot:i});
    }
    const shader={uniforms:{},vertexShader:'#include <uv_vertex>'};mesh.material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.schoolSignRects.value.length,4);
    assert.match(shader.vertexShader,/schoolSignRects\[4\]/);
    assert.match(shader.vertexShader,/clamp\(uvSlot, 0\.0, 3\.0\)/);
    assert.match(shader.vertexShader,/vEmissiveMapUv = mix/);
    signs.paintPending(4,()=>0);signs.release(ids[0]);assert.equal(signs.acquire(ids[4]).slot,entries[0].slot);
    assert.equal(signs.stats().evictions,1);assert.equal(signs.stats().resident,4);
    assert.throws(()=>signs.uvRect(4),RangeError);assert.throws(()=>mesh.set(0,{slot:4}),RangeError);
  } finally {mesh.dispose();signs.dispose();}
});

test('SC06R school shadow ownership survives the shared world freeze',async()=>{
  const f=await setup(3);
  try {
    for(const o of drawObjects(f))o.castShadow=true;
    f.h.tick(1/60,5);
    assert.equal(ledger(f).reduce((n,row)=>n+row.shadow,0),0);
    assert.equal(f.h.stats().calls,drawObjects(f).length);
  } finally {f.h.dispose();}
});

test.after(()=>{
  if(process.env.SC06R_BUDGET_OUT)fs.writeFileSync(process.env.SC06R_BUDGET_OUT,JSON.stringify(observations,null,2)+'\n');
});
