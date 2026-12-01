# XB5b5 — clutter and grounded decals

Passes 7/8 and the decal-only factory are implemented as an inactive package for XB5b8 composition. The named contract test passes 24/24. This is a PARTIAL handoff: two selector failures reproduce on BASE, the brand checker raises an identical lexer exception on BASE KNOWLEDGE, the mandatory diagnostic lacks an inherited committed herokit audit, and the current catalogue contains none of the six requested XD3 artwork rows. Missing artwork is explicitly diagnosed; no replacement artwork or texture certification is claimed.

## Baseline and pins

- Box BASE, obtained with `git rev-list --max-parents=0 HEAD`: `81e4450d7ea24e116ae9a56cc726e459336a352b`.
- FACTS upstream tip: `e0509617455658afc03999eab206c68284b02186`; the dispatch archive already includes the XB5b1 dependency. There is no noibo branch/history in the archive.
- Inputs: `/work/attach/XB5b5-in/`; evidence: `/work/evidence/xb5b5/`. The primer was read before exploration. `SHA256SUMS` verified all five inputs; the initial REQUIRES gate passed before edits.

| Input | SHA256 |
|---|---|
| COMMON.md | `6fed0c69614d076ad14f9510c4f2604fdd660f14fd1499e9786d25ca117c74b0` |
| CONTRACTS.json | `fff2c39333147450f088fc79d8b01ecf1ef633555e6917c14cef0fc7435563a8` |
| FACTS.json | `17aba21dc07df8ebcb40cf05547c95a5b7966daedc5b90963f5a94b267d12ede` |
| XD3_SPEC.md | `a6bff0170d0c4ad9902f2ef057cf2348401f5e2dff630a7281d9ef7d575c171e` |
| check.mjs | `5a410138ea4f0d0621d8c993b3c6b53227455cf18fd0456d9e801dffecdb906e` |

`provenance.json` compares 48 FACTS source pins. The two dispatch differences from that earlier FACTS snapshot are KNOWLEDGE.md and `tools/gfx/street_rules.mjs`, inherited from XB5b1. This package changes neither the generator nor any authored JSON, material source, pass-1/2 module, scanner or existing test. The new test also asserts exact dispatch hashes for the three authored street JSON files and poles/wires.

## Changed paths

| Path | Purpose |
|---|---|
| js/gfx/street/clutter.js | Source-conditioned pass 7 and references to prior owners |
| js/gfx/street/decals.js | Parent-linked pass 8 and local parent-first finalizer |
| js/gfx/street/decal_render.js | Injected XB3 decal-only visual factory |
| tests/gfx_xb5b5_contract.test.mjs | Imported behavioral, geometry, worker and lifecycle proof |
| tests/fixtures/gfx_xb5b5/synthetic.mjs | Small synthetic normalized input/prior-pass records |
| docs/gfx/XB5b5_API.md | Concrete integration and ownership API |
| docs/XB5b5_REPORT.md | This report |
| KNOWLEDGE.md | One appended `## XB5b5 (2026-11-08)` section |

No activation, legacy suppression, registry, render-core, shared-library policy, generated data, new assets, dependency content or existing tests are changed. Source/test commits: `5341ad7`, `7e5dce5`, `39b59cc`, `de1e644`, `95e0d09`; all use Vietnamese subjects and the required co-author.

## 1. Planning and clearances

`clutterPass={id:7,name:'clutter',run(state)}` consumes normalized shop spill, residential items, family probabilities and overlay extras. Twelve clutter items are produced here; the other two of the authored fourteen, `bin_240` and `bollard`, are pass-4 references. Existing bins in a bay prevent an additional pass-7 bin. Non-clutter spill remains with its existing producer; `bikes_display` resolves real pass-6 bikes/rows by bay instead of requesting nonexistent kit geometry. Unresolved references retain an empty parent list in diagnostics.

Trash is one canonical eligible source per 50m on P/S/T at `18 <= hour < 21`. Offering bins require `lunar.confirmed === true`, lunar day 1 or 15, and `17 <= hour < 20`. Missing clock/calendar/gate facts cause a diagnosed skip. Pagoda flowers also require explicit confirmed lunar facts. No calendar, gate, shop identity or sibling placement stream is invented.

