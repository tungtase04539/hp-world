# TRJAME — short storage exit and blocked dead ends

The single F1 candidate failed A2 and the sealed A4 probe. Runtime was restored
to exact pinned BASE; this delivered tree does not fix the traffic jams.
F2 was not admitted by diagnosis. Full candidate, CPU and paired GPU gates
were not admitted after rejection.

Started:2026-11-13 23:13:41 UTC /2026-11-14 06:13:41 ICT.
Branch:`mac/TRJAME`. BASE captured before edits:
`d156b2031efdfe7d00693f38be6599e83f59fa9c`.
Evidence:`/Users/macstudio/hp-world-work/jobs-out/TRJAME`.
Initial report54e26f0fe at T+3.6; diagnosis bc7f2a66f before runtime;
envelope freeze dff65f41e; tests4a23ccc8d/ece6bb9e4/8d3188684;
single F1 runtime6b85367ef; restore1f368b8f9; feature-test removal56e421ea8.
Feature work stopped at about T+17.5, before T+95/T+165.
All commits are on this job's branch, Vietnamese messages and requested trailer.
No push/deploy/release, installation, download, paid API, credential-home access
or child agent.

## A0 — inputs and contracts

Read CLAUDE.md, traffic/`8e/TRJAM KNOWLEDGE entries, the three previous reports,
APPROACH_CD12R `1–3 and REJECTED.md. KNOWLEDGE and earlier reports were read-only.
All17 BASE contracts pass (requires.json). No stale noibo ref or final_gate.log.

TRJAM-in.tar SHA-256:
`91a010d1bd8ca2c486007ee82de7faf485a89cc9c03864b2b960c71a68e7cad2`.
cand3-tests.tar SHA-256:
`78a5c295432a018d654a90b3c0bdc20c5a6c8bdd0c05f7e3e82dd258db6100ed`.
Both were listed and checked before extraction: safe relative regular
files/directories only, no links/traversal (archive-verification.json and
*.listing.json). Python3.9 lacks tar's filter keyword; the first extraction
stopped before unpacking, then used already validated regular-only members.
The harness came from the verified cand3 archive; the independent bodyOverlap
and sweptOverlap oracle bodies were retained.

## A1 — fresh BASE and frozen envelope

Both traffic hashes match attached BASE; every named runner was hashed.
Only sidecar.mjs differs (recovery observer), so attached base1 was not
admitted as rep1. One fresh full BASE run began at T+2 in own detached OUT/base,
two workers, sidecar on, explicit OUT/INPUT and pinned CD10_GIT_BASE:
`dl 1800 python3 tools/qa/trjam/run_piece.py run base1 --root "$OUT/base" --revision d156b2031efdfe7d00693f38be6599e83f59fa9c --kind full --workers 2`.
It completed66/66 jobs, zero runner failures,54 harness/36 headline.
No completed runner cell was rerun. Source/observer manifests are in ev/base1.

All138 shared metric units equal the attached repetition. Every envelope
is0, using max(attached envelope,|fresh rep1−attached rep1|), without added
tolerance. The envelope was committed before any candidate result.
BASE P k=0/12. The8/12 combined-package deploy gate was never relaxed.

## Frozen gates

A4:b14 max<900 s in both tiers, episodes>120≤BASE, no sampled headline area worse.
A5:k≥8/12, no BASE max<120 newly≥120, every tier's27-bubble episode sum and
every minutes×tier×seed three-area headline sum≤BASE+envelope. No floor exception.
Tier speed≥BASE−env; stopped>10 share≤BASE+env. Headline three-seed mean lock
max≤1.10×BASE; unchanged D comparator; ĐBP T3 seed3 not worse. Dormant cells:
raw-scalar identity; zero new observer events and walker overlap0. CPU:six
interleaved T1 seed1 pairs after A5, median update≤+5%. A7:functional only,
serial gpulock, requires A4 pass. No full repository suite.
PARTIAL needs all these gates plus b14<900 both tiers, k>BASE k and lower P
maxima sum; this candidate is ineligible.

## A2 diagnosis

diag-e411.json existed and the diagnosis was committed before runtime edits.
OUT/exit_diag.mjs uses50 ms replay, every5 s through600 s in T1/T3 b14 and
the e217/e487 bubbles. Final evidence:8903 e411 rows,2858 blocked-next rows,
170 direction/turn/static-filtered short-storage census combinations
(bike/car×rb4/6/8, both tiers). Each e411 row records s/hold/stationary/next,
chain ref/L/lane/end-node box membership, exitRoom, release, final-ref pending
bodies, d_box and read-only capacityReplan result with RNG restored.

