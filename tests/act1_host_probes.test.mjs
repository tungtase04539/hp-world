import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('ACT1 host opt-in keeps the box browser and asset remap conditional',()=>{
  const source=read('tests/j13cF_game.mjs');
  assert.match(source,/if\(!gpu&&tier>=2&&rel\.startsWith\('assets\/'\)\)/);
  assert.match(source,/if\(!gpu\)\{[\s\S]*?quality=lite&qa=1/);
  assert.match(source,/gpu\?\{\}:await import\(process\.env\.PW_PATH\|\|'\/usr\/local\/lib\/node_modules\/playwright-core\/index\.mjs'\)/);
  assert.match(source,/if\(gpu\)await hostGame\.close\(\);else await browser\.close\(\)/);
});
test('ACT1 before overlay covers every allowed camera, board and coach product path',()=>{
  const source=read('tools/qa/act1_serve.mjs'),match=source.match(/const overlay=(\/.*\/);/),pattern=Function('return '+match[1])();
  for(const file of ['js/hobby/kite_world.js','js/hobby/kite_camera.js','js/act3d/chess-pieces.js','js/act3d/chess-outline.js','css/ui3/touch-fit.css','css/ui3/board3d.css','js/ui3/board-directory.js'])assert.ok(pattern.test(file),file);
  for(const file of ['js/main.js','js/post.js','js/trees.js','assets/N1_Nam.glb','content/cityx/index.json'])assert.equal(pattern.test(file),false,file);
  assert.match(source,/port<18280\|\|port>18299/);
});
