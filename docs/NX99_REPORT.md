# NXWf / NX99 — ride quality from one finished driver task

The completed ride change passes all 80 NX99 regressions. Acceptance remains NO-GO because the three required original merge-log records were not supplied; source contracts and dependency ancestry pass.

Source facts were pinned at `be619be7265ce107524cb4ee895279c330269e7e`. The runner admitted checkout `ad37da55eb9216e1214e1d3bed643e2f106bee81`, branch `mac/NXWf`; all 13 supplied source hashes match that checkout. `git rev-parse noibo` before edits returned `3f9b2c2db091716b68e27d3ff288ad00defce11a`. That shared ref diverges from the runner SHA (205/2 commits); no refs were changed. BASE for the requested regression and selector is the explicit runner SHA `ad37da55...`. The original transport source is byte-identical at all three relevant refs.

Native evidence: `/Users/macstudio/hp-world-work/jobs-out/NXWf`; input: its `inputs/NXWf-in` directory. Adjacent TAR SHA256 is `1f573e0388124677b79b9aba100951d685e1448a7818315954135450d27b1989`. Archive members were listed and rejected unless regular files/directories below NXWf-in without traversal or links. All ten SHA256SUMS entries pass; no evidence archive was unpacked. Native host is darwin/arm64, Node v24.22.2. No installs, GPU, Docker, Safari, sub-agents, push, deploy or history rewrite.

## Behavior and ownership

Only `createRideProvider`, its agreed marker and necessary read-only imports changed in production. It uses the caller q to select the latest valid done task for the seller and vehicle job (car/taxi, motorbike/xe_om). finished_at is inclusively within quote time minus ORDER_TTL_MS and quote time. This 30-minute freshness limit is an engineering bound reusing the existing order TTL, not a new owner decision. Equal finish times sort by task_id ascending. Validity requires both stored validity signals, finished true, matching result task/job identity, finite result quality and no AFK flag in either flags array.

Open/done ride orders exclude their referenced score. A quote adds qualityTaskId and a 64-character SHA256 fingerprint only when a task is bound. PostgreSQL JSONB evidence includes account, job, exact finished timestamp, full result, validity and flags; it avoids JSON key-order and JS timestamp rounding issues. Verify reads the same ID and exact evidence at the original quote time, excludes other bindings and refuses changes or missing evidence with ride_unverified. It never substitutes another task. The rounded numeric quality column is not the authority; result.quality is clamped by existing economy policy (0.8–1.25).

No-task quote/verify/receipt and persisted business state compare byte-for-byte to a 3,239-byte inline golden captured using the actual admitted provider and real G11. The merged tests require neither historical Git objects nor attachments; capture provenance is in no-task-golden-provenance.json. Tests control generated UUIDs identically and perform no output-field normalization. A no-task order stays at 1 even after a later task appears. Fallback reasons appear only in bounded NX99_FALLBACK test lines/report evidence: absent/ineligible/recent-window failure, score already bound, and later task not retrofitted. No fallback field was added publicly.

available, transport registration and createTransportServer remain byte-identical. Any current accepted task still blocks start and verification. Original route, distance/time, seated/alight, freshness, vehicle, channel and session/reconnect/restart checks remain. The primary alight regression uses the real I1 observer at the 10-second boundary. G11 still owns current rank, time/counters, 3/day directed pair cap, replay, all money and +10% after quality clamp. G5 tasks, their historical wages/XP, fuel/rental policies and jobs4Transport were not modified or consumed. No new ledger kind, receipt format, route, provider, public flag or timer.

## Finance and solo evidence

The first unchanged-production run had 1 pass / 2 expected failures: seated quality 1 paid 14,895 vs required 17,873; alight paid 14,300 vs required 17,160. No-task byte parity passed before production edits.

Trusted finished-task fixture: G5 works 180 seconds, 07:56:59–07:59:59 UTC on 2026-11-07, historically earning job4_wage 11,700 at quality 1.2. G11 starts 08:00:00: seated ride works 250 seconds to 08:04:10 and earns svc_wage 17,873; alight ride ends 08:04:00, works 240 seconds and earns 17,160. The buyer pays svc_buy 19,000. The task row remains byte-identical and the work intervals are disjoint.

| Stored score | Verified quality | G11 wage for 250 s |
|---|---:|---:|
| 1.2 | 1.2 | 17,873 |
| 1.3 | 1.25 | 18,619 |
| 0.5 | 0.8 | 11,916 |
| 1.234567 (numeric column rounds) | 1.234567 | 18,389 |

The actual shared G5 scorer, server G2 finish and js/v2/solo/jobs4.js use the same stored task and envelopes. A late smooth taxi naturally scores 1.2: G5 works 277.764 s, earns 18,054 and 13 XP, then G11 works only the later 250 s for 17,873. Timely taxi/xe_om score 1.25, with G5 wages 14,673/16,051 and XP 11/12; each later ride earns 18,619. Logs include actual G5/G11 ledger keys, amounts and intervals. G11 leaves G5 task/XP and solo stored state/pending wage unchanged. The four stored-score cases also replay in the real solo engine unchanged with no extra pending wage/XP. Services remain online-only.

