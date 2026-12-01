import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {gitHas} from './helpers/env_gate.mjs';
import * as THREE from 'three';
import {createPieceSet,geometriesForTier} from '../js/act3d/chess-pieces.js';
import {silhouetteFill} from './helpers/act1_silhouette.mjs';
function oldSource(file, expected) {
  const bytes=gunzipSync(readFileSync(new URL(`./fixtures/e10/b5304f07_${file}.gz`,import.meta.url)));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),expected,file);
  const text=bytes.toString('utf8'),spec=`b5304f07:js/act3d/${file}`;
  if(gitHas(spec))assert.equal(text,execFileSync('git',['show',spec],{encoding:'utf8'}),spec);
  return text;
}
const before=oldSource('chess-pieces.js','35201408694d5a94c19aff7c98401d156df0d1a692de9e46e464d39229193c2c').replace("'./chess-set-data.js'",JSON.stringify(new URL('../js/act3d/chess-set-data.js',import.meta.url).href));
const base=await import('data:text/javascript;base64,'+Buffer.from(before).toString('base64'));
test('ACT1 Knight silhouette exposes the authored muzzle at both seat pitches',t=>{
  const rows=[];
  for(const tier of [1,2,3])for(const pitch of [68,71])for(const side of [-1,1]){
    const old=silhouetteFill(base.geometriesForTier(tier)[1],pitch,side*Math.PI/2),next=silhouetteFill(geometriesForTier(tier)[1],pitch,side*Math.PI/2);
    rows.push({tier,pitch,side,base:old,final:next,reduction:old-next});
  }
  t.diagnostic(JSON.stringify(rows));assert.ok(rows.every(r=>r.reduction>=.08),'at least eight percentage points less rectangular');
  assert.equal(readFileSync(new URL('../js/act3d/chess-set-data.js',import.meta.url),'utf8').replace(/\r\n/g,'\n'),oldSource('chess-set-data.js','9ff69d7ca359b20955b83b89d758648bf0538adefc9c77a27796de75aa080474'));
});
test('ACT1 light-side night lift follows the world normal; dark and day are unchanged',()=>{
  const set=createPieceSet({tier:1});set.setNight(1);
  try{
    const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};set.object3d.children[0].material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/inverseTransformDirection\(normal,viewMatrix\)\.y/);
    const expression=shader.fragmentShader.match(/totalEmissiveRadiance\*=([^;]*chessUp[^;]*);/)?.[1];assert.ok(expression,'light-only shaped emission');
    const factor=Function('vChessDark','chessNight','chessUp','return '+expression);
    assert.ok(factor(0,1,1)/factor(0,1,0)>=1.15);
    for(const up of [0,.25,.5,1]){assert.equal(factor(1,1,up),1);assert.equal(factor(0,0,up),1);}
  }finally{set.dispose();}
});
