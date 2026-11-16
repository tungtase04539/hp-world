await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const fs=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {createHash}=await import('node:crypto');
const {parse,walk}=await import('../../tools/gfx/patch_audit.mjs');
const root=new URL('../../',import.meta.url),manifestFile='tools/pages_manifest.json';
const manifest=fs.readFileSync(new URL(manifestFile,root),'utf8');
const copyInclude=['    {','      "glob": "content/shuttle/copy.json",','      "why": "DACAU2A: bilingual ladder, HUD and result copy registered by shuttle-ladder."','    },',''].join('\n');
test('historical manifest guards allow only the exact approved shuttle include and keep unrelated refusals',()=>{
 assert.equal(manifest.split(copyInclude).length,2);
 for(const [file,prefix]of [['rgclean3b_slice','RGCLEAN3b protection pins'],['rgclean3d_slice','RGCLEAN3d checker, authority']]){
  const url=new URL('../pages/'+file+'.test.mjs',import.meta.url),source=fs.readFileSync(url,'utf8'),ast=parse(source),callbacks=[];
  walk(ast,n=>{if(n.type==='CallExpression'&&n.callee.name==='test'&&n.arguments[0]?.value?.startsWith(prefix))callbacks.push(source.slice(n.arguments[1].start,n.arguments[1].end));});assert.equal(callbacks.length,1);
  const names=new Set(['root','BASE','read','old','sha','OWN','git']),setup=ast.body.filter(n=>n.type==='VariableDeclaration'&&n.declarations.some(d=>names.has(d.id.name))).map(n=>source.slice(n.start,n.end)).join('\n').replaceAll('import.meta.url',JSON.stringify(url.href));
  const run=Function('assert','fs','execFileSync','createHash',setup+'\nreturn ('+callbacks[0]+')();'),cache=new Map();
  const git=(command,args,options)=>{const k=JSON.stringify([args,options.encoding]);if(!cache.has(k))cache.set(k,execFileSync(command,args,options));return cache.get(k);};
  const replay=changed=>run(assert,{...fs,readFileSync(p,...args){const value=fs.readFileSync(p,...args);return String(p).endsWith('/'+manifestFile)&&changed!==undefined?typeof value==='string'?changed:Buffer.from(changed):value;}},git,createHash);
  replay();
  for(const changed of [manifest.replace(copyInclude,''),manifest.replace(copyInclude,copyInclude+copyInclude),manifest.replace('content/shuttle/copy.json','content/shuttle/*.json'),manifest.replace('DACAU2A: bilingual','DACAU2A: changed'),manifest.replace(copyInclude,'').replace('  "include": [\n','  "include": [\n'+copyInclude),manifest+'\n'])assert.throws(()=>replay(changed),{code:'ERR_ASSERTION'},file);
 }
});
