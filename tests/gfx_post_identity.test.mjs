import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { SceneAOPass } from '../js/post.js';
import { createRTPool } from '../js/gfx/rtpool.js';
import { Scene, PerspectiveCamera } from 'three';

test('SceneAOPass without dynres pins the base fragment sources and uniform keys', () => {
  const p=new SceneAOPass(new Scene(),new PerspectiveCamera());
  // Measured on flattened noibo fb94130 before any post.js edit.
  // aoMat re-pinned 15/11/2026 (hotfix rel1 screen-edges): AO_FS now snaps its half-res centre to a full-res depth
  // texel centre (was 573724fe…, see tests/gfx_ao_texel_tie.test.mjs) and keeps only ASCII comments inside the GLSL
  // literal (Vietnamese notes moved above AO_FS for the i18n ratchet); the other three sources are unchanged.
  const rows={
    aoMat:['bc0498d103e5643ddc4adb8f4ad000a542d1b74acdfafa92600b25873c1833dd',['tDepth','uFullTexel','uProjInv','uProjScale','uIsOrtho','uRadius','uBias','uBiasZ','uIntensity','uMaxPx']],
    blurMat:['fe711673d7e257799f8d6c4b3cba1deeea4265c2ba64dfa02d5a4b685f0389e9',['tAO','uTexel','uShift']],
    compMat:['7134129271cd18ca7b8f35a9b076998075d12417b6d485661d5e08565359ff12',['tColor','tAO','tDepth','uHalfTexel','uFullTexel','uProjInv','uStrength','uFadeStart','uFadeEnd','uDebug']],
    copyMat:['1a9c10b06edf975f2cb7f51803509e7af50b644c7ec9127bbba27dcf7984bac0',['tColor']],
  };
  for(const [name,[sha,keys]] of Object.entries(rows)){
    assert.equal(createHash('sha256').update(p[name].fragmentShader).digest('hex'),sha);
    assert.equal(createHash('sha256').update(p[name].vertexShader).digest('hex'),'75a5deb697457360e43d67d799aa99ce348725f6fa65c7bddb8137094b32142c');
    assert.deepEqual(Object.keys(p[name].uniforms),keys);
  }
});
test('dynres is explicitly opt-in and uses separate shader strings/uniforms', () => {
  const base=new SceneAOPass(new Scene(),new PerspectiveCamera());
  const opt=new SceneAOPass(new Scene(),new PerspectiveCamera(),{dynres:createRTPool({maxRenderMP:.9})});
  for(const k of ['aoMat','blurMat','compMat','copyMat']){assert.notEqual(opt[k].fragmentShader,base[k].fragmentShader);assert.ok(opt[k].uniforms.uUvScale);}
});
