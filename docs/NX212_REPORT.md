# NX212 — Phone Tin phố

Source SHA before edits / pinned BASE: `f0f47516e1ff2abe7b1259c07a04af97edda6f7e`. Branch: `mac/NX212`.
Native arm64 macOS, Node 24.22.2. Job began 2026-11-12 08:39 UTC.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX212`. Final commit identity is retained in `commit.txt`.

## TASK 1–5

| Item | Result and behavior | Evidence |
| --- | --- | --- |
| 1 | PASS — version 1 pure formatter returns frozen active rows, sorted by player zone / hours remaining / id. Uses the shared clock, validates input, limits results and never reads upcoming schedules. One glass card shows presentation lead/benefit, zone and VI/EN time labels; existing icons fall back silently, directions buttons are 44 px. | `final.tap`, `provides.txt` |
| 2 | PASS — enabled I1 worlds publish a frozen read-only accessor using active presentations, world time, current player zone and transit names. Calls fail closed. World cleanup restores prior descriptors, preserves foreign replacement and skips dead overlapping owners. Original port/bootstrap/producer teardown order and static import paths are preserved. | `final.tap`, `regress-loader.tap`, `source-audit.txt` |
| 3 | PASS — guarded optional three-row registry read; export list unchanged. | `final.tap`, `source-audit.txt` |
| 4 | PASS — card follows bento and precedes notices; directions use the current accessor. Eight pinned base DOM hashes cover VI/EN, native/panel and online/solo with absent/empty news. | `base-red.tap`, `base-solo-dom.log`, `final.tap` |
| 5 | PASS — local fake DOM, real events/copy/zones/world tables and two fixed instants; ordering/limit/determinism, active boundaries, empty rendering, directions, actual registry call and real I1 lifecycle seam, including restore/rejection/abort/off behavior. Every Provides regex/export is exercised. | `final.tap`, `base-red-final-test.tap`, `selector-run.log` |

## A1–A5 validation

A1 PASS: all 11 admission contracts held before edits (`requires.txt`, exit 0), and were checked with rg on pinned base (`requires-base-rg.txt`). Ten positive contracts also pass on final code (`requires-final-positive.txt`). `REQUIRES_NOT streetNews` is an admission assertion; the feature intentionally adds it afterward.

A2 PASS for the deliverable: test first, `base-red.tap` exit 1 with 2 pass / 12 missing-feature fail / 0 skip / 0 TODO on unchanged production (`production-unchanged.txt`, exit 0). Final 15-case test also fails on isolated base: 3 pass / 12 missing-feature fail / 0 skip / 0 TODO (`base-red-final-test.tap`). Final code: 15 pass / 0 fail/cancel/skip/TODO (`final.tap`), and all 15 pass within the selector.

The exact required regression command has identical 80 pass / 3 fail / 0 skip / 0 TODO on current and base (`regress.tap`, `regress-base.tap`). Two tests need the repository loader for `three`; the third is E10's old `tests/npc5/nk1b.test.mjs` host-path violation. With `--import ./tests/net/register.mjs`, current and base each have 131 pass / 1 identical E10 failure / 0 skip / 0 TODO. NX34b, I1c, phone and NX21 pass unedited with that loader. All eight mandatory old test files are byte-identical to base (`regression-tests-unchanged.json`).

A3 PASS under the job's base/env rule: report-inclusive selection is the same 522/1460 files as the run, `full:false` (`selection-final.json`, `selection-compare.json`). No full suite. Literal completed selector line:

```text
TEST_SELECT pass=5633 fail=53 files=522 ms=5560603 skip=16
```

The selector is not globally green on this host. Every failed file has bounded exact-file base evidence or a resolved current/base rerun below. Raw failures and timings remain retained; no old assertion was weakened or changed into a skip.

A4 PASS: six WRITE_SET files, zero incidental edits and zero brand hits using repository `scanBrandText` / `brandHits`. Exact diff stat and untracked list: `scope-brands.txt`. `source-audit.txt` proves pinned import paths, byte-identical sharing region, registry exports and named read-only sources unchanged. `tested-source-hashes.json` pins code/test bytes. No content, shared rules, CSS, server, activity, chess, fishing/kite or old test/fixture edits.

A5 PASS: visual/GPU/diag evidence is not claimed or required for this DOM package. Legacy selected browser results are diagnostics only. The owner sees the card in the next internal build.

## Selected failure disposition

| Failed file | Disposition | Evidence |
| --- | --- | --- |
| `server/test/i1a_economy.test.js` | base/env — Identical ENOENT creating /work/i1a-restart-XXXXXX; Linux fixture path absent on this host. | `base-server-i1.log`, `server-final-base-compare.json` |
| `server/test/i1e_internal.test.js` | base/env — Identical ENOENT reading /proc/self/task/<pid>/children. | `base-server-i1.log`, `server-final-base-compare.json` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | base/env — Same three assertions: unobserved injected throw/rejection and child-rss-ceiling resource-baseline failure, same arm64 runtime and child exit1. | `base-server-nx140-all.log`, `server-final-base-compare.json` |
| `server/test/nx143_event_relationship.test.js` | base/env — Same 7 failed assertions, including service_unavailable HTTP503 versus200; source and all server/shared data unchanged. | `base-server-nx143-all.log`, `server-final-base-compare.json` |
| `server/test/nxzcap_port_room.test.js` | base/env — Same groupRealPlayers assertion at182: actual2 versus expected0. | `base-server-nxzcap.log`, `server-final-base-compare.json` |
| `tests/e10_hermetic_census.test.mjs` | base/env — Existing nk1b host path census violation | `regress-base.tap`, `regress-loader-base.tap` |
| `tests/fix2fu_watchdog.test.mjs` | base/env — ENOENT scandir /proc; failed watchdog leaves intentionally blocked owned child and interval alive; owned cleanup retained | `base-fix2fu-watchdog.log`, `base-fix2fu-watchdog-tap.log`, `watchdog-process-cleanup.json` |
| `tests/gfx_xb2c_health_world_t1.test.mjs` | base/env — Repeated current/base runs match renderer:60000 and snapshot:10000 timeouts and missing assets_lite/lechan.glb + N1_Nam.glb. Initial selector current load advanced further, retained 404s, zero worker timeouts/upload errors and cache hits; no GPU claim | `base-health-world.log`, `base-health-t1-repeat.log`, `current-health-t1-repeat.log` |
| `tests/gfx_xb2c_health_world_t3.test.mjs` | base/env — Matching renderer:60000 + snapshot:10000 phase timeouts and missing full assets | `base-health-world.log` |
| `tests/i18n/nx131_js_scan.test.mjs` | base/env — Same existing inventory ratchet false-versus-true assertion at238. New street-news module/integration have zero findings; existing home/registry findings are fingerprint-compared to pinned base. | `base-nx131.log`, `i18n-changed.txt`, `i18n-current-comparison.json`, `server-final-base-compare.json`, `i18n-changed-base-compare.txt`, `i18n-changed-base-compare.json` |
| `tests/nx20_hermetic_inputs.test.mjs` | base/env — Matching G5b float comparison -0.7253087079993067 versus -0.7253087079993069 on native arm64 | `base-nx20-nx86.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env — Matching dlsym prctl symbol not found; Linux-only process supervisor | `base-nx20-nx86.log` |
| `tests/pages/build_pages.test.mjs` | base/env — HEAD plan has the same 1925 source-context diff lines on current/base; protected dry-run stub test has the same status 1 versus expected 2 at line472. No real deployment/account. | `base-pages-plan.log`, `pages-base-compare.json` |
| `tests/pages/glb_parts.test.mjs` | base/env — Matching HEAD-plan source-context refusals: same 1925 diff lines, same assertion line158. | `base-pages-plan.log`, `pages-base-compare.json` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | base/env — Same three fixture assertions on current/base: row.ok false at20/41 and barrier.helperAlive false at83; child exit0 and gate/split observations remain identical. | `base-nx83.log`, `pages-base-compare.json`, `nx83-issues-compare.json` |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | base/env — Matching GPU lock timeout after 180s; no GPU lease recovery attempted | `base-nxjc-rendered.log` |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | transient; resolved — 96/96 pass, zero skip/TODO, on bounded exact-file reruns of current and pinned base | `base-g17-dom.log`, `current-g17-dom.log` |
| `tests/v2/i1e_activation.test.mjs` | base/env — Matching ENOENT scandir /proc in detached child supervisor; owned fixture cleanup retained | `base-i1e-activation.log`, `i1e-process-cleanup.json` |
| `tests/v2/nx07_migration_scope.test.mjs` | base/env — Matching unsupported darwin Linux /proc/prctl supervisor errors in first two cases; matching test timed out after 115000ms in third (native WASM makes wall durations differ). | `base-nx07.log`, `base-nx07-complete.log`, `selector-failures-seen.json` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | base/env — Same four failure names and diagnostics: startup cannot be held; NX75 requires Linux /proc/prctl and refuses darwin. | `base-nx75-nx76-verified.log`, `current-nx75-nx76.log`, `nx75-nx76-base-compare.json` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | base/env — Same eight hook failures from NX08 session startup code 1, signal null on current and pinned base. Combined two-file reruns both: 2 pass, 12 fail, zero skip/cancel/TODO. | `base-nx75-nx76-verified.log`, `current-nx75-nx76.log`, `nx75-nx76-base-compare.json` |
| `tests/world1_ridge_dragons.test.mjs` | base/env — Matching geometry hash actual 170ccab5... versus c9644952... | `base-ridge.log` |

