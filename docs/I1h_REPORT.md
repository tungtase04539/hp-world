# I1hF — material lifecycle, optional boot and evidence

STATUS: PARTIAL. **0 converted, 12 gaps, 2 on the XB7 kitMaterial route (14 constructors).** None of the unsupported constructors is a completed material change. The original inventory omitted the shared G23 `createKit`; this round adds its real unsupported seam to the inventory without changing that producer.

## Baseline and scope

The local BASE is `d3d2f63543524ee6ac599095a34ad85f44580a4f`, a single snapshot containing the prior I1h implementation. The task identifies host provenance as `rv/I1h` / `b7367ed3` on `ea485959`; those are not local ancestors and are not substituted for BASE. `jobs/I1h.md` is absent from this checkout and attachments. I read the supplied primer, prior implementation, `COMMON.md`, `APPROACH_I1.md`, `FACTS.md`, `UPSTREAM.md`, contracts and allowlist. The fix-round request governs differences.

Only the original allowlist is changed. No geometry, producer, graphics, assets, Activities tabs (“Đời sống phố / Câu cá & diều / Bàn cờ”), chess Board host API v1, or fishing/kite hold implementation is edited. `producer-audit.json` records unchanged source hashes for every constructor and all 578 files in the default graph.

## Runtime changes

`materials.js` removes its pending WeakMap entry on disposal and rejection only when that entry still belongs to the same pending promise. Startup is deferred until the promise is cached, covering already-aborted signals. Retrying a failed optional installation disposes its inert handle first; disposing an old handle cannot remove the new one or restore a stale fallback.

Library and actor-look errors resolve an inert attached handle with `enabled:true`, `library:null`, `availability:'unavailable'`, coverage, snapshot and disposal. A warning is emitted once through the supplied `warn`; even a throwing warning handler cannot abort optional installation. Session abort errors still reject. Boot also protects this optional step, preserves the abort/account check, and continues to `startI1World`. Tests exercise the actual XB9 profile mismatch and rejected graphics fetch while the remaining boot uses its real content/solo/jobs composition and the existing `startWorld` observation seam.

`isI1V2Enabled` is an additive export from boot, reused by materials. Tests cover saved registry decision, internal build flag, explicit query, location fallback, explicit off masking location, and default off. The function declaration makes the additive ESM cycle safe; it is never invoked during module initialization.

The unused XB9 reference is retained under F7's explicit documentation option. Its texture-pool cost is shared with the other GFX2 consumers. **I1 itself never reads or releases it**: no material rows or leases are acquired, no materials or warm roots are created, and no consumer receives an XB3 material. QA alone reads diagnostics and checks identities. Disposing I1 never releases another consumer's lease or disposes the page-session library. XB9's own cached rejected input promise is a separate upstream responsibility.

## Generated constructor handoff and tickets

`docs/v2/I1_CLIENT.md` retains earlier sessions and appends an I1h section generated from `I1_MATERIAL_COVERAGE` by `node --import ./tests/net/register.mjs tools/qa/i1h_docs.mjs`. `--check` verifies freshness. Every row has the existing material route or unsupported seam, owner and next step.

| Ticket | Constructors / owner | Required upstream publication |
| --- | --- | --- |
| G3a | `createPortProps`; G3a/XB3/I1f | Geometry and authored parameter preparation before render; preserve ISO/fender instance colours and atlas ownership. `XB3.prepare` actually rejects the existing instanceColor path. |
| G3b | `createStevedoreProps`; G3b/G3a/I1f | Compatible geometry/parameter and borrowed-material lifecycle; forward the factory through I1f. |
| G3c | `createCraneProps`; G3c/G3a/I1f | Geometry preparation and shared ISO colour contract before construction; forward injection. |
| G3d | `createPilotProps`; G3d/G3a/I1f | Per-class geometry/fixed state retaining lamps, emissive values and signs. |
| G3e | `createWelderProps`; G3e/G3a/I1f | Geometry plus clone/local-uniform ownership; separately owned beads/sparks. |
| G3f | `createShipTruck`, `createTruckProps`; G3f/XB7/XB3 | Published truck material/geometry port and compatible unlit lane-paint mapping. |
| G5 | `createGateProps`; G5/G3a/I1f | Transport scene port and geometry/material parameters retaining booth glass and barrier colours. |
| G15c | `startWorldMeshes`; G15c/XB3 | Constructor material/parameter port retaining aSurface, six materials, sign atlas and streaming ownership. |
| G23 | `createChosatScene`, `createNhahatScene`, `createKit`; G23/XB3 | Forward a geometry/material contract through both scene entries to the shared kit; retain per-cell atlas, fade clones and animated light ownership. |
| Existing XB7 route | `installTransportVehicles`, `createTransitMeshes`; G5b/G15d/G5f/XB7 | Keep existing kitMaterial body resources and separately owned overlays. Additional XB3 use still needs producer contracts. |

