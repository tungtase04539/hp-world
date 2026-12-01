await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const fs = await import('node:fs');
const { execFileSync } = await import('node:child_process');
const THREE = await import('../lib/three.module.js');
const { numericRig, pinnedAsset } = await import('../tools/npc/extract_n1_idle.mjs');
const { rigFromNumeric } = await import('../tools/npc/meshy_idle.mjs');
const current = await import('../js/npc_idle_variant.js');
// Raw idle_b carrier FK, sampled before the loop blend; no retarget helper produced this oracle.
const carrier = {
  "sourceSha256": "1c916331155785594f8fc73a5535afc98d7ed98cb05a0f32225125cdd7ba55e0",
  "description": "Independent raw idle_b carrier FK: upper-arm/forearm angles from world down, before the loop blend. Degrees.",
  "samples": [
    {
      "variant": "M1",
      "rig": "carrier",
      "time": 0,
      "Left": {
        "upper": 14.768330659086878,
        "forearm": 17.515712780677987
      },
      "Right": {
        "upper": 11.383481299105364,
        "forearm": 16.91087306325676
      }
    },
    {
      "variant": "M1",
      "rig": "carrier",
      "time": 0.4,
      "Left": {
        "upper": 12.226880127264927,
        "forearm": 16.76453303278405
      },
      "Right": {
        "upper": 11.842188307859029,
        "forearm": 17.728863270815303
      }
    },
    {
      "variant": "M1",
      "rig": "carrier",
      "time": 0.8,
      "Left": {
        "upper": 13.135708826583489,
        "forearm": 15.611901598360722
      },
      "Right": {
        "upper": 12.580424296225365,
        "forearm": 19.6532887871972
      }
    },
    {
      "variant": "M1",
      "rig": "carrier",
      "time": 1.2,
      "Left": {
        "upper": 16.81034684971039,
        "forearm": 16.72383947702866
      },
      "Right": {
        "upper": 12.285030306377678,
        "forearm": 20.155124035573678
      }
    },
    {
      "variant": "M2",
      "rig": "carrier",
      "time": 0,
      "Left": {
        "upper": 15.277595998592574,
        "forearm": 13.088444636351966
      },
      "Right": {
        "upper": 13.207760604699699,
        "forearm": 10.73493363343961
      }
    },
    {
      "variant": "M2",
      "rig": "carrier",
      "time": 1.5,
      "Left": {
        "upper": 16.075585079843773,
        "forearm": 13.95297435622312
      },
      "Right": {
        "upper": 16.97171882038281,
        "forearm": 11.169064175244046
      }
    },
    {
      "variant": "M2",
      "rig": "carrier",
      "time": 3,
      "Left": {
        "upper": 14.82199468375275,
        "forearm": 12.824301705477193
      },
      "Right": {
        "upper": 13.192250326652877,
        "forearm": 11.066760550319618
      }
    },
    {
      "variant": "M2",
      "rig": "carrier",
      "time": 4.5,
      "Left": {
        "upper": 17.892452612267114,
        "forearm": 14.640427373248984
      },
      "Right": {
        "upper": 16.360001599434433,
        "forearm": 10.373324305934938
      }
    }
  ]
};
const BASE = '00baed9b88d69f541abf23464b90cc874381d3b1';
const baseApis = new Map(), rows = [];
async function prepare(g, variant) {
  if (process.env.NPCIDLE3F_BASE !== '1') return current.prepareMaleIdle(g, variant);
  // Exercise the exact dispatch rest-delta function with the proposed source
  // motion. The original local tracks are retained in each new JSON; dispatch
  // ignores armWorld. No C3 layer is applied to the resulting captured clip.
  if (!baseApis.has(variant)) {
    const source = execFileSync('git', ['show', `${BASE}:js/npc_idle_variant.js`],
      { encoding: 'utf8', timeout: 30000, maxBuffer: 1024 * 1024 });
    const input = JSON.parse(fs.readFileSync(new URL(`../content/npc4/idle_male_${variant.toLowerCase()}.json`, import.meta.url)));
    // Dispatch accepts rotation-only inputs. A position track interpreted as
    // a quaternion has stride 3 and cannot be passed to its quaternion mixer.
    input.tracks = input.tracks.filter(t => t.path === 'rotation');
    const inputUrl = 'data:application/json;base64,' + Buffer.from(JSON.stringify(input)).toString('base64');
    baseApis.set(variant, import('data:text/javascript;base64,' + Buffer.from(source.replaceAll(
      "'../content/npc4/idle_n1.json'", JSON.stringify(inputUrl))).toString('base64')));
  }
  return (await baseApis.get(variant)).prepareMaleIdle(g, 'C3');
}
for (const variant of ['M1', 'M2']) for (const folder of ['assets', 'assets_lite'])
  for (const body of ['npc4_P3_l0_f1.glb', 'n2/nq_hs_male.glb']) {
    const file = `${folder}/${body}`;
    test(`NPCIDLE3F ${variant} ${file}: both arm chains match raw carrier world angles`, async () => {
      const g = rigFromNumeric(await numericRig(pinnedAsset(file)));
      if (body.startsWith('npc4_P3')) g.scene.scale.x = .93;
      const before = []; g.scene.traverse(b => { if (b.isBone) before.push([b, b.quaternion.clone(), b.position.clone()]); });
      await prepare(g, variant);
      for (const [b, q, p] of before) { assert.ok(b.quaternion.equals(q)); assert.ok(b.position.equals(p)); }
      const mixer = new THREE.AnimationMixer(g.scene); mixer.clipAction(g.maleIdleClip).play();
      const p = name => g.scene.getObjectByName(name).getWorldPosition(new THREE.Vector3());
      const down = new THREE.Vector3(0, -1, 0);
      for (const source of carrier.samples.filter(r => r.variant === variant)) {
        mixer.setTime(source.time); g.scene.updateMatrixWorld(true);
        const row = { variant, file, time: source.time };
        for (const side of ['Left', 'Right']) {
          const upper = THREE.MathUtils.radToDeg(p(side + 'ForeArm').sub(p(side + 'Arm')).angleTo(down));
          const forearm = THREE.MathUtils.radToDeg(p(side + 'Hand').sub(p(side + 'ForeArm')).angleTo(down));
          row[side] = { upper, forearm };
          for (const [part, value] of Object.entries(row[side])) assert.ok(Math.abs(value - source[side][part]) <= 2,
            `${side} ${part} at ${source.time}s: target ${value}, carrier ${source[side][part]}`);
        }
        rows.push(row);
      }
      mixer.stopAllAction(); mixer.uncacheRoot(g.scene);
    });
  }
test.after(() => { if (process.env.NPCIDLE3F_ARMS) fs.writeFileSync(process.env.NPCIDLE3F_ARMS, JSON.stringify(rows, null, 2) + '\n'); });
