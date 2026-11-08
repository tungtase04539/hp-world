import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {zoneOf} from '../js/ui/touchmath.js';
import {preferences, folded, GROUPS} from '../js/ui/hud-state.js';
import {compileRules,checkContent,releaseText,parseSignBaseline} from '../tools/build_pages.mjs';

// Execute the production collector without loading Three.js or input listeners.
const touchSource=fs.readFileSync('js/ui/touch.js','utf8');
const collectSource=touchSource.slice(touchSource.indexOf('function hudRects()'),touchSource.indexOf('// Chạm vào phần tử HUD?'));
function touchZone({blockedBy=null, id='questPanel', open=false, custom=false}={}) {
  const panel={id,classList:{contains:name=>name==='open' && open},
    closest:selectors=>blockedBy && selectors.split(', ').includes(blockedBy) ? {} : null,
    getBoundingClientRect:()=>({left:12,top:90,right:262,bottom:260,width:250,height:170})};
  const rects=vm.runInNewContext(collectSource+'; hudRects()',{
    HUD_IDS:custom?[]:[id],byId:()=>panel,document:{querySelectorAll:()=>custom?[panel]:[]},
  });
  return zoneOf(120,180,1024,768,rects);
}
test('visible HUD reserves touch space; manual and automatic folds release it immediately',()=>{
  assert.equal(touchZone(),'ui');
  for(const automatic of [false,true]) {
    const p=preferences();p.collapsed.left=!automatic;
    assert.equal(folded(p,'left',automatic),true);
    // The old nonzero rectangle survives both the fold and its CSS transition.
    assert.equal(touchZone({blockedBy:'.is-folded .hud-body'}),'joy');
  }
  assert.equal(touchZone(),'ui'); // reopening restores the reservation
});
test('hide-all and hidden/inert ancestors release built-in and data-hud rectangles',()=>{
  for(const custom of [false,true])
    for(const blockedBy of ['.hud-away .hud-group','.hidden','[hidden]','[inert]','[aria-hidden="true"]'])
      assert.equal(touchZone({custom,blockedBy}),'joy',`${custom}: ${blockedBy}`);
  assert.equal(touchZone({custom:true}),'ui');
  assert.equal(touchZone({id:'chatBox'}),'joy');
  assert.equal(touchZone({id:'chatBox',open:true}),'ui');
});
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
  const sprite=fs.readFileSync('assets/ui3/icons.svg','utf8');
  for(const {name} of JSON.parse(fs.readFileSync('assets/ui3/icons.json','utf8')).icons){
    const symbol=new RegExp(`<symbol id="u3-${name}"[^>]*>(.*?)<\\/symbol>`,'s').exec(sprite);
    assert.ok(symbol,name);assert.doesNotMatch(symbol[1],/cx="20" cy="4" r="1.5"/,name);
  }
});
test('HUD release policy accepts proven content and rejects unresolved network sinks',()=>{
  const rules=compileRules(JSON.parse(fs.readFileSync('tools/pages_manifest.json','utf8')));
  rules.signBaseline=parseSignBaseline(JSON.parse(fs.readFileSync('tools/pages_sign_baseline.json','utf8')));
  // NX17F: ui is injected into createNet; session calls, Promise callbacks and
  // translated/queued messages cross the local classifier boundary. Until their
  // sinks are proved, these exact refusals are required, not release exceptions.
  // All other files below must still have zero content-policy errors.
  const networkRefusals = [
    [605, 52, "Unresolved binding band"],
    [610, 40, "Unresolved binding band"],
    [724, 27, "Flow limit or cyclic binding"],
    [762, 28, "Flow limit or cyclic binding"],
    [764, 44, "Unsupported syntax AwaitExpression"],
    [1346, 103, "Dynamic concatenation in text flow"],
    [1395, 67, "Reassigned binding txt"],
    [1468, 17, "Unsupported call in text flow"],
    [1591, 19, "Unsupported call in text flow"],
    [1601, 85, "Unsupported call in text flow"],
    [1617, 113, "Unsupported call in text flow"],
    [1619, 98, "Unsupported call in text flow"],
    [605, 52, "Unresolved binding band"],
    [672, 5, "Flow limit or cyclic binding"],
    [750, 5, "Flow limit or cyclic binding"],
    [750, 5, "Unsupported syntax AwaitExpression"],
    [1183, 34, "Dynamic concatenation in text flow"],
    [1184, 36, "Reassigned binding txt"],
    [1185, 38, "Unsupported call in text flow"],
    [1185, 38, "Unsupported call in text flow"],
    [1185, 38, "Unsupported call in text flow"],
    [1185, 38, "Unsupported call in text flow"],
    [1388, 46, "Unsupported call in text flow"],
    [2158, 74, "Unsupported call in text flow"],
  ].map(([line,column,reason])=>`js/net/net.js:${line}:${column}: source-context: ${reason}`);
  for(const file of ['index.html','js/main.js','js/ui.js','js/minigame.js','js/net/net.js','js/ui/account.js','js/ui/chat.js','js/dot3q.js','js/demo.js','js/map2/index.js','js/map2/render.js','js/ui/game-hud.js','js/ui/hud-pc.js','js/ui/hud-state.js','css/game-ui.css','assets/uikit/avatars/male.svg','assets/uikit/avatars/female.svg']){
    const src=fs.readFileSync(file,'utf8'),release=releaseText(file,src);
    assert.deepEqual(checkContent(file,release.check,rules,src).errors,file==='js/net/net.js'?networkRefusals:[],file);
  }
});