No additional compatible published injection seam was found. The task's conditional conversion-and-render comparison therefore has no candidate in this scope. Producer signatures and unchanged hashes are retained in `/work/evidence/i1h/producer-audit.json`.

## Browser evidence

The exact command `timeout 3600 node tools/qa/i1h_materials.mjs --out /work/evidence/i1h/browser` was invoked. The tool uses `/opt/box/game-shot.mjs` as the sole Chromium owner, the I1c CDP entry/cleanUI adapter, and unchanged `tools/diag.mjs` / `tools/tour.mjs`. A same-browser handoff uses I1e's exact-source `startI1InternalServe`; this is a local source fixture, not a successful release build or cumulative I1e certificate.

The first attempt is retained in `browser/initial-attempt.json`: the 640×360 origin-picker footer lies at y=814 and has no scroll container, so I1c's pointer click times out. `origin-layout-gap.json` records use of the existing DOM button; no authority call or producer/UI rewrite was made. The owner was paused and the protocol continued through CDP on the same Chromium PID 1353. Connection/paused-server failures are retained, not replaced with successes. A small external CDP helper resumes worker targets left waiting by the paused owner. Final image review, process audit and cleanup evidence accompany the captures.

At T1 the live snapshot has 14 coverage rows, no disposed handle, zero owned rows/leases, and the same XB9 object/promise and published diagnostics. One street root and one transit root are present, jobs/store handles agree, NPC data has 80 rows and nine buses are rendered. Five live transit bodies compare equal to their geometry's borrowed resource material; two overlays retain separate ownership. No transport vehicle body was observed in that camera, so its actual live material observation is explicitly empty; its existing kit route is separately exercised by constructor tests.

The unchanged diagnostic runs to completion but exits 1 because `git show HEAD:audit/herokit_keep_v1.json` fails: the keep blob is absent. The captured traffic invariants are zero. The unchanged tour exits 0 and produces 27 world images plus per-view material JSON. Every tour image was inspected. They are nonblank; the needs HUD remains visible over the world, and several landmark views are distant/occluded. This does not certify material appearance or GPU performance. CPU times and draw observations are labelled **not a GPU certificate**. The renderer's last-pass call count is distinct from X0b's full-frame split counters; unmeasured initial memory zeros are excluded from budget conclusions.

All eight qaTier0–3 / v2 off-on captures completed in Chromium 156.0.8078.73 within one world-capture browser lifetime, with page reloads for immutable tier flags. The task-wide one-browser constraint later FAILED as documented below. All 35 matrix/tour PNGs are inspected (`browser/image-review.json`). T0/T1 have no page, console or HTTP errors; T2/T3 have no page errors but do have missing FULL asset requests (including `assets/N1_Nam.glb`, `assets/lechan.glb`, horizon, KTX2 and audio). This is a lite-only checkout; forced high tiers select FULL paths despite `quality=lite`. Their images show incomplete opera surfaces and a placeholder player. Do not accept those images as visual parity.

| Tier | Programs off → on | Textures off → on | Geometries off → on | Full-frame calls p95 off → on | New programs after entry / limit | Buses | Shared pool MiB | Duplicate gate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T0 | 172 → 178 | 163 → 171 | 452 → 464 | 416 → 431 | 2 / 4 | 9 | 5.2816 | PASS |
| T1 | 173 → 179 | 180 → 196 | 461 → 587 | 424 → 441 | 0 / 6 | 9 | 15.7587 | PASS |
| T2 | 191 → 200 | 108 → 129 | 402 → 407 | 530 → 538 | 3 / 12 | 17 | 103.9602 | PASS |
| T3 | 190 → 200 | 120 → 138 | 410 → 418 | 557 → 569 | 2 / 12 | 17 | 162.6290 | PASS |

