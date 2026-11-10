import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { lexJavaScript } from '../tools/ci_brand_grep.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = p => readFileSync(join(root, p), 'utf8').replace(/\r\n/g, '\n');
const fold = s => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase();
const denied = [
  /(?:^|[^a-z0-9])x(?:46|81)(?:[^a-z0-9]|$)/,
  /\bhai quan\b/, /quan khu\s*3/, /quan chung/, /\bhai thanh\b/,
  /bo tu lenh/, /ban (?:chi huy quan su|chqs)/,
  /cong an (?:thanh pho|tp[. ])/, /kiem dinh hai quan/,
  /khu tap the quan doi/, /ktt quan doi/, /doanh trai quan doi/,
  /nhakhach_qk3|dbp_haiquan|cb_nhakhach_haiquan|cb_conso_hanghai/,
  /bs_tuongx46_dai|bs_bietthu_x46/,
  /bs_arcade_benbinh|tx_pdp_villa306|congso_tambac/,
  /w2_banchqs|v2_cong_haithanh|v2_haithanh_bld|ts_ngo126a/,
];
function files(dir) {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
}
const hash = s => createHash('sha256').update(s).digest('hex');

test('SENS1: shipped code/data/sign sources contain no unit names or retired identities, including unaccented forms', async () => {
  for (const example of ['HẢI QUÂN', 'Nha khach Hai quan', 'BỘ TƯ LỆNH', 'Ban CHQS', 'x46_gate']) {
    assert.ok(denied.some(r => r.test(fold(example))), example);
  }
  const hits = [];
  for (const file of [...files('js'), ...files('content'), 'tools/pages_manifest.json']) {
    if (!/\.(?:js|mjs|json|csv|txt|html|svg)$/i.test(file)) continue;
    // “hai quán” = two food stalls, an unrelated authored talent title. Preserve
    // those exact accented words before folding; unaccented unit names still fail.
    let source=read(file);
    // build_pages removes JS comments before publication. Scan every remaining
    // token, including identifiers and all canvas/atlas source string literals.
    if (/\.[cm]?js$/i.test(file)) source=lexJavaScript(source).spans.map(p=>
      p.kind==='comment'?' ':source.slice(p.start,p.end)).join('');
    const text = fold(source.replace(/\bhai quán\b/giu,'two-food-stalls'));
    for (const pattern of denied) if (pattern.test(text)) hits.push(`${file}: ${pattern}`);
  }
  // Generator input-matching regexes may recognize withheld names, but none
  // may be emitted by the sign-atlas vocabulary.
  const {GENERIC_SIGN_WORDS,LANDMARK_SIGNS} = await import('../tools/pano_loop/sign_generic.mjs');
  for(const text of [...GENERIC_SIGN_WORDS,...LANDMARK_SIGNS])
    for(const pattern of denied) if(pattern.test(fold(text))) hits.push(`sign vocabulary: ${text}`);
  assert.deepEqual(hits, [], hits.join('\n'));
});

