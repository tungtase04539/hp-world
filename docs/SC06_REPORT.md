# SC06 — schools2011 runtime

Delivered the injected main-thread school runtime and 20 deterministic regressions. All owned tests pass in three runs and plain Node, with zero skips/TODOs; all four tiers satisfy the draw, geometry and texture limits. Selected coverage is complete for 363 files, full=false. All 34 failed assertions reproduce on the pinned base under the documented comparisons.

Pinned BASE / initial HEAD: `d14ea1d2ebaad51e6d3f616858b11dcbfe00bd0f`. Branch: `mac/SC06`. Native host: darwin/arm64, v24.22.2. Evidence E: `/Users/macstudio/hp-world-work/jobs-out/SC06`. The delivery commit is recorded in E/commit.json after committing this report. The local stale branch ref was never a diff target.

## API and SC07 wiring

E/api.md records the pinned exports, signatures and file:line references read with docs/SC02–SC05_REPORT.md. No required consumer capability is missing. STREAM reuses SC03's deeply frozen table; CALL_CAP is frozen; SLICE_MS=4 and SLICE_VERTS=12000. The public handle is tick(dt,time), stats(), debug(), resident() and dispose(); resident() returns school IDs. JSDoc lists all 17 dependency keys.

SC07 loads names.json, decor.json and ceremony.json, validates the latter with parseCeremonyTable, and injects the schools/anchors. It claims school parcels before generic buildings, then calls initSchools after the native static collision closures and world.lmMasses exist. Pass the actual addCollider(x,z,r) and lmSolid(ring,key) closures, groundHeightNoDeck, an explicit TIER, the live viewer callback, lang/search and flagOn=SCHOOLS_ON. Register exactly one world updater calling handle.tick(dt,time). initSchools registers none. The module performs no data loading.

```js
const handle = initSchools(world, {
  scene, tier: TIER, schools, anchors, names, lang,
  decorTable, ceremonyTable: parseCeremonyTable(ceremonyJSON),
  search, flagOn: SCHOOLS_ON, viewer,
  addCollider, lmSolid, groundHeightNoDeck,
});
world.updaters.push((dt, time) => handle.tick(dt, time));
```

Each school is planned once. Static circles use addCollider so the lazy grid remains valid. Block rings are converted from SC02's flat format to the point pairs required by world.js:18682; the same ring is shared with world.lmMasses. Gate circles and bounded fence circles meet 2+ceil(perimeter/3); building solids use exact polygons. Static circles/masses intentionally remain after disposal.

Initialization caches CPU plans/raw geometry. Tick installs the nearest unbuilt massing campus using the current viewer, with two city meshes (one at T0). Details use nearest K/R selection, R+20 exit hysteresis and a separate near threshold. SC03's synchronous merge layout is copied/rebased in bounded batches so both clocks and vertices limit the job; completion atomically replaces the material batches and disposes old geometry. Persistent atlases/layers keep textures stable. Signs pin/release LRU slots, flags share uTime, and decoration excludes thptnq. The __hp getter is published from tick after main's replacement.

## TASK and acceptance A0–A5

| Gate | Result | Evidence in E |
|---|---|---|
| A0 | 18/18 pinned source checks; API review complete | requires.json, api.md, start.json |
| A1 | All census hits classified read-only; no outside or incidental edit needed | census.txt, census-classification.txt |
| A2 red | Exit 1 before implementation with exact first message “player at a school gate must have that school resident”; final test replay on base also fails with that message | base-red.tap, base-red-current.tap |
| A2 green | 20/0/0/0 pass/fail/skip/TODO, three identical walk-hash runs; plain Node 20/0/0/0 | final.tap, final-2.tap, final-3.tap, plain.tap, own-results.json |
| A3 fixed group | 134 pass / 3 inherited SC03 failures / 0 skip | regress-final.tap, base-sc03.tap |
| A3 policy | JS ratchet and brand exit 0; owned content findings 0; global publication exit 1 on both trees with identical 1,966 errors | i18n-js.json, brand-final.log, owned-content-policy.json, pre_c2c.json, policy-comparison.json |
| A3 selected | 284 completed original files + 79 resumed files = 363 unique; full=false; 34 inherited failures | selection-coverage.json, test-select.log, test-select-continuation.log, failure-comparison.json |
| A3 final owned replay | 20 pass / 0 fail through the supplied selector's normal plain-Node mode, after the world-ring adapter correction | selected-owned-final.tap |
| A4 | All tier budgets and three real-clock T3 slice runs pass | budget.json, slices.json, calibration.tap |
| A5 | Exactly WRITE_SET; four Provides regexes and behavior pass; frozen source hashes match; whitespace clean | scope.json, provides.json, frozen-source.json, diff-stat.txt |

