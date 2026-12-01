import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {patchFeatureBrowser} from './ov10a2_feature_patch.mjs';
test('real-mobile patch removes every relocation and protocol load shortcut while retaining four experience receipts',()=>{
 const source=fs.readFileSync(new URL('./g2_places_browser.mjs',import.meta.url),'utf8').replace('viewport:{width:1280,height:850},serviceWorkers','viewport:i>=2?{width:390,height:844}:{width:1280,height:850},isMobile:i>=2,hasTouch:i>=2,serviceWorkers');
 const result=patchFeatureBrowser(source,'places');
 assert.doesNotMatch(result,/__hp\.teleport|positions\[f\.tokens\[i\]|seventeenth live client/);
 assert.doesNotMatch(result,/f\.tokens\[0\]\.accessToken/);
 assert.match(result,/await replayInteriorReceipt\(a,r,id\)/);
 assert.match(result,/await walkTouchTo\(pages\[i\],point,out\)/);
 assert.match(result,/viewport:\{width:390,height:844\},isMobile:true,hasTouch:true/);
 for(const kind of ['mall','shop','checkin','fish'])assert.ok(result.includes("kind:'"+kind+"'"));
 assert.doesNotMatch(result,/(?<!\?)\.click\(/);
 assert.match(result,/getElementById\('startBtn'\)\?\.click\(\)/);
 assert.doesNotMatch(result,/getElementById\('startBtn'\)\?\.tap\(\)/);
 assert.match(result,/assert.equal\(result.positionFixtureAbsent,true\)/);
 const checked=spawnSync(process.execPath,['--input-type=module','--check'],{input:result,encoding:'utf8',windowsHide:true});
 assert.equal(checked.status,0,checked.stderr);
});
test('unrecognized relocation code fails instead of silently retaining a position fixture',()=>{
 assert.throws(()=>patchFeatureBrowser('async function relocate(){}','places'));
});
