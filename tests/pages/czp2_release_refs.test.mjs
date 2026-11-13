await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:fs}=await import('node:fs');
const {default:path}=await import('node:path');
const {default:os}=await import('node:os');
const {execFileSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {planBuild,checkRefs,releaseText}=await import('../../tools/build_pages.mjs');
const {checkReleaseAssetRefs}=await import('../../tools/release_asset_refs.mjs');
const {parse,walk}=await import('../../tools/gfx/patch_audit.mjs');
const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const MANIFEST=JSON.parse(fs.readFileSync(new URL('../../tools/pages_manifest.json',import.meta.url),'utf8'));
const GRAPH=JSON.parse(fs.readFileSync(new URL('./fixtures/czp2/release_graph.json',import.meta.url),'utf8'));
const missingEdges=p=>p.errors.filter(e=>/không có trong bản dựng/.test(e));
const edgeOf=e=>{const m=e.match(/^(.*?) → (.*?) (?:\((.*?)\) )?không có trong bản dựng$/);assert.ok(m,e);return {from:m[1],to:m[3]??m[2]};};
const uniqueEdges=p=>[...new Map(missingEdges(p).map(edgeOf).map(row=>[row.from+'\0'+row.to,row])).values()];
const allowed=({from,to})=>GRAPH.ownerDecisionNeeded.some(row=>row.from===from&&row.to===to);
let release;
const head=()=>release??=planBuild({repo:ROOT,commit:'HEAD',manifest:MANIFEST});

test('CZP2 HEAD release plan has no missing module edges',()=>{
  // Fix-round rule B explicitly permits these three owner/content decisions.
  // Keep the raw refusals visible in planBuild; this is an exact edge ledger,
  // never authorization to fabricate an asset or ignore another caller.
  assert.deepEqual(missingEdges(head()).filter(e=>!allowed(edgeOf(e))),[]);
  for(const row of GRAPH.ownerDecisionNeeded)assert.equal(missingEdges(head()).map(edgeOf).filter(e=>e.from===row.from&&e.to===row.to).length,row.findings,row.to);
  assert.deepEqual(head().errors.filter(e=>!e.includes('source-context:')&&!e.includes('không có trong bản dựng')&&!GRAPH.inheritedOther.includes(e)),[]);
});

test('CZP2 every literal content/v2 URL in shipped v2 modules has a planned target',()=>{
  const paths=new Set(head().plan.map(e=>e.path));let checked=0;
  for(const file of head().plan.filter(e=>/^js\/v2\/.*\.js$/.test(e.path))) {
    for(const m of file.content.matchAll(/new\s+URL\(\s*(['"])([^'"]*content\/v2\/[^'"]+)\1\s*,\s*import\.meta\.url/g)) {
      const to=new URL(m[2],'https://release.invalid/'+file.path).pathname.slice(1);checked++;
      assert.ok(paths.has(to)||allowed({from:file.path,to}),file.path+' → '+to);
    }
  }
  assert.ok(checked>0,'inspect real v2 URL fetches');
});

function fixture(t,main,extra={},exclude=[]) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'czp2-refs-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const repo=path.join(dir,'repo'),inert=path.join(dir,'inert');fs.mkdirSync(repo);fs.mkdirSync(inert);
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^GIT_/i.test(k)));
  Object.assign(env,{GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:os.devNull,GIT_CONFIG_SYSTEM:os.devNull,GIT_TERMINAL_PROMPT:'0'});
  const git=(...args)=>execFileSync('git',['-c','commit.gpgsign=false','-c','tag.gpgsign=false','-c','gc.auto=0','-c','maintenance.auto=false','-c',`core.hooksPath=${inert}`,'-c',`init.templateDir=${inert}`,'-C',repo,...args],{env,encoding:'utf8',timeout:30_000,stdio:['ignore','pipe','pipe']}).trim();
  const write=(file,text)=>{fs.mkdirSync(path.dirname(path.join(repo,file)),{recursive:true});fs.writeFileSync(path.join(repo,file),text);};
  git('init','-q');git('config','user.name','CZP2 fixture');git('config','user.email','czp2@example.invalid');git('config','core.autocrlf','false');
  write('assets/a.glb','fixture');write('assets_lite/a.glb','fixture');git('add','.');git('commit','-qm','storage');
  const sha=git('rev-parse','HEAD');git('rm','-rq','assets','assets_lite');
  write('index.html','<script type="module" src="js/main.js"></script>');
  write('privacy.html','<p>Privacy</p>');write('js/main.js',main);
  write('js/world.js',"export const model='assets/a.glb';");write('js/vehicles.js','');
  write('js/assets.js',`const ASSETS_SHA = '${sha}';\nconst OVERSIZE = new Set([]);\nexport const IP_REMOVED = new Set([].map((n) => 'assets/' + n + '.glb'));\n`);
  write('js/glbparts.js','export const GLB_PART_BYTES=1024;');
  for(const [file,text]of Object.entries(extra))write(file,text);
  git('add','.');git('commit','-qm','release sources');
  return planBuild({repo,manifest:{include:[{glob:'index.html'},{glob:'privacy.html'},{glob:'js/**/*.js'},{glob:'content/**/*.json'}],exclude:exclude.map(glob=>({glob,why:'CZP2 unreachable fixture'}))}});
}