The Mac source-only instruction makes REQUIRES_LOG N/A; final_gate.log was not read. NQ06.md's exact helper text was absent from the supplied inputs and checkout. E/deadline.mjs implements the specified detached child, group SIGTERM, SIGKILL two seconds later and exit 124, with mandatory ancestry/cwd checks. Its forced-escalation self-test exits 124 in 3255 ms. No GNU timeout is used.

Additional negative controls caught initial-viewer massing order and flat-versus-pair world rings before final validation (massing-red.tap, world-rings-red.tap). The stricter fake lmSolid now performs the native destructuring/bounds calculation. All 40 read-only name rows validate in both supplied languages (names-api-check.json).

## Geometry, calls and texture budgets

Tests synthesize 12 schools across all six levels and synth 0/1/2 on a 1.6 km line, two decoration anchors and the excluded thptnq anchor. The viewer passes ten schools in 10 m steps with two ticks per step, returns, and repeats the identical walk at each explicit tier. A separate T3 cluster contains eight dense campuses.

Every row records gpu=node. Tris/calls come from visible draw objects and real buffer/index counts; texture MiB uses canvas dimensions and the applicable 4/3 mip allowance. These are CPU counts, not GPU/frame-time measurements. Tests enforce the full per-step formula: massing cap + resident*(detail cap+200) + (resident+anchors)*120.

| Tier | Case | Max calls/cap | Max tris | Max MiB/cap | Max resident | Max sign slots |
|---|---|---|---|---|---|---|
| T0 | walk | 6/6 | 412 | 1.844/2 | 2 | 8 |
| T1 | walk | 8/8 | 850 | 2.531/3 | 3 | 8 |
| T2 | walk | 10/10 | 6,914 | 10.062/12 | 4 | 8 |
| T3 | walk | 10/10 | 9,870 | 10.062/12 | 5 | 8 |
| T3 | cluster | 10/10 | 34,740 | 10.062/12 | 8 | 8 |

G8 verifies fixed collider counts, zero registered updaters, sign slots <=8 and identical texture counts after return. The gate probe uses the copied world circle push at radius .45 along every gate normal from -4 to +4 metres; displacement stays <=.05 m. Prototype spies verify every created geometry, material, texture and instanced mesh is disposed, including cancelled merges; a second dispose and later tick do nothing.

## Mac slice calibration

SLICE_VERTS=12000; the observed charged maximum is 11736. All three real performance.now runs meet p95<=4 ms and max<=8 ms. Each run uses T3, gpu=node and a dense eight-school walk.

| Run | Tier | GPU label | Samples | p95 ms | Max ms | Max charged vertices |
|---|---|---|---|---|---|---|
| 1 | T3 | node | 300 | 0.127 | 1.675 | 11736 |
| 2 | T3 | node | 300 | 0.145 | 2.114 | 11736 |
| 3 | T3 | node | 300 | 0.126 | 1.605 | 11736 |

## Commands and exits

