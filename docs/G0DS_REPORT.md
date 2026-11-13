# G0ds report

BASE: `079a7d6b7b106f66647e370bc1d227f7f7a529a4` (pinned dispatch base; no local noibo ref used).
HEAD, implementation commit: `d2eb2d62d61b60e4f351c77cd20d98d19c16b09a` on `mac/G0ds`.
The final report-only commit is recorded in `/Users/macstudio/hp-world-work/jobs-out/G0ds/HEAD.txt` after committing
this report, avoiding a self-referential commit hash. Native macOS arm64, Node 24.22.2.

## Deliverable

Five additions only: `js/shared/v2/zones.js`, `content/v2/zones_ext.json`,
`tests/v2/g0ds_zones.test.mjs`, `docs/v2/G0DS_ZONES.md`, and this report.
The pure gameplay vocabulary exports frozen `CORE_ZONES`, `RING_KEYS`,
`extZones`, `zoneKey`, `zoneIdForKey`, `validZoneId`, `validZoneKey`,
`validStopId`, `validPlaceZone`, and `lotZoneFor`. It imports only econ,
validates the entire extension envelope before filtering, and returns frozen
copies without freezing input. Flag-off returns an empty extension list.

The sole data row is DS/ds, named Đồ Sơn in vi/en, flag doson, subzones
ds_corridor/ds_town/ds_coast/ds_hon_dau, lotZone:null and pos:null. DS stops
require an explicitly supplied enabled extension; ring stop keys require
ring:true. The existing lot ID pattern still rejects lot.ds.x.

[API, data rules and UNAPPLIED post-freeze hunk list](v2/G0DS_ZONES.md) cover
M2c/G15R, rep-panel flag filtering before a places append, stop IDs, M1 seeds,
event/NPC/demand/server area checks and forward migrations. This is separate
from R1h's runtime play-area registry `js/zones.js` / `hp.zone/1`.

## Acceptance A0–A5

All commands ran with the owned `deadline.mjs` timebox; no full suite ran.

| Gate | Result / exits | Evidence in /Users/macstudio/hp-world-work/jobs-out/G0ds |
| --- | --- | --- |
| A0 | PASS; 10/10 pinned-source REQUIRES/REQUIRES_NOT; guidance read | requires.json, admission.json, session.json |
| A1 | PASS; grep exit 0, 42 reviewed hits, no outside edit needed | census.txt, census_review.md |
| A2 | PASS; BASE exit 1 with the required assertion; final 15/15, 0 skips, exit 0; preload 15/15 | base_red.tap, base_red_initial.tap, final.tap, preload_new.log |
| A3 | PASS; five A rows only, same map blob, importer grep exit 1 (none) | flagoff.txt, scope.json |
| A4 prescribed packs | PASS; v2 34/34 and census/brand tests 16/16, 0 skips; all exits 0 | v2_regression.log, census_regression.log, regression_exits.json |
| A4 text checks | PASS; content CI, JS CI and brand grep exits 0; existing policy findings preserved | i18n_content.log, i18n_js.log, brand.log |
| A4 selector | PASS coverage; full=false, 687 selected files covered through bounded continuations; inherited failures classified below | selection.json, test_select_run.log, test_select_resume.log, test_select_suffix.log, resume_suffix_selection.json |
| A5 | PASS; five authorized additions, no untracked deliverable, 8/8 Provides, clean whitespace | scope.json, diff_stat.txt, final_scope.log |

A1's 42 hits are the substring zones.js inside existing zones.json references,
not imports of the new module or DS stop rows. The original map blob and current
map blob both equal `6c9721f6a6aec19dde93b2d2b669354a63f6c8d0`. No existing runtime source imports
the module or table; existing runtime bytes remain unchanged.

Content CI reports 340 files / 167 existing findings / OK. JS CI exits 0 while
retaining its 9071 existing strict findings; the new module has no Vietnamese
literal or UI text output. Brand grep has 0 hits and 0 stale allowances.

## Selected regression execution

The MAC_ATTACH selector used the pinned base with --json/--run --no-cache,
choosing 687/1657 files, full=false. The initial 1800-second run completed root/net
(80 files), v2 (309), pages (8), and other (38), then timed out in server (exit 124).
The first bounded continuation repeated the selected server group and reached
file 185 before its 1800-second limit (exit 124). The serial checkpoint proves
184 completed server files; the final continuation repeated the interrupted
file and finished all remaining 68. Coverage is 435 + 184 + 68 = 687 selected
files, with no expansion to the full suite. The selector implementation's own
runTests emitted the following actual final-continuation line:

