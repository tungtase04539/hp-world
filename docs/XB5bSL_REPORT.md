# XB5bSL — street planner time slicing

Dispatch BASE: `81bb43fbaf84b498f7646b2e59f1a08603571348` (task fact pin: ecdbef7d36). Runtime integration: `8ab805d`. Evidence: `/work/evidence/xb5bsl/`. Checkpointed producers/finalizers are implemented; default full-world async admission and existing source-provenance acceptance remain failed.

## Changes and preserved contract

All 15 dispatch preconditions passed before runtime edits (`preflight.json`). The project primer, GBG1 bounded producer/finalizer design and GBG3 cost attribution were read. Oracle tooling was committed alone in `77beb06`; untouched-runtime captures use one `worldSource()` per process and the exact street_timing input. No second checkout/tree was created.

The supplied GBG2FU prefilter was absent. Dispatch stalls Git blob is `f2cb76cfffbee9f069b1be9e991ecfdda6e6f0eb`; the exact supplied hunk was committed alone as `4618b47` with the required Vietnamese subject. Its later resumable form preserves subtraction order, offsets, strict distance tests and candidate order.

Sync and async planning drain the same iterators. Private `sliceNow` checkpoints yield at 8 ms or 128 operations and restart the checkpoint budget on resume. Canonical bays, facade/sign preparation, kerb point/pole-offset/tree scans, reservation/layout walks and both parent/child finalizers suspend internally. Stable bottom-up merge sorts and resumable copy/freeze preserve key order, undefined handling, repeated references and cycle/nonfinite errors. Cancellation closes the generator, keeps template/plan cache publication at completion, and restores the cells projection in finally.

The owner admission lines are byte-identical: `maxSliceMs??300`, pause-before-clock, exactly `{ms,done}`, rejection text and overrun `steps.return()`. `options.now` stays separate from `sliceNow`; the existing clock fixture still observes every ms===1. No flag/env override was added. A single 301 ms opaque callback still rejects.

Exactly two conditional source files changed: parked.js and clutter.js, whose fresh-base slices were 1,714.068 ms and 37,372.419 ms. Seating delegation lives privately in place.js and uses the same existing quan/reservation iterators. Wires/poles sources remain byte-identical to dispatch (`unchanged-related-source.json`). The conditional ceiling prevents converting wires in this job.

Integration checkpoints `b24b1e6` (4 targeted cases) and `8ab805d` (all 7 new cases) each have passing regression evidence and a matching T3 sync oracle. Final runtime has not changed during acceptance. Timing instrumentation adds 9 lines/replaces 2, within the 15-line allowance; limitMs:300, Infinity audit, assertion and nonzero exit are retained.

## Byte oracles

Base sync captures all completed in one process, exit 0 (`base-sync.log`). T3 matches the supplied 115,465,003-byte / `22db884559a34611472fb2097ff3655e99413168225b1ba1a85b5dc5ee096820` reference exactly. Facts are 2,668 sides, 11,998 bays, 9,111 frontages, 44,056 buildings, 1,062 poles, 465 lamps, 150 transformers and 1,333 spans. Complete metadata includes passCounts/facts; the large base T3 plan is stored only as gzip. Per-profile wall ms measures placement, excluding the shared worldSource preparation and subsequent JSON serialization.

