# RGCLEAN3m — street-event map marker counts

The count slice uses the existing registered nametags `disc` template and UiText. Both owned source-context rows are removed; every unrelated dispatch diagnostic and duplicate remains intact. Status applies to this slice; the remaining release refusals belong to other dispatch families.

## Commits and inputs

- Dispatch BASE: `743446303526f3c989fa98b6c5481ee1dbdffe8d`. No diff uses the stale local noibo ref.
- Code/test commit: `ddc4c74a4617f0de91832e7aca3e27d8df72ea25`.
- Incidental census commit: `65a1e74a422b03497b12d6bbb33f40072a873b4a`. Final report is committed separately on `mac/RGCLEAN3m`.
- Historical anchor `3ffc31524afddd9e4c6c9794f22722c3879ac5a1` has the identical street-event source SHA-256 `6071f34c9b4024a182ce878f6a76533a4f815d88944dab4235d774594ff745e8`.
- Candidate source SHA-256: `485e7559096f2fe360b202e67b14635323751b61ce19040926f77375574bdcd1`; regression SHA-256: `8521ae5a99984e46ebbe6133aa335861d0a5fd19c7b01f418b97667047d3db55`.
- Upstream ancestry was checked and formatted from the real Git merge log: `NOIBO_MERGED RGCLEAN3a a5ae80c2c46e0183054456b7cfeb8980614c297b merge(RGCLEAN3a): dọn RGCLEAN3a (chữ/nhãn qua ui_text, worker LM nhập JSON) into noibo`.
- Read `CLAUDE.md`, relevant `KNOWLEDGE.md`, attached `TEXT_RULE.md`, dispatch inputs, and the rejected RF reference. No RF patch, checker relaxation, manifest change or baseline update was applied.
- Native Darwin/arm64, Node v24.22.2. Evidence directory E: `/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3m`. Inputs were read through the supplied MAC_ATTACH paths. No install, fetch, push, deployment, release or child agent.

## Source rows and registered text

| Dispatch span | Expression / occurrence | Candidate span | Result |
| --- | --- | --- | --- |
| `119:60` | `String(p.count)` / 1 | `121:63` (`uiFormat(...)`) | Proven UiText count; old scalar row removed |
| `190:29` | `active.filter(...).map(...)` / 1 | `192:29` | Argument bytes preserved; forwarded diagnostic clears through the proven painter |

Both dispatch reasons are `Unresolved scalar conversion`. Full expressions, byte spans, occurrences, table refs and hashes are in `per-row-evidence.json`. Reverting the count sink reproduces BOTH exact dispatch expression/reason/occurrence rows at shifted spans. A raw count introduced in the registered callback is also refused. Added, removed, changed and duplicate diagnostic controls fail the exact multiset oracle.

| Owner / span | Finding fingerprint | Occurrence | Table / key | vi | en | Callsite |
| --- | --- | --- | --- | --- | --- | --- |
| `js/v2/street_events.js:121:63` | None added; complete JS inventory identical | 1 | `content/v2/ui/nametags.json` / `disc` | `{d}` | `{d}` | `drawWorldMarkers` → `drawUiText` |

The existing language-neutral template is nonblank in both locales with the same `d` placeholder. No new copy or JSON file was added. All four registered tables (`world_copy`, `events`, `objects`, `ui/nametags`) are byte-identical to BASE, shipped, pair-scanned and brand-scanned. Inline forged registration fails the source gate; unregistered raw JSON fails the real runtime mint; one-language mutation fails the pair scanner. Named UiText imports and registration at the JSON import are retained.

## Full raw plans and staged oracle

Let B be the dispatch source-context count for each complete plan. Candidate source-context count = B−2, total errors = dispatch total−2, with exactly the two owned removals and zero additions or other removals. Observed raw totals are 37→35; assertions derive expectations from the frozen multisets rather than absolute serial totals.

