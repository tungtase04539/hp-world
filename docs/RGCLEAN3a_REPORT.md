# RGCLEAN3a — shared world/landmark text, packaging and test admission

NO-GO. The requested text and packaging changes pass their focused gates, but the candidate introduces a real landmark-worker fallback. T3 streamed-cache equality is also not established. The branch must be held.

## Identity and intake

- Worktree/branch: `/Users/macstudio/hp-world-work/macq/wt/RGCLEAN3a`, `mac/RGCLEAN3a`.
- Pinned BASE: `ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b`; no diff used the local noibo ref.
- Final code/test commit: `5111c0b73ce629065bdb9680c7e677968ec2c5ea`. Earlier implementation commits: `eb0e8356f18e3fc7c1bfd181634ccdbcae7e9310`, `285d9090edc29f182eadde103289e7ba7321511a`, `becb136676ba63c0e84ef4a00215f95527a94436`, `28374bc38`, `9bc98c3a4`. The documentation commit contains this report; its SHA is recorded in `evidence/final-git-state.json` after committing.
- E-only committed RELEASE: `bc0f2e55e218c325d889118040e73941f23d5008`, parent `5111c0b73ce629065bdb9680c7e677968ec2c5ea`. Exactly NQ/SCHOOLS/v2 defaults are ON; sync remains OFF. Candidate defaults remain OFF. Never merge the rehearsal commit.
- Evidence root: `/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3a/evidence`. All evidence filenames below are relative to that directory.
- All 19 source REQUIRES match BASE. TXP1a merge `0c94e66582354a445d564060afe33d2c62e2bc19` is an ancestor of pinned BASE. `dependency-ancestry.log` is a truthful local Git-verification receipt, not a copied orchestrator event log (`requires.json`, `dependency-ancestry-receipt.json`).
- RGCLEAN-assets: five SHA256SUMS entries match; asset pin `0120be106238e95d8db230ce960061a1defa15ec`, snapshot/tree 2,798 entries; alternates empty. Objects were already available locally. Audio is unattached and pins/manifest remain immutable (`assets-admission.json`).
- Read CLAUDE.md, relevant KNOWLEDGE.md and attached TXP1 TEXT_RULE. No install/fetch, child agent, push, deployment, release, credential read, shared-port cleanup or shared-process kill was performed.

## TASK 1–7 results

| Task | Result | Implementation and evidence |
| --- | --- | --- |
| 1 canonical NPC table | PASS | Seven stable IDs consume one registered `npc_labels.json`; captain is exactly `Thuyền trưởng Hải` / `Captain Hai`. Quest/NPC80 tables are reused; no second NPC catalogue. New world table contains non-NPC text only. `registered-pair-census.json`, `npc80-name-census.json`. |
| 2 world atlas text/API | PASS | Real UiText, finite authored vi/en raw lookup, strict unknown/brand rejection, synchronous public API, fitting/ellipsis through UiText, hidden empty slots, cache/refcounts/repaint/scale/overflow/disposal. A18F exercises 27 landmarks, seven legacy NPCs, 20 quests, 13 boards, 136 bilingual calls and 180 cells, plus VI→EN→VI. `acceptance-a4-final.tap`, closing slice runs. |
| 3 shared landmark API | FAIL admission; text/parity PASS | Four owned text rows are removed; `signMaterial`/`templeAtlas` accept real UiText and finite exact legacy inputs, including cinema, both campuses and UBND. `sub:''` stays absent. Complete paint/buffers/RNG and cache identities pass at T1/T3. Native worker import compatibility fails; detailed blocker below. |
| 4 sampler/manifest | PASS | Sampler move is byte-identical, 132,718 bytes, SHA-256 `4e27bb5a2a4661ffc844e3eb31ac0ea540d0ba0520f4fec5463e6f1b9473f874`; committed blob `252b207f25e1d5a01797de9febd33a8383715599`. `caps.js` imports `./sampler_budget.json`; exactly one manifest include. Only four approved Q2 phrases appended, no duplicates or other policy/HARD_DENY edits. Committed selectFiles/plan and owned-loopback fetch/import ship exact bytes. |
| 5 five flag tests | PASS | Independent literal OFF/ON tables cover costume/bootstrap/sync-only, historical/live schoolpack, SCHOOLS invalid/throwing/first duplicate, and preserve no-global-side-effect checks. Candidate and latest RELEASE rehearsal both pass; latest rehearsal is 52/52. No production switch or flag edit in candidate. |
| 6 frozen shared oracle | PASS | `stageExpected` freezes independent dispatch whole-source hashes and exact expression/reason/occurrence multisets for k/l/m. Whole legacy bytes alone earn exact pending rows; any changed source requires the entire family clean plus contentRefs/provenance. World/kit always expect `[]`. All eight pending/clean combinations pass; partial/comment changes, missing/extra/duplicate/changed/new rows fail. Persistent per-slice tests and frozen paint captures remain. |
| 7 CIFIX/VM fixtures | PASS | Real ui_text and JSON bind in isolated replays. CIFIX76 interior callbacks and CIFIX78 context only were adapted; OPSQ/provenance and all FOUR CIFIX78 controls/title prefix remain. Pending missing/extra controls and clean text/brand/geometry mutations fail the same oracle. `strict-file-membership.tap` is 16/16. No fake mint or suppressed errors. |

