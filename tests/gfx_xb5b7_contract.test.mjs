import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {CanvasTexture, DoubleSide, Group, ShaderLib} from 'three';
import {Worker} from 'node:worker_threads';
import {createStreetSignAtlas, STREET_SIGN_FONTS} from '../js/gfx/street/sign_atlas.js';
import {buildStreetSigns, STREET_SIGN_PALETTES} from '../js/gfx/street/sign_render.js';
import {STREET_SIGN_SYSTEM as SYSTEM, STREET_RULES} from '../js/gfx/street/street_data.js';
import {scanBrandText, validateAllowlist} from '../tools/ci_brand_grep.mjs';
import {BUDGET} from '../js/gfx/budget.js';
import {recording, drain, deferred} from './fixtures/gfx_xb5b7/recording.mjs';
import {layouts} from './fixtures/gfx_xb5b7/worker.mjs';

const freeze = x => { if (x && typeof x === 'object') { Object.values(x).forEach(freeze); Object.freeze(x); } return x; };
const profiles = ['T3','T2','T2M','T1','T0'];
const frames = Object.keys(SYSTEM.frames);
const types = Object.keys(SYSTEM.shop_types);
const source = JSON.parse(fs.readFileSync(new URL('../content/gfx/sign_system.json',import.meta.url),'utf8'));
function sign(shopType='pho', frame='band', id=shopType+'/'+frame, more={}) {
  const shop=SYSTEM.shop_types[shopType], F=SYSTEM.frames[frame];
  const size = frame==='blade' ? [.65,3] : frame==='standee' ? [.6,1.1] : frame==='cube' ? [.6,.6] : [3,.8];
  return freeze({id,bayId:id+'/bay',groupId:id+'/group',cell:'0:0',shopType,frame,palette:Object.keys(shop.pal)[0]??'white_black',
    substrate:F.substrate[0],age:.63,words:{primary:shop.words[0]??'',secondary:shop.sub[0]??null},blade:frame==='blade',size,
    pose:{x:0,y:3,z:0,yaw:.27},lit:['lightbox','cube','blade'].includes(frame),...more});
}
const plan = signs => freeze({profile:'T3',signs});
const assertBounds = (b,w,h) => { assert.ok(b.every(Number.isFinite)); assert.ok(b[0]>=-1e-6 && b[1]>=-1e-6 && b[2]<=w+1e-6 && b[3]<=h+1e-6, JSON.stringify({b,w,h})); };
const lum = hex => { const c=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4); return .2126*c[0]+.7152*c[1]+.0722*c[2]; };

test('Provides are imported callable factories with the COMMON visual ABI', async () => {
  assert.equal(typeof createStreetSignAtlas,'function'); assert.equal(typeof buildStreetSigns,'function');
  const r=recording(), atlas=createStreetSignAtlas(r.options), renderer=buildStreetSigns(plan([]),r.options);
  for (const api of [atlas,renderer]) {
    assert.ok(Array.isArray(api.meshes));
    for (const name of ['update','frameStats','dispose']) assert.equal(typeof api[name],'function');
    await api.ready; api.dispose(); api.dispose();
  }
  assert.equal(r.warm.size,0);
});

test('all 15 palettes actually shipped to the renderer exactly equal XD3 and every bg/fg is >=4.5:1', () => {
  assert.equal(Object.keys(STREET_SIGN_PALETTES).length,15);
  assert.deepEqual(STREET_SIGN_PALETTES,source.palettes);
  assert.ok(Object.isFrozen(STREET_SIGN_PALETTES));
  for (const [id,[bg,fg]] of Object.entries(STREET_SIGN_PALETTES)) {
    const a=lum(bg), b=lum(fg), contrast=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    assert.ok(contrast>=4.5,`${id}: ${contrast}`);
    assert.ok(Object.isFrozen(STREET_SIGN_PALETTES[id]));
  }
});

test('fonts: nine existing VI/latin-ext/latin subsets, exact real weights, await FontFace and FontFaceSet readiness', async () => {
  const gate=deferred(), r=recording({fontGate:gate}), atlas=createStreetSignAtlas(r.options);
  const lease=atlas.request(sign());
  await Promise.resolve(); await Promise.resolve(); atlas.paintSlice();
  assert.equal(r.draws.length,0);
  gate.resolve(); await drain(atlas); await lease.ready; await atlas.ready;
  assert.equal(STREET_SIGN_FONTS.length,9); assert.equal(r.faces.length,9);
  for (const font of STREET_SIGN_FONTS) {
    assert.ok(['vietnamese','latin-ext','latin'].includes(font.subset));
    assert.ok(fs.existsSync(new URL('../'+font.path,import.meta.url)));
    assert.ok([700,800].includes(font.weight));
    assert.ok(font.family!=='Be Vietnam Pro'||font.weight===700,'800 is explicitly synthesized from bundled 700');
  }
  assert.ok(r.checks.some(c=>c.font.includes('800')&&c.font.includes('Be Vietnam Pro')));
  atlas.dispose(); assert.equal(r.fontSet.owned.size,0);
});

