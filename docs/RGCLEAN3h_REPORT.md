# RGCLEAN3h — school campus sign callers

The two owned source rows are deferred. The required direct `k.sign` call with real registered UiText cannot pass the unchanged production checker. The trial changes two old refusals into two new refusals instead of removing them. A3 explicitly says “Impossible => defer owned rows, no partial repair, NO-GO”; the final branch contains this report only. The rejected runtime patch and red regression are retained in E for the checker/API owner.

## Identity, dependency and scope

- Worktree/branch: `/Users/macstudio/hp-world-work/macq/wt/RGCLEAN3h` / `mac/RGCLEAN3h`.
- Dispatch BASE and report parent code: `c189e81ceb28a6e4f6498526b72524ed6d7530d2`. The stale local noibo ref was never used as a diff target.
- Historical anchor: `3ffc31524afddd9e4c6c9794f22722c3879ac5a1`; its complete school source equals dispatch byte for byte ([historical-source-mapping.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/historical-source-mapping.json)).
- Dependency witness, normalized from committed Git history: `NOIBO_MERGED RGCLEAN3a a5ae80c2c46e0183054456b7cfeb8980614c297b merge(RGCLEAN3a): dọn RGCLEAN3a (chữ/nhãn qua ui_text, worker LM nhập JSON) into noibo`.
- E-only rejected proposal commit: `9f534cfe44b40cb12f73a4531b9f2548690b55e1`. E-only release-flag commit: `4be337503c052bbd6554ff6a3a5004c4cee725bd`. Both exist solely in `/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/plan-repo.git` and are not proposed production commits.
- School source SHA256: BASE/final `929ef2d0873481b61ce0d8ca5837760a602b6ed6f2c13fced0d13f5c1e19289d`; rejected proposal `f6ff3b795c83a322a02361e0b0a05053d169a914230a642c50dddacc67104bf5`.
- Final runtime restored to BASE: **True**. Failing regression deferred from the deliverable: **True**. Protected checkers, ui_text, manifest, flags and every tracked baseline hash match dispatch: **True** (42 pins).
- Final WRITE_SET change: `docs/RGCLEAN3h_REPORT.md`. No runtime, content table, shared helper/test, manifest, asset, flag or KNOWLEDGE change is shipped. Public exports/options, both campus IDs, all five SC07 blocks, Activities tabs, Board API v1 and fishing/kite split are preserved by source identity. No traffic/performance work; TRJAM N/A.

## Admission blocker and owner action

The prototype registers the existing JSON with named `contentTable`, resolves the two campus IDs from legacy options, mints explicit VI title/EN subtitle with named `contentText`, keeps empty/omitted subtitle absent, and calls the same injected `k.sign` with explicit existing numeric/style options. The real runtime accepts it and has exact paint/buffer/cache/RNG parity.

However, `tools/source_text_context.mjs:2190` checks each injected option expression through `injectedArgument`; at `:2510` the primary UiText call still enters generic `signText`. It is refused as `Unsupported call in text flow`; the subtitle-bearing object stays `Non-string sign input`. `tests/pages/txp1_ui_text.test.mjs:112` deliberately asserts that injected `contentText` sinks remain refused. This is a production-checker limitation, not only an old external test oracle. The exception for minimally updating a stale outside-WRITE_SET test assertion therefore cannot solve it.

The read-only checker would need an owner-approved UiText-aware injected-API proof or a supported adapter preserving the existing injection contract. A directly imported `signMaterial` is accepted but substitutes the injected API; a renamed callback can evade the named sink scan. Neither was used to claim two cleared rows. No checker/baseline change, raw-string rendering workaround or diagnostic filtering was applied.

Evidence: [proposed-school.patch](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/proposed-school.patch), [proposed-school_kit.js](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/proposed-school_kit.js), [probe.log](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/probe.log), [source-audit.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/source-audit.json). The stored regression is [rgclean3h_slice.test.mjs](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/rgclean3h_slice.test.mjs); [write_regression.py](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/write_regression.py) recreates its prescribed repository path for a future owner replay. It starts by self-loading register and imports repository modules dynamically.

