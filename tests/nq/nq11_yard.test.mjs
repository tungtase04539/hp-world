await import('../net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFileSync } = await import('node:fs');
const { createHash } = await import('node:crypto');
const THREE = await import('three');
const awaitSite=await import('../../js/nq/site.js');
const { SITE, POLY, toSide, inYard } = await import('../../js/nq/site.js');
const { measure } = await import('../../js/nq/kit.js');
const { parseCeremonyTable } = await import('../../js/nq/shared/ceremony.js');
const { scanBrandText } = await import('../../tools/ci_brand_grep.mjs');
const TABLE = parseCeremonyTable(JSON.parse(readFileSync(new URL('../../content/nq/ceremony.json', import.meta.url))));
const propsURL = new URL('../../js/nq/yard/props.js', import.meta.url);
let yardModule;
try { yardModule = await import(propsURL); }
catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND' || error.url !== propsURL.href) throw error;
  yardModule = null;
}
const at = value => Date.parse(value);
const DECOR = at('2026-11-15T12:00:00+07:00');
const OFF = at('2026-11-25T12:00:00+07:00');
const START = at('2026-11-20T07:30:00+07:00');
const CLOSE = START + 18.5 * 60000;
const FULL = ['banner','board','bunting','flag','photo_frame','stage','stall_a','stall_b'];
const source = name => readFileSync(new URL('../../' + name, import.meta.url), 'utf8');
function fakeCanvas(emWidth) {
  const commands = [];
  const ctx = new Proxy({}, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === 'measureText') return s => ({width: [...s].length * (emWidth ? Number(/([\d.]+)px/.exec(target.font)[1]) * emWidth : 14), actualBoundingBoxAscent: 26, actualBoundingBoxDescent: 7});
      return (...args) => { commands.push([key, ...args]); };
    },
    set(target, key, value) { commands.push(['set', key, value]); target[key] = value; return true; }
  });
  const cv = {width: 0, height: 0, commands, getContext: () => ctx};
  return cv;
}
function make(tier = 1, time = DECOR, options = {}) {
  assert.ok(yardModule, 'yard module exists');
  const clock = {value: time}, canvases = [];
  const api = yardModule.createYardProps({tier, now: () => clock.value, site: SITE, ceremony: TABLE,
    canvas: () => { const cv = fakeCanvas(); canvases.push(cv); return cv; }, ...options});
  return {api, clock, canvases};
}
function open(tier = 1, time = DECOR, options) {
  const value = make(tier, time, options); value.api.update(SITE.flagpole, time); return value;
}
function resources(group) {
  const result = new Set();
  function texture(value) {
    if (!value || result.has(value)) return;
    result.add(value);
    if (value.isCubeTexture) for (const face of value.image) texture(face);
  }
  group.traverse(o => {
    if (!o.isMesh) return;
    result.add(o.geometry); result.add(o.material);
    texture(o.material.map); texture(o.material.envMap);
    if (o.isInstancedMesh) result.add(o);
  });
  return result;
}

test('NQ11 decor window shows the full yard set', () => {
  const api = yardModule ? open().api : {visibleKinds: () => []};
  assert.deepEqual(api.visibleKinds().sort(), FULL);
  api.dispose?.();
});

test('NQ11 off-window keeps exactly the flag and photo frame; builds lazily', () => {
  const {api,canvases} = make(1, OFF);
  assert.equal(api.stats().built, false);
  assert.equal(canvases.length, 0);
  assert.deepEqual(api.visibleKinds(), []);
  api.update(SITE.flagpole, OFF);
  assert.deepEqual(api.visibleKinds().sort(), ['flag','photo_frame']);
  assert.deepEqual(api.colliders().map(c => c.kind), ['photo_frame']);
  api.dispose();
});

test('NQ11 real recurring ceremony table drives every hoist sample', () => {
  const {api} = open(1, START - 60000);
  assert.equal(api.flagY(), (SITE.flagpole.base??0)+1.2);
  for (const year of [2026, 2027]) {
    const start = at(year + '-11-20T07:30:00+07:00');
    let previous = -Infinity;
    for (let i = 0; i < 10; i++) {
      api.update(SITE.flagpole, start + i * 24000);
      assert.ok(api.flagY() > previous, `sample ${i} of ${year}`); previous = api.flagY();
    }
    api.update(SITE.flagpole, start + 240000);
    const top = api.flagY(); assert.ok(top > previous);
    api.update(SITE.flagpole, start + 1200000); assert.equal(api.flagY(), top);
    api.update(SITE.flagpole, OFF); assert.equal(api.flagY(), top);
  }
  api.dispose();
});