test('SENS1: all 13 decisions build deterministically; withheld sites build nothing', async () => {
  const { GENERAL_SITES } = await import('../js/general_sites.js');
  const { sitePlan, buildGeneralSite } = await import('../js/lm/general_compound.js');
  const THREE = await import('../lib/three.module.js');
  assert.equal(GENERAL_SITES.length, 13);
  assert.deepEqual(GENERAL_SITES.map(s => s.id).sort(),
    ['I036','I037','I038','I058','I059','I061','I062','I063','I072','I117','P011','P055','P061']);
  for (const site of GENERAL_SITES) {
    const a = sitePlan(site.id), b = sitePlan(site.id);
    assert.deepEqual(a, b, site.id);
    assert.ok(Object.isFrozen(a));
    const first = buildGeneralSite(site.id, { THREE, groundHeight: () => 2 });
    const second = buildGeneralSite(site.id, { THREE, groundHeight: () => 2 });
    const geometry = g => {
      g.updateMatrixWorld(true);
      const meshes = [];
      g.traverse(o => { if (o.isMesh) {
        assert.equal(o.geometry.type, 'BoxGeometry', site.id);
        assert.equal(o.material.map, null, site.id);
        meshes.push({ name:o.name, position:[...o.geometry.attributes.position.array],
          index:[...o.geometry.index.array], matrix:[...o.matrixWorld.elements] });
      } });
      return meshes;
    };
    assert.deepEqual(geometry(first), geometry(second), site.id);
    if (site.blocked) {
      assert.equal(a.parts.length, 0, site.id);
      assert.equal(first.children.length, 0, site.id);
    } else {
      assert.ok(first.children.length >= 6, site.id);
      assert.ok(a.parts.some(p => p.kind === 'gate'), site.id);
      assert.ok(a.parts.some(p => p.kind === 'mass'), site.id);
      assert.ok(a.parts.every(p => ['wall','gate','mass','roof','window','sign','canopy','pump'].includes(p.kind)));
      assert.ok(a.parts.filter(p => p.text).every(p => ['NHÀ KHÁCH','CÂY XĂNG','TRỤ SỞ CƠ QUAN'].includes(p.text)));
    }
  }
});

test('SENS1: withheld proposal names cannot return when the parent approval is flipped', async () => {
  const data = JSON.parse(read('content/gfx/xd7/placement.json'));
  data.approved = true;
  for (const id of ['stop.ring_a.1347d860','stop.ring_a.d3319c41','stop.ring_b.7472d226']) {
    const stop=data.stops.find(s=>s.id===id);
    assert.equal(stop.name, null, id);
    assert.equal(stop.row.name, null, id);
  }
  const { publicStopName, WITHHELD_CANDIDATES, publicMapText } = await import('../tools/site_publication.mjs');
  for(const id of WITHHELD_CANDIDATES) assert.equal(publicStopName(id,'A new name'),null);
  assert.equal(publicStopName('public','Cảng Hải Phòng'),'Cảng Hải Phòng');
  assert.equal(publicMapText(read('js/mapdata.js')),read('js/mapdata.js'));
  for(const name of ['NHÀ MÁY X46 - HẢI QUÂN','Nha khach Hai Quan','Cổng Hải Thành','Hải Thành','Ban CHQS quận Lê Chân','X46_gate'])
    assert.equal(publicMapText(JSON.stringify({name})), '{"name":""}');
  assert.equal(publicMapText(JSON.stringify({name:'Hai quán ăn'})),JSON.stringify({name:'Hai quán ăn'}));
});

test('SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base', () => {
  const baseline = JSON.parse(read('tests/fixtures/SENS1_preservation.json'));
  for (const [file, expected] of Object.entries(baseline.files)) assert.equal(hash(read(file)), expected, file);
  const world = read('js/world.js');
  for (const span of baseline.world) {
    const a = world.indexOf(span.start), b = world.indexOf(span.end, a + span.start.length);
    assert.ok(a >= 0 && b > a, span.name);
    assert.equal(hash(world.slice(a, b)), span.sha256, span.name);
  }
  assert.equal(hash(read('js/anchorwalls.js').split('\n').filter(l => !l.trimStart().startsWith('//')).join('\n').replace(/\n$/, '')),
    baseline.anchorwalls, 'shared port boundary geometry');
});