`browser/metrics.json` contains full BUDGET/SHARES, triangles, heap, per-constructor observations, errors and identity results; `summary.json` retains the underlying material/cache identities. T0/T1/T2/T3 on-off program deltas are +6/+6/+9/+10; T0 exceeds its +4 row. These are whole-v2 comparisons, not costs attributable to an I1 material change. The short entry samples pass duplicate and new-program checks, but the unchanged T1 **tour warm-up gate FAILS: 8 new programs / limit 6** (`lm_museum_zinc`, `lm_sign`, `lm_bronze`, four unnamed programs, `kit_g5f_ferry`). Complete keys remain in the raw JSON; no program is subtracted to improve the verdict. No real GPU performance conclusion or optimization follows from these CPU observations.

Observed budget rows exceed calls total/main and triangles at low tiers (T0 total 431/120, triangles 1,208,426/400,000; T1 total 441/180, main 416/140, triangles 1,221,045/1,000,000); T2 total 538/500 and main 425/320; T3 main 443/380. Unscanned X0b memory is `measuredAt:null`, so GPU-memory rows are **missing**, not measured zero. The pool MiB column is shared XB9 allocation, not I1-owned or measured driver memory. CPU/GPU timings remain PARTIAL. The over-share handoff is T1 kits calls 187/63 and tris 516,137/350,000; street calls 67/27 and tris 435,032/150,000; vegetation calls 22/18 and tris 105,244/100,000; landmarks calls 30/18; traffic/NPC/actors calls 46/27. T2 street tris are 851,948/600,000. No SHARES table exists for T0; T3 has no observed over-share row.

Exact diagnostic commands, both using the same page and unchanged tool sources:

```sh
timeout 180 /usr/local/bin/node --loader /work/evidence/i1h/browser/diagnostics/loader.mjs tools/diag.mjs --port 36821 --quality lite --software
timeout 900 /usr/local/bin/node --loader /work/evidence/i1h/browser/diagnostics/loader.mjs tools/tour.mjs --port 36821 --quality lite --out /work/evidence/i1h/browser/diagnostics/tour
```

The continuation command was `timeout 2400 node tools/qa/i1h_materials.mjs --out /work/evidence/i1h/browser --attach http://127.0.0.1:35021` (exit 1). After saving `summary-capture.json`, the browser was closed via CDP and the paused owner resumed. The original exact command also exits 1, with owner error `stats: browserContext.newPage: Target page, context or browser has been closed`; its stale final output is retained as `summary-owner-final.json`. `cleanup.json` verifies zero live Chromium processes before tests. This is completed observation evidence with a failed automated owner flow, not a clean browser-command pass.

The running continuation had an earlier QA revision. Final pure evaluation was applied to its retained observations using `node /work/evidence/i1h/finalize_browser.mjs`; raw hash, evaluator hash and reason are recorded in `summary.json`. No runtime source changed during the world capture. The material tool itself launched one Chromium. The final tool includes DOM entry handling and rejects failed runtime/diag/helper/tour-warm results, but a fresh unattended end-to-end run of that final revision remains unverified under the one-browser constraint.

## Off-graph and available gates

Large capture JSON files are stored as `.json.gz` without changing uncompressed bytes; `/work/evidence/i1h/compression-manifest.json` records both hashes and names. Smaller `metrics.json`, `self_review.md` and the exact requested `offgraph.json` remain directly readable.

The spec command text was wrong: `tools/qa/i1_offgraph.mjs` takes a **positional root**, not `--base`. The commands were run against a clean BASE worktree and the candidate:

```sh
timeout 120 node tools/qa/i1_offgraph.mjs /work/base-I1h
timeout 120 node tools/qa/i1_offgraph.mjs /work/repo
```

`/work/evidence/i1h/offgraph.json` retains both complete outputs, raw SHA256s and comparisons. The raw JSON differs only in its absolute `root` field. Giving that field the same `<root>` label yields identical output SHA256 `fbb2d891f9707bf6e51f35ede0df16eb4987411953c2583e08d969b6f6a29647`; removing only root yields identical graph data. All 578 reachable source files are byte-identical and no changed path intersects that graph. This is dispatch BASE proof, not missing pre-I1 history. The reviewer's abbreviated `ce94c5eb…0645` digest is not silently substituted for the actual outputs.

Both exact mandatory full-suite commands were run sequentially, outside browser activity:

```sh
timeout 2700 node /work/attach/I1h-in/suites.mjs /work/base-I1h /work/evidence/i1h/base
timeout 2700 node /work/attach/I1h-in/suites.mjs /work/repo /work/evidence/i1h/final
```