Completeness refinement at T+36–39: finalLat is taken from the full cloned
movement profile, and the census final need from release+body even when
exitRoom returns early on an occupied middle element. The earlier164 count
becomes170. Original target diagnosis was before runtime; complete census
finalization after T+25 is a recorded timing deviation. exit-class-summary.json
also records3915 H-short/808 H-res rows,64 reservation rows observed accepting
later on the same route,215 healthy accepts and3965 unplanned-next rows;
no valid-next H-route sample was observed. No candidate number or runtime was rerun/retuned.

Historical setup() currently makes505 nodes/688 edges: e409→658→ref618 maps
by identical coordinates/lengths. The admitted replay uses the unchanged frozen
runner's road-net construction:507 nodes/690 edges and original IDs.
**H-short confirmed:** e411 L120.27609252929688→660 L20.954496383666992,
chain[1320,1268,622], final L9.682467460632324. Empty free=L, no tail/pending,
but BASE need11.34597396850586. Some bands have d_box+body≤L; other bands stay
inside the box through the endpoint, giving need≥13.282467460632324>L.
Those must remain unusable. BASE tick4000 pins10 T1 exitFull vehicles,
including bikes191/199 in unusable bands. Null routes and occupied/reserved
cases are logged separately; no route/chain change was made for them.

**F2 not admitted:** e217/e487 are one-way, zero legal U-turn samples.
e217:16 observed vehicles (14 ordinary chooseNext,2 initial spawn);
e487:10, all ordinary chooseNext. The earlier draft's all-spawn label was
corrected by bounded origin labels before finalization. e217's forward out
fails nodeIn; reverse/other outs fail dirOK and directionAllowed. e487 has
no chosen legal onward candidate: ref228 fails nodeIn, ref976 has
cos=-0.83684 below the -0.8 turn cutoff, and reverse975 is forbidden.
All these branches have height difference0; dirOK and directionAllowed agree. Reverse
exitRoom can report physical space without authorizing a U-turn.
e217 has150 cutoff-blocked samples and max sampled age600 s; the cutoff/90 s
delay is secondary to its direction prohibition. Two-way e378:23 vehicles,
max sampled age19.8 s, zero cutoff-blocked samples; BASE exitFull20 s replans
already turn them back. F2 would not repair the permanent one-way sinks.
T3 b14 has one-way blocked bike286 on e217 at t0, an independent whole-bubble
900 s counterexample to treating e411 capacity alone as sufficient.

Diagnostic limits: d_box is sampled at0.01 m plus the exact endpoint; runtime
attempt used analytic segment/disc intersections. The first observer recorded
Error.stack with a huge data URL per choice and exhausted its heap before
admitted output; bounded origin labels fixed the observer, without runtime edits.

## A3 — single narrow F1 attempt and tests

Only FINAL elements with heuristic need>L and free===L/no tail/no in-band
pending body entered F1. Existing offset vertices and routeFor's box margin
gave the last geometric box intersection; need'=max(body,d_box+body).
The ref+lane+type cache validated band and origin box. Need'>L stayed blocked
and counted unusable. Counters:exitRoom.stats={hits,granted,unusable}.
Middle elements, normal need≤L, lateral filtering/pending subtraction, return
shape, route/chain, body guards and controller return keys were unchanged.

Tests reconstructed BASE by splicing only exitRoom and the replan carve from
.txt snippets into CURRENT sources, preserving TRJAMW's other functions.
Missing/duplicate anchors fail; no whole-file BASE copy was committed.
Exact BASE red:7 tests,3 pass/4 AssertionError failures,0 skip/timeout
(a2-red-base-corrected.log). Both real b14 progress cases and two synthetic
feature assertions are red. An initial fixture accidentally reused a prepared
controller; trafficContext was cleared before the admitted red run.

Candidate plain/preload:7 tests,5 pass/2 fail,0 skip/timeout.
Synthetic positive/unusable/body/pending checks pass;18 synthetic
census-negative cases deep-equal carved BASE; missing anchors fail closed.
900 s dormancy:18,000 per-tick state hashes and RNG counts equal,0 F1.
The complete network census-negative matrix was not certified after rejection.
Both real b14 progress assertions remain FAIL. Initial grant instrumentation
had an unbraced else and also recorded unusable calls; only the corrected
plain/preload runs below are admitted. No runtime change accompanied that fix.