for (const tier of [0,1,2,3]) {
  test(`NQ11 T${tier} exact budgets, deterministic confetti and 8 second life`, t => {
    const {api} = open(tier);
    const calls = tier < 2 ? 4 : 8, tris = tier < 2 ? 3500 : 10000;
    for (const [mode, time] of [['decor',DECOR],['off-window',OFF],['confetti',CLOSE]]) {
      api.update(SITE.flagpole, time);
      const s = api.stats();
      assert.ok(s.props.calls <= calls); assert.ok(s.props.triangles <= tris);
      assert.equal(s.props.triangles, [1520,1784,6056,6944][tier]);
      t.diagnostic('NQ11_BUDGET ' + JSON.stringify({variant:'placeholder',tier,mode,...s.props,callLimit:calls,triangleLimit:tris,
        callHeadroom:calls-s.props.calls,triangleHeadroom:tris-s.props.triangles,confetti:s.confetti}));
      if (mode === 'confetti') {
        assert.equal(s.confetti.calls, 1);
        assert.equal(s.confetti.count, [120,300,800,1500][tier]);
        assert.equal(s.confetti.triangles, s.confetti.count * 2);
        assert.equal(s.confetti.lifeMs, 8000);
      } else assert.equal(s.confetti.count, 0);
    }
    const particles = api.group.getObjectByName('nq_yard_confetti');
    const snapshot = Array.from(particles.instanceMatrix.array);
    const second = open(tier, CLOSE).api;
    assert.deepEqual(Array.from(second.group.getObjectByName('nq_yard_confetti').instanceMatrix.array), snapshot);
    api.update(SITE.flagpole, CLOSE + 8000);
    assert.deepEqual(Array.from(particles.instanceMatrix.array), snapshot);
    api.update({x:SITE.yard.centre.x+81,z:SITE.yard.centre.z}, CLOSE);
    assert.equal(api.stats().confetti.count, 0);
    api.update({x:SITE.yard.centre.x+80,z:SITE.yard.centre.z}, CLOSE);
    assert.equal(api.stats().confetti.count, [120,300,800,1500][tier]);
    api.update(SITE.flagpole, START + 18*60000);
    assert.equal(api.stats().confetti.count, [120,300,800,1500][tier]);
    api.update(SITE.flagpole, START + 20*60000);
    assert.equal(api.stats().confetti.count, 0);
    api.dispose(); second.dispose();
  });
}

test('NQ11 150 m boundary, no far-frame work, 30 second eviction and rebuild', () => {
  const {api} = make();
  const far = {x:SITE.yard.centre.x+151,z:SITE.yard.centre.z};
  api.update(far, DECOR); assert.equal(api.stats().built, false);
  api.update({x:SITE.yard.centre.x+150,z:SITE.yard.centre.z}, DECOR);
  assert.equal(api.stats().built, true);
  const frames = api.stats().frames;
  for (let i=0;i<100;i++) api.update(far, DECOR+i*100);
  assert.equal(measure(api.group).calls, 0); assert.equal(api.stats().frames, frames);
  assert.equal(api.stats().props.calls, 0); assert.equal(api.stats().confetti.count, 0);
  assert.deepEqual(api.visibleKinds(), []); assert.deepEqual(api.colliders(), []);
  api.update(far,DECOR+29999); assert.equal(api.stats().built,true);
  const counts = new Map([...resources(api.group)].map(r=>[r,0]));
  for(const r of counts.keys())r.addEventListener('dispose',()=>counts.set(r,counts.get(r)+1));
  api.update(far,DECOR+30000); assert.equal(api.stats().built,false);
  for(const count of counts.values())assert.equal(count,1);
  const builds=api.stats().builds;
  api.update(SITE.flagpole,DECOR+31000); assert.equal(api.stats().builds,builds+1);
  assert.deepEqual(api.visibleKinds().sort(),FULL);api.dispose();
});

