await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {createHash}=await import('node:crypto');
const {parse,walk}=await import('../../tools/gfx/patch_audit.mjs');
const build=await import('../../tools/build_pages.mjs');
const context=await import('../../tools/source_text_context.mjs');
const url=new URL('./rgclean3d_slice.test.mjs',import.meta.url);
const target=fs.readFileSync(url,'utf8'),ast=parse(target),callbacks={};
walk(ast,node=>{
 if(node.type!=='CallExpression'||node.callee.name!=='test')return;
 const name=node.arguments[0]?.value;
 if(name?.startsWith('RGCLEAN3d full dispatch multiset'))callbacks.census=target.slice(node.arguments[1].start,node.arguments[1].end);
 if(name?.startsWith('RGCLEAN3d checker, authority'))callbacks.protected=target.slice(node.arguments[1].start,node.arguments[1].end);
});
assert.deepEqual(Object.keys(callbacks).sort(),['census','protected']);
// Keep the historical helper available when replaying these controls on BASE.
const helper=ast.body.filter(n=>n.type==='FunctionDeclaration'&&['assertRows','assertCensus'].includes(n.id.name)).map(n=>target.slice(n.start,n.end)).join('\n');
const setup=target.slice(target.indexOf('const root='),target.indexOf('\ntest(')).replaceAll('import.meta.url',JSON.stringify(url.href));
let injected=null,changedBaseline=false,mutateManifest=null;
const fileSystem={...fs,readFileSync(file,...args){
 const data=fs.readFileSync(file,...args);
 if(changedBaseline&&String(file).endsWith('/tools/pages_sign_baseline.json'))return Buffer.concat([Buffer.from(data),Buffer.from('\n')]);
 if(mutateManifest&&String(file).endsWith('/tools/pages_manifest.json'))return mutateManifest(String(data));
 return data;
}};
const checker=(file,...args)=>injected?{errors:injected.filter(row=>row.startsWith(file+':'))}:build.checkContent(file,...args);
const deps={assert,fs:fileSystem,execFileSync,createHash,...build,...context,checkContent:checker};
const scope=Function(...Object.keys(deps),setup+'\n'+helper+'\nreturn {expected:Object.freeze(expectedCensus()),census:'+callbacks.census+',protected:'+callbacks.protected+',actual:()=>[...paths].flatMap(p=>{const s=read(p);return checkContent(p,releaseText(p,s).check,configuredRules,s).errors;})};')(...Object.values(deps));
const actual=scope.actual();
const completed=[
 'js/life2.js:52:295: source-context: Unresolved scalar conversion',
 'js/jobs4/transport/route_sheet.js:42:247: source-context: Unresolved scalar conversion',
 'js/lm/buudien.js:93:52: source-context: Unresolved binding ch',
 'js/lm/buudien.js:94:41: source-context: Unresolved binding ch'
];

test('RGCLEAN3dFU real census accepts the merged sibling cleanups',()=>{
 injected=actual;
 try{scope.census();}finally{injected=null;}
});

test('RGCLEAN3dFUFU real census accepts later sibling shrinkage while facade occurrences stay zero',()=>{
 const fixture=scope.expected;
 assert.ok(fixture.length>0,'the frozen fixture keeps the shrinkage controls nonvacuous');
 assert.deepEqual(fixture.filter(row=>row.startsWith('js/facade_atlas.js:')),[]);
 assert.deepEqual(actual.filter(row=>row.startsWith('js/facade_atlas.js:')),[]);
 for(const errors of [fixture,...fixture.map((_,i)=>{const rows=fixture.slice();rows.splice(i,1);return rows;}),[]]){
  injected=errors;
  try{scope.census();}finally{injected=null;}
 }
 const facade=[
  'js/facade_atlas.js:417:16: source-context: Unresolved member t',
  'js/facade_atlas.js:417:64: source-context: Unresolved member t',
  'js/facade_atlas.js:1207:26: source-context: Unresolved member t',
  'js/facade_atlas.js:1207:26: source-context: Unresolved member t'
 ];
 for(const restored of [...facade.map(row=>[row]),facade])for(const rows of [actual,fixture]){
  injected=[...rows,...restored];
  try{assert.throws(()=>scope.census(),{code:'ERR_ASSERTION'});}finally{injected=null;}
 }
});

test('RGCLEAN3dFU real census rejects every restored cleanup, addition, changed or moved row, extra duplicate and facade restoration',()=>{
 const duplicate='js/facade_atlas.js:1207:26: source-context: Unresolved member t';
 assert.equal(actual.filter(row=>row===duplicate).length,0);
 const fixture=scope.expected;
 assert.ok(fixture.length>0,'every per-row mutation exercises frozen evidence');
 injected=fixture;
 try{scope.census();}finally{injected=null;}
 const mutations=[...completed.map(row=>[...fixture,row]),[...fixture,'js/life2.js:999:1: source-context: unexpected'],[...fixture,duplicate]];
 for(let i=0;i<fixture.length;i++){
  const changed=fixture.slice();changed[i]+=' changed reason';
  const moved=fixture.slice();moved[i]=moved[i].replace(/:(\d+):(\d+):/,':9999:1:');
  mutations.push(changed,moved,[...fixture,fixture[i]]);
 }
 for(const errors of mutations){
  injected=errors;
  try{assert.throws(()=>scope.census(),{code:'ERR_ASSERTION'});}finally{injected=null;}
 }
});

test('RGCLEAN3dFU historical protected-file guard accepts later baseline additions',()=>{
 scope.protected();
});

test('RGCLEAN3dFU historical protected-file guard still rejects original baseline drift',()=>{
 changedBaseline=true;
 try{assert.throws(()=>scope.protected(),{code:'ERR_ASSERTION'});}finally{changedBaseline=false;}
});

test('RGCLEAN3dFU manifest guard rejects missing, duplicate or changed school includes and every unrelated byte change',()=>{
 scope.protected();
 const include='    {\n      "glob": "content/lm/thcsnq_signs.json",\n      "why": "RGCLEAN2bFU: existing iconic school lettering registered by js/lm/thcsnq_materials.js."\n    },\n';
 for(const mutate of [s=>s.replace(include,''),s=>s.replace(include,include+include),s=>s.replace('content/lm/thcsnq_signs.json','content/lm/unreviewed.json'),s=>s+'\n']){
  mutateManifest=mutate;
  try{assert.throws(()=>scope.protected(),{code:'ERR_ASSERTION'});}finally{mutateManifest=null;}
 }
});
