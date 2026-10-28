import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pageLanguage, entryError, inAppBrowser } from '../js/ui3/outgame.js';
import { queuePresentation } from '../js/ui3/queue.js';
import { checkContent, releaseText, compileRules } from '../tools/build_pages.mjs';

test('explicit VI/EN wins over persisted language; missing storage remains usable',()=>{
  const storage={getItem:()=> 'en'};
  assert.equal(pageLanguage('?lang=vi',storage),'vi');
  assert.equal(pageLanguage('?lang=en',{getItem:()=> 'vi'}),'en');
  assert.equal(pageLanguage('?lang=invalid',storage),'en');
  assert.equal(pageLanguage('',{getItem(){throw Error('private');}}),'vi');
});
test('identity refusals have specific bilingual actions without leaking server text',()=>{
  const codes=['age_blocked','nick_taken','captcha_failed','registration_closed','anonymous_provider_disabled','terms_required','maintenance','playtime_over','rate_limited'];
  for(const lang of ['vi','en']){
    const messages=codes.map(code=>entryError({code},lang));
    assert.equal(new Set(messages).size,codes.length);
    for(const message of messages)assert.ok(message.length>20);
    assert.ok(!entryError({message:'private backend failure token=secret'},lang).includes('secret'));
  }
  assert.match(entryError('nick_taken'),/Tên này/);
  assert.match(entryError('age_blocked'),/16/);
});
test('embedded-browser detection covers the OAuth handoff without blocking normal browsers',()=>{
  for(const ua of ['Mozilla Zalo','Mozilla [FBAN/FB4A;FBAV/1]','Mozilla Instagram 200','Mozilla Line/9'])assert.equal(inAppBrowser(ua),true);
  assert.equal(inAppBrowser('Mozilla/5.0 Chrome/150 Safari/537.36'),false);
});
test('queue uses real position and ETA, including unknown/invalid values',()=>{
  assert.deepEqual(queuePresentation({position:12,etaS:180}),{position:'12',ahead:'11',eta:'khoảng 3 phút'});
  assert.deepEqual(queuePresentation({position:1,etaS:1},true),{position:'1',ahead:'0',eta:'about 1 min'});
  for(const position of [0,-1,'?',Infinity,2.5])assert.equal(queuePresentation({position}).position,'…');
  assert.equal(queuePresentation({position:2,etaS:0}).eta,'Đang ước tính thời gian');
});
test('outgame release text passes existing copyright guard and new surfaces use only token colours',()=>{
  const rules=compileRules(JSON.parse(fs.readFileSync('tools/pages_manifest.json','utf8')));
  for(const file of ['js/entry.js','js/brand.js','js/bootguard.js','js/ui3/queue.js','js/ui3/outgame.js','css/brand.css','css/ui3/landing.css','css/ui3/outgame.css']){
    const src=fs.readFileSync(file,'utf8');
    assert.deepEqual(checkContent(file,releaseText(file,src).check,rules,src).errors,[],file);
    if(file.endsWith('.css'))assert.doesNotMatch(src,/#[0-9a-f]{3,8}\b|rgba?\(/i,file);
  }
});