test('exact frozen descriptor validation and no caller mutation; no sign policy for sap_cho', async () => {
  const r=recording(), a=createStreetSignAtlas(r.options), s=sign(), before=JSON.stringify(s);
  const bad=[{...s,words:{primary:'UNAUTHORED',secondary:null}},{...s,pose:{...s.pose,y:NaN}}, {...s,size:[0,1]}, {...s,palette:'absent'},
    {...s,substrate:'absent'}, {...s,blade:true}, {...s,id:''}, {...s,frame:'absent'}, {...s,extra:true}];
  bad.push({...s,palette:Object.keys(SYSTEM.palettes).find(key=>!Object.hasOwn(SYSTEM.shop_types[s.shopType].pal,key))});
  for(const b of bad) assert.throws(()=>a.request(freeze(b)),/descriptor|word|finite|size|palette|substrate|blade|frame|ID/i);
  assert.throws(()=>a.request(sign('sap_cho')),/no.sign|no.word/i);
  assert.equal(types.length,52); assert.deepEqual(SYSTEM.shop_types.sap_cho.words,[]);
  const h=a.request(s); await drain(a); await h.ready;
  assert.equal(JSON.stringify(s),before); assert.ok(Object.isFrozen(s.words));
  assert.throws(()=>a.request(sign('pho','band',s.id,{age:.2})),/conflict/i);
  a.dispose();
});

test('all nine frames and all 51 sign-bearing types: real bounds, max18, UVs, page limits and identical near/card words in five profiles', async () => {
  for (const profile of profiles) {
    const r=recording(), a=createStreetSignAtlas({...r.options,profile,maxPages:2});
    for(const type of types.filter(t=>SYSTEM.shop_types[t].words.length)) for(const frame of frames) {
      const s=sign(type,frame), kinds=profile==='T0'?['card']:['near','card'];
      const handles=kinds.map(kind=>a.request(s,{kind}));
      await drain(a); await Promise.all(handles.map(h=>h.ready));
      const entries=handles.map(h=>h.entry);
      for(const e of entries) {
        assert.ok(e); assert.equal(e.id,s.id); assert.equal(e.layout.frame,frame);
        assertBounds(e.layout.bounds,e.layout.width,e.layout.height);
        for(const line of e.layout.lines) { assert.ok([...line.text].length<=18); assert.ok(line.scaleX>=.88&&line.scaleX<=1); assertBounds(line.bounds,e.layout.width,e.layout.height); }
        assert.ok(e.uv.every(v=>v>=0&&v<=1));
        assert.ok(e.rect.x>=0&&e.rect.y>=0&&e.rect.x+e.rect.w<=a.frameStats().pageSize&&e.rect.y+e.rect.h<=a.frameStats().pageSize);
        if(frame==='blade') { assert.deepEqual(e.layout.lines.map(l=>l.text),e.layout.words.primary.split(' ')); assert.ok(e.layout.glyphs.every(g=>Math.abs(g.rotation)<=Math.PI/120+1e-8)); }
      }
      if(entries.length===2) assert.deepEqual(entries[0].layout.words,entries[1].layout.words);
      handles.forEach(h=>h.release());
      const st=a.frameStats(); assert.ok(st.pages<=2); assert.ok(st.cpuBytes+st.textureBytes<=st.budgetBytes); assert.ok(st.entries<=st.capacity);
    }
    assert.ok(r.draws.length>0); assert.ok(r.copies.length>0);
    for(const d of r.draws) { assert.equal(d.canvas.role,'scratch'); assertBounds(d.bounds,d.width,d.height); }
    for(const c of r.copies) { assert.equal(c.source.role,'scratch'); assert.equal(c.args.length,8); assert.equal(c.args[6]/c.args[2],profile==='T0'?1:c.args[6]===c.args[2]?1:.5); }
    assert.ok(r.canvases.length<=3,'no retained canvas per sign');
    a.dispose(); assert.ok(r.canvases.every(c=>c.width===0&&c.height===0)); assert.ok(r.textures.every(t=>t.disposed===1));
  }
});

test('accent glyph bounds include authored Ộ/Ữ and measurement-only Ể/Ộ/Ỗ/Ữ probes through the same fitting path', async () => {
  const r=recording(), a=createStreetSignAtlas(r.options), wanted=new Set(['Ể','Ộ','Ỗ','Ữ']);
  for (const [type,shop] of Object.entries(SYSTEM.shop_types)) for(const word of [...shop.words,...shop.alt]) {
    if(![...word].some(c=>wanted.has(c))) continue;
    const h=a.request(sign(type,'band',type+'/'+word,{words:{primary:word,secondary:null}}));
    await drain(a); await h.ready;
    for(const g of h.entry.layout.glyphs) if(wanted.has(g.text)) { assert.ok(g.ascent>g.fontSize); assertBounds(g.bounds,h.entry.layout.width,h.entry.layout.height); wanted.delete(g.text); }
    h.release();
  }
  // Ể and Ỗ do not occur in the frozen word set. Probe metrics without inventing drawable words.
  const before=r.draws.length;
  for(const style of ['modern','friendly','condensed','painted']) {
    const layout=a.inspectGlyphs('ỂỘỖỮ',{style,width:256,height:128});
    for(const g of layout.glyphs) { assert.ok(g.ascent>g.fontSize); assertBounds(g.bounds,256,128); wanted.delete(g.text); }
  }
  assert.equal(r.draws.length,before); assert.deepEqual([...wanted],[]); a.dispose();
});