## Exact release multiset and registration

Both projects, candidate and E-only RELEASE, retain the complete sorted BASE multiset minus exactly these six source occurrences and the missing sampler import. No range/filter/rebaseline is used.

| BASE location | Exact expression/reason removed | Occurrences |
| --- | --- | --- |
| `js/world_labels.js:276:16` | `Unresolved member displayText` | 1 |
| `js/world_labels.js:379:15` | `Unresolved member displayText` | 1 |
| `js/lm/kit.js:298:16` | `Unresolved binding text` | 1 |
| `js/lm/kit.js:299:71` | `Unresolved binding sub` | 1 |
| `js/lm/kit.js:1347:16` | `Unresolved binding title` | 1 |
| `js/lm/kit.js:1348:78` | `Unresolved binding sub` | 1 |

For `phocang` AND `haiphong3d`: source-context **43→37**; all errors **44→37**. Candidate and RELEASE each have exactly 37 residual errors. The four facade occurrences are intact, including `1207:26` twice. Raw plans: `{candidate,release}-plan-{phocang,haiphong3d}.json`; full independent comparison: `release-plan-comparison.json`; commands/output: `release-plans.log`. These are plans, not a full build. RGCLEAN2b/RGBUILD2 own the full build.

Registered paired tables: NPC 7, world 31, landmark 12 = **50** new paired leaves; both languages nonblank with equal placeholders. Existing quest/NPC index tables are registered by reference. `final-brand-source-table-scan.json` scans all four changed production JS files and all five changed/registered JSON tables: zero hits. Forged/unregistered and one-language controls fail.

## Parity, new regression and flags

- `actual-builder-parity.json`: actual cinema, both schools, UBND, Chùa Hang and Đình Hàng Kênh builders have byte-identical complete paint/buffers at T1 (9,454,190-byte capture) and T3 (21,660,138-byte capture). No geometry/RNG/source-byte edits to sibling owners. `paint-parity.json` additionally compares atlas/material/temple complete operations, geometry buffers and 128 RNG values at both tiers; capture constants are independently frozen.
- Whole final regression on BASE: same final test/helper bytes plus their three new registered JSON fixtures only; BASE production source/checker/ui_text bytes verified unchanged. Full unfiltered run is **12 tests, 7 pass, 5 fail, 0 skip**. Both whole-source assertions show the original two/four rows; other failures expose the old empty-slot/UiText behavior and missing repaired source paths. `whole-final-regression-base-red.tap`, `whole-final-regression-base-fixtures.json`. Earlier source-only exact-byte witness is also retained (`same-final-regression-base-red.tap`).
- Candidate full new regression: **12/12**, zero skips, both plain `node --test` and `--import ./tests/net/register.mjs`; T1 plain also 12/12. Restoring EACH of the six bad expression paths fails the whole-source oracle. `closing-slice-{plain,preload}.tap`, `slice-T1-plain.tap`.
- Plain admission run: 99/99; requested A4 list: **174 tests, 172 pass, 2 fail, 0 skip**. Both failures (A10 native float buffers and world1 ridge hash) reproduce with exactly equal assertion/actual/expected on pinned BASE (`a10-world1-replay-comparison.json`); no numeric/hash normalization or rebaseline.
- Latest RELEASE flags: `rehearsal-code-final-flags.tap`, 52/52. The retained v2def pin rejects V2_DEFAULT=true in rehearsal exactly as intended; candidate v2def is 5/5. Rehearsal pin failures are deliberate evidence controls, not production failures waived.

