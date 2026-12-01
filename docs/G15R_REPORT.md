# G15R receiving schema report

G15R is complete: pure receiving contracts, queries, fixtures, hermetic tests
and post-freeze handoff documentation. The final new-test set passes 86/86
plain Node and 86/86 with the register, with zero skips or cancellations.
All 86 tests fail on the pinned base. No runtime row, importer, route, fare,
headway, pay rule or bus-count setting was changed.

## Revisions and scope

- Base: `b7f925934f9b4da9f634fa4f67edb824efaefef8` (the pinned target throughout; no local noibo ref used).
- Tested implementation: `055c7950e582e9056619f67665ece766cc9ede41`, branch `mac/G15R`.
- Final report commit: recorded after committing in `E/commit.txt`.
- E: `/Users/macstudio/hp-world-work/jobs-out/G15R`.
- Final reports: `docs/G15R_REPORT.md` and `E/G15R_REPORT.md`, identical bytes.
- Diff against base: 14 added files, all inside WRITE_SET. Existing files are
  unchanged. Incidental: none (zero census/registry edits).

| Module | SHA-256 of tested source |
| --- | --- |
| long_haul.js | `21afec388ae0ee8152ab93991322a7b7a4a697fcaaf44b06a427dccd11bbd272` |
| stop_ext.js | `7d78e27a5312ec78d424fb5d45104faedaec9385679436933cdcf67f84fdab63` |

## Contracts and diagnostics

`hp.v2.destinations/1` accepts exactly the specified destination row fields,
POI kind/position provenance, injected transport-group membership, optional
origin lower bounds, delegated ownership and existing-ID checks. Queries
filter inclusively and sort by crow distance then ID. Merge rejects ID and
source-ID collisions across all batches. Results and exported functions are
frozen; returned data is copied rather than freezing caller-owned inputs.

`hp.v2.stop-ext/1` uses G0ds stop vocabulary and the supplied zones table,
checks existing stops and earlier same-route insertion anchors, and rejects
every route 03 extension. Supplied paths use geo.js measurement/projection;
halts must stay within 1 m of the path and at least 22 m from degree >= 3
junctions. Invalid yaw does not suppress independently measurable geometry
errors. The route projection preserves input data and every untouched route.

Owner rules: R1 receives ring_a and explicitly delegated ring_b receiving IDs
through `ctx.ownedKeys`; R2 receives ring_b; M2 receives ds. Only M2 receives
beach/lighthouse destinations. Brand checks use injected `ctx.brandHits`;
the pure modules import no tools and contain no Vietnamese literal.

Common validator codes (20): `invalid_batch`, `extra_key`, `missing_key`,
`invalid_schema`, `invalid_owner`, `invalid_area`, `owner_area`,
`invalid_source`, `invalid_rows`, `invalid_row`, `invalid_id`,
`area_mismatch`, `invalid_kind`, `invalid_label`, `brand_label`,
`invalid_provenance`, `duplicate_id`, `duplicate_existing`,
`ownership`, `invalid_context`.

Destination-only codes (11): `kind_owner`, `invalid_position`,
`invalid_access`, `invalid_distance`, `route_too_short`, `invalid_jobs`,
`job_not_transport`, `unknown_source`, `source_kind`, `source_position`,
`duplicate_source`. Stop-only codes (9): `invalid_zone`, `unknown_route`,
`route_closed`, `invalid_insert_after`, `invalid_osm_way`, `invalid_pose`,
`invalid_graph_edge`, `halt_off_path`, `near_junction`. Helper argument
errors additionally use `invalid_query` and `invalid_extension`.

Both validators return frozen `{ok:true,rows}` or
`{ok:false,errors:[{index,path,code}]}`. Diagnostics collect all independently
evaluable errors in deterministic order. Full semantics, examples and code
definitions are in [G15R_DESTINATIONS.md](/Users/macstudio/hp-world-work/macq/wt/G15R/docs/v2/G15R_DESTINATIONS.md).

## Fixtures and handoff

Ten accepted destination examples cover eight real POI kinds (seven R1
ring_a rows, one R2 ring_b port) and two M2 design rows. Three ring stop rows
and one M2 `stop.ds.khu1` row use synthetic geometry. Each accepted or broken
batch is small; there is a rejected batch for each of the 31/29 validator
codes. Zero-filled source digests are format examples, not content hash pins
or publishing provenance. Tests contain no content hash assertions.

The UNAPPLIED post-freeze hunk list in the contract document names pinned
file:line anchors for places.json's destinations/schema/rowOwners R1/R2/M2,
transit.json and transit_geo.json stop data, schedule halts, xe_om.js:236
destination selection and objects.js:24 zoneOf. No hunk was applied.

Owner questions remain open: job/distance pay and ETA bands; which routes
01/02 extend and their actual graph-backed stops; border delegation and M1
zone seeds. Route 03's published loop and the 17/9 bus configurations are
preserved. This report claims no owner approval or chosen economic numbers.

## A0–A5 results

Commands used `node E/deadline.mjs <seconds> ...` (native detached child,
bounded termination of verified owned processes). Own gates were Node-only;
existing selected tests retained their supplied execution settings. No GPU
or browser-performance claim is made.