test('shorter authored variant, secondary removal and shrink fallback preserve words and never over-squash', async () => {
  const r=recording({widthFactor:5}), a=createStreetSignAtlas(r.options), h=a.request(sign('ngoai_ngu'));
  await drain(a); await h.ready;
  const l=h.entry.layout;
  assert.equal(l.words.primary,'NGOẠI NGỮ'); assert.equal(l.words.secondary,null);
  assert.ok(l.fallback.includes('secondary-removed')); assert.ok(l.fallback.includes('shorter-source')); assert.ok(l.fallback.includes('shrink'));
  assert.ok(l.lines.every(x=>x.scaleX>=.88)); a.dispose();
});

test('fixed atlas pixels compensate authored face aspect so world-space lettering never acquires extra squash', async () => {
  for(const frame of frames)for(const ratio of [.15,.55,1,2,4,9]) {
    const r=recording(),a=createStreetSignAtlas(r.options),s=sign('pho',frame,frame+'/'+ratio,{size:[ratio,1]}),h=a.request(s);
    await drain(a);await h.ready;const layout=h.entry.layout,worldPixelRatio=s.size[0]*layout.height/(s.size[1]*layout.width);
    for(const glyph of layout.glyphs){
      assert.ok(Math.abs(glyph.canvasScaleX*worldPixelRatio-glyph.scaleX)<1e-10);
      assert.ok(glyph.scaleX>=.88&&glyph.scaleX<=1);assertBounds(glyph.bounds,layout.width,layout.height);
    }
    for(const d of r.draws)assertBounds(d.bounds,d.width,d.height);
    a.dispose();
  }
});

test('painted per-glyph jitter is seeded by ID and independent of request/visit order', async () => {
  const results=[];
  for(const order of [['one','two'],['two','one']]) {
    const r=recording(), a=createStreetSignAtlas(r.options), leases=order.map(id=>a.request(sign('sua_xe','band',id)));
    await drain(a); await Promise.all(leases.map(h=>h.ready));
    results.push(Object.fromEntries(leases.map(h=>[h.entry.id,h.entry.layout]))); a.dispose();
  }
  assert.deepEqual(results[0],results[1]);
  const glyphs=results[0].one.glyphs;
  assert.ok(glyphs.some(g=>g.rotation!==0)); assert.ok(glyphs.every(g=>Math.abs(g.rotation)<=Math.PI/120+1e-8&&g.jitterScale>=.97&&g.jitterScale<=1.03&&Math.abs(g.baselineJitter)<=1.5));
});

test('canonical glyph layouts match main thread and shuffled shards across 1, 2 and 4 worker_threads', async () => {
  const signs=Array.from({length:20},(_,i)=>sign(i%2?'sua_xe':'ngoai_ngu',i%3?'band':'blade','worker'+i));
  const digest=rows=>crypto.createHash('sha256').update(JSON.stringify(Object.entries(rows).sort(([a],[b])=>a<b?-1:a>b?1:0))).digest('hex');
  const expected=digest(await layouts(signs));
  for(const count of [1,2,4]) {
    const workers=[];
    try {
      const shards=await Promise.all(Array.from({length:count},(_,index)=>new Promise((resolve,reject)=>{
        const worker=new Worker(new URL('./fixtures/gfx_xb5b7/worker.mjs',import.meta.url),{workerData:[...signs].reverse().filter((_,i)=>i%count===index)});
        workers.push(worker);worker.once('message',resolve);worker.once('error',reject);worker.once('exit',code=>{if(code)reject(Error('layout worker exit '+code));});
      })));
      assert.equal(digest(Object.assign({},...shards)),expected,'worker count '+count);
    } finally { await Promise.all(workers.map(w=>w.terminate())); }
  }
});

test('4ms injected-clock slices yield between glyphs; no wall-clock threshold', async () => {
  const clock={value:0}, r=recording({clock,textCost:1,measureCost:1}), a=createStreetSignAtlas(r.options), h=a.request(sign('sua_xe'));
  await a.fontsReady;
  const start=clock.value; a.paintSlice();
  assert.ok(clock.value-start<=4); assert.ok(a.frameStats().queued+a.frameStats().painting>0); assert.equal(h.entry,null);
  for(let i=0;i<1000&&(a.frameStats().queued+a.frameStats().painting);i++){const before=clock.value;a.paintSlice();assert.ok(clock.value-before<=4);await Promise.resolve();}
  await h.ready; assert.ok(a.frameStats().slices>1); a.dispose();
});