const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function pointDistance(p,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],v=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(p[0]-a[0]-v*dx,p[1]-a[1]-v*dz);}
function edgeDistance(a,b,c,d){if(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)return 0;return Math.min(pointDistance(a,c,d),pointDistance(b,c,d),pointDistance(c,a,b),pointDistance(d,a,b));}
test('NQ11 footprint polygons stay in the yard and clear both 3 m pedestrian corridors', () => {
  const {api}=open(3), footprints=api.colliders();
  assert.deepEqual(footprints.map(c=>c.kind).sort(),['board','photo_frame','stall_a','stall_b']);
  const fp=[SITE.flagpole.x,SITE.flagpole.z];
  for(const item of footprints){
    assert.equal(item.ring.length,4);
    for(const p of item.ring)assert.ok((awaitSite.inSite(...p)),JSON.stringify({kind:item.kind,uv:toSide(...p)}));
    for(let i=0;i<4;i++){
      const a=item.ring[i],b=item.ring[(i+1)%4];
      assert.ok(pointDistance(fp,a,b)>=.7,item.kind+' pole clearance');
      for(const walk of SITE.gateWalkways){const points=[[walk.x,walk.z],[walk.inner.x,walk.inner.z],fp];
        for(let j=0;j<2;j++)assert.ok(edgeDistance(a,b,points[j],points[j+1])>=1.5,item.kind+' corridor');}
    }
  }
  api.dispose();
});

test('NQ11 rest sheets enclose the pinned real static flag rectangle and ripple only outward', async () => {
  const {makeCtx,TARGETS}=await import('../../js/lm/index.js');
  const {groundHeightNoDeck}=await import('../../js/terrain.js');
  const {default:lm}=await import('../../js/lm/thptnq.js');
  const {k,pend}=makeCtx('thptnq',TARGETS.thptnq,{world:{lmMasses:[],facadeMats:[],roadNet:null},LAND_H:2,groundHeightNoDeck},null);
  lm.build(k);
  const red=new THREE.Color(0xd02a22),points=[];
  const seen=new Set();
  for(const B of pend.builders)for(const b of B.bufs.values())for(const vertex of b.i){const i=vertex*3,p=b.p.slice(i,i+3),key=p.map(v=>v.toFixed(6)).join(',');
    if(!seen.has(key)&&Math.hypot(p[0]-SITE.flagpole.x,p[2]-SITE.flagpole.z)<2&&[red.r,red.g,red.b].every((c,j)=>Math.abs(c-b.c[i+j])<1e-5)){seen.add(key);points.push(p);}}
  assert.equal(points.length,8,'eight unique emitted corners on the two separated cloth faces');
  const [tx,tz]=pend.colliders.find(([, ,radius])=>Math.abs(radius-.4)<1e-9);
  // Keep the independently pinned cloth rectangle relative to the live pole.
  const pinned=[[tx,12.26,tz],[tx-.27643280257527,12.26,tz-1.47430828040146],[tx-.27643280257527,13.25,tz-1.47430828040146],[tx,13.25,tz]];
  for(const p of pinned)assert.ok(points.some(q=>p.every((v,i)=>Math.abs(v-q[i])<.003)));
  const {api}=open(3,OFF);api.group.updateMatrixWorld(true);
  const cloth=api.group.getObjectByName('nq_yard_flag');
  assert.ok(cloth);const inv=cloth.matrixWorld.clone().invert();
  const pos=cloth.geometry.attributes.position;
  const xs=[],ys=[],zs=[];for(let i=0;i<pos.count;i++){xs.push(pos.getX(i));ys.push(pos.getY(i));zs.push(pos.getZ(i));}
  const width=Math.max(...xs)-Math.min(...xs),height=Math.max(...ys)-Math.min(...ys);
  assert.ok(width>=1.5*1.04);assert.ok(height>=.99*1.04);
  assert.ok(Math.min(...zs)<=-.03&&Math.max(...zs)>=.03);
  for(const p of pinned){const q=new THREE.Vector3(...p).applyMatrix4(inv);assert.ok(q.x>=Math.min(...xs)&&q.x<=Math.max(...xs));assert.ok(q.y>=Math.min(...ys)&&q.y<=Math.max(...ys));assert.ok(Math.abs(q.z)<.01);}
  assert.equal(cloth.geometry.userData.sheets,2);
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.basic.vertexShader};
  cloth.material.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/nqSide/);assert.match(shader.vertexShader,/0\.5 \+ 0\.5 \* sin/);
  const first=shader.uniforms.nqTime.value;api.update(SITE.flagpole,OFF+1000);assert.equal(shader.uniforms.nqTime.value,first+1);
  api.dispose();
});