C1: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/schools/sc06_runtime.test.mjs` (900 s) exits 0 three times. The same file as plain `node --test --test-concurrency=1 tests/schools/sc06_runtime.test.mjs` exits 0. C2 is the C1 command on detached pinned BASE with the final test copied in: exit 1, no import/syntax/skip substitute for the named assertion.

C3 (1,800 s) is the prescribed register/concurrency=1 command over SC06, sc02_plan, sc03_build, sc04_signs, sc05_decor, e10_hermetic_census, nx225_hermetic_census, a14_phone_icons, i18n/nx131_js_scan, rel1_worker_imports and a11_lm_budget: exit 1 for the three confirmed inherited SC03 cases. Policy CLIs (300 s each): check_i18n_js.mjs --ci --json exits 0; ci_brand_grep.mjs exits 0; pre_c2c_content.mjs exits 1 on candidate and 1 on base. Zero owned additions: JS totals 9,071 on both trees, inventory 951→952, and publication errors 1,966→1,966. No baseline changed.

The C3 test command is:

```sh
node E/deadline.mjs 1800 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/schools/sc06_runtime.test.mjs tests/schools/sc02_plan.test.mjs tests/schools/sc03_build.test.mjs tests/schools/sc04_signs.test.mjs tests/schools/sc05_decor.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/a14_phone_icons.test.mjs tests/i18n/nx131_js_scan.test.mjs tests/rel1_worker_imports.test.mjs tests/a11_lm_budget.test.mjs
```

C4: `SC06_BUDGET_OUT=E/budget.json SC06_SLICES_OUT=E/slices.json node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/schools/sc06_runtime.test.mjs` exits 0 (22/0/0/0 including the two evidence cases).

C5 uses the MAC_ATTACH-mapped supplied selector at `/Users/macstudio/hp-world-work/macq/jobs/SC06/incoming/inputs/box-attach/primer/test_select.mjs`, always with `--base d14ea1d2ebaad51e6d3f616858b11dcbfe00bd0f`. The 180 s --json --no-cache invocation exits 0; final selection matches the original 363/1,623 files, full=false. The prescribed 2,700 s --run --no-cache invocation exits 124 during `server/test/nx49_shop_occupancy.test.js`. The same supplied module's runTests export restarts that file and the remaining 78 from their starts under a 1,800 s bound, exit 0. The interrupted partial file is excluded from original completed-file counts. Only selected files ran; the full suite was never requested.

The original invocation emitted no final aggregate footer. This is the actual continuation footer, describing its 79 files:

```text
TEST_SELECT pass=730 fail=0 files=79 ms=515561 skip=3
```

The final owned one-file replay also emits `TEST_SELECT pass=20 fail=0 files=1 ms=836`. Deferred server failure details are retained in candidate-server-failures.tap/candidate-server-census.tap and the matching base-server/base-nx140 logs. Existing browser-capable selected files retained normal selector modes; no case was refused due to the own-gate Node restriction. Their optional GPU CLI branches were not invoked. GPU, diag and waterbfs are N/A for SC06; SC07 wires and SC08 captures them.

## Confirmed inherited failures

34 assertions in 18 files are base/env and do not represent an SC06 failure. Raw logs are retained. Comparison normalizes checkout/scratch paths, PIDs, timing/output hashes and asynchronous Node-internal stack frames; assertion data and repository frames remain. SEVb's historical-diff oracle has the same 108 forbidden characters in the same order and the same first witness on both trees; its captured ASCII corpus grows by this module. sevb-parity.json proves the unchanged forbidden sequence and zero owned forbidden characters.

| File | Failed assertions | Classification |
|---|---|---|
| `server/test/i1a_economy.test.js` | 1 | base/env |
| `server/test/i1e_internal.test.js` | 1 | base/env |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | base/env |
| `server/test/nx170_actor_gate.test.js` | 1 | base/env |
| `server/test/nx196_platform_gate.test.js` | 1 | base/env |
| `server/test/nx197_social_gate.test.js` | 1 | base/env |
| `server/test/nx203_safety_routes.test.js` | 1 | base/env |
| `tests/fix2fu_watchdog.test.mjs` | 3 | base/env |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env |
| `tests/pages/build_pages.test.mjs` | 2 | base/env |
| `tests/pages/glb_parts.test.mjs` | 1 | base/env |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | base/env |
| `tests/schools/sc03_build.test.mjs` | 3 | base/env |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env |
| `tests/v2/nx48_asset_manifest.test.mjs` | 1 | base/env |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env |
| `tests/v2/sevb_shelter.test.mjs` | 1 | base/env |

Linux /proc watchdog fixtures left blocked descendants. Exactly 8 session-owned PIDs were stopped, leaf first, after fresh ancestry and cwd verification (owned-cleanup.jsonl). The deadline's original group signal checks are in deadline-signals.jsonl. No foreign process or port was signaled/freed. Temporary pinned-base checkout cleanup is recorded separately in base-cleanup.json.

## Scope, risks and Incidental

Only js/schools/index.js, tests/schools/sc06_runtime.test.mjs and this report changed. All SC01–SC05 code/tests/content, world/main, NQ paths, registry, policy baselines and KNOWLEDGE.md remain unchanged. Incidental: none. No push, deployment, install, release or owner visual approval is claimed. Existing selected publication tests only use their dry-run/fixture paths.

Initialization deliberately caches CPU planning/raw geometry before the sliced installs; production initialization cost and native rendering remain integration checks. Static collision registrations survive dispose because the native API has no removal. Existing release-wide publication debt remains outside this write set; SC06 adds zero findings. The Node gates do not establish font appearance, native GPU timing or world tour acceptance.

| File | SHA-256 |
|---|---|
| js/schools/index.js | b961c883024183f450995e131f63467e3a8d7e993b1b52935477a70fcd4690ad |
| tests/schools/sc06_runtime.test.mjs | 2f67635180fcdd027df9c5e084bd27be801cfb998dc13df49181e1987ac8b035 |

## SC06 (2026-11-14)

Append-ready lesson for the read-only KNOWLEDGE.md: validate representations at module boundaries. A recording-only collision fake missed that SC02 uses flat rings while the native world destructures point pairs; copy the native bounds contract into the fake. Keep persistent atlas/layer ownership separate from disposable merged geometry, and check both vertex work and elapsed time before advancing jobs. Select massing with the live viewer. Nested Node tests must self-register before importing repo code. Preserve the actual selected-run footer and prove a bounded continuation's file union against the original full=false selection.

E/self_review.md contains the final TASK/a–j/A0–A5 audit. E/SC06_REPORT.md and docs/SC06_REPORT.md are byte-identical.

STATUS: GO
