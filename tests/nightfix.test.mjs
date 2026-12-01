import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import './net/register.mjs';
import {captureFacade, classificationPort} from './helpers/nightfix_shader.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));

for (const unlit of [false, true]) for (const cityx of [false, true]) for (const webgl2 of [false, true]) {
  // CITYX's existing surface shader requires textureGrad / WebGL2.
  if (cityx && !webgl2) continue;
  test(`night facade contract: cityx=${cityx}, webgl2=${webgl2}, unlit=${unlit}`, async () => {
    const captured = await captureFacade(root, cityx, webgl2, unlit);
    const {shader, expanded, MOD: M, GROUND_H, SIGN_Y, SHUTTER_FOOT_GAP} = captured;
    const port = classificationPort(shader, captured);
    const sign = SIGN_Y[0] / GROUND_H, gap = SHUTTER_FOOT_GAP / GROUND_H;
    const uniform = shader.indexOf('uniform vec3 emissive;');
    assert.ok(uniform >= 0 && uniform < shader.indexOf('#include <map_pars_fragment>'));
    assert.ok(expanded.indexOf('uniform vec3 emissive;') < expanded.indexOf('vec4 fabSample('));
    if (unlit) assert.match(expanded, /#define HP_UNLIT_K/);
    assert.match(captured.cacheKey, /_nightfix2/);
    if (process.env.NIGHTFIX_TIER_CHILD) assert.ok(captured.cacheKey.includes(`_${Number(process.env.HP_TIER) <= 1 ? 1024 : 2048}_nightfix2`));
    const detail = ['D_RAIL', 'D_DOOR'].map(k => `abs(m - ${M[k]}.0) < 0.5`).join(' || ');
    assert.ok(shader.includes(` || ((${detail}) && emissive.r > 0.0)`), 'only detail glass fetches are gated by night');
    const gate = `lit *= (isG < 0.5 ? 1.0 : abs(m - ${M.G_WARE}.0) < 0.5 ? 0.0 : abs(m - ${M.G_SHUT0}.0) < 0.5 ? step(${SIGN_Y[0].toFixed(2)} / ${GROUND_H.toFixed(2)}, f.y) : abs(m - ${M.G_SHUT1}.0) < 0.5 ? 1.0 - step(${SHUTTER_FOOT_GAP.toFixed(2)} / ${GROUND_H.toFixed(2)}, f.y) + step(${SIGN_Y[0].toFixed(2)} / ${GROUND_H.toFixed(2)}, f.y) : 1.0);`;
    assert.equal(shader.split(gate).length - 1, 1, 'core gate occurs exactly once, including the CITYX clone');
    const begin = shader.indexOf('float lit = step(litP, h21(vec2(seed * 31.7 + cellKey, 4.1)));');
    const end = shader.indexOf('fabGlow += nightGlass * lit * roomC * (0.18 + tx.rgb * 1.1) + isG * (kW / sum) * lit * (tx.rgb * 0.9 + warm * 0.06);');
    assert.ok(begin >= 0 && shader.indexOf(gate) > begin && end > shader.indexOf(gate), 'gate precedes both emission terms');
    const reflection = shader.indexOf('fabRefl = vec3(0.50, 0.62, 0.78) * glassK * (gW / sum);');
    assert.ok(reflection >= 0 && reflection < begin, 'the unchanged day reflection precedes the night-only mask');
    assert.match(shader, /totalEmissiveRadiance = fabGlow \* emissive\.r \+ fabDay/);
    for (const name of ['D_RAIL', 'D_DOOR']) {
      const m = M[name]; assert.equal(port.samples(m), true);
      assert.equal(port.samples(m, 0), false, 'detail membership is unused by day');
      assert.equal(port.samples(m, .001), true, 'dusk retains the original fetch');
      assert.equal(port.decodes(m), false, 'retain original daytime detail weights');
      assert.equal(port.nightGlass(m, 0, 1), 0, 'WALL/KEEP interpolation never emits');
      assert.equal(port.nightGlass(m, 1, 1), 1, 'real door glass stays lit');
    }
    for (const [name, id] of Object.entries(M)) {
      if (name.startsWith('U_') || cityx && name.startsWith('S_')) {
        assert.equal(port.samples(id), true, name);
        assert.equal(port.samples(id, 0), true, `${name} fetch remains unconditional by day`); assert.equal(port.decodes(id), true, name);
      }
      for (const y of [.1, gap - 1e-6, gap, .5, sign - 1e-6, sign, .9]) {
        const expected = name === 'G_WARE' ? 0 : name === 'G_SHUT0' ? +(y >= sign) : name === 'G_SHUT1' ? +(y < gap || y >= sign) : 1;
        assert.equal(port.lit(id, 1, y), expected, `${name} ground ${y}`);
        assert.equal(port.lit(id, 0, y), 1, `${name} upper`);
        assert.equal(port.lit(id, 1, y, 0), 0, 'unlit seeds stay unlit');
      }
    }
  });
}

if (!process.env.NIGHTFIX_TIER_CHILD) for (const tier of [0, 1, 2, 3]) {
  test(`generated facade contracts at TIER ${tier}`, () => {
    const env = {...process.env, HP_TIER: String(tier), NIGHTFIX_TIER_CHILD: '1'};
    delete env.NODE_TEST_CONTEXT;
    const output = execFileSync(process.execPath, ['--test', '--test-reporter=tap', fileURLToPath(import.meta.url)], {env, encoding: 'utf8'});
    assert.match(output, /# pass 6\b/);
    assert.match(output, /# fail 0\b/);
  });
}