| Tier | Pinned tick4000 | Reached660 alive by10000 | F1 hits/granted/unusable | Granted vehicles | Swept pair-steps | Rear-in-box >10 s samples |
| --- | ---: | ---: | --- | ---: | ---: | ---: |
|T1|9|0|38175/12371/25804|10|18604|9150|
|T3|13|0|57213/26940/30273|13|17541|17139|

The swept oracle checks each50 ms interval at8 subdivisions against every
vehicle within40 m of each granted vehicle. Counts are pair-steps, not unique
events. The progress assertion fails first; collected nonzero oracle scalars
also preclude the absolute-zero claim. Local counters are not full-matrix totals.

## A4 — sealed probe FAIL and restoration

Sealed runtime6b85367ef; unchanged port.py/run_piece.py, sidecar on:
`dl 1800 python3 tools/qa/trjam/run_piece.py run cand1 --revision 6b85367ef --kind harness --cells '1,14;3,14' --workers 2`
and `--kind headline --cells '15,1,1;15,3,3' --workers 1`.
Both batches completed without runner failure; no completed cell reran.

| Tier | BASE b14 max s | F1 max s | BASE episodes>120 | F1 episodes>120 |
| --- | ---: | ---: | ---: | ---: |
|T1|1797.15|1795.85|85|78|
|T3|1799.95|1799.95|226|355|

Both maxima exceed900 s; T3 episodes+129 (+57.08%). All6 sampled headline
lock maxima/episode counts equal BASE. Analyzer:2 harness/6 headline,
1 gateWorse(T3 b14 episodes),0 DMeanFailures; this limited sample is not a full
three-seed D certificate. Frozen-observer safety shows no new event in these
cells; it does not override the strict local oracle failure.
No retune or second runtime attempt. Export, runtime restore and feature-test
removal followed. HEAD contains exact BASE traffic, with no improvement claim.

## A5 — full candidate NOT ADMITTED

No full candidate floor/flow, new-bubble, k/sum, D, ĐBP, walker or
zero-activation identity certificate. No F2-active exception applies: this was
already F1 only. Candidate CPU pairs and A7 paired GPU/diag/shots:NOT RUN,
because prerequisite gates failed. No renderer/tier/GPU/FPS certificate claimed.
All BASE rows and measured probe rows follow; '—' means unmeasured, not zero.

| Tier | Bubble | BASE max s | BASE >120 episodes | F1 probe max s | F1 probe episodes |
| --- | ---: | ---: | ---: | ---: | ---: |
|T1|0|1717.50|242|—|—|
|T1|1|1772.80|472|—|—|
|T1|2|9.95|0|—|—|
|T1|3|10.95|0|—|—|
|T1|4|49.45|0|—|—|
|T1|5|6.75|0|—|—|
|T1|6|49.15|0|—|—|
|T1|7|46.35|0|—|—|
|T1|8|64.35|0|—|—|
|T1|9|20.95|0|—|—|
|T1|10|1234.20|94|—|—|
|T1|11|9.05|0|—|—|
|T1|12|18.90|0|—|—|
|T1|13|49.35|0|—|—|
|T1|14|1797.15|85|1795.85|78|
|T1|15|22.25|0|—|—|
|T1|16|4.95|0|—|—|
|T1|17|77.65|0|—|—|
|T1|18|14.00|0|—|—|
|T1|19|10.65|0|—|—|
|T1|20|42.65|0|—|—|
|T1|21|90.85|0|—|—|
|T1|22|1753.40|28|—|—|
|T1|23|145.05|2|—|—|
|T1|24|52.65|0|—|—|
|T1|25|1145.35|40|—|—|
|T1|26|50.15|0|—|—|
|T3|0|1266.80|580|—|—|
|T3|1|1753.35|1021|—|—|
|T3|2|44.75|0|—|—|
|T3|3|20.65|0|—|—|
|T3|4|145.85|416|—|—|
|T3|5|6.35|0|—|—|
|T3|6|120.25|1|—|—|
|T3|7|1096.05|143|—|—|
|T3|8|59.85|0|—|—|
|T3|9|1788.20|329|—|—|
|T3|10|237.55|27|—|—|
|T3|11|1361.85|35|—|—|
|T3|12|51.55|0|—|—|
|T3|13|83.55|0|—|—|
|T3|14|1799.95|226|1799.95|355|
|T3|15|45.75|0|—|—|
|T3|16|6.15|0|—|—|
|T3|17|80.45|0|—|—|
|T3|18|12.50|0|—|—|
|T3|19|1087.35|560|—|—|
|T3|20|45.75|0|—|—|
|T3|21|91.60|0|—|—|
|T3|22|1789.00|40|—|—|
|T3|23|145.05|4|—|—|
|T3|24|145.15|18|—|—|
|T3|25|1707.75|169|—|—|
|T3|26|1733.00|107|—|—|