## Acceptance review

| Gate | Result | Command/exit and evidence |
|---|---|---|
| Contracts/intake | PASS | 18 file contracts plus RGCLEAN3a merge witness; asset checksums/pin/tree/2798 entries; `intake.py` exit 0. |
| A1 whole source and exact multisets | FAIL | BASE and both trial/release project plans frozen; B − 2 required, trial keeps B. `freeze.mjs` / `plans.mjs` exit 0; clean-source regression exits 1. |
| A2 Node parity, real APIs, VM/empty slots | PASS for rejected prototype | 24 independent T1/T3 × VI/EN × campus/subtitle cases match complete raw captures; legacy suite 119/119, exit 0. Prototype remains deferred. |
| A3 brand/i18n and immutable baselines | PASS | All four requested BASE/trial i18n commands exit 0; no added/removed JS fingerprint or owner growth; both brand commands exit 0. Existing paired table scanned completely; zero hits. |
| A4 fails-on-BASE/final-GREEN regression | FAIL | BASE RED and trial RED in both plain/preload execution. No accepted GREEN implementation exists. Selector/replays below are evidence, not a waiver. |
| A5 water/diag/syntax | PASS | waterbfs 5/5 exit 0; software diag tier 1 / zero JS errors exit 0; source/test syntax checks exit 0. |
| A5 source pins/scope | FAIL for rejected trial; final restore verified separately | Trial shifts the RG4b line/refusal pin. Final source identity restores that dispatch state; all protected files remain unchanged. |
| Provides `STATUS: GO` | FAIL | Intentionally not claimed; report ends NO-GO. No new public API is provided. |

The full command/exit ledger is [command-results.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/command-results.json); the final self-review is [self_review.md](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/self_review.md).

## Frozen dispatch occurrences and raw plans

| BASE line:column / byte span | BASE expression | Reason / occurrence | Rejected proposal line:column / byte span | Rejected reason / occurrence |
|---|---|---|---|---|
| `175:23` / `[9429,9442)` | `options.title` | Unresolved member title / 1 | `186:28` / `[10037,10078)` | Unsupported call in text flow / 1 |
| `175:38` / `[9444,9549)` | `{ sub: options.subtitle, w: 2048, h: 256, bg: '#28457d', fg: '#fff0cf', serif: false, border: '#e8d29e' }` | Non-string sign input / 1 | `186:71` / `[10080,10251)` | Non-string sign input / 1 |

The historical-to-dispatch mapping is exact. The proposed second span is still the complete options object; it is not relabelled as only `options.subtitle`. Full classifier sink/via/spans are retained in [dispatch-source.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/dispatch-source.json) and [source-audit.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/source-audit.json). All 35 unowned raw occurrences remain byte-identical in all four plans; a's kit rows remain zero, UBND retains its dispatch row, and all four facade rows remain, including `1207:26` twice. No cleared sibling row returns.

| E-only tree | Project | Total errors | Source-context errors | Required relation | Result |
|---|---|---:|---:|---|---|
| proposed | phocang | 37 | 37 | dispatch B − 2 = 35 | FAIL |
| proposed | haiphong3d | 37 | 37 | dispatch B − 2 = 35 | FAIL |
| release | phocang | 37 | 37 | dispatch B − 2 = 35 | FAIL |
| release | haiphong3d | 37 | 37 | dispatch B − 2 = 35 | FAIL |

Full raw plan objects: [base-plan-phocang.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/base-plan-phocang.json), [base-plan-haiphong3d.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/base-plan-haiphong3d.json), [proposed-plan-phocang.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/proposed-plan-phocang.json), [proposed-plan-haiphong3d.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/proposed-plan-haiphong3d.json), [release-plan-phocang.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/release-plan-phocang.json), [release-plan-haiphong3d.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/release-plan-haiphong3d.json). Per-occurrence added/removed lists: [plan-comparison.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/plan-comparison.json). These E-only candidate/release records are plans. Selected existing build tests use isolated fixtures and a stub wrangler; no production build, release or deployment ran.

