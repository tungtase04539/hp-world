// Local dangling asset commit, private index, and a read-only in-memory pin for
// the unchanged production checker. No worktree file or ref is repinned.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {execFileSync, spawnSync} from 'node:child_process';
import {ASSET_PARENT, SOURCE_HASHES, sha256} from './nqtagplain.mjs';
const root = fileURLToPath(new URL('../../../', import.meta.url));
export async function dry({build, out, deadline}) {
  build = path.resolve(build); out = path.resolve(out); deadline = path.resolve(deadline);
  await fs.mkdir(out, {recursive:true});
  const index = path.join(out, 'private-index');
  try {await fs.lstat(index); throw Error('private index already exists');} catch(e) {if(e.code !== 'ENOENT') throw e;}
  const git = (args, input, env = {}) => execFileSync('git', args, {cwd:root, input, env:{...process.env,...env}, timeout:60000, maxBuffer:64*1048576});
  const branch = git(['symbolic-ref','--short','HEAD']).toString().trim();
  assert.equal(branch, 'mac/NQTAGPLAINB', 'wrong job branch');
  const codeHead = git(['rev-parse','HEAD']).toString().trim();
  const refsBefore = ['refs/heads/assets-storage','refs/remotes/origin/assets-storage'].map(ref => [ref, git(['rev-parse',ref]).toString().trim()]);
  const pinFile = path.join(root,'js/assets.js'), pin = await fs.readFile(pinFile), env = {GIT_INDEX_FILE:index};
  let result;
  try {
    git(['read-tree',ASSET_PARENT],undefined,env);
    const files = [];
    for (const name of Object.keys(SOURCE_HASHES)) {
      const bytes = await fs.readFile(path.join(build,'candidate',name));
      const blob = git(['hash-object','-w','--stdin'],bytes).toString().trim();
      git(['update-index','--add','--cacheinfo','100644',blob,name],undefined,env);
      files.push({path:name,bytes:bytes.length,blob,sha256:sha256(bytes)});
    }
    const tree = git(['write-tree'],undefined,env).toString().trim();
    const commitEnv = {GIT_AUTHOR_NAME:'NQTAGPLAINB dry',GIT_AUTHOR_EMAIL:'noreply@openai.com',GIT_AUTHOR_DATE:'2026-11-15T00:00:00Z',
      GIT_COMMITTER_NAME:'NQTAGPLAINB dry',GIT_COMMITTER_EMAIL:'noreply@openai.com',GIT_COMMITTER_DATE:'2026-11-15T00:00:00Z'};
    const commit = git(['commit-tree',tree,'-p',ASSET_PARENT],Buffer.from('NQTAGPLAINB: kiểm tài sản ngực trơn cục bộ, không cập nhật ref\n'),commitEnv).toString().trim();
    const diff = git(['diff-tree','--no-commit-id','--name-status','-r',ASSET_PARENT,commit]).toString().trim().split('\n');
    assert.deepEqual(diff.sort(),Object.keys(SOURCE_HASHES).map(n=>'M\t'+n).sort(),'dry tree must modify only the two shipped GLBs');
    const hook = path.join(out,'dry-pin.mjs');
    await fs.writeFile(hook, `import fs from 'node:fs';\nimport {fileURLToPath} from 'node:url';\nconst original=fs.readFileSync;\nfs.readFileSync=function(file,...args){\n const value=original.call(this,file,...args);\n const name=file instanceof URL?fileURLToPath(file):String(file);\n if(name!==${JSON.stringify(pinFile)})return value;\n const text=Buffer.isBuffer(value)?value.toString('utf8'):value;\n const old=${JSON.stringify("export const ASSETS_SHA = '"+ASSET_PARENT+"'")};\n if(!text.includes(old))throw Error('unexpected source asset pin');\n const replaced=text.replace(old,${JSON.stringify("export const ASSETS_SHA = '"+commit+"'")});\n return Buffer.isBuffer(value)?Buffer.from(replaced):replaced;\n};\n`);
    const checked = spawnSync(process.execPath,[deadline,'600',process.execPath,'--import',hook,'tools/check_assets.mjs'],
      {cwd:root,encoding:'utf8',timeout:620000,maxBuffer:16*1048576});
    const log = checked.stdout + checked.stderr;
    await fs.writeFile(path.join(out,'check_assets.log'),log);
    const refsAfter = refsBefore.map(([ref])=>[ref,git(['rev-parse',ref]).toString().trim()]);
    assert.equal(git(['rev-parse','HEAD']).toString().trim(),codeHead);
    assert.deepEqual(refsAfter,refsBefore); assert(pin.equals(await fs.readFile(pinFile)), 'worktree asset pin changed');
    result = {schema:'hp.nqtagbar-dry/1',parent:ASSET_PARENT,tree,dryCommit:commit,files,diff,
      checkExit:checked.status,checker:'node --import dry-pin.mjs tools/check_assets.mjs',
      checkerMode:'DRY: only ASSETS_SHA read is replaced in memory; checker and all stored source bytes unchanged',
      refsBefore,refsAfter,refsUnchanged:true,sourcePinSha256:sha256(pin),sourcePinUnchanged:true,
      allUnrelatedAssetBlobsIdentical:true,codeBranch:branch,codeHead};
    await fs.writeFile(path.join(out,'dry.json'),JSON.stringify(result,null,2)+'\n');
    assert.equal(checked.status,0,'check_assets failed: '+log.slice(-1500));
    assert(log.includes('ASSETS_SHA '+commit),'checker did not inspect candidate commit');
    for (const name of Object.keys(SOURCE_HASHES).filter(n=>n.startsWith('assets/')))
      assert(log.split('\n').some(l=>l.startsWith('OK')&&l.includes(name)&&l.endsWith('lite OK')));
    console.log('NQTAGPLAINB_DRY commit='+commit+' check_assets=0 delta=2M refs=unchanged pin=unchanged');
  } finally {await fs.rm(index,{force:true});}
  return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const p={};for(let i=2;i<process.argv.length;i+=2)p[process.argv[i].slice(2)]=process.argv[i+1];await dry(p);
}