| Gate | Result / exit evidence |
| --- | --- |
| A0 | PASS, exit 0: 13/13 source REQUIRES/REQUIRES_NOT rechecked on the pinned base. CLAUDE.md and relevant KNOWLEDGE.md sections read. `requires.json`. |
| A1 | PASS, git grep exit 1: zero prior receiving-contract matches. `census.txt`. |
| A2 | PASS: pre-code red exit 1 (79 failures); final-set base red exit 1 (86 failures); final plain/register exit 0 (86/86 each), no skips/cancellations. `base_red.tap`, `base_red_final_tests.tap`, `final.tap`, `final_register.tap`. |
| A3 | PASS, exit 0: only additions in WRITE_SET; mapdata and transit/transit_geo/places hashes equal base; zero runtime consumers; all seven Provides match. `flagoff.txt`. |
| A4 | Completed with the documented selection/host exceptions below. Named registered v2 group exit 0, 47/47; census/brand tests exit 0, 16/16; i18n and brand tools exit 0. Original selected command exit 124 at 1800 s; bounded continuations exit 1/0. Committed-source checks exit 0, 10/10. |
| A5 | PASS: 14 added files within WRITE_SET, no incidental edits, diff whitespace check exit 0, source bytes match the tested implementation commit. `verification.json`, `diff_stat_final.txt`, `self_review.md`. |

The exact prescribed first red assertion was
`G15R destination batch not accepted: undefined`. A further review regression
also failed before correcting independent halt geometry diagnostics
(`review_red.tap`). Both module purity checks and the no-Vietnamese-literal
assertions pass in the final 86 tests.

## Selected regression execution

`SELECTOR_FULL_SKIPPED`: the raw selector escalated because the new fixture
was reached by 45 census tests (> 40 helper limit). The spec forbids the full
suite and explicitly permits per-file selection. The pinned-base-derived
union contained 373 files. Passing that list through the unchanged selector
selected 397/1665 with `full=false`; only selected files were run. The host
and MAC_ATTACH selector copies are byte-identical. Final reselection produced
the identical file sets (`selection_identity_final.json`).

The command was the canonical selector with `--base b7f925934f9b4da9f634fa4f67edb824efaefef8`,
`--files-from E/per_file_selected.txt --run --no-cache`, bounded at 1800 s.
The root group hit a pre-existing Linux watchdog failure that left a worker
open. Its 49 other selected files were completed separately; the watchdog
file was reproduced on current/base with owned-process cleanup. The original
run completed v2, pages and other groups, then timed out in server tests.
The recorded serial prefix contained 29 complete server files; the active
file was included again in two disjoint continuations of 105 and 104 files.
Coverage of all 397 unique selected files is checked in `verification.json`.

Official continuation output:

```text
TEST_SELECT pass=751 fail=9 files=105 ms=1256154 skip=1
TEST_SELECT pass=1072 fail=0 files=104 ms=776486 skip=4
```

Four assertions in three files initially failed because staged additions were
absent from HEAD or differed from tracked blobs (NX111 ride cadence/social,
NX112 cohort). No source-integrity assertion was changed. After committing
the implementation, all three files passed, 10/10, exit 0, zero skips:
`committed_source_checks.tap`. Thus five of the first continuation's raw nine
failures remain base/env (I1a/I1e plus three NX140 resource-harness cases).

All remaining selected failures were reproduced on the detached pinned base
with the same native dependencies (read-only symlinks, no install):

| Base/env group | Matching evidence / reason |
| --- | --- |
| Named plain G15d | `base_env_named.json`: missing three without the register; the registered named group passes 47/47. |
| FIX2FU watchdog | `base_env_watchdog.json`: three identical missing-/proc failures; owned fixture/worker cleanup recorded separately. |
| NX20 / NX86 | `base_env_root.json`: existing last-bit geometry fixture difference; Linux prctl unavailable on macOS. |
| I1e activation | `base_env_i1e.json`: identical missing-/proc failure; full isolated current/base reruns completed. |
| NX07 / NX75 / NX81 | `base_env_v2_selected.json`: seven matching selected failures from Linux supervision/startup observation requirements. |
| Pages / NX83 | `base_env_pages.json`: six matching release-guard/lifetime assertions. The deployment test uses a local dry-run stub. |
| I1a / I1e server | `base_env_server_1.json`: /work fixture path and /proc task path unavailable. |
| NX140 | `base_env_resource.json`: same three native resource-harness failures, including child-rss-ceiling on the resource baseline. |

Comparisons normalize only documented run metadata (checkout roots, generated
temporary paths, PIDs/TIDs, elapsed time where the lifetime result records it)
and formatting. Substantive diagnostics/results remain compared. Both base
and the committed candidate produce the exact same 1,084 release refusals
(`release_errors_identity.json`); no protected text tooling was modified.

An exploratory parallel comparison cancelled NX07's unrelated-DDL case under
load. That case passed the selected run and the dependency-matched base; its
isolated current retry also passed, 1/1, exit 0 (`nx07_comparison_retry.tap`).
Existing selected environment skips are retained in the logs; no new test
skips, timeout allowance or browser exclusion was introduced.

The owned detached base checkout was removed after comparisons
(`base_removed.json`). The unrelated pre-existing E/base directory was never
used or removed. No push, deployment, restart, download, install, paid API,
credential access or child-agent work was performed.

## G15R (2026-11-13)

Compare route distance against snapped access and the supplied graph origin,
not unsnapped POI position. Evaluate independently known geometry defects even
when another pose field is invalid. Derive transport membership from the
injected jobs table. For tracked-source fingerprints, establish a committed
snapshot and rerun the checks instead of weakening them. Broad census readers
can escalate tiny fixture additions to FULL; retain their exact per-file
selection under the authorized exception and record complete coverage.

STATUS: GO
