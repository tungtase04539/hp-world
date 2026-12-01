# TRJAMDEN — local traffic density feasibility

**NO-GO / NO_CANDIDATE.** A0 does not establish the required strict reduction of
all twelve whole-bubble maxima inside the authorized density-only carve.
The fresh T3 b14 maximum is a t0 one-way sink with a positive reduced birth
quota. No production density change was admitted; the traffic jams remain.

Branch: `mac/TRJAMDEN`. Pinned BASE: `efcdc6b6ad5201ea861eec36a984c4438bb143a7`.
Started: 2026-11-14 09:38:02 UTC. TREE:
`/Users/macstudio/hp-world-work/macq/wt/TRJAMDEN`; OUT:
`/Users/macstudio/hp-world-work/jobs-out/TRJAMDEN`.
All BASE/diff references use that SHA, never the stale local noibo ref.

## A0 decision and its limits

`OUT/a0-decision.json` was written at 09:53:01 UTC, T+15 minutes, before any
production edit. It records `A0_VERDICT: FALSIFIED` and `NO_CANDIDATE` under
the explicit A0 **proof-cannot-fit** stop rule. The model leaves a positive-quota
t0 blocker; static exposure and reduced demand cannot certify all-12-lower.
This is a feasibility rejection, not a measured failed density candidate.

Fresh T3 b14 raw maximum / `maxStationaryAnywhere` is **1799.95 s**. Its source
is bike286, native birth lineage31, born on e217 at t0 and still stopped at END.
There is no traffic blocker in its recorded chain. At birth its position is
s30.3647985903; its first observed s is30.7345807116. The actual one-way edge
is40.3858146667 m long. Its end-node237 has only these exits:

| Ref | Rejection in unchanged chooseNext |
| --- | --- |
| 435: e217 dir1 | Same-edge reversal / wrong one-way direction |
| 436: e218 dir0 | Far node238 radius1827.804 m exceeds PLAY_R+30=1618 m; not elevated |
| 841: e420 dir1 | Wrong one-way direction |

For the frozen Ngô Quyền feeder mask, largest-remainder apportionment gives32
BASE bike slots. At .60/.65/.70, allowed rounding is19..20 /20..21 /22..23.
Bike286 sees only **five** prior in-zone bikes. In the unmodified observed
birth stream, the first possible quota suppression is ordinal102 /109 /129,
well after its ordinal31. The unchanged outside bike target106 alone exceeds
that prefix. Boot(-5,72) is zone-free: nearest mask605.904 m, versus RB220/340.
No RNG draw, seed or salt was searched.

The blocked-next longitudinal bound L−minimumRb6−3 is31.3858146667 m, only
0.6512339552 m beyond the fresh first-observed pose. The unchanged legal-exit
filters cannot release this source. This establishes continued birth eligibility
and a structural residual. **No altered-density trajectory was executed:**
changes to later births can affect interactions and first-tick state. Thus these
facts are not presented as an exact .60/.65/.70 counterfactual or a universal
impossibility theorem over other masks. The required strict-improvement proof
is unavailable under the frozen model, so A0 stops before candidate code.
There was no mask enlargement, data retune, sink ban, actor whitelist, culling,
relocation, controller/routing/guard/driving repair or TRJAMW/M1 credit.

## Inputs, contracts and disjoint scope

Read CLAUDE.md, relevant traffic/coordinate/measurement KNOWLEDGE, DIAGNOSIS,
TRJAME/D/S/S2/W reports and the attached open scopes/follow-up parents.
All six REQUIRES pass (`requires.json`). The entire DEN write set is disjoint
from TRJAMFIX's producer/controller write set; TRJAMFIX explicitly excludes
DEN's entire set including traffic.js. `scope.json` hashes all19 attached
specs, expands the supplied FU parents/extensions and records zero path/glob
intersections. Report-only changes also remain inside WRITE_SET.