test('bounded LRU evicts released entries, never aliases pinned live faces, and fails closed on capacity', async () => {
  const r=recording(), a=createStreetSignAtlas({...r.options,profile:'T0',maxPages:1}), leases=[];
  for(let i=0;i<16;i++) { const h=a.request(sign('pho','band','pin'+i),{kind:'card'}); leases.push(h); await drain(a); await h.ready; }
  const old=leases[0].entry; leases[0].release();
  const next=a.request(sign('pho','band','next'),{kind:'card'}); await drain(a); await next.ready;
  assert.equal(leases[0].entry,null); assert.equal(a.get('pin0','card'),null); assert.ok(a.frameStats().evictions>=1);
  const overflow=a.request(sign('pho','band','overflow'),{kind:'card'}); await drain(a); await assert.rejects(overflow.ready,/capacity|budget/i);
  assert.equal(overflow.entry,null); for(const h of leases.slice(1)) assert.ok(h.entry);
  assert.equal(a.frameStats().pages,1); assert.deepEqual(next.entry.rect,old.rect); a.dispose();
});

test('per-ID readiness waits uploads and failed upload cannot gain replacement coverage', async () => {
  const gates=new Map(), r=recording({upload:(_texture,{id})=>{const d=deferred();gates.set(id,d);return d.promise;}});
  const a=createStreetSignAtlas(r.options), one=a.request(sign('pho','band','ok')), two=a.request(sign('pho','band','bad'));
  await drain(a); assert.equal(one.entry,null); assert.equal(two.entry,null);
  gates.get('ok').resolve(); await one.ready; assert.ok(one.entry); assert.equal(two.entry,null);
  gates.get('bad').reject(Error('injected upload failure')); await assert.rejects(two.ready,/upload failure/);
  assert.equal(two.entry,null); assert.equal(a.frameStats().failed,1); a.dispose();
});

test('renderer can arrive through update after build; readiness waits actual initTexture and stale waits cancel', async () => {
  const r=recording(), {upload:ignored,...options}=r.options, a=createStreetSignAtlas(options), h=a.request(sign());
  await drain(a);assert.equal(h.entry,null);assert.equal(a.frameStats().uploading,1);
  const uploads=[], renderer={initTexture:texture=>uploads.push(texture)};a.update(null,{renderer});await h.ready;
  assert.equal(uploads.length,1);assert.ok(h.entry);assert.throws(()=>a.update(null,{renderer:{initTexture(){}}}),/identity/i);a.dispose();
  const b=createStreetSignAtlas(options), waiting=b.request(sign());await drain(b);b.dispose();await assert.rejects(waiting.ready,/disposed|stale/i);
  const v=buildStreetSigns(plan([sign()]),options);await drain(v.atlas);assert.deepEqual(v.coverage(),[]);v.update({position:{x:0,z:0}},{renderer});await v.ready;
  assert.equal(v.coverage().length,1);v.dispose();
});

test('idle atlas updates leave texture versions and uploads unchanged; a new bake dirties its page', async t => {
  let uploads=0;
  const textures=[],r=recording({upload:()=>{uploads++;}}),a=createStreetSignAtlas({...r.options,createTexture(canvas){
    const texture=new CanvasTexture(canvas);textures.push(texture);return texture;
  }});
  t.after(()=>a.dispose());
  const first=a.request(sign('pho','band','first'));await drain(a);await first.ready;await a.ready;
  assert.equal(textures.length,1);assert.ok(textures[0].version>1);assert.equal(uploads,1);
  const versions=()=>textures.map(texture=>texture.version),before=versions();
  a.update({x:0,z:0});a.update({x:0,z:0});
  assert.deepEqual(versions(),before);assert.equal(uploads,1);
  const second=a.request(sign('ca_phe','band','second'));await drain(a);await second.ready;
  assert.equal(first.entry.page,second.entry.page);assert.ok(textures[0].version>before[0]);assert.equal(uploads,2);
  const changed=versions();a.update({x:1,z:0});a.update({x:1,z:0});
  assert.deepEqual(versions(),changed);assert.equal(uploads,2);
});

test('font failures reject ready and release owned faces without painting fallback glyphs', async () => {
  const r=recording(); let calls=0;
  class BadFace extends r.options.FontFace { async load() { if(++calls===2) throw Error('font failed'); return this; } }
  const a=createStreetSignAtlas({...r.options,FontFace:BadFace}), h=a.request(sign());
  await assert.rejects(a.ready,/font failed/); await assert.rejects(h.ready,/font failed/);
  assert.equal(r.draws.length,0); a.dispose(); assert.equal(r.fontSet.owned.size,0);
});

test('memory admission bounds full, released and failed caches; oversized/pinned plans fail explicitly', async () => {
  for(const profile of profiles) {
    const r=recording(), cap=BUDGET[profile].gfx2TexMiB*1024*1024;
    assert.throws(()=>createStreetSignAtlas({...r.options,profile,budgetBytes:1}),/budget/i);
    assert.throws(()=>createStreetSignAtlas({...r.options,profile,wholeUsedBytes:cap-1}),/budget/i);
    const a=createStreetSignAtlas({...r.options,profile,maxPending:1});
    const one=a.request(sign('pho','band','one'),{kind:'card'}), overflow=a.request(sign('pho','band','two'),{kind:'card'});
    await assert.rejects(overflow.ready,/capacity/i); assert.equal(overflow.entry,null);
    await assert.rejects(a.ready,/capacity/i);
    await drain(a); await one.ready;
    assert.ok(a.frameStats().cpuBytes+a.frameStats().textureBytes<=a.frameStats().budgetBytes);
    a.dispose();
  }
  const r=recording(), a=createStreetSignAtlas({...r.options,profile:'T0',maxPages:1});
  for(let i=0;i<130;i++) { const h=a.request(sign('pho','band','cycle'+i),{kind:'card'}); await drain(a); await h.ready; h.release(); }
  assert.ok(a.frameStats().records<=a.frameStats().capacity); assert.ok(a.frameStats().evictions>100); a.dispose();
});