One score is referenced by one open/done ride. The second ride uses quality 1; three counted rides create exactly three svc_wage and three svc_buy rows. Concurrent complete/replay creates one row per order. Cancellation releases the binding, while another open/done binding refuses verification. These are serialized PGlite processes, not a multi-connection PostgreSQL concurrency claim.

## Owner questions and limits

No new gameplay numbers need an owner decision; the accepted-task override supersedes the historical active-task plan. Literal required NOIBO_MERGED records were not found in the supplied inputs or Git messages; the required trace path was requested while validation continued. Actual ancestry includes G5 runtime merge 0325efb1, G11FUFU merge 2dfe3b14 and I1bB merge 4150ce4b; original merge log markers must not be fabricated from those facts.

No world/render changes: diag, waterbfs and screenshots are N/A. This CPU fixture evidence makes no GPU, Safari, Docker or deployed-runtime claim.

## Append-ready lessons

- Carry finished-score evidence through quote metadata; never infer a later score during verify. Pin account/job/time/full JSONB result and compare the same task ID.
- result.quality preserves scorer precision that a numeric(4,3) column loses. Clamp through the existing economy policy before G11 applies its owner bonus.
- Reuse G11 account locks and open/done order references for one-score/one-ride exclusivity; no task consumption, extra ledger kind or second G5 payroll call is needed.
- Prove no-task compatibility with the admitted production provider and deterministic UUIDs, comparing complete business output/state bytes.
- Keep historical G5 and later G11 work intervals separate; server/solo parity should exercise the shared scorer and real G2 storage/replay.

## Final seated-fixture ledger rows

| Role | Source | Idempotency key | Amount | UTC timestamp |
|---|---|---|---:|---|
| seller | job4_wage | `job4:j4:7a0316bf-a315-4b2c-8c65-8cfd616fea1e` | 11700 | 2026-11-07T07:59:59.000Z |
| seller | svc_wage | `svc_wage:0517e758-6451-4742-8e58-789698e6a528` | 17873 | 2026-11-07T08:04:10.000Z |
| buyer | svc_buy | `svc_buy:0517e758-6451-4742-8e58-789698e6a528` | -19000 | 2026-11-07T08:04:10.000Z |

These are deterministic-clock test rows from regression.txt. G5 ends before G11 starts; G11 pays only the later 250 seconds through svc_wage. The buyer and seller cash assertions pass.

## Validation and command record

INPUT is `/Users/macstudio/hp-world-work/jobs-out/NXWf/inputs/NXWf-in`, EVIDENCE is `/Users/macstudio/hp-world-work/jobs-out/NXWf`, and BASE is `ad37da55eb9216e1214e1d3bed643e2f106bee81`. Commands below are wrapped with `node "$INPUT/run-deadline.mjs" <seconds> ...`; `commands.jsonl` records exact argv, UTC start, elapsed time, exit and evidence filename for every validation run. Initial archive verification/extraction has a 60-second Python alarm and evidence in archive-verification.txt. The initial unsupported Python extractall filter keyword failed once, then the already-validated safe-member extraction succeeded.

| Deadline / command | Exit | Evidence / outcome |
|---|---:|---|
| 60 / node verify-contracts.mjs inputs | 0 | contracts-inputs.txt; 10/10 hashes |
| 60 / node verify-contracts.mjs requires, before edits | 0 | contracts-requires.txt; 12/12 source contracts |
| 600 / node --test --test-concurrency=1 server/test/nx99_ride_quality.test.js, before production edits | 1 expected | regression-base.txt; 1 pass, 2 quality/wage failures |
| 600 / same real primary fixture on restored base, name filter | 1 expected | regression-base-final-fixture.txt; quality 1 vs 1.2, real I1 observer, no-task parity |
| 600 / node --test --test-concurrency=1 server/test/nx99_*.test.js, final | 0 | regression.txt; 80/80, zero skips |
| 600 / node --test tests/v2/g2_purity.test.mjs | 0 | purity.txt; 2/2 |
| 120 / node primer/test_select.mjs --base BASE --json | 0 | selection.json; full=false, 240/1315 (final four-file selection) |
| 1800 / node primer/test_select.mjs --base BASE --run | 1 | test_select.txt; literal result below |
| 1800 / node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base BASE --run | 1 | test_select-host.txt; all final failures confirmed base/env |
| 600 / unchanged selected legacy files on restored base, serialized by group | 1 each | base-v2.txt, base-pages.txt, base-server.txt |
| 120 each / three fixed base/candidate LIFE2 pairs | 0 all six | life2-pairs.json and life2-pair-*.txt |
| 60 / node verify-contracts.mjs provides | 0 | contracts-provides.txt; 2/2 |
| 60 / check_merge_trace.py | 1 | requires-log-final.txt; three exact required records absent |
| 60 / compare_base.py | 1 | legacy-failure-comparison.txt; seven base/env, one retained unreproduced assertion |

