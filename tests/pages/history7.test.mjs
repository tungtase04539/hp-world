import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {compileRules,selectFiles,releaseText} from '../../tools/build_pages.mjs';
import {HISTORY_SHOTS,historyPose,createHistoryHold} from '../../js/shared/history7.js';
test('history release keeps licensed postcards and camera rules; excludes test fixtures',async()=>{
 const manifest=JSON.parse(fs.readFileSync(new URL('../../tools/pages_manifest.json',import.meta.url),'utf8'));
 const wanted=['js/shared/history7.js','js/ui/history7.js','js/history7_progress.js','assets/history7/provenance.json',...HISTORY_SHOTS.map(s=>'assets/history7/'+s.image)];
 const selected=selectFiles([...wanted,'tools/qa/mech7_fixture.html'],compileRules(manifest));assert.deepEqual(selected.files.sort(),wanted.sort());
 const file='js/shared/history7.js',source=fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8');
 const released=await import(`data:text/javascript;base64,${Buffer.from(releaseText(file,source).out).toString('base64')}`);
 assert.deepEqual(released.HISTORY_SHOTS,HISTORY_SHOTS);
 for(const s of HISTORY_SHOTS){assert.deepEqual(released.historyPose(s,s,20,0),historyPose(s,s,20,0));const a=createHistoryHold(s),b=released.createHistoryHold(s);for(let at=0;at<=3000;at+=100)assert.deepEqual(a.sample(at,true),b.sample(at,true));}
});