| Unit | BASE | Envelope | Full candidate |
| --- | ---: | ---: | --- |
|harness/T1/episodes|963|0|Not run|
|harness/T1/meanSpeed|4.289989278645445|0.0|Not run|
|harness/T1/stoppedShare|0.1873169606944732|0.0|Not run|
|harness/T3/episodes|3676|0|Not run|
|harness/T3/meanSpeed|3.808776697862619|0.0|Not run|
|harness/T3/stoppedShare|0.2656853582892945|0.0|Not run|
|headline/15/T1/s1/episodes|0|0|Not run|
|headline/15/T1/s2/episodes|0|0|Not run|
|headline/15/T1/s3/episodes|55|0|Not run|
|headline/15/T3/s1/episodes|0|0|Not run|
|headline/15/T3/s2/episodes|0|0|Not run|
|headline/15/T3/s3/episodes|0|0|Not run|
|headline/30/T1/s1/episodes|0|0|Not run|
|headline/30/T1/s2/episodes|0|0|Not run|
|headline/30/T1/s3/episodes|63|0|Not run|
|headline/30/T3/s1/episodes|0|0|Not run|
|headline/30/T3/s2/episodes|0|0|Not run|
|headline/30/T3/s3/episodes|0|0|Not run|

| Minutes | Tier | Seed | Area | BASE max s | BASE >120 episodes | F1 probe max s / episodes |
| ---: | --- | ---: | --- | ---: | ---: | --- |
|15|T1|1|Centre|52.65|0|52.65 / 0|
|15|T1|1|ĐBP|60.05|0|60.05 / 0|
|15|T1|1|Cầu Đất|60.45|0|60.45 / 0|
|15|T1|2|Centre|54.60|0|—|
|15|T1|2|ĐBP|64.10|0|—|
|15|T1|2|Cầu Đất|58.90|0|—|
|15|T1|3|Centre|807.20|55|—|
|15|T1|3|ĐBP|62.50|0|—|
|15|T1|3|Cầu Đất|59.70|0|—|
|15|T3|1|Centre|58.20|0|—|
|15|T3|1|ĐBP|61.30|0|—|
|15|T3|1|Cầu Đất|70.50|0|—|
|15|T3|2|Centre|61.95|0|—|
|15|T3|2|ĐBP|65.40|0|—|
|15|T3|2|Cầu Đất|71.15|0|—|
|15|T3|3|Centre|56.85|0|56.85 / 0|
|15|T3|3|ĐBP|64.10|0|64.10 / 0|
|15|T3|3|Cầu Đất|96.15|0|96.15 / 0|
|30|T1|1|Centre|52.65|0|—|
|30|T1|1|ĐBP|61.40|0|—|
|30|T1|1|Cầu Đất|64.25|0|—|
|30|T1|2|Centre|56.20|0|—|
|30|T1|2|ĐBP|64.10|0|—|
|30|T1|2|Cầu Đất|58.90|0|—|
|30|T1|3|Centre|1707.20|63|—|
|30|T1|3|ĐBP|62.50|0|—|
|30|T1|3|Cầu Đất|64.60|0|—|
|30|T3|1|Centre|59.70|0|—|
|30|T3|1|ĐBP|61.30|0|—|
|30|T3|1|Cầu Đất|115.60|0|—|
|30|T3|2|Centre|61.95|0|—|
|30|T3|2|ĐBP|65.40|0|—|
|30|T3|2|Cầu Đất|71.15|0|—|
|30|T3|3|Centre|58.60|0|—|
|30|T3|3|ĐBP|65.85|0|—|
|30|T3|3|Cầu Đất|96.15|0|—|

## A6 — delivered-tree regressions

Traffic suite on exact BASE/restored final,1500 s deadline each:
`node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/traffic_*.test.mjs`.
Both:141 tests,123 pass,1 identical inherited CD12Rc stripe/pole/stop hash
failure,11 skip,6 TODO. Complete failure payloads equal after path/ms
normalization (traffic-comparison.json). No new traffic failure.
Initial attempts had a missing own TMPDIR; logs remain *-missing-tmp.log.
After creating the directory, both complete suites reran for admitted results.