test('CZP2 temp Git: a real unshipped target is refused',t=>{
  const p=fixture(t,"fetch(new URL('../content/absent.json',import.meta.url));");
  assert.deepEqual(uniqueEdges(p),[{from:'js/main.js',to:'content/absent.json'}]);
  assert.ok(p.errors.every(e=>e.includes('không có trong bản dựng')),p.errors.join('\n'));
});

test('CZP2 temp Git: immutable and nested URL bases retain child refusals',t=>{
  const p=fixture(t,"const base=new URL('..',import.meta.url);fetch(new URL('content/present.json',base));fetch(new URL('content/missing.json',base));fetch(new URL('missing2.json',new URL('../content/',import.meta.url)));",{'content/present.json':'{}'});
  assert.deepEqual(uniqueEdges(p),[{from:'js/main.js',to:'content/missing.json'},{from:'js/main.js',to:'content/missing2.json'}]);
  const files=new Map([['index.html','<script src="js/main.js"></script>'],['js/main.js',"const base=new URL('../content/missing.json',import.meta.url);consume(base);"]]);
  assert.equal(checkRefs(files,new Set(files.keys())).missing.length,1,'escaping alias is still a file edge');
  files.set('js/main.js',"const base=new URL('../content/missing.json',import.meta.url);function f(base){return new URL('x.json',base);}new URL('x.json',base);");
  assert.ok(checkRefs(files,new Set(files.keys())).missing.some(e=>e.includes('../content/missing.json')),'shadowed alias earns no exemption');
});

test('CZP2 temp Git: KTX2 transcoder directory is a base, missing wasm remains refused',t=>{
  const p=fixture(t,"const loader={setTranscoderPath(value){return value;}};loader.setTranscoderPath(new URL('../lib/basis',import.meta.url).href+'/');fetch(new URL('../lib/basis/missing.wasm',import.meta.url));");
  assert.deepEqual(uniqueEdges(p),[{from:'js/main.js',to:'lib/basis/missing.wasm'}]);
});

test('CZP2 excluded AO bake data is unreachable from both release entries and stays unshipped',t=>{
  const p=fixture(t,'export const ready=true;',{'js/dev.js':"import './absent.js';"},['js/dev.js']);
  assert.deepEqual(p.errors,[]);assert.ok(!p.plan.some(e=>e.path==='js/dev.js'));
  const files=new Map(head().plan.filter(e=>e.path.endsWith('.js')||GRAPH.entries.includes(e.path)).map(e=>[e.path,e.content]));
  const paths=new Set(head().plan.map(e=>e.path));
  for(const row of GRAPH.excluded){
    assert.ok(!paths.has(row.path),row.path);files.set(row.path,releaseText(row.path,fs.readFileSync(path.join(ROOT,row.path),'utf8')).out);paths.add(row.path);
  }
  const result=checkRefs(files,paths);
  for(const row of GRAPH.excluded)assert.ok(!result.reached.has(row.path),row.path);
  assert.ok(result.reached.has('js/gfx/street_qa/plans.js'),'do not exclude the reached street-plan module');
});