| Profile | Mode | UTF-8 bytes | SHA-256 | Result | Wall ms |
|---|---|---:|---|---|---:|
| T3 | base sync | 115465003 | `22db884559a34611472fb2097ff3655e99413168225b1ba1a85b5dc5ee096820` | binding oracle | 420,397.032 |
| T2 | base sync | 112617220 | `13500a51b0068713f21ad2b8d80b66623e044426380bac30ff3612b9773a81b0` | binding oracle | 526,304.419 |
| T2M | base sync | 97376209 | `f998986e918e42556a907436f702c53f529bfa8f0f161dbc3c063abbf450df77` | binding oracle | 455,766.101 |
| T1 | base sync | 86799087 | `706aa2b3e376e3a3f560480d0e17bf8ab666b2e1f7b06c730fe14cb5279ea3b2` | binding oracle | 485,063.138 |
| T0 | base sync | 75286200 | `812c028821bdb44b528a8ea99a2f6927d0021034b03188de879c13ab5670e255` | binding oracle | 533,584.335 |
| T3 | candidate async | — | — | REJECT: 727.041 ms | 772.308 |
| T2 | candidate async | — | — | REJECT: 899.237 ms | 916.809 |
| T2M | candidate async | — | — | REJECT: 933.165 ms | 987.775 |
| T1 | candidate async | — | — | REJECT: 724.136 ms | 750.628 |
| T0 | candidate async | — | — | REJECT: 914.375 ms | 1,052.044 |
| T3 | candidate sync | 115465003 | `22db884559a34611472fb2097ff3655e99413168225b1ba1a85b5dc5ee096820` | MATCH | 331,829.880 |
| T0 | candidate sync | 75286200 | `812c028821bdb44b528a8ea99a2f6927d0021034b03188de879c13ab5670e255` | MATCH | 577,228.374 |
| T2 | supplemental sync | 112617220 | `13500a51b0068713f21ad2b8d80b66623e044426380bac30ff3612b9773a81b0` | MATCH | 425,738.929 |
| T2M | supplemental sync | 97376209 | `f998986e918e42556a907436f702c53f529bfa8f0f161dbc3c063abbf450df77` | MATCH | 517,643.855 |
| T1 | supplemental sync | 86799087 | `706aa2b3e376e3a3f560480d0e17bf8ab666b2e1f7b06c730fe14cb5279ea3b2` | MATCH | 586,223.983 |

All five required async attempts use real performance.now, setImmediate yields and the DEFAULT 300 ms limit; all reject in slice 3/wires before emitting a plan (`cand-async.log`, exit 1). Bytes/SHA are therefore unproduced, not matches. The required final T3/T0 sync process exits0 and matches bytes, SHA, facts and passCounts. Supplemental sync profiles, where completed above, are additional evidence and cannot replace the five failed async runs.

Fixture equivalence also pins sync==async==base for all five profiles, staticPlan with changed hour/holiday, cells across a boundary, stateOnly, legacyOnly and legacyState. Cafe256 is 1611224 bytes / `e54fa5b6c44bcabbf376b8e600167bbb30da0beaf23c78a68392bcc5dd13c907`; its 44816 obstacle calls retain the base callback-tape SHA `1b1d01b85147620efe40a349709c7d4544c17c6291c64fb3da162fa5a54768e3`.

## Slice phases and busy time

The exact mandatory timing command (`timeout 1200s node tools/gfx/street_timing.mjs .../timing.json`, heap3072) exits 124 while kerb runs. The preserved timing.json/timing-timeout.json have complete=false, pass IDs 1/2/3 only and 62,454 saved slices. The saved pass 2 slice is 874.569 ms. Phases 4–8/finalizer maxima are unavailable from this failed run; it is a failed acceptance result.

Base timing completes with exit 1 as intended: 760 slices, maximum 335,932.394 ms in pass 4. The table below compares it to a separately labelled evidence-only setImmediate scheduler audit. The diagnostic imports current runtime, uses real clocks and retains the existing Infinity collector plus 300 ms assertion; its only scheduling change is an explicit setImmediate pause. It cannot replace the failed mandatory command or default admission. Source hashes/differences are recorded in timing-immediate-sources.json.

| Phase | Base max ms | Base p99 ms | Base count | Diagnostic max ms | Diagnostic p99 ms | Diagnostic count |
|---|---:|---:|---:|---:|---:|---:|
| prepare | 0.184 | 0.184 | 1 | 1.418 | 1.216 | 328 |
| pass1 | 28.192 | 28.192 | 1 | 43.234 | 43.234 | 1 |
| pass2 | 862.738 | 862.738 | 1 | 943.086 | 943.086 | 1 |
| pass3 | 352.395 | 46.120 | 751 | 54.805 | 0.762 | 62131 |
| pass4 | 335,932.394 | 335,932.394 | 1 | 916.979 | 0.262 | 2106933 |
| pass5 | 16,164.883 | 16,164.883 | 1 | 966.623 | 0.395 | 168881 |
| pass6 | 1,714.068 | 1,714.068 | 1 | 796.127 | 0.771 | 37501 |
| pass7 | 37,372.419 | 37,372.419 | 1 | 1,054.729 | 0.318 | 1188119 |
| pass8 | 19,739.698 | 19,739.698 | 1 | 1,319.734 | 0.677 | 547821 |
| finalize | 13,489.033 | 13,489.033 | 1 | 47.177 | 0.267 | 553423 |

