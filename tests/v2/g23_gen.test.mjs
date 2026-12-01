import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {envSkip} from '../helpers/env_gate.mjs';
const root = new URL('../../',import.meta.url), input = '/work/attach/G23-in/D3/data';
test('G23 generator exists even without the external D3 attachment',()=>assert.ok(fs.existsSync(new URL('tools/v2/gen_special_g23.mjs',root))));
test('D3 generation is deterministic, pinned, compact and matches committed files', t=>{
  const skip=envSkip('G23_D3',{missing:fs.existsSync(input)?[]:[input],owner:'G23',hint:'Provide /work/attach/G23-in/D3/data to regenerate the authored data.'});
  if(skip)return t.skip(skip);
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'g23-gen-'));
  try {
    const generate=()=>execFileSync(process.execPath,[new URL('tools/v2/gen_special_g23.mjs',root).pathname,input],{cwd:tmp});
    generate();const first=['chosat','nhahat'].map(n=>fs.readFileSync(path.join(tmp,`js/interior/special/data_${n}.js`)));
    generate();let size=0;
    for(const [i,n] of ['chosat','nhahat'].entries()) {
      const out=fs.readFileSync(path.join(tmp,`js/interior/special/data_${n}.js`));size+=out.length;
      assert.deepEqual(out,first[i]);assert.deepEqual(out,fs.readFileSync(new URL(`js/interior/special/data_${n}.js`,root)));
      assert.ok(out.toString().startsWith('// SINH TỰ ĐỘNG bởi tools/v2/gen_special_g23.mjs'));
      assert.match(out.toString(),/SHA256 .*layouts\.json.*props\.json.*materials\.json/);
    }
    assert.ok(size<=160*1024,`combined ${size} bytes`);
    assert.deepEqual(fs.readdirSync(tmp),['js']);
  } finally {fs.rmSync(tmp,{recursive:true,force:true});}
});
