# NX265 — D13 evidence reporting

## NX265 (2026-11-12)

**GO for the reporter change. D13 remains accepted=false.** Code commit: `bf24db4fb17abb3a113f810d57efef25339f84de` on `mac/NX265`. Base and pre-change HEAD: `64828f860cd98aaa4d1e32197622161086d21417`; every base comparison uses this immutable SHA. Results: `/Users/macstudio/hp-world-work/jobs-out/NX265` (`$OUT`). Native arm64 Node and preinstalled packages only; no installs, child agents, push, deployment or D13 measurement capture.

`buildD13Report({runs,currentHashes,expectedViews,validationEvidence={}})` builds summary data, CSV and Markdown without filesystem IO, spawning, clock reads or input mutation. The direct CLI guard preserves legacy defaults and filenames. `--input-root` accepts runs directly or a `d13-results/` bundle; optional logs/probes stay within that root. `--out` contains all four outputs and suppresses the legacy outside-checkout CULLING copy. This job always supplies external `--out`; importing never touches historical docs/perf.

Expected IDs come from tracked `views_std.json` and a small mirror of the producer's high/far/street definitions. Tests compare IDs, declared suite lengths and far selection against producer source text. The reporter never imports `d13.mjs`. Exact unique run/view membership, phase/quality/tier, compatible known schemas and GPU identities, completed/error-free capture, canonical source hashes and clear weather are checked. Supplied rendered weather cannot contradict the pin. Duplicates cannot fill missing views. Exclusions and capture/validation/WDDM errors are retained. Missing optional measurements remain null with reasons; missing/incompatible comparisons and zero denominators are INCOMPARABLE.

Unit TAP, water result records, diagnostic headers/footers, tour summaries and static probe records are parsed. Actual Node TAP output is exercised by a bounded child test. Current validation formats lack source hashes, so observed successes remain UNBOUND, with file identity when supplied; invented/stale attestation fields do not upgrade them. Tour totals are producer-reported, without claiming observed unique images. Manual visual review stays UNMEASURED and cannot pass from fixtures or file counts.

Individual before1/after1/before2/after2 records and before-repeat ranges are retained as exploratory noise. Main pass, schema-4 full pipeline, geometry/texture estimates and sampled WDDM process allocations stay separate. Neither two repeats nor eight samples establishes a stable p95 or timing-improvement PASS. Estimates are not measured VRAM; WDDM maxima are independent process allocation samples, not per-view or exact peak VRAM. Existing 25% call / 30% triangle targets and accepted=false are unchanged.

Append-ready lesson: validate identities and compatible evidence before aggregation. A matrix, a success footer, a reported image total, a timer percentile and a byte estimate describe different observations; none establishes current-source validation, human review, stable GPU improvement or measured VRAM. This lesson is here because KNOWLEDGE.md is read-only for this task.

## Red, green and CLI controls

The same regression command runs before/after production edits:

~~~sh
node "$OUT/deadline.cjs" 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/qa/nx265_d13_evidence.test.mjs
~~~

|Control|Exit|Observed result|Evidence under $OUT|
|---|---:|---|---|
|Before production edits|1|54 failed, zero skips/TODO; named semantic failures below|base-red.tap, base-red.exit, base-sha.txt|
|Final suite against detached pinned base|1|64 cases: 2 pass / 62 fail, zero skips/TODO|base-red-final-suite.tap, base-red-final-suite.exit|
|Final implementation|0|64 pass / 0 fail / 0 skip / 0 TODO|final.tap, final.exit|
|Additional CLI argument negative control before its fix|1|63 pass / 1 fail: stale success report survived an argument error|cli-argument-red.tap, cli-argument-red.exit|

Required base assertions are `import must have no filesystem effects` (denied mkdirSync), `missing water evidence cannot claim passed=true`, and `missing unit evidence cannot claim 11 unit passes`. The owned child probe records/denies IO or supplies only in-memory fixture files, including captures of the historical outside-checkout CULLING writes. These are semantic reds, not missing historical-folder errors. Two initial probe setup attempts and later arithmetic/child-context/argument-invocation attempts are retained separately; they are not the accepted base control. No asserts were weakened or required cases skipped.

The fixtures cover missing/disjoint GPU fields; conflicting/reordered hashes; duplicate/missing runs and views; schema/tier/GPU/weather/phase mismatches; stale/unbound validation; nonfinite/negative measurements; zero denominators; exact target boundaries; actual log formats; repeated timing; separate WDDM scopes and retained errors; corrupt/truncated inputs; and stale-report removal on argument/data errors. A complete small fixture produces **72** accepted main records without historical success constants.

~~~sh
node "$OUT/deadline.cjs" 120 node tools/qa/d13_report.mjs --input-root "$OUT/cli-fixture/valid-input" --out "$OUT/cli-valid"
node "$OUT/deadline.cjs" 120 node tools/qa/d13_report.mjs --input-root "$OUT/cli-fixture/truncated-input" --out "$OUT/cli-truncated"
node "$OUT/deadline.cjs" 120 node tools/qa/d13_report.mjs --input-root "$OUT/cli-fixture/contradictory-input" --out "$OUT/cli-contradictory"
~~~

Exits are **0 / 1 / 1**. Retained JSON/CSV/Markdown derives 53 accepted runs, 964 unique run/view records: 936 main, 8 horizon, 20 memory spot-check views, and 39 unique IDs. The synthetic validation inputs contain two unit records, five water records and a reported tour count of three; all remain unbound. This is fixture evidence, not historical capture or GPU performance proof. Inputs, expected counts, failure logs and exits remain in cli-fixture/, cli-valid/, cli-*.log and cli-*.exit. Failed roots leave no report; the regression reuses a successful output directory to test cleanup.

