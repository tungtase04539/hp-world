import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
test('frame helpers have no allocating syntax',()=>{
  let checked=0;
  for(const file of ['chess-game.js','chess-pieces.js','chess-outline.js']){
    const source=readFileSync(new URL('../js/act3d/'+file,import.meta.url),'utf8');
    for(const match of source.matchAll(/\/\/ @frame\s*function\s+(\w+)\([^)]*\)\s*\{/g)){
      let at=match.index+match[0].length,depth=1,end=at;while(depth&&end<source.length){if(source[end]==='{')depth++;if(source[end]==='}')depth--;end++;}
      const body=source.slice(at,end-1);assert.doesNotMatch(body,/\bnew\s|\.clone\(|\.map\(|\.filter\(|JSON\.|`|(?:=|return)\s*(?:\[|\{)/,file+':'+match[1]);checked++;
    }
  }
  assert.ok(checked>=10);
});
test('10000 ticks + 1000 poses and slot promotions retain less than 64KB',()=>{
  const root=fileURLToPath(new URL('../',import.meta.url));
  const result=spawnSync(process.execPath,['--expose-gc','--import','./tests/net/register.mjs','tests/fixtures/j13b_alloc.mjs'],{cwd:root,encoding:'utf8',timeout:20000});
  assert.equal(result.status,0,result.stdout+result.stderr);console.log(result.stdout.trim());
});