Diagnostic timing exit: 1; complete=True, pass IDs=[1, 2, 3, 4, 5, 6, 7, 8], max slice=1,319.734 ms, busy=385,797.741 ms, wall=462,045.310 ms. All raw global/phase numeric samples are retained in timing-immediate.f64.gz with Float64 little-endian offsets, per-array checksums, complete metadata and the original JSON SHA in timing-immediate-data.json. decode-timing.py reconstructs the numeric arrays. This lossless encoding fits the 80 MiB evidence cap; max/p99/count/overrun totals remain in the summary.

The only overrun in each diagnostic passes 4–8 is its last slice, which includes the timing tool’s synchronous onPass JSON save. Interior p99 samples are below 1 ms in these phases. The audit does not isolate save time, so its entire overrun must not be attributed to the producer. Callback time remains subject to the 300 ms owner gate; these are failed slices, with exact positions preserved in timing-immediate-data.json.

Base T3 sync busy/wall is 420,397.032 ms, so the chosen 2x ceiling is 840,794.064 ms. Required candidate T3 sync is 331,829.880 ms, but no successful default-limit T3 async plan exists. Its rejecting prefix busy time is 748.680 ms, not a full-plan measurement. The required full async busy bound is NOT PROVEN; neither sync nor the alternate scheduler audit is substituted for that gate.

## Red/green and selected tests

The final new test file is genuinely red on unchanged runtime: base-red-final.tap, exit 1, 2PASS/5FAIL/0skip/TODO. Failures are intended assertions: gradual callbacks reject at 320.00 ms, no mid-pass cancellation, missing checkpoint/finalizer helpers, and prefilter reads scale from 45,056 to 131,072. There are no import/environment failures. Existing mandatory base group passes 66/66 (base-focused.tap).

Candidate focused command: focused-final.log, exit 1, 72PASS/1FAIL/0skip/TODO. All 7 new cases pass (also green-new.tap, exit 0): gradual 5 ms callbacks and byte/tape pin; opaque 301 ms rejection; mid-kerb/finalizer cancellation and retry; five-profile/mode pins; standalone 2400-row finalizer; checkpoint 128 ops/8 ms/restart plus sort/copy errors; 2048-far-pole bound.

The focused failure is NEW: `dispatch provenance and the actual post-XB5b9 pass1/2 bytes survive every profile` in unchanged gfx_xb5b8_contract.test.mjs pins all of context.js to `660263995b6fc5401123822568ac5244fd297553542f1860328b601e009ee300`. Base passes; the required context rewrite has SHA `2447afa93b765e3658d51b4298227622a31b9cc16a33d0b61520fb5216f7f52f`. Existing tests/pins are denied, so this failure remains visible and is not bypassed.

Selector JSON was inspected first: full=false, 179 selected/1306 total (test-selection-final.json). The exact timeout 2400s wrapper exits 124 at NX38; test-select.log contains NO final `TEST_SELECT pass=… fail=…` line. No aggregate wrapper summary is invented. The unfinished selected entries are run individually, preserving original register/plain duplicates.

Supplemental single-file continuation: 124/124 invocations ended; 117 exit 0 and 7 nonzero, including 4 timeouts. Completed continuation TAP files report 22 skips and 0 TODOs; these skips are separate from the mandatory focused group’s zero skips/TODOs. Exact commands, individual TAP, exits and failure names are recorded in selected-singles-plan.json, selected-singles-summary.json and selected-singles/. These are continuation outcomes, not a fabricated TEST_SELECT footer.

Named failure classification:

- E10 external-input census (`tests/npc5/nk1b.test.mjs: host path`) and XB2a isolation (`ao_geometry.js -> dialects.js`) are INHERITED: read-only dispatch source/inventory scanner replay yields identical names/diagnostics, each 3 PASS/2 FAIL (scanner-comparison.json). The preload is not a general executable-module base replay and is not candidate-green evidence.
- The context source pin above is NEW and proven base-PASS/candidate-FAIL.
- XB5b5 old wires source pin: INHERITED, all candidate failure names reproduced on base; base exit=1, evidence provenance-base-selected.tap. Wires bytes are identical on base/candidate; this is separate from the new context pin.
- NX76 shared browser-session startup hooks: INHERITED, all candidate failure names reproduced on base; base exit=1, evidence nx76-base.tap.
- NX34b missing pinned Git sources: INHERITED, all candidate failure names reproduced on base; base exit=1, evidence nx34b-base.tap.
- kite generator checked-in output mismatch: INHERITED, all candidate failure names reproduced on base; base exit=1, evidence j12b-base.tap.
- browser world-cache reload: INHERITED, all candidate failure names reproduced on base; base exit=1, evidence health-base.tap.

NX21 original continuation timeout 180s is retained. Its standalone wider-bound retry exits 0 with 47 PASS/0 FAIL/0 skip/TODO (nx21-candidate-retry.log). Pages NX83, Pages REL2 and voice-host timeouts remain UNCLASSIFIED/incomplete; no matching completed base proof is claimed.

Nonzero continuation entries:

- `tests/j12b_spots.test.mjs` (root+net (register)): exit1; two generator runs produce byte-identical checked-in outputs
- `tests/v2/nx21_port_isolation.test.mjs` (v2): exit124; timeout with no complete TAP footer
- `tests/v2/nx34b_vehicle_templates.test.mjs` (v2): exit1; NX34b pinned-base legacy and active transport geometry, materials, handling and sockets are identical excluding UUIDs; NX34b render builders, legacy physics, street shader sharing and import graph stay byte-identical to pinned base
- `tests/v2/nx76_phone_fixture_ownership.test.mjs` (v2): exit1; NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner; NX76 runChild timeout reaps a TERM-resistant detached descendant; NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity; NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure; NX76 real authority setup fault is asserted and all owned disposers run; NX76 real authority dispose fault is asserted and all owned disposers run; NX76 runChild cancellation awaits the resistant detached descendant without timing out; NX76 runChild spawn error is bounded and leaves the borrowed owner available
- `tests/pages/nx83_release_fixture_lifetime.test.mjs` (pages+wave7+mapdata): exit124; timeout with no complete TAP footer
- `tests/pages/rel2_release_blockers.test.mjs` (pages+wave7+mapdata): exit124; timeout with no complete TAP footer
- `tests/voice_qa/host.test.mjs` (other): exit124; timeout with no complete TAP footer

Same-tree base replay restoration: True (base-health-replay.json, signal-safe finally). It changes only allowed runtime files temporarily, preserves index/HEAD/tests/dependencies/assets and restores exact candidate hashes. No second tree is used.

## Scope, checks and handoff

Changed 18 paths: street/{slices,place,context,layout,kerb,stalls,facade,signs,decals,parked,clutter}.js; street_oracle/street_timing tools; the new regression and two fixture files; this report; KNOWLEDGE.md. No existing tests/pins, dependencies, assets, generated data, render/index/budget/flag/world sources or protected paths change. KNOWLEDGE appends one XB5bSL section (1749 bytes); fixtures total 2745 bytes, below 64 KiB. allowlist.json, append-and-fixtures.json, diff-stat.txt and admission.diff record the checks.

Contracts/Provides are re-grepped against dispatch/current trees; the dispatch-only slices-absent precondition is intentionally superseded by the new Provides. Export imports are verified (import-provides.json); oracle/timing CLIs have actually loaded their modules. Owner lines and separate clocks pass structural review. Final commands/exits and every failed acceptance item are listed in self_review.md. Brand scans cover runtime and all changed source files/new prose; whitespace, commit cleanliness and checker outputs are retained in evidence.

Follow-ons: XB5bSLb for unchanged wires/pass2 and any other diagnostic overrun, plus owner reconciliation of the immutable context source-pin contract; XB5b box acceptance re-run (xb5b_accept.mjs); laptop host GPU 240-cell ON matrix on RTX 4060 dgpu via gpulock, hostq GPU=1. None is claimed complete here. CPU timings describe planner scheduling only, with no GPU/FPS/native-host admission claim.

STATUS: PARTIAL: default async admission rejects all 5 profiles; mandatory timing times out; new immutable context source pin fails