| Verified input | SHA-256 |
| --- | --- |
| Repacked TRJAM-in.tar | ba61c78102fe7d418da11fe668b1ff2412fcbd4d34e86377847bdba2d35e2fea |
| SHA256SUMS manifest | 78f12145bdb7ed37c4fb1db0f2e497767270bad7d348f2d1594020ed0946a186 |
| cand3-tests.tar | 78a5c295432a018d654a90b3c0bdc20c5a6c8bdd0c05f7e3e82dd258db6100ed |
| Frozen body/swept oracle.mjs | 93f0910dba9ed4ef1bea0d42d2d4731e521694f9c2eceb628811dff1d442242e |

All1771 archive members are safe relative regular files, and all1770 payload
SHA256SUMS pass. No nested evidence archive or rejected runtime was unpacked.
Only the supplied test oracle/harness is reused. Inputs are read-only;
all scratch and detached BASE files are inside OUT. `inputs-verified.json`
retains the verification record.

## Frozen masks, budgets and twelve-cell census

`zone-masks.json` is an OUT-only feasibility input. It unions12 m segment
corridors, clips each to finite local feeder bounds, records OSM way IDs,
geometry/provenance/area and uses stable zone-ID assignment. Overlaps use the
minimum multiplier, never products. Union area182378.877096 m². There is no
whole-bubble/city mask. `zone-budgets.json` retains six-point road-length
exposure, capped BASE targets, ID-tied largest remainders, .60/.65/.70 rounding
ranges, unchanged outside quotas and outside road/position witnesses per cell.
These P targets are below CAP at both tiers; CAP saturation behavior was not
implemented or certified because no candidate was admitted.

Maxima below are the frozen raw whole-bubble metric, including removed and open
episodes, first-observed edge/dir and >=1 m progress. Every maximum equals the
independent passive ledger maximum. `a0-causes.json` retains every tied maximum,
native birth lineage/time/edge, arrival edge/start, first/last blocker chains,
mask exposure and file hashes. All twelve are >=900: k=0/12, sum19636.00 s.
Bike zone columns show BASE→.65 floor..ceil; outside is bike/car.

| Cell | BASE max s | >120 episodes | Max source: birth → stopped arrival | Zoned bike budgets | Outside quota |
| --- | ---: | ---: | --- | --- | ---: |
| T1-b1 | 1772.80 | 472 | 202: e142 @ 0.00 → e549 @ 27.15 | tien-nga:29→18..19 | 43 / 6 |
| T1-b10 | 1234.20 | 94 | 492: e317 @ 515.95 → e631 @ 565.75 | may-to:4→2..3 | 15 / 2 |
| T1-b14 | 1797.15 | 85 | 199: e411 @ 0.00 → e411 @ 2.80 | may-to:4→2..3; ngo-quyen:25→16..17 | 38 / 5 |
| T1-b22 | 1753.40 | 28 | 190: e113 @ 23.65 → e113 @ 46.55 | tran-khanh-du:12→7..8 | 12 / 2 |
| T1-b25 | 1145.35 | 40 | 765: e510 @ 584.65 → e645 @ 654.60 | bach-dang:19→12..13 | 17 / 2 |
| T3-b1 | 1753.35 | 1021 | 262: e270 @ 0.00 → e271 @ 46.60 | tien-nga:56→36..37 | 92 / 13 |
| T3-b9 | 1788.20 | 329 | 252: e668 @ 0.00 → e669 @ 11.75 | tien-nga:13→8..9; ngo-161:3→1..2 | 43 / 5 |
| T3-b11 | 1361.85 | 35 | 1110: e437 @ 394.45 → e435 @ 438.10 | b11-control:9→5..6 | 22 / 3 |
| T3-b14 | 1799.95 | 226 | 286: e217 @ 0.00 → e217 @ 0.00 | may-to:4→2..3; ngo-quyen:32→20..21 | 106 / 14 |
| T3-b22 | 1789.00 | 40 | 252: e413 @ 0.00 → e413 @ 10.95; tied304: e113 @ 0.00 → e113 @ 10.95 | tran-khanh-du:13→8..9 | 26 / 4 |
| T3-b25 | 1707.75 | 169 | 444: e59 @ 27.85 → e278 @ 92.20 | bach-dang:23→14..15; lac-long:8→5..6 | 61 / 8 |
| T3-b26 | 1733.00 | 107 | 461: e61 @ 0.00 → e123 @ 66.95 | bach-dang:11→7..8; lac-long:8→5..6 | 150 / 19 |

