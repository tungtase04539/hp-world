# NX171 — danh mục diều dk04–dk08

The five new seller items are implemented and their purchase, ownership, flight and Sổ paths pass the new regressions. The required compatibility gates remain NO-GO: existing catalog assertions and the G16 regeneration path contradict the permitted changes.

Source SHA captured before edits: `4c58e16e17da549110219462b060181ced63661f`. Branch: `mac/NX171`. The pinned SHA was used for every base comparison; the local noibo ref was not used.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX171`. No attachments, installs, child agents, push, deployment or release were used.

## Implementation and proposals

GEAR now contains eight seller kites. Only dk04–dk08 gain legacy metadata. The owned list follows GEAR, and new IDs reuse the approved procedural star outline, geometry and spars with the catalog colour on the sail. The original three keep the same canvas operations, image URLs and geometry bytes at tiers 0–3. Remote colours come from GEAR and remain cached as numbers for the frame loop.

Prices and colour selections below are **PROPOSAL** for the decision desk, not a new pricing policy. The 7000 point is used for dk04/dk06/dk08 and the existing 8500 point for dk05/dk07. Names are exact `name.vi` / `name.en` values from read-only `content/v2/so/dieu.json`.

| Item / authored name | Price PROPOSAL (đ) | Colour PROPOSAL | Existing D2 tint and token source |
| --- | ---: | --- | --- |
| life2_kite_dk04 — Diều nếp sông / River-fold kite | 7000 | #1b7a80 | teal: assets/v2/d2-icons.json:2699; css/ui3/tokens.css:69 |
| life2_kite_dk05 — Diều cánh hoa / Blossom kite | 8500 | #cf2b1b | accent: assets/v2/d2-icons.json:2716; css/ui3/tokens.css:65 |
| life2_kite_dk06 — Diều lá bàng / Sea almond leaf kite | 7000 | #2f7d5b | green: assets/v2/d2-icons.json:2733; css/ui3/tokens.css:71 |
| life2_kite_dk07 — Diều mây ngang / Crosswise cloud kite | 8500 | #1b7a80 | teal: assets/v2/d2-icons.json:2750; css/ui3/tokens.css:69 |
| life2_kite_dk08 — Diều thuyền giấy / Paper boat kite | 7000 | #1b7a80 | teal: assets/v2/d2-icons.json:2767; css/ui3/tokens.css:69 |

The online regression uses real authenticated routes and in-memory PGlite via startServer/createDb. It buys dk04/dk08 and the old three, verifies exact wallet debits and idempotency, completes a KF1 dk04 replay and reads confirmed Sổ entries. Solo executes the actual js/life2.js command closure, then the real KF1/G20/G16 adapters. Model confirmation uses the existing online holdings reconciliation and solo G16 import; flight feat confirmation uses the existing KF1 producer.

## A1 — pinned-base contracts

All ten code REQUIRES and the REQUIRES_NOT pass against `git show 4c58e16e17da549110219462b060181ced63661f:<path>`. Evidence: `contracts-base.txt`, `contracts-recheck.txt`, `source-sha.txt`. Reproducible check: `timeout 30s python3 /Users/macstudio/hp-world-work/jobs-out/NX171/verify_contracts.py` (exit 0).
The five REQUIRES_LOG patterns are recorded as MISS in local Git history. The external dispatcher final_gate.log was not supplied; trusted dispatcher admission is separate from this checkout audit. No merge markers were created.

## A2/A3 — tests first and final regression

Exact new-test command (outer timeout 1000 s; pipefail enabled):

```bash
node --test --test-concurrency=1 --test-timeout=900000 server/test/nx171_kites.test.js tests/v2/nx171_kites.test.mjs
```

| Evidence | Exit | Result |
| --- | ---: | --- |
| base-red.tap, unchanged production before implementation | 1 | tests=9, pass=2, fail=7, skipped=0 |
| base-red-final-tests.tap, final test source over pinned production | 1 | tests=9, pass=2, fail=7, skipped=0 |
| final.tap, restored final candidate | 0 | tests=9, pass=9, fail=0, skipped=0 |

Base-red fails on the missing dk04 seller item: online `bad_item`, solo null purchase, missing mapping/catalog entries. It is not a setup or skipped-test failure. `base-red-production.json` proves the initial five production files matched base; `base-replay-state.json` proves the final-source base overlay and byte-exact candidate restoration.
The rendering regression commits 12 pinned-base SHA-256 fingerprints covering complete canvas call sequences and typed geometry buffers. Raw capture: `base-render-traces.json`. New skins build at all four tiers without image requests or text. Launcher ownership is checked in linked, online GET and saved solo lanes.

Exact required existing-test command (outer timeout 1200 s):

```bash
node --test --test-concurrency=1 --test-timeout=900000 server/test/life2.test.js server/test/life2_http.test.js server/test/kf1b_authority.test.js server/test/kf1b_http.test.js server/test/kite_lease.test.js server/test/so_v2.test.js tests/act_style_b_hobby.test.mjs
```

| Evidence | Exit | Result |
| --- | ---: | --- |
| regression-base.tap | 0 | tests=64, pass=64, fail=0, skipped=0 |
| regression-final.tap | 0 | tests=64, pass=64, fail=0, skipped=0 |

`regression-name-comparison.json` compares every name and outcome. Existing test files are unchanged. HTTP request triplets are paced to respect the unchanged real-time LIFE2 limiter.
Additional final check: `node --test --test-concurrency=1 --test-timeout=90000 tests/pages/rel2_release_blockers.test.mjs tests/j12bF_materials.test.mjs tests/j12bG_look.test.mjs tests/j12bI_materials.test.mjs` → exit 0; tests=29, pass=29, fail=0, skipped=0. The initial release-scanner failure was fixed by resolving fallback design identity before the original procedural-star branch. No asset or existing test was changed.

## A4 — selector and base/env comparison

Commands (outer timeouts 300 s and 7200 s):

```bash
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c58e16e17da549110219462b060181ced63661f --json --no-cache
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c58e16e17da549110219462b060181ced63661f --run --no-cache
```

Preflight exit 0: `full=false`, selected 514/1414 files. Run exit 1. No full suite was run. Literal footer:

```text
TEST_SELECT pass=5370 fail=50 files=514 ms=4015187 skip=16
```

The final-source preflight repeats the same JSON command: exit 0, `full=false`, selected 514/1414 files, with no added or removed selections. Evidence: `test-select-final-plan.json` and `test-select-plan-comparison.json`.
Failed selected files were replayed against pinned production using `timeout --kill-after=15s 3600s python3 /Users/macstudio/hp-world-work/jobs-out/NX171/replay_base.py`. Exact grouped Node commands/exits are in `base-replay-commands.json`; all per-name causes and outcomes are in `selected-failure-classification.json`.
The I1e fixture failed while reading Linux `/proc` and left two timer processes open. Task-owned ancestry and exact fixture commands were verified before terminating only those timers. The test failure remains in the selector output. Evidence: `i1e-owned-processes.json`, `i1e-selector-cleanup.json`, `i1e-cleanup-verify.log`, plus the corresponding base replay cleanup evidence.

| Classification | File | Failing test names / evidence |
| --- | --- | --- |
| base/env | server/test/i1a_economy.test.js | I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay — Error: ENOENT: no such file or directory, mkdtemp '/work/i1a-restart-XXXXXX' |
| base/env | server/test/i1e_internal.test.js | I1e rejected options and startup timeout leave no generated fixture or child — Error: ENOENT: no such file or directory, open '/proc/self/task/71136/children' |
| base/env | server/test/nx140_gateway_seq_fuzz.test.js | NX140 observes a swallowed synchronous handler throw<br>NX140 observes an asynchronous handler rejection<br>NX140 seeded valid sequences preserve policies, canary and cleaned memory — Native resource-baseline/child RSS failures reproduce on base; individual outcomes vary across complete runs. |
| base/env | server/test/nx91_lifecycle.test.js | NX91 normal enabled directory discovery links the real eat provider before serving requests — AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal: |
| base/env | tests/e10_hermetic_census.test.mjs | E10 every pinned Git, host or box input declares its environment contract — AssertionError [ERR_ASSERTION]: Ungated external inputs: |
| base/env | tests/j12b_spots.test.mjs | two generator runs produce byte-identical checked-in outputs — AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal: |
| base/env | tests/nx86_mackit_negative_fixture.test.mjs | NX86 actual original consumer passes inside a three-slot outer environment<br>NX86 supervisor reaps detached descendants and removes owned fixtures on failure<br>NX86 supervisor reaps detached descendants and removes owned fixtures on abort<br>NX86 supervisor reaps detached descendants and removes owned fixtures on deadline — Error: Supervisor exit 1: Traceback (most recent call last): |
| base/env | tests/nx87_overlap_fixture_contract.test.mjs | complete original consumer with absent host archives and unrelated cwd<br>complete original consumer with misleading host archives and unrelated cwd<br>all 32 actual spec mutations fail their relevant original assertion and restore cleanly<br>missing and inherited-missing inputs fail explicitly in the complete original consumer<br>deadline and abort reap owned descendants and close supervisor handles — AssertionError [ERR_ASSERTION]: supervisor must record exit, resources and reap observations: Traceback (most recent call last): |
| base/env | tests/pages/build_pages.test.mjs | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD<br>deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản — AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal: |
| base/env | tests/pages/glb_parts.test.mjs | kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB — AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal: |
| base/env | tests/pages/nx83_release_fixture_lifetime.test.mjs | NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings<br>NX83 independent real build outputs clean success, refusal and error siblings<br>NX83 interruption fails the owned child and reaps descendants before scratch deletion — AssertionError [ERR_ASSERTION]: { |
| base/env | tests/v2/fixtures/nxjc/rendered.test.mjs | NXJc native origin Start remains reachable with the production stylesheet cascade<br>NXJcc native saving focus stays in the active dialog after disabling, resizing and both Tab directions — Error: GPU lock timeout: /Users/macstudio/hp-world-work/.locks/apple-gpu.lock (3 slots busy); inspect owner.json before manual recovery |
| base/env | tests/v2/g17b_cups_tab_dom.test.mjs | G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity (parent failure induced by the child)<br>1280 px day — Variable external SVG use hydration bounds: selected 1280 px day failure reproduced on base; separate base attempts also pass. All outcomes retained. |
| base/env | tests/v2/i1e_activation.test.mjs | I1e smoke timeout cleans a real detached grandchild before returning — Error: ENOENT: no such file or directory, scandir '/proc' |
| base/env | tests/v2/nx07_migration_scope.test.mjs | NX07 migration scope: migration 220 target accepts current catch-up<br>NX07 migration scope: G9r migration 240 target accepts current catch-up — Error: NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin |
| base/env | tests/v2/nx75_migration_fixture_lifetime.test.mjs | NX75 lifetime: actual NX07 target cancellation drains startup before the next target<br>NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts<br>NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection<br>NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal — AssertionError [ERR_ASSERTION]: real migration 220 startup must be held |
| base/env | tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner<br>NX76 runChild timeout reaps a TERM-resistant detached descendant<br>NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity<br>NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure<br>NX76 real authority setup fault is asserted and all owned disposers run<br>NX76 real authority dispose fault is asserted and all owned disposers run<br>NX76 runChild cancellation awaits the resistant detached descendant without timing out<br>NX76 runChild spawn error is bounded and leaves the borrowed owner available — Error: NX08 session startup failed: {"code":1,"signal":null}; see /Users/macstudio/hp-world-work/tmp/nx08-contract-bJa5Xr |
| fixed after selector | tests/pages/rel2_release_blockers.test.mjs | REL2 kite runtime URLs all ship with exact PNG provenance and exact HUD icon includes — render-release-final.tap: 29 pass; fallback design normalization preserves the original procedural star branch |
| not reproduced | tests/pages/build_pages.test.mjs | NX106 catalog batches preserve large blobs, small shared backings and hash/size/missing refusals — nx106-candidate-rerun.tap: 1 pass; selected-base-pages.tap and nx106-base-companion.tap also pass this name |
| committed-source guard | server/test/nx112_u18_cohort.test.js | NX112: real minor/adult cohort proves XP intervals, equal nonzero wages, limit, replay and midnight — post-commit-nx112.tap (exit 0); runtime tree hashes recorded before the report-only amend |
| committed-source guard | server/test/nx112_u18_cohort.test.js | NX112: the real capture rejects an inconsistent committed balance and retains failed reconciliation rows — post-commit-nx112.tap (exit 0); runtime tree hashes recorded before the report-only amend |

Selector accounting: 42 base/env outcomes including the induced Cups parent failure; four protected catalog/generator conflicts; one release failure subsequently fixed and retested; two committed-source guards; one scratch-cleanup outcome passing focused candidate/base retests. The 49 detailed failure records plus one induced parent account for all 50 raw selector failures.
Additional fixed-count base checks retained both pass and fail outcomes for Cups SVG-use hydration and gateway child-RSS ceilings. Commands/exits: `extra-base-commands.json`; logs: g17b-base-repeat-1.tap, g17b-base-repeat-2.tap and nx140-base-repeat.tap. No existing test or threshold was changed. `extra-base-state.json` proves byte-exact candidate restoration.
Focused unchanged-test checks: `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=90000 tests/v2/g17b_cups_tab_dom.test.mjs` retains the SVG-use hydration failure (g17b-candidate-rerun.tap). `node --test --test-concurrency=1 --test-timeout=90000 --test-name-pattern="NX106 catalog batches" tests/pages/build_pages.test.mjs` passes its one complete selected case (nx106-candidate-rerun.tap).
The clean-commit cohort check uses `node --test --test-concurrency=1 --test-timeout=900000 server/test/nx112_u18_cohort.test.js`: exit 0; tests=6, pass=6, fail=0, skipped=0. The source-tree identities are retained in post-commit-nx112-runtime-trees.json, and the final report-only amend is checked against those trees.

Base/env failures do not determine this job’s NO-GO. The following new failures are required scope conflicts, and remain unresolved:

| Protected test | Conflict |
| --- | --- |
| tests/ds/life2.test.mjs — GEAR: rod, bait and three kites keep their permanent ids and prices | Pins the complete GEAR.kites array to three items; TASK 1 requires eight. |
| tests/v2/kf1b_replay.test.mjs — KF1b policy preserves released numeric values and provenance; all14 model identities map by legacy, not order | Pins three legacy mappings; TASK 2 requires eight. |
| tests/v2/g16a_ingestion.test.mjs — G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps | Regenerated art lacks the five additions and refreshes the life2 source pin. |
| tests/v2/nx46_so_release_metadata.test.mjs — NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs | Same G16 generator conflict. |

The documented path was checked with `node tools/v2/gen_so16.mjs --input /Users/macstudio/hp-world-work/jobs-out/NX171/g16a-input --check` (exit 1; `DIFF content/v2/so16/art.json`, 182 outputs/one difference). Inputs were reconstructed from the committed approved G16 fixtures, not invented art. `art-generator-conflict.json` lists exactly five removed legacy fields plus the refreshed shared/life2.js source hash.
The generator reads legacy from `content/v2/so/dieu.json` at tools/v2/gen_so16.mjs:67 and recomputes repoAnchors at :97. That authored file and generator are read-only, and A5 permits only the five legacy additions/comma edits in art.json. No validator, test, generator or provenance pin was weakened or edited. Resolving these gates needs an expanded authoring/test scope.

## A5 — Provides, scope and brands

`timeout 30s python3 /Users/macstudio/hp-world-work/jobs-out/NX171/verify_scope.py` checks all five Provides regexes, their behavior evidence in final.tap, exact art bytes, 10 added/5 deleted art lines, protected-file hashes, branch and whitespace. See `scope-provides.json`, `scope-provides.log`, `diff.stat`, `diff.numstat`.

```text
js/shared/life2.js :: id:'life2_kite_dk04'
js/shared/life2.js :: id:'life2_kite_dk08'
content/v2/so16/art.json :: "legacy": "life2_kite_dk04"
content/v2/so16/art.json :: "legacy": "life2_kite_dk08"
js/hobby/kite_install.js :: GEAR\.kites
```

`node tools/ci_brand_grep.mjs --root /Users/macstudio/hp-world-work/jobs-out/NX171/brand-root` scans exact copies of the four changed runtime JS files (exit 0). The same tool’s scanBrandText also checks changed JSON/test sources (exit 0). Evidence: brands.log and brands-data-tests.log; zero hits. Six changed JS/test modules also pass node --check in syntax.log.
Only the eight WRITE_SET files are committed. Server/solo purchase sources, kite feats/IDs, designs, spots/obstacles, Activities/fishing/hold code, existing tests and all assets are unchanged. art.json changes are exactly the five legacy fields after kind:model and their five trailing commas. KNOWLEDGE.md is read-only and unchanged.

## Remaining gaps

The four protected catalog/generator test failures above prevent GO. Dedicated silhouettes and skins for dk04–dk08 require owner-approved art in a future scope; this job uses the explicitly permitted approved-design fallback. The six extra dkx models remain outside the seller scope. No renderer bootstrap change, GPU timing, visual acceptance or deployment is claimed.

## NX171 (2026-11-12)

Append-ready lesson: seller availability, launch ownership and G16 legacy metadata must advance together. Keep catalog item identity separate from the approved fallback design identity so KF1 records the correct model while release provenance still identifies procedural skins. Preserve original kites with complete canvas-operation and typed-buffer fingerprints stored in the test, without a runtime Git dependency. G16 metadata regeneration also refreshes source hashes; catalog work must budget an authorized update path for authored metadata and existing catalog assertions rather than editing pins by hand.

STATUS: NO-GO: protected LIFE2/KF1 catalog assertions and G16 regeneration conflict with the required write set