Dispatch full raw multiset (both projects, duplicates retained):

```text
js/cellsink.js:163:128: source-context: Unresolved signage callee binding
js/cellsink.js:163:134: source-context: Unresolved signage callee binding
js/cellsink.js:163:137: source-context: Unresolved signage callee binding
js/cellsink.js:164:57: source-context: Unresolved signage callee binding
js/cellsink.js:164:63: source-context: Unresolved signage callee binding
js/cellsink.js:164:85: source-context: Unresolved signage callee binding
js/facade_atlas.js:417:16: source-context: Unresolved member t
js/facade_atlas.js:417:64: source-context: Unresolved member t
js/facade_atlas.js:1207:26: source-context: Unresolved member t
js/facade_atlas.js:1207:26: source-context: Unresolved member t
js/interior/special/chosat.js:118:151: source-context: Non-string sign input
js/interior/special/kit.js:80:42: source-context: Unresolved binding line
js/interior/special/nhahat.js:45:88: source-context: Non-string sign input
js/interior/special/nhahat.js:84:37: source-context: Branch-dependent sign text
js/interior/special/nhahat.js:84:72: source-context: Non-string sign input
js/interior/special/nhahat.js:84:86: source-context: Branch-dependent sign text
js/interior/special/nhahat.js:84:102: source-context: Non-string sign input
js/jobs4/port/pilot.js:215:82: source-context: Unresolved scalar conversion
js/jobs4/port/pilot.js:289:84: source-context: Unresolved scalar conversion
js/jobs4/port/pilot_props.js:223:163: source-context: Branch-dependent sign text
js/jobs4/port/pilot_props.js:223:244: source-context: Branch-dependent sign text
js/jobs4/transport/route_sheet.js:42:247: source-context: Unresolved scalar conversion
js/life2.js:52:295: source-context: Unresolved scalar conversion
js/lm/buudien.js:93:52: source-context: Unresolved binding ch
js/lm/buudien.js:94:41: source-context: Unresolved binding ch
js/lm/bvviettiep.js:118:309: source-context: Unsupported call in text flow
js/lm/general_compound.js:158:69: source-context: Unresolved member text
js/lm/rap78.js:74:34: source-context: Non-string sign input
js/lm/rap78.js:76:40: source-context: Computed/spread/method object flow
js/lm/rap78.js:89:46: source-context: Non-string sign input
js/lm/school_kit.js:175:23: source-context: Unresolved member title
js/lm/school_kit.js:175:38: source-context: Non-string sign input
js/lm/ubnd.js:204:37: source-context: Non-string sign input
js/ui/tour-postcard.js:71:164: source-context: Unresolved scalar conversion
js/ui/tour-postcard.js:83:13: source-context: Unresolved scalar conversion
js/v2/street_events.js:119:60: source-context: Unresolved scalar conversion
js/v2/street_events.js:190:29: source-context: Unresolved scalar conversion
```

Rejected proposal full raw multiset (both projects and E-only release trees):