`decalsPass={id:8,name:'decals',run(state)}` reads admitted pole items, bikeRows and seats directly. Pole stains use the exact keyed `.7` trial. Oil is one patch per complete 4m stretch of the real row footprint; actual bike-member gaps break stretches. Shop probabilities are food spill `.5`/grease `.3`, cafe spill `.4`, tea spill `.7`, workshop oil `.8` only with a real admitted row. MARKET litter/wash use `.6`/`.4`. Tea sources receive one trial, including a failed trial; no second seating trial rerolls a shop decision.

Descriptors retain exact `xd3_d_*` material IDs, stable parent/group/cell IDs, world footprint, sampled normal, bounds and rendered surface height. Pavement clipping and canonical cell-edge rejection occur before reservation. Water/open-space, wall/carriageway, PANO_R3, landmark clear zones, obstacles and door callbacks are checked across the footprint. Surface sampling is at most 0.1m apart; slope magnitude over .18 or plane error over .0005m rejects a decal. Steps cannot be bridged by a single quad. Clutter has conservative transformed kit bounds, including absolute taper widths, rotated parts and full cards. The test checks actual rendered kit vertices against those bounds.

Quad winding is explicitly upward for both SL pavement normals, including rotated road frames. Self-review found the original one-sided winding assumption; `orientation-red.log` records the intended assertion failure, then the fixed candidate passes the new six-frame test.

**Composition requirement:** call `finishStreetDecalPlan(state, profile)` after numeric pass execution. Dispatch `finishDressingPlan` has no retained-parent join; this local exported helper uses that actual API for all trims and sequence assignment, selects parents independently of child costs, joins children by exact parent ID, then trims children. It preserves nested profile ID subsets and copies canonical T3 seq values without renumbering survivors. Full-T3 occupancy stays canonical. The factory independently rejects raw-plan orphan children. No upstream API was invented or edited.

## 2. Factory, costs and ownership

`buildStreetDecals(plan, options)` returns the COMMON `{meshes,ready,update,frameStats,dispose}` ABI synchronously. It requires the existing injected library, tokens and renderer, plus publication metadata. It uses the supported public XB3 `createDecalBatch`, with one instanced quad batch per 300m cell and compatible source pool. Extra pools are counted in `poolSplits` and consume the derived call allowance before publication. Same-surface overlap rejection, bounded culling, a 0.002m normal bias and XB3's existing polygon offset/depth policy bound ordering/fighting. Both shadow flags are false.

All six requested rows are absent from the dispatch material catalogue: `xd3_d_oil_drips`, `xd3_d_quan_spill`, `xd3_d_food_grease`, `xd3_d_wet_wash`, `xd3_d_market_litter`, `xd3_d_pole_base`. Unknown/unpublished art and library token fallback are diagnosed and omitted. Production never remaps these IDs to XD5, creates a library, downloads art or certifies synthetic bytes as artwork. T1 retains XB3's ground-decal exclusion; T0 plans zero decals.

Synthetic coverage fixture, eight cells with 48 bays each (`proof.json`, `plan-T3.json.gz`):

| Profile | Pass-7 clutter | Planned decals | Rendered | Missing art | Policy disabled | Orphans |
|---|---:|---:|---:|---:|---:|---:|
| T3 | 388 | 117 | 0 | 117 | 0 | 0 |
| T2 | 388 | 117 | 0 | 117 | 0 | 0 |
| T2M | 388 | 117 | 0 | 117 | 0 | 0 |
| T1 | 388 | 117 | 0 | 0 | 117 | 0 |
| T0 | 0 | 0 | 0 | 0 | 0 | 0 |

These are synthetic placement counts, not a real-world visibility/budget certificate. The profiles retain eight row metadata records; seats are eight except T0 zero. Per-cell caps explain the equal global counts above. Stress tests separately saturate atomic clutter groups of three at 798/600/249/120/0 and decals at 600/450/200/80/0 for T3/T2/T2M/T1/T0. A 900-bike parent row is removed at T1 with zero surviving oil; a zero decal bucket cannot remove pole parents.