| Mode / site | Full raw dispatch | Full raw candidate | Comparison |
| --- | --- | --- | --- |
| committed / phocang | `base-committed-phocang.json` | `candidate-committed-phocang.json` | B−2; exact raw multiset |
| committed / haiphong3d | `base-committed-haiphong3d.json` | `candidate-committed-haiphong3d.json` | B−2; exact raw multiset |
| release / phocang | `base-release-phocang.json` | `candidate-release-phocang.json` | B−2; exact raw multiset |
| release / haiphong3d | `base-release-haiphong3d.json` | `candidate-release-haiphong3d.json` | B−2; exact raw multiset |

These files include the full plan inventory and per-row source expressions/reasons/occurrences. `plan-delta.json` checks raw error and source-row multisets. Four facade occurrences remain, including `1207:26` twice. Already-cleared world/kit rows stay clear; k/m pending families retain their dispatch hashes and diagnostics. The street-event family now requires `errors=[]` through a's unchanged staged oracle. Shared RG4e and CIFIX78 discovery prefix/context and all four CIFIX78 tests are unchanged.

Committed candidate plan reads held HEAD at `ddc4c74a4617f0de91832e7aca3e27d8df72ea25` throughout (`candidate-plan-refproof.json`). Later commits change only the census registry and report. E-only RELEASE commit `e94db7aefc074eef8d27a80545cd1cee40a15e9a` enables NQ/SCHOOLS/v2, keeps NQ sync OFF, and updates the isolated v2def expectation. Its four rehearsal changes are recorded in `candidate-rehearsal.json`. Exported defaults remain OFF and the rehearsal is excluded from the branch.

## Functional parity, brand and i18n

The identical regression on a genuine BASE checkout reports 19 pass / 7 expected failures / 0 skips across the three files. Its first assertion shows the two owned old diagnostics against `[]`; four plan assertions show dispatch totals instead of B−2. Final targeted preload run: 26 pass / 0 fail / 0 skip. Plain new regression: 10 pass / 0 fail / 0 skip. The selector also passes every new slice case.

Independent BASE/candidate imports compare complete paint/style operations, marker payloads and icon requests in 128 combinations: eight scenarios × two languages × circle/diamond × small/large × pulse on/off. Cases cover empty/one/two/seven/multiple clusters, zero quota, clipped points and boundary points. No count text is drawn for count≤1 and no blank draw is omitted by the recorder. Export names/arities and quotas match BASE; empty transit capacity is checked. Sixteen live-layer combinations cover tier, locale, clustering and reduced motion, plus real-import VM fixtures. Real `structuredClone` preserves plain-free labelRef payloads; callbacks register, tick and dispose correctly. Source RNG counters remain zero on both sides. This module owns no geometry buffers or persistent marker/icon cache; complete data payloads are compared. The original RG4e detached capture and frozen fixtures are unchanged.

Brand CLI exits 0 with zero hits and zero stale exceptions. `scanBrandText` on the changed JS and `scanContentJson`/pair scans on every registered table are clean. BASE and candidate i18n JS/content CI commands exit 0. Added/removed JS fingerprints, owner growth and owner deltas are all empty; content outputs are byte-identical. No allowance or baseline changed. Raw scans and deltas are retained in E.

## Regression selection and BASE replays

The required selector command uses the pinned BASE, `--run --no-cache --concurrency 2 --test-timeout 180000`, under a 5,400-second timeout. Its initial selection is 595/1822, full=false. It waited 968,427 ms for a Mac slot. After the permitted census registration, a fresh preview selected 608/1822, full=false. The extra 13 tests were executed through the unchanged selector's planRuns/runTests modes, with Darwin quarantine applied using the final ORIGINAL changed paths. Together the runs cover the complete final reach; no FULL suite was run. SELECTOR_FULL_SKIPPED: N/A (both previews are full=false).

```text
TEST_SELECT pass=7132 fail=82 files=594 ms=4337412 skip=24
TEST_SELECT pass=121 fail=7 files=13 ms=30064
```

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is recorded as base/env under the supplied Darwin quarantine; Linux CI reruns it. Existing browser-driven selections ran headless, including real origin/phone-layout fixtures. The new regression is Node-only.