```text
js/cellsink.js:163:128: source-context: Unresolved signage callee binding
js/cellsink.js:163:134: source-context: Unresolved signage callee binding
js/cellsink.js:163:137: source-context: Unresolved signage callee binding
js/cellsink.js:164:57: source-context: Unresolved signage callee binding
js/cellsink.js:164:63: source-context: Unresolved signage callee binding
js/cellsink.js:164:85: source-context: Unresolved signage callee binding
js/facade_atlas.js:417:16: source-context: Unresolved member t
js/facade_atlas.js:417:64: source-context: Unresolved member t
js/facade_atlas.js:1207:26: source-context: Unresolved member t
js/facade_atlas.js:1207:26: source-context: Unresolved member t
js/interior/special/chosat.js:118:151: source-context: Non-string sign input
js/interior/special/kit.js:80:42: source-context: Unresolved binding line
js/interior/special/nhahat.js:45:88: source-context: Non-string sign input
js/interior/special/nhahat.js:84:37: source-context: Branch-dependent sign text
js/interior/special/nhahat.js:84:72: source-context: Non-string sign input
js/interior/special/nhahat.js:84:86: source-context: Branch-dependent sign text
js/interior/special/nhahat.js:84:102: source-context: Non-string sign input
js/jobs4/port/pilot.js:215:82: source-context: Unresolved scalar conversion
js/jobs4/port/pilot.js:289:84: source-context: Unresolved scalar conversion
js/jobs4/port/pilot_props.js:223:163: source-context: Branch-dependent sign text
js/jobs4/port/pilot_props.js:223:244: source-context: Branch-dependent sign text
js/jobs4/transport/route_sheet.js:42:247: source-context: Unresolved scalar conversion
js/life2.js:52:295: source-context: Unresolved scalar conversion
js/lm/buudien.js:93:52: source-context: Unresolved binding ch
js/lm/buudien.js:94:41: source-context: Unresolved binding ch
js/lm/bvviettiep.js:118:309: source-context: Unsupported call in text flow
js/lm/general_compound.js:158:69: source-context: Unresolved member text
js/lm/rap78.js:74:34: source-context: Non-string sign input
js/lm/rap78.js:76:40: source-context: Computed/spread/method object flow
js/lm/rap78.js:89:46: source-context: Non-string sign input
js/lm/school_kit.js:186:28: source-context: Unsupported call in text flow
js/lm/school_kit.js:186:71: source-context: Non-string sign input
js/lm/ubnd.js:204:37: source-context: Non-string sign input
js/ui/tour-postcard.js:71:164: source-context: Unresolved scalar conversion
js/ui/tour-postcard.js:83:13: source-context: Unresolved scalar conversion
js/v2/street_events.js:119:60: source-context: Unresolved scalar conversion
js/v2/street_events.js:190:29: source-context: Unresolved scalar conversion
```

The strict regression computes the expected full sorted array from the frozen dispatch array by removing exactly the two owned occurrences. Added/removed/changed/duplicate row controls run against the same oracle. It does not strip coordinates or derive expected rows from the candidate. Because the positive clean-source assertion remains RED, restoring-expression controls are not presented as an accepted GREEN→RED repair proof.

## Registered copy, brand and i18n

No table or authored copy is added/changed. The rejected proposal registers only existing `content/v2/ui/landmark_labels.json`, passed by reference. The following is the complete proposed registration use list; full span/fingerprint/occurrence data is in [registered-copy.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/registered-copy.json). These fingerprints are evidence identifiers, not i18n baseline allowances. Both language values are nonblank and both placeholder sets are empty.

| Owner | Callsite | Table key / language | Existing VI | Existing EN | Occurrence |
|---|---|---|---|---|---:|
| RGCLEAN3h | `js/lm/school_kit.js:186:28` | `thcsnq` / `vi` | THCS NGÔ QUYỀN | NGO QUYEN SECONDARY SCHOOL | 1 |
| RGCLEAN3h | `js/lm/school_kit.js:187:37` | `thcsnq` / `en` | THCS NGÔ QUYỀN | NGO QUYEN SECONDARY SCHOOL | 1 |
| RGCLEAN3h | `js/lm/school_kit.js:186:28` | `thcstp` / `vi` | THCS TRẦN PHÚ | TRAN PHU SECONDARY SCHOOL | 1 |
| RGCLEAN3h | `js/lm/school_kit.js:187:37` | `thcstp` / `en` | THCS TRẦN PHÚ | TRAN PHU SECONDARY SCHOOL | 1 |

BASE/trial `ci_brand_grep --json`: exit 0, zero hits and zero stale rows. `scanBrandText` on the changed trial JS and `scanContentJson` on the entire registered table: zero hits. `scanContentPairs`: zero findings; runtime unregistered-table and one-language/blank controls reject. Raw evidence: [base-brand.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/base-brand.json), [proposed-brand.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/proposed-brand.json), [source-audit.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/source-audit.json).

