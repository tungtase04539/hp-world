import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {captureFacade, classificationPort} from '../tools/qa/nightfix_shader.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));

for (const cityx of [false, true]) for (const webgl2 of [false, true]) {
  // CITYX's existing surface shader requires textureGrad / WebGL2.
  if (cityx && !webgl2) continue;
  test(`night facade contract: cityx=${cityx}, webgl2=${webgl2}`, async () => {
    const {shader, MOD: M} = await captureFacade(root, cityx, webgl2);
    const port = classificationPort(shader);
    const gate = `lit *= (isG < 0.5 ? 1.0 : abs(m - ${M.G_WARE}.0) < 0.5 ? 0.0 : abs(m - ${M.G_SHUT0}.0) < 0.5 ? step(2.95 / 3.9, f.y) : abs(m - ${M.G_SHUT1}.0) < 0.5 ? 1.0 - step(0.6 / 3.9, f.y) + step(2.95 / 3.9, f.y) : 1.0);`;
    assert.equal(shader.split(gate).length - 1, 1, 'core gate occurs exactly once, including the CITYX clone');
    const begin = shader.indexOf('float lit = step(litP, h21(vec2(seed * 31.7 + cellKey, 4.1)));');
    const end = shader.indexOf('fabGlow += nightGlass * lit * roomC * (0.18 + tx.rgb * 1.1) + isG * (kW / sum) * lit * (tx.rgb * 0.9 + warm * 0.06);');
    assert.ok(begin >= 0 && shader.indexOf(gate) > begin && end > shader.indexOf(gate), 'gate precedes both emission terms');
    const reflection = shader.indexOf('fabRefl = vec3(0.50, 0.62, 0.78) * glassK * (gW / sum);');
    assert.ok(reflection >= 0 && reflection < begin, 'the unchanged day reflection precedes the night-only mask');
    assert.match(shader, /totalEmissiveRadiance = fabGlow \* emissive\.r \+ fabDay/);
    for (const name of ['D_RAIL', 'D_DOOR']) {
      const m = M[name]; assert.equal(port.samples(m), true);
      assert.equal(port.decodes(m), false, 'retain original daytime detail weights');
      assert.equal(port.nightGlass(m, 0, 1), 0, 'WALL/KEEP interpolation never emits');
      assert.equal(port.nightGlass(m, 1, 1), 1, 'real door glass stays lit');
    }
    for (const [name, id] of Object.entries(M)) {
      if (name.startsWith('U_') || cityx && name.startsWith('S_')) {
        assert.equal(port.samples(id), true, name); assert.equal(port.decodes(id), true, name);
      }
      for (const y of [.1, .6 / 3.9 - 1e-6, .6 / 3.9, .5, 2.95 / 3.9 - 1e-6, 2.95 / 3.9, .9]) {
        const expected = name === 'G_WARE' ? 0 : name === 'G_SHUT0' ? +(y >= 2.95 / 3.9) : name === 'G_SHUT1' ? +(y < .6 / 3.9 || y >= 2.95 / 3.9) : 1;
        assert.equal(port.lit(id, 1, y), expected, `${name} ground ${y}`);
        assert.equal(port.lit(id, 0, y), 1, `${name} upper`);
        assert.equal(port.lit(id, 1, y, 0), 0, 'unlit seeds stay unlit');
      }
    }
  });
}
