import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// J11_ROOT lets the same assertions run against the immutable box baseline.
const root = process.env.J11_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const portrait = '#phone.phoneNative[data-phone-layout=portrait]';
const section = file => { const source = read(file), at = source.indexOf('/* J11'); return at < 0 ? '' : source.slice(at); };

test('F5: portrait map chips use a spaced scroll row with icons and a removable edge fade', () => {
  const css = section('css/map2.css');
  assert.ok(css.includes(portrait));
  assert.match(css, /#map2Filters\s*\{[^}]*display:flex[^}]*gap:var\(--space-2\)[^}]*overflow-x:auto[^}]*overflow-y:hidden[^}]*scroll-snap-type:x proximity/s);
  assert.match(css, /#map2Filters button\s*\{[^}]*flex:none[^}]*white-space:nowrap[^}]*height:40px/s);
  assert.match(css, /#map2Filters svg\s*\{[^}]*display:block[^}]*width:16px;height:16px/s);
  assert.match(css, /mask-image:linear-gradient\(90deg,#000 calc\(100% - 32px\),transparent\)/);
  assert.match(css, /#map2Filters\.at-end[^}]*mask-image:none/);
  assert.match(css, /#map2Filters button::before[^}]*inset:-2px 0;margin-block:-1px/);
  assert.match(css, /#map2Search\s*\{[^}]*height:44px/s);
  assert.match(read('js/map2/index.js'), /row\.scrollLeft\+row\.clientWidth>=row\.scrollWidth-1/);
});

test('F1: label exclusions are a guarded frame snapshot, never observed or measured per label', () => {
  const labels = read('js/map2/labels.js'), render = read('js/map2/render.js'), index = read('js/map2/index.js');
  assert.doesNotMatch(labels + render, /ResizeObserver|MutationObserver/);
  // The delivered snapshot also has pre-J11 canvas/sheet ResizeObservers in
  // dom.js/index.js. They are outside this fix; no new observer is permitted.
  const mapFiles = fs.readdirSync(path.join(root,'js/map2')).filter(f=>f.endsWith('.js'));
  const mapSource = mapFiles.map(f=>read('js/map2/'+f)).join('\n');
  assert.doesNotMatch(mapSource, /MutationObserver/);
  assert.equal([...mapSource.matchAll(/new ResizeObserver/g)].length, 2);
  assert.match(render, /if \(!large \|\| !document\.querySelector\('#phone\.phoneNative\[data-phone-layout=portrait\]:not\(\[hidden\]\)'\)\) return \[\];/);
  for (const id of ['map2Top','map2Filters','map2Actions','map2Sheet']) assert.ok(render.includes(id));
  assert.match(labels, /createLabelPlacer\(width,height,ppm,measure,exclusions=\[\]\)/);
  assert.doesNotMatch(labels, /getBoundingClientRect|getComputedStyle|document|portraitView|portraitBoxes/);
  assert.match(index, /createLabelPlacer\([^\n]*portraitLabelExclusions\(large\)\)/);
});

test('fishing has one outer scroll owner, compact gear spacing, and a 140px water minimum', () => {
  const css = section('css/ui3/act-hobby.css');
  assert.match(css, /body\.touch:not\(\.touch-pc\)/);
  assert.match(css, /\.act-body[^}]*overflow:auto/s);
  assert.match(css, /\.hobby-fish-grid\s*\{[^}]*overflow:visible/s);
  assert.match(css, /\.hobby-gear\[open\]>\*:not\(summary\)\s*\{[^}]*margin-top:0/s);
  assert.match(css, /\.hobby-playfield\s*\{[^}]*min-height:140px/s);
});

test('portrait scroll ends reserve footer space and half sheets show a fade cue', () => {
  const css = section('css/phone.css');
  assert.ok(css.includes(portrait));
  assert.match(css, /padding-bottom:[^;}]*(?:safe|phone)/);
  assert.match(css, /scroll-padding-bottom:/);
  assert.match(css, /phoneTrayFooter::before[^}]*linear-gradient/s);
  assert.match(section('css/phone-quests.css'), /data-detent=half[^}]*\.u3-tour-banner[^}]*height:/s);
});

test('only the portrait idle joystick is hidden in peek and half; live gestures retain their position', () => {
  const css = read('css/phone.css');
  const rule = css.match(/body\.touch:not\(\.touch-pc\):has\(#phone\.phoneNative\[data-phone-layout=portrait\]:is\(\[data-detent=half\],\[data-detent=peek\]\):not\(\[hidden\]\)\) #touchControls #joystick\.idle\{([^}]+)\}/);
  assert.ok(rule);
  assert.match(rule[1], /opacity:0/);
  assert.match(rule[1], /visibility:hidden/);
  assert.doesNotMatch(rule[1], /top:|left:|pointer-events:|display:none/);
});

test('only the theme group restores a wider auto choice and equal-height labels', () => {
  const css = section('css/ui3/apps4.css');
  assert.ok(css.includes(portrait));
  assert.match(css, /\.a4-theme-choices[^}]*flex-wrap:nowrap/s);
  assert.match(css, /label:first-child[^}]*flex:2\.7/s);
  assert.match(css, /label>span[^}]*height:100%/s);
  assert.match(read('js/phone/settings4.js'), /modes\.classList\.add\('a4-theme-choices'\)/);
});

test('F6: finish changes both brand keys and clips the redundant live ready status', () => {
  const source = read('js/boot.js');
  const finish = source.slice(source.indexOf('function finish()'), source.indexOf('function armStart('));
  assert.match(finish, /hello\.dataset\.outCopy\s*=\s*'readyHello'/);
  assert.match(finish, /heading\.dataset\.outCopy\s*=\s*'readyTitle'/);
  assert.match(finish, /onLangChange\(paintReady\)/);
  assert.match(finish, /strings\.vi\[el\.dataset\.outCopy\]/);
  assert.doesNotMatch(finish, /Phố đã sẵn sàng|The city is ready/);
  assert.match(finish, /aria-live/);
  assert.match(finish, /clip:'rect\(0, 0, 0, 0\)'/);
  const brand=read('js/brand.js');
  assert.match(brand,/readyHello:'Chào bạn, mời vào phố'/);
  assert.match(brand,/readyHello:'Welcome, step into the city'/);
  assert.match(brand,/readyTitle:'Phố đã sẵn sàng'/);
  assert.match(brand,/readyTitle:'The city is ready'/);
});

test('appearance restores a saved pressed choice and explains the unchosen state without bypassing its gate', () => {
  const source = read('js/ui/appearance.js');
  assert.match(source, /valid\(saved\?\.gender\)[^\n]*chosen = true/);
  assert.match(source, /aria-pressed', String\(chosen && b\.dataset\.gender === gender\)/);
  assert.match(source, /Chọn một nhân vật để vào phố/);
  assert.match(source, /Choose a character to enter the city/);
  assert.match(source, /hint\.hidden\s*=\s*chosen/);
  assert.match(source, /ensureChosen\(resume\)[\s\S]*if \(chosen\) return true;[\s\S]*return false/);
});

test('touch coach copy wraps within two readable lines and retains a 44px close target', () => {
  const css = read('css/ui3/touch-fit.css');
  assert.match(css, /\.coach-copy/);assert.match(css, /#resident-coach p/);
  assert.match(css, /-webkit-line-clamp:\s*2/);
  assert.match(css, /white-space:\s*normal/);
  assert.match(css, /font-size:\s*14px/);
  assert.match(css, /height:\s*auto/);
  assert.match(css, /min-height:\s*44px/);
  assert.match(css, /width:\s*44px;\s*height:\s*44px/);
});

test('touch-fit loads immediately after lean-hud with the same deferred stylesheet contract', () => {
  assert.match(read('index.html'), /<link rel="stylesheet" href="css\/lean-hud\.css" data-game-css disabled>\s*<link rel="stylesheet" href="css\/ui3\/touch-fit\.css" data-game-css disabled>/);
});

test('every J11 CSS rule excludes the desktop HUD', () => {
  const files=['css/map2.css','css/phone.css','css/phone-quests.css','css/ui3/act-hobby.css','css/ui3/apps4.css','css/ui3/outgame.css','css/ui3/touch-fit.css'];
  for(const file of files){
    const css=(file.endsWith('touch-fit.css')?read(file):section(file)).replace(/\/\*[\s\S]*?\*\//g,'');
    assert.ok(css.length,file+' must contain the portrait fix');
    assert.doesNotMatch(css,/body\.hud-pc/,file);
    for(const match of css.matchAll(/([^{}]+)\{/g)){
      const selector=match[1].trim();if(selector.startsWith('@'))continue;
      assert.ok(selector.includes(portrait)||selector.includes('body.touch:not(.touch-pc)'),`${file}: ${selector}`);
    }
  }
});

test('F2: map labels stay click-through and rounded controls have no fit-only overlays', () => {
  const walk = dir => fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(dir+'/'+e.name):e.name.endsWith('.css')?[dir+'/'+e.name]:[]);
  for (const file of walk('css')) {
    for (const [,selector,body] of read(file).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (selector.includes('.map2-label')) assert.doesNotMatch(body,/pointer-events:\s*auto/,file);
      if (selector.includes('::before') && /phoneNotice|hobby-primary|a4-theme-choices|appearanceChoice|lean-coach-close|resident\.later|map2Filters/.test(selector))
        assert.doesNotMatch(body,/inset:\s*0(?:[;}\s]|$)/,file);
    }
  }
  assert.match(read('css/map2.css'),/#map2Labels\s*\{[^}]*pointer-events:none/);
});

test('F3: touch coach occupies the top band with room for the left HUD and minimap', () => {
  const css=read('css/ui3/touch-fit.css');
  assert.match(css,/top:calc\(max\(env\(safe-area-inset-top\),12px\) \+ 46px\)!important;bottom:auto!important/);
  assert.match(css,/left:64px!important;right:76px!important;width:auto!important/);
  assert.doesNotMatch(css,/bottom:max|top:auto/);
});

test('F3: awake HUD parks the coach pill below the expanded objective card', () => {
  const css=read('css/ui3/touch-fit.css');
  assert.match(css,/:has\(#hud:not\(\.lean-idle\)\)[^{]*\{\s*top:calc\(var\(--lean-top\) \+ 104px\)!important/);
  assert.match(css,/#hud-objective\.lean-near-turn/);
});

test('F4: only keyboard hints append a nonbreaking key suffix', () => {
  assert.match(read('js/coach/index.js'),/key&&!isTouch\(\)\?`\u00a0·\u00a0\$\{key\}`:''/);
});

test('ACT1: portrait coach has one fixed safe position across idle and awake HUD',()=>{
  const css=read('css/ui3/touch-fit.css').replace(/\/\*[\s\S]*?\*\//g,'');
  const positions=[...css.matchAll(/top:([^;]+)!important/g)].map(m=>m[1]);
  assert.deepEqual(positions,['calc(var(--lean-top) + 104px)']);
  assert.doesNotMatch(css,/transition:\s*top/);
  assert.doesNotMatch(css,/:has\(#hud:not\(\.lean-idle\)\)/);
});

test('F7: fishing bag occupies a full-width disclosure below the gear', () => {
  const css=section('css/ui3/act-hobby.css');
  assert.match(css,/\.hobby-fish-grid>\.hobby-sidebar\{flex-direction:column;gap:var\(--space-2\)/);
  assert.match(css,/\.hobby-sidebar>details\{width:100%\}/);
  assert.match(css,/\.hobby-bag summary\{min-height:44px[;}]/);
  assert.doesNotMatch(css,/\.hobby-gear\{flex:2/);
  assert.match(css,/\.act-hobby:has\(\.hobby-fish-grid\)\{height:min\(600px/);
  assert.match(css,/\.hobby-bag summary::after[^}]*border-right:2px solid currentColor/);
});

test('F8: half-sheet quest hero has 56px of image and an inset badge', () => {
  const css=section('css/phone-quests.css');
  assert.match(css,/data-detent=half[^}]*\.u3-tour-banner\{height:56px\}/);
  assert.match(css,/data-detent=half[^}]*\.u3-tour-badge\{top:var\(--space-2\)\}/);
});

test('F9: half-sheet scroll cue is a 32px soft fade', () => {
  assert.match(section('css/phone.css'),/phoneTrayFooter::before[^}]*top:-32px;height:var\(--space-8\);background:linear-gradient\(color-mix\(in srgb,var\(--bg\) 0%,transparent\),var\(--bg\)\)/);
});