BASE/trial `check_i18n_js.mjs --ci --json` and `check_i18n_content.mjs --ci --json`: exit 0. JS total stays 9050; added fingerprints **0**, removed fingerprints **0**, owner growth **0**; school owner count stays **0**. Content findings are identical. [i18n-delta.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/i18n-delta.json) records the owner delta and exact fingerprints. `tools/i18n_js_baseline.json` and every other tracked baseline remain byte-identical to dispatch; no prepaid allowance was used. Final source is restored to the very same BASE bytes.

## Independent parity, legacy APIs, VM fixtures and flags

[paint_capture.mjs](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/paint_capture.mjs) runs separate BASE/trial processes, real source imports and registered tables, real makeCtx/Builder/signMaterial and real campus build functions replayed in isolated VM contexts. It compares complete paint operations/styles, all builder/mesh attributes and indices, geometry/material options, metadata/colliders/plants/terraces, all surface/kit cache keys and payloads, repeat-build cache identity and all RNG draws. No numerical normalization is used. Both language sessions keep the fixed VI/EN lettering; `subtitle:''` and omitted subtitle draw no empty text. Legacy raw and UiText calls share exact material identities.

| Tier | Cases | Full paint digest | RNG digest / draws | Complete case equality |
|---:|---:|---|---|---|
| 1 | 12 | 9b863b197e993e96b94cb7b7e7d9bba7200eb847bb46bcc06e6f451eeb0eb5c3 | abdeaa98f77deeea584c4062d7ebc9926e82003f0f155d4b39f412271ec1c4d0 / 480 | PASS |
| 3 | 12 | d5a7ee2f93f2c03c981ab583f66324bce7662a19a331397e73b648e92d803b5a | abdeaa98f77deeea584c4062d7ebc9926e82003f0f155d4b39f412271ec1c4d0 / 480 | PASS |

Raw captures: `{base,proposed}-paint-t{1,3}.json`; comparison: [paint-parity.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/paint-parity.json). This is Node paint/geometry evidence, not GPU/image/performance measurement. Frozen fixtures were unchanged.

Legacy/TXP1/RG4a/CIFIX76/CIFIX78/NX125/V2DEF checks: **119 pass / 0 fail / 0 skip**, exit 0 ([proposed-legacy-gates.log](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/proposed-legacy-gates.log)). All five SC07 source-block hashes match the unchanged fixture. The committed export defaults remain OFF; E-only release plans set NQ/SCHOOLS/v2 ON with sync OFF, preserve explicit kill switches and the unchanged v2def default pin, and contain no rehearsal/test/evidence paths ([flags.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/flags.json)).

## Required tests, selector and BASE replays

The prescribed four-file command is recorded verbatim in [command-results.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/command-results.json). Isolated BASE: ℹ tests 27; ℹ pass 22; ℹ fail 5; ℹ skipped 0; ℹ todo 0, exit 1. Rejected trial: ℹ tests 27; ℹ pass 23; ℹ fail 4; ℹ skipped 0; ℹ todo 0, exit 1. Trial plain regression: ℹ tests 6; ℹ pass 4; ℹ fail 2; ℹ skipped 0; ℹ todo 0, exit 1. Both execution modes load correctly; failures are assertions, not missing loader imports.

The existing A10 `all existing geometry helpers retain base counts AND vertex data with night options off` failure reproduces on pinned BASE with the same actual/expected hashes (including balustrade/spire). The trial also breaks the old `rg4b_renames` line-175/refusal assertion because the checker returns new shifted refusals; that test was not weakened. The new regression has two remaining trial failures: whole-source cleanliness and exact B−2 census. These are owned admission failures and are not waived as base/env.

The first baseline command overlapped the provisional edit and is explicitly discarded (`base-required.tap`). Only `base-isolated-*` from the pinned detached E checkout is used as BASE evidence. Resource parity is recorded in [base-resource-parity.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/base-resource-parity.json).

Selector command (every selector invocation has a 6600-second outer timeout; no full suite):

```text
GIT_ALTERNATE_OBJECT_DIRECTORIES=<MAC_ATTACH RGCLEAN-assets/objects> timeout -k 5s 6600s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c189e81ceb28a6e4f6498526b72524ed6d7530d2 --run --no-cache --concurrency 2 --test-timeout 180000
```