test('CZP2 temp Git: excluding a reached module still refuses release',t=>{
  const p=fixture(t,"import './dev.js';",{'js/dev.js':'export const value=1;'},['js/dev.js']);
  assert.deepEqual(uniqueEdges(p),[{from:'js/main.js',to:'js/dev.js'}]);
});

test('CZP2 A0: source-context residual is a subset of CZP1 plus the named phone allowance',()=>{
  const report=fs.readFileSync(path.join(ROOT,'docs/CZP1_REPORT.md'),'utf8'),known=new Map();
  for(const line of report.split('\n')){const m=line.match(/^\| (.+):\d+:\d+ \| [^|]+ \| ([^|]+) \|/);if(m){const key=m[1]+'\0'+m[2].trim();known.set(key,(known.get(key)??0)+1);}}
  assert.ok(known.size>0,'read the actual located CZP1 residual table');
  let phoneAllowance=1;
  const unexpected=head().errors.filter(e=>e.includes('source-context:')).filter(e=>{
    const m=e.match(/^(.*):(\d+):\d+: source-context: (.*)$/);assert.ok(m,e);
    const key=m[1]+'\0'+m[3],remaining=known.get(key)??0;
    if(remaining){known.set(key,remaining-1);return false;}
    if(phoneAllowance&&m[1]==='js/phone/rep.js'&&m[2]==='179'&&m[3]==='UI text: unproven content table'){phoneAllowance--;return false;}
    return true;
  });
  assert.deepEqual(unexpected,[]);
});

test('CZP2 owner allowlist is confined to the guarded NPCM edge and the two vehicle-data rows',()=>{
  assert.equal(GRAPH.ownerDecisionNeeded.length,3);
  for(const row of GRAPH.ownerDecisionNeeded)assert.ok(!fs.existsSync(path.join(ROOT,row.to)),row.to+' is still an owner/content decision');
  const bodies=JSON.parse(fs.readFileSync(path.join(ROOT,'content/v2/npcm/bodies.json'),'utf8'));
  assert.equal(bodies.bodies.filter(row=>row.status==='ready').length,0);
  const source=fs.readFileSync(path.join(ROOT,'js/npc80/npcm_bridge.js'),'utf8');
  assert.match(source,/if \(!bodies\.bodies\.some\(row => row\.status === 'ready'\)\) \{ status = 'no-assets'; return; \}\s*const assetManifest = await rawRead\('content\/v2\/npcm\/assets\.json'\)/);
  const data=fs.readFileSync(path.join(ROOT,'js/v2/vehicle_kit_data.js'),'utf8'),emblems=[],notes=[];
  walk(parse(data),(node,parent)=>{
    if(node.type!=='Literal'||typeof node.value!=='string')return;
    const key=parent?.type==='Property'?(parent.key.name??parent.key.value):null;
    if(node.value.startsWith('assets/fleet_emblems.svg#')){assert.equal(key,'svg');emblems.push(node.value.split('#')[1]);}
    if(node.value.includes('assets/ferry_bow_eye.svg')){assert.equal(key,'note');notes.push(node.value);}
  });
  assert.deepEqual(emblems,['emb-song','emb-neo','emb-hoa','emb-buom','emb-banh_xe','emb-cau','emb-la','emb-chim']);
  assert.equal(notes.length,1);assert.ok(fs.existsSync(path.join(ROOT,'assets/v2/d7/ferry_bow_eye.svg')));
  for(const row of GRAPH.ownerDecisionNeeded){
    assert.equal(allowed({from:'js/other.js',to:row.to}),false);
    assert.equal(allowed({from:row.from,to:row.to+'.missing'}),false);
    const refusal=checkReleaseAssetRefs(new Map([['js/other.js',`fetch(${JSON.stringify(row.to)})`]]),new Set()).missing;
    assert.equal(refusal.length,1,'a real fetch elsewhere is never deferred');
  }
});