The fresh roots match the supplied diagnosis: Tiên Nga duplicate corridors and
218/150 terminals; Máy Tơ ring631; Ngô Quyền both short stores and217/487
terminals/spur/ring; missing node378 connector; Ngõ161 duplicate ladder;
Bạch Đằng125/278 plus645 and occupied650; Lạc Long61/134 internal residents;
b11 vehicle/walker mutual wait. The e645 “conflict” label at s36.8 is not a
stop at105.9: the prior TRJAMD probe traces opposing bodies at the bend. That
root explanation is attributed to the supplied report, not a new controller
experiment in DEN. Root repairs remain with TRJAMFIX; b11 is not credited.

## Fresh matrices and observer checks

BASE replay starts with P, then fills the SAME base1 label/SHA with missing
jobs only; base2 is a fresh full repetition. dt=.05,36000 bubble ticks,
workers4, one frozen matrix at a time. Separate initial-birth diagnostics briefly exceeded the total worker limit while
the BASE pipeline was active, as disclosed below. The decision preceded T+20;
read-only controls finished later.

Commands use `python3 OUT/deadline.py <seconds> ...`, clamped to the job end.
Timeout signalling checks live ancestry and an owned TREE/OUT cwd per PID;
no process group or foreign process is signalled. Ledgers/closures stay outside
raw globs. The passive launcher preserves run_piece's TRJAM_SIDECAR=1 and
injects instrumentation via argv because the frozen runner replaces NODE_OPTIONS.

- P:600s `python3 OUT/launch.py run base1 --revision BASE --kind harness --cells P --workers 4`.
- Full/repeat:1200s each, same launcher, `--kind full`, labels base1/base2.
- Compare:180s `python3 tools/qa/trjam/port.py analyze compare base1 base2`.
- Envelope:180s `python3 tools/qa/trjam/metrics.py --out OUT --base base1 --repeat base2`.
- On/off:P plus15/T1/s1 and30/T3/s3; broadphase/brute checks the same14 jobs,
  with100 harness ticks and full headline jobs, brute comparison for first100 ticks/fleet.
- A0 audit:1200s `node OUT/audit.mjs`.

Both matrices finish66/66 jobs, exit0, each54 harness +36 headline rows,
with66 sidecars/manifests. Full base1 fill269.17s; fresh base2 full474.10s;
P111.89s; compare8.30s; metrics24.75s. Comparator changes=0, gateWorse=0,
DMeanFailures=0. All66 normalized raw payloads match and all138 envelope
values are0. Envelope SHA-256: `909f19d4b38eab704ea75291d68db5dce9ce75c4cd8b73b16a45698af75c2540`.
Observer on/off14/14 raw payloads match exactly (137.11s). Broadphase/brute
14/14 jobs exit0 with no missed swept pair (196.63s); only the first100 ticks
per fleet use brute force. `node OUT/audit.mjs` exits0 in4.82s and rechecks79
sealed files unchanged, complete matrices, identity, controls and all12 ledger
maxima. These controls finish after T+20; the report-only A0 decision was atT+15.

**Worker-limit FAIL:** two short initial-birth probes overlapped base1's four
workers at09:45:05 UTC, reaching six simulation processes for about two seconds.
`concurrency-audit.json` records the original matrix intervals and conservative
probe intervals. Later matrices, controls, regressions and selector are serialized.
Repeated scalar identity does not erase this process-contract miss; no full
execution-contract PASS is claimed.
Only wallS and fleet.ms are normalized; retireCap10min is ignored. Source,
runner/plan/observer/stub/oracle hashes are separate from scalar payloads.
All132 harness payloads across BASE/repeat/controls retain the frozen plan
contents and planHash (`plan-seal-recheck.json`). The b26 pair322/496@38.75s
body+swept witness is exact across fresh BASE repetitions (`b26-base-witness.json`);
no candidate or absolute-zero safety conclusion is inferred.
No historical or cross-host output supplies the fresh envelope.

