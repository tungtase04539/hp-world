import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { SceneAOPass } from '../js/post.js';
import { createRTPool } from '../js/gfx/rtpool.js';
const pins={
 aoMat:['71984c4d2d08812fb3d7132d62bfc36ca685dae707cd49e7dc6ac53f7158443a','tDepth,uBias,uBiasZ,uFullTexel,uIntensity,uIsOrtho,uMaxPx,uProjInv,uProjScale,uRadius'],
 blurMat:['d6ebdb45a9a0d6a6991ba98191688a54b596234f85c886209ba0fc525119fd3b','tAO,uShift,uTexel'],
 compMat:['2a49d236138685dbe01ad3241b68ada0cd9e5c0b82ed763f445fea4b908679cc','tAO,tColor,tDepth,uDebug,uFadeEnd,uFadeStart,uFullTexel,uHalfTexel,uProjInv,uStrength'],
 copyMat:['14a065532244b59ce34da795e5d1cadc4d7154091666f807641394ec6f60c6ad','tColor']
};
test('X0d absent dynres preserves pinned base shader bytes and uniform keys',()=>{
 const p=new SceneAOPass(null,null);for(const [key,[sha,keys]] of Object.entries(pins)){const m=p[key];assert.equal(createHash('sha256').update(m.vertexShader+'\n'+m.fragmentShader).digest('hex'),sha);assert.equal(Object.keys(m.uniforms).sort().join(','),keys);}
 p.setSize(640,360);assert.equal(p.sceneRT.width,640);assert.equal(p.aoRT.width,320);
});
test('X0d opt-in scaled shaders clamp the sampled subrect',()=>{
 const p=new SceneAOPass(null,null,{dynres:createRTPool({maxRenderMP:.9})});p.setSize(640,360);
 for(const name of ['aoMat','blurMat','compMat','copyMat']){assert.match(p[name].fragmentShader,/uUvScale/);assert.match(p[name].fragmentShader,/clamp/);}
});
