# GBDCpinR — decal pin and r186 no-copy pool upload

NO-GO: the required SwiftShader and Metal parity probes both stop before the decal byte matrix is returned. The published XD3D LITE image is 256×256 with nine levels; the existing T2M loader requests 512×512 with ten. No live fit, pixel parity, native boot or live context-restore certificate is claimed.

A6 also retains an unmatched NX140 async-handler failure: the selected run and a targeted candidate probe fail replay verification at server/test/nx140_gateway_seq_fuzz.test.js:33, while two BASE runs pass that exact case. No server code was changed. It remains an unresolved candidate-versus-base discrepancy, not a certified inherited failure.

RESIDENCY_LIVE: T1 NOT_RUN T2M NOT_RUN T3 NOT_RUN

BASE: `bf2da305631605b4e6e8d0a0a6f0f0b15cde3e99`. Branch: `mac/GBDCpinR`. Merged tip: `354877946c75af7b387370bbdd748b3f8acb7267`, merge `d50c01b019f7492c94f2248edc5caedea00599d8`. Code commits: `1068161ef`, `fe76651ea`; the coverage barrier regression is `c478d1c24`. The code and new tests were committed by T+39, before T+70. Start: 2026-11-13 12:58:31 UTC. Report generated: 2026-11-13T14:54:55.686210+00:00.

Host: native macOS arm64, Node 24.22.2. Evidence E: `/Users/macstudio/hp-world-work/jobs-out/GBDCpinR`. Every base comparison uses the pinned BASE. The stale local noibo ref was not a diff target. No final_gate.log was read.

## Implementation and publication

The supplied GBDCpinF commit was already present locally, so no bundle import was needed. Its thirteen paths merged without conflicts. This preserves the generated six XD3D additions, the asset repin and decoupled negative tests. Runtime forwards texManifest only for T2M/T2/T3, keeping T0/T1 policy. The source change in the kits recovery handler is one guarded await of the shared library restore; an absent library in a pre-activation test state preserves the prior path.

The vendor diff is exactly two expressions plus HPW marker comments:

```diff
- const glFormat = utils.convert( dstTexture.format );
+ const glFormat = utils.convert( dstTexture.format, dstTexture.colorSpace );
- const isDst3D = dstTexture.isDataArrayTexture || dstTexture.isData3DTexture;
+ const isDst3D = dstTexture.isDataArrayTexture || dstTexture.isData3DTexture || dstTexture.isCompressedArrayTexture;
```

The existing compressedTexSubImage3D branch is activated without changing another copy branch. Pool uploads retain srcLevel=0 and pass each mip as dstLevel. lib/README.md adds five lines describing the fourth vendor edit. pool.js adds only the cpuBacked getter, including token pools; CPU release and byte formulas are unchanged.

library.restore() listens to the renderer canvas itself, reinitializes storage-only pools and reloads published cached residents, including released LRU slots and nrao twins. It preserves slot/refcount/table identity, drains bounded upload batches with yields, shares one restoration promise per generation, and discards late sources after disposal. Mirrored/token arrays retain Three's upload path. Initial info() shape remains byte-compatible with the frozen token snapshot; restore diagnostics appear after restore is requested. dispose removes the event listener.

All nine BASE source predicates pass. The supplied PUBLISHED.json handoff identifies `29f55cf8c9503df4a52d5a077bcf6a0fbc598787` with parent `0120be106238e95d8db230ce960061a1defa15ec`. The fragment SHA-256 is `fa6111f5a95b3b6f9638b7a703d6da2d191e639b13b24fd12683bfbe19350ea9`. Local Git contains the commit and exactly twelve added XD3D paths. The publication test verifies all twelve blobs' byte sizes, SHA-256 and KTX2 magic. check_assets exits 0: 490 KTX2 files, 173 rows, 129,378,010 bytes. The stale origin/assets-storage warning does not change the verified pin. No fetch, asset-storage edit or publication was performed.