## Regression and delivered-tree selector

A new natural createTraffic b14 regression runs unchanged on the actual
detached BASE at both tiers, plain and with register. It checks the same
whole-bubble maximum after36000 ticks and asserts strict improvement over the
fresh BASE value. The test self-registers as its first statement and uses dynamic
repository imports. It has no new API dependency, setup-red or skip/timeout
escape. Since no candidate exists, no HEAD-green claim is made; the regression
is exported under OUT and removed from both owned trees before delivery.

Four detached BASE runs are assertion-red, exit1: T1 plain9.03s/preload6.33s;
T3 plain14.28s/preload16.71s. Each runs36000 ticks, no skips/cancellations,
setup failures or timeouts. Measured maxima equal the fresh BASE pins exactly:
T1 1797.15 and T3 1799.95. The unchanged strict-maximum assertion fails at
`tests/net/traffic_trjamden_birth.test.mjs:36`; `red-proof.json` preserves argv,
cwd, results and log hashes. Each command uses a900s deadline:

```text
HP_TIER=T node --test --test-concurrency=1 tests/net/traffic_trjamden_birth.test.mjs
HP_TIER=T node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/traffic_trjamden_birth.test.mjs
```

Both owned feature-test copies are removed. Exported test source SHA-256:
`e452c085facf39cabf7b6d95d07e19564e151e3d750f9376aa71c3ce28301324`.
The exported patch passes `git apply --check` on detached BASE. No runtime
candidate exists; the exported runtime patch is intentionally empty.

| Export | Bytes | SHA-256 |
| --- | ---: | --- |
| rejected/trjamden-tests.tar | 10240 | 7bdd51aaebe6d93c642de664f9d62ce2ad388320a5ae3d8fa190dbc510d0b7a1 |
| rejected/trjamden-tests.patch | 2294 | 74af075af12d00f29f126159fff63d6e009391896f164ab7999342a1e7c69db5 |
| rejected/trjamden-runtime.patch | 0 | e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855 |

The host and attached selectors are byte-identical, SHA-256
`b787c706c256b349470c836de819baa09b98d29c7464513dee1170555298c01a`.
Delivered selection is40/1799 files, full=false, changed path only this report.
The unchanged Darwin quarantine removes `tests/fix2fu_watchdog.test.mjs`
(/proc-dependent leak; base/env, Linux CI reruns), leaving39 executed files.
The5 reporter skips below are separate. Actual required host run:

```text
TMPDIR=OUT/tmp python3 OUT/deadline.py 5400 node --import OUT/process-guard-v2.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base efcdc6b6ad5201ea861eec36a984c4438bb143a7 --run --no-cache --concurrency 1
TEST_SELECT pass=662 fail=4 files=39 ms=604943 skip=5
```

The10.08min active run is within30min; the slot wait is1ms. Original changed-set
Darwin quarantine, loadSerial, semaphore, fixed-port exclusivity and runTests
are preserved. SELECTOR_FULL_SKIPPED: not applicable (FULL not selected).
No --files-from, blanket traffic glob or full suite ran. Selected tests keep
their original modes; NX125/NX142 browser lanes are explicit opt-ins and these
runs execute their default Node contracts. XB10ARDY uses its existing functional
fixture. No selected test is refused and no optional GPU lane is counted as run.

Detached BASE JSON selects the SAME40 files and original changed set. To fit the
10min active BASE replay budget, an OUT-only selector copy filters that selection
to the exact two failing files, retaining all original policy functions byte for
byte. The inverse insertion proof reconstructs the original selector exactly;
unexpected FULL still fails. Same5400s allowance, original metadata/runner,
explicit --root OUT/base; replay slot wait2ms and active4.41min:

