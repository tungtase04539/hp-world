NX67 / NXPd: release vehicle movement effects only while still owned

Dispatch BASE_SHA: ecdbef7d36c5d8f77ef90c174ec63075f58a217f.
The initial mac/NXPd worktree was clean. Verification ran on darwin arm64 with
Node v24.22.2. OUT is /Users/macstudio/hp-world-work/jobs-out/NXPd; INPUT is
OUT/input/NXPd-in. The input archive was listed and checked for relative regular
files/directories before extraction; check-inputs passed for all 13 staged files.
No evidence archive was extracted. CLAUDE.md, relevant G5e/G9r KNOWLEDGE.md
entries, facts.json and handbook-excerpt.md were read. Although dispatch differs
from facts source a4e24dac265285d2ceb3507b4b8fc94fd50a1465 and approach source
644e388b3f4bf1904f9191feb35c60cfccfa2ab4, both cited current source hashes match
the supplied facts. baseline.json records the immutable base and source hashes.

The defect was unconditional accel/speed writes in applyEffects and restore.
An external owner could set accel=9, speed=20 and replace v2onBump, then lose its
scalars on the next positive-distance update or selection release. The lease now
stores originals plus wroteAccel/wroteSpeed. Each scalar can be written or
restored only before its first write or while its current value equals the last
value written by this lease. A mismatch suspends that scalar independently;
matching the saved last-written value resumes ownership. Explicit same-object
reselection releases the old lease and captures a fresh baseline. Hook forwarding,
hook-slot ownership and activeHook identity guards retain their existing logic.

Only three allocated files change: js/v2/vehicle_state.js,
tests/v2/nx67_vehicle_effect_lease.test.mjs and this report. There is one existing
production file changed, no new production helper and no fixture assets.
preservation_audit.json verifies byte-identical prediction/snapshot, observer,
hook guards, reconcile/revision/scheduling, flush/update/dismount/mutation/dispose
and export blocks, plus all three existing focused test files. Fuel/repair
authority, running rules, adapters, scenes, integration and owner decisions stay
under their existing authorities.

The regression uses real createVehicleState, createSoloFleet, local store/wallet
and loadFleetTables. Its harness is copied from G5e rather than importing a test;
it imports only repository inputs. Before production edits, its final 28 cases
ran on unchanged dispatch production: 16 passed and 12 failed, exit 1. Named
assertions “NX67 accel takeover survives positive-distance update” and the speed
counterpart observed 3.2 versus 9 and 11.11 versus 20. base_fail.txt records the
exact command and exit; red_witness.json verifies unchanged production and pins
the test bytes. The same test passes 28/28, exit 0, in green_regression.txt.
The first draft had an incorrect positive debit expectation; that expectation
was corrected and the final test rerun red before the production edit. Its raw
initial log remains in base_fail_initial.txt.

The new cases cover accel-only, speed-only and joint takeover with an external
hook; update/changed/reconcile; direct dismount/dispose restoration; selection
switch; explicit fresh same-object lease; repeated disposal; nested weak-value
save/restore and independent resumption; conditions 0/9/10/29/30/100 with full or
zero fuel; exact originals on release; callback receiver/all arguments; and
inert released hooks. The real G9 dismount case accepts .25 km and one bump once,
keeps use amount zero, stores its receipt, advances revision/odometer/wear/fuel,
and makes repeat flush a noop. Refilling delegates the debit to G9 once. The
post-dispose case retains records and exact retry request while preventing queued
autonomous sends and later onChange. Owned-ID rentals/job-provided selections
remain excluded.

Verification commands used INPUT/deadline.mjs and pipefail/tee logs with true
exits. The regression deadline was 180 seconds; the unchanged focused command
used 300 seconds and these exact files: tests/v2/g5e_state.test.mjs,
tests/v2/g5e_running.test.mjs and tests/v2/g9r_parity.test.mjs. Both base and
candidate focused runs pass 15/15, exit 0, including the retained existing
commit-then-response-loss/retry check and 38 real online/solo parity steps.
Evidence: base_focused.txt and focused.txt.

The staged selector JSON ran before selection, deadline 120 seconds, with
--base BASE_SHA --json: exit 0, full=false, no top-level reason, 174/1294 files.
The host-path selector has the same pinned bytes as the staged selector; its
JSON was also inspected before its run. Its first JSON requested a full fallback
after failing to resolve the base; that invocation was stopped without executing
tests. Pinning --root to this worktree resolved the lookup. Both final JSONs use the same three changed paths
and selected file set. No full suite or full fallback was run. Raw commands,
JSON and exits are in selection.*, selection_audit.json, host_selection.* and
selector_sources.json. Both selected runs used a deadline of 1800 seconds.