Evidence: requires.json, attachment-checks.json, census.txt (314 before-edit lines), merge.log, check_assets.log, vendor.diff and code-commit.txt.

## CPU accounting and tests

The historical GBDCpinF T2M live CPU total was 86,118,012 B: 50,451,996 B owned plus 35,666,016 B shared. This run's post-fix whole-profile live total is UNMEASURED. The following is a Node-only initial shared-pool allocation comparison, with no acquired rows; it is not a live street result:

| Profile | BASE copy guard: shared CPU B | Backport: shared CPU B |
|---|---:|---:|
| T1 | 50,944 | 50,944 |
| T2M | 34,911,136 | 32,512 |
| T3 | 139,506,592 | 32,512 |

The T2M-sized upload test retains only its table after the pending source is uploaded. Initial pool tables by key, target, capacity, used, cached, uploadPath and cpuRetainedBytes are pool-table-T1.json, pool-table-T2M.json and pool-table-T3.json; these are allocation-model tables. Non-token pools select copyTextureToTexture. Full evidence: cpu-accounting.json and cpu-accounting.log.

The first new test is exactly “GBDCpinR vendored r186 copies compressed array layers”. It executes the real vendored WebGLRenderer method and WebGLUtils converter with a recording WebGL boundary. On BASE it reports r186_array_copy_or_srgb_target instead of null. The final three-file failing-first group is BASE 5/17/0 and candidate 22/0/0 (pass/fail/skip). The final new file has thirteen tests. It verifies layer z and every mip; sRGB ETC2/ASTC versus linear nrao enums; DataTexture/Canvas 2D GL-call equivalence to the pre-backport method; pending/table accounting; exact synthetic cached-resident restoration; mirrored/token exclusion; cancellation/disposal; and the actual kits handler awaiting the restoration barrier before program/coverage work.

Plain new-file plus NX300 execution: 47/0/0; NX300 preloaded: 34/0/0. The final 28-file named/compatibility regression group is 262/0/1. Its one unchanged XB3RFU skip is the missing CITYX LOD1 roof path, explicitly outside --check. Core regressions also passed 96/0/0 on both candidate and BASE. The three early compatibility failures were fixed in product code, with no assertion edits; the final unmodified-selector supplement is `TEST_SELECT pass=26 fail=0 files=2 ms=2270`. See new-final.tap, plain-final.tap, final-compatibility.tap, selector-compatibility-final.log and regression-final.tap.

Brand exits 0. i18n exits 0 on candidate and BASE, with identical 47-byte output SHA-256 `1ed23dc5e7ca5cc6bd1ed6ac0be09f1578f18ac983d35c811c474d3d6ba48120`. The committed source was checked again; see brand-final.log, i18n-final-committed.log and i18n-base.log.

## A4 and A5 rendering gates

| Profile | Ready ms (configure/navigation) | Strict/drive/residency | Decals/creates/errors | Worst bytes and margins |
|---|---|---|---|---|
| T1 | UNMEASURED | NOT RUN | UNMEASURED | UNMEASURED |
| T2M | UNMEASURED | NOT RUN | UNMEASURED | UNMEASURED |
| T3 | UNMEASURED | NOT RUN | UNMEASURED | UNMEASURED |

A5 was attempted before A4, differing from the requested ordering. Its failure triggered STOP, so the three-profile drive, T2M live loss/restore and the native T2M boot were not run. No RESIDENCY_LIVE PASS Provides line is available. docs/GBDCpin_REPORT.md retains its historical GBDCpinF T1 PASS/T2M FAIL and NO-GO status.

The attached measure.mjs and observe_live.mjs were prepared with root/output replacements only; their quoted diffs are measure.mjs.diff and observe_live.mjs.diff. The scripted three-cell drive and two-cell teleport were not executed. observe_extra.mjs is an unused sidecar for pool/restore observations.