test('release/dispose before fonts or uploads complete cancels readiness and releases every owned resource', async () => {
  const gate=deferred(), r=recording({fontGate:gate}), a=createStreetSignAtlas(r.options), h=a.request(sign());
  const ready=a.ready; a.dispose(); await assert.rejects(ready,/disposed|stale/i); await assert.rejects(h.ready,/disposed|stale/i);
  await assert.rejects(a.ready,/disposed/i); gate.resolve(); await Promise.resolve(); await Promise.resolve();
  assert.equal(r.fontSet.owned.size,0); assert.equal(r.draws.length,0);
  const rr=recording(), b=createStreetSignAtlas(rr.options), released=b.request(sign()); const cancelled=released.ready;released.release();
  await assert.rejects(cancelled,/released|stale/i); await drain(b); assert.equal(rr.draws.length,0); assert.equal(b.frameStats().records,0);b.dispose();
  const pending=[], q=recording({upload:()=>{const d=deferred();pending.push(d);return d.promise;}}), c=createStreetSignAtlas(q.options), stale=c.request(sign());
  await drain(c);const original=stale.ready;stale.release();await assert.rejects(original,/released|stale/i);pending[0].resolve();await Promise.resolve();
  assert.equal(c.get(sign().id),null); assert.equal(q.textures[0].disposed,0,'empty cache page remains reusable, not one surface per sign'); c.dispose();
});

test('failure rolls back reserved page/slot and partial upload is never published', async () => {
  const r=recording(), original=r.options.createCanvas;
  r.options.createCanvas=spec=>{const c=original(spec);if(spec.role==='scratch'){const g=c.getContext('2d');const measure=g.measureText.bind(g);g.measureText=text=>text==='P'?{width:10}:measure(text);}return c;};
  const a=createStreetSignAtlas(r.options), bad=a.request(sign());await drain(a);await assert.rejects(bad.ready,/bounds/i);
  assert.equal(a.frameStats().pages,0);assert.ok(r.textures.every(t=>t.disposed===1));a.dispose();
});

test('restore rebuilds fonts/uploads/bakes; late stale upload and disposal cannot publish', async () => {
  const pending=[], signals=[], r=recording({upload:(_t,{signal})=>{signals.push(signal);const d=deferred();pending.push(d);return d.promise;}}), a=createStreetSignAtlas(r.options);
  const h=a.request(sign()), oldReady=h.ready; await drain(a); a.contextLost();
  await assert.rejects(oldReady,/lost|stale/i); assert.equal(h.entry,null);assert.equal(signals[0].aborted,true);
  const restored=a.restore(); await drain(a); pending[0].resolve(); await Promise.resolve(); assert.equal(h.entry,null);
  pending[1].resolve(); await restored; assert.ok(h.entry); assert.equal(r.faces.length,18);assert.equal(signals[1].aborted,false);
  a.dispose(); assert.equal(h.entry,null); assert.ok(r.textures.every(t=>t.disposed===1)); assert.equal(r.fontSet.owned.size,0);assert.equal(signals[1].aborted,true);
  const d=deferred(), rr=recording({upload:()=>d.promise}), b=createStreetSignAtlas(rr.options), late=b.request(sign());
  await drain(b); const lateReady=late.ready; b.dispose(); await assert.rejects(lateReady,/disposed|stale/i); d.resolve(); await Promise.resolve();
  assert.equal(late.entry,null); assert.equal(b.frameStats().pages,0);
});

test('renderer cards/near are exclusive at authored profile LODs, coverage is per ID, actual transformed bounds and submitted costs are reported', async () => {
  for(const profile of profiles) {
    const r=recording(), signs=frames.map((f,i)=>sign('pho',f,'s'+i,{pose:{x:i*3,y:3,z:0,yaw:.4}})), p=plan(signs), before=JSON.stringify(p);
    const v=buildStreetSigns(p,{...r.options,profile}); await drain(v.atlas); await v.ready;
    for(const distance of [0,STREET_RULES.caps.lod_radius_m[profile][0]+1,400]) {
      v.update({position:{x:0,y:2,z:distance}},{night:.8});
      const st=v.frameStats(); assert.equal(st.trianglesActive,st.trianglesSubmitted); assert.equal(st.trianglesShadow,0);
      assert.equal(st.callsMain,v.meshes.filter(m=>m.visible&&m.geometry.drawRange.count>0).length);
      for(const s of signs) { const state=v.visibility(s.id); assert.ok(!(state.near&&state.card)); if(distance===400) assert.equal(state.near||state.card,false); if(profile==='T0') assert.equal(state.near,false); }
    }
    v.update({position:{x:0,y:2,z:0}},{night:0});
    assert.equal(v.coverage().length,signs.length); for(const s of signs) { assert.ok(v.isReady(s.id)); assert.ok(v.bounds(s.id).min.every(Number.isFinite)); }
    assert.equal(JSON.stringify(p),before); assert.ok(v.meshes.every(m=>m.userData.gfxSys==='street'&&!m.castShadow));
    assert.ok(v.meshes.every(m=>m.userData.palettes===STREET_SIGN_PALETTES));
    const st=v.frameStats(), calls=st.materials; assert.ok(calls<=st.maxPages);assert.ok(st.bufferBytes>0);assert.ok(st.budgetFits);assert.ok(st.bufferBytes*2<=st.reservedBufferBytes);
    assert.equal(st.residentBytes,st.cpuBackingBytes+st.gpuBytes);
    v.setVisible(false);assert.equal(v.frameStats().callsMain,0);assert.equal(v.coverage().length,signs.length);v.setVisible(true);
    v.dispose(); assert.equal(v.coverage().length,0); assert.equal(r.warm.size,0);
  }
});

