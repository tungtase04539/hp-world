import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {parseServer} from '../js/server-config.js';

// PRESHIP_SOURCE_ROOT allows the same regression to run against an archived old
// revision, without changing the checkout or loading the game/browser.
const root=process.env.PRESHIP_SOURCE_ROOT||new URL('../',import.meta.url);
const read=name=>fs.readFileSync(new URL(name,typeof root==='string'?new URL('file:///'+root.replaceAll('\\','/')+'/'):root),'utf8');
const brand=read('js/brand.js'),html=read('index.html');
const between=(start,end)=>brand.slice(brand.indexOf(start),brand.indexOf(end,brand.indexOf(start)));
const statusSource=between('async function refreshBrandStatus()', 'const reduced=');
async function status({server='wss://play.example.test',solo=false,lang='vi',data={onlineApprox:17},ok=true}={}){
  const calls=[],chip={textContent:'fallback'};
  const context={PUBLIC_SOLO:solo,DEFAULT_SERVER:server,parseServer,lang,URL,
    location:{href:'https://static.example.test/?server=wss://untrusted.example.test'},
    resolveServer(){throw Error('Landing must not resolve a user-supplied server');},
    document:{querySelectorAll:()=>[chip]},fetch:async(url,options)=>{calls.push({url:String(url),options});return {ok,json:async()=>data};}};
  vm.runInNewContext(statusSource+';globalThis.run=refreshBrandStatus;',context);
  await context.run();return {calls,chip};
}
test('ID 7: live count uses the build server HTTP origin, never the static landing origin',async()=>{
  assert.match(brand,/import\s*\{DEFAULT_SERVER,parseServer\}\s*from '\.\/server-config\.js'/);
  const r=await status();assert.equal(r.calls[0].url,'https://play.example.test/v1/status');
  assert.match(r.chip.textContent,/17/);assert.equal(r.calls[0].options.cache,'no-store');
  assert.equal(r.calls[0].options.headers.accept,'application/json');
});
test('ID 9: landing ignores untrusted URL overrides; default server may be local, absent or invalid',async()=>{
  const r=await status({server:'ws://127.0.0.1:16851'});assert.equal(r.calls[0].url,'http://127.0.0.1:16851/v1/status');
  for(const server of ['', 'http://public.example.test', 'wss://user:password@example.test'])assert.equal((await status({server})).calls.length,0);
  assert.equal((await status({solo:true})).calls.length,0);
});
test('ID 12: configured status retains bilingual count, zero players and offline fallback',async()=>{
  const r=await status({lang:'en',data:{onlineApprox:0}});assert.equal(r.calls[0].url,'https://play.example.test/v1/status');
  assert.equal(r.chip.textContent,'Closed test · 0 people in the city');
  for(const options of [{ok:false},{data:{onlineApprox:-1}},{data:{onlineApprox:'unknown'}}])assert.equal((await status(options)).chip.textContent,'fallback');
});
test('IDs 8/12: footer status opens the dedicated host; solo hides the rewritten link',()=>{
  const link=html.match(/<a\b[^>]*href="([^"]+)"[^>]*data-brand="statusPage"[^>]*>/);
  assert.equal(link?.[1],'https://status.phocang.app/status');
  const source=between('if (PUBLIC_SOLO) {','Object.assign(strings.vi,{stopsTitle');
  for(const solo of [false,true]){
    const node={hidden:false};vm.runInNewContext(source,{PUBLIC_SOLO:solo,strings:{vi:{},en:{}},document:{querySelector:selector=>{assert.equal(selector,'[data-brand="statusPage"]');return node;}}});
    assert.equal(node.hidden,solo);
  }
});
test('ID 13: opaque touch pills, vehicle card and menu buttons explicitly disable both backdrop filters',()=>{
  const css=read('css/ui3/components.css');
  // ID specificity beats both common glass (0,2,0) and night (0,3,0),
  // independent of the later loading order of touch.css / game-ui.css.
  const groups=[...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  for(const selector of ['body.touch #hud :is(.u3-pc-location,.u3-pc-weather,.u3-pc-money)','#hud .u3-pc-vehicle-card:not([hidden])','#hud-pc-menu button']){
    const rule=groups.find(([,head,body])=>head.includes(selector)&&/backdrop-filter\s*:\s*none/.test(body));
    assert.ok(rule,selector);assert.match(rule[2],/-webkit-backdrop-filter\s*:\s*none/);
  }
});
test('ID 15: parser assigns only the selected hero before deferred modules, in both themes',()=>{
  const heroes=[...html.matchAll(/<picture\b[^>]*>[\s\S]*?<img\b([^>]*data-out-hero[^>]*)>[\s\S]*?<\/picture>(?:<script>([\s\S]*?)<\/script>)?/g)];
  assert.equal(heroes.length,2);
  for(const [,attrs,script] of heroes){
    assert.doesNotMatch(attrs,/\bsrc\s*=/);assert.ok(script,'parser script must follow the image immediately');
    for(const theme of ['day','night']){
      const writes=[],img={set src(value){writes.push(value);}};
      vm.runInNewContext(script,{document:{currentScript:{previousElementSibling:{querySelector:()=>img}}},window:{hp3dTheme:{getTheme:()=>theme}}});
      assert.deepEqual(writes,[`assets/brand/ui3-out/hero-${theme}.webp`]);
    }
  }
});
test('ID 15: theme flips never rewrite hidden art, and newly shown loading art catches up',()=>{
  let theme='night';
  const hero=(hidden,src)=>({hidden,value:src,writes:0,closest(){return this.hidden?{}:null;},getAttribute(){return this.value;},set src(value){this.value=value;this.writes++;}});
  const landing=hero(false,'assets/brand/ui3-out/hero-day.webp'),loading=hero(true,'assets/brand/ui3-out/hero-day.webp');
  const context={window:{hp3dTheme:{getTheme:()=>theme,getMode:()=>theme}},document:{querySelectorAll:selector=>selector==='[data-out-hero]'?[landing,loading]:[]}};
  vm.runInNewContext(between('function paintTheme()',"window.addEventListener('hp3d:theme-change',paintTheme)")+';globalThis.paint=paintTheme;',context);
  context.paint();assert.equal(landing.writes,1);assert.equal(loading.writes,0);context.paint();assert.equal(landing.writes,1,'unchanged theme must not reassign src');
  landing.hidden=true;loading.hidden=false;context.paint();assert.equal(loading.value,'assets/brand/ui3-out/hero-night.webp');
  landing.hidden=loading.hidden=true;theme='day';context.paint();assert.equal(landing.writes,1);assert.equal(loading.writes,1);
  assert.match(brand,/inert=false;[^\n]*paintTheme\(\)/,'showing loading screen must catch up its theme');
});
test('ID 17: real boot bar contains a decorative compositor transform shimmer and honours reduced motion',()=>{
  assert.match(html,/<div id="bootBar"><div id="bootFill"><\/div><div class="bootShimmer" aria-hidden="true"><\/div><\/div>/);
  const legacy=read('css/style.css'),out=read('css/ui3/outgame.css');
  assert.match(legacy,/#bootBar \.bootShimmer\{[^}]*will-change:transform;[^}]*animation:bootShim/);
  assert.match(legacy,/@keyframes bootShim\{to\{transform:translateX\(100%\)\}/);
  assert.match(out,/@media\(prefers-reduced-motion:reduce\)\{\.u3-out \*\{animation:none!important/);
});