```diff
diff --git a/Users/macstudio/hp-world-work/macq/jobs/GBDCpinR/incoming/inputs/jobs-out/GBDCpinF/mac/evidence/measure.mjs b/Users/macstudio/hp-world-work/jobs-out/GBDCpinR/measure.mjs
index 593fe1783..ad0f15176 100644
--- a/Users/macstudio/hp-world-work/macq/jobs/GBDCpinR/incoming/inputs/jobs-out/GBDCpinF/mac/evidence/measure.mjs
+++ b/Users/macstudio/hp-world-work/jobs-out/GBDCpinR/measure.mjs
@@ -5,10 +5,10 @@ import {pathToFileURL} from 'node:url';
 import {execFileSync} from 'node:child_process';
 import {createHash} from 'node:crypto';

-const root="/Users/macstudio/hp-world-work/macq/wt/GBDCpinF";
+const root="/Users/macstudio/hp-world-work/macq/wt/GBDCpinR";
 const profile=process.argv[process.argv.indexOf('--profile')+1],phase=process.argv.includes('--phase')?process.argv[process.argv.indexOf('--phase')+1]:'before';
 if(!['T3','T2M','T1'].includes(profile))throw Error('Expected --profile T3|T2M|T1');
-const out=path.join("/Users/macstudio/hp-world-work/jobs-out/GBDCpinF",phase,profile);fs.mkdirSync(out,{recursive:true});
+const out=path.join("/Users/macstudio/hp-world-work/jobs-out/GBDCpinR",phase,profile);fs.mkdirSync(out,{recursive:true});
 const {PW_URL}=await import(pathToFileURL(path.join(root,'tools/qa/pw.mjs')));
 const {acquireGpu,gpuChromeArgs}=await import(pathToFileURL(path.join(root,'tools/qa/gpulock.mjs')));
 const {chromium}=await import(PW_URL);
diff --git a/Users/macstudio/hp-world-work/macq/jobs/GBDCpinR/incoming/inputs/jobs-out/GBDCpinF/mac/evidence/observe_live.mjs b/Users/macstudio/hp-world-work/jobs-out/GBDCpinR/observe_live.mjs
index 0407b8af8..cca25a673 100644
--- a/Users/macstudio/hp-world-work/macq/jobs/GBDCpinR/incoming/inputs/jobs-out/GBDCpinF/mac/evidence/observe_live.mjs
+++ b/Users/macstudio/hp-world-work/jobs-out/GBDCpinR/observe_live.mjs
@@ -2,7 +2,7 @@
 import fs from 'node:fs';
 import path from 'node:path';
 import {pathToFileURL} from 'node:url';
-const root='/Users/macstudio/hp-world-work/macq/wt/GBDCpinF',E='/Users/macstudio/hp-world-work/jobs-out/GBDCpinF';
+const root='/Users/macstudio/hp-world-work/macq/wt/GBDCpinR',E='/Users/macstudio/hp-world-work/jobs-out/GBDCpinR';
 const profile=process.argv[process.argv.indexOf('--profile')+1],phase=process.argv[process.argv.indexOf('--phase')+1];
 const out=path.join(E,phase,profile);fs.mkdirSync(out,{recursive:true});
 const observations={profile,xd3dResponses:[],xd3dFailed:[],snapshots:[]};
```

Parity commands, each bounded at 900 s, exit 1:

```sh
node E/deadline.mjs 900 node E/parity.mjs
node E/deadline.mjs 900 node tools/qa/gpulock.mjs run -- node E/parity.mjs --gpu
```

Both use actual pinned art and the BASE pool source for the CPU-mirror comparison, targeting 64×64 readbacks. Both stop at `KTX2 selected size mismatch XD3D/xd3_d_food_grease/albedo: 256x256, expected 512x512`. No complete differing-byte matrix or GPU string is returned. No zero-byte parity claim is made. The independent Node header/pickVariant witness confirms this mismatch for all six XD3D LITE rows; FULL T3 dimensions match 1024×1024/eleven levels. This is a publication/consumer variant-contract mismatch, not evidence of corrupt local storage. No Metal retry followed the failure. The error is outside the inherited GSAMP sampler exception. Pool sizes, signs, budgets and the 0.85 guards were not adjusted.

