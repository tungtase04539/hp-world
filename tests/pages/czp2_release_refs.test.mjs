await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:fs}=await import('node:fs');
const {default:path}=await import('node:path');
const {fileURLToPath}=await import('node:url');
const {planBuild,checkRefs,releaseText}=await import('../../tools/build_pages.mjs');
const {fixture}=await import('./fixtures/czp2/repo.mjs');

const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const GRAPH=JSON.parse(fs.readFileSync(new URL('./fixtures/czp2/release_graph.json',import.meta.url),'utf8'));
let release;
const head=()=>release??=planBuild({repo:ROOT,commit:'HEAD',date:new Date(0),withCityx:false});
const missingEdges=p=>p.errors.filter(e=>e.includes('không có trong bản dựng'));

test('CZP2 HEAD release plan has no missing module edges',()=>{
  assert.deepEqual(missingEdges(head()),[]);
});

test('CZP2 every literal content/v2 URL in shipped v2 modules has a planned target',()=>{
  const paths=new Set(head().plan.map(e=>e.path));let checked=0;
  for(const file of head().plan.filter(e=>/^js\/v2\/.*\.js$/.test(e.path))) {
    for(const m of file.content.matchAll(/new\s+URL\(\s*(['"])([^'"]*content\/v2\/[^'"]+)\1\s*,\s*import\.meta\.url/g)) {
      const to=new URL(m[2],'https://release.invalid/'+file.path).pathname.slice(1);checked++;
      assert.ok(paths.has(to),file.path+' → '+to);
    }
  }
  assert.ok(checked>0,'inspect real v2 URL fetches');
});

test('CZP2 temp Git: a real unshipped target is refused',t=>{
  const f=fixture(t,{'js/main.js':"fetch(new URL('../content/real.json',import.meta.url));",'content/real.json':'{}'},
    {exclude:[{glob:'content/real.json',why:'CZP2 negative witness: tracked data deliberately unshipped'}]});
  assert.ok(f.git('ls-files','content/real.json'),'the target really exists in the temporary commit');
  const p=f.plan();assert.ok(!p.plan.some(e=>e.path==='content/real.json'));
  assert.ok(missingEdges(p).some(e=>e.startsWith('js/main.js → ')&&e.includes('content/real.json')));
});

test('CZP2 every excluded path stays unplanned and unreferenced by planned files',()=>{
  assert.ok(GRAPH.excluded.length);
  const planned=head().plan,paths=new Set(planned.map(e=>e.path));
  const files=new Map(planned.filter(e=>e.path.endsWith('.js')||GRAPH.entries.includes(e.path)).map(e=>[e.path,e.content]));
  for(const row of GRAPH.excluded){
    assert.ok(row.proof);assert.ok(!paths.has(row.path),row.path);
    for(const entry of planned)if(typeof entry.content==='string') {
      assert.ok(!entry.content.includes(row.path)&&!entry.content.includes(path.posix.basename(row.path)),entry.path+' references '+row.path);
    }
    files.set(row.path,releaseText(row.path,fs.readFileSync(path.join(ROOT,row.path),'utf8')).out);paths.add(row.path);
  }
  const result=checkRefs(files,paths);
  for(const row of GRAPH.excluded)assert.ok(!result.reached.has(row.path),row.path);
  assert.ok(result.reached.has('js/gfx/street_qa/plans.js'),'keep the reachable street-plan module');
});
