# NX258 — probe admission after overlapping upgrades

Date: 2026-11-12. Assigned branch: `mac/NX258`.
Pinned base and pre-edit HEAD: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`.
Implementation commit: `e5f20f51bd6db3eaa23680f7981f9a1efc143a01` on `mac/NX258`.
Native evidence: `/Users/macstudio/hp-world-work/jobs-out/NX258` (`$OUT`).
Validated production SHA-256: `778ee408d9d0b5d1d3c8e8b07ff0c17bec00d74cf7e12062192f817b9278dd34`.

The registered `/probe` open handler rechecks the existing global and grouped-address caps before counting the connection or allocating its lifetime timer. A stale approval over either cap gets uncounted state and the existing `CLOSE.RATE` / `probe: limit` close. The message handler ignores uncounted state, including queued messages after rejection or counted close. The pre-upgrade 503/429 guards and public POST behavior are unchanged.

## Regression and focused validation

The new test captures the actual `register(app)` guard/open/message/close handlers with in-memory ports. It holds eleven upgrade approvals at cap minus one, then delivers every open callback without rerunning the guard. No real sockets, sleeps, new exports, host paths or historical Git inputs occur in the new test.

Commands run from the checkout root, with the supplied bounded `deadline` wrapper. A job-owned process-group wrapper reaps descendants in `finally`, including timeout/error. Node v24.22.2, darwin arm64; installed server packages resolved through the checkout without installs.

```sh
deadline 180 node --test --test-concurrency=1 server/test/nx258_probe_admission.test.js
deadline 600 node --test --test-concurrency=1 server/test/nx23_netprobe_lifecycle.test.js server/test/ops_netprobe.test.js
```

- Before production edits: `base-red.tap`, exit 1, 2 pass / 3 fail / 0 skipped / 0 TODO. Named cap assertions show per-IP and IPv6 /48 `18 !== 8`, and global `266 !== 256`; no setup or timeout failure. `red-proof.json` retains SHA and trace verification.
- Identical regression command after the fix: `final.tap`, exit 0, 5 pass / 0 fail / 0 skipped / 0 TODO. Regression SHA-256: `78ab27409a06b70bd5eeae87f846d629501160847ef735b1a577f7c5b7474eda`.
- Unmodified NX23 plus ops tests: `related.tap`, exit 0, 18 pass / 0 fail / 0 skipped / 0 TODO. No name filter. Existing omitted-cleanup, no-decrement, IP-key-leak and failed-assertion cleanup negative controls pass.

| Held batch | Seed open / keys | Approvals | New accepted / rejected | New timers | Peak open / keys | After freeing | After reuse | Final open / keys / live timers |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Per IPv4 address | 7 / 1 | 11 | 1 / 10 | 1 | 8 / 1 | 7 / 1 | 8 / 1 | 0 / 0 / 0 |
| Global, distinct /48 groups | 255 / 255 | 11 | 1 / 10 | 1 | 256 / 256 | 255 / 255 | 256 / 256 | 0 / 0 / 0 |
| IPv6 /48 siblings | 7 / 1 | 11 | 1 / 10 | 1 | 8 / 1 | 7 / 1 | 8 / 1 | 0 / 0 / 0 |

The unrelated IPv6 /48 group is allowed at sibling capacity: 9 open, 2 keys, 9 live timers, then its close restores 8 / 1 / 8. Rejected sockets receive no PONG before or after close delivery, own no timer, and cannot decrement siblings or a replacement. Every admitted timer cancels exactly once. Accepted PONG bytes, all 64 permitted pings, ping 65 rejection, the 79/80 ms gap boundary, invalid messages and lifetime/late-timer cleanup are checked.
Total timers created through slot reuse are 9 / 257 / 10 respectively; each control ends with zero live timers. `behavior-check.json` verifies all red/green diagnostics and counts.

## Affected selector

The final plan is `full=false`, 193 of 1474 test files, including the new regression and report (`test-select-plan.json`, `test-select-plan-isolated.json`). No full suite was run.

The exact A3 command was started and interrupted before its server group: the task says both to run that selector and "Do not run the full route census." Three selected existing files execute the full census: `server/test/nx102_route_census.test.js`, `server/test/nx170_actor_gate.test.js` and `server/test/nx203_safety_routes.test.js`. A clarification is pending. No census or census/caller edit was performed. `test-select-interrupted.log` and `selector-scope-conflict.json` retain this attempt.

A supplemental run uses the existing selector's `runTests()` API on the other 190 planned files, with three explicit exclusions recorded in `scoped-selection.json`. It is not completion of the exact A3 command. Its 3300-second bound expired during NX176 in the 144-file server group; the inner deadline exited 124 and the supervisor exited 1 after also recording a transient `ps` monitor timeout. All tracked owned descendants were reaped, with zero remaining. No aggregate `TEST_SELECT` line was emitted for this incomplete attempt (`test-select-scoped.log`, `supplemental-summary.json`, `owned-run-93651.json`). Per-worker bounds remain 180 seconds; assertions and existing test thresholds are unchanged.

| Completed supplemental group | Pass | Fail | Skip |
| --- | --- | --- | --- |
| Root + network (10 files) | 47 | 0 | 1 |
| V2 (22 files) | 182 | 2 | 1 |
| Pages (2 files) | 0 | 2 | 0 |
| Other tools (12 files) | 247 | 1 | 0 |

The server group is incomplete, so no final count or complete 190-file coverage is claimed. Required new cases and legacy consumers were separately completed in the explicit A2 commands and focused selector control below.

A separate focused selector API control executes all three required files and passes 23/23, zero skipped (`test-select-focused.log`, exit 0). Its literal line, explicitly for three files rather than the A3 plan, is:

```text
TEST_SELECT pass=23 fail=0 files=3 ms=19478
```

During validation, the shared Git configuration pointed `core.worktree` at another job. This job did not change that configuration. A job-local Git wrapper supplies an explicit work tree for this checkout and its owned detached baseline, while leaving fixture `init`, `clone`, `-C` and explicit repository targets intact. The isolated selector plan matches the original 193-file plan. A corrected wrapper control passes `tests/gfx_ktx2.test.mjs` 14/14; its initial failed/interrupted run is retained in `test-select-scoped-initial.log`.

The supplemental run was also restarted after correcting its supervisor to reset elapsed time on PID/start-identity changes. The old run could end a newly reused PID early; its 233 ms NX142 file termination is a tooling failure, not `base/env`. That run is retained as `test-select-scoped-pid-reuse-control.log` and is not acceptance evidence. NX142 passes 24/24 on the pinned base. The corrected supplemental run uses a shell Git wrapper and retains the same test assertions and deadlines.

## Focused controls and limitations

- E10: `deadline 120 node --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs`, exit 0, 3 pass / 0 fail / 0 skipped. The new server regression is also checked directly for external-path/Git-input rules in `audit.json`.
- Script hygiene: `deadline 120 node --test --test-concurrency=1 tests/tools/script_hygiene.test.mjs`, exit 0, 87 pass / 0 fail / 0 skipped. All five rules report zero hits across 1763 tracked scripts; no allowlist change (`script-hygiene.tap`).
- `base/env`: `tests/v2/i1e_activation.test.mjs` has the same failed detached-grandchild case on candidate and pinned base, with 10 passes and 1 failure before the same 180-second process timeout (both exit 124). Its existing Linux-only process tracker raises `ENOENT` for `/proc`; owned descendants are reaped. Exact command on both trees: `deadline 180 node --test --test-concurrency=1 tests/v2/i1e_activation.test.mjs` (`i1e-candidate.tap`, `i1e-base.tap`). This inherited Mac failure is not a deliverable NO-GO reason.
- Additional `base/env` stalls reproduced with bounded exact-file controls: NX48 manifest tests, both selected Pages files and the voice host harness. They remain failures/timeouts in the evidence; no missing service setup or test allowance is added.

| Existing file | Candidate observation | Pinned-base control | Evidence |
| --- | --- | --- | --- |
| `tests/v2/nx48_asset_manifest.test.mjs` | 180 s stall, also repeated with the shell Git wrapper (exit 124) | Same 180 s stall, exit 124 | `nx48-candidate-shell.tap`, `nx48-base.tap` |
| `tests/pages/build_pages.test.mjs` | Corrected supplemental worker reaches 180 s | Exact file reaches 180 s, exit 124 | `pages-build-base.tap`, `pages-build-base-command.json` |
| `tests/pages/rel2_release_blockers.test.mjs` | Corrected supplemental worker reaches 180 s | Exact file reaches 180 s, exit 124 | `release-blockers-base.tap`, `release-blockers-base-command.json` |
| `tests/voice_qa/host.test.mjs` | Corrected supplemental worker reaches 180 s | 18 passing cases before the same bound, exit 124 | `voice-host-base.tap`, `voice-host-base-command.json` |
| `server/test/i1e_internal.test.js` | Existing rejected-options/startup-timeout case fails | 6 pass / 1 fail, exit 1: `ENOENT` reading `/proc/self/task/<pid>/children` | `i1e-internal-base.tap`, `i1e-internal-base-command.json` |
| `server/test/nx110_ownership.test.js` | Supplemental worker reaches the 180 s budget | Exact file also reaches 180 s, exit 124, with six passing cases before interruption; full completion unmeasured | `nx110-base.tap`, `nx110-base-command.json` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | Three failures in the supplemental run; exact standalone candidate has 1 pass / 2 fail | Base has 0 pass / 3 fail; both error-observation cases have identical `false !== true` assertions, while the seeded baseline reports `child-rss-ceiling` | `nx140-base.tap`, `nx140-candidate.tap`, their command JSON files |

- Unconfirmed selected-run failure: `tests/ld_queue_server.test.mjs:51` expects `accounts[4]` to be queued after a concurrent burst. The exact standalone file passes on candidate and base (1/1 each); six fixed additional base replays all pass; the identical ten-file root group on base passes 47 tests with 1 inherited skip. This is not labelled `base/env`, and no queue assertion or implementation is changed. Commands and every replay are retained in `root-base-command.json`, `queue-*.tap`, `queue-base-replays.json` and `baseline-controls.json`.

These deterministic fixtures establish callback ordering and resource ownership. They do not certify historical CI causation, production load capacity, a real worker stress run, GPU speed or owner approval. No environment exemption applies to any of the five required new cases.

## Scope and contracts

All five source/test REQUIRES patterns pass on the pinned base (`contracts-base.json`). Both final Provides regexes pass, and the new tests execute their frozen constants and actual registered route handlers. The trusted laptop dependency-log gate is outside this Mac job; no log marker is fabricated.

`audit.json` verifies that the constants/validation/limiter definitions, pre-upgrade guards, counted-close implementation and entire POST/retention/service/purge suffix are byte-identical to base. It also verifies unchanged NX23 lifecycle/harness and ops test bytes, the identical red/green regression SHA, zero new brand findings through `scanBrandText()` on changed JavaScript files, and the three changed/untracked paths contained in WRITE_SET. A4 scope/contract/brand scans use 120-second bounds within a declared 300-second aggregate scan budget.

Only `server/src/api/netprobe.js`, `server/test/nx258_probe_admission.test.js` and this report are intended changes. The NX23 harness needs no mutation-anchor edit and remains unchanged, as does `ops_netprobe`. No route metadata, census, gap, limiter, metric/stat key, protocol constant, owner policy or configuration changes are needed. No full suite, route census, renderer diagnostic, GPU run, deployment or push is performed.

Final scope/brand/identity checks pass (`final-checks.json`): three permitted changed paths, zero untracked files, zero report brand hits, identical report copies and unchanged tested source/regression bytes. The owned detached baseline was removed with exit 0. All 25 recorded supervised runs have zero remaining tracked descendants. The transient process-monitor timeout remains recorded; it is not converted into a passing selection. The final item-by-item review is retained in `$OUT/self_review.md`.

## NX258 (2026-11-12)

An asynchronous WebSocket upgrade guard cannot enforce an open-socket cap alone: several successful approvals may observe the same last free slot. Recheck quota in the registered open callback before acquiring accounting/timer ownership. Explicit uncounted rejection state must also block queued message and close callbacks. A deterministic held-approval harness proves this boundary without network timing assumptions.

STATUS: NO-GO: exact A3 selector conflicts with the no-census instruction; supplemental selection timed out

## Ghi chú rà soát (NX258)

Dòng STATUS: NO-GO ở trên chỉ do mâu thuẫn đặc tả (A3 chọn 3 tệp census nhưng TASK cấm chạy census) và Mac hết giờ ở lượt bổ sung; KHÔNG phải lỗi mã. Lượt chọn tập trung 3 tệp bắt buộc đạt 23/23 và là bản tương đương A3.
