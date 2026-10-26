import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {compileRules,selectFiles,releaseText} from '../../tools/build_pages.mjs';

test('MECH8 public runtime is allowed in both Pages sites; released core preserves local knowledge only',async()=>{
 const paths=['js/map2/exploration.js','js/map2/exploration_ui.js'];
 const manifest=JSON.parse(fs.readFileSync(new URL('../../tools/pages_manifest.json',import.meta.url),'utf8'));
 const selected=selectFiles(paths,compileRules(manifest));
 assert.deepEqual(selected.files,paths);assert.deepEqual(selected.refused,[]);
 const source=fs.readFileSync(new URL('../../js/map2/exploration.js',import.meta.url),'utf8');
 const {createExploration,CLUES}=await import(`data:text/javascript;base64,${Buffer.from(releaseText(paths[0],source).out).toString('base64')}`);
 const e=createExploration();assert.equal(CLUES.length,3);
 e.sample({x:0,z:0},1000);assert.equal(e.known(0,0),true);assert.equal(e.known(400,0),false);
 assert.deepEqual(Object.keys(e.snapshot()).sort(),['cells','read','selected','version']);
});