`TEST_SELECT pass=550 fail=0 files=68 ms=498729 skip=3`

The initial four completed groups recorded 5868 passes, 33 inherited failures
and 15 existing skips. The interrupted server prefix recorded five inherited
failures and four clean-source admission failures. NX111/NX112 require tracked
source bytes to equal HEAD; NX112 explicitly rejected the two staged source/data
paths before the implementation commit. After that local commit, the entire
NX112 file passes 6/6 and both NX111 files pass 4/4, with 0 skips. No existing
assertion or production consumer was changed to satisfy their admission rule.
The final report commit follows completion of all selected coverage.

| base/env file or group | Reproduced cause / evidence |
| --- | --- |
| fix2fu_watchdog | Missing Linux /proc; base_fix2fu_watchdog.log |
| nx86_mackit_negative_fixture | Linux prctl unavailable; base_nx86.log |
| fixtures/nxjc/rendered | Shared Apple GPU lease timeout before browser launch; base_nxjc_rendered.log |
| g17b_cups_tab_dom | Identical SVG use snapshot bounds instability at line 164; fixed base repeats 1/0/1 and exact matching 390-night/1280-day failures; base_g17b_dom_repeat_3.log |
| i1e_activation | Missing /proc; base_i1e_smoke.log |
| nx07_migration_scope / nx75_migration_fixture_lifetime | Supervisor explicitly requires Linux /proc and prctl; base_nx07_scope.log, base_nx75.log |
| nx76_phone_fixture_ownership | Missing /opt/box/game-shot.mjs; base_nx76.log |
| pages/build_pages / pages/glb_parts | Existing publication source-text findings against the unchanged pinned HEAD; base_build_pages.log, base_glb_parts.log |
| pages/nx83_release_fixture_lifetime | Same event-barrier/input-lifetime failure status and issues; base_nx83.log |
| server/i1a_economy / server/i1e_internal | Existing /work and /proc fixture requirements; base_i1a_economy.log, base_i1e_internal.log |
| server/nx140_gateway_seq_fuzz | Same child-rss-ceiling case/fault counts/exit and handler assertions; base_nx140.log |

There are 37 matching failing leaf assertions plus the G17b failed parent (38
inherited failures). Normalized failure comparisons are in
base_env_comparison.json and base_server_comparison.json; NX83's deterministic
status/issues comparison is in base_nx83_comparison.json. Runtime paths, process
IDs, timestamps and sampled resource metadata are documented normalization
fields. The four precommit source-admission failures are resolved by the ten
green clean-HEAD NX111/NX112 tests, not classified as base/env.

Existing browser tests selected by the tool ran headless; the origin fixture
attempted its required gpulock and timed out before launch on both trees.
Other existing opt-in skips were retained. New G0ds gates are Node-only.
No GPU performance claim is made. Publication tests used the committed stub
wrangler/dry-run fixture; no deployment or real login was performed.

Only owned stalled watchdog fixtures/workers were signalled, after checking
their recorded PID identity, ancestry to this job's shell and cwd inside this
worktree or evidence directory. See owned_processes*.json, watchdog_cleanup.json
and i1e_cleanup*. A raced-to-exit cwd lookup refused further signals. No foreign
process or port was cleared. The detached pinned BASE worktree was removed
after controls completed.

## Incidental

None: 0 census/registry fixture lines changed. All existing files, including
KNOWLEDGE.md and the write-fenced street-plan sources, remain unchanged.

## Gaps retained by contract

OQ5 remains OPEN, so DS carts/stalls and a DS lot ID branch remain unavailable.
M1 corridor seeds are absent; no DS position, transit_geo row or zoneOf widening
was added. Runtime wiring remains the documented unapplied post-freeze work.

## G0ds (2026-11-13)

Keep display zone IDs, stop keys and lot authorization separate. An enabled DS
stop does not authorize DS lots, and legal ring lot keys do not create display
rows. Validate disabled extension rows too, and detach their data before deep
freezing. KNOWLEDGE.md is read-only for this job, so this lesson is recorded here.

STATUS: GO