## Brand and i18n (A3)

All unchanged scanner CLIs exit 0: `timeout -k 5s 300s node tools/ci_brand_grep.mjs --json`, `node tools/check_i18n_js.mjs --ci --json`, `node tools/check_i18n_content.mjs --ci --json` (each bounded by 300 seconds).

BASE/final JS totals are **9050→9050**, zero new fingerprints and zero owner growth; owner counts world 4→4, kit 3→3, NPCs 1→1, caps 0→0. The exact added owner/span/rule/fingerprint/occurrence inventory is empty. Content findings are **167→167**, zero new findings; three new paired tables are registered. No JS/content baseline, properNames, sourceSha or unrelated owner was changed, and no +419 credit/padding was claimed. `i18n-owner-fingerprint-deltas.json`, `base-i18n-*.json`, `closing-i18n-*.json`, `closing-brand.json`, `final-brand-source-table-scan.json`.

## Selector and case replays (A4)

Original preview requests FULL because `tests/pages/fixtures/rg4d/oplog.mjs` reaches 58 tests (>40). The full suite was not run.

`SELECTOR_FULL_SKIPPED tests/pages/fixtures/rg4d/oplog.mjs được 58 test dùng (> 40)`

The fallback unions graph reach/modes for EVERY original changed path, stem/name matches, changed tests and every specified regression witness; Darwin policy is applied to ORIGINAL changes before `--files-from`. Final preview is 771/1815, `full=false`. Initial preview expands 770 files; the run executes 769 after the one-file Darwin quarantine. Its only additional required final-coverage leaf (`gfx_gbrhffu_handoff`) passes separately. `initial-selection-*`, `selection-coverage.json`, `final-selection-fallback-preview.json`, `final-coverage-proof.json` retain the graph and coverage, not a manually pruned list.

Run command (110-minute timeout; never full):

```sh
timeout -k 5s 6600s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b --files-from /Users/macstudio/hp-world-work/jobs-out/RGCLEAN3a/evidence/initial-selection-files.txt --run --no-cache --concurrency 2 --test-timeout 180000
```

The actual command used `selection-files.txt` with the same initial bytes; those bytes were preserved as `initial-selection-files.txt` before later coverage refreshes. Selector commands have at least 90-minute timeouts. Its initial Mac-wide slot wait reached 1,200,002 ms and then admitted the run; waiting is not a NO-GO reason. Existing selected browser tests were run headless as selected. The watchdog Darwin quarantine line is recorded as base/env; no unapproved test skip was added.

Literal result (process exit `1`):

```text
TEST_SELECT pass=8603 fail=66 files=769 ms=4722368 skip=38
```

The literal 66 consists of 64 failed test cases plus two cancelled cases; skip=38 consists of 37 Node skips plus the one unchanged Darwin quarantine. All 31 failed file entries have per-case evidence in `failed-case-evidence-index.json`. Initial failures were not hidden. E10/CIFIX73/CIFIX84 registry replay passes 9/9; REL2 Q2 oracle passes; CIFIX70/NX83 parent replay passes 6/6; NX133 passes 9/9 in both modes; M2L2 registry replay passes. The 24 corresponding baseline oracle/fixture cases also pass (`base-repaired-oracles.jsonl`). NX265's initial 20-second `call misses` timeout passes in fresh whole-file BASE AND candidate replays (`base-other-env.jsonl`, `candidate-other-env.jsonl`); the initial timeout is retained.

Base/env evidence is per failing case, including actual/expected: A10/world1, XB5bSL dispatch tape, LTSTADEXT 7-vs-4 stand counts, NX142 budgets, NX20 g5b native float, NX86 missing prctl symbol, V2 NX07/NX75 Linux supervisor, NX08/NX76 missing `/opt/box/game-shot.mjs`, NXJc/NXJcc occupied GPU lease, I1e `/proc`, server I1a `/work` and server I1e `/proc/self/task/<PID>`, and all three NX140 gateway fault/resource-baseline cases. The five failing server cases reproduce under the exact original server cwd/preload mode (`server-original-mode-replay-comparison.json`). See `*-replay-comparison*.json`, raw `base-*.jsonl`/`candidate-*.jsonl`. V2 dependency-aligned replay under the original register preload has 18/18 equal case errors (`v2-original-mode-replay-comparison.json`) after only checkout/temp paths and timestamps are normalized; server I1 errors match with only PID normalized; I1e errors match exactly. All 37 selected Node skip cases reproduce with exactly equal BASE/candidate events in the primer’s original execution modes; plus one pre-existing Darwin file quarantine gives selector skip=38 and new skip delta zero (`selected-skip-replay-comparison.json`). No float/RSS/request-ID normalization was used. NX188 assertion/actual/expected match, but its complete embedded RSS diagnostic differs between runs and is retained as an exact-message evidence gap, not declared identical.

