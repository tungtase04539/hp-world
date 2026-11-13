# TRJAM — dormant gridlock resolver

Started 2026-11-14 00:30 ICT (2026-11-13 17:30 UTC).
BASE: `2d17603bd4b81b83f7f41777b71cb845db30990b`, branch `mac/TRJAM`.
Port reference: `194f5a7b33163f27693f21fbf68795b3a9a66194`.
No push, deployment, installations, paid APIs or child agents.

Attachment archive SHA-256: `91a010d1bd8ca2c486007ee82de7faf485a89cc9c03864b2b960c71a68e7cad2`.
All 1,870 archive entries are regular files/directories with safe relative paths;
all 1,770 SHA256SUMS entries verified. External evidence: `jobs-out/TRJAM/`.

The binding task overrides the older CD12R mechanism selection and worker limit.
KNOWLEDGE.md is read-only for this task; the required lesson will be recorded here.
TRSIG and TRSIGFU are present in the pinned base; exact commits are being recorded.

Acceptance metrics frozen before candidate probes: every zero-activation cell must
match BASE raw scalars; no harness bubble over 900 s; summed >120 s episodes per
tier at most 50% of BASE; no new >120 s bubble; tier mean speed and stopped share
must not worsen. Headline area/tier/duration three-seed mean lock maximum is at
most 1.10 times BASE, no new >120 s episodes, unchanged CD10 D comparator passes,
ĐBP T3 seed 3 does not worsen and headline retire count is zero. Safety has zero
new frozen-observer events in every cell. Old per-seed floor is reported separately
and needs an owner decision if it fails. Six interleaved T1 seed-1 CPU pairs must
have median update overhead at most 5%. GPU checks are functional only.

A0: 18/18 pinned-base REQUIRES checks pass (`requires.json`). TRSIG merge
`f90f58ced`, TRSIGFU merge `d549e4756` are ancestors of BASE.

A1: PASS at T+4 min. Historical detached-reference harness T3 b25 is exactly
1705.95 s / 185 episodes / 69,625 cycle samples. Headline 15m/T1/seed1 is exactly
40.10 / 64.95 / 71.20 s. Both scalar proof and commands are in `port-proof.json`
and `port-{harness,headline}.log`. The original runner modules remain unchanged.
The port redirects pathlib `/work` construction and TemporaryDirectory paths,
uses job-local environment paths, and resolves the detached worktree GIT_DIR.
The first sidecar launch failed before starting a simulation because of a Python
Path factory lookup; the error logs are retained and the adapter was fixed.
Both BASE batches then completed all 66 jobs (54 harness + 12 headline jobs).

Sidecar non-interference: original harness cell data and headline diagnostics
are identical with/without sidecar on the two required historical cells. All
headline simulation scalars match; wallS and fleet.ms are timing measurements
and naturally differ. See `sidecar-noninterference.json`.

A2: exact BASE fails the first new regression by AssertionError:
`TRJAM cycle still stuck 507.6 s` after 600 simulated seconds. No syntax error,
skip or timeout. `a2-red-base.log` retains the evidence. Corrected dormancy
fixture compares independently constructed BASE/candidate controllers: 18,000
per-tick hashes and RNG counters over 900 s pass. Nine policy tests pass.
Final A2: 13/13 pass, zero skips/failures, both plain Node and register preload
(`a2-final-plain.log`, `a2-final-preload.log`). The first test pins the committed
cycle at 200 s, before T_G, then measures those same bodies through 600 s; it
remains red by the same 507.6 s assertion on exact BASE. Independent jams in the
bubble remain subject to A3/A4. The positive G3 oracle tests both a clear swept
path and an intruding body every 50 ms; a separate test covers safe committed
replan before the first physical conflict and retained ownership after entry.

The initial sidecar loader observed only harness traffic.js, while the frozen
headline runner imports a temporary traffic_instr.mjs. This was found before
candidate sealing and fixed. Completed BASE headline raw/diagnostic outputs
remain untouched; their missing optional speed samples are not fabricated.
Sidecars moved into a sibling sidecar/ tree because the unchanged analyzer reads
every harness *.json.gz as raw data. Relocation hashes and initial errors remain
in external evidence; no completed BASE cell was rerun.

Incidental: add the sole `gridlock` API registry row to
`tools/qa/cd12r/a/controller-contract.json` (one data line, no assertion logic),
per the task's census/registry exception.

SELECTOR_FULL_SKIPPED: the selector requests FULL because the new baseline fixture
is read by 46 tests (>40 shared-helper limit). The task forbids the full suite.
`select_scope.mjs` uses the unchanged selector's reach/mode/stem functions to
compute each changed file's dependency set, then adds all A5 traffic tests.
The resulting 619-file union will be run through the unchanged selector CLI.
A3–A7 remain pending; no candidate is accepted.

Owner questions to document: visible retirement (`RETIRE_IN_VIEW`) and the old
per-seed floor versus three-seed mean plus dormancy identity.

STATUS: NO-GO: in progress