test('NQ11 text atlas is deterministic, NFC, bilingual, brand-clean and rejects raw strings', async t => {
  assert.ok(yardModule);
  const {paintYardAtlas,YARD}=await import('../../js/nq/tex/banner.js');
  const raw=JSON.parse(source('content/nq/yard.json'));
  const leaves=Object.values(raw);for(const leaf of leaves)for(const lang of ['vi','en']){assert.equal(typeof leaf[lang],'string');assert.ok(leaf[lang].trim());assert.equal(leaf[lang],leaf[lang].normalize('NFC'));}
  for(const lang of ['vi','en']){
    const a=fakeCanvas(),b=fakeCanvas();paintYardAtlas(a.getContext('2d'),YARD,lang);paintYardAtlas(b.getContext('2d'),YARD,lang);
    const hash=commands=>createHash('sha256').update(JSON.stringify(commands)).digest('hex');
    assert.equal(hash(a.commands),hash(b.commands));
    t.diagnostic('NQ11_ATLAS_HASH '+lang+' '+hash(a.commands));
    const texts=a.commands.filter(c=>c[0]==='fillText').map(c=>c[1]);
    assert.deepEqual(texts.slice().sort(),leaves.map(v=>v[lang]).sort());
    assert.deepEqual(scanBrandText('content/nq/yard.json',source('content/nq/yard.json')).hits,[]);
  }
  assert.throws(()=>paintYardAtlas(fakeCanvas().getContext('2d'),'raw'),TypeError);
});

test('NQ11 national flag canvas has 3:2 field, five star points and no text', () => {
  const {api,canvases}=open();
  const cv=canvases.find(c=>c.commands.some(x=>x[0]==='lineTo')&&!c.commands.some(x=>x[0]==='fillText'));
  assert.ok(cv);assert.equal(cv.width/cv.height,1.5);
  assert.equal(cv.commands.filter(c=>c[0]==='lineTo').length,9);
  assert.ok(cv.commands.some(c=>c[0]==='set'&&c[1]==='fillStyle'&&c[2]==='#da251d'));
  api.dispose();
});

test('NQ11 injected board texture stays borrowed; every owned resource is freed once', t => {
  const borrowed=new THREE.Texture();let borrowedDisposals=0;borrowed.addEventListener('dispose',()=>borrowedDisposals++);
  for(const tier of [0,1,2,3]){
    const {api}=open(tier,CLOSE,{boardTexture:borrowed});
    for(const [mode,time] of [['decor',DECOR],['off-window',OFF],['confetti',CLOSE]]){
      api.update(SITE.flagpole,time);
      const s=api.stats(),calls=tier<2?4:8,tris=tier<2?3500:10000;
      assert.equal(s.props.calls,mode==='off-window'?3:4);
      assert.equal(s.props.triangles,[1520,1784,6056,6944][tier]-(mode==='off-window'?12:0));
      assert.ok(s.props.calls<=calls);assert.ok(s.props.triangles<=tris);
      t.diagnostic('NQ11_BUDGET '+JSON.stringify({variant:'injected',tier,mode,...s.props,callLimit:calls,triangleLimit:tris,
        callHeadroom:calls-s.props.calls,triangleHeadroom:tris-s.props.triangles,confetti:s.confetti}));
    }
    const counts=new Map([...resources(api.group)].filter(r=>r!==borrowed).map(r=>[r,0]));
    for(const r of counts.keys())r.addEventListener('dispose',()=>counts.set(r,counts.get(r)+1));
    api.dispose();api.dispose();api.update(SITE.flagpole,CLOSE);
    for(const count of counts.values())assert.equal(count,1);
    assert.equal(api.group.children.length,0);assert.equal(borrowedDisposals,0);
  }
  borrowed.dispose();
});

