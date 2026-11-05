import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const mapCSS = read('css/map2.css'), platformCSS = read('css/platform.css');
const source = read('js/map2/index.js');

// Machado, Oliveira & Fernandes (2009), severity 1.0, linear sRGB.
// Apply the matrix BEFORE clipping and converting D65 XYZ to CIELAB.
export const MACHADO = {
  deutan: [[.367322,.860646,-.227968],[.280085,.672501,.047413],[-.011820,.042940,.968881]],
  protan: [[.152286,1.052583,-.204868],[.114503,.786281,.099216],[-.003882,-.048116,1.051998]],
  tritan: [[1.255528,-.076749,-.178779],[-.078411,.930809,.147602],[.004733,.691367,.303900]],
};
const rad = degrees => degrees * Math.PI / 180;
const degrees = radians => radians * 180 / Math.PI;
export function lab(hex, vision) {
  assert.match(hex, /^#[0-9a-f]{6}$/i, 'opaque sRGB palette value');
  let rgb = hex.slice(1).match(/../g).map(v => parseInt(v, 16) / 255)
    .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  if (vision) rgb = MACHADO[vision].map(row => Math.max(0, Math.min(1, row.reduce((s, v, i) => s + v * rgb[i], 0))));
  const [r, g, b] = rgb;
  const xyz = [(.4124564*r + .3575761*g + .1804375*b)/.95047,
    .2126729*r + .7151522*g + .0721750*b,
    (.0193339*r + .1191920*g + .9503041*b)/1.08883];
  const [x, y, z] = xyz.map(v => v > (6/29)**3 ? Math.cbrt(v) : v/(3*(6/29)**2) + 4/29);
  return [116*y - 16, 500*(x-y), 200*(y-z)];
}
export function deltaE00([l1, a1, b1], [l2, a2, b2]) {
  const c1 = Math.hypot(a1,b1), c2 = Math.hypot(a2,b2), c = (c1+c2)/2;
  const g = .5 * (1 - Math.sqrt(c**7/(c**7+25**7)));
  const ap1 = (1+g)*a1, ap2 = (1+g)*a2, cp1 = Math.hypot(ap1,b1), cp2 = Math.hypot(ap2,b2);
  const hue = (a,b) => (degrees(Math.atan2(b,a))+360)%360;
  const hp1 = cp1 === 0 ? 0 : hue(ap1,b1), hp2 = cp2 === 0 ? 0 : hue(ap2,b2);
  const dl = l2-l1, dc = cp2-cp1;
  let dh = hp2-hp1;
  if (cp1*cp2 === 0) dh = 0;
  else if (dh > 180) dh -= 360;
  else if (dh < -180) dh += 360;
  const dH = 2*Math.sqrt(cp1*cp2)*Math.sin(rad(dh/2));
  const lp = (l1+l2)/2, cp = (cp1+cp2)/2;
  let hp = hp1+hp2;
  if (cp1*cp2 !== 0) hp = Math.abs(hp1-hp2) <= 180 ? hp/2 : (hp + (hp < 360 ? 360 : -360))/2;
  const t = 1 - .17*Math.cos(rad(hp-30)) + .24*Math.cos(rad(2*hp))
    + .32*Math.cos(rad(3*hp+6)) - .20*Math.cos(rad(4*hp-63));
  const sl = 1+.015*(lp-50)**2/Math.sqrt(20+(lp-50)**2), sc = 1+.045*cp, sh = 1+.015*cp*t;
  const rt = -2*Math.sqrt(cp**7/(cp**7+25**7))*Math.sin(rad(60*Math.exp(-(((hp-275)/25)**2))));
  return Math.sqrt((dl/sl)**2+(dc/sc)**2+(dH/sh)**2+rt*(dc/sc)*(dH/sh));
}

// Resolve only root custom properties, including their aliases. Real CSS cascade
// and the solo subtitle selector are also exercised by the browser shooter.
export function tokens(mode, theme, css = read('css/ui3/tokens.css') + '\n' + mapCSS) {
  const values = {}, specificity = {};
  for (const [, selectors, body] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const selector of selectors.trim().split(/,\s*/)) {
      if (!/^(?::root|html)?(?:\[data-(?:pc-color|theme)=['"]?[\w-]+['"]?\])*$/.test(selector)) continue;
      const attrs = [...selector.matchAll(/\[data-([\w-]+)=['"]?([\w-]+)['"]?\]/g)];
      if (attrs.some(([,key,value]) => value !== (key === 'theme' ? theme : mode))) continue;
      const rank = attrs.length*10 + (selector.includes(':root') ? 10 : selector.startsWith('html') ? 1 : 0);
      for (const [,key,value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;{}]+)/g)) if (rank >= (specificity[key] ?? -1)) {
        values[key] = value.trim(); specificity[key] = rank;
      }
    }
  }
  const resolve = (value, depth=0) => {
    assert.ok(depth < 8, 'no cyclic token alias');
    return value?.replace(/var\((--[\w-]+)\)/g, (_,key) => resolve(values[key],depth+1));
  };
  return Object.fromEntries(Object.entries(values).map(([key,value])=>[key,resolve(value)]));
}
export const ROLES = ['map-food','map-jobs','map-route','map-player','map-destination','map-pin'];

test('F1 CIEDE2000 self-check: Sharma 2005 pairs 1 and 17, symmetry and identity', () => {
  for (const [a,b,expected] of [
    [[50,2.6772,-79.7751],[50,0,-82.7485],2.0425],
    [[50,2.5,0],[73,25,-18],27.1492],
  ]) {
    assert.ok(Math.abs(deltaE00(a,b)-expected) < .0001, `reference ${expected}`);
    assert.ok(Math.abs(deltaE00(b,a)-expected) < .0001, 'symmetric');
    assert.equal(deltaE00(a,a),0);
  }
  assert.ok(Math.abs(lab('#ffffff')[0]-100)<.0001);
  assert.deepEqual(lab('#000000'),[0,0,0]);
});

for (const [mode,visions] of [['red-green',['deutan','protan']],['blue-yellow',['tritan']]]) {
  for (const theme of ['day','night']) for (const vision of visions) {
    test(`F1 ${mode}/${theme}/${vision}: all semantic pairs >=20 and land >=15`, t => {
      const p=tokens(mode,theme), colors=ROLES.map(key=>{
        assert.ok(p['--'+key], `missing --${key} (${mode}/${theme})`);
        return lab(p['--'+key],vision);
      });
      const land=lab(p['--map-land'],vision);let minPair=Infinity,minLand=Infinity;
      for(let i=0;i<colors.length;i++) {
        const d=deltaE00(colors[i],land);minLand=Math.min(minLand,d);
        assert.ok(d>=15,`${ROLES[i]} vs land: ${d.toFixed(4)} < 15`);
        for(let j=i+1;j<colors.length;j++) {
          const d=deltaE00(colors[i],colors[j]);minPair=Math.min(minPair,d);
          assert.ok(d>=20,`${ROLES[i]} vs ${ROLES[j]}: ${d.toFixed(4)} < 20`);
        }
      }
      assert.equal(p['--map-guidance'],p['--map-route'],'guidance uses the route semantic colour');
      t.diagnostic(`min pair=${minPair.toFixed(4)}; min land=${minLand.toFixed(4)}`);
    });
  }
}

test('F1 normal mode preserves every base root token; guidance keeps original fill and glow', () => {
  for(const theme of ['day','night']) {
    const base=tokens('normal',theme,read('css/ui3/tokens.css')),current=tokens('normal',theme);
    for(const [name,value] of Object.entries(base)) assert.equal(current[name],value,`${theme} ${name}`);
    for(const [name,alias] of Object.entries({'map-food':'sun-ink','map-jobs':'teal','map-player':'teal','map-destination':'accent','map-pin':'accent'})) assert.equal(current['--'+name],base['--'+alias]);
    assert.equal(current['--map-guidance'],'#ffe2a1');
    assert.equal(current['--map-guidance-glow'],'#ffe1a0');
  }
});

test('F1 removes colour filters from both sheets and uses cached guidance tokens', () => {
  for(const css of [mapCSS,platformCSS]) assert.doesNotMatch(css,/hue-rotate\s*\(|sepia\s*\(/i);
  const guidance=source.slice(source.indexOf('export function drawGuidance('));
  assert.doesNotMatch(guidance,/#ffe2a1|#ffe1a0|getComputedStyle/);
  assert.match(guidance,/mapColors\.guidance/);
  assert.match(source,/getPropertyValue\(['"]--map-/);
});

test('F1 solo large subtitles: exact rule lives only in map2.css', () => {
  const rule="html[data-pc-subtitle='large'] :is(.subtitle,.npcSubtitle,[data-subtitle]){font-size:1.4em!important;background:#092a2ef2!important;padding:.3em .6em}";
  assert.ok(mapCSS.includes(rule),'solo map sheet contains the unchanged selector and declarations');
  assert.doesNotMatch(platformCSS,/data-pc-subtitle/);
  assert.equal(mapCSS.split(rule).length-1,1);
});

test('F1 solo subtitle selector and normal/CVD token cascade in Chromium', async t => {
  const chrome=process.env.CHROME_PATH || '/usr/bin/chromium';
  if(!fs.existsSync(chrome)){t.skip('Chromium unavailable; run tools/qa/f1_shots.mjs on the QA host');return;}
  const {PW_URL}=await import('../tools/qa/pw.mjs');
  const {chromium}=await import(PW_URL);
  const browser=await chromium.launch({executablePath:chrome,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
  try{
    const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage();
    // Only map2.css: no platform stylesheet or generated token stylesheet.
    await page.setContent('<!doctype html><html data-pc-subtitle="large"><body><p class="subtitle">Lời nói</p><p class="npcSubtitle">Nhân vật</p><p data-subtitle>Chỉ dẫn</p><p id="ordinary">Văn bản</p></body></html>');
    await page.addStyleTag({content:mapCSS});
    const computed=await page.evaluate(()=>[...document.querySelectorAll('p')].map(el=>{
      const s=getComputedStyle(el);return {size:s.fontSize,background:s.backgroundColor,padding:s.padding};
    }));
    for(const row of computed.slice(0,3)){assert.equal(row.size,'22.4px');assert.equal(row.background,'rgba(9, 42, 46, 0.95)');assert.notEqual(row.padding,'0px');}
    assert.equal(computed[3].size,'16px');
    await page.evaluate(()=>document.documentElement.dataset.pcSubtitle='normal');
    assert.equal(await page.locator('.subtitle').evaluate(el=>getComputedStyle(el).fontSize),'16px');

    // Actual browser cascade: no source parser can hide a specificity mistake.
    for(const theme of ['day','night']){
      await page.setContent('<!doctype html><html><body></body></html>');
      await page.addStyleTag({content:read('css/ui3/tokens.css')});
      const base=await page.evaluate(theme=>{
        document.documentElement.dataset.theme=theme;const css=getComputedStyle(document.documentElement);
        return Object.fromEntries(Array.from(css).filter(n=>n.startsWith('--')).map(n=>[n,css.getPropertyValue(n).trim()]));
      },theme);
      await page.addStyleTag({content:mapCSS});
      for(const mode of ['normal','red-green','blue-yellow','normal']){
        const runtime=await page.evaluate(mode=>{
          document.documentElement.dataset.pcColor=mode;const css=getComputedStyle(document.documentElement);
          return Object.fromEntries(Array.from(css).filter(n=>n.startsWith('--')).map(n=>[n,css.getPropertyValue(n).trim()]));
        },mode);
        const expected=tokens(mode,theme);
        for(const name of [...ROLES,'map-guidance','map-guidance-glow','map-land'])assert.equal(runtime['--'+name],expected['--'+name],`${theme}/${mode}/${name}`);
        if(mode==='normal')for(const [name,value] of Object.entries(base))assert.equal(runtime[name],value,`normal ${theme}/${name}`);
      }
    }
  }finally{await browser.close();}
});

test('F1 colour observer: source wiring, live refresh without theme event, filtering and disposal', () => {
  assert.match(source,/attributeFilter:\s*\[\s*['"]data-pc-color['"]\s*\]/);
  assert.match(source,/disposePaletteListener\s*=\s*observePalette\(/);
  assert.match(source,/disposePaletteListener\(\)/,'reinitialization disposes the previous subscription');
  const start=source.indexOf('function observePalette('),end=source.indexOf('\nfunction ',start+1);
  assert.ok(start>=0&&end>start,'test executes the production observer function');
  const root={dataset:{theme:'day',pcColor:'normal'}},events=new Map(),observers=[];
  let refreshes=0,draws=0,miniDraws=0,clears=0;
  const context={document:{documentElement:root},window:{addEventListener:(n,f)=>events.set(n,f),removeEventListener:(n,f)=>{if(events.get(n)===f)events.delete(n);}},
    MutationObserver:class{constructor(cb){this.cb=cb;observers.push(this);}observe(target,options){this.target=target;this.options=options;}disconnect(){this.disconnected=true;}},
    state:{mini:{},night:false},pos:()=>({x:12,z:34,yaw:1}),mapGeometry:{},refreshPalette:()=>refreshes++,refreshMapColors(){},labelMetrics:{clear:()=>clears++},drawLarge:()=>draws++,drawCanvas:()=>miniDraws++,refreshLegend(){},
  };
  const dispose=vm.runInNewContext(source.slice(start,end)+';observePalette()',context);
  const observer=observers[0];assert.ok(observer);assert.equal(observer.target,root);
  assert.deepEqual(Array.from(observer.options.attributeFilter),['data-pc-color']);
  const before=refreshes;
  observer.cb([{type:'attributes',attributeName:'data-theme'}]);assert.equal(refreshes,before,'unrelated attribute ignored');
  root.dataset.pcColor='red-green';observer.cb([{type:'attributes',attributeName:'data-pc-color'}]);
  assert.equal(refreshes,before+1);assert.equal(draws,refreshes);assert.equal(miniDraws,refreshes);assert.equal(clears,refreshes);
  root.dataset.theme='night';events.get('hp3d:theme-change')();assert.equal(context.state.night,true);
  assert.equal(events.has('hp3d:theme-change'),true);dispose();
  assert.equal(observer.disconnected,true);assert.equal(events.has('hp3d:theme-change'),false);
});

test('F1 map cues distinguish food/jobs, route/player and destination/pin without colour', () => {
  assert.match(source,/food\s*\?\s*['"]circle['"]\s*:\s*['"]square['"]/);
  assert.match(source,/mapColors\.destination[^;]+['"]diamond['"]/);
  assert.match(source,/mapColors\.pin[^;]+['"]pin['"]/);
  assert.match(source,/mapColors\.player/);
  const paths = {};
  const start=source.indexOf('function point('),end=source.indexOf('\nfunction ',start+1);
  const point=vm.runInNewContext(source.slice(start,end)+';point',{palette:()=>({card:'#fff'}),mapLabel(){}});
  for(const shape of ['circle','square','diamond','pin']) {
    const calls=[];
    const ctx=Object.fromEntries(['beginPath','arc','rect','moveTo','lineTo','closePath','fill','stroke'].map(name=>[name,(...args)=>calls.push([name,...args])]));
    point(ctx,20,30,'#123456','',7,null,false,shape);
    assert.equal(ctx.fillStyle,'#123456');assert.ok(calls.some(([name])=>name==='fill'));
    paths[shape]=calls;
  }
  assert.equal(new Set(Object.values(paths).map(p=>JSON.stringify(p))).size,4,'four distinct drawn paths');
  assert.ok(paths.square.some(([name])=>name==='rect'));
  assert.equal(paths.diamond.filter(([name])=>name==='lineTo').length,3);
  const routeStart=source.indexOf('function drawRoute('),routeEnd=source.indexOf('\nfunction ',routeStart+1),dashes=[];
  const state={route:{points:[[0,0],[10,10]]},night:false,colorVision:true};
  const draw=vm.runInNewContext(source.slice(routeStart,routeEnd)+';drawRoute',{state,palette:()=>({route:'#123456',card:'#ffffff'}),worldToScreen:(x,z)=>[x,z]});
  const ctx=new Proxy({setLineDash:v=>dashes.push(Array.from(v))},{get:(o,k)=>o[k]||(()=>{})});
  draw(ctx,100,100,0,0,1,0,true);assert.deepEqual(dashes,[[7,8]]);
  state.colorVision=false;draw(ctx,100,100,0,0,1,0,true);assert.equal(dashes.length,1,'normal route stroke unchanged');
  assert.match(source,/legend\.setAttribute\('aria-label'/);
  for(const role of ROLES) assert.ok(mapCSS.includes('.map2-key-'+role.replace('map-','')),role+' has a matching legend symbol');
});
