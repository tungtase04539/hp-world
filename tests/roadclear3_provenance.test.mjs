await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const {beforeRoadclear3,ROADCLEAR3_HUNKS}=await import('../tools/qa/roadclear/roadclear3_provenance.mjs');
const {beforeLOWEND2}=await import('../tools/qa/lowend2/oracles.mjs'); // LOWEND2: replay the reviewed paving edits before the historic pin.
const {beforeROADCLEAR4}=await import('../tools/qa/roadclear/roadclear4_provenance.mjs'); // ROADCLEAR4 A: exercise old mutations on exact old hunks.
const sha=s=>createHash('sha256').update(s).digest('hex');
test('ROADCLEAR3: server road queries retain the base image dependency closure',async()=>{
 const {walkClosure}=await import('../server/test/fixtures/srvimg/closure.mjs');
 const {fileURLToPath}=await import('node:url');
 const closure=walkClosure(fileURLToPath(new URL('../',import.meta.url)));
 assert.deepEqual(closure.unresolved,[]);
 assert.deepEqual(closure.files.filter(row=>!row.included).map(row=>row.path),[
  'content/traffic/hvt_turnaround.json','js/hvt_turnaround.js','js/lm/cau_hoang_van_thu_turnaround.js',
 ],'only the three unchanged base image omissions remain; no client clearance imports');
});
for(const row of ROADCLEAR3_HUNKS)test('ROADCLEAR3: exact producer provenance on the pinned hotfix base: '+row.file,()=>{
 const source=beforeROADCLEAR4(beforeLOWEND2(readFileSync(new URL('../'+row.file,import.meta.url),'utf8'),row.file),row.file);
 assert.equal(sha(beforeRoadclear3(source,row.file)),row.baseSha256);
 assert.equal(sha(beforeRoadclear3(source.replace(/\r?\n/g,'\r\n'),row.file)),row.baseSha256,'CRLF checkout has the same exact source oracle');
 for(const h of row.hunks){assert.throws(()=>beforeRoadclear3(source.replace(h.after,''),row.file));assert.throws(()=>beforeRoadclear3(source.replace(h.after,h.after+h.after),row.file));}
 assert.notEqual(sha(beforeRoadclear3(source+'\n// unrelated mutation\n',row.file)),row.baseSha256);
});
test('ROADCLEAR3: the frozen CITYX triangle delta is only seam geometry; junctions, signals and pre-clip sidewalks are identical',async()=>{
 const file=new URL('../js/roadnet.js',import.meta.url),source=beforeRoadclear3(readFileSync(file,'utf8'),'js/roadnet.js');
 const absolute=source.replace(/from '(\.\/[^']+)'/g,(_,specifier)=>'from '+JSON.stringify(new URL(specifier,file).href));
 const before=await import('data:text/javascript;base64,'+Buffer.from(absolute).toString('base64'));
 const after=await import('../js/roadnet.js'),{roadDeps}=await import('../tools/gen_cityx.mjs'),{roads,deps}=roadDeps();
 const a=before.buildRoadNet(roads,deps),b=after.buildRoadNet(roads,deps),count=n=>[...n.tiles.values()].reduce((s,t)=>s+(t.roads?.index.length||0)/3+(t.sidewalk?.index.length||0)/3,0);
 assert.equal(count(a),148693,'unchanged published manifest oracle');assert.equal(count(b)-count(a),226,'only the mandated seam delta is added to legacy test oracles');
 assert.deepEqual(b.junctions,a.junctions);assert.deepEqual(b.signals,a.signals);
 for(const [key,tile]of a.tiles)assert.deepEqual(b.tiles.get(key).sidewalk,tile.sidewalk,'authored corner/sidewalk data before clipping: '+key);
});