test('renderer readiness and coverage fail by ID; only authored faces emit at night and no lights exist', async () => {
  const r=recording({upload:(_t,{id})=>{if(id==='bad') throw Error('bad bake');}}), signs=[sign('pho','lightbox','good'),sign('pho','band','bad'),sign('pho','band','unlit')];
  const v=buildStreetSigns(plan(signs),r.options); await drain(v.atlas); await assert.rejects(v.ready,/bad bake/);
  v.update({position:{x:0,y:0,z:0}},{night:1}); assert.deepEqual(v.coverage(),['good','unlit']); assert.equal(v.isReady('bad'),false);
  for(const mesh of v.meshes) { assert.ok(!mesh.isLight); const glow=mesh.geometry.getAttribute('streetGlow'); assert.ok(glow); assert.ok([...glow.array].every(n=>n===0||n===1)); const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <emissivemap_fragment>'}; mesh.material.onBeforeCompile(shader); assert.ok(shader.uniforms.streetNight); assert.match(shader.fragmentShader,/vStreetGlow/); }
  v.dispose();
});

test('LOD swap has exact coordinates/UVs, per-page draw ranges and day/night programs stay identical', async () => {
  const r=recording(), s=sign('ca_phe','blade','blade',{pose:{x:9,y:4,z:7,yaw:.6},substrate:'xd3_t_sign_acrylic'}),v=buildStreetSigns(plan([s]),r.options);
  await drain(v.atlas);await v.ready;
  const warmBefore=[...r.warm],materials=v.meshes.map(m=>m.material),yaw=s.pose.yaw+Math.PI/2;
  for(const [distance,kind] of [[0,'near'],[70,'card']]){
    v.update({position:{x:9,y:2,z:7+distance}},{night:distance?1:0});
    const mesh=v.meshes.find(m=>m.visible),p=mesh.geometry.getAttribute('position'),uv=mesh.geometry.getAttribute('uv'),entry=v.atlas.get('blade',kind);
    assert.ok(Math.abs(p.getX(0)-(9-Math.cos(yaw)*s.size[0]/2+Math.sin(yaw)*.002))<1e-5);
    assert.ok(Math.abs(p.getZ(0)-(7+Math.sin(yaw)*s.size[0]/2+Math.cos(yaw)*.002))<1e-5);
    assert.ok(Math.abs(uv.getX(0)-entry.uv[0])<1e-7);assert.ok(Math.abs(uv.getY(0)-entry.uv[1])<1e-7);
    assert.equal(mesh.geometry.drawRange.count,6);assert.equal(v.frameStats().trianglesSubmitted,2);
    assert.equal(mesh.geometry.getAttribute('streetGlow').getX(0),1);
  }
  assert.deepEqual(v.meshes.map(m=>m.material),materials);assert.deepEqual([...r.warm],warmBefore);v.dispose();
});

test('blade back faces flip U within each atlas rect for diffuse and night lettering without extra triangles', async t => {
  const r=recording(),signs=['a','b'].map(id=>sign('ca_phe','blade',id,{substrate:'xd3_t_sign_acrylic'})),v=buildStreetSigns(plan(signs),{...r.options,maxPages:1});
  t.after(()=>v.dispose());await drain(v.atlas);await v.ready;
  for(const [distance,kind] of [[0,'near'],[70,'card']]){
    v.update({x:0,z:distance});
    const mesh=v.meshes.find(m=>m.visible),g=mesh.geometry,rect=g.getAttribute('streetRect'),uv=g.getAttribute('uv');
    assert.ok(rect,'each vertex carries the entry U bounds');assert.equal(rect.itemSize,2);assert.equal(rect.count,signs.length*6);
    assert.equal(mesh.material.side,DoubleSide);assert.equal(g.drawRange.count,12);assert.equal(v.frameStats().trianglesSubmitted,4);
    for(const [face,s] of signs.entries()){
      const entry=v.atlas.get(s.id,kind),[u0,,u1]=entry.uv;
      assert.equal(entry.page,v.atlas.get(signs[0].id,kind).page);
      assert.ok(u0>0&&u1<1&&Math.abs(u0+u1-1)>.01,'use an inset rect away from the atlas centre');
      for(let i=face*6;i<(face+1)*6;i++){
        assert.ok(Math.abs(rect.getX(i)-u0)<1e-7);assert.ok(Math.abs(rect.getY(i)-u1)<1e-7);
        const backU=rect.getX(i)+rect.getY(i)-uv.getX(i);
        assert.ok(backU>=u0-1e-7&&backU<=u1+1e-7);
        assert.ok(Math.abs(backU-(Math.abs(uv.getX(i)-u0)<1e-7?u1:u0))<1e-7);
      }
    }
    const shader={uniforms:{},vertexShader:ShaderLib.lambert.vertexShader,fragmentShader:ShaderLib.lambert.fragmentShader};
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.vertexShader,/attribute\s+vec2\s+streetRect\s*;/);
    assert.match(shader.vertexShader,/vStreetRect\s*=\s*streetRect\s*;/);
    assert.match(shader.fragmentShader,/varying\s+vec2\s+vStreetRect\s*;/);
    assert.match(shader.fragmentShader,/vec2\s+streetMapUv\s*=\s*vMapUv\s*;/);
    assert.match(shader.fragmentShader,/if\s*\(\s*!gl_FrontFacing\s*\)\s*(?:\{\s*)?streetMapUv\.x\s*=\s*vStreetRect\.x\s*\+\s*vStreetRect\.y\s*-\s*streetMapUv\.x\s*;/);
    assert.match(shader.fragmentShader,/sampledDiffuseColor\s*=\s*texture2D\(\s*map,\s*streetMapUv\s*\)/);
    assert.match(shader.fragmentShader,/totalEmissiveRadiance\s*\+=\s*texture2D\(\s*map,\s*streetMapUv\s*\)/);
    assert.doesNotMatch(shader.fragmentShader,/texture2D\(\s*map,\s*vMapUv\s*\)/);
    assert.ok(v.frameStats().bufferBytes*2<=v.frameStats().reservedBufferBytes);
  }
});

test('renderer uploads attributes only when faces or LOD rects change and restores cached draw ranges', async t => {
  const r=recording(),v=buildStreetSigns(plan([sign('ca_phe','blade','blade')]),r.options);
  t.after(()=>v.dispose());await drain(v.atlas);await v.ready;
  assert.equal(v.meshes.length,1,'both representations share a page');
  const mesh=v.meshes[0],g=mesh.geometry,versions=()=>Object.fromEntries(Object.entries(g.attributes).map(([name,attr])=>[name,attr.version]));
  v.update({x:0,z:0});const first=versions();v.update({x:0,z:0});
  assert.deepEqual(versions(),first,'unchanged update must not upload any attribute');assert.equal(g.drawRange.count,6);assert.ok(mesh.visible);
  v.update({x:1,z:0},{night:1});assert.deepEqual(versions(),first,'camera motion inside the same LOD and night only change uniforms');
  const shader={uniforms:{},vertexShader:ShaderLib.lambert.vertexShader,fragmentShader:ShaderLib.lambert.fragmentShader};mesh.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.streetNight.value,1);
  const buffers=()=>Object.fromEntries(Object.entries(g.attributes).map(([name,attr])=>[name,[...attr.array]]));
  const near=buffers();v.update({x:0,z:70});const card=versions();
  for(const name of Object.keys(first))assert.equal(card[name],first[name]+1,`${name}: changed LOD rewrites its batch`);
  assert.notDeepEqual(buffers().uv,near.uv);assert.equal(g.drawRange.count,6);
  v.update({x:0,z:70});assert.deepEqual(versions(),card);
  v.setVisible(false);assert.equal(g.drawRange.count,0);assert.equal(mesh.visible,false);
  v.setVisible(true);assert.equal(g.drawRange.count,6);assert.ok(mesh.visible);assert.deepEqual(versions(),card);
  v.update({x:0,z:400});assert.equal(g.drawRange.count,0);assert.equal(mesh.visible,false);
  v.update({x:0,z:70});assert.equal(g.drawRange.count,6);assert.ok(mesh.visible);assert.deepEqual(versions(),card);
  v.update({x:0,z:0});assert.deepEqual(buffers(),near);
  for(const name of Object.keys(first))assert.equal(versions()[name],card[name]+1);
  const oldGeometry=g;v.contextLost();const restored=v.restore();await drain(v.atlas);await restored;await v.ready;
  const fresh=v.meshes[0].geometry;assert.notEqual(fresh,oldGeometry);assert.equal(fresh.drawRange.count,6);
  for(const [name,attr] of Object.entries(fresh.attributes)){
    assert.equal(attr.version,1,`${name}: restored batch must write fresh buffers exactly once`);assert.deepEqual([...attr.array],near[name]);
  }
});

