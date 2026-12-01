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
export const ROLES = ['map-accent','map-teal','map-sun','map-sun-ink','map-ink-2','map-green','map-route'];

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

export function contrast(a, b) {
  const luminance = hex => {
    const [r,g,b] = hex.slice(1).match(/../g).map(v => parseInt(v,16)/255)
      .map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
    return .2126*r + .7152*g + .0722*b;
  };
  const x=luminance(a),y=luminance(b);
  return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
export function minimums(mode, theme, vision = null) {
  const p=tokens(mode,theme), hex=ROLES.map(name => {
    assert.ok(p['--'+name], `missing --${name} (${mode}/${theme})`);
    return p['--'+name];
  });
  const colors=hex.map(h=>lab(h,vision)),land=lab(p['--map-land'],vision);
  let minPair=Infinity,minLand=Infinity,worstPair='',worstLand='';
  for(let i=0;i<colors.length;i++) {
    const d=deltaE00(colors[i],land);
    if(d<minLand){minLand=d;worstLand=ROLES[i];}
    for(let j=i+1;j<colors.length;j++){
      const d=deltaE00(colors[i],colors[j]);
      if(d<minPair){minPair=d;worstPair=ROLES[i]+'/'+ROLES[j];}
    }
  }
  const lightness=hex.map(h=>lab(h)[0]),route=lightness.at(-1),others=lightness.slice(0,-1);
  return {mode,theme,vision:vision||'normal',minPair,minLand,minContrast:Math.min(...hex.map(h=>contrast(h,p['--map-land']))),
    routeGap:theme==='day'?Math.min(...others)-route:route-Math.max(...others),worstPair,worstLand};
}
export function tokenRows() {
  return ['day','night'].flatMap(theme=>['normal','red-green','blue-yellow'].map(mode=>{
    const p=tokens(mode,theme);
    return {mode,theme,tokens:Object.fromEntries([...ROLES,'map-land'].map(n=>['--'+n,p['--'+n]]))};
  }));
}
for(const [mode,visions] of [['red-green',[null,'deutan','protan']],['blue-yellow',[null,'tritan']]]){
  for(const theme of ['day','night']) for(const vision of visions){
    test(`F1b ${mode}/${theme}/${vision||'normal'}: 7 roles pair >=20, land >=15, contrast >=3`,t=>{
      const m=minimums(mode,theme,vision);
      t.diagnostic(`${mode} | ${theme} | ${m.vision} | pair ${m.minPair.toFixed(4)} | land ${m.minLand.toFixed(4)} | contrast ${m.minContrast.toFixed(4)} | route L* gap ${m.routeGap.toFixed(4)}`);
      assert.ok(m.minPair>=20,`${m.worstPair}: ${m.minPair.toFixed(4)} < 20`);
      assert.ok(m.minLand>=15,`${m.worstLand} vs land: ${m.minLand.toFixed(4)} < 15`);
      assert.ok(m.minContrast>=3,`contrast ${m.minContrast.toFixed(4)} < 3`);
    });
  }
}

test('F1b CVD route is darkest by day and brightest at night in normal vision',()=>{
  for(const mode of ['red-green','blue-yellow']) for(const theme of ['day','night']){
    const m=minimums(mode,theme);
    assert.ok(m.routeGap>0,`${mode}/${theme}: route L* gap ${m.routeGap}`);
  }
});

test('F1bFUFU muted night sun and route remain separated in normal and tritan vision',()=>{
  const p=tokens('blue-yellow','night');
  assert.ok(deltaE00(lab(p['--map-sun']),lab('#d9c86a'))<=3,'sun stays near the muted gold target');
  for(const vision of [null,'tritan']){
    const distance=deltaE00(lab(p['--map-sun'],vision),lab(p['--map-route'],vision));
    assert.ok(distance>=20,`${vision||'normal'} sun/route: ${distance}`);
  }
});

test('F1bFUFU day CVD swatches have >=3.3 contrast against sampled map pixels',t=>{
  // Captured from getImageData on the production map and minimap, including
  // its discovered landmark dot. Capture recipe and coordinates accompany it.
  const captures=JSON.parse(read('tests/f1_map_pixels.json'));
  assert.deepEqual(captures.palettes.map(p=>p.mode).sort(),['blue-yellow','red-green']);
  for(const {mode,samples} of captures.palettes){
    const p=tokens(mode,'day');
    const pixel=role=>{
      const sample=samples[role];
      assert.ok(sample?.count>0,`${mode}/${role} has actual painted pixels`);
      assert.equal(sample.rgba[3],255,'opaque map pixel');
      const hex='#'+sample.rgba.slice(0,3).map(v=>v.toString(16).padStart(2,'0')).join('');
      assert.equal(hex,p['--'+role].toLowerCase(),`${mode}/${role}: recapture if the palette changes`);
      return hex;
    };
    const land=pixel('map-land');
    assert.equal(samples['map-land'].canvas,'map2Canvas','land comes from the map itself');
    const contrasts=ROLES.map(role=>{
      const ratio=contrast(pixel(role),land);
      assert.ok(ratio>=3.3,`${mode}/${role} on sampled ${land}: ${ratio.toFixed(4)} < 3.3`);
      return ratio;
    });
    t.diagnostic(`${mode}: sampled ${land}, minimum contrast ${Math.min(...contrasts).toFixed(4)}:1`);
  }
});

test('F1b normal mode preserves every root token and aliases track both themes',()=>{
  for(const theme of ['day','night']){
    const base=tokens('normal',theme,read('css/ui3/tokens.css')),current=tokens('normal',theme);
    for(const [name,value] of Object.entries(base))assert.equal(current[name],value,`${theme} ${name}`);
    for(const role of ROLES.filter(n=>n!=='map-route'))assert.equal(current['--'+role],base['--'+role.slice(4)],`${theme} ${role}`);
    for(const mode of ['red-green','blue-yellow']){
      const p=tokens(mode,theme);
      for(const name of ['accent','teal','sun','sun-ink','ink-2','green'])assert.equal(p['--'+name],base['--'+name],`${mode} leaves --${name} unchanged`);
    }
  }
  assert.doesNotMatch(mapCSS,/--(?:accent|teal|sun|sun-ink|ink-2|green)\s*:/);
});

test('F1b colour filters are removed; the solo large-subtitle rule lives exactly once in map2.css',()=>{
  for(const css of [mapCSS,platformCSS])assert.doesNotMatch(css,/hue-rotate|sepia/i);
  const rule="html[data-pc-subtitle='large'] :is(.subtitle,.npcSubtitle,[data-subtitle]){font-size:1.4em!important;background:#092a2ef2!important;padding:.3em .6em}";
  assert.equal(mapCSS.split(rule).length-1,1);
  assert.doesNotMatch(platformCSS,/data-pc-subtitle/);
});

test('F1b semantic draws and the existing render cache read all six map aliases',()=>{
  const render=read('js/map2/render.js'),names=render.match(/const names=\[([^\]]+)\]/)?.[1];
  assert.ok(names);
  for(const role of ROLES.filter(n=>n!=='map-route'))assert.ok(names.includes("'"+role+"'"),role+' is in the existing cache key');
  assert.match(render,/found\s*\?\s*\(p\['map-green'\]\|\|p\.green\)\s*:\s*\(p\['map-accent'\]\|\|p\.accent\)/);
  const dynamic=source.slice(source.indexOf('function drawRoute('),source.indexOf('function drawCanvas('));
  assert.doesNotMatch(dynamic,/palette\(\)\.(?:accent|teal|sun)\b|palette\(\)\[['"](?:sun-ink|ink-2)['"]\]/);
  assert.match(dynamic,/pin\.color\|\|sem\('accent'\)/,'user-picked pin colours survive every vision mode');
  const guidance=source.slice(source.indexOf('export function drawGuidance('));
  assert.match(guidance,/fillStyle='#ffe2a1';o\.shadowColor='#ffe1a0'/);
});

test('F1b map cues distinguish food/jobs, route/player and destination/pin without colour',()=>{
  assert.match(source,/food\s*\?\s*['"]circle['"]\s*:\s*['"]square['"]/);
  assert.match(source,/sem\('accent'\)[^;]+['"]diamond['"]/);
  assert.match(source,/pin\.color\|\|sem\('accent'\)[^;]+['"]pin['"]/);
  assert.match(source,/o\.fillStyle=sem\('teal'\)/);
  const paths={},start=source.indexOf('function point('),end=source.indexOf('\nfunction ',start+1);
  const point=vm.runInNewContext(source.slice(start,end)+';point',{palette:()=>({card:'#fff'}),mapLabel(){}});
  for(const shape of ['circle','square','diamond','pin','triangle']){
    const calls=[];
    const ctx=Object.fromEntries(['beginPath','arc','rect','moveTo','lineTo','closePath','fill','stroke'].map(name=>[name,(...args)=>calls.push([name,...args])]));
    point(ctx,20,30,'#123456','',7,null,false,shape);
    assert.equal(ctx.fillStyle,'#123456');assert.ok(calls.some(([name])=>name==='fill'));
    paths[shape]=calls;
  }
  assert.equal(new Set(Object.values(paths).map(p=>JSON.stringify(p))).size,5,'five distinct drawn paths');
  assert.ok(paths.square.some(([name])=>name==='rect'));
  assert.equal(paths.diamond.filter(([name])=>name==='lineTo').length,3);
  const routeStart=source.indexOf('function drawRoute('),routeEnd=source.indexOf('\nfunction ',routeStart+1),dashes=[];
  const state={route:{points:[[0,0],[10,10]]},night:false,colorVision:'red-green'};
  const draw=vm.runInNewContext(source.slice(routeStart,routeEnd)+';drawRoute',{state,palette:()=>({route:'#123456',card:'#ffffff'}),worldToScreen:(x,z)=>[x,z]});
  const ctx=new Proxy({setLineDash:v=>dashes.push(Array.from(v))},{get:(o,k)=>o[k]||(()=>{})});
  draw(ctx,100,100,0,0,1,0,true);assert.deepEqual(dashes,[[7,8]]);
  state.colorVision=null;draw(ctx,100,100,0,0,1,0,true);assert.equal(dashes.length,1,'normal route stroke unchanged');
});

test('F1b legend is localised, CVD-only and every symbol uses a colour from the semantic set',()=>{
  assert.match(mapCSS,/#map2Legend\{[^}]*display:none/);
  assert.match(mapCSS,/html:is\(\[data-pc-color='red-green'\],\[data-pc-color='blue-yellow'\]\) #map2Legend\{display:grid\}/);
  const legend=source.slice(source.indexOf('function refreshLegend('),source.indexOf('function relabelMap('));
  assert.match(legend,/legend\.setAttribute\('aria-label',local\(/);
  assert.match(legend,/document\.createTextNode\(local\(vi,en\)\)/);
  for(const role of ['food','jobs','quests','parking','route','player','destination','pin']){
    assert.ok(legend.includes("['"+role+"',"),role+' has a localised row');
    assert.ok(mapCSS.includes('.map2-key-'+role),role+' has a legend symbol');
  }
  for(const [,selector,body] of mapCSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)){
    if(!selector.includes('.map2-key-'))continue;
    for(const [,value] of body.matchAll(/background(?:-color)?\s*:\s*([^;}]+)/g)){
      assert.ok(ROLES.some(role=>value.includes('var(--'+role+')')),selector+' background reads a semantic token');
    }
  }
});
