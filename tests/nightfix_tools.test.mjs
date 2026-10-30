import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

test('nightfix verifier rejects missing root/out with usage before writing output',()=>{
  const root=fileURLToPath(new URL('../',import.meta.url)),temp=fs.mkdtempSync(path.join(os.tmpdir(),'nightfix-usage-'));
  const out=path.join(temp,'evidence');
  try{
    for(const args of [[],['--out',out],['--root',root],['--root','--out',out],['--root',root,'--out']]){
      const child=spawnSync(process.execPath,['tools/qa/nightfix_verify.mjs',...args],{cwd:root,encoding:'utf8'});
      assert.equal(child.status,2,JSON.stringify(args));
      assert.match(child.stderr,/Usage:.*--root.*--out/);
      assert.equal(fs.existsSync(out),false);
    }
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