test('culling a subset on the same page uploads remaining faces and restores the full draw range', async t => {
  const r=recording(),cutoff=STREET_RULES.caps.lod_radius_m.T0[2],signs=[sign('pho','band','a'),sign('ca_phe','band','b',{pose:{x:cutoff*1.5,y:3,z:0,yaw:.27}})];
  const v=buildStreetSigns(plan(signs),{...r.options,profile:'T0'});t.after(()=>v.dispose());await drain(v.atlas);await v.ready;
  assert.equal(v.meshes.length,1);const g=v.meshes[0].geometry,versions=()=>Object.values(g.attributes).map(attr=>attr.version);
  v.update({x:cutoff*.75,z:0});assert.equal(g.drawRange.count,12);const both=versions();
  v.update({x:cutoff*.75,z:0});assert.deepEqual(versions(),both);
  v.update({x:0,z:0});assert.equal(g.drawRange.count,6);assert.deepEqual(versions(),both.map(version=>version+1));
  v.update({x:cutoff*.75,z:0});assert.equal(g.drawRange.count,12);assert.deepEqual(versions(),both.map(version=>version+2));
});

test('renderer restores context resources and removes owned listeners/materials/buffers/warm registrations on disposal', async () => {
  const r=recording(), listeners=new Map(), target={addEventListener:(n,fn)=>listeners.set(n,fn),removeEventListener:(n,fn)=>{assert.equal(listeners.get(n),fn);listeners.delete(n);}};
  const v=buildStreetSigns(plan([sign()]),{...r.options,contextTarget:target}); await drain(v.atlas); await v.ready;
  const parent=new Group();parent.add(...v.meshes);assert.ok(parent.children.length>0);
  const old=[...v.meshes], disposed=[]; for(const m of old) { m.geometry.addEventListener('dispose',()=>disposed.push('geometry')); m.material.addEventListener('dispose',()=>disposed.push('material')); }
  listeners.get('webglcontextlost')({preventDefault(){}}); assert.deepEqual(v.coverage(),[]);
  listeners.get('webglcontextrestored')(); await drain(v.atlas); await v.ready; assert.equal(v.coverage().length,1); assert.ok(disposed.includes('geometry')&&disposed.includes('material'));
  assert.deepEqual(parent.children,v.meshes);
  v.dispose(); assert.equal(listeners.size,0); assert.equal(r.warm.size,0); assert.ok(r.textures.every(t=>t.disposed===1));assert.equal(parent.children.length,0);
});

