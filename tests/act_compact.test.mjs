import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';

const read=name=>fs.readFileSync(new URL('../'+name,import.meta.url),'utf8');
const COPY=JSON.parse(read('tests/act_compact_copy.json'));
test('concise bilingual copy stays within Unicode limits and ships in its owning view',()=>{
 const limits={notice:[30,37],label:[16,20],chip:[24,30]};
 const moved={
  'Giật trúng! Giữ để kéo dây.':{file:'js/hobby/fish_world.js',vi:'Giữ để kéo',en:'Hold to reel',kind:'notice'},
  'Đợi đồng bộ giờ máy chủ nhé.':{file:'js/hobby/fish_world.js',vi:'Đang đồng bộ giờ',en:'Syncing the clock',kind:'notice'},
  'Tới bờ kè':{file:'js/life2.js',vi:'Tới điểm câu',en:'To fishing spot',kind:'label'},
 };
 for(const original of COPY){
  const row=moved[original.vi]||original;
  const source=read(row.file);
  for(const [i,lang]of ['vi','en'].entries()){
   assert.equal(row[lang],row[lang].normalize('NFC'),`${lang}: NFC`);
   if(row.canvasV21Quote){assert.equal(row.file,'js/life.js');assert.equal(row.vi,'“Ngồi nghỉ đã, uống gì tôi lấy?”');}
   const limit=row.canvasV21Quote&&lang==='vi'?32:limits[row.kind][i]; // Published v21 quote overrides the earlier 30-code-point spec.
   assert.ok([...row[lang]].length<=limit,`${row.file}: ${lang} ${row[lang]}`);
   assert.ok(source.includes(row[lang]),`${row.file}: missing ${lang} ${row[lang]}`);
  }
  if(row.old&&row.old!==row.vi)assert.ok(!source.includes("'"+row.old+"'"),`old visible copy: ${row.old}`);
 }
});

test('frame has one CSS owner and neither view can restore a full-screen blurred dialog',()=>{
 for(const file of ['css/ui3/act-life.css','css/ui3/act-hobby.css']){
  const css=read(file).replace(/\/\*[\s\S]*?\*\//g,'');
  for(const [,selectors,body]of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)){
   for(const selector of selectors.split(','))if(/\.act-overlay(?::where\([^)]*\))?(?:\.[\w-]+)*\s*$/.test(selector.trim()))
    assert.doesNotMatch(body,/(?:^|;)\s*(?:width|height|max-width|max-height|inset|margin|display|overflow|border-radius)\s*:/,`${file}: ${selector}`);
  }
 }
 for(const file of ['css/ui3/activity-overlay.css','css/ui3/act-life.css','css/ui3/act-hobby.css'])assert.doesNotMatch(read(file),/height\s*:\s*100dvh|backdrop-filter/i,file);
 const source=read('js/ui3/activity-overlay.js');
 assert.equal(source.split("new URL('../../css/ui3/activity-overlay.css',import.meta.url).href").length-1,1);
 assert.match(source,/dialog\.showModal\(\)/);
 const hud=read('css/game-ui.css');assert.ok(hud.includes('body:has(>#activityOverlay[open])'));
 assert.match(hud,/visibility:hidden/);assert.match(hud,/120ms/);assert.match(hud,/prefers-reduced-motion/);
});

test('surface is opaque and the generated backdrop is transparent in both themes',()=>{
 const ds=JSON.parse(read('design/v3/ds/tokens.json')),css=read('css/ui3/tokens.css');
 const tokens=Object.fromEntries(Object.values(ds).flatMap(g=>g?.tokens||[]).map(t=>[t.name,t.value]));
 for(const theme of ['day','night']){
  assert.match(tokens['activity-scrim'][theme],/rgba\([^)]*,\s*0\)/);
  assert.match(tokens['glass-solid'][theme],/^#[\da-f]{6}$/i);
 }
 for(const name of ['activity-edge','activity-shadow']){assert.ok(tokens[name]);assert.ok(css.includes('--'+name+':'));}
});

test('activities retain actual state counts and every authored coach key',()=>{
 const hobby=read('js/life2.js'),life=read('js/life.js');
 assert.doesNotMatch(hobby,/\/\s*100\s*m|\/\s*5\s*['"`]|Bán hôm nay\s*2\/10|\/\s*12\s*['"`]/);
 assert.ok(hobby.includes('CHECKINS.length'));assert.ok(hobby.includes('FISH_DAILY_CAP'));
 assert.match(hobby,/max='45'/);assert.ok(life.includes('LAP_POINTS.length'));
 const fixture=JSON.parse(read('tests/fixtures/f5_act_compact_keys_74050a34.json'));
 const keyPattern=/['"](life\.[\w.-]+)['"]/g;
 assert.equal(fixture.source,'74050a34');assert.equal(fixture.regex,String(keyPattern));
 assert.deepEqual(Object.keys(fixture.files),['js/life.js','js/life2.js','js/ui3/chess.js']);
 assert.deepEqual(Object.values(fixture.files).map(keys=>keys.length),[7,7,1]);
 const gitOptions={cwd:new URL('../',import.meta.url),encoding:'utf8',stdio:'pipe',maxBuffer:1024*1024};
 let hasBase=false;
 try{execFileSync('git',['cat-file','-e','74050a34:js/life.js'],gitOptions);hasBase=true;}
 catch{/* The frozen keys also work without host Git history or Git. */}
 for(const [file,keys]of Object.entries(fixture.files)){
  assert.equal(new Set(keys).size,keys.length,`${file}: duplicate frozen key`);
  if(hasBase){
   const previous=execFileSync('git',['show','74050a34:'+file],gitOptions);
   assert.deepEqual(keys,[...new Set([...previous.matchAll(keyPattern)].map(m=>m[1]))],file);
  }
  const source=read(file)+(file==='js/life2.js'?read('js/hobby/fish_world.js'):'');
  for(const key of keys)assert.ok(source.includes(key),`${file}: lost ${key}`);
 }
});