Literal selector result:

```text
TEST_SELECT pass=1690 fail=8 files=239 ms=1449114 skip=8
```

The selector never requested a full suite. All 80 owned tests passed in it. Seven original failures reproduce on base with the same assertions/causes and are **base/env**: I1a reopen requires `/work`; I1e internal and activation require `/proc`; the two NX07 targets require a Linux supervisor; and two build_pages assertions encounter the same 1,458 unique existing source-context guard diagnostics. The existing deploy-script test uses its supplied stub/dry-run path; no real deploy or real command-line release client was run.

The initial I1e activation failure left its process alive after tests completed. Only that owned test process and its known descendants were stopped; its failure was retained, and selection continued. The base run uses a 60-second watchdog for the same Linux-only case. Evidence: selector-watchdog.json and base-v2.txt.watchdog.json. No existing test was edited or skipped to pass a gate.

LIFE2 had one initial 409-vs-200 assertion at its opera stamp, then passed the initial base replay and all three fixed base/candidate pairs. Last-candidate V8 coverage did not load the transport module. Preserve the original failed result; this case is **unreproduced**, not classified as base/env. Evidence: base-server.txt, life2-pairs.json, life2-transport-coverage.json. PGlite processes were serialized throughout.

The original production file was restored from BASE for baseline replay while all other production bytes stayed at BASE; baseline-production.json records both hashes and guaranteed candidate restoration. All paired controls restored the candidate too. No baseline worktree or out-of-scope source edit was created.

The named host primer and uploaded primer are byte-identical (primer-equivalence.txt). The exact named host path ran the final four-file selection, including the inline byte fixture. Its literal result is:

```text
TEST_SELECT pass=1745 fail=7 files=240 ms=1651843 skip=8
```

All 80 NX99 tests pass in that run. Every remaining assertion matches a confirmed base/env failure; host-base-env-proof.json records zero unknown failures. LIFE2 passed. This run is a 240-file superset of the first selection; the additional unchanged nx48_asset_manifest test passes. The scoped watchdog retained the /proc failure and cleaned only tracked descendants of its command (test_select-host.txt.watchdog.json).

Final production SHA256 is `b9586214a08e5261a836082ffb41725882e9c7fdb74a85eee32a2e786b0d64e6`; original source SHA256 is `560e2c4421efba08577154fc04ab551b189d7887edf40b9e01f372a33d2473c4`. The only acceptance blocker is the missing original merge-log evidence, not base/env test failures.

The exact missing patterns are:

- `^NOIBO_MERGED G5g(?:c|F|B)*\s`
- `^NOIBO_MERGED G11FUFU(?:c|F|B)*\s`
- `^NOIBO_MERGED I1bB(?:c|F|B)*\s`

They are absent from supplied inputs, Git messages and repository docs/phaseD. Requires/Provides source checks pass, and all three dependency merge commits are ancestors of BASE. No substitute log records were generated.

## Final static audit and handoff

The first final brand scan rejected an apostrophe in report prose as an unterminated JS string. The wording was corrected within this report; the unchanged scanner and allowlist are retained. The original failure is preserved in brand-parser-failure.txt and commands.jsonl.

The final audit uses 60-second deadlines. Exact argv/exits are appended to commands.jsonl:

| Command | Exit | Evidence |
|---|---:|---|
| node "$INPUT/brand-changed.mjs" "$BASE" | 0 | brand.txt; CHANGED_BRAND files=4 hits=0 |
| python3 "$EVIDENCE/check_scope.py" | 0 | scope.txt; exact allowlist and production-section boundaries |
| git diff --name-status "$BASE" | 0 | diff-name-status.txt; four allowed files |
| git diff --stat "$BASE" | 0 | diff-stat.txt |
| git diff --check "$BASE" | 0 | diff-check.txt; no whitespace errors |

The required Vietnamese commit message and Co-Authored-By trailer are in commit-message.txt. Final commit identity and clean worktree evidence are in commit.txt/post-commit.txt; self_review.md is written after re-reading A1–A4 and all acceptance commands. Report mirror identity is checked at handoff. Production work and fixture changes finished before T+150; all validation and handoff finish before the 180-minute limit.


## Owned files

- server/src/game/jobs4/transport.js — marker, read-only imports, createRideProvider only.
- server/test/nx99_ride_quality.test.js — inline fixtures, real G11/G5/G2/solo, no-task byte golden.
- server/test/nx99_registration.test.js — normal discovery and disabled zero-call guard.
- docs/NX99_REPORT.md — this report, mirrored byte-for-byte to native NXWf_REPORT.md.

STATUS: NO-GO: the three required original NOIBO_MERGED records were not supplied
