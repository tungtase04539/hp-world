import assert from 'node:assert/strict';

// Inspect the owned migration and live installation, allowing unrelated world
// edits. Runtime collider/deck behaviour is exercised by the integration probes.
export function assertNhakenWorld(source,{strip=true}={}) {
  assert.ok(!/const\s*\[kx,\s*kz\]\s*=\s*LM\.nhaken/.test(source),'legacy pavilion block must be absent');
  assert.ok(!/addCollider\(kx,\s*kz,\s*5\.4\)/.test(source),'legacy pavilion collider must be absent');
  const hooks=[...source.matchAll(/\bawait\s+buildProcLandmarks\s*\(scene,\s*\{([^}]+)\}\)/g)];
  assert.equal(hooks.length,1,'exactly one procedural landmark hook');
  for(const dependency of ['world','groundHeightNoDeck','colliders','addCollider','lmSolid','lmSolids: _lmSolids','veg'])
    assert.ok(hooks[0][1].includes(dependency),'pavilion hook retains '+dependency);
  const garden=/const isKen\s*=\s*Math\.hypot\(cx0\s*-\s*LM\.nhaken\[0\],\s*cz0\s*-\s*LM\.nhaken\[1\]\)\s*<\s*20;([\s\S]*?)\/\/ lát đá/.exec(source);
  assert.ok(garden,'garden exclusion retains LM.nhaken anchor');
  assert.match(garden[1],/if\s*\(!isKen\)\s*heroBed\(/,'other gardens keep their centre bed');
  assert.ok(!/\baddCollider\s*\(/.test(garden[1]),'pavilion approach has no replacement garden disc');
  assert.equal((source.match(/\bbuildCentralStrip\s*\(scene,/g)||[]).length,strip?1:0,'strip hook occurs exactly once when installed');
}
