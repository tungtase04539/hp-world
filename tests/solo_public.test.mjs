import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { rewriteSiteUrls, makeHeaders, soloPage, checkContent, compileRules } from '../tools/build_pages.mjs';
import { resolveServer } from '../js/net/config.js';
import { ageBandFromYear } from '../js/demo.js';
import { SOLO_COPY } from '../js/solo_content.js';
import { PUBLIC_SOLO_SITE } from '../js/site_mode.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('solo follows URL, remembered server and explicit off',()=>{
 const data=new Map(); globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 assert.equal(resolveServer({search:''}),null);
 data.set('hp3d.server','wss://example.org'); assert.ok(resolveServer({search:''}));
 assert.equal(resolveServer({search:'?server=off'}),null); assert.equal(data.size,0);
 assert.ok(resolveServer({search:'?server=wss://example.org'})); delete globalThis.localStorage;
});
test('public Pages pins solo independently of server URL or storage',()=>{
 assert.equal(PUBLIC_SOLO_SITE,false);
 assert.match(read('tools/build_pages.mjs'),/e\.path === 'js\/site_mode\.js'\) src = 'export const PUBLIC_SOLO_SITE = true;'/);
 assert.match(read('js/solo.js'),/PUBLIC_SOLO_SITE \|\| !resolveServer\(\)/);
 assert.match(read('js/main.js'),/if \(!PUBLIC_SOLO_SITE\) try \{ want = want \|\| params\.has\('server'\)/);
 assert.match(read('js/main.js'),/if \(want\) \{/);
});
test('2010 is blocked in 2026, 2009 accepted; front door agrees',()=>{
 assert.equal(ageBandFromYear('2010',new Date('2026-10-25')),null);assert.equal(ageBandFromYear('2009',new Date('2026-10-25')),'16-17');assert.match(read('js/brand.js'),/checkBirthYear\(year\)/);
});
test('solo VI/EN has no internal promises and covers storage and hosting',()=>{
 for(const c of Object.values(SOLO_COPY)) {
 const s=JSON.stringify(c); assert.doesNotMatch(s,/Bản nháp|chủ dự án|pha kinh tế|24\/7|2 tuần|\uFFFD|\p{L}\?\p{L}/u); assert.match(s,/Cloudflare/);assert.match(s,/hp3d.boots/);assert.match(s,/hotro@phocang.app/);
 }
 assert.match(SOLO_COPY.vi.privacyBody.join(' '),/hp3d\.phone\.met\.v1/);
 assert.match(SOLO_COPY.en.privacyBody.join(' '),/hp3d\.phone\.met\.v1/);
 assert.match(read('js/demo.js'),/if \(PUBLIC_SOLO\) \{/);assert.match(read('js/main.js'),/if \(net\?\.online\) initDemoFeedback/);
 const dialogCss=read('css/demo.css');
 assert.match(dialogCss,/\.demo-dialog\{box-sizing:border-box;width:calc\(100% - 32px\);max-width:650px/);
 assert.match(dialogCss,/max-height:85dvh;overflow:auto/);
});
test('site rewrite retains email and service subdomains for future main domain',()=>{
 const src='<link rel="canonical" href="https://phocang.app/"><meta property="og:image" content="https://phocang.app/assets/brand/og.jpg">PHOCANG.APP phocang.app hotro@phocang.app https://status.phocang.app/status';
 const out=rewriteSiteUrls(src,{url:'https://example.workers.dev/'}); assert.match(out,/example.workers.dev\/assets/);assert.match(out,/EXAMPLE.WORKERS.DEV/);assert.match(out,/hotro@phocang.app/);assert.match(out,/status\.phocang\.app\/status/);
 assert.equal(rewriteSiteUrls(src,{url:'https://phocang.app/'}),src);assert.match(soloPage('terms'),/renderDemoPage\('terms'\)/);assert.match(read('js/brand_config.js'),/terms: 'terms.html'/);
});

test('bundled OFL copyright exception stays limited to one file and one hit',()=>{
 const file='assets/fonts/LICENSES/noto-serif-tc-OFL.txt';
 const rules=compileRules(JSON.parse(read('tools/pages_manifest.json'))),license=read(file);
 assert.deepEqual(rules.provenanceAck.get(file),[{text:'Google',maxHits:1}]);
 assert.match(license,/Copyright 2012 Google Inc\. All Rights Reserved\./);
 assert.deepEqual(checkContent(file,license,rules).errors,[]);
 assert.ok(checkContent('assets/fonts/LICENSES/other-OFL.txt',license,rules).errors.length);
 assert.match(checkContent(file,license+license,rules).errors.join('\n'),/maxHits 1/);
 const note=read('KNOWLEDGE.md').split('## ACT-STYLE-B round 2')[1].split('\n## ')[0];
 assert.match(note,/one-file, one-hit.*intentional because OFL requires/);
 assert.doesNotMatch(note,/guard.*rejects|guard.*từ chối/i);
});

test('release notebook preserves UTF-8 activity names and recent numeric ranges',()=>{
 const notebook=new TextDecoder('utf-8',{fatal:true}).decode(fs.readFileSync(new URL('../KNOWLEDGE.md',import.meta.url))).replace(/\r\n/g,'\n');
 assert.doesNotMatch(notebook,/\uFFFD/);
 const section=notebook.split('## ACT-STYLE-B — 2026-10-29\n')[1];
 assert.ok(section,'activity heading must preserve the authored dash');
 assert.match(section.split('\n## ')[0],/Phượng Hạ and Cảng Đêm/);
 let recent=false;
 for(const line of notebook.split('\n')){
  if(/2026-10-\d\d|\d\d\/10\/2026/.test(line))recent=/2026-10-(28|29)|(28|29)\/10\/2026/.test(line);
  if(recent)assert.doesNotMatch(line.replace(/`[^`]*`|https?:\/\/\S+/g,''),/\?{2,}|\p{L}\?\p{L}|\d\?\d/u);
 }
});
test('public content overrides require QA; netprobe is not published',()=>{
 assert.match(read('js/main.js'),/QUEST3_ON = !!net \|\| \(qaAllowed\(\) &&/);assert.match(read('js/lm/registry.js'),/return qaAllowed\(\) \?/);
 assert.ok(!JSON.parse(read('tools/pages_manifest.json')).include.some(x=>x.glob==='netprobe.html'));assert.doesNotMatch(makeHeaders(['assets/audio/sfx/a.ogg','assets_lite/audio/sfx/a.ogg','assets/brand/a.webp']).replace(/^\/assets(?:_lite)?\/audio\/\*\n  Cache-Control: public, max-age=31536000, immutable\n/gm,''),/immutable/);
});
test('SW waits for old tabs then deletes only obsolete hpworld caches',async()=>{
 const handlers={},deleted=[]; let skipped=false;
 const context={self:{addEventListener:(n,f)=>handlers[n]=f,skipWaiting:()=>{skipped=true},clients:{claim:async()=>{}}},caches:{keys:async()=>['hpworld-heavy-v2','hpworld-heavy-v3','other'],delete:async k=>deleted.push(k)}};
 vm.runInNewContext(read('sw.js'),context);handlers.install();assert.equal(skipped,false);assert.deepEqual(deleted,[]);let done;handlers.activate({waitUntil:p=>done=p});await done;assert.deepEqual(deleted,['hpworld-heavy-v2']);
});
test('front door waits for boot-ready and character resumes start',()=>{
 assert.match(read('js/brand.js'),/addEventListener\('hp3d:boot-ready'/);assert.doesNotMatch(read('js/brand.js'),/const timer=setInterval/);assert.match(read('js/boot.js'),/dispatchEvent\(new Event\('hp3d:boot-ready'\)/);assert.match(read('js/ui/appearance.js'),/pending = null; resume\(\)/);
});
