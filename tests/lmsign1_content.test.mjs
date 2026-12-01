await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {compileRules,selectFiles,checkContent,releaseText}=await import('../tools/build_pages.mjs');
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const exists=f=>fs.existsSync(new URL('../'+f,import.meta.url));
const info=exists('content/places/info.json')?JSON.parse(read('content/places/info.json')):null;

test('LMSIGN1 regression: landmark cards have a bilingual, sourced content table',()=>{
  assert.ok(info,'The old discovery paragraph has no per-fact sources or bilingual reader table');
  const sources=JSON.parse(read('content/places/info.sources.json'));
  assert.deepEqual(Object.keys(info.places).sort(),Object.keys(sources.places).sort());
  for(const [id,p] of Object.entries(info.places)){
    const s=sources.places[id];assert.equal(s.facts.length,p.facts.length,id);
    assert.ok(p.facts.length<=5,id); // fact-check 19/11: unverifiable facts removed (a card may keep 1–2 verified facts)
    for(const value of [p.name,p.kind,p.what,...p.facts,...(p.game?[p.game]:[])])for(const lang of ['vi','en'])assert.ok(typeof value[lang]==='string'&&value[lang].trim(),id+' '+lang);
    for(const lang of ['vi','en']){const words=[p.name[lang],p.what[lang],...p.facts.map(f=>f[lang]),p.game?.[lang]||''].join(' ').trim().split(/\s+/);assert.ok(words.length<=90,`${id}/${lang}: ${words.length}`);}
    for(const fact of s.facts){assert.ok(new Set(fact.urls).size>=2,id);fact.urls.forEach(url=>assert.equal(new URL(url).protocol,'https:'));}
    if(p.facts.length)assert.ok(s.what.length>=2,id);
    if(p.game){assert.ok(s.game.length,id);for(const ref of s.game)assert.ok(exists(ref.file),id+' game reference');}
  }
});

test('reader content ships; research URLs do not enter the client manifest',()=>{
  assert.ok(info,'the bilingual place table must exist');
  const rules=compileRules(JSON.parse(read('tools/pages_manifest.json')));
  const selected=selectFiles(['content/places/info.json','content/places/info.sources.json'],rules);
  assert.deepEqual(selected.files,['content/places/info.json']);
  assert.doesNotMatch(read('content/places/info.json'),/https?:\/\//);
  for(const f of ['js/lm/place_signs.js','js/lm/place_sign_face.js','js/ui/place_card.js','content/places/info.json','css/place_card.css']){const source=read(f);assert.deepEqual(checkContent(f,releaseText(f,source).check,rules,source).errors,[],f);}
  const {places}=info;for(const id of ['opera','postoffice','station','market','nhaken','quanhoa','museum','cathedral','dennghe','viettiep','svd_lachtray','thptnq'])assert.ok(places[id],id);
});