The cups DOM transient did not recur: both exact current/base reruns pass 96/96. Native-only supervision, GPU lease waits, missing local assets, native float/hash differences and the old census violation are base/env. The initial software-renderer T1 run advanced further; repeated current/base runs match renderer/snapshot deadlines and missing asset paths. Its variation is retained in `health-diagnosis.json` and raw logs, with no GPU claim.

Failed Linux watchdog/smoke fixtures left owned descendants or intervals alive. Only recorded owned processes were terminated (`watchdog-process-cleanup.json`, `i1e-process-cleanup.json`). GPU lock ownership was not inspected or changed. The slow I1e proof passed all three checks in the selector; redundant diagnostics were cancelled after that result (`proof-duplicate-cancellation.json`).

## Commands and exits

Outer deadlines, command cwd and exits are in `commands.jsonl`; output files have `.exit` companions. Isolated base reused preinstalled dependency links; no installs/downloads.

| Output | Exit | Exact command |
| --- | --- | --- |
| `requires.txt` | 0 | `python3 /Users/macstudio/hp-world-work/jobs-out/NX212/requires.py` |
| `base-red.tap` | 1 | `node --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx212_street_news.test.mjs` |
| `final.tap` | 0 | `node --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx212_street_news.test.mjs` |
| `base-red-final-test.tap` | 1 | `node --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx212_street_news.test.mjs` |
| `regress.tap` | 1 | `node --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx34b_vehicle_templates.test.mjs tests/v2/i1c_world.test.mjs tests/phone_tray.test.mjs tests/phone_shell.test.mjs tests/phone.test.mjs tests/v2/nx21_port_isolation.test.mjs tests/e10_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs` |
| `regress-base.tap` | 1 | `node --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx34b_vehicle_templates.test.mjs tests/v2/i1c_world.test.mjs tests/phone_tray.test.mjs tests/phone_shell.test.mjs tests/phone.test.mjs tests/v2/nx21_port_isolation.test.mjs tests/e10_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs` |
| `regress-loader.tap` | 1 | `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx34b_vehicle_templates.test.mjs tests/v2/i1c_world.test.mjs tests/phone_tray.test.mjs tests/phone_shell.test.mjs tests/phone.test.mjs tests/v2/nx21_port_isolation.test.mjs tests/e10_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs` |
| `regress-loader-base.tap` | 1 | `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx34b_vehicle_templates.test.mjs tests/v2/i1c_world.test.mjs tests/phone_tray.test.mjs tests/phone_shell.test.mjs tests/phone.test.mjs tests/v2/nx21_port_isolation.test.mjs tests/e10_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs` |
| `selection.json` | 0 | `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f0f47516e1ff2abe7b1259c07a04af97edda6f7e --json --no-cache` |
| `selector-run.log` | 1 | `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f0f47516e1ff2abe7b1259c07a04af97edda6f7e --run --no-cache` |
| `provides.txt` | 0 | `node /Users/macstudio/hp-world-work/jobs-out/NX212/provides.mjs` |
| `source-audit.txt` | 0 | `node /Users/macstudio/hp-world-work/jobs-out/NX212/source-audit.mjs` |
| `scope-brands.txt` | 0 | `node /Users/macstudio/hp-world-work/jobs-out/NX212/scope-brands.mjs` |
| `diff-check.txt` | 0 | `git diff --check f0f47516e1ff2abe7b1259c07a04af97edda6f7e` |

An initial evidence-wrapper reporter setting conflicted with nested reporters. It was removed and actual regression/selector commands were rerun; rejected attempts remain in `*.reporter-attempt` artifacts. `artifact-aliases.json` explains one current rerun's original filename; only its `-verified` artifact is base evidence. No production behavior or existing assertion was changed for runner issues.

## Remaining gaps and review

No unresolved requirement in this feature. Native inherited failures need the owner's Linux CI rerun after merge; this report does not certify whole-client acceptance. Item-by-item final review and commit/scope verification: `self_review.md`.

## NX212 (2026-11-12)

- Phone street news consumes only `world.events.active()` presentations. Keep upcoming news with the NPC perk; use the shared clock and transit zone classification, then sort local zone, hours remaining and id before limiting.
- I1 import paths and street-program sharing are pinned by NX34b. Add bindings to existing paths and load the phone formatter inside world start. Preserve prior descriptors, restore/delete only the owned accessor, and skip dead getter owners when sessions overlap.
- Pin fake-DOM parity with relative sprite URLs so base hashes work across hosts. Exercise the actual registry call and I1 seam, including rejected startup, V2-off, replacement and repeated teardown. Diagnose native-only failures with bounded exact tests on the dispatch SHA.

STATUS: GO