Evidence: parity-{swiftshader,metal}.{log,json}, parity.mjs, base-pool.js, xd3d-variant-dimensions.{json,log}. Synthetic restore evidence is new-final.tap; live restore is unmeasured.

## Selector and BASE comparisons

SELECTOR_FULL_SKIPPED: 996/1706 test bị chọn (> 50 %); full suite forbidden. The requested pinned-base CLI was evaluated with --json --no-cache before --run. FULL expansion was not executed. The exact per-file dependency/name union is 996 of 1706 files; each per-file pre-FULL count and the aggregate union count were checked against the exported selector. The unmodified runTests/planRuns functions execute that union in checkpointed segments, preserving group, serial and concurrency settings. No full suite ran. Existing selected browser tests ran headless; they are separate from A4/A5 acceptance.

The initial bounded run exited 124 at 2,400 s during Pages; its partial log was retained and the checkpoint resumed. A wrapper path error then made three server segments exit before running tests; those invalid attempts are preserved in selector-server-path-error.json and were excluded from final coverage before all 239 server files were restarted with correct repository-relative paths. Temporary fixture paths use E/tmp from segment 2 onward. BASE comparisons use the same preinstalled dependencies by symlink, without installation.

The final server segment uses a durable per-file journal with the unchanged serial runTests settings, so later bounded continuations preserve completed-file counts. Both raw per-file logs and aggregate segment footers are retained. selection-coverage.json checks the executed path union against all 996 selected paths.

Final aggregate footer: `TEST_SELECT pass=10671 fail=52 files=996 ms=5559143 skip=67`.

Completed segment footers:

- Segment 0: `TEST_SELECT pass=655 fail=6 files=80 ms=650825 skip=28`
- Segment 1: `TEST_SELECT pass=613 fail=5 files=80 ms=384522 skip=1`
- Segment 2: `TEST_SELECT pass=641 fail=1 files=80 ms=137353 skip=3`
- Segment 3: `TEST_SELECT pass=603 fail=0 files=80 ms=70683 skip=11`
- Segment 4: `TEST_SELECT pass=519 fail=8 files=80 ms=137374 skip=5`
- Segment 5: `TEST_SELECT pass=6 fail=1 files=4 ms=2043`
- Segment 6: `TEST_SELECT pass=643 fail=5 files=80 ms=240714 skip=4`
- Segment 7: `TEST_SELECT pass=928 fail=3 files=80 ms=518073 skip=3`
- Segment 8: `TEST_SELECT pass=1840 fail=12 files=67 ms=208140`
- Segment 9: `TEST_SELECT pass=352 fail=6 files=17 ms=312406`
- Segment 10: `TEST_SELECT pass=1151 fail=0 files=80 ms=43342 skip=8`
- Segment 11: `TEST_SELECT pass=666 fail=0 files=29 ms=78507`
- Segment 12: `TEST_SELECT pass=394 fail=1 files=80 ms=576199`
- Segment 13: `TEST_SELECT pass=922 fail=4 files=80 ms=1671988 skip=1`
- Segment 14: `TEST_SELECT pass=738 fail=0 files=79 ms=526974 skip=3`

There are 1 unconfirmed failure-name rows at this report generation. Three early failures introduced by this change now pass the final 26-test supplement. Raw failures and skips remain in their original logs. The exact-name classifications below cover completed/current segment output; BASE-only failures are not attributed to this change. Browser health T1/T3 has matching missing-resource paths on BASE/candidate, zero page errors and zero upload errors; world-health-comparisons.json retains the per-profile witnesses. G17b SVG sizing assertions reproduce across recorded BASE runs with different viewport subsets; all runs are preserved.

