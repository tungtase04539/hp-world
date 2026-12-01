await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {createHash}=await import('node:crypto');
const face=await import('../js/lm/place_sign_face.js');
const {contentTable,contentText}=await import('../js/shared/ui_text.js');
const raw=JSON.parse(fs.readFileSync(new URL('../content/places/info.json',import.meta.url)));
const copy=contentTable(raw,'content/places/info.json');

function canvas() {
  const events=[],ctx=new Proxy({
    measureText(text){const px=Number(/([\d.]+)px/.exec(this.font||'20px')?.[1]);return {width:[...text].length*px*.53};},
    createLinearGradient(...args){events.push(['gradient',...args]);return {addColorStop:(...stop)=>events.push(['stop',...stop])};},
  },{get:(o,k)=>k in o?o[k]:(...args)=>events.push([k,...args]),set:(o,k,v)=>{o[k]=v;events.push([k,typeof v==='object'?'gradient':v]);return true;}});
  return {ctx,events};
}
function paint(id='opera',tier=3,night=false,lang='vi') {
  const {ctx,events}=canvas();
  face.drawPlaceSignFace(ctx,{w:tier===1?256:512,h:tier===1?128:256,title:contentText(copy,['places',id,'name'],lang),subtitle:contentText(copy,['places',id,'subtitle'],lang),kindIcon:raw.places[id].kindIcon,lang,tier,night});
  return events;
}

test('Men cang uses the approved palette, all ten category glyphs and the 1.9 m owner geometry',()=>{
  assert.deepEqual(face.PLACE_SIGN_KINDS,['heritage','culture','market','station','school','worship','park','sport','civic','museum']);
  assert.equal(face.PLACE_SIGN_PALETTE.day.fieldTop,'#17505A');
  assert.equal(face.PLACE_SIGN_PALETTE.night.border,'#FFC56B');
  const g=face.PLACE_SIGN_GEOMETRY;
  assert.equal(g.board.w,1.9);assert.equal(g.board.h,.95);assert.equal(g.board.tiltDeg,8);
  assert.equal(g.posts.count,2);assert.equal(g.posts.radius,.035);assert.equal(g.totalHeight,2.7);
  const glyphs=new Set(face.PLACE_SIGN_KINDS.map(kind=>{const {ctx,events}=canvas();face.drawPlaceSignBadge(ctx,kind);return JSON.stringify(events);}));
  assert.equal(glyphs.size,10,'categories have distinct original line artwork');
});

test('every landmark has factual bilingual category copy; all pre-existing reader content is byte-equivalent as data',()=>{
  // Canonical JSON of info.json on dispatch c271a3356bf892c0a14f71ca663ece675ef35cc6.
  // INT-NIGHT fact-check 19/11: dispatch pin was 93ac5205…f40c; the only content change since is the owner-approved fact-check
  // (4 facts deleted, 3 facts and 4 'what' lines reworded, rap78 kind and market subtitle fixed; see info.sources.json omitted[]).
  const before='162b50bb91ae78b744b9b8d2477fd103e7a0fe27d6b49e089dba3f10a7fd9abd';
  const expected={opera:'culture',quanhoa:'market',station:'station',market:'market',museum:'museum',cathedral:'worship',svd_lachtray:'sport',thptnq:'school',lechan:'heritage',ubnd:'civic'};
  const stripped=structuredClone(raw);
  for(const [id,p] of Object.entries(raw.places)){
    assert.ok(face.PLACE_SIGN_KINDS?.includes(p.kindIcon),id);
    if(expected[id])assert.equal(p.kindIcon,expected[id],id);
    for(const lang of ['vi','en']){assert.ok(p.subtitle[lang].trim(),id);assert.ok(p.subtitle[lang].length<=45,id);assert.doesNotMatch(p.subtitle[lang],/\d{4}/,id+' no new historical date');}
    delete stripped.places[id].kindIcon;delete stripped.places[id].subtitle;
  }
  assert.equal(createHash('sha256').update(JSON.stringify(stripped)).digest('hex'),before);
});

test('all titles/subtitles use authored fonts, fit in the face and retain Vietnamese text provenance',()=>{
  for(const id of Object.keys(raw.places))for(const tier of [1,3])for(const lang of ['vi','en']){
    const events=paint(id,tier,false,lang),text=events.filter(e=>e[0]==='fillText');
    assert.ok(events.some(e=>e[0]==='font'&&/^800 .*"Baloo 2"/.test(e[1])),id);
    assert.ok(events.some(e=>e[0]==='font'&&/^600 .*"Be Vietnam Pro"/.test(e[1])),id);
    assert.ok(text.length>=2&&text.length<=3,id+' title has at most two lines');
    for(const [,value,x,y] of text){assert.equal(value,value.normalize('NFC'));assert.ok(x>0&&x<(tier===1?256:512));assert.ok(y>0&&y<(tier===1?128:256));}
  }
  const {ctx}=canvas();assert.throws(()=>face.drawPlaceSignFace(ctx,{w:256,h:128,title:'unregistered player text',tier:1}),/ui_text/);
});

test('day/night artwork is deterministic, low tier omits gradients, and atlas transforms remain owned by the caller',()=>{
  const day=paint(),night=paint('opera',3,true),low=paint('opera',1);
  assert.deepEqual(day,paint());assert.notDeepEqual(day,night);
  assert.ok(day.some(e=>e[0]==='stop'&&e[2]==='#17505A'));
  assert.ok(night.some(e=>e[0]==='stop'&&e[2]==='rgba(255,196,110,0.16)'));
  assert.equal(low.filter(e=>e[0]==='gradient').length,0);
  assert.ok([...day,...night,...low].every(e=>e[0]!=='setTransform'),'an atlas-cell translation must never be reset');
  assert.deepEqual(paint(),day,'returning from night has no residual tint');
});