The selected committed-build tests still fail on dispatch residual text. BASE has 44 plan errors and candidate has 37, exactly the six owned removals plus sampler; these results are **not** claimed identical base/env. Their raw arrays are retained in `base-pages-plan.jsonl` / `candidate-pages-plan.jsonl`; no broad build-oracle allowance was added.

## Blocking runtime and cache evidence

**New worker regression:** selected NX126 registered-worker boot passes on BASE and fails on candidate (`base-nx126-console-exit.json`: 0; candidate: 1, actual fallback true vs expected false). The selected LTSTADEXT worker replay also passes BASE and fails candidate on fallback true. Browser console reports `[lmproc] worker unavailable, fallback` and failure to import a blob module. Node diagnostic using the REAL unchanged `workerImportSpecifiers` confirms that the new JSON dependency is rewritten to a `text/javascript` blob while its import attribute requires JSON MIME (`ERR_IMPORT_ATTRIBUTE_TYPE_INCOMPATIBLE`).

The needed production change is in read-only `js/lm/idle_build.js:416`. It is NOT applied to this branch. `proposed-worker-json-mime.patch` is an unapplied owner proposal; the E-only `worker-json-proposal` checkout with that proposal passes the SAME NX126 boot test, 1/1 (`proposed-loader-nx126.jsonl`). `worker-json-mime-diagnostic.json`, candidate/base worker-console logs and raw replay errors retain the diagnosis and counterfactual. This is a real deliverable failure, not a Mac-only waiver.

**T3 cache gap:** read-only observers capture actual IndexedDB geometry/meta, including exact typed-buffer bytes. T1 has 10 exact key/payload matches after removing only `workerBuildMs` timing. T3 has BASE 11 keys vs candidate 9: two BASE-only LOD2 entries (`-2,-6:…`, `0,-4:…`), and one common `0,-7:…` packet has request ID 28 vs 11. Common typed geometry buffers match, but request ID is not a PID and was not normalized. `cache-payload-comparison-T{1,3}.json`, `cache-T3-raw-deltas.json`, `cache-payload-T3-common-and-gap.json`, `{base,candidate}-cache-payloads/{T1,T3}.json` retain full keys and payloads. The selected health tests have the same six missing horizon PNGs on BASE/candidate, but that earlier failure does not waive this payload gap. No zero-cache-delta claim is made.

## Test oracles updated

The orchestrator's 2026-11-14 exception permits minimal old-behavior oracle changes outside WRITE_SET for behavior mandated by this task. No test was removed or unrelated assertion weakened.

- `tests/pages/rel2_release_blockers.test.mjs:100→104`: old exact count `510 - retired.length + generic.length` becomes that count plus the four Task 4 / RF Q2 phrases. `:101→105`: old restored vector excluded generic signs only; it now excludes only generic signs AND those exact four additions. The original frozen SHA assertion remains unchanged. Added assertions require one occurrence of each phrase and their exact appended order.
- `tests/a11y/nx133_label_scale.test.mjs`: Task 2's strict raw API requires its arbitrary fixture labels to be real registered test UiText. Every literal string and every assertion line is unchanged, independently checked against BASE. Only input calls below and initial register/dynamic module setup changed. Plain/preload both 9/9. This adapts the raw-input oracle while retaining the complete scale/repaint/disposal tests.

