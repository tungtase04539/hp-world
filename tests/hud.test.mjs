import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {preferences, folded, GROUPS} from '../js/ui/hud-state.js';
import {compileRules,checkContent,releaseText,parseSignBaseline} from '../tools/build_pages.mjs';
test('portrait defaults keep menu, weather and chat compact, map independent',()=>{
  const p=preferences({},true);assert.equal(p.collapsed.right,true);assert.equal(p.collapsed.top,true);assert.equal(p.collapsed.bottom,true);assert.equal(p.collapsed.map,false);
});
test('walking folds automatic groups but preserves manually opened groups',()=>{
  const p=preferences();p.manual.left=true;
  assert.equal(folded(p,'left',true),false);assert.equal(folded(p,'map',true),true);
  p.collapsed.left=true;assert.equal(folded(p,'left',true),true);
});
test('corrupted or duplicate bindings recover to unique reserved keys',()=>{
  for(const value of [{keys:{left:'F2',right:'F2',map:'KeyW'}},{keys:{left:'F7',all:'F7'}},{collapsed:{map:'false'}}]){
    const p=preferences(value);assert.equal(new Set(Object.values(p.keys)).size,7);
    for(const k of Object.values(p.keys))assert.match(k,/^F(?:[1-9]|10)$/);
    for(const id of GROUPS)assert.equal(typeof p.collapsed[id],'boolean');
  }
});
test('ordinary SVG artwork never contains notification dot',()=>{
  for(const name of JSON.parse(fs.readFileSync('assets/uikit/icons.json','utf8')))
    assert.doesNotMatch(fs.readFileSync(`assets/uikit/icons/${name}.svg`,'utf8'),/cx="20" cy="4" r="1.5"/);
});
test('new HUD release content stays inside the explicit Pages policy',()=>{
  const rules=compileRules(JSON.parse(fs.readFileSync('tools/pages_manifest.json','utf8')));
  rules.signBaseline=parseSignBaseline(JSON.parse(fs.readFileSync('tools/pages_sign_baseline.json','utf8')));
  for(const file of ['index.html','js/main.js','js/ui.js','js/minigame.js','js/net/net.js','js/ui/account.js','js/ui/chat.js','js/dot3q.js','js/demo.js','js/map2/index.js','js/map2/render.js','js/ui/game-hud.js','js/ui/hud-state.js','css/game-ui.css','assets/uikit/avatars/male.svg','assets/uikit/avatars/female.svg']){
    const src=fs.readFileSync(file,'utf8'),release=releaseText(file,src);
    assert.deepEqual(checkContent(file,release.check,rules,src).errors,[],file);
  }
});