| Exact failure name | Classification | Evidence |
|---|---|---|
| FIX2FU external watchdog terminates a blocked child event loop and records a failed partial run | base/env | base-watchdog.log |
| FIX2FU idle watchdog also kills owned descendants with separate process groups | base/env | base-watchdog.log |
| FIX2FU watchdog preserves the probe exit and summary on normal completion | base/env | base-watchdog.log |
| M1c flag-off leaves boot bytes and the module import boundary intact | base/inherited | base-first-failures.tap |
| all existing geometry helpers retain base counts AND vertex data with night options off | base/inherited | base-first-failures.tap |
| real deck-aware core, Float32 round trip and ordered extension retain upstream semantics | base/inherited | base-first-failures.tap, base-root-late.tap |
| X0ePUBF absent/null/404 manifest preserves BASE texture bytes, uniforms, shader and state at every tier/caps | fixed | BASE passes: base-second-failures.tap; selector-compatibility-final.log |
| browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts | base/env | base-world-health.tap |
| context restore keeps legacy visible for a compiled shell whose nearby detail is still pending | fixed | BASE passes: base-second-failures.tap; selector-compatibility-final.log |
| context restore rechecks program links before hiding the legacy building again | fixed | BASE passes: base-second-failures.tap; selector-compatibility-final.log |
| XB5bSLFU pass1 and pass2 yield inside gradual callbacks with exact dispatch tapes | base/inherited | base-slices.tap |
| NX20 defaults consume originals and reject missing/corrupt/version/override inputs in both strict modes | base/inherited | base-root-late.tap |
| NX78 shipped consumer survives descriptor contention, partial initialization and cleanup faults before clean validation | base/env | base-root-late.tap |
| NX86 actual original consumer passes inside a three-slot outer environment | base/env | base-root-late.tap |
| NX86 supervisor reaps detached descendants and removes owned fixtures on abort | base/env | base-root-late.tap |
| NX86 supervisor reaps detached descendants and removes owned fixtures on deadline | base/env | base-root-late.tap |
| NX86 supervisor reaps detached descendants and removes owned fixtures on failure | base/env | base-root-late.tap |
| g5b | base/inherited | base-root-late.tap |
| solid ridge stays visible along its axis, inside the ridge, and within both tier budgets | base/inherited | base-root-late.tap |
| 1280 px day | base/flaky CSS | base-g17b-second.tap |
| 1280 px night | base/flaky CSS | base-v2-validation.tap |
| 390 px day | base/flaky CSS | base-g17b-second.tap, base-g17b.tap |
| G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity | base/flaky CSS | base-v2-validation.tap, base-g17b-second.tap, base-g17b.tap |
| G5b flag off: actual current constants, geometry attributes, templates, callbacks, transforms and rides deep-equal legacy fixture | base/inherited | base-v2-validation.tap |
| I1e smoke timeout cleans a real detached grandchild before returning | base/env | base-v2-validation.tap |
| NX07 migration scope: G9r migration 240 target accepts current catch-up | base/env | base-migrations.tap |
| NX07 migration scope: migration 220 target accepts current catch-up | base/env | base-migrations.tap |
| NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection | base/env | base-migrations.tap |
| NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts | base/env | base-migrations.tap |
| NX75 lifetime: actual NX07 target cancellation drains startup before the next target | base/env | base-migrations.tap |
| NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal | base/env | base-migrations.tap |
| NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity | base/env | base-migrations.tap |
| NX76 real authority dispose fault is asserted and all owned disposers run | base/env | base-migrations.tap |
| NX76 real authority setup fault is asserted and all owned disposers run | base/env | base-migrations.tap |
| NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure | base/env | base-migrations.tap |
| NX76 runChild cancellation awaits the resistant detached descendant without timing out | base/env | base-migrations.tap |
| NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner | base/env | base-migrations.tap |
| NX76 runChild spawn error is bounded and leaves the borrowed owner available | base/env | base-migrations.tap |
| NX76 runChild timeout reaps a TERM-resistant detached descendant | base/env | base-migrations.tap |
| NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings | base/inherited | base-pages.tap |
| NX83 independent real build outputs clean success, refusal and error siblings | base/inherited | base-pages.tap |
| NX83 interruption fails the owned child and reaps descendants before scratch deletion | base/inherited | base-pages.tap |
| deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | base/inherited | base-pages.tap |
| kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | base/inherited | base-pages.tap |
| kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | base/inherited | base-pages.tap |
| I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay | base/env | base-server-known.tap |
| I1e rejected options and startup timeout leave no generated fixture or child | base/env | base-server-known.tap |
| NX140 observes a swallowed synchronous handler throw | base/inherited | base-server-known.tap, base-server-nx140-second.tap |
| NX140 observes an asynchronous handler rejection | unconfirmed | BASE passes: base-server-known.tap, base-server-nx140-second.tap; candidate-nx140-async-diagnostic.tap |
| NX140 seeded valid sequences preserve policies, canary and cleaned memory | base/inherited | base-server-known.tap, base-server-nx140-second.tap |