| NX133 BASE → final line | Before | After |
| --- | --- | --- |
| `128 → 132` | `atlas.makeSprite('Nhà hát lớn')` | `atlas.makeSprite(fixtureText('Nhà hát lớn'))` |
| `155 → 159` | `atlas.makeSprite('Lê Chân')` | `atlas.makeSprite(fixtureText('Lê Chân'))` |
| `196 → 200` | `atlas.makeSprite('Quảng trường')` | `atlas.makeSprite(fixtureText('Quảng trường'))` |
| `223 → 227` | `atlas.makeSprite('Công viên')` | `atlas.makeSprite(fixtureText('Công viên'))` |
| `253 → 257` | `atlas.makeSprite('Bảo tàng')` | `atlas.makeSprite(fixtureText('Bảo tàng'))` |
| `279 → 283` | `atlas.makeSprite('Bến nước')` | `atlas.makeSprite(fixtureText('Bến nước'))` |
| `293 → 297` | `atlas.makeSprite('Nhãn chung')` | `atlas.makeSprite(fixtureText('Nhãn chung'))` |
| `293 → 297` | `atlas.makeSprite('Nhãn chung')` | `atlas.makeSprite(fixtureText('Nhãn chung'))` |
| `317 → 321` | `atlas.makeSprite('Nhãn chờ')` | `atlas.makeSprite(fixtureText('Nhãn chờ'))` |
| `340 → 344` | `atlas.makeSprite('Nhãn theo màu')` | `atlas.makeSprite(fixtureText('Nhãn theo màu'))` |

`Nhãn chung` has two independent occurrences on the same source line. Full exact deltas and decisions: `test-oracle-deltas.json`.

## Incidental

Six added fixture registry lines total, no assertion logic changed, under the allowed ≤10-line exception:

- `tests/e10_hermetic_census.test.mjs:29`: one CENSUS_ALLOW row for the new regression's mandatory immutable dispatch Git fixture; no skip or optional fallback.
- `tests/lm/fixtures/m2l2/lmcheck.mjs:24`: five lines copy exactly the three newly introduced registered JSON files into the existing disposable source overlay. Its earlier fixture copied JS without these new dependencies. Both budget-tier assertions remain intact; the replay passes.

## A5, scope, cleanup and provides

`timeout -k 5s 300s node tools/waterbfs.mjs` exits 0. `timeout -k 5s 900s node tools/diag.mjs --port 51596 --software --quality lite` exits 0: hpReady 24,118 ms, start 44,429 ms, tier 1, ALL ENTITIES OK, zero JS errors. This is functional SwiftShader boot evidence only; no real-GPU/performance claim. Committed caps/JSON bytes were served/fetched/imported on the job's owned ephemeral loopback server (`committed-loopback-import.json`). The server was closed through its owned shutdown route (`server-closed.json`).

Initial hardware-lease diagnostic attempts timed out or were cancelled before acquiring a lease; they are preserved, not substituted for successful hardware evidence. Real-GPU selected tools used gpulock/Metal and did not claim D3D11 or SwiftShader GPU results.

Changed-source syntax checks pass for all 24 JS/MJS files. `git diff --check` passes. Protected source/checker/ui_text/build/brand/i18n/flag/assets/audio/generated hashes equal pinned BASE; i18n baseline growth is zero. No stale executable source pin was reset. The one old A18 SHA in historical `docs/NX133_REPORT.md` is an archival report reference and is untouched; frozen dispatch hashes in the shared oracle are intentional. Final scope/name/status/stat and protected hashes are retained in `final-scope-audit.json`, `final-diff-*`, `closing-syntax-checks.json`.

I1e's unchanged Linux `/proc` census threw before reaping detached fixtures and stalled the selector. Only exact fixtures created by this session were terminated after logging PID/start/command/creation ancestry and worktree cwd; the main pair was still under the owned selector launcher. A replay-supervisor whitespace-check error stopped two initial supervisors before signaling; its own fixture identities were preserved, live chains to the recorded session-created runners were reverified, and only those exact fixtures were cleaned. The corrected supervised BASE/candidate replays both return Node exit 1 with the same `/proc` error. Ownership/cleanup JSON and first attempts are retained. No shared process, GPU lease, port or unowned temp file was removed.

All seven code/data Provides match. The report's required GO-line Provides is intentionally unsatisfied because admission fails. KNOWLEDGE changes are append-only under `## RGCLEAN3a (2026-11-14)`. `self_review.md` lists every TASK/acceptance gate and command/exit/evidence.

## MERGE_ADVICE

HOLD this branch. Have the loader owner admit JSON dependency MIME support, then replay actual landmark workers/caches and establish complete T3 cache equality. Rerun the selected admission cases after the repair. Keep E-only ON-default rehearsal and proposal checkout out of the merge. The full build belongs to RGCLEAN2b/RGBUILD2; b..n fan-out remains blocked until a is admitted.

STATUS: NO-GO: candidate landmark worker falls back on JSON imports; complete T3 cache-payload equality is not established.