test('SENS1: replacement envelopes cover retired entrances without swallowing port buildings', async () => {
  const { generalizedAt, generalizedFootprint, publicWallPieces, GENERAL_ENVELOPES, GENERAL_FRONTAGES, siteContains, siteRing } = await import('../js/general_sites.js');
  const entrance=GENERAL_FRONTAGES.find(b=>b.id==='I036');
  // Both generated pillars and the gate centre must be suppressed, not just
  // the manual building entrance. This is the gate found by the paired shots.
  for(const offset of [-2.08,0,2.08]) assert.ok(siteContains(entrance,
    -616.9+Math.cos(-2.3615)*offset,-769.7+Math.sin(-2.3615)*offset));
  for(const [x,z] of [[636,-560],[775,-954],[800,-854]])
    assert.equal(GENERAL_FRONTAGES.some(b=>siteContains(b,x,z)),false,'port frontage');
  for(const [x,z] of [[-617.4,-782.8],[-601.98,-754.93],[966.21,-453.16],[-768.7,18.24],
    [525,-440],[635,-748],[642,-802],[497.2,-411.4],[-314,731]]) assert.ok(generalizedAt(x,z,3),`${x},${z}`);
  for(const [x,z] of [[636,-560],[612,-640],[600,-600],[775,-954],[800,-854]]) assert.equal(generalizedAt(x,z,3),false,`${x},${z}`);
  for(const b of GENERAL_ENVELOPES) {
    assert.ok(generalizedFootprint(siteRing(b)));
    assert.ok(generalizedAt(b.x,b.z));
  }
  // All four corners and the centre can be outside a crossed site.
  assert.ok(generalizedFootprint([[-850,-803],[-500,-803],[-500,-802],[-850,-802]]));
  assert.equal(generalizedFootprint([[1000,1000],[1001,1000],[1001,1001]]),false);
  const ordinary={ax:1000,az:1000,bx:1000,bz:1010,L:10,s0:0,s1:10,gateStart:true,gateEnd:false};
  assert.equal(publicWallPieces([ordinary])[0],ordinary,'unaffected boundary object retained');
  const cross={ax:600,az:-850,bx:700,bz:-850,L:100,s0:0,s1:100};
  assert.equal(publicWallPieces([cross])[0],cross);
  const clipped=publicWallPieces([{ax:655,az:-820,bx:655,bz:-690,L:130,s0:0,s1:130}]);
  assert.ok(clipped.length);
  assert.ok(clipped.every(p=>!generalizedAt((p.ax+p.bx)/2,(p.az+p.bz)/2,3)));
  const world=read('js/world.js');
  assert.match(world,/generalizedFootprint\(P\)[^\n]*generalData\.dead\[b\]=1/);
  assert.match(world,/skipRings: \[\.\.\.GENERAL_ENVELOPES\.map\(b => siteRing\(b, 3\)\)/);
  assert.match(world,/\.\.\.GENERAL_FRONTAGES\.map\(b => siteRing\(b\)\)/);
  assert.match(world,/lmSolid\(ring,key\); world\.lmMasses\.push/);
});

test('SENS1: compound collision and spawning footprints expose closed scenery only', async () => {
  const {GENERAL_SITES,GENERAL_ENVELOPES} = await import('../js/general_sites.js');
  const {buildGeneralSites} = await import('../js/lm/general_compound.js');
  const THREE=await import('../lib/three.module.js');
  const scene=new THREE.Scene(),colliders=[],claims=[],texts=[];
  const built=buildGeneralSites(scene,{THREE,groundHeight:()=>2,
    addCollider:(x,z,r)=>colliders.push([x,z,r]),claimPoly:(ring,kind,id)=>claims.push({ring,kind,id}),
    signMaterial:text=>{texts.push(text);return new THREE.MeshLambertMaterial();}});
  assert.equal(built.length,10);assert.equal(claims.length,12);
  assert.ok(colliders.length>100);
  assert.deepEqual([...new Set(texts)].sort(),['CÂY XĂNG','NHÀ KHÁCH','TRỤ SỞ CƠ QUAN']);
  const {footprintIndex}=await import('../js/footprints.js');
  const world={lmMasses:claims.map((c,i)=>({key:c.id,ring:c.ring,h:GENERAL_ENVELOPES[i].h}))};
  const fp=footprintIndex(world);
  for(const site of GENERAL_SITES.filter(s=>!s.blocked)) assert.equal(fp.blocked(site.x,site.z),true,site.id);
  for(const p of [[636,-560],[612,-640],[600,-600],[775,-954],[800,-854]]) assert.equal(fp.blocked(...p),false);
});