Every failed selected file has a BASE replay with the same loader, assets/dependencies and Node test settings. Case comparisons preserve actual/expected values and reasons; only timing, actual temporary fixture paths and documented PID fields may normalize. Full raw events and comparison records are retained. Required owned diagnostic removals in pre-existing full-release assertions are recorded explicitly, never normalized away or claimed identical.

| Failed file | Classification | Evidence |
| --- | --- | --- |
| `server/test/i1a_economy.test.js` | BASE identical (/work, /proc PID path, gateway child RSS ceiling) | `server-replay-comparison.json` |
| `server/test/i1e_internal.test.js` | BASE identical (/work, /proc PID path, gateway child RSS ceiling) | `server-replay-comparison.json` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | BASE identical (/work, /proc PID path, gateway child RSS ceiling) | `server-replay-comparison.json` |
| `tests/cifix73_hermetic_fixtures.test.mjs` | BASE identical by assertion, actual, expected and full message (E10/NX20 upstream input/arm64 fixture failures) | `supplement-replay-comparison.json` |
| `tests/cifix84_nqoc_env_gate.test.mjs` | BASE identical by assertion, actual, expected and full message (E10/NX20 upstream input/arm64 fixture failures) | `supplement-replay-comparison.json` |
| `tests/e10_hermetic_census.test.mjs` | BASE identical (E10 upstream inputs / Darwin prctl supervisor) | `root-replay-comparison.json` |
| `tests/nx20_hermetic_inputs.test.mjs` | BASE identical by assertion, actual, expected and full message (E10/NX20 upstream input/arm64 fixture failures) | `supplement-replay-comparison.json` |
| `tests/nx225_hermetic_census.test.mjs` | BASE identical by assertion, actual, expected and full message (E10/NX20 upstream input/arm64 fixture failures) | `supplement-replay-comparison.json` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | BASE identical (E10 upstream inputs / Darwin prctl supervisor) | `root-replay-comparison.json` |
| `tests/pages/build_pages.test.mjs` | Pre-existing zero-error release assertion; raw actual differs ONLY by mandated two removals; expectations unchanged | `pages-rest-authorized-delta.json`; raw BASE/candidate JSONL |
| `tests/pages/glb_parts.test.mjs` | Pre-existing zero-error release assertion; raw actual differs ONLY by mandated two removals; expectations unchanged | `pages-rest-authorized-delta.json`; raw BASE/candidate JSONL |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | BASE identical 180000ms timeout; other three cases pass in both | `pages-replay-comparison.json` |
| `tests/pages/txp2b_rewrites.test.mjs` | Original clone ETIMEDOUT + nine cascades reproduced on BASE; later candidate executes and passes all ten | `pages-rest-authorized-delta.json`; raw BASE/candidate JSONL |
| `tests/v2/g3a_isolation.test.mjs` | BASE identical (unchanged off-graph boundaries / Darwin /proc fixture) | `v2-replay-comparison.json` |
| `tests/v2/g3c_isolation.test.mjs` | BASE identical (unchanged off-graph boundaries / Darwin /proc fixture) | `v2-replay-comparison.json` |
| `tests/v2/g4a_isolation.test.mjs` | BASE identical (unchanged off-graph boundaries / Darwin /proc fixture) | `v2-replay-comparison.json` |
| `tests/v2/g4b_isolation.test.mjs` | BASE identical (unchanged off-graph boundaries / Darwin /proc fixture) | `v2-replay-comparison.json` |
| `tests/v2/g4c_isolation.test.mjs` | BASE identical (unchanged off-graph boundaries / Darwin /proc fixture) | `v2-replay-comparison.json` |
| `tests/v2/g4d_isolation.test.mjs` | BASE identical (unchanged off-graph boundaries / Darwin /proc fixture) | `v2-replay-comparison.json` |
| `tests/v2/g4e_isolation.test.mjs` | BASE identical (unchanged off-graph boundaries / Darwin /proc fixture) | `v2-replay-comparison.json` |
| `tests/v2/i1e_activation.test.mjs` | BASE identical (unchanged off-graph boundaries / Darwin /proc fixture) | `v2-replay-comparison.json` |
| `tests/v2/nx07_migration_scope.test.mjs` | BASE identical by full case (Linux migration supervisor / existing off-graph failures / absent box browser helper) | `v2-rest-replay-comparison.json` |
| `tests/v2/nx21_port_isolation.test.mjs` | BASE identical by full case (Linux migration supervisor / existing off-graph failures / absent box browser helper) | `v2-rest-replay-comparison.json` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | BASE identical by full case (Linux migration supervisor / existing off-graph failures / absent box browser helper) | `v2-rest-replay-comparison.json` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | BASE identical by full case (Linux migration supervisor / existing off-graph failures / absent box browser helper) | `v2-rest-replay-comparison.json` |