test('coverage requires published material/geometry, and all resident page programs are registered before LOD changes', async () => {
  const r=recording(), registered=[],v=buildStreetSigns(plan([sign()]),{...r.options,registerWarm(entry){registered.push(entry);return r.options.registerWarm(entry);}});await drain(v.atlas);
  assert.deepEqual(v.coverage(),[]);assert.equal(v.isReady(sign().id),false);await v.ready;assert.equal(v.coverage().length,1);
  for(const entry of registered){assert.ok(v.meshes.includes(entry.object));assert.equal(entry.material,entry.object.material);assert.ok(entry.object.geometry.getAttribute('streetGlow'));}
  const before=[...r.warm];v.update({position:{x:0,z:400}});assert.equal(v.coverage().length,1);v.update({position:{x:0,z:80}});assert.equal(v.coverage().length,1);
  assert.deepEqual([...r.warm],before);v.dispose();
  const bad=recording(), factory=buildStreetSigns(plan([sign()]),{...bad.options,registerWarm(){throw Error('warm failure');}});await drain(factory.atlas);
  await assert.rejects(factory.ready,/warm failure/);assert.deepEqual(factory.coverage(),[]);assert.equal(factory.meshes.length,0);factory.dispose();
});

test('ready promises captured before context loss never resolve for a newer restored generation', async () => {
  for(const render of [false,true]) {
    const r=recording(), v=render?buildStreetSigns(plan([sign()]),r.options):createStreetSignAtlas(r.options);
    if(!render)v.request(sign());
    const a=render?v.atlas:v;await drain(a);await v.ready;
    const stale=v.ready;v.contextLost();const restored=v.restore();
    await assert.rejects(stale,/stale|lost/i);assert.deepEqual(render?v.coverage():[a.get(sign().id)].filter(Boolean),[]);
    await drain(a);await restored;await v.ready;v.dispose();
    assert.equal(r.warm.size,0);assert.ok(r.textures.every(t=>t.disposed===1));
  }
});

test('unchanged source provenance and brand/SVG/network/emoji guard use actual scanBrandText', () => {
  const allow=validateAllowlist(JSON.parse(fs.readFileSync(new URL('../tools/data/brand_grep_allow.json',import.meta.url),'utf8')));
  const {source:provenance,...runtimeSource}=source;
  assert.ok(provenance); assert.deepEqual(SYSTEM,runtimeSource);
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(new URL('../content/gfx/sign_system.json',import.meta.url))).digest('hex'),'464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b');
  for(const file of ['js/gfx/street/sign_atlas.js','js/gfx/street/sign_render.js']) {
    const text=fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
    assert.deepEqual(scanBrandText(file,text,allow).hits,[]);
    assert.doesNotMatch(text,/<text\b|createElementNS|\.svg\b|\bfetch\s*\(|\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]/iu);
    assert.doesNotMatch(text,/shopsign_atlas|facade\.js|Math\.random|PointLight/);
  }
});
