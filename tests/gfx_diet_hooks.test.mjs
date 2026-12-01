import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const world=fs.readFileSync(new URL('../js/world.js',import.meta.url),'utf8');
test('world has one guarded build hook after far-hide and before freezing matrices',()=>{
  assert.equal((world.match(/from ['"]\.\/gfx\/diet\/index\.js['"]/g)||[]).length,1);
  assert.equal((world.match(/\bapplyDiet\(/g)||[]).length,1);
  assert.match(world,/if \(dietOn\(\)\) applyDiet\(\{/);
  const begin=world.indexOf('world.freezeStatic ='),call=world.indexOf('if (dietOn()) applyDiet(');
  assert.ok(call>begin);assert.ok(call>world.indexOf("console.log('[world] ẩn xa",begin));
  assert.ok(call<world.indexOf('o.matrixAutoUpdate = false',begin));
});
test('tick has a once-evaluated const guard, ahead of the old 500 ms throttle',()=>{
  assert.equal((world.match(/\bdietTick\(/g)||[]).length,1);
  assert.equal((world.match(/const _diet = dietOn\(\)/g)||[]).length,1);
  assert.match(world,/if \(_diet\) dietTick\(px, pz, now\);/);
  const tick=world.indexOf('if (_diet) dietTick('),fn=world.indexOf('world.updateFarHide =');
  assert.ok(world.indexOf('const _diet = dietOn()')<fn&&tick>fn);
  assert.ok(tick<world.indexOf('if (now - _farHideAt < 500) return;'));
});
