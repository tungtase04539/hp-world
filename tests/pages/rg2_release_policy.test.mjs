await import('../net/register.mjs');
const {default:test} = await import('node:test');
const {default:assert} = await import('node:assert/strict');
const {default:fs} = await import('node:fs');
const {default:path} = await import('node:path');
const {default:os} = await import('node:os');
const {createHash} = await import('node:crypto');
const {fileURLToPath} = await import('node:url');
const {planBuild, releaseText, compileRules, signFindings, parseSignBaseline} = await import('../../tools/build_pages.mjs');
const {publicPlacesFromSources} = await import('../../tools/source_text_context.mjs');
const {checkReleaseAssetRefs, DESIGN_PROSE, DOSON_FLAG_OFF} = await import('../../tools/release_asset_refs.mjs');
const {brandHits} = await import('../../tools/ci_brand_grep.mjs');
const {BRAND_WATCH} = await import('../../js/brands.js');
const {LANDMARK_SIGNS} = await import('../../tools/pano_loop/sign_generic.mjs');
const {generateVehicleData} = await import('../../tools/v2/gen_g5_vehicles.mjs');
const {fixture} = await import('./fixtures/czp2/repo.mjs');
const {beforeCvhFlagWorld} = await import('../cvhflag1_oracles.mjs');

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const dosonPath='js/doson.js', dosonLoader='js/doson_loader.js';
const dosonSource=fs.readFileSync(path.join(ROOT,dosonPath),'utf8');
const dosonLoaderSource=fs.readFileSync(path.join(ROOT,dosonLoader),'utf8');
const dosonGate='if (!dosonEnabled(search)) return null;';
function doson(source=dosonSource,loader=dosonLoaderSource,extra=[]) {
  const text=new Map([[dosonPath,source],[dosonLoader,loader],...extra]);
  return {text,paths:new Set(text.keys())};
}
function checkDoson(input) {return checkReleaseAssetRefs(input.text,input.paths);}
function missingDoson(input) {
  const result=checkDoson(input);
  for(const row of DOSON_FLAG_OFF)assert.ok(result.missing.some(e=>e.startsWith(row.from+' → '+row.to)),row.to+' must fail closed');
  assert.deepEqual(result.deferred,[]);
}
test('RG2F Do Son defers only the two exact flag-off data pairs, visibly and after release minification',()=>{
  assert.ok(Object.isFrozen(DOSON_FLAG_OFF));
  assert.deepEqual(DOSON_FLAG_OFF,[{from:dosonPath,to:'content/doson/manifest.json'},{from:dosonPath,to:'content/doson/budget.json'}]);
  assert.ok(DOSON_FLAG_OFF.every(Object.isFrozen));
  for(const input of [doson(),doson(releaseText(dosonPath,dosonSource).out,releaseText(dosonLoader,dosonLoaderSource).out)]) {
    const result=checkDoson(input);
    assert.deepEqual(result.missing,[]);assert.deepEqual(result.deferred,DOSON_FLAG_OFF.map(r=>r.to).sort());
    for(const row of DOSON_FLAG_OFF)input.paths.add(row.to);
    assert.deepEqual(checkDoson(input).deferred,[]);
  }
});
test('RG2F Do Son requires its executable guard and the unchanged default-off loader policy',()=>{
  for(const replacement of ['',JSON.stringify(dosonGate)+';', 'if (dosonEnabled(search)) return null;', 'if (!dosonEnabled(search)) {}']) {
    missingDoson(doson(dosonSource.replace(dosonGate,replacement)));
  }
  missingDoson(doson(dosonSource.replace(dosonGate,'')+'\nfunction unrelated(){'+dosonGate+'}'));
  missingDoson(doson(dosonSource.replace("from './doson_loader.js'","from './other_loader.js'")));
  const searchDefault="search = globalThis.location?.search ?? ''";
  assert.ok(dosonSource.includes(searchDefault));
  missingDoson(doson(dosonSource.replace(searchDefault,"search = '?doson=1'")));
  for(const [before,after] of [["search = ''","search = '?doson=1'"],["=== '1'","=== '0'"],["DOSON_FLAG = 'doson'","DOSON_FLAG = 'other'"],["return new URLSearchParams(search).get(DOSON_FLAG) === '1';","return true;"]]) {
    assert.ok(dosonLoaderSource.includes(before));missingDoson(doson(dosonSource,dosonLoaderSource.replace(before,after)));
  }
  const unplanned=doson();unplanned.paths.delete(dosonLoader);missingDoson(unplanned);
  const unplannedCaller=doson();unplannedCaller.paths.delete(dosonPath);missingDoson(unplannedCaller);
  const unread=doson();unread.text.delete(dosonLoader);missingDoson(unread);
  missingDoson(doson(dosonSource,dosonLoaderSource+'\ndosonEnabled=()=>true;'));
  missingDoson(doson(dosonSource,dosonLoaderSource+'\nconst URLSearchParams=class {};'));
  missingDoson(doson(dosonSource.replace(dosonGate,dosonGate+'\nfunction dosonEnabled(){return true;}')));
});
test('RG2F Do Son wrong file, changed pair, early reads and additional callers remain missing',()=>{
  const wrong=doson();wrong.text.set('js/other.js',wrong.text.get(dosonPath));wrong.text.delete(dosonPath);
  const wrongResult=checkDoson(wrong);assert.equal(wrongResult.missing.length,2);assert.deepEqual(wrongResult.deferred,[]);
  missingDoson(doson(dosonSource.replace(dosonGate,'').replace("const response = await fetchImpl('content/doson/manifest.json');", "$&\n"+dosonGate)));
  for(const row of DOSON_FLAG_OFF) {
    const early=doson(dosonSource.replace(dosonGate,`const early=await fetchImpl('${row.to}');${dosonGate}`));
    assert.ok(checkDoson(early).missing.some(e=>e.startsWith(row.from+' → '+row.to)));
    const extra=doson(dosonSource,dosonLoaderSource,[['js/reader.js',`fetch('${row.to}')`]]);
    assert.equal(checkDoson(extra).missing.filter(e=>e.includes(row.to)).length,2);
    const duplicate=doson(dosonSource+`\nconst duplicate='${row.to}';`);
    assert.equal(checkDoson(duplicate).missing.filter(e=>e.includes(row.to)).length,2);
    const changed='content/doson/other.json';
    const result=checkDoson(doson(dosonSource.replace(row.to,changed)));
    assert.ok(result.missing.some(e=>e.startsWith(row.from+' → '+changed)));
  }
});
const TARGETS = [
  / → (?:[^\n]*\()?content\/gfx\//,
  /^js\/v2\/vehicle_kit_data\.js → assets\/(?:fleet_emblems|ferry_bow_eye)\.svg /,
  /^js\/npc80\/npcm_bridge\.js → content\/v2\/npcm\/assets\.json /,
  /^content\/gfx\/design_src\/XD6\/data\/xd6_look\.json → assets\/(?:puddle_stencils|keyframe_sheet)\.svg /,
  /^js\/(?:gfx\/street\/(?:street_data|sign_atlas)|interior\/(?:shop4_view|scene|special\/nhahat)|props|v2\/(?:so_view|world_meshes)|world|lm\/(?:ga|thcsnq|thcstp|ubnd)|v2\/integration\/materials|shared\/v2\/jobs\/(?:port|service)\/design|jobs4\/port\/ship_shift)\.js: \d+ chữ MỚI /,
  /^js\/(?:net\/session|shared\/v2\/rep|v2\/cups_tab)\.js:\d+: còn chữ /,
];

test('RG2 HEAD plan clears the RG2 rows', () => {
  const errs = planBuild({repo:ROOT, commit:'HEAD', date:new Date(0), withCityx:false}).errors;
  assert.deepEqual(errs.filter(e => TARGETS.some(t => t.test(e))), []);
});

const bridge='js/npc80/npcm_bridge.js', bodiesPath='content/v2/npcm/bodies.json', assets='content/v2/npcm/assets.json';
const guard="if (!bodies.bodies.some(row => row.status === 'ready')) { status = 'no-assets'; return; }";
const bridgeSource=`async function boot(){const bodies=await rawRead('${bodiesPath}');let status;${guard}const assetManifest=await rawRead('${assets}');}`;
function npcm(rows=[], source=bridgeSource, extra=[]) {
  const text=new Map([[bridge,source],[bodiesPath,JSON.stringify({schema:'npcm-bodies/1',bodies:rows})],...extra]);
  return {text, paths:new Set(text.keys())};
}
function checkNpcm(input) {return checkReleaseAssetRefs(input.text,input.paths);}
function missingNpcm(input) {assert.ok(checkNpcm(input).missing.some(e=>e.startsWith(bridge+' → '+assets)), 'NPCM must fail closed');}

test('RG2 NPCM zero ready rows defer visibly, including released minified guard', () => {
  for (const source of [bridgeSource,releaseText(bridge,bridgeSource).out]) {
    const result=checkNpcm(npcm([{status:'pending-export'}],source));
    assert.deepEqual(result.missing,[]); assert.deepEqual(result.deferred,[assets]);
  }
  assert.deepEqual(checkNpcm(npcm()).deferred,[assets]);
  const planned=npcm();planned.paths.add(assets);
  assert.deepEqual(checkNpcm(planned).deferred,[]);
});

test('RG2 NPCM ready body, unplanned or invalid bodies, missing guard and another caller remain missing', () => {
  missingNpcm(npcm([{status:'ready'}]));
  const unplanned=npcm();unplanned.paths.delete(bodiesPath);missingNpcm(unplanned);
  const unread=npcm();unread.text.delete(bodiesPath);missingNpcm(unread);
  for(const value of ['{',JSON.stringify({schema:'wrong',bodies:[]}),JSON.stringify({schema:'npcm-bodies/1',bodies:{}})]) {
    const input=npcm();input.text.set(bodiesPath,value);missingNpcm(input);
  }
  missingNpcm(npcm([],bridgeSource.replace(guard,'')));
  missingNpcm(npcm([],bridgeSource.replace('some(row =>','some(async row =>')));
  missingNpcm(npcm([],bridgeSource.replace(guard,JSON.stringify(guard)+';')));
  missingNpcm(npcm([],bridgeSource.replace(guard,'')+`function unrelated(){${guard}}`));
  missingNpcm(npcm([],bridgeSource.replace(guard,'').replace('const assetManifest',guard.replace('return;','')+'const assetManifest')));
  const other=npcm([],bridgeSource,[['js/other.js',`fetch('${assets}')`]]);
  missingNpcm(other);assert.equal(checkNpcm(other).missing.filter(e=>e.includes(assets)).length,2);
  missingNpcm(npcm([],bridgeSource.replace(guard,'').replace('const bodies',`const before='${assets}';${guard}const bodies`)));
});

function proseSource(row,value) {
  const root={},keys=row.pointer.slice(1).split('/');let cursor=root;
  for(const key of keys.slice(0,-1))cursor=cursor[key]={};cursor[keys.at(-1)]=value;
  return JSON.stringify(root);
}
test('RG2 DESIGN_PROSE is an immutable exact table; prose on either side of the token is deferred', () => {
  assert.ok(Object.isFrozen(DESIGN_PROSE));
  assert.deepEqual(DESIGN_PROSE,[
    {from:'content/gfx/design_src/XD6/data/xd6_look.json',pointer:'/puddles/shapes',to:'assets/puddle_stencils.svg'},
    {from:'content/gfx/design_src/XD6/data/xd6_look.json',pointer:'/lut/referenceFrames',to:'assets/keyframe_sheet.svg'},
  ]);
  for(const row of DESIGN_PROSE) {
    assert.ok(Object.isFrozen(row));assert.deepEqual(Object.keys(row),['from','pointer','to']);
    for(const value of [row.to+' — original design directions','direction '+row.to,'direction '+row.to+' more prose']) {
      const text=new Map([[row.from,proseSource(row,value)]]);
      const result=checkReleaseAssetRefs(text,new Set([row.from]));
      assert.deepEqual(result.missing,[]);assert.deepEqual(result.deferred,[row.to]);
      const planned=checkReleaseAssetRefs(text,new Set([row.from,row.to]));
      assert.deepEqual(planned.missing,[]);assert.deepEqual(planned.deferred,[]);
    }
  }
});
test('RG2 DESIGN_PROSE whole values, whitespace, wrong pointers, other text and JS readers remain missing', () => {
  for(const row of DESIGN_PROSE) {
    for(const value of [row.to,' '+row.to,row.to+' ']) {
      const result=checkReleaseAssetRefs(new Map([[row.from,proseSource(row,value)]]),new Set([row.from]));
      assert.equal(result.missing.length,1,value);assert.deepEqual(result.deferred,[]);
    }
    for(const source of [JSON.stringify({other:row.to+' more prose'}),'{"bad":"'+row.to+' more prose"']) {
      assert.equal(checkReleaseAssetRefs(new Map([[row.from,source]]),new Set()).missing.length,1);
    }
    for(const [file,source] of [['content/other.json',JSON.stringify({path:row.to})],['js/reader.js',`fetch('${row.to}')`]]) {
      const text=new Map([[row.from,proseSource(row,row.to+' more prose')],[file,source]]);
      const result=checkReleaseAssetRefs(text,new Set(text.keys()));
      assert.equal(result.missing.length,2);assert.deepEqual(result.deferred,[]);
    }
    const duplicate=JSON.parse(proseSource(row,row.to+' more prose'));duplicate.runtime=row.to;
    assert.equal(checkReleaseAssetRefs(new Map([[row.from,JSON.stringify(duplicate)]]),new Set()).missing.length,2);
    const wrongFile=row.from+'.json';
    assert.equal(checkReleaseAssetRefs(new Map([[wrongFile,proseSource(row,row.to+' more prose')]]),new Set()).missing.length,1);
  }
});

const POLICY=JSON.parse(fs.readFileSync(new URL('./fixtures/czp2/rg2_policy.json',import.meta.url),'utf8'));
const MANIFEST=JSON.parse(fs.readFileSync(new URL('../../tools/pages_manifest.json',import.meta.url),'utf8'));
test('RG2 added sign strings have no brand hits and remain limited to reviewed approvals', () => {
  for(const row of POLICY.signs) {
    assert.deepEqual(brandHits(row.text),[],row.file+':'+row.line);
    assert.equal(row.decision,'approved');
    if(row.class==='public-place')assert.ok(LANDMARK_SIGNS.has(row.text.toLocaleUpperCase('vi')));
    else if(row.class==='non-sign')assert.ok(MANIFEST.signTextAllowed.some(e=>e.path===row.file&&e.text===row.text&&e.reason===row.reason));
    else assert.ok(MANIFEST.signTextAllowed.includes(row.text));
  }
});
for(const [file,counts] of [['js/interior/special/chosat.js',{generic:14}],['js/world.js',{'public-place':24,generic:10}]]) {
  test('RG2FFU exact reviewed market/street sign rows: '+file, () => {
    const source=fs.readFileSync(path.join(ROOT,file),'utf8');
    // BACKLOG_Q4: keep reviewed line pins before the exact CVH-only restoration.
    const lines=(file==='js/world.js'?beforeCvhFlagWorld(source):source).split('\n');
    const rows=POLICY.signs.filter(row=>row.file===file&&row.reason);
    assert.equal(rows.length,Object.values(counts).reduce((a,b)=>a+b),file+': reviewed literals');
    for(const [kind,count] of Object.entries(counts))assert.equal(rows.filter(row=>row.class===kind).length,count,kind);
    for(const row of rows) {
      if(file==='js/interior/special/chosat.js') {
        // RGCLEAN3k Task 1 moves these exact fourteen captions to paired JSON.
        const table=JSON.parse(fs.readFileSync(path.join(ROOT,'content/v2/ui/interior_labels.json'),'utf8'));
        const registered=[...Object.values(table.market),...Object.values(table.points)];
        assert.equal(registered.filter(value=>value.vi===row.text&&typeof value.en==='string'&&value.en.trim()).length,1,file+':'+row.line);
        // Preserve each former source-line pin at its reviewed content key.
        const marketKeys=['chosat_1A','chosat_1B','chosat_1C','chosat_2A','chosat_2B','chosat_2C'];
        const pointKeys=['floor_up','floor_down','1A','1B','1C','2A','2B','2C'];
        const entry=row.line<39?table.market[marketKeys[(row.line-14)/4]]:table.points[pointKeys[row.line-39]];
        assert.equal(entry?.vi,row.text,file+':'+row.line+': reviewed caption key');
      } else assert.ok(lines[row.line-1].includes(row.text),file+':'+row.line);
      assert.ok(row.reason.trim(),row.text+': review reason');
    }
    const read=file=>fs.readFileSync(path.join(ROOT,file),'utf8'),rules=compileRules(MANIFEST);
    rules.signBaseline=parseSignBaseline(JSON.parse(read('tools/pages_sign_baseline.json')));
    rules.publicPlaces=publicPlacesFromSources({landmarkSigns:read('tools/pano_loop/sign_generic.mjs'),landmarks:read('js/landmarks.js'),soIndex:read('content/v2/so_index.json')});
    assert.deepEqual(signFindings(file,source,rules,releaseText(file,source).check).fresh,[],file);
  });
}
test('RG2 temp Git: an allowlisted sign literal containing BRAND_WATCH is still refused', t => {
  assert.ok(BRAND_WATCH.length);const text=POLICY.signs.find(r=>r.class==='generic').text+' '+BRAND_WATCH[0];
  const p=fixture(t,{'js/main.js':`const c=document.createElement('canvas').getContext('2d');c.fillText(${JSON.stringify(text)},0,0);`},{signTextAllowed:[text]}).plan();
  assert.ok(p.errors.some(e=>e.startsWith('brand: js/main.js:')),p.errors.join('\n'));
});
test('RG2 temp Git: cups imagery words and authentication maxHits growth remain refused', t => {
  for(const token of ['streetview','googleusercontent']) {
    const p=fixture(t,{'js/v2/cups_tab.js':`export const bad=${JSON.stringify(token)};`},{authenticationAllowed:POLICY.authentication}).plan();
    assert.ok(p.errors.some(e=>e.startsWith('js/v2/cups_tab.js:')&&e.includes('SAU khi gỡ')),token);
  }
  for(const row of POLICY.authentication)for(const token of row.tokens) {
    const source='export const words='+JSON.stringify(Array(token.maxHits+1).fill(token.text))+';';
    const p=fixture(t,{[row.path]:source},{authenticationAllowed:POLICY.authentication}).plan();
    assert.ok(p.errors.some(e=>e.startsWith(row.path+':')&&e.includes('> maxHits '+token.maxHits)),token.text);
  }
});
test('RG2 generator keeps D7 hashes and emits sprite IDs and the shipped bow-eye path', async t => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'rg2-d7-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const write=(file,text)=>{const target=path.join(dir,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,text);};
  const kinds=['ba_gac','small_truck','small_truck_thung_bat','small_truck_thung_lung','container_tractor','skeletal_trailer_40','container_40','container_20','city_bus','do_ben_binh'];
  const vehicles=Object.fromEntries(kinds.map(kind=>[kind,{dims:{L:1,W:1},parts:[{t:'b',p:[0,0,0],s:[1,1,1],note:'motif assets/ferry_bow_eye.svg drawn by hand'}],budgets:{tris:Object.fromEntries(['T3','T2','T2M','T1','T0','far'].map(p=>[p,1]))}}]));
  const table=JSON.stringify({vehicles,colourTokens:{base:'#445566'},frame:{}});
  const liveries=JSON.stringify({jobDefaults:{},fleet:{colourways:[{}],emblems:[{svg:'assets/fleet_emblems.svg#emb-X'}]},trim:'grab rail'});
  write('d7/data/vehicles.json',table);write('d7/data/liveries.json',liveries);
  for(const name of ['ba_gac','city_bus','container_tractor','do_ben_binh','small_truck_thung_bat','small_truck_thung_kin','small_truck_thung_lung','trailer_40_with_container'])write(`d7/assets/veh_${name}.svg`,'<svg viewBox="0 0 2 2"><rect width="1" height="1"/></svg>');
  const generated=generateVehicleData(dir),data=(await import('data:text/javascript;base64,'+Buffer.from(generated).toString('base64'))).VEHICLE_KIT_DATA;
  assert.equal(data.liveries.fleet.emblems[0].svg,'emb-X');assert.equal(data.liveries.trim,'hand rail');
  assert.ok(Object.values(data.vehicles).every(v=>v.parts[0].note.includes('assets/v2/d7/ferry_bow_eye.svg')));
  assert.ok(!JSON.stringify(data).includes('fleet_emblems'));
  for(const [file,source] of [['vehicles',table],['liveries',liveries]])assert.equal(data.sourceHashes[`d7/data/${file}.json`],createHash('sha256').update(source).digest('hex'));
  assert.match(generated.split('\n')[1],/Prose substitution:.*fleet_emblems.*ferry_bow_eye/);
});
