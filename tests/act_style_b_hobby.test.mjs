import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const life2=fs.readFileSync(new URL('../js/life2.js',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../css/ui3/act-hobby.css',import.meta.url),'utf8');

test('hobby activities use the UI3 overlay surface and token-only styling',()=>{
  assert.match(life2,/css\/ui3\/act-hobby\.css/);
  for(const className of ['hobby-fishing-field','hobby-kite-field','hobby-stamps','hobby-primary'])assert.match(life2,new RegExp(className));
  assert.doesNotMatch(css,/#[0-9a-f]{3,8}/i,'new hobby CSS must consume generated tokens');
  assert.match(css,/--radius-(?:card|tile|pill)/);
  assert.match(css,/prefers-reduced-motion/);
});

test('fishing, kite and check-in retain authoritative state and immediate controls',()=>{
  for(const marker of ["command('cast'","command('reel'","command('buy'","command('sell'","command('stamp'","action:'kite_stop'",'castPhase','kiteWeatherOk'])assert.match(life2,new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
  assert.match(life2,/e\.onpointerdown=/);
  assert.match(life2,/life\.fish\.cast/);
  assert.match(life2,/life\.kite\.fly/);
  assert.match(life2,/life\.checkin/);
  assert.doesNotMatch(life2,/4\/12|Bán hôm nay 2\/10|Cá trắm · 1,8 kg/,'sample-only design values must not be invented in the live view');
});
