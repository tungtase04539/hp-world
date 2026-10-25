import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
test('TAL CORE: committed receipt survives close and a different OS process',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tal-core-restart-'));
 const worker=fileURLToPath(new URL('../../tests/talent/core/restart-worker.mjs',import.meta.url));
 const run=args=>{const r=spawnSync(process.execPath,[worker,dir,...args],{encoding:'utf8',timeout:60000});assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);};
 try{const a=run(['write']),b=run(['read',a.id,a.reqId]);assert.deepEqual(b,a);assert.equal(b.result.snapshot.revision,1);}finally{assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));fs.rmSync(dir,{recursive:true,force:true});}
});
