import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {gitHas} from '../../../tests/helpers/env_gate.mjs';
import {ROOT} from './common.mjs';

// Node-only input declaration, dynamically imported after the test register.
// Explicit historical inputs are mandatory; there is no environment skip.
export async function readTestSource(file){
  assert(['tools/char/nqocq3/preview.html','tools/char/nqocq2/metrics.mjs'].includes(file));
  const base=process.env.NQOCQ4_TEST_BASE;
  if(base){
    assert.match(base,/^[a-f0-9]{40}$/,'NQOCQ4_TEST_BASE must be a full Git SHA');
    assert(gitHas(base+':'+file,ROOT),'explicit BASE Git input missing: '+file);
    return execFileSync('git',['show',base+':'+file],{cwd:ROOT,encoding:'utf8',timeout:30000});
  }
  return readFile(new URL(file,pathToFileURL(ROOT)),'utf8');
}
export async function testDetectors(){
  if(!process.env.NQOCQ4_TEST_BASE)return import('./detectors.mjs');
  const url=new URL('tools/char/nqocq2/metrics.mjs',pathToFileURL(ROOT));
  const source=(await readTestSource('tools/char/nqocq2/metrics.mjs')).replace(/from (['"])(\.[^'"]+)\1/g,(_,quote,specifier)=>'from '+quote+new URL(specifier,url).href+quote);
  return import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
}