The main run has 82 failure events in 21 files; the supplemental reach has 7 in four more files. BASE reproduces all original failure cases. Paired raw case records match for unchanged failures after only timing/temp/PID normalization. Three legacy assertions still expect a globally clean release (or the stub-login exit after one); BASE has 37 pending errors and candidate has 35. Their exact two owned removals are the A1-required improvement, with zero unrelated value differences. Those raw actual arrays/messages are retained unchanged in pages-rest-authorized-delta.json; no shared expectation was weakened. The original ten TXP2b local-clone/cascade failures reproduce on BASE, while the later complete candidate replay passes those ten. NX07 has an additional timing cancellation in both paired replays (115000ms), retained as base/env rather than a new candidate failure. No filename-only or early-assertion waiver substitutes for the complete case evidence and independent full-plan inventory checks.

## Assets, diagnostic, pins and cleanup

SHA256SUMS pass for all five attachment entries. The asset pin is `0120be106238e95d8db230ce960061a1defa15ec`, tree `c0a9e2c3996cea54c5028dd92120e601f9fa451e`. A separate empty Git database using only the attachment alternate verifies all 2,577 packed objects and 2,798 tree entries. Pins are unchanged; no audio pin or asset changed. See `admission.json`, `asset-isolated.json` and `asset-verify-pack.log`.

`waterbfs` exits 0. Software lite diagnostic on owned loopback port 61705 boots at tier 1 with 0 JS errors; renderer is ANGLE / Vulkan SwiftShader (LLVM 10.0.0). No hardware GPU or performance claim. An initial run on 59154 had two connection resets; the E-only HTTP server backlog/keepalive was corrected, then the full diagnostic passed. Requests stayed on owned loopback or were served from immutable local asset objects. Owned server/browser teardown completed.

All 41 protected checker/UiText/manifest/baseline/frozen-fixture hashes equal BASE. Syntax and `git diff --check` pass. Activities tabs, Board API v1, fishing/kite split, flags, generated data, RING/AO/GSAMP, traffic, residency, assets and audio are unchanged. TRJAM N/A; no application performance change or measurement.

The selected legacy I1e fixture hit missing `/proc` and retained its child/grandchild. Only PIDs 45143 and 45138 were SIGTERMed after start-time, live ancestry to this job and cwd checks; both exited. BASE/candidate replays use the same E-only supervision after the failure is already reported. Every action has PID/start/ancestry/cwd evidence in `i1e-owned-cleanup.json` and the replay cleanup JSONL files. No name/port/base-SHA kill, shared prune or other job's process/file cleanup was used.

## Incidental

`tests/e10_hermetic_census.test.mjs:30`: one registration row added solely because this new regression requires the immutable dispatch Git fixture. The binding CENSUS INCIDENTAL exception permits this one-line registry addition; no assertion logic changed. Before: no entry. After:

```js
  'tests/pages/rgclean3m_slice.test.mjs': 'RGCLEAN3m requires pinned dispatch 743446303526f3c989fa98b6c5481ee1dbdffe8d as an immutable regression fixture; bounded Git reads fail if absent, never skip.',
```