Budgets derive from `budgetFor`, `SHARES`, STREET_RULES and existing SESSION_LIMITS, without a fabricated T0 triangle share:

| Profile | Street calls total | Session-2 calls remaining | Session-2 submitted triangles remaining |
|---|---:|---:|---:|
| T3 | 57 | 29 | 420000 |
| T2 | 48 | 24 | 280000 |
| T2M | 27 | 14 | 126000 |
| T1 | 21 | 11 | 70000 |
| T0 | 12 | 6 | null |

These remaining allowances are shared with other session-2 producers. XB5b8 must tighten injected factory ceilings as needed and validate actual combined main/shadow/full-pipeline totals for every real cell. The factory's conservative visible-cell window rejects call/triangle overflow before publishing meshes; it does not drop a mandatory category to repair excess.

The actual XB3 API probe uses explicitly synthetic compressed data for already published test-row metadata: four quads, one cell/pool, **1 call, 8 submitted triangles, 0 shadow calls/triangles**, owned geometry 152 bytes and instance buffers 448 bytes, one lease slot. Disposal returns calls, owned buffers and lease slots to zero while the shared library survives. Context loss/restoration, parent reattachment, failed build and disposal during asynchronous acquire are tested. The factory owns no texture/canvas/material or warm registration. The shared library probe separately allocates 8,389,536 bytes and retains 1,398,896 CPU bytes including 1,398,128 pending upload bytes; the composition owner must use its existing upload/warm barrier. This is no warmed-program or GPU certificate.

Actual LOD0 triangles from the unmodified kit builder (`proof.json` also contains LOD1 and bounds):

| Item | Pass-7/prior coverage | Actual LOD0 tris |
|---|---:|---:|
| bin_240 | 0 / 8 | 88 |
| bin_120 | 5 / 0 | 88 |
| bin_pedal | 24 / 0 | 40 |
| trash_bags | 32 / 0 | 80 |
| plant_styro | 45 / 0 | 14 |
| water_jugs | 32 / 0 | 128 |
| tyre_stack | 39 / 0 | 192 |
| compressor | 32 / 0 | 84 |
| carton_stack | 64 / 0 | 24 |
| burn_bin | 11 / 0 | 40 |
| bollard | 0 / 8 | 32 |
| helmet_rack | 8 / 0 | 136 |
| goods_shelf | 32 / 0 | 14 |
| flower_buckets | 64 / 0 | 2 |

The upstream authored costs differ for trash_bags (128 authored versus 80 actual) and helmet_rack (112 versus 136). Kits remain read-only; composition must budget submitted geometry rather than silently trusting those two table values.

## 3. Red/green and deterministic proof

The new test was written and committed before implementation. A pristine `git archive BASE` at `/work/base-red` receives only the named new test and its small fixture, with supplied dependencies linked externally. The final red run exits 1: 0 pass, 24 fail, all from the intentional missing-three-modules assertion, with zero skip/TODO and no unrelated environment failure. Final test SHA256 is `e68a6ee9566e6688d8d21d7791af45f01a0bd5558c893b40d2c1e5e36d1a598b`; fixture SHA256 is `689d44e1d9d3ec4ac2211e96ce5dda9bd6ccbd8ef700d9d6216717d0ceb8adbf`. `red-test-hashes.txt` proves candidate/archive equality.

Final candidate TAP: **24 pass, 0 fail, 0 skip, 0 TODO** (`green-tap.log`). Coverage includes imported callable Provides, all fourteen source paths, unchanged provenance/caller inputs, transformed bounds, closed/gated/water/door/pano/landmark exclusions, exact hours/calendar, source probabilities, row gaps, slope/step clipping, every authored cap, nested IDs/seq, retained-parent join, pool budgets, missing art, T1 policy, finite meshes, zero shadow and lifecycle.

Main-thread, shuffled cells and 1/2/4 worker_threads all produce these identical canonical plan hashes (`green.log`/`green-tap.log`):