test('NQ11 shipped JS has no Vietnamese literals, direct text sinks, time reads or event emission', () => {
  for(const path of ['js/nq/yard/props.js','js/nq/yard/flag.js','js/nq/yard/confetti.js','js/nq/yard/decor.js','js/nq/tex/banner.js']){
    const s=source(path);assert.doesNotMatch(s,/[^\x00-\x7f]/);
    assert.doesNotMatch(s,/\.(?:fillText|strokeText|textContent)\b|Date\.now|new Date|dispatchEvent/);
    assert.deepEqual(scanBrandText(path,s).hits,[]);
  }
});

test('NQ11 every textured prop faces into the yard', async () => {
  const { yardLayout } = await import('../../js/nq/yard/decor.js');
  const L = yardLayout(SITE), c = SITE.yard.centre, D = Math.PI / 180;
  for (const [name, s] of Object.entries({ photo: L.photo, stage: L.stage, board: L.display, stall_a: L.stalls[0], stall_b: L.stalls[1] }))
    assert.ok(Math.sin(s.yaw * D) * (c.x - s.x) + Math.cos(s.yaw * D) * (c.z - s.z) > 0, name + ' faces out of the yard');
});

function paintedLabels(canvas) {
  const labels = [], style = {};
  let background;
  for (const [op, ...args] of canvas.commands) {
    if (op === 'set') style[args[0]] = args[1];
    if (op === 'fillRect') background = { colour: style.fillStyle, rect: args };
    if (op === 'fillText') labels.push({ text: args[0], x: args[1], y: args[2], maxWidth: args[3],
      colour: style.fillStyle, font: style.font, background });
  }
  return labels;
}
function contrast(a, b) {
  const luminance = hex => {
    const rgb = hex.slice(1).match(/../g).map(v => parseInt(v, 16) / 255)
      .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
  };
  const pair = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (pair[1] + .05) / (pair[0] + .05);
}
function cardHeight(api, index) {
  const p = api.group.getObjectByName('nq_yard_atlas').geometry.attributes.position;
  const ys = Array.from({length: 36}, (_, j) => p.getY(index * 36 + j));
  return Math.max(...ys) - Math.min(...ys);
}

test('NQ11FUFU lettering shares its colour atlas with the emissive map at every tier', () => {
  for (const tier of [0, 1, 2, 3]) {
    const { api } = open(tier);
    try {
      const { material } = api.group.getObjectByName('nq_yard_atlas');
      assert.ok(material.map?.isCanvasTexture, 'lettering has its painted atlas');
      assert.equal(material.emissiveMap, material.map, 'self-lit glyphs use the same atlas and UVs');
      assert.equal(material.emissive.getHex(), 0xffffff);
      assert.ok(material.emissiveIntensity >= .4 && material.emissiveIntensity <= .7);
    } finally { api.dispose(); }
  }
});

test('NQ11FUFU stage cards balance the backdrop with a smaller empty lower panel', () => {
  const { api } = open();
  try {
    const p = api.group.getObjectByName('nq_yard_atlas').geometry.attributes.position;
    const bounds = index => {
      const ys = Array.from({ length: 36 }, (_, j) => p.getY(index * 36 + j) - (SITE.groundY ?? 2));
      return { bottom: Math.min(...ys), top: Math.max(...ys) };
    };
    const headline = bounds(1), school = bounds(2);
    assert.ok(school.bottom - SITE.stage.y <= .65, 'no more than 0.65 m of blank panel above the deck');
    assert.ok(school.bottom > SITE.stage.y, 'school card clears the stage deck');
    assert.ok(headline.bottom - school.top >= .2, 'cards retain separate borders');
    assert.ok(3.62+(SITE.stage.y-.65) - headline.top >= .2 && 3.62+(SITE.stage.y-.65) - headline.top <= .45, 'headline balances the top margin');
  } finally { api.dispose(); }
});

