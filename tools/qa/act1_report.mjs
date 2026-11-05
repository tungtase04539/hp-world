import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {OUT,cli} from './act1_common.mjs';
const read=f=>JSON.parse(fs.readFileSync(path.join(OUT,f),'utf8'));
const s=read('evidence/summary.json'),g=read('evidence/gates.json'),tests=read('evidence/test-comparison.json');
const fmt=(n,d=3)=>Number.isFinite(n)?n.toFixed(d):'-';
const table=(heads,rows)=>'| '+heads.join(' | ')+' |\n| '+heads.map(()=> '---').join(' | ')+' |\n'+rows.map(r=>'| '+r.join(' | ')+' |').join('\n')+'\n';
const finalKite=s.kite.filter(r=>r.revision==='final'),baseKite=s.kite.filter(r=>r.revision==='base');
const portrait=finalKite.filter(r=>r.profile==='portrait');
const imageManifest=read('evidence/images.json');
const framings=s.chess.map(r=>{const name=(r.revision==='base'?'base-':'')+r.profile+'-summary.json',raw=path.join(OUT,'raw/chess',r.revision,name),archive=path.join(OUT,'evidence/chess',r.revision,name),data=JSON.parse(fs.readFileSync(fs.existsSync(raw)?raw:archive,'utf8')),c=data.cases.find(c=>c.table===r.table).captured.camera;return [r.revision+'/'+r.profile+'/'+r.table,c.pitchDeg,fmt(c.fov),fmt(c.distance),fmt(c.projectedWidth),fmt(c.projectedHeight),c.top,c.bottom];});
const framingTable=table(['Revision/device/table','Pitch','FOV','Distance m','Projected width px','Projected height px','Top reserve','Bottom reserve'],framings);
const assertionDiff=execFileSync('git',['diff','b5304f07','--','tests/j11_phone_fit.test.mjs','tests/j13b_pieces.test.mjs','tests/j13c_materials.test.mjs'],{encoding:'utf8'});
let md=`# ACT1 - real GPU activities polish

Updated ${new Date().toISOString()}. Worktree: fix/ACT1.

Mandatory numeric gates still failing: ${g.failed.map(c=>c.name).join('; ')||'none'}.
Missing measurement groups: ${g.missing.join('; ')||'none'}.
Item3 remains intentionally skipped. Item7 meets its numeric tests but its horse
silhouette still falls short of the design reference at the steep seat angle.

Preflight before the first commit was b5304f073b57f2447d62de66df15b4961f562e76.
Previous turns were interrupted by the provider rate limit. The continuation read
the existing commits, worktree changes, logs and completed GPU queue. The
original minute-210 deadline was missed; this report does not claim otherwise.

## Measurement contract and provenance

System Chrome, RTX 4060 Laptop, ANGLE D3D11, HPW_GPU=dgpu, HPW_GPU_SLOTS=1.
Every GPU browser ran through gpulock and closed in finally. Normal camera/visual
probes used real rAF. Phone 390x844 and 844x390 DPR3 TIER1; PC 1280x720 DPR1 TIER3.
The JSONs also record actual renderer pixel ratio (distinct from screenshot DPR).
No CPU image is visual acceptance. Geometry raster tests supplement the RTX proof.

Final server 18280; immutable b5304f07 source overlay 18281. The first baseline
full suite and all core before images were captured before product source edits.
Later supplementary before probes still used that immutable overlay. Source
hashes are retained in the chess summaries. Both revisions use identical assets.
evidence/chess-source-audit.json verifies each captured base/final product hash
against the immutable base or current worktree bytes.
The main checkout had only 23 older full GLBs and no lite assets; missing binaries
were hard-linked from the read-only pages/dist cache after verifying each pinned
Git storage hash or audio SHA256. This fallback deviates from the requested main
asset source but not its bytes. evidence/assets.json records the 2246 links.
No linked asset was edited, regenerated or committed. No shared pipeline changes.

GPU lock waits behind other jobs are recorded in the logs. The first completed
post-change GPU batch is preserved as candidate1-summary/gates/fps: it failed
one settle comparison, phone outline gap, light Knight fill and FPS. Those results
are not silently discarded. Later changes require fresh evidence.
The subsequent FPS batch stopped after three completed pairs with a connection
failure; interrupted2-fps.json retains every completed and interrupted run.
The final probe waits for the asynchronously mounted join button, records UTC
start/end and preserves browser errors even when a run throws.
All 20 final runs finish with zero JS/HTTP errors. The PowerShell wrapper returns 1
with gpulock DEP0190 on stderr; fps-completion.json preserves that wrapper status
and every run end timestamp. It is not reported as a successful shell exit.

## Item dispositions

1. **Portrait launch.** The .4s frozen orbit followed by omega14 added angular
   error to the framing spring. Start the orbit at t0 with omega5, keep the
   critically damped framing spring, use a 6-degree launch/flight cap and horizontal
   retreat target .82. A translation-only correction after simulation protects
   the actual rendered kite position. Base: up to${Math.max(...baseKite.filter(r=>r.profile==='portrait').map(r=>r.capFrames))} frames at8 degrees;
   ${baseKite.filter(r=>r.profile==='portrait').reduce((n,r)=>n+r.safe,0)}/${baseKite.filter(r=>r.profile==='portrait').reduce((n,r)=>n+r.total,0)} safe launch frames. Final: cap frames ${Math.max(...portrait.map(r=>r.capFrames))},
   max ${fmt(Math.max(...portrait.map(r=>r.max)))} degrees, safe ${portrait.reduce((n,r)=>n+r.safe,0)}/${portrait.reduce((n,r)=>n+r.total,0)}.
   The first candidate's square/night/run2 reached1 degree at1.48s but drifted to
   1.02 degrees with changing wind; the strict all-subsequent-frames settle test
   correctly rejected it (2.253s vs1.634s base). The original probe seeded wind
   before60 warmup frames; elapsed warmup varied between runs and changed launch
   wind phase. The corrected A/B probe sets the epoch at launch, still with real
   rAF/model dt. Original results remain in candidate1 artifacts. No timing
   threshold was relaxed; omega3/6 trials did not resolve that measurement issue.
   Node coverage: 3 wind seeds x7 yaws x20/30/60Hz plus4 committed RTX dt traces.
   Both the fixed-rate test and real dt replay fail on b5304f07.
   The first90 RTX launch frames have at most one yaw-velocity sign change.
   Three final runs have two later sub-.001-degree reversals after frame90 as
   wind evolves; the unbounded full-launch count is3 in those traces.
   Item1 is not accepted: square/day/run0 settles at5761.2ms against5453.9ms
   base (+307.3ms,7.3ms over the unchanged300ms allowance).
2. **Portrait restore.** The current matched baseline peaks at${fmt(Math.max(...baseKite.filter(r=>r.profile==='portrait').map(r=>r.restorePeak)))} degrees on RTX.
   Touch portrait now caps6 degrees; landscape and PC restore unchanged.
   Translation protects the avatar when the orbit outruns its restored aim.
   Completion is asserted within.5 degrees for all clocks; observed times below.
3. **Optional launch art: skipped.** Final first30-frame avatar/frame90 ratio
   ranges ${fmt(Math.min(...portrait.map(r=>r.avatarMinRatio)))}-${fmt(Math.max(...portrait.map(r=>r.avatarMinRatio)))}; base
   ${fmt(Math.min(...baseKite.filter(r=>r.profile==='portrait').map(r=>r.avatarMinRatio)))}-${fmt(Math.max(...baseKite.filter(r=>r.profile==='portrait').map(r=>r.avatarMinRatio)))}.
   The retreat keeps the close, initially opposing camera pose inside the required
   head/feet/kite planes. Enforcing70% size here conflicts with that protection
   without a separate camera path redesign. Fade unchanged; this remains weaker
   than the reference. Frame strips preserve the first half-second.
4. **PC launch.** Base had up to${Math.max(...baseKite.filter(r=>r.profile==='pc').map(r=>r.capFrames))} frames at15 degrees. Apply the launch spring and
   7.5-degree ceiling; final max ${fmt(Math.max(...finalKite.filter(r=>r.profile==='pc').map(r=>r.max)))}.
   Touch landscape, regular flight and PC restore retain their old branches.
5. **Outline.** Six night-only screen-expanded geometric hulls at TIER>=1 share
   the body's live matrices/colours/count, including moves, promotions and airborne
   captures. Normals weld across silhouette seams. Hull vertices are indexed and
   unused attributes removed; light-side vertices clip before rasterization.
   The expanded silhouette draws after the board and before opaque bodies, with
   depthWrite off; concave collars cannot paint through the wooden body. Width is
   1.5 renderer pixels (>=1 device pixel), TIER0 unchanged. Linear rim RGB is
   (.286,.195,.117): a30% increase confined to the extra outline, selected after
   the landscape sweep. Increasing width alone made sampling worse at a Bishop;
   that candidate was rejected. Boundary metric walks
   a1-device-pixel raycast of the actual expanded, double-sided hull, samples the
   lossless PNG and compares linear luminance to2x the dark cell on BOTH colours.
   Coverage/gap gates remain90%/3px. The body and outline budgets are separate.
   Item5 is not accepted: phone paired median FPS is -5.0803% against the -2%
   cost gate, despite passing continuity, contrast and rendered geometry budgets.
6. **Host PNG suite.** Opt-in --gpu uses shared openGame/PW_URL/system Chrome and
   full assets; box defaults remain conditional. Base smoothstep:240/240 contrast
   checks pass. Host base body medians (phone48,40,36; PC47,39,36) define the +/-3
   channel gate. The historical pow4 box table is superseded only for acceptance.
7. **Night shape/Knight.** Light-side emission follows world-space upward normal;
   dark emission and day factors stay exactly one. Knight processing tapers its
   head thickness, shears10mm and turns20 degrees with eyes/mane together. The
   authored path/data stay byte-identical and height/base/budget tests unchanged.
   Both light/dark facings at68/71 degrees TIER1-3 are now tested; the old new-test
   draft had checked only one facing and missed the light Knight. Day material
   is unchanged; the intended Knight silhouette change is also visible by day.
8. **AO.** Chess TIER2/3 lease .3 -> .12. Exact restore on exit, game change and
   cleanup, repeated leasing and external-owner protection all pass. C3/C4/D4
   darkness is measured individually and together at both tables; each must be
   <=.5 of base. Xiangqi AO unchanged; js/post.js untouched.
9. **Contrast gates.** One unchanged set: grazing rim/dark>=3; whole
   silhouette/light>=2; light/dark facing body>=2. Whole silhouette/dark is
   reference-only. Measurements cover all6 kinds on both square colours, both
   tables and all3 viewports, including the initial back/seventh-rank pieces.
10. **Coach matrix.** Idle and held walk/run at10/21h:250x54, two14/20px lines,
    close44x44, zero overlaps and no pair below8px. Awake controls remain visible.
11. **Coach motion.** Fixed y164 ('--lean-top +104px') in portrait prevents the
    old58->164 relocation. Normal and reduced-motion traces have zero changes and
    zero intermediate overlaps. No top animation is necessary; existing show/hide
    motion tokens are unchanged. PC/landscape CSS unchanged.
12. **Fish bag reachable.** Activities' Do cau & ban ca entry in life2.js passes
    leisure:fish,commerce:true. The mount's commerce branch bypasses the in-world
    fishing redirect and reaches hobby-fish-grid. Day/night screenshot evidence
    shows a340px bag row in a340px column sidebar. No source changes there.
13. **Inherited tests.** act_compact authored state counts and all4 j12b_spots
    tests pass on base/final. The missing-three/sharp, fonts, HUD Pages policy,
    copyright and activity-count box failures do not recur on the host. Exact
    remaining failures are listed below.

## Red/green and regression edits

- evidence/logs/act1-red-complete.log:25 deliberate failures on unmodified base.
- Camera detail: kite-close-base-red.log, kite-pc-base-red.log; green ACT1 and
  existing camera tests retained. No old camera cap/timing assertion was weakened.
- Chess/coach green: act1-continuation-green.log, ao-coach-commit-green.log and
  final regression/full logs. New outline mechanism and normal lift tests fail
  on base, as do the .12 AO lease and unconditional coach position assertions.
- j13b_pieces: exact child count6 -> tier>0?12:6. Body bounds11000/70000 unchanged.
- j13c_materials: both tier>=2?.73*.3:.73 -> tier>=2?.73*.12:.73. Restore unchanged.
- j11_phone_fit: top calc(max(env(safe-area-inset-top),12px) +46px) ->
  calc(var(--lean-top) +104px); conditional near-turn selector assertion becomes
  absence of that relocation; a new assertion requires one position/no animation.
- j13cF_game/acceptance/AO fixture: opt-in GPU paths only; old box imports, clock,
  flags and asset remapping stay behind !gpu. Host AO includes c4 in addition to
  the legacy array-mode c3/d4 region.

Exact old/new assertion text (only the intended position, mesh count and AO
multiplier changes; original camera harnesses and limits are unchanged):

\`\`\`diff
${assertionDiff}\`\`\`

Final ACT1 tests: 28/28. Required regression command: 372 pass, 0 fail, 1 skip
(373 total). Its chess/xiangqi perft and allocation checks pass. The full suite
comparison below uses the same external preload for base and final.

## Complete measurement tables

`;
md+=fs.readFileSync(path.join(OUT,'ACT1_TABLES.md'),'utf8').replace(/^# ACT1 measured tables\s*/, '');
md+='\n### Knight fill (real GPU projected area/minimum rectangle)\n\n';
const kb=read('evidence/base-knights.json').rows,kf=read('evidence/final-knights.json').rows;
md+=table(['Tier/pitch','Side','Base','Final','Reduction'],kf.flatMap(r=>r.pieces.map(p=>{const old=kb.find(x=>x.tier===r.tier&&x.pitch===r.pitch).pieces.find(x=>x.cell===p.cell);return [r.tier+'/'+r.pitch,p.side,fmt(old.fill),fmt(p.fill),fmt(old.fill-p.fill)];})));
md+='\n### AO per cell\n\n'+table(['Device/table','Cell','Base darkness','Final darkness','Fraction'],s.chess.filter(r=>r.revision==='final'&&r.ao).flatMap(r=>r.ao.cells.map(c=>{const b=s.chess.find(x=>x.revision==='base'&&x.profile===r.profile&&x.table===r.table);return [r.profile+'/'+r.table,c,fmt(b.ao.perCell[c],6),fmt(r.ao.perCell[c],6),fmt(r.ao.perCell[c]/b.ao.perCell[c])];})));
md+='\n### Rendered piece cost\n\n'+table(['Tier','Base draws/triangles','Final draws/triangles'],read('evidence/final-cost.json').runs.map(r=>[r.tier,'6/'+[10560,17872,37936,52688][r.tier],r.stats.pieces.calls+'/'+r.stats.pieces.triangles]));
md+='\n### Board framing (unchanged host API v1)\n\n'+framingTable;
const hud=path.join(OUT,'evidence/kite-hud.json');if(fs.existsSync(hud)){const h=read('evidence/kite-hud.json'),ratios=h.rows.flatMap(r=>r.samples.flatMap(s=>s.texts.map(t=>t.ratio)));md+='\nKite idle strip after its real6-second trigger: opacity.9, real GPU computed\ncontrast minimum '+fmt(Math.min(...ratios),4)+':1 across both themes and4 backgrounds.\n';}
md+='\n### Final test comparison by name\n\n'+table(['Revision','Tests','Pass','Fail','Skip','TODO'],[tests.base,tests.final].map((r,i)=>[i?'Final':'Base',...['tests','pass','fail','skipped','todo'].map(k=>r.counts[k])]));
md+='\nInherited exact failure names:\n\n'+tests.base.failures.map(n=>'- `'+n+'`').join('\n')+'\n\nFour A3 cases require absent A3_DESIGN_ROOT/A3_SOURCE_ROOT/A3_LITE_SOURCE_ROOT\nsource fixtures. J5 requires sparse-excluded audit/facade_fp.json. A16a memory is\na TODO. Four N1 pose cases changed skip->pass after verified assets were linked.\nNew failures: '+JSON.stringify(tests.newFailures)+'. Identical full-suite preload\nuses ports18290+2k/18291+2k, localhost18280 and the J10 Wasm flags. No NODE_OPTIONS\npreload is used for the targeted commands. Full/lite diag logs accepted-diag-full.log and accepted-diag-lite.log record RTX,\nzero JS errors and no failed GLB requests.\n';
md+='\n## Acceptance audit\n\n'+table(['Check','Pass','Details'],g.failed.map(c=>[c.name,'NO',JSON.stringify(c.details)]));
md+=`\n${g.checks.length-g.failed.length}/${g.checks.length} numeric checks pass; missing groups: ${JSON.stringify(g.missing)}.\nFPS uses5 fresh-browser AB/BA pairs per device,20s sampled after warmup, Chrome\nvsync/frame-limit disabled and the same QA-only frameDue=true response on both\nrevisions. No product scheduler edit and no other ACT1 heavy work during FPS.\nThe initial pair batch was highly variable and failed; the retained candidate1\nlogs show that limitation. A GPU lock alone does not eliminate host CPU noise.\n\n## Screenshots and visual critique\n\nAll sheets in evidence/quality derive from locked RTX lossless screenshots.\nThe 1x/4x outline crops preserve pixels (4x nearest-neighbour), as do the\nKnight native crops. Full-scene compatibility/Knight contact sheets use JPEG\nto stay below30MB; those presentation views are not pixel measurements.\nBefore is left, final is right.\n\n- *-dark-on-dark/light-crop-1x/4x: six kinds on both cell colours, both tables.\n- *-captures[-day]: three captured pieces per side, slab and HUD.\n- *-knights-10/21 and light-on-dark-crop: dark b8/f6 and light c3 shape/gradient.\n- pc-*-ao: c3/c4/d4 smudge region.\n- *-xiangqi-10/21: Vietnamese labels and landscape pill compatibility.\n- *-kite-* and flight-*: launch0/30/60 plus half-second strip and flight.\n- coach-*: idle/walk/run day/night, unaffected PC/landscape; transition strips.\n- fish-bag-*: reachable commerce panel day/night, full-width bag row.\n- reference-*: actual design asset sheet/HUD beside final game. Exported canvas\n  bitmap backgrounds were unavailable; HUD-only references render their authored\n  geometry and bundled fonts, with missing bitmap placeholders hidden. This is\n  documented in references.json, not substituted game artwork.\n\nSelf-critique: the early portrait retreat still makes the avatar small and the\nkite faint; optional item3 is unfinished. The dark pieces gain a continuous warm\nedge but retain a deliberately graphic rim at phone resolution, less natural\nthan the sculpted wood reference. At the steep seat view the narrow Knight head\nstill reads like a blade in the small PC image; the measured fill reduction does\nnot establish a convincing horse silhouette. Its day silhouette also changes.\nThis artistic limitation remains open. Functional contrast numbers alone do\nnot certify visual beauty; any\nremaining numeric failure below prevents GO.\n\nScreenshot files:\n\n`;
md+=imageManifest.map(i=>'- ['+path.basename(i.file)+']('+i.file.replaceAll('\\','/')+')').join('\n');
md+='\n\n## Changed files and commits\n\n```text\n'+execFileSync('git',['diff','--stat','b5304f07'],{encoding:'utf8'})+'```\n\n```text\n'+execFileSync('git',['log','--oneline','b5304f07..HEAD'],{encoding:'utf8'})+'```\n';
const cleanup=path.join(OUT,'evidence/cleanup.json');
const clean=fs.existsSync(cleanup)&&read('evidence/cleanup.json').pass;
md+='\n## Cleanup\n\n'+(clean?'Exact-PID server/browser checks and raw removal are recorded in evidence/cleanup.json.':'Pending exact-PID process cleanup and raw removal; not yet accepted.')+'\n\n';
const blockers=[...g.failed.map(c=>c.name),...g.missing,...(tests.newFailures.length?['new regression failure']:[]),...(!clean?['cleanup pending']:[])];
const reason=blockers.length?blockers.join('; '):null;
md+='STATUS: '+(reason?'NO-GO: '+reason:'GO')+'\n';
fs.writeFileSync(path.join(OUT,'ACT1_REPORT.md'),md);console.log(JSON.stringify({bytes:Buffer.byteLength(md),status:reason?'NO-GO':'GO',failed:g.failed.length}));
if(cli.has('docs')){
  const link='C:/Users/Admin/hp-world-work/jobs-out/ACT1/ACT1_REPORT.md';
  const replaceSection=(file,section)=>{let text=fs.readFileSync(file,'utf8');text=text.split('\n## ACT1 -')[0].trimEnd();fs.writeFileSync(file,text+'\n\n'+section.trimEnd()+'\n');};
  replaceSection('docs/J12b_REPORT.md',`## ACT1 - host camera follow-up (2026-11-04)

Real RTX 4060 through gpulock, real rAF, phone DPR3 TIER1 / PC TIER3.
The delayed orbit handoff is replaced with a t0 omega5 blend and framing spring;
portrait launch6 degrees, PC7.5, portrait restore6. Translation protects the
rendered subjects after simulation and during restore. Landscape/flight and
existing camera tests keep their original assertions. Four real dt fixtures and
3 seeds x7 yaws x20/30/60Hz fail on base and pass after the change.
Optional item3 stays unfinished: the safe retreat still shrinks the early avatar.

${table(['Revision/device','Cap frames max','Rotation max','Safe launch frames','Kite abs x max','Settle ms max','Restore peak','Avatar ratio min'],['base','final'].flatMap(revision=>['portrait','landscape','pc'].map(profile=>{const a=s.kite.filter(r=>r.revision===revision&&r.profile===profile);return [revision+'/'+profile,Math.max(...a.map(r=>r.capFrames)),fmt(Math.max(...a.map(r=>r.max))),a.reduce((n,r)=>n+r.safe,0)+'/'+a.reduce((n,r)=>n+r.total,0),fmt(Math.max(...a.map(r=>r.kiteX))),fmt(Math.max(...a.map(r=>r.settleMs))),fmt(Math.max(...a.map(r=>r.restorePeak))),fmt(Math.min(...a.map(r=>r.avatarMinRatio)))];})))}
Safety counts apply as a gate to portrait only. See the host report for every
seed/spot/hour comparison and strict settle failures, including the first
candidate's night run that drifted just beyond1 degree. Evidence:
act1-red-complete.log, act1-continuation-green.log, regressions-green.log;
quality/*-kite-* and quality/flight-* frame sheets. Full tables: ${link}.
Current numeric audit: ${g.failed.filter(c=>c.name.startsWith('kite')).map(c=>c.name).join('; ')||'no failed kite check'}.
`);
  let j13=fs.readFileSync('docs/J13a_REPORT.md','utf8');
  const note='ACT1 supersedes this historical CPU/box table for acceptance; the real RTX 4060 smoothstep baseline and final values are in the ACT1 section.';
  if(!j13.includes(note)){j13=j13.replace(/(### Số đo cuối J13cF[\s\S]*?\n\|[^\n]*\n(?:\|[^\n]*\n)+)/,'$1\n'+note+'\n');fs.writeFileSync('docs/J13a_REPORT.md',j13);}
  replaceSection('docs/J13a_REPORT.md',`## ACT1 - real GPU outline and night look (2026-11-04)

J13cF --gpu retains the box default and measures full assets on RTX4060.
Base smoothstep passes240/240 contrasts, but the dotted outline and flat light
pieces fail the new continuity/gradient gates. Six shared-instance geometric
outlines at TIER>=1 use welded normals and1.5 raster px; indexed hulls reduce
duplicate vertex work. Body geometry stays within11000/70000 triangles and
authored chess-set-data.js is byte-identical. Airborne capture shares the same
stream. TIER0 remains6 draws/10560 triangles. Light-only normal shading preserves
dark/day emission. A thinner tapered Knight head turns20 degrees, tested on both
facings at68/71 degrees. Chess AO lease.3->.12 restores exactly on exit/change.

${table(['Revision/device/table','Rim/dark min/median','Silhouette/light min/median','Light/dark body min/median','Dark RGB','Continuity min / gap','Light gradient min'],s.chess.map(r=>[r.revision+'/'+r.profile+'/'+r.table,...[r.rim,r.silhouette,r.bodyContrast].map(v=>fmt(v.min)+'/'+fmt(v.median)),r.darkBody.map(v=>v.median).join(','),fmt(r.continuity.min)+' / '+r.longestGap,fmt(r.gradient.min)]))}
Captured rows retain captureZ.35, Queen2mm inset, zero outside-frame/slab vertices
in all device/table runs; landscape status is visible and Xiangqi labels unchanged.

${framingTable}

${table(['Tier','Rendered piece draws/triangles'],read('evidence/final-cost.json').runs.map(r=>[r.tier,r.stats.pieces.calls+'/'+r.stats.pieces.triangles]))}
${table(['Device','Fresh AB/BA pairs','Paired median FPS change %','Paired median p95 change %'],s.fps.map(r=>[r.profile,r.pairs.length,fmt(r.pairedMedianFPS*100),fmt(r.pairedMedianP95*100)]))}
FPS gates remain -2% / +5%; the complete paired rows and unsuccessful earlier
batches stay in the host report and evidence. The measured Knight fill reduction
does not settle the artistic concern: at the steep seat angle its narrow head
still reads like a blade, weaker than the authored horse reference.

Red: act1-red-complete.log. Green: ACT1/required regression/full logs in the host
report; perft and allocation guards retained. j13b child count6->12 above TIER0;
j13c_materials expected AO multiplier.3->.12 only. Full body bounds unchanged.
Sheets: quality/*-dark-on-dark/light-crop-1x/4x, *-knights-10/21,
*-light-on-dark-crop, pc-*-ao, *-captures[-day], *-xiangqi-10/21,
reference-chess. Lossless native crops and4x nearest-neighbour zooms are linked
in ${link}, including every square-colour metric, Knight fill, AO cell and FPS pair.
Current numeric audit: ${g.failed.filter(c=>/chess|Knight|FPS/.test(c.name)).map(c=>c.name).join('; ')||'no failed chess/FPS check'}.
`);
  replaceSection('docs/J11_REPORT.md',`## ACT1 - coach motion and fish bag (2026-11-04)

RTX4060,390x844 DPR3 TIER1,10/21h: idle plus held walk/run all have zero overlaps,
no pair below8px,250x54 pill, two14/20px lines and44x44 close. The previous
58->164 movement crossed the awake HUD on18 frames. Keeping top at
--lean-top +104px gives zero positional changes or intermediate overlaps in
touch/release/touch traces, normal and reduced motion. PC/landscape unchanged.
No top transition is needed; shared motion tokens120/220/400ms and
cubic-bezier(.2,.8,.2,1) are untouched. j11_phone_fit locks the fixed position;
red act1-red-complete.log, green ao-coach-commit-green.log.

The legacy fish panel is reachable: Activities' Do cau & ban ca passes
commerce:true, bypassing the world-fishing redirect and mounting hobby-fish-grid.
Both day/night show a340px bag inside the340px sidebar as one full-width row.
life2.js and act-hobby.css are unchanged. Screenshots: quality/coach-*,
base/final-coach-transition, fish-bag-10/21, reference-coach-day/night.
Complete endpoint/intermediate geometry and inherited test names: ${link}.
`);
}