- Standard cells: `d1a3709f271ea466a0961c712c60ec8748dfc67a3187319d587c8229c6de9983`.
- Boundary-cell fixture: `f6ddda8c3159042ce3f45433f9f4357dbcd55ea2886dd4984896242f7c386e2b`.

Only finishDressingPlan assigns seq. Neighbour rules read canonical input/candidates, not earlier worker output. Bodies/patches crossing canonical cell edges are rejected, so worker reservations cannot conflict across cells.

Evidence history is preserved honestly: early `red.tap` raced archive creation and is not red proof; `red-final.log` was accidentally overwritten by a candidate invocation and is not baseline proof. `inherited-base.log` used an archive lacking Git metadata and is not inherited-scanner proof. Use only final `base-red.log` and `inherited-base-git.log` for those claims; `commands.jsonl` and `progress.md` identify the attempts.

## Commands, exits and inherited blockers

All long commands are bounded; NODE_OPTIONS is `--max-old-space-size=1536`. `commands.jsonl` records argv, cwd, start/end, exit and log. No whole suite, package install, subagent, external download or second Chromium was run.

| Command | Exit / evidence |
|---|---|
| `timeout 30s node /work/attach/XB5b5-in/check.mjs inputs` | 0, checks=5; inputs.log |
| `timeout 30s node /work/attach/XB5b5-in/check.mjs requires` | 0, checks=7 before edits and final; requires.log / requires-final.log |
| `CHROME_PATH=/usr/bin/chromium timeout 600s node tools/diag.mjs --software --quality lite --port 18279` | 1; diag.log / diag.exit / diag-browser.json / diag.png |
| `timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b5_contract.test.mjs` | 0, 24/24; green.log; final TAP additionally uses --test-reporter=tap |
| `timeout 1200s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run` | 1; selector.log and final selector-final.log; preflight full=false |
| `timeout 30s node /work/attach/XB5b5-in/check.mjs provides` | 0, checks=3; provides.log; imported behavior also tested |
| `timeout 30s node /work/attach/XB5b5-in/check.mjs scope --base "$BASE"` | 0, checks=8; scope.log; append-only knowledge and fixture ceiling included |
| `timeout 30s node /work/attach/XB5b5-in/check.mjs brands --base "$BASE"` | 1; brands.log; inherited KNOWLEDGE lexer exception, separately reproduced below |
| `timeout 30s git diff --check` | 0; diff-check.log; BASE diff also exits 0, diff-check-base.log |

Initial selector result, 48/1192 files with full=false:

```text
TEST_SELECT pass=366 fail=2 files=48 ms=334191 skip=17
```

Final selector result after the additional pavement-side regression test and documentation/KNOWLEDGE paths, 50/1192 files with full=false:

```text
TEST_SELECT pass=390 fail=2 files=50 ms=353154 skip=17
```

The additional selected files are `tests/e9_xq_labels.test.mjs` and `tests/solo_public.test.mjs`; they pass. No full-suite fallback was invoked.

The two failed test names are `E10 every pinned Git, host or box input declares its environment contract` and `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist`. The exact two files were rerun in a detached BASE Git worktree, not an archive:

```sh
timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/e10_hermetic_census.test.mjs tests/gfx_xb2a_provides.test.mjs
```

That run exits 1 with 3 pass/2 fail. `inherited-comparison.json` proves identical failure names, identical eleven E10 census entries and the same existing `js/gfx/street/input.js -> js/gfx/kits/plan.js` isolation edge; newFailures is empty. Selector's 17 skips are disclosed environmental/inherited skips, not the new contract test. No inherited test or immutable upstream source was changed to hide these failures.

The exact supplied brands command raises `KNOWLEDGE.md: Unterminated string at 2397377`, before completing its file loop. `brands-proof.log` / `brands-inherited.json` reproduce the identical exception by passing the immutable BASE prefix and the appended candidate to the unchanged `scanBrandText`. The checker/scanner/allowlist remain unchanged. The same proof separately scans every other changed file and the new KNOWLEDGE section with that actual scanner, and applies the exact supplied SVG/network/emoji expression to all three new street modules: zero new brand hits, lexer errors or forbidden constructs. This supplemental proof exits 0; it does not turn the official brands gate into PASS. Two newly authored documentation issues found during this review were corrected.

