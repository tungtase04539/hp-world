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

test('portrait map chips fit all five complete touch targets without horizontal scrolling', () => {
  const css = section('css/map2.css');
  assert.ok(css.includes(portrait));
  assert.match(css, /#map2Filters\s*\{[^}]*display:grid[^}]*grid-template-columns:[^}]*overflow:visible/s);
  assert.match(css, /#map2Filters button\s*\{[^}]*min-width:0[^}]*white-space:normal/s);
  assert.match(css, /#map2Search\s*\{[^}]*height:44px/s);
});

test('label collision budget reserves actual portrait control rectangles outside the draw loop', () => {
  const source = read('js/map2/labels.js');
  assert.match(source, /ResizeObserver/);
  for (const id of ['map2Top','map2Filters','map2Actions','map2Sheet']) assert.ok(source.includes(id));
  assert.match(source, /phoneNative\[data-phone-layout=portrait\]/);
  const claim = source.slice(source.indexOf('claim(text'));
  assert.doesNotMatch(claim, /getBoundingClientRect|getComputedStyle/);
  assert.match(source, /boxes=.*portrait/i);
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

test('finish changes the translatable heading to ready in both languages', () => {
  const source = read('js/boot.js');
  const finish = source.slice(source.indexOf('function finish()'), source.indexOf('function armStart('));
  assert.match(finish, /dataset\.outCopy\s*=\s*'readyTitle'/);
  assert.match(finish, /onLangChange\(/);
  assert.match(finish, /Phố đã sẵn sàng/);
  assert.match(finish, /The city is ready/);
  const brand=read('js/brand.js');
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