## Test oracles updated

None. Shared tests/fixtures and baselines are unchanged apart from the incidental registry row above. Existing full-release-zero expectations were preserved and their remaining dispatch failures are reported.

## Commands and evidence

Every command/child is bounded by timeout or the E supervisor. Exact argv, cwd, timeout, PID, exit and elapsed time are in each result record; stdout/stderr remain separate. Read-only admission/contract commands and final scope verification are recorded separately.

| Gate label | Exit | Evidence in E |
| --- | --- | --- |
| `admission` | `0` | `admission.result.json`, `admission.stdout`, `admission.stderr` |
| `base-plans-retry` | `0` | `base-plans-retry.result.json`, `base-plans-retry.stdout`, `base-plans-retry.stderr` |
| `candidate-plans` | `0` | `candidate-plans.result.json`, `candidate-plans.stdout`, `candidate-plans.stderr` |
| `targeted-preload` | `0` | `targeted-preload.result.json`, `targeted-preload.stdout`, `targeted-preload.stderr` |
| `regression-plain` | `0` | `regression-plain.result.json`, `regression-plain.stdout`, `regression-plain.stderr` |
| `base-red` | `1` | `base-red.result.json`, `base-red.stdout`, `base-red.stderr` |
| `brand` | `0` | `brand.result.json`, `brand.stdout`, `brand.stderr` |
| `base-i18n-js` | `0` | `base-i18n-js.result.json`, `base-i18n-js.stdout`, `base-i18n-js.stderr` |
| `candidate-i18n-js` | `0` | `candidate-i18n-js.result.json`, `candidate-i18n-js.stdout`, `candidate-i18n-js.stderr` |
| `base-i18n-content` | `0` | `base-i18n-content.result.json`, `base-i18n-content.stdout`, `base-i18n-content.stderr` |
| `candidate-i18n-content` | `0` | `candidate-i18n-content.result.json`, `candidate-i18n-content.stdout`, `candidate-i18n-content.stderr` |
| `waterbfs` | `0` | `waterbfs.result.json`, `waterbfs.stdout`, `waterbfs.stderr` |
| `diag-retry` | `0` | `diag-retry.result.json`, `diag-retry.stdout`, `diag-retry.stderr` |
| `selector-run` | `1` | `selector-run.result.json`, `selector-run.stdout`, `selector-run.stderr` |
| `supplement-run` | `1` | `supplement-run.result.json`, `supplement-run.stdout`, `supplement-run.stderr` |

`self_review.md` enumerates every acceptance item, commands, exits, evidence and any gaps. `verification.json`, `source-evidence.stdout`, `per-row-evidence.json`, `i18n-js-delta.json`, `i18n-content-delta.json`, all replay JSONL and `final-classification.json` provide the remaining detailed checks. Early E-only helper/fixture probes are retained: synthetic 404 plan-entry reading was corrected without changing the planner; DOM fixture setup and unregistered-runtime controls were corrected before all final regression runs.

## Lessons and merge advice

A scalar count diagnostic can propagate to an unchanged drawWorldMarkers argument. Fixing the proven UiText count sink clears both rows without changing the layer callback or serialized labelRef.

Freeze unfiltered dispatch plans and expression/reason/occurrence rows before editing. Exact multisets retain repeated facade diagnostics and keep cleared sibling rows clear.

Declare a new immutable Git fixture in E10 with the permitted incidental registry row. Do not add a skip or weaken the census assertion.

The selected legacy I1e /proc fixture can retain detached descendants on macOS. Verify PID/start/live ancestry/cwd before closing only its own already-failed fixture processes; an outer timeout alone does not prove cleanup.

MERGE_ADVICE: GO for this count slice and its one permitted census registration. Keep all export defaults OFF, exclude E-only RELEASE objects/rehearsal, and retain the recorded unrelated dispatch refusals. Linux noibo CI must rerun the Mac base/env cases after merge; no release/push/deploy is authorized.

STATUS: GO