## Affected selection and legacy controls

The native selector plan is full=false, with **44 of 1475 files** selected, including the new regression. No full suite ran.

~~~sh
node "$OUT/deadline.cjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 64828f860cd98aaa4d1e32197622161086d21417 --json --no-cache
node "$OUT/deadline.cjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 64828f860cd98aaa4d1e32197622161086d21417 --run --no-cache
~~~

Literal native result (exit 1):

~~~text
TEST_SELECT pass=539 fail=16 files=44 ms=1492082 skip=10
~~~

The selected regression passed all 64 cases in that run. The final argument-cleanup refinement was followed by the identical final 64-case regression and final census/hygiene checks. The selector result is not a blanket CI pass.

|Legacy outcome|Classification and controls|
|---|---|
|NX86: 4 failures|base/env: identical missing prctl symbol on base and branch; both focused runs 2 pass / 4 fail (nx86-base.tap, nx86-final.tap).|
|NX07: 2 failures|base/env: Linux /proc/prctl supervisor refuses Darwin; exact two-case base control reproduces both (nx07-base.tap).|
|NX75: 4 failures|base/env: same unsupported supervisor/startup failures; base control 2 pass / 4 fail (nx75-base.tap).|
|I1e: 1 failure|base/env: identical ENOENT scanning /proc (i1e-base.tap). Owned failed-fixture children were reaped after the assertion so the runner could finish; failure retained.|
|Pages group: 1 runner failure, 2 files unmeasured|base/env: module initialization stalls on branch and base. Both were bounded at 180 seconds; base event log has only two file-enqueue events and no test-start observations. No Pages pass is claimed (pages-base.log, pages-base-events.jsonl, selector-group-bounds.jsonl).|
|NX87: 2 resource failures|Transient process-census timeouts; reproduced in the base control. Focused branch retry passes all 39 cases (nx87-base.tap, nx87-final.tap).|
|Fanout / panel: 2 concurrency failures|Transient under the concurrent run; each exact focused case passes on both base and branch (ds-fanout-*.tap, ds-panel-*.tap).|
|Native origin UI|An earlier GPU lease wait failed; the completed selection and base control both pass the two existing UI cases. These are legacy UI checks under gpulock/Metal, not D13 performance evidence (nxjc-base.tap, test-select.log).|

Focused commands use the same relevant preload/mode as selection. Exact-file controls: `tests/nx86_mackit_negative_fixture.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs`, `tests/nx87_overlap_fixture_contract.test.mjs`, and `tests/v2/fixtures/nxjc/rendered.test.mjs`. Name patterns precede filenames: `^NX07 migration scope: (migration 220|G9r migration 240)` selects the migration-220 and G9r-240 target cases; `I1e smoke timeout cleans a real detached grandchild before returning` selects that case; `^song song có trần:` selects the four-read concurrency case; `^panel: 3 lăng kính song song` selects the salvage/panel aggregation case. Exact commands/exits are mapped in self_review.md.

A shared Git core.worktree value initially pointed at another job tree. A process-only includeIf correction pins this job and its owned detached base while preserving independent temporary repositories; no owner config file changed. GIT_NO_LAZY_FETCH/GIT_TERMINAL_PROMPT and HPW_NO_DEPLOY enforce the job's read-only/no-deploy rules. The native selector source, assertions and selected-file list remain unchanged. An output-directory preload bounds only its stalled Pages child group, returning a real timeout failure; it creates no success markers. Process groups and observed descendants are owned/reaped with PID identity checks; cleanup records are retained in owned-*.json*. Earlier interrupted/timed-out selector attempts remain separately named. The initial unbounded selected-group run hit its 1800-second limit and is retained as test-select-group-timeout-attempt.log.

## Contracts, scope and checks

All **6 REQUIRES** patterns match the pinned base; all **3 Provides** patterns match final source and have behavioral coverage (contracts.json). Admission resolves preinstalled playwright-core/esbuild and confirms arm64 Node (admission.json). Changed-file scanning uses the current scanBrandText API, quoting Markdown as prose: **0 brand hits** (brand-check.json). Both new test/probe files have **0 pinned-Git/host/box census findings** (new-file-census.json).

E10 plus hygiene: full focused files **90/90 pass** (e10-hygiene.tap). After the final source refinement, the exact pattern `E10|real repository: tracked scripts have no unallowlisted hygiene hits`, placed before the two filenames, selects the three E10 census cases, the real-repository hygiene case and its bash-syntax child: **5/5 pass**, zero skips. The bounded scan covers 1763 tracked scripts with zero new findings (final-census-hygiene.tap). Syntax checks pass for all three changed .mjs files.

Scope versus the pinned base is exactly: tools/qa/d13_report.mjs; tests/qa/nx265_d13_evidence.test.mjs; tests/qa/fixtures/nx265/fs_probe.mjs; docs/NX265_REPORT.md. No untracked extras, no whitespace errors, no docs/perf changes (scope.json, a4-summary.json). No producer, views, renderer/world, assets, package/config/CI, route/schema census, Gate B, golden, ring, shadow or Mac tool changes. No outside caller/census edit is needed. The owned detached baseline is removed after controls. The report copy in $OUT is identical to this file; final commit/report checks and the mandatory item-by-item review are in self_review.md.

## Limits

These fixtures do not prove historical CI causation, historical image existence, manual review, GPU speed, production capacity, exact VRAM, release readiness or owner approval. Current validation logs cannot bind their results to current sources; this limitation remains explicit. The Mac legacy failures/timeouts above are scoped as base/env or resolved resource failures, with Linux CI left to the owner's normal post-merge run. No D13 measurement or new telemetry producer is a prerequisite for this reporting fix.

STATUS: GO