Candidate selector returned FULL:the exitRoom snippet was read by51 tests
(>40). SELECTOR_FULL_SKIPPED:full suite forbidden. Those rejected files were
removed before delivered-tree selection. Candidate-wide fallback was not
executed after rejection; its required feature tests and traffic regressions
were run separately. Final diff is only this report:37/1754,full=no.
Attached/global primer SHA-256 both:
`b787c706c256b349470c836de819baa09b98d29c7464513dee1170555298c01a`.
Every selector invocation has a5400 s outer deadline, including JSON.
Required global run:
`node "$OUT/deadline.mjs" 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d156b2031efdfe7d00693f38be6599e83f59fa9c --run --no-cache --concurrency 1`.

~~~text
TEST_SELECT_INFO base=d156b2031efdfe7d00693f38be6599e83f59fa9c changed=1 selected=37/1754 full=no graph_ms=1634 parsed=5088 reparsed=5088
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (`8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
TEST_SELECT pass=611 fail=5 files=36 ms=495685 skip=1
~~~

All5 final failure payloads reproduce on pinned BASE;0 new/unmatched failures.
BASE same-file replay:TEST_SELECT pass=57 fail=5 files=3 ms=231175.
It acquired a shared slot after447.388 s; waiting is not a rejection reason.

| Failed location | BASE comparison |
| --- | --- |
|tests/pages/build_pages.test.mjs:175:1|Identical|
|tests/pages/build_pages.test.mjs:449:1|Identical|
|tests/pages/rg4e_ui_text.test.mjs:26:1|Identical|
|tests/tools/tsport_test_select.test.mjs:136:1|Identical|
|tests/tools/tsport_test_select.test.mjs:157:1|Identical|

Two Pages failures are inherited source-text findings; RG4e is a stale
residual snapshot. The two semaphore tests are base/env:the own TMPDIR is
under jobs-out/TRJAME, so jobIdOf finds TRJAME where their fixture expects
a jobless path/inner CRIT1. No assertion, manifest or text gate was edited.
selector-failure-comparison.json retains normalized complete-payload hashes.

The supplied Darwin watchdog skip is base/env, for Linux CI. Slot waiting is
not a rejection reason. Existing selected browser consumers, if any, run
headless via their existing launcher/gpulock; no new browser test/A7 claim.
The full repository suite was never run.

Own deadline/process guards require fresh live ancestry to the recorded
command root and cwd in this worktree/OUT before each signal. Group signals
are converted to individually checked PIDs. No name/port/base-SHA/command-line
targeting, shared lease/port clearing or foreign temporary deletion.
Signal requests and final ownership audit are retained under OUT.
All BASE replay commands ended before removing the own detached worktree;
base-worktree-cleanup.json records its clean status, no live cwd and the
two dependency symlinks created by this job. No shared dependency was deleted.

## A8 — scope, exports and decision

Final changed+untracked set is inside WRITE_SET; only this report remains.
Both traffic files are byte-identical to BASE(runtime-restoration.json).
Candidate carve:only exitRoom body, one following helper and stats line;
traffic.js never edited. createJunctionControl export and return keys match.
The rejected candidate supplied exitRoom.stats; restored HEAD lacks that
feature Provides. Incidental:none.

`cand-runtime.patch`:SHA-256 `564b7c7be6db4fee4e5b309c34394774a98242509cabe4071c46a223171a401e`, 3831 bytes.

`cand-tests.tar`:SHA-256 `5d0f1e6b188809fc2939c2cfa4a640e9b03c6aa569c6eb22ad7a84a07e1c3e06`, 30720 bytes.


Exports preserve rejected runtime/tests, with only carved BASE snippets,
below2 MB. Candidate commits remain on this branch. No improvement merge.

## TRJAME (2026-11-14)

An impossible heuristic can coexist with insufficient geometric clearance in
another lateral band of the same final edge. Validate cached band/origin,
retain unusable rejection and measure actual body progress after a grant.
An independent one-way next.blocked sink alive at t0 can keep the whole-bubble
maximum near1800 s even if some e411 traffic improves. Physical return space
does not authorize a U-turn. These F1/F2 carves did not solve the combined
roots; a future route/data/play-boundary task needs separate authority and
the same floor/safety gates.

OUT/self_review.md lists PASS/FAIL, commands and evidence. Required A2/A4
FAILs and unverified later gates prohibit GO/PARTIAL.

MERGE_ADVICE: HOLD

TRJAME_DECIDED: REVERTED

STATUS: NO-GO: A2 b14 progress/swept gates and A4 maxima/episodes fail; runtime reverted