Preview: **full=false**, 435/1822 files before Darwin quarantine ([selection-preview.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/selection-preview.json)). No FULL fallback was needed. The shared-slot queue is not a NO-GO reason. Literal trial selector result:

```text
TEST_SELECT pass=4311 fail=71 files=434 ms=4797558 skip=24
```

Raw log: [selector-proposed.log](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/selector-proposed.log); original selection: [original-selected-files.txt](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/original-selected-files.txt). Existing browser-driven selections run headless in their selected modes. The pre-existing `tests/fix2fu_watchdog.test.mjs` Darwin quarantine is recorded as **base/env**, with Linux CI replay required by the host rule. No own test is skipped.

The selected existing `tests/v2/i1e_activation.test.mjs` reports an absent-`/proc` error but its Linux-only smoke-cleanup fixture leaves two interval descendants alive and blocks the runner after the test fails. To let the selector continue, only those two session-owned PIDs were stopped with individual SIGTERM signals after exact PID/start/ancestry/worktree-cwd verification. No test was removed or converted to a pass. Ownership and signal evidence: [selector-owned-fixture-recovery.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/selector-owned-fixture-recovery.json); process observations: [selector-owned-process-observation.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/selector-owned-process-observation.json). Failed-file replays use [test_recovery_supervisor.mjs](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/test_recovery_supervisor.mjs) to recover only that same fixture after its own timeout, with identical preloads and test concurrency; each recovery records its own ownership proof. This intervention is disclosed and any comparison difference remains a gap.

Cleanup audit: PASS, 6 individual historical signals; all ownership proofs valid and all corresponding processes exited ([owned-cleanup-audit.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/owned-cleanup-audit.json)). The audit itself sends no signals.

Counts below are `test:fail` events, including parent wrappers and cancellation events; they are not the selector CLI fail count.

| Original execution group | BASE failure events | Trial failure events | Exactly matched after allowed path/timing normalization | Unmatched BASE events | Unmatched trial events | Skip events identical |
|---|---:|---:|---:|---:|---:|---|
| 0 root+net (register) | 6 | 6 | 6 | 0 | 0 | True |
| 1 v2 | 53 | 53 | 53 | 0 | 0 | True |
| 2 pages+wave7+mapdata | 8 | 8 | 4 | 4 | 4 | True |
| 3 other | 1 | 1 | 1 | 0 | 0 | True |
| 4 server | 5 | 5 | 4 | 1 | 1 | True |

Replay commands/exit/resources: [replay-commands.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/replay-commands.json); complete case assertion/actual/expected data: `replay-{base,proposed}-*.jsonl`; comparison: [replay-comparison.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/replay-comparison.json). The comparator normalizes only the two checkout paths, explicitly labelled `duration_ms` lines inside embedded TAP, and the PID component of `/proc/self/task/PID/children`. The timing rule resolves NX21's otherwise identical nested assertion output ([replay-partial2-differences.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/replay-partial2-differences.json)); the PID rule resolves the same missing Linux path in I1e's `process.pid` diagnostic ([replay-server-differences.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/replay-server-differences.json)). Other differing assertion values, non-timing floats, RSS, ports, skips or timeouts are never treated as identical. A non-identical inherited diagnostic remains an evidence gap. The selected trial is rejected regardless of inherited environment failures.

Matched **68** failure events are recorded as **base/env** under the host rule. Failed-file coverage complete: **True**. The owned regression/RG4b differences remain rejected trial behavior. Unmatched existing-case gaps: **3**.

- `tests/pages/nx83_release_fixture_lifetime.test.mjs`: NX83 interruption fails the owned child and reaps descendants before scratch deletion (trial-only).
- `server/test/nx140_gateway_seq_fuzz.test.js`: NX140 seeded valid sequences preserve policies, canary and cleaned memory (BASE-only).
- `server/test/nx140_gateway_seq_fuzz.test.js`: NX140 seeded valid sequences preserve policies, canary and cleaned memory (trial-only).