Only explicitly recorded session descendants were signalled after ancestry/cwd verification for inherited /proc fixture leaks. No process was selected for termination by name, port or base SHA. owned-process-actions.jsonl and process snapshots retain the checks. The expired selector group has no surviving recorded members.

## Acceptance and scope

| Gate | Result / exit | Evidence |
|---|---|---|
| A0 BASE contracts, attachments, local storage | PASS / 0 | requires.json, attachment-checks.json |
| A1 before-edit census | PASS / 0 | census.txt |
| A2 failing-first and final | PASS / expected BASE 1, candidate 0 | base-all-red-final.tap, new-final.tap, plain-final.tap |
| A3 merge, assets, code before T+70 | PASS / 0 | merge.log, check_assets.log, commit logs |
| A4 live fit, strict drive and restore | FAIL / NOT RUN | A5 stop; metrics unmeasured |
| A5 parity and native boot | FAIL / parity 1, boot NOT RUN | parity JSON/logs; no retry |
| A6 regressions, selector, BASE comparison | FAIL / candidate-versus-base discrepancy | selector logs/checkpoint, failure-comparisons.json, regression-final.tap |
| A7 scope and read-only identity | PASS | scope.json |

Scope is 19 paths, all within WRITE_SET; outside paths: []. budget.js, street/**, materials.json, material_residency.json, tools/** and KNOWLEDGE.md are byte-identical to BASE. Activities, chess API, fishing and kite code are untouched. Incidental: the one inherited tests/e10_hermetic_census.test.mjs registry row declares the publication test's local Git-blob input; it is already within the thirteen-path inherited WRITE_SET. No additional incidental edits were needed.

Cleanup: {"at": "2026-11-13T14:52:22.204429+00:00", "ownership": "Initial precheck refused overwrite and passed before this session archived the verified asset commit. Only those two directories and the detached worktree created in E were removed.", "removedAssets": ["assets/gfx", "assets_lite/gfx"], "assetsAbsent": true, "baseHeadBeforeRemoval": "bf2da305631605b4e6e8d0a0a6f0f0b15cde3e99", "baseWorktreeAbsent": true, "porcelainBeforeRemoval": "", "porcelainAfterRemoval": "", "trackedAssetChanges": [], "preinstalledCandidateDependenciesPresent": true, "pass": true}. Ignored gfx assets were absent initially and materialised from the verified local commit. The immediate before/after porcelain pair was not captured around that extraction; the retained status snapshots straddle the code commit. No tracked asset path changed. Final scope/status and removed-asset/worktree evidence are recorded separately. No push, deploy, release, install, fetch, paid API, child agent or asset-storage modification occurred.

## GBDCpinR (2026-11-13)

Fix compressed-array destination selection and colour-space conversion together, then recover storage-only arrays from publication metadata after context restoration. A passing synthetic upload/accounting proof does not establish live fit or pixel parity. Validate the real publication variant dimensions before relying on a declared budget cap as an exact source size. Preserve the failed witness and stop rendering acceptance when the mandatory native/parity gate fails.

STATUS: NO-GO: no-copy parity T2M/XD3D dimension mismatch; A6 NX140 async replay differs from BASE
