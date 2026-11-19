// Rebuild all three requested report copies from local evidence, without
// converting incomplete coverage or inherited red tests into a clean-city claim.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const out='/Users/macstudio/hp-world-work/jobs-out/ROADCLEAR1';
const shared='/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED';
const read=p=>fs.existsSync(p)?fs.readFileSync(p,'utf8'):'';
const json=p=>JSON.parse(read(p)||'null');
const summary=json('E/roadclear-summary.json'),traffic=json('E/traffic-top20-comparison.json');
const tests=json('E/roadclear-tests/results.json')||[],latest=new Map(tests.map(r=>[[r.file,r.tier,r.mode,r.base].join(':'),r]));
const select=[...read('E/test-select-run.log').split('\n'),...read('E/test-select-resume.log').split('\n')].filter(l=>l.startsWith('TEST_SELECT'));
const originalStatus=json('E/selector-original-status.json'),resume=json('E/selector-resume-selection.json');
const resumeFinished=read('E/test-select-resume.log').split('\n').some(l=>l.startsWith('TEST_SELECT pass='));
const baseTests=json('E/base-checkout-regressions.json')||[];
const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',timeout:10000}).trim();
const commits=execFileSync('git',['log','--format=%h %s','32ef7417e4f04e4e05337fb98557b674cb937056..HEAD'],{encoding:'utf8',timeout:10000}).trim().split('\n').join('; ');
const version=json('E/dist/version.json');
const fence=String.fromCharCode(96).repeat(3);
const metric=(tier,mode,base=false)=>{
 const file=base?'E/base-checkout-regression-t'+tier+'-'+mode+'.log':'E/roadclear-tests/roadclear1_surfaces.test.mjs.t'+tier+'.'+mode+'.log';
 return Object.fromEntries(read(file).split('\n').filter(l=>/^ROADCLEAR1_(DECORATION|PAVING) /.test(l)).map(l=>{const i=l.indexOf(' ');return [l.slice(0,i),JSON.parse(l.slice(i+1))];}));
};
const countRows=[1,3].map(t=>{
 const a=metric(t,'plain',true),b=metric(t,'plain');return `| ${t} | ${a.ROADCLEAR1_DECORATION?.instances??'?'} → ${b.ROADCLEAR1_DECORATION?.instances??'?'} | ${a.ROADCLEAR1_DECORATION?.offenders??'?'} → ${b.ROADCLEAR1_DECORATION?.offenders??'?'} | ${a.ROADCLEAR1_PAVING?.offenders??'?'} → ${b.ROADCLEAR1_PAVING?.offenders??'?'} |`;
}).join('\n');
const area={};for(const r of summary.removed){const row=area[r.area]||={posts:0,strips:0,pools:0};row[/posts/.test(r.kind)?'posts':/edges/.test(r.kind)?'strips':'pools']++;}
const areaRows=Object.entries(area).map(([k,v])=>`| ${k} | 0 | ${v.posts} | ${v.strips} | ${v.pools} |`).join('\n');
const cls=['ON_CARRIAGEWAY','KERB_OVERLAP_CANDIDATE','NO_ROAD_HIT'];
const kindRows=Object.keys(summary.before.counts).map(k=>`| ${k} | ${cls.map(c=>`${summary.before.counts[k][c]||0} → ${summary.after.counts[k]?.[c]||0}`).join(' | ')} |`).join('\n');
const views=json('tools/qa/roadclear/views.json'),unique=views.filter(v=>!v[0].endsWith('_day'));
const viewRows=unique.map((v,i)=>`| ${i+1} | ${v[0]} | ${v[2][0].toFixed(1)}, ${v[2][2].toFixed(1)} | [before](${shared}/ROADCLEAR1-before-t3-survey/${v[0]}.jpg) / [after](${shared}/ROADCLEAR1-after-t3-survey/${v[0]}.jpg) |`).join('\n');
const receipts=[];for(const tier of [3,1])for(const phase of ['before','after']){
 const r=json(`${shared}/ROADCLEAR1-${phase}-t${tier}-survey/receipt.json`);if(r)receipts.push({tier,phase,errors:r.errors,frames:r.frames.length,medianMs:Math.max(...r.frames.map(f=>f.frameMs.median)),p95Ms:Math.max(...r.frames.map(f=>f.frameMs.p95))});
}
const gpuRows=receipts.map(r=>`| ${r.tier} | ${r.phase} | ${r.frames} | ${r.errors.length} | ${r.medianMs.toFixed(1)} | ${r.p95Ms.toFixed(1)} |`).join('\n');
const gateFiles=[...new Set(tests.filter(r=>!r.base).map(r=>r.file))];
const gateRows=gateFiles.map(f=>`| ${f} | ${['plain','preload'].map(m=>{const r=latest.get([f,3,m,false].join(':'));return r?r.status===0?'PASS':'RED (see classification)':'NOT RUN';}).join(' | ')} |`).join('\n');
const selectorNotes=json('E/selector-base-notes.json')||{};
const selectorBases=(json('E/selector-base-results.json')||[]).map(r=>({...r,...selectorNotes[r.file]}));
const buildBase=(json('E/reference-gates/results.json')||[]).find(r=>r.file==='tests/pages/build_pages.test.mjs'&&r.mode==='plain');
if(buildBase&&!selectorBases.some(r=>r.file===buildBase.file))selectorBases.push({file:buildBase.file,status:buildBase.base?.status,note:'base: the same unchanged D_portrait_man_ga.webp asset-size assertion (10650 versus 42648); both direct-reference modes also reach the five-minute deadline on branch and base. Bounded red, not PASS.'});
const selectorRows=selectorBases.map(r=>`| ${r.file} | ${r.status===0?'PASS on base':'RED on base'} | ${r.note||'see log'} |`).join('\n');
const referenceRows=json('E/reference-gates/results.json')||[];
const referenceFailures=referenceRows.filter(r=>r.branch.status!==0);
const referenceFiles=json('E/reference-gates/files.json');
const deltaRows=json('E/delta-gates-results.json')||[];
const deltaFailures=deltaRows.filter(r=>r.branch.status!==0);
const finalPlan=json('E/test-select-final.json');
const cleanup=json('E/i1e-owned-cleanup-actions.json')||[];
const text=`# ROADCLEAR1 report

**Partial delivery; the city-wide zero-offender / zero-blocked-step gate is not met.** The completed changes remove erroneous night-park posts/strips and the sidewalk wedge at both city-side HVT ramp mouths. This report does not certify every road, landmark, collider or sidewalk.

## Scope and source

- Worktree/branch: ROADCLEAR1 / mac/ROADCLEAR1. Pinned base: 32ef7417e4f04e4e05337fb98557b674cb937056. No noibo comparison, push, release, deployment, production access or child agents.
- Commits: ${commits}. Report generated at HEAD ${commit}; packaged version: ${JSON.stringify(version)}.
- js/main.js remains 1798 lines. No edits to mapdata, schools/campus, CSS, protocol or server. E/ is ignored and not committed.

## Completed rules

1. night_parks formerly trusted axis-aligned GARDENS rectangles which cross real streets. Before emission, each physical post and decorative strip now tests its entire scaled footprint against the production road query and HVT bridge envelope, including the middle of long bars and a 0.12 m setback. Invalid park decoration is dropped; valid instances retain their matrices/order. These decorative fixtures belong in parks, so they are not moved into arbitrary sidewalk slots. No manual ID deletion.
2. A removed post loses its own light pool. Lighting from valid trees/posts may legitimately illuminate asphalt; its placement matrices and colors are preserved byte-for-byte. The original PARK1 static triangle ledger still passes without a count repin. This supersedes the first, overly broad candidate which removed all road-overlapping pools.
3. bridge_clearance exposes candidates from its existing spatial index. clipBridgePaving subtracts each height-aware bridge prism from roadnet sidewalk triangles, interpolating all position/normal/UV/material attributes and retaining sidewalks beneath high decks. It clips surfaces, not whole tiles. The two world hooks operate before mesh emission. Deck asphalt, lane markings, existing bridge edge/parapet geometry, traffic graph, colliders and movement functions are unchanged. There is no covering overlay or z-fighting patch. Ground-only paving intersections and other authored plaza surfaces remain outside this completed fix.

## Numeric regression: completed producers

Independent probes use the actual emitted geometry and production road queries. Paving is rasterised at ≤0.15 m, with >0.15 m horizontal penetration and 1 mm tolerance at the buried height-cut boundary. The new test self-loads register as its first statement.

| Tier | Physical night instances before → after | Physical night road overlaps before → after | HVT sidewalk triangles overlapping ramps before → after |
| --- | ---: | ---: | ---: |
${countRows}

Three new behavioral assertions pass in plain and preloaded mode on both tiers: physical footprint clearance, ramp paving clearance, and exact preservation of valid tree lighting / removal of orphan pools. Both defect assertions fail on the actual pinned-base checkout in both modes and tiers (${baseTests.length}/4 runs recorded; see base-checkout-regressions.json). The source provenance test also passes in both modes.

At tier 3, ${summary.removed.length} instances are removed: 52 posts, 80 strips, 21 orphan pools; 0 moved. Of the 132 physical removals, 129 intersect the road and three violate the additional setback. Every other audited tree/prop footprint record is unchanged, including its publication order (SHA-256 ${summary.after.nonNightFootprintHash}).

These are named park areas, not administrative district totals; district-wide classification is NOT DONE.

| Park area | Moved | Posts removed | Strips removed | Orphan pools removed |
| --- | ---: | ---: | ---: | ---: |
${areaRows}

## City inventory and movement: incomplete acceptance coverage

The first pre-change census and movement sweep are saved in inventory-before.json.gz. The expanded night-light census replays the immutable pinned base and is saved in inventory-before-expanded.json.gz, with offenders-before.svg. The final counterpart is inventory-after.json.gz and offenders-after.svg in ${out}. Full footprints, mesh names, sample coordinates and nearby colliders are retained in the JSON.

The table below is a **tier-3 screening census**, not a count of certified defects: it covers ordinary trees and near-LOD prop instances, plus night decoration. Trees use 0.45/0.55 m trunk-disc approximations; prop footprints come from the existing geometry helper. It does not yet subtract legitimate parking bays/medians, classify every landmark/building mesh, distinguish crossings, validate 1.2 m walking corridors, apply every green shader deformation, or prove >0.10 m kerb penetration. “No road hit” does not mean OK. Light pools/banners may overlap a road without being physical obstacles. ON A CROSSING and WALK WIDTH <1.2 m are **UNMEASURED**, not zero.

| Kind | Centre on carriageway before → after | Kerb-overlap candidates before → after | No road hit before → after |
| --- | ---: | ---: | ---: |
${kindRows}

The production tryMove/resolveAll functions were extracted unchanged from main.js and exercised in the real tier-3 offline world fixture, both directions, radius 0.45/0.8/1.25 m. Coverage is the 1750 m core, ground street lane half-width centres and both sidewalk centrelines, 2 m station spacing / 0.4 m steps. This is **not yet every lane of every multi-lane street**, and the fixture explicitly has NQ/v2 off. A tier-1 city movement sweep is NOT DONE. Block attribution currently identifies nearby circle colliders; footprint/landmark and guard attribution is incomplete.

| Mode | Blocked/deflected before | After | After with nearby circle collider |
| --- | ---: | ---: | ---: |
| Walk, r=0.45 | 11708 | ${summary.after.movement.byRadius['0.45'].samplesBlocked} | ${summary.after.movement.byRadius['0.45'].nearbyCircle} |
| Motorbike, r=0.8 | 2710 | ${summary.after.movement.byRadius['0.8'].samplesBlocked} | ${summary.after.movement.byRadius['0.8'].nearbyCircle} |
| Car, r=1.25 | 5904 | ${summary.after.movement.byRadius['1.25'].samplesBlocked} | ${summary.after.movement.byRadius['1.25'].nearbyCircle} |
| Total / 452128 steps | 20322 | ${summary.after.movement.blocked} | 16898 |

The complete movement result is byte-identical before/after (${summary.movementIdentical}; SHA-256 ${summary.after.movement.hash}). Broad collider deletion would also erase real walls/rails without a mesh-owner mapping, so it is not included. The existing HVT production movement sweep remains green; no city-wide zero is inferred from it.

## Packaged real-GPU evidence

Dry runs used HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist. The base package uses the explicit pinned SHA. The deliberate false wrangler command causes exit 2 after successfully producing the dist; no credentials are read and no deployment runs. Final package: 4642 files, 1374.2 MB. All game captures use gpulock and native Apple M5 Ultra / ANGLE Metal, ephemeral local HTTP ports, server=off and blocked external requests.

T3 PC and mobile/touch qaTier=1 use 1280×720 captures. Four comparison sheets, each <0.5 MB, are in ROAD_SHARED. These are contact sheets of actual captures, not generated game imagery. Twelve surveyed locations are shown; they are not certified as the city's twelve worst locations because the global inventory is incomplete. The HVT city-side ramp mouth is first; it and the central-strip crossing have both day and night views.

| # | View | Target x,z | Tier-3 pair (tier-1 pairs use the same basename) |
| --- | --- | --- | --- |
${viewRows}

| Tier | Package | Frames | Page/console errors | Largest median frame interval, ms | Largest p95, ms |
| --- | --- | ---: | ---: | ---: | ---: |
${gpuRows}

These are short, capped frame-cadence observations, not an uncapped GPU benchmark. No cadence regression is observed at the captured views. The continuous real-input motorbike route through four main streets is **NOT DONE**; still camera captures do not substitute for it. PROMO_SHARED/ROAD_NOTE.txt received the first owner-ramp pair at 22:04:42 +07 (first saved census log: 21:57:33 +07); a final note supersedes the earlier lighting counts.

## Traffic and diagnostics

- Existing traffic_jam_metrics ran a 16-bubble survey, then the twenty junctions with the highest observed physical crossing counts, for three simulated minutes each on base and branch. All twenty have 0 vehicle overlap and 0 wrong-way samples. Non-timing results are identical: ${traffic?.identical}. Only wallS and fleet.ms are excluded from equality. The existing absolute jam acceptance still fails identically on base (${traffic?.afterAcceptance.failures.length} findings); this is a regression comparison, not certification of long-run traffic flow. Full results and the selection definition are in traffic-top20-*.json.
- tools/diag.mjs on the final local packaged branch: all entity/vehicle/traffic checks clean, native Metal, 0 JS errors (diag-final.log).
- tools/waterbfs.mjs: all five destinations reachable; water_debug.png in the external results folder.

## Tests

All 24 changed JavaScript/ESM files pass node --input-type=module --check through stdin. git diff --check is clean; a byte-prefix comparison confirms KNOWLEDGE.md is append-only. See final-source-check.json.

Required gates were run one file at a time, plain and preloaded. Final reruns cover the narrowed lighting filter and the PARK1 preservation ledger.

| File | Plain T3 | Preloaded T3 |
| --- | --- | --- |
${gateRows}

The direct-reference search found ${referenceFiles?.files.length??'?'} test files. After reusing the named gates above, it completed ${referenceRows.length} additional file/mode runs (${referenceFailures.length} red; every red is immediately replayed on the actual pinned base in the same mode). See reference-gates/results.json and its individual logs for assertions, missing fixture details and base comparison. Legacy plain-mode module-resolution failures also reproduce on the base. build_pages hits the same old asset-size assertion and/or the five-minute per-file deadline; this bounded run is not reported as a pass. These checks supplement the named gates and the transitive selector; they do not run the full suite.

The final dependency plan selects ${finalPlan?.selected?.length??'?'} files, full=false. The eleven files added relative to the earlier saved 868-file plan were also run separately in both modes (${deltaRows.length} file/mode runs, ${deltaFailures.length} red); this conservatively covers the delta from the running 873-file selector. All eleven pass in their selector-normal mode; the extra plain-mode gfx_bench check fails identically on the base because it requires the preload. See delta-gates-results.json. The incidental source-registry correction and final provenance assertion are included in those reruns.

centralstrip_integration is also red on the pinned base (old per-frame updater/whole-scene oracle). park1_world is red on the base's unrelated js/lm/kit.js hash; its PARK1 triangle/call provenance assertions pass on the final branch. No unrelated oracle is weakened. Full logs are under E/roadclear-tests, copied with the handoff evidence. Base classification propagates through child tier fixtures and is also backed by a real detached base checkout.

The required Mac selector uses the pinned base, a 5400-second timeout and its Mac-wide test slot. Waiting is not a failure reason. The full suite was not requested or run. Selected legacy browser tests run headless as selected; their rendering mode is not used as hardware proof.

${originalStatus?.exitCode===124?`The original CLI reached its outer 90-minute timeout during ${originalStatus.interruptedFile}; it did not emit a completed aggregate line. Its first four groups finished, and ${resume?.precedingServerFiles.length??'?'} earlier server files completed before that interrupted file. The saved process argv verifies the original server selection. A separate 10800-second invocation resumes the ${resume?.files.length??'?'}-file suffix from the interrupted file, using the same installed selector runTests, quarantine, serial configuration and Mac-wide slot manager. The one later-added server file was already green in the delta runs. The TEST_SELECT aggregate below belongs to this resumed suffix, not to a fictitious uninterrupted whole run. Original and resumed logs, selection, status and the small resume wrapper are included in the handoff.${resumeFinished?'':' The resumed suffix is queued/running at this draft generation; its aggregate is still pending.'}`:''}

The inherited I1e Linux /proc cleanup failed identically on base and branch and left its own interval fixtures running. Cleanup receipts record creation time, current descendant chain to this session and cwd inside this worktree for each of ${cleanup.length} literal PIDs before SIGTERM. Those fixture-cleanup signals targeted neither a selector/test runner nor any process from another job; the I1e assertions and source stayed unchanged. The original selector's later outer timeout is recorded separately above.

${fence}text
${select.filter(l=>/TEST_SELECT_INFO|TEST_SELECT pass=|TEST_SELECT_DARWIN_SKIP/.test(l)).join('\n')||'Selector result pending'}
${fence}

${selectorRows?'Selected-test base replays:\n\n| File | Base result | Classification |\n| --- | --- | --- |\n'+selectorRows:'Selected-test failure classification: see test-select-run.log; final base replays are recorded separately when available.'}

## Test oracles updated

- tests/hvt1_oracles.mjs:2 and :26: add the separately proven ROADCLEAR1 undo step before the existing HVT1 undo. Before: HVT1 directly reconstructed the old world source. After: remove exactly the two marked paving-hook additions first, then run the unchanged HVT1 reconstruction. Authority: this task's fifth surface class and required provenance pattern for minimal world-owned generator hooks. tests/roadclear1_provenance.test.mjs recovers the entire base world SHA cb6cc1bdda35eb5ddeee57fcac259d1f8ffac30e92d0c5ead787b42bd4798d0f and rejects missing, duplicated or unrelated edits. Existing HVT1/THCSNQ1 hashes remain unchanged.
- No other existing test assertion, source hash, tree hash or traffic payload pin is changed.

## Incidental

- js/gfx/street_qa/plans.js:117 adds one source-registry row for js/road_clearance.js. The static bake-closure test found the new dependency missing. Authority: the task's CENSUS INCIDENTAL exception (one line; no assertion logic changed). The existing streetbake2_sources test now passes in both modes, and the new provenance test removes that exact row and recovers the pinned-base registry hash b0f304678f551c9a3bfb09daa9975f131c3414be7dcd2d3451c93e537942ee8e. See *.registry-plain/preload.log.

## NOT DONE

- Complete five-class inventory for every placed instance, true footprint ownership, parking/median/equipment exceptions, administrative district totals and ranked city-wide worst spots.
- Zero carriageway/crossing/kerb offenders for all spawners, nearest-valid sidewalk relocation, the 1.2 m corridor rule, parked vehicle/bay and shop-line rules, landmark street clear zones, building footprint trimming and orphan collider repair.
- Zero blocked steps over every lane and sidewalk at both tiers with complete instance attribution. The measured core still has 20322 failed probes.
- Ground-road/median/plaza/landmark paving clipping beyond the emitted roadnet sidewalks at bridge approaches; explicit generic kerb regeneration for those remaining surfaces.
- The continuous four-street real-input ride and outer-ring audit.

These omissions, not Mac slot waiting or inherited test failures, prevent city-wide acceptance. The two completed producer fixes and their evidence can be reviewed independently; do not advertise this branch as a fully cleared city.

STATUS: NO-GO: city-wide inventory/rules remain incomplete and 20322 core movement probes still fail.
`;
for(const p of ['docs/ROADCLEAR1_REPORT.md','E/ROADCLEAR1_REPORT.md',path.join(out,'ROADCLEAR1_REPORT.md')]){fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,text);}
console.log('ROADCLEAR1_REPORT '+JSON.stringify({bytes:Buffer.byteLength(text),selectorComplete:select.some(l=>l.startsWith('TEST_SELECT pass=')),copies:3}));