Full directional classifications and event payloads: [replay-review.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/replay-review.json). In particular, the NX83 interruption timeout is not assigned an environment waiver unless its complete failure reproduces on BASE; differing pass/timeout outcomes remain gaps.

Final report-only selector evidence, after restoring runtime and deferring the red test:

```text
UNRUN: no second --run for the report-only final tree; required trial --run and per-case BASE replays are recorded above.
```

Final preview: full=false, selected=45/1821; changed=['docs/RGCLEAN3h_REPORT.md']. The missing accepted runtime fix and final-GREEN regression remain A4 failures; report-only validation does not claim that acceptance.

Coverage comparison: PASS: 44 executable final-preview files are included in the completed 434-file trial run with identical preloads/cwd/concurrency; 1 unchanged Darwin quarantine entry is retained ([final-preview-coverage.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/final-preview-coverage.json)). No separate report-only rerun was needed to repeat this coverage. The final source is byte-identical to pinned BASE; the rejected runtime remains unaccepted.

## A5, host discipline and final review

`waterbfs` passes all five destinations, exit 0. The owned-output rerun sets `HPW_DEBUG_DIR=E/evidence/water-proposed` ([proposed-waterbfs-owned.log](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/proposed-waterbfs-owned.log)). The first invocation used the tool's default OS-temp output; that shared-path file was not read, moved or deleted.

The owned loopback server allocated port **59842** with `listen(0, '127.0.0.1')` and served exact pinned asset Git blobs locally. `timeout -k 5s 900s node tools/diag.mjs --port 59842 --software --quality lite` exits 0: **tier 1**, **ANGLE SwiftShader (software)**, **zero JS errors**, all entity checks OK, no missing local requests. This is functional software boot evidence only; no real-GPU or performance claim. The supervisor closes the server normally; ownership/start/cwd and close evidence are in [proposed-diag-result.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/proposed-diag-result.json).

Assets: immutable pin `0120be106238e95d8db230ce960061a1defa15ec`, tree `c0a9e2c3996cea54c5028dd92120e601f9fa451e`, **2798** recursive entries. All five attached SHA256SUMS entries verify. Attached object alternates were used; audio is unattached and no audio pin was changed. Evidence: [assets-verification.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3h/evidence/assets-verification.json).

Every deliberate code edit stayed in the WRITE_SET or E; the tool-generated default debug-output exception is disclosed above. No install/fetch, child agent, credential/auth-home read, sudo, push, deployment, release, shared-port cleanup or shared prune was performed. The added recovery supervisors signalled only the proved session-owned Linux-only fixture descendants described above; selected tests manage their own isolated fixtures. No shared process was selected for cleanup. Rejected school/test changes are saved in E and restored/deferred before the local report commit. Final syntax, diff/scope/hash verification and report identity are recorded in `final-verification.json` and `final-commit.json`.

## Test oracles updated

None. The stale RG4b location pin was not the sole blocker, so the host's test-oracle exception was not used. No shared helper, census, registry, count fixture or baseline was changed.

## Incidental

None in the final Git diff. No KNOWLEDGE append is made in this parallel lane.

## Lessons

Registering JSON and minting real UiText does not alone confer static authority on an injected named sign API. Check the direct caller with the unchanged production provider before assuming a compatible runtime API implies release admission. Preserve exact raw expression/reason/occurrence evidence, including duplicate diagnostics; do not replace unsupported typed flows with aliases or baseline allowances to manufacture a lower census.

## MERGE_ADVICE

Do not merge the rejected E-only runtime/test patch or count these rows as cleared. The report-only commit documents a reproducible blocker and leaves dispatch behavior unchanged. The checker/API owner must supply a supported injected UiText proof/adapter under an authorized write set, after which this same frozen whole-source regression must turn GREEN and each restored expression must turn it RED. Preserve both campus displays, empty subtitle semantics, all unowned dispatch occurrences and every baseline; rerun the required selector without a full suite.

STATUS: NO-GO: unchanged injected-sign checker rejects campus UiText; both owned rows deferred
