import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { hudLayout } from '../js/ui/hud-layout.js';
import { leanPreferences, leanLayoutPreferences, leanState } from '../js/ui/lean-hud-state.js';
import { shouldShowExperienceSign, worldWaypoint } from '../js/discover_actions.js';

function env({ width, height, touch = false, coarse = false, fine = true }) {
  const win = {
    innerWidth: width,
    innerHeight: height,
    matchMedia(query) {
      return { matches: query === '(pointer: coarse)' ? coarse : query === '(pointer: fine)' ? fine : false };
    },
  };
  const nav = { maxTouchPoints: touch ? 5 : 0 };
  return hudLayout({ window: win, navigator: nav, document: { documentElement: { clientWidth: width, clientHeight: height } } });
}

test('layout classifier separates phone, tablet, PC, and touch laptops', () => {
  assert.equal(env({ width: 390, height: 844, touch: true, coarse: true, fine: false }).kind, 'phone');
  assert.equal(env({ width: 1180, height: 820, touch: true, coarse: true, fine: false }).kind, 'tablet');
  assert.equal(env({ width: 820, height: 1180, touch: true, coarse: true, fine: false }).kind, 'tablet');
  assert.equal(env({ width: 599, height: 1000, touch: true, coarse: true, fine: false }).kind, 'phone');
  assert.equal(env({ width: 600, height: 1000, touch: true, coarse: true, fine: false }).kind, 'tablet');
  assert.equal(env({ width: 1000, height: 600, touch: true, coarse: true, fine: false }).kind, 'tablet');
  assert.equal(env({ width: 600, height: 1000, touch: true, coarse: false, fine: true }).kind, 'pc');
  assert.equal(env({ width: 600, height: 1000, touch: false, coarse: true, fine: false }).kind, 'pc');
  const laptop = env({ width: 1366, height: 768, touch: true, coarse: false, fine: true });
  assert.equal(laptop.kind, 'pc');
  assert.equal(laptop.tablet, false);
  assert.equal(env({ width: 1280, height: 720 }).kind, 'pc');
});

test('permanent element budgets match the approved PC and tablet states', () => {
  const prefs = leanPreferences();
  assert.equal(leanState(prefs, { layout: 'pc', mounted: false }).permanentCount, 4);
  assert.equal(leanState(prefs, { layout: 'pc', mounted: true }).permanentCount, 5);
  assert.equal(leanState(prefs, { layout: 'tablet', mounted: false }).permanentCount, 7);
  assert.equal(leanState(prefs, { layout: 'tablet', mounted: true }).permanentCount, 6);
  assert.equal(leanState(prefs, { layout: 'pc', mounted: false, guidance: true }).permanentCount, 4, 'guidance is the fourth walking slot');
});