Both exit 1 before inventory/TAP with `test directory exceeds authorized depth: <root>/tests/fixtures/gfx_xb3/design/XD1/data`. The failures match after replacing only the root path. `suites-comparison.json` keeps the complete errors and explicitly sets test-name comparison to null. Therefore complete BASE/final suite comparison is **unmet**, not green. The attachment is not edited and no fixture or test is removed to evade its guard. A supplemental affected non-browser comparison is separately labelled; it cannot replace the mandatory full runner. The first supplemental selection excluded `club_form` and `g17b_cups_tab_dom` but missed G9's indirect `runPhoneSmoke → chromium.launch`. On BASE that test **launched a second Chromium**, then failed with `page.waitForFunction: Timeout 15000ms exceeded.` and closed it. This violates COMMON's task-wide one-browser constraint; it is a QA execution error, not an authorized exception. The log is retained under `supplemental-initial/`, and `browser/session-constraint-failure.json` records two total launches. I stopped the comparison before its final browser counterpart, audited indirect calls, and corrected the identical subset to 128 client + 7 server files, excluding all three browser-containing files on both trees. No test source or skip condition was changed. No live Chromium remains. The corrected supplemental comparison cannot satisfy the full-suite or one-browser acceptance.

The corrected supplemental comparison completed with `timeout 5000 python3 /work/evidence/i1h/compare_supplemental.py`; exact expanded file lists/argv are in `supplemental-status.json`. `python3 /work/evidence/i1h/compare_tap.py` compares all root and nested assertions by name/occurrence, preserving every SKIP/TODO directive and reason. It compares 925 client and 65 server assertions per tree, with no changed skip/TODO:

| Identical selected files | BASE pass / fail / skip | Final pass / fail / skip | Name/result differences |
| --- | --- | --- | --- |
| 128 client files | 903 / 2 / 20 | 902 / 3 / 20 | One allocation-sampling test |
| 7 server files | 63 / 0 / 2 | 63 / 0 / 2 | None |

Both client runs fail `E10 every pinned Git, host or box input declares its environment contract` (twelve ungated external-input declarations) and `XB2a static isolation: no game consumer, pure workers, brands and allowlist` (`js/gfx/kits/card_details.js`). Final also fails `0 cấp phát mỗi khung ở vòng nóng (96 người đi trong đám đông dày) — nametags.js và remote_avatars.js`, which passed in the corrected BASE run but failed in the retained initial BASE run (336.04 versus final 333.4 B/frame). A single targeted follow-up on each tree using `timeout 120 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 '--test-name-pattern=^0 cấp phát mỗi khung' tests/net/nametags.test.mjs` failed both (619.92 / 620.97 B/frame). `allocation-followup.json` preserves all outcomes and identical hashes of the test, nametags and remote-avatars source. This is an inherited intermittent sampling failure; the corrected comparison's one difference is **not removed or relabelled as equality**. No test/threshold/producer was changed. The test-selector listing was used to prepare the subset; it is not a `TEST_SELECT --run` pass claim.

Focused regression is green: `timeout 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1h_*.test.mjs` passes 23/23; the same runner on `tests/v2/i1c_boot.test.mjs tests/v2/i1c_qa.test.mjs` passes 10/10 (zero skips). Original H1 on BASE passes 7/7. The new recovery/fetch tests fail BASE 0/11 and pass final; the added actor/QA tests fail BASE 0/3 (two actor behavior failures and absent implementation `tools/qa/i1h_materials.mjs`). Only new tests were copied to BASE, then removed. Logs and exact argv are retained with `.status.json`; no implementation was overlaid on BASE.

Final `check.mjs requires`, `provides` and `scope` all pass, including every untracked/changed path and the single EOF KNOWLEDGE section. `git diff --check` and generated-doc `--check` pass. All seven REQUIRES pass. Attachment inputs fail only the supplied `PREFLIGHT_GAPS.md` checksum. `waterbfs` reaches all five destinations. Brand grep reports two existing findings outside changed files (`js/gfx/lod/horizon_data.js`, `js/gfx/profile.js`); changed-file findings are empty. Exact commands, statuses and evidence paths are in `/work/evidence/i1h/self_review.md`.

STATUS: PARTIAL: 0 converted, 12 gaps, 2 on the XB7 kitMaterial route; producer seams, complete mandatory suite comparison, input checksum, T1 tour warm-up, FULL asset/visual coverage, task-wide one-browser constraint, unattended browser-command flow and diagnostic keep-blob/GPU gates remain unmet.
