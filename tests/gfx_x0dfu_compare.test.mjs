import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, copyFileSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { compareRuns } from '../tools/qa/gfx/x0d_compare.mjs';

test('X0d comparator pure exports work with no sharp or server dependency tree', async () => {
  const dir=mkdtempSync(join(tmpdir(),'x0dfu-no-deps-'));
  try {
    const file=join(dir,'compare.mjs');
    copyFileSync(new URL('../tools/qa/gfx/x0d_compare.mjs',import.meta.url),file);
    const c=await import(pathToFileURL(file));
    const rgba={width:1,height:1,data:Buffer.from([128,64,32,255])};
    assert.equal(c.deltaE2000([50,0,0],[50,0,0]),0);
    assert.equal(c.comparePixels(rgba,rgba).identical,true);
    // The dependency is resolved only when an image operation is requested.
    await assert.rejects(c.pngPixels(Buffer.alloc(0)),{code:'MODULE_NOT_FOUND'});
    assert.equal(c.comparePixels(rgba,rgba).diffPixels,0);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});

test('identity cannot pass with missing views or mismatched provider-idle evidence', () => {
  const dir=mkdtempSync(join(tmpdir(),'x0dfu-coverage-'));
  try {
    const shot={id:'view',kind:'day',raw:'pixel.gz',width:1,height:1};
    const a={deterministic:true,programsAfterStart:[{sha256:'timing-a'}],programsAtIdle:[{sha256:'same'}],shots:[shot]};
    const b={...a,shots:[shot],programsAfterStart:[{sha256:'timing-b'}]};
    for(const side of ['a','b']){mkdirSync(join(dir,side));writeFileSync(join(dir,side,'pixel.gz'),gzipSync(Buffer.from([1,2,3,255])));}
    const compare=()=>{writeFileSync(join(dir,'a','summary.json'),JSON.stringify(a));writeFileSync(join(dir,'b','summary.json'),JSON.stringify(b));return compareRuns(join(dir,'a'),join(dir,'b'));};
    assert.equal(compare().pass,true,'idle source sets match despite early asynchronous differences');
    delete b.programsAtIdle;assert.equal(compare().pass,false);b.programsAtIdle=a.programsAtIdle;
    a.shots.push({...shot,id:'missing'});assert.equal(compare().pass,false);
    assert.deepEqual(compare().coverage.missingInB,['day/missing']);a.shots.pop();
    b.shots=[shot,shot];assert.equal(compare().pass,false);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
