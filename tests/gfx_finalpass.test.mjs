import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createFinalPass2, finalVariants } from '../js/gfx/finalpass.js';
import { installToneMapping } from '../js/post.js';
import { ShaderChunk } from 'three';
import { deltaE2000, compareRuns } from '../tools/qa/gfx/x0d_compare.mjs';

test('one final pass per profile: AA and LUT variants, renderer tone chunk, uniform sharpen', () => {
  installToneMapping({});
  assert.match(ShaderChunk.tonemapping_pars_fragment,/ACESFilmicToneMapping\( color \)/);
  for(const profile of ['T3','T2','T2M','T1','T0']) {
    const variants=finalVariants(profile);assert.equal(variants.length,profile==='T3'||profile==='T2'?4:2);
    const p=createFinalPass2({profile});assert.equal(p.isPass,true);
    assert.match(p.material.fragmentShader,/#include <tonemapping_pars_fragment>/);
    assert.match(p.material.fragmentShader,/sampler3D/);assert.match(p.material.fragmentShader,/uSourceTexel/);
    assert.doesNotMatch(p.material.fragmentShader,/vec3 CustomToneMapping\s*\(/);
    const code=p.material.fragmentShader,defines={...p.material.defines};p.setSharpen(.2);
    assert.equal(p.material.fragmentShader,code);assert.deepEqual(p.material.defines,defines);
    assert.equal(p.material.uniforms.uSharpen.value,.2);p.dispose();
  }
});
test('new render core sources are self contained and have no network interfaces or forbidden source references', () => {
  for(const name of ['index','flags','profile','microbench','governor','dynres','rtpool','finalpass','lut','lut_data','warmup']) {
    const s=readFileSync(`js/gfx/${name}.js`,'utf8');assert.doesNotMatch(s,/\bfetch\s*\(|XMLHttpRequest|WebSocket|Google|Street View|audit\//);
  }
});

test('capture comparator implements CIEDE2000 with pinned Lab reference pairs', () => {
  for(const [a,b,want] of [[[50,2.6772,-79.7751],[50,0,-82.7485],2.0425],[[50,3.1571,-77.2803],[50,0,-82.7485],2.8615],[[50,0,0],[50,0,0],0]]) {
    assert.ok(Math.abs(deltaE2000(a,b)-want)<.0001);
    assert.ok(Math.abs(deltaE2000(b,a)-want)<.0001);
  }
});
test('identity comparison uses both measured A/A floors and still rejects larger differences', () => {
  const dir=mkdtempSync(join(tmpdir(),'x0d-identity-'));
  try{
    for(const [side,value] of [['a',128],['b',129]]){
      const folder=join(dir,side);mkdirSync(folder);
      writeFileSync(join(folder,'pixel.gz'),gzipSync(Buffer.from([value,128,128,255])));
      writeFileSync(join(folder,'summary.json'),JSON.stringify({aa:{diffPixels:side==='a'?0:1,maxDelta:side==='a'?0:1,meanAbs:side==='a'?0:1/3,p95:1},
        programsAfterStart:side==='a'?[{sha256:'same'}]:[{sha256:'same'},{sha256:'same'}],shots:[{id:'test',kind:'day',raw:'pixel.gz',width:1,height:1}]}));
    }
    assert.equal(compareRuns(join(dir,'a'),join(dir,'b')).pass,true);
    writeFileSync(join(dir,'b','pixel.gz'),gzipSync(Buffer.from([130,128,128,255])));
    assert.equal(compareRuns(join(dir,'a'),join(dir,'b')).pass,false);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