The unmodified diagnostic was run exactly once, in the sole Chromium session. The retained external adapter supplies Linux launch flags, a 640×360 viewport and blocked service workers; a bounded owned local server closes in finally. All diagnostic failures are preserved. The game entered, title hid, traffic invariant violations were zero, and browser JS/request/HTTP error lists were empty. It reports tier 1, ANGLE/SwiftShader Vulkan. The inspected screenshot shows the player in the Opera square; `street:null` means this is inactive base-game functional evidence, not active pass-7/8 visibility proof. Software timing is not a performance measurement.

Diag fails because `audit/herokit_keep_v1.json` is absent from committed HEAD. `timeout 30s git cat-file -e BASE:audit/herokit_keep_v1.json` also exits 128 (`herokit-base.log`), proving the inherited missing input. Generating or fabricating that audit is outside this allowlist.

## Final self-review and host actions

The acceptance and COMMON.md were reread. `/work/evidence/xb5b5/self_review.md` maps numbered acceptance to exact commands, exits and evidence; scope/brand/append-only checks and final diff are captured there. Unchanged `scanBrandText` and the supplied SVG/network/emoji guard remain authoritative. `final-audit.json` verifies eight allowed regular paths, the immutable KNOWLEDGE prefix, fixture size, source provenance and closed owned browser/server. The post-commit acceptance wrapper is recorded separately in accept.log; acceptance of a PARTIAL report does not turn the failed functional gates into PASS.

XB5b8 must compose numeric passes, use `finishStreetDecalPlan`, inject the existing XB3 resources, honor its upload/warm barrier, and run combined real-cell budgets/visibility and activation/legacy coverage after XB5b9. Approved XD3 artwork/catalogue/pool publication is still missing and belongs to its owner. The owner must resolve the two inherited selector failures and the inherited KNOWLEDGE brand-scanner exception, and supply the genuine committed herokit audit before treating all box gates as green.

Combined-world costs, all-path program warm proof, active golden matrices and glyph/wire/flag-off comparisons are deferred to composition/final acceptance. Real GPU timing/VRAM/colour, T3+T1 flag-off/wire checks, combined gfx2=1 through XB10b+XB2cH, 4060/890M phone scenes, the COMMON.md handset bench with OLED Care off and owner review remain deferredToGateB, never PASS here. Street stays off by default.

STATUS: PARTIAL: inherited E10/XB2a selector failures, the BASE KNOWLEDGE brand-lexer exception and missing committed herokit audit block clean box gates; XD3 source artwork remains unavailable for visible composition.

## FU — XB5b5FU (2026-11-08)

The requested clutter-renderer optimization is **NO-GO on the supplied snapshot** `e48d6404fe329f3848bcc0d9257c8075c9676cf2`. All five prerequisite files exist, but `js/gfx/street/clutter.js` has only `clutterPass={id:7,name:'clutter',run(state)}` (line 85). It contains no `update`, mesh/batch construction, `ready`, `frameStats`, `clear`, `dispose`, camera state or epoch. Its repeated whole-state scans (`alreadyOwned`, `trashBay`, source-owner references) occur during planning; they are not the specified camera update path. The documented visual ABI belongs to `buildStreetDecals` in `decal_render.js`, which is outside this follow-up's edit allowlist. A base/path containing the intended clutter renderer is needed to implement the requested fix without inventing an API or changing scope.

Read-only review of the existing decal renderer finds `update` (line 81) looping over cached meshes to change visibility, with no record scans, `Set`/`Map` construction or geometry work. The full-plan joins and cell/pool maps belong to asynchronous `build` (line 92); `clear` releases resources during build publication, context loss and disposal, never during camera updates. No production source or public API/record shape was changed in this follow-up.