test('NQ11FU school name stays complete on one legible cream-on-teal line in both languages', async t => {
  const { paintYardAtlas, YARD } = await import('../../js/nq/tex/banner.js');
  const raw = JSON.parse(source('content/nq/yard.json'));
  let rect;
  for (const lang of ['vi', 'en']) {
    // Unlike the tiny default Node metric, this exercises wrapping at 80 px.
    const cv = fakeCanvas(.65); paintYardAtlas(cv.getContext('2d'), YARD, lang);
    const labels = paintedLabels(cv), school = labels.filter(row => row.background.rect[0] === 1024 && row.background.rect[1] === 0);
    assert.equal(school.length, 1, lang + ' school name must use one line');
    assert.equal(school[0].text, raw.school_name[lang], 'no dropped word or truncation');
    assert.equal(school[0].colour, '#fff1cd'); assert.equal(school[0].background.colour, '#174c4c');
    assert.ok(contrast(school[0].colour, school[0].background.colour) >= 4.5);
    const font = Number(/([\d.]+)px/.exec(school[0].font)[1]);
    assert.ok([...school[0].text].length * font * .65 <= school[0].maxWidth);
    rect = school[0].background.rect;
    t.diagnostic('NQ11FU_CONTRAST school_name ' + lang + ' ' + contrast(school[0].colour, school[0].background.colour));
  }
  const { api } = open();
  try {
    const height = cardHeight(api, 2);
    assert.ok(height >= .69, 'school name card is about 0.7 m tall');
    assert.ok(Math.abs((rect[2] / rect[3]) / (4.8 / height) - 1) < .05, 'cell preserves lettering proportions');
    const atlas = api.group.getObjectByName('nq_yard_atlas'), uv = atlas.geometry.attributes.uv, image = atlas.material.map.image;
    const xs = [], ys = [];
    for (let j = 72; j < 108; j++) { xs.push(uv.getX(j) * image.width); ys.push((1 - uv.getY(j)) * image.height); }
    for (const [actual, expected] of [[Math.min(...xs), rect[0]], [Math.max(...xs), rect[0] + rect[2]],
      [Math.min(...ys), rect[1]], [Math.max(...ys), rect[1] + rect[3]]]) {
      assert.ok(Math.abs(actual - expected) < .001, 'school card samples exactly its painted atlas cell');
    }
  }
  finally { api.dispose(); }
});

test('NQ11FU flower titles have a taller cream card with readable contrast', async t => {
  const { paintYardAtlas, YARD } = await import('../../js/nq/tex/banner.js');
  const raw = JSON.parse(source('content/nq/yard.json'));
  for (const lang of ['vi', 'en']) {
    const cv = fakeCanvas(.65); paintYardAtlas(cv.getContext('2d'), YARD, lang);
    const flower = paintedLabels(cv).filter(row => row.background.rect[0] === 0 && row.background.rect[1] === 512);
    assert.equal(flower.length, 1); assert.equal(flower[0].text, raw.flower_title[lang]);
    assert.equal(flower[0].background.colour, '#fff1cd', 'cream awning label fill');
    assert.ok(contrast(flower[0].colour, flower[0].background.colour) >= 4.5);
    t.diagnostic('NQ11FU_CONTRAST flower_title ' + lang + ' ' + contrast(flower[0].colour, flower[0].background.colour));
  }
  const { api } = open();
  try { for (const index of [5, 6]) assert.ok(cardHeight(api, index) >= .48, 'both awning cards are taller'); }
  finally { api.dispose(); }
});

test('NQ11FU stalls leave the stage front visible from eye level at the yard centre', async () => {
  const { yardLayout } = await import('../../js/nq/yard/decor.js');
  const { api } = open(3), st = yardLayout(SITE).stage, a = st.yaw * Math.PI / 180;
  try {
    api.group.updateMatrixWorld(true);
    const origin = new THREE.Vector3(SITE.yard.centre.x, (SITE.groundY ?? 2) + 1.65, SITE.yard.centre.z);
    for (const x of [-2.5, -1.25, 0, 1.25, 2.5]) {
      const end = new THREE.Vector3(st.x + x * Math.cos(a) + 1.53 * Math.sin(a), (SITE.groundY ?? 2) + .5,
        st.z - x * Math.sin(a) + 1.53 * Math.cos(a));
      const ray = new THREE.Raycaster(origin, end.clone().sub(origin).normalize(), 0, origin.distanceTo(end) - .02);
      assert.equal(ray.intersectObject(api.group, true).length, 0, 'stage front blocked at lateral offset ' + x);
    }
  } finally { api.dispose(); }
});