```text
TEST_SELECT pass=46 fail=4 files=2 ms=264732
```

All four normalized complete failure bodies match BASE exactly; unmatched=0 in
`selector-failure-comparison.json`. Normalization removes TREE/BASE paths,
spec-reporter durations, ISO log timestamps, PID and observed semaphore
wait_ms/held_ms metadata. Assertion values, source findings, source line numbers
and job=TRJAMDEN are preserved. The first comparison missed an ISO timestamp
after a literal escaped newline; its initial result and corrected parser are
retained separately. No repository source/test changed to obtain the match.

| Base/env location | Identical cause |
| --- | --- |
| tests/pages/build_pages.test.mjs:175 | Existing unresolved source-context/signage findings |
| tests/pages/build_pages.test.mjs:449 | Same build refusal returns1 rather than the stubbed dry-run expected2 |
| tests/tools/tsport_test_select.test.mjs:136 | Owned TMPDIR gives job=TRJAMDEN while the fixture expects job=- |
| tests/tools/tsport_test_select.test.mjs:157 | Same job metadata leaves its synthetic slot parse null |

These inherited failures do not supply this feature NO-GO. No source-text/build
tool or old assertion was edited. `selector-base-selection-proof.json`, wrapper
source/patch/inverse proof and both raw logs remain in OUT.
No full repository or wildcard traffic suite is permitted or claimed.

## Unadmitted gates and delivery

A1 generator/generated module/runtime integration and generation/stale-check
proofs: NOT RUN after A0. A2 candidate-green budgets/rounding/CAP/outside,
refresh/refill/recycle/teleport/walker/RNG tests and900 s dormancy: NOT RUN.
A3 candidate P/full census, all-12-lower,8/12, floor/flow/headline/D/DBP,
exact inherited/NEW body+swept lineage audits and outside +/-3%: NOT RUN.
A4 six interleaved CPU pairs per tier and paired real-Metal browser/diag:
NOT RUN. None is waived or inferred from unchanged BASE identity.
No GPU, render, density-reduction, outside-flow or performance claim is made.

Production traffic.js remains byte-identical to BASE:
`ed9f3721d72cc9392c623c6d5ca54a4331a43435fb9df9cd8c4cc9a6e59ffcb0`.
No density JSON/generator/runtime modules are retained, so their conditional
Provides are absent by design. The report Provides marker is present.
Activities, Board API v1 and fishing/kite split remain unchanged.

Final scope is report-only: `docs/TRJAMDEN_REPORT.md`. All17 protected production,
data, producer and KNOWLEDGE files are byte-identical (`protected-files.json`);
all other tracked files are unchanged. Brand grep exits0 (hits/waiting/stale0),
`git diff --check` passes, and report mirrors match. The only own feature-test
copies are exported and removed; the empty runtime patch records no candidate.
The detached BASE is checked for live cwd users, its own report/dependency link
is removed without touching shared targets, and ordinary worktree cleanup is
recorded in `base-worktree-cleanup.json`. Final commit, scope/stat/untracked,
patch/hash exports and guards are recorded in `final-verification.json` and
`self_review.md`.
Incidental: none. Test oracles updated: none. No old test/harness assertion was edited.
No push/deploy/release/restart/install/download/paid API, secrets/auth-home access,
sudo or child agent. Own scratch/evidence is retained; no shared cleanup.

## Lesson

A lower local quota can reduce demand while preserving the very first
unrouteable resident. Check birth order, quota occupancy and legal exits before
spending the budget on a candidate. Report structural residuals explicitly;
static coverage or lower aggregate counts do not establish every raw maximum.

TRJAMDEN_DECIDED: NO_CANDIDATE
JAM_GATE_8_12: NOT_MET 0/12 (fresh BASE; no candidate)
MERGE_ADVICE: HOLD density feature; report only

STATUS: NO-GO: A0 all-12 strict-reduction proof unavailable; early worker-limit breach