Staged selector, exit 1 (selected_run.txt):
TEST_SELECT pass=2430 fail=18 files=174 ms=737503 skip=11

Host-path selector, exit 1 (host_selected_run.txt):
TEST_SELECT pass=2430 fail=18 files=174 ms=547236 skip=11

There are no new unexplained deliverable failures. Every failing selected name
has clean-base evidence in failure_comparison.json and selected_failures.json.
The 7 failing files were rerun against exact dispatch contents: production
was restored to its immutable bytes, the two candidate-only files temporarily
saved outside the repository, and git status --porcelain verified empty. A
finally block restored all three candidate files and verified their hashes.
The completed comparison has exit 1 because it reproduces inherited failures;
base_probe_summary.json and base_selected_failures.txt retain commands/exits.

| Inherited failure group | Classification and same-base evidence |
| --- | --- |
| E10 every pinned Git, host or box input declares its environment contract | base/inherited: the same tests/npc5/nk1b.test.mjs host-path census entry. |
| SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base | base/inherited: the same js/jobs4/port/crane.js pinned digest mismatch. |
| G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity; viewport children | base/inherited flaky: flag-off snapshot equality varies on clean base too. Across the retained base runs all selected failing viewport names recur. base_cups_repeat.txt also records a 93/93 passing base rerun; no stable DOM parity claim is made. |
| I1e smoke timeout cleans a real detached grandchild before returning | base/env: identical ENOENT scanning Linux /proc on this Mac. |
| All eight NX76 cases in nx76_phone_fixture_ownership.test.mjs | base/env: identical NX08 session startup code 1; that fixture invokes /opt/box/game-shot.mjs, a Linux fixture path. Exact eight names and shared setup failure are retained in the comparison. |
| Two build_pages cases and one glb_parts HEAD-plan case | base/inherited: identical source-context refusals in unchanged code prevent the expected build results. The deployment guard test uses its stub/dry-run path; this job performs no publication. |

All 18 original failing names are listed verbatim with evidence in
failure_comparison.json. Any additional host-run viewport variation is also
classified there. The complete base comparison also observed a base-only GLB
temporary-repository fixture failure and a different flaky viewport subset;
base_only_outcomes.json records exact names and all group counts. The initial base evidence helper refused a process lookup;
its finally block restored the candidate. The lookup was corrected to use the
explicit owned runner PID and the complete comparison rerun. The initial raw
attempt and cleanup evidence remain available rather than being discarded.

The unchanged Linux I1e fixture left detached dummy children after its /proc
failure. Bounded cleanup stopped only this job's identified fixture descendants
after PID/start/command identity checks. selected_i1e_cleanup.json,
base_i1e_cleanup.json, base_probe_initial_cleanup.json and host_i1e_cleanup.json
record that cleanup. The final scoped process check found no remaining job-owned I1e fixture processes (cleanup_final.json). Test evidence and selector caches are retained only under OUT.

The runtime brand scan passes with zero hits, 77 validated allowed entries and
zero stale entries (brand.txt). The final contract checker passes all ten
REQUIRES, both Provides patterns, the exact write allowlist and changed-code
brand scans (contracts.txt). Final prose candidates: [] (no unexplained brand content).
REQUIRES_LOG G5eFUF and G9r are host admission/precheck gates; the staged checker
explicitly delegates them to the host, and no host-log evidence is fabricated.
Final diff/stat/status and report parity evidence are in final_checks.txt;
OUT/self_review.md maps every acceptance item to commands, exits and evidence.

This is CPU/controller outcome evidence. The selected tests include existing
DOM-only checks, but this job makes no renderer, browser, GPU or performance
certification and runs no stock diagnostic. Native dependencies were used
without downloads or installs. Completed code and reports are committed only on
mac/NXPd; final commit metadata is in OUT/commit.txt.

Append-ready lessons: track scalar ownership independently from hook identity;
preserve the lease's last-written value across a mismatch so nested owners can
restore it and resume the original lease; explicit reselection intentionally
starts a new lease. Capture a behavioral red on the real fleet harness before
editing the controller. Compare Mac fixture failures with a clean dispatch tree
and keep native, bounded ownership cleanup separate from production code.

STATUS: GO