test('approved PC key map is discoverable and does not reuse V for the wheel', () => {
  const pc = fs.readFileSync('js/ui/hud-pc.js', 'utf8');
  const wheel = fs.readFileSync('js/ui/wheel.js', 'utf8');
  const voice = fs.readFileSync('js/ui/voice.js', 'utf8');
  const input = fs.readFileSync('js/input.js', 'utf8');
  assert.match(pc, /KeyB/); // wardrobe phone app
  assert.match(pc, /KeyG/); // quick phrase wheel
  assert.match(pc, /KeyM/); // map
  assert.doesNotMatch(wheel, /KeyV/);
  assert.match(voice, /KeyV/); // hold-to-talk remains V
  assert.match(input, /e\.code === 'Enter'/); // Enter follows E for interact
  assert.match(fs.readFileSync('js/net/net.js', 'utf8'), /aria-keyshortcuts', 'T'/);
});

test('PC fade and mic exceptions are represented in the lean state and CSS', () => {
  const prefs = leanPreferences();
  const idle = leanState(prefs, { layout: 'pc', idle: true });
  assert.deepEqual([idle.iconOpacity, idle.mapOpacity, idle.heroOpacity], [.4, .6, .6]);
  const awake = leanState(prefs, { layout: 'pc', idle: false });
  assert.deepEqual([awake.iconOpacity, awake.mapOpacity, awake.heroOpacity], [1, 1, 1]);
  const css = fs.readFileSync('css/lean-hud.css', 'utf8');
  assert.match(css, /#hud \.mic-live > \.hud-toggle[^\{]*\{[^}]*opacity: 1 !important/s);
  assert.match(css, /#hud \.u3-pc-speed-limit\[hidden\][^\{]*\{[^}]*display: none !important/s);
  assert.match(css, /#map2Turn \{ display: none !important; \}/);
});

test('engine readiness is console-only and the old player-facing toast is gone', () => {
  const assets = fs.readFileSync('js/assets.js', 'utf8');
  assert.doesNotMatch(assets, /toastFn\([^\n]*sẵn sàng/);
  assert.match(assets, /console\.info\('\[assets\] ready'/);
});

test('the world marker implementation resolves the tracked destination before its fallback', () => {
  const world = fs.readFileSync('js/coach/world.js', 'utf8');
  assert.match(world, /getMapInfo\?\.\(\)\.destination/);
  assert.match(world, /tracked=info\?\.destination/);
});

test('the visible experience-sign producer yields to a tracked quest destination', () => {
  assert.equal(shouldShowExperienceSign({ distance: 12, shown: 0 }), true);
  assert.equal(shouldShowExperienceSign({ distance: 21 }), false);
  assert.equal(shouldShowExperienceSign({ distance: 12, hasDestination: true }), false);
  assert.equal(shouldShowExperienceSign({ distance: 12, phoneOpen: true }), false);
  const quest={x:10,z:12,label:'Quest'},route={x:90,z:33,label:'Route'};
  assert.equal(worldWaypoint(null,quest),quest);
  assert.equal(worldWaypoint(route,quest),route);
  assert.equal(worldWaypoint(null,null),null);
  const discover = fs.readFileSync('js/discover.js', 'utf8');
  assert.match(discover, /worldWaypoint\(getMapInfo\(\)\.destination,game\.hudObjectiveTarget\)/);
  assert.match(discover, /shouldShowExperienceLabel\(\{enabled:options\.signs,hasDestination:!!target/);
});

test('touch laptop controls can be hidden without changing its PC layout', () => {
  const input = fs.readFileSync('js/input.js', 'utf8');
  assert.match(input, /hudLayout\(\)\.kind !== 'pc'/);
  assert.match(input, /classList\.remove\('touch'\)/);
  assert.match(input, /pointerdown', hideTouchUIOnPCInput/);
});

test('collapse choices are isolated by device; legacy phone preferences and shared accessibility survive',()=>{
  const saved=leanPreferences({mapCollapsed:true,noFade:true,seen:['btnJumpT'],layouts:{pc:{guidanceCollapsed:true},tablet:{statusCollapsed:true}}});
  assert.equal(leanLayoutPreferences(saved,'phone').mapCollapsed,true);
  assert.equal(leanLayoutPreferences(saved,'pc').mapCollapsed,false);
  assert.equal(leanLayoutPreferences(saved,'pc').guidanceCollapsed,true);
  assert.equal(leanLayoutPreferences(saved,'tablet').statusCollapsed,true);
  assert.equal(leanLayoutPreferences(saved,'tablet').noFade,true);
  assert.deepEqual(leanLayoutPreferences(saved,'tablet').seen,['btnJumpT']);
});

test('landmark labels yield to cached HUD rectangles without reading DOM during projection',async()=>{
  const THREE=await import('../lib/three.module.js'),{updateLandmarkLabels}=await import('../js/landmarks.js');
  const camera=new THREE.PerspectiveCamera(60,1280/720,.1,1000);camera.position.set(0,0,10);camera.lookAt(0,0,0);camera.updateMatrixWorld();
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial());sprite.position.set(0,0,0);
  updateLandmarkLabels([{sprite}],camera,{x:100,z:100},720);assert.equal(sprite.visible,true);
  updateLandmarkLabels([{sprite}],camera,{x:100,z:100},720,[{left:620,right:660,top:330,bottom:390}]);assert.equal(sprite.visible,false);
  updateLandmarkLabels([{sprite}],camera,{x:100,z:100},720,[{left:0,right:100,top:0,bottom:100}]);assert.equal(sprite.visible,true);
});