Headless evidence is in `/work/evidence/xb5b5fu/`: `baseline.json`, `probe.mjs`, `before.json`, `after.json`, `comparison.json` and test logs. The probe uses Node v24.21.0, the existing `tests/net/register.mjs` loader, and `priorState({cells:[0,1,2,3,4,5,6,7],count:48})` from the required synthetic fixture. Passes 7/8 and `finishStreetDecalPlan` produce 388 clutter records and 117 decals. Only the probe's decal copies use published `XD5/dec_ground_oil1` metadata to exercise real Three/XB3 batch construction with an injected material double; this is neither clutter-renderer nor artwork evidence. Eight cached batches hold all 117 instances.

Each case counts 200 consecutive updates separately from timing. Timing is the median of 25 samples of 200 calls, following 200 warmup calls; all raw samples are retained. The camera starts at `(30,3,25)`; small moves set X to `30+(i%20)*0.01`, retaining the visible cells. Constructor counts use Three's monotonic Object3D/BufferGeometry IDs (including unpublished temporary objects); disposal methods, batch preparation, lease operations and the named collection/array calls are instrumented. This does not count all VM/iterator/heap allocations. `frameStats` and snapshots are outside the measured loop.

| Target / 200 updates | Before median ms | After median ms | New meshes / geometries, before → after | Mesh / geometry disposals, before → after |
|---|---:|---:|---|---|
| Requested clutter renderer | N/A: absent | N/A: absent | N/A | N/A |
| Existing decal API, unchanged camera | 0.106868 | 0.089847 | 0 / 0 → 0 / 0 | 0 / 0 → 0 / 0 |
| Existing decal API, small camera moves | 0.042148 | 0.022141 | 0 / 0 → 0 / 0 | 0 / 0 → 0 / 0 |

Both cases also have `new Map`, `new Set`, `filter`, `map`, `flatMap`, batch preparation and lease acquire/release counts **0 → 0**. Before/after refer to adding the regression test; renderer hashes are identical, so these short CPU timings are run/JIT variation, **not an optimization or GPU performance claim**. The after probe overlapped the contract-test process. Counts, ordered instance matrices/attributes/index bytes and the complete `frameStats` output are identical; their common snapshot hash is `a8363bf9b35dbeb9a4eb679733e2d09317714f7baab3422c214f0d315bf386ad`.

One new contract test covers 200 unchanged-camera and 200 small-movement updates in each of two context epochs, asserting zero new meshes/geometries or disposal, stable object identity/order/counts and every instance/geometry byte, identical `frameStats` JSON, unchanged input and no lease churn. Context restoration must first create replacement batches. This test passes against the unchanged runtime; it is regression coverage for the existing decal factory, not a fails-on-base proof of the unavailable clutter fix.

Validation: the exact bare `node --test tests/gfx_xb5b5_contract.test.mjs` fails before tests on both BASE and candidate (`ERR_MODULE_NOT_FOUND: three`; no package installation attempted). With `--import ./tests/net/register.mjs`, BASE has **23 pass / 1 fail** and the candidate **24 pass / 1 fail**, both with zero skips/TODO. The sole failure is the unchanged authored-provenance assertion: `wires.js` expects `95aa1c4525d85b35102cc42763d0baa6e462835c7f5b8366da150e12bc0e081c`, whereas the supplied file hashes to `010f8a84528734201248aed80ec94fda1ff0b03cce8651bb0ec523c7c963477b`. The pin was not weakened or repinned. `git diff --check` passes.

`node /work/attach/primer/test_select.mjs --base e48d6404fe329f3848bcc0d9257c8075c9676cf2 --run` exits 1: **`TEST_SELECT pass=146 fail=2 files=15 ms=112448 skip=14`** (`full=no`). The failures are the same contract provenance assertion and `E10 every pinned Git, host or box input declares its environment contract`. A detached BASE worktree reproduces E10 with identical diagnostic bytes and the same twelve census entries (`base-census.log`, `audit.json`); no new failure is observed. The 14 selected-suite skips are inherited/environmental; the changed test has none. Only this report and the contract test changed; runtime/API/fixture hashes match BASE. Test commit: `934c1fa`. Post-commit `accept_check.mjs --tag XB5b5FU --report docs/XB5b5_REPORT.md` is recorded in `accept.log`/`accept.json`; acceptance of a NO-GO report does not certify completion of the missing renderer fix.

STATUS: NO-GO
