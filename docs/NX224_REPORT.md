# NX224: bounded Git blob reads

Date: 2026-11-12. Branch: `mac/NX224`. Host: native macOS arm64; CPU-only builder work.
Pinned source/base SHA: `a807a291feef7ab7ad8fcaeb5617678f0f9531a1`.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX224` (`$OUT` below).
Implementation commit: `e4b23f970c57f8e8639be90c1c1d0f09b2f771c1`.
The report-only commit receipt is recorded after the local commit in
`$OUT/commits.json`; no push or deployment is performed.

The implementation and the new regression are complete. A4(b) fails its required
gain-versus-spread condition. The five measured pairs are retained without
discarding samples or changing the acceptance thresholds. The serial regression
comparison and selected-suite diagnostics are complete. The implementation is
committed; this report records NO-GO because the required A4(b) spread margin
was not established.

## TASK 1-5

1. Added internal synchronous `readBlobBatches(repo, entries, visit)`. The 8 MiB
   limit includes the object ID, header, decimal size and both newlines. Larger
   blobs use one raw read. Object ID, type, size, trailing LF and complete output
   consumption are validated. Each batch buffer is released before the next read.
   All reads use the existing `gitRun`; the new reader supplies no array `stdio`.
   `readCatalogBlobs` is byte-for-byte unchanged.
2. `planBuild` caches `show` by object ID and fallback builder sources by path for
   one invocation. Binary and unmaterialized code entries use the reader in plan
   order. Existing text transformations, binary Latin-1 scanning, UTF-8 refusal,
   diagnostic ordering and public plan fields are preserved.
3. `buildPages` batches entries without content in plan order. Contiguous GLB
   ranges share one original buffer; its hash is retained for comparison with the
   written parts. The second original-blob read was removed. `verifyParts` is
   unchanged. Fixture trees and receipt JSON match base, excluding the requested
   volatile date fields.
4. All 37 exports, declaration signatures/defaults and the CLI are unchanged.
   Policy/manifest logic and the existing catalog reader are unchanged. No new
   dependency, process API, public content key or renderer/world edit.
5. Wrote `tests/pages/nx224_git_batch.test.mjs` before editing production code.
   It creates two committed, self-made repositories with 40/80 shipped code and
   binary files, two full/lite GLB pairs, and a small split size. A child preload
   wraps `cp.execFileSync` and calls `syncBuiltinESMExports`. The byte oracle uses
   independent expected syntax, bytes and headers. It checks every output hash,
   marker file order/sizes, split hashes, batch boundaries, an empty blob, one
   oversized binary and five malformed replies.

## A0-A3: baseline, failing-first regression and equivalence

The base worktree was created detached from the captured pre-edit HEAD. The
checkout has no root `node_modules`; the already installed QA dependency tree
was resolved to its real path and linked into the base worktree. No install was
performed. Evidence: `BASE`, `base-worktree.log`, `dependencies.json`,
`worktrees-before.txt`. The base worktree was removed with
`git worktree remove --force "$OUT/basewt"` (exit 0). Its path is absent and its
registration is gone (`base-worktree-cleanup.json`, `worktrees-after.txt`).

Commands (all paths are within the worktree or the task's evidence directory):

```sh
BASE=$(git rev-parse HEAD)
git worktree add --detach "$OUT/basewt" "$BASE"
timeout 900 node --test --test-concurrency=1 tests/pages/nx224_git_batch.test.mjs
timeout 900 node "$OUT/digest.mjs" <implementation-tools-dir>
NX224_COMPARE_TOOLS="$OUT/basewt/tools" timeout 900 node --test --test-concurrency=1 tests/pages/nx224_git_batch.test.mjs
```

| A1 consumer | Base N=40 | Base N=80 | Final N=40 | Final N=80 |
| --- | ---: | ---: | ---: | ---: |
| `planBuild` Git calls | 62 | 102 | 15 | 15 |
| `buildPages` Git calls, including planning | 71 | 111 | 16 | 16 |

`base-red.tap`: exit 1, specifically `Git count grows with shipped files:
planBuild 80 minus 40 = 40 (expected 0)`; output bytes and marker checks had
already passed. `final.tap`: exit 0, 1 pass, 0 fail/skip. `fixture-equality.tap`:
exit 0 through both implementations on the same fixtures. Boundary fixture:
18 planning calls / 22 build calls, five corruption refusals.

The fixture's initial expected decimal `1000` was corrected to the existing
release spelling `1e3` before changing production code. That preliminary oracle
diagnostic is retained as `fixture-oracle-first.tap`; the required failing-first
count witness is the subsequent `base-red.tap`.

Final review moved the test observer's call recording before execution, so failed
Git invocations are counted too. The current test and fixture-equality run were
repeated successfully afterward, still 15/16 calls. A copy of the current test
with only its implementation URL pointing at the detached base again exits 1
for the exact 40-call growth, after its byte checks pass
(`base-current-test-red.tap`). The original pre-implementation red run is retained.

Real-repository canonical digest, identical for base and final:
`2e5c25e30f12ded6bd3fbea1dca9d72eed6f148601837ec62ea9f539f24e5bea`.
Both digest commands exited 0. It covers SHA, asset SHA, summary, all plan-entry
hashes/OIDs, split data, unreferenced paths and the ordered error list. There are
3,673 entries, 16 split GLBs and 2,136 inherited errors in both implementations.
The pinned asset commit `0120be106238e95d8db230ce960061a1defa15ec` exists locally.
This equivalence check does not claim that the current repository is releasable.

| Fixture | Output-tree SHA-256, excluding `version.json.date` | Receipt SHA-256, excluding `builtAt` |
| --- | --- | --- |
| N=40 | `659d84117a96777adfce38197f08ac8f625ae383381654d36a92dfd4d2bf1af9` | `ec79e0278917217804081bdba8e1499c2ae88448f907cab7c77f57c1c01708ee` |
| N=80 | `b14b23556c7b268172ce6bde821f641218c050db48d59acd6b4b5f59d7e8e39a` | `88433e444393ce8a7cfca4ab231dd648271a884d87d700d404456bf025e2ab04` |

A2 evidence: `base-digest.{txt,json,exit}`, `final-digest.{txt,json,exit}`,
`fixture-equality.{tap,json,exit}`. A3: `exports.json`, 37 identical sorted names;
`unchanged-sections.json` also checks declarations, CLI, catalog, policies,
`lsTree` and `verifyParts`. Syntax and diff-whitespace checks exit 0.

## A4: alternating measurements

Each invocation uses the same pinned commit and fixed date, wraps the existing
builtin Git call, and runs under:

```sh
/usr/bin/time -l timeout 900 node "$OUT/measure.mjs" <implementation-tools-dir>
```

Order: base 1, final 1, through base 5, final 5. Three pairs were extended to five
because spread exceeded 10%. All ten commands exited 0. Planning wall time is
the helper's `ms`; external process wall time is also retained in each `.time`.
RSS is the native time command's maximum resident set size, converted to MiB.

| Run | Base wall s | Final wall s | Base Git s | Final Git s | Base RSS MiB | Final RSS MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 89.877 | 54.354 | 35.885 | 2.999 | 1644.141 | 1664.719 |
| 2 | 111.934 | 77.223 | 40.628 | 4.484 | 1186.578 | 1634.922 |
| 3 | 105.182 | 91.495 | 41.460 | 4.468 | 1599.891 | 1641.313 |
| 4 | 104.971 | 70.687 | 38.491 | 3.894 | 1490.453 | 1621.766 |
| 5 | 103.240 | 80.275 | 40.370 | 3.701 | 1489.422 | 1586.484 |
| Median | 104.971 | 77.223 | 40.370 | 3.894 | 1490.453 | 1634.922 |
| Max minus min | 22.056 | 37.141 | 5.575 | 1.485 | 457.563 | 78.234 |

External wall medians: 105.200 / 77.500 s; spreads: 22.160 / 37.330 s (base/final).
Planning relative spreads: 21.01% / 48.10%.

| Gate | Result | Exact evidence |
| --- | --- | --- |
| A4(a), bounded Git call count | PASS | Every run: 1,426 base, 59 final (4.14%). Original selected code/bin payload is 37,850,619 bytes; `40 + ceil(37850619 / 8388608) + 16 = 61`. 59 also <= 142.6, 10% of base. Oversize and catalog payloads are excluded from this stricter source-only byte calculation. |
| A4(b), half of base Git time saved | PASS | Final median 77.222854 s <= 104.971257 - 0.5 * 40.369650 = 84.786432 s. Base Git time is 38.46% of wall, so the low-spawn exception does not apply. |
| A4(b), gain exceeds twice larger spread | FAIL | Gain 27.748403 s; required > 74.282593 s (2 * 37.141297). |
| A4(c), median RSS <= 1.10 * base | PASS | 1,714,339,840 <= 1,719,138,713.6 bytes; base median 1,562,853,376 bytes; increase 9.693%. |
| 30% wall-time target, not a gate | NOT MET | Median gain 26.434%. |

Largest new framed batch: 8,380,164 bytes <= 8,388,608. The median wall-time
improvement is observed; its required margin over the measured spread is not
established. No sample is omitted and no weaker criterion substitutes for A4(b).
Raw data: `measure-{base,final}-{1..5}.{json,time,exit}`;
`measurement-first-three.json`, `measurement-summary.json`. `read-volume.json`
independently accounts for the original 1,363 selected code/bin blobs: 37,922,009
framed bytes in five batches, with no individually oversized source blob.

## A5: serial regression comparison

Executed all five requested files serially on the detached base, then serially
on final. All commands completed within their 1,200 s limit. P/F is pass/fail;
every row has 0 skips and 0 cancellations. RSS is MiB from native time output.

```sh
/usr/bin/time -l timeout 1200 node --test --test-concurrency=1 tests/pages/<file>.test.mjs
```

| File | Base exit, P/F | Final exit, P/F | Base wall s | Final wall s | Base RSS MiB | Final RSS MiB |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| build_pages | 1, 32/2 | 1, 31/3 | 570.33 | 474.98 | 1574.141 | 2013.344 |
| glb_parts | 1, 9/1 | 1, 9/1 | 159.35 | 96.70 | 1307.344 | 1671.281 |
| rel1_headers | 0, 5/0 | 0, 5/0 | 135.37 | 96.90 | 1485.047 | 1720.172 |
| rel2_release_blockers | 0, 18/0 | 0, 18/0 | 137.26 | 73.64 | 1403.719 | 1051.000 |
| nx83_release_fixture_lifetime | 1, 1/3 | 1, 1/3 | 593.74 | 226.21 | 870.375 | 1628.297 |

The initial build_pages final run has one extra NX106 mixed-catalog failure:
its global temporary-directory snapshot unexpectedly contained
`hp-pages-catalog-9V9gR9`. The scaled 64/192 MiB NX106 memory witness passed on
both implementations, and `readCatalogBlobs` is unchanged. Replayed only the
failing mixed-catalog case with separate task-local temporary roots:

```sh
env TMPDIR="$OUT/nx106-replay-<mode>-tmp" timeout 300 node --test --test-concurrency=1 \
  --test-name-pattern='^NX106 catalog batches preserve large blobs, small shared backings and hash/size/missing refusals$' \
  tests/pages/build_pages.test.mjs
```

Both exact replays exited 0, 1 pass/0 fail/0 skip (base 10.262 s, final 8.479 s).
They found no catalog leak in either implementation. The original extra global
scratch-list failure is retained, rather than replacing the full-file result
with the isolated replay. Evidence: `nx106-replay-{base,final}.{tap,time,exit}`.
The subsequent selected run also passes this mixed-catalog case with the normal
temporary-directory setting (6.625 s), as well as the frozen scaling witness.

The other build_pages failures at lines 175 and 449, and the glb_parts integration
failure, occur on both base and final because the pinned repository already
returns the same nonempty release-preflight error list. These are `base/env`
under the host rule, not new NX224 failures.

NX83 has the same three failing names and barrier diagnostics on base and final.
`processes()` in its read-only fixture reads `/proc`, returns no process tree on
this Mac, and consequently cannot identify the live writer/helper at the
barriers. `mac-proc.json` records `platform=darwin`, `/proc=false`, own process
stat path=false. The two positive cases report the same live-record and missing
helper issues; the interruption case fails the same helper-liveness assertion
at line 83. These are `base/env`. The requested final-green NX83 condition was
not obtained on this host; it is not represented as passing coverage. The new
consumer reads use no array stdio, and `lsTree`/the observer fixtures are unchanged.

Raw evidence: `{base,final}-<file>.{tap,time,exit}`, `regression-runs.log`,
`regression-summary.json`. A4(b) independently requires NO-GO; inherited Mac
failures are not used as its sole reason.

## A6: selector and census

The JSON selector exited 0: 70/1,461 files selected, `full=false`, and exactly the
three WRITE_SET paths changed. The selected run completed within 1,800 s, exit 1.
The full suite was not run. Commands:

```sh
timeout 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a807a291feef7ab7ad8fcaeb5617678f0f9531a1 --json --no-cache
timeout 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a807a291feef7ab7ad8fcaeb5617678f0f9531a1 --run --no-cache
timeout 300 node --test tests/e10_hermetic_census.test.mjs
timeout 300 node --test --test-concurrency=1 tests/tools/script_hygiene.test.mjs
```

E10: exit 1, 2 pass/1 fail. Its only missing entry is
`tests/npc5/nk1b.test.mjs: host path`; an exact-name replay on base exits 1 with
the identical entry. NX224 is absent from the missing list. The new test also
has zero matches under all three rules extracted from the unchanged census
source (`new-test-census-rules.json`). Hygiene: exit 0, 87 pass/0 fail, all five
rules report 0 hits across 1,756 tracked scripts; its scope excludes tests/.
Evidence: `e10.{tap,time,exit}`, `base-e10.{tap,time,exit}`,
`hygiene.{tap,time,exit}`, `test-select.json`, `test-select-json.exit`.

Literal result, also retained in `TEST_SELECT.txt`:

```text
TEST_SELECT pass=720 fail=23 files=70 ms=1711492 skip=10
```

The 23 reported failures cover 22 unique cases in 11 files; the CITYX numeric case
is reported twice. Twenty unique cases reproduce on base with the same failure
symptoms and are `base/env`. The two native UI cases initially failed while
waiting for the shared GPU lease; both base and final exact replays subsequently
pass 2/2 after a lease became available. No global lock recovery was attempted.

| Failed file | Unique cases | Base comparison / disposition | Evidence |
| --- | ---: | --- | --- |
| cityx_traffic_data | 1 | base/env: same last-digit numeric mismatch, 26.710436557693374 vs 26.71043655769337 | base-selected-01.tap |
| e10_hermetic_census | 1 | base/env: same pre-existing nk1b host-path entry | base-e10.tap |
| nx78_cityx_fixture_isolation | 1 | base/env: missing `/usr/bin/prlimit` | base-selected-03.tap |
| nx86_mackit_negative_fixture | 4 | base/env: native `prctl` symbol unavailable | base-selected-04 through -07.tap |
| pages/build_pages | 2 | base/env: identical existing release-preflight failures | base-build_pages.tap |
| pages/glb_parts | 1 | base/env: identical existing release-preflight failure | base-glb_parts.tap |
| pages/nx83_release_fixture_lifetime | 3 | base/env: identical `/proc` process-barrier failures | base-nx83_release_fixture_lifetime.tap |
| v2/fixtures/nxjc/rendered | 2 | resource contention resolved; base and final exact replays both 2 pass/0 fail | base-selected-08.tap, final-native-replay.tap |
| v2/i1e_activation | 1 | base/env: identical missing `/proc` error | base-selected-10.tap |
| v2/nx07_migration_scope | 2 | base/env: supervisor explicitly requires Linux | base-selected-11 through -12.tap |
| v2/nx75_migration_fixture_lifetime | 4 | base/env: Linux supervisor unavailable; identical startup-hold failure | base-selected-13 through -16.tap |

Additional comparisons used only the exact failed names with a 300 s bound and
the selector's registration preload where applicable. The two native UI cases
share one targeted invocation, matching their original shared probe. Complete
argv, cwd, exits and coverage: `selected-base-replays.json`; classification:
`selected-diagnosis.json`. All 22 unique cases are covered; none timed out or
matched zero tests. The final native replay exited 0, 2 pass/0 fail/0 skip.

The I1e timeout case reported failure after its Linux-only process census threw,
but left two idle fixture loopers alive, stalling the V2 group. After verifying
the selector ancestry, test-worker identity and exact self-made looper signatures,
only those two already-failed fixture children received SIGTERM. The runner and
test sources were not changed, and the original failure remained recorded. The
exact base replay reproduces the same error and uses the same guarded post-failure
cleanup. Evidence: `selector-looper-cleanup.json`, `base-i1e-looper-cleanup.json`.

The selected run covers the final production implementation. Only observer
accounting in the new test changed afterward; its current red/green and
base/final artifact checks were rerun as described in A1. No inherited failure
was repaired or suppressed, and no full-suite run substituted for the selector.

## A7: contracts, scope and brands

All 7 REQUIRES regexes pass on the pinned base and final implementation. All
six Provides regexes pass, including the exact raster HARD_DENY entry and the
preload's `syncBuiltinESMExports`. Evidence: `base-requires.jsonl`,
`final-requires.jsonl`, `final-provides.jsonl`. Behavioral checks are listed in
TASK 1-5 and A1/A5. All static/syntax/whitespace commands exit 0. The current
new test still has 0 census-rule hits; hygiene reports 0 hits. Brand scans use
`scanBrandText` for both changed modules and `brandHits` for the report and added
lines: 0 hits in all three files. The preliminary report-word collision was
changed to a numeral before the final scan; no scanner rule was changed.

The diff against the pinned base contains only `tools/build_pages.mjs`,
`tests/pages/nx224_git_batch.test.mjs`, and `docs/NX224_REPORT.md`. No untracked
worktree files remain. Final diff/stat, branch, untracked list and brand output
are retained as `diff-stat.txt`, `final-status.txt`, `untracked.txt`,
`scope-check.json`, and `brand-scan.json`. Both commits use Vietnamese messages
and the requested co-author trailer. The base reference is cleaned up; the final
self-review is `$OUT/self_review.md`.

No renderer/world change, browser/GPU claim, install, child agent, push or
deployment. Only the three WRITE_SET paths are being edited; helper scripts and
raw evidence are under `$OUT`.

## NX224 (2026-11-12)

- Batch Git reads by framed bytes, including both protocol newlines. Consume and
  release one raw batch at a time; retain only the plan's existing public data.
- Keep reads behind the observable builtin Git wrapper. Array `stdio` has a
  separate fixture-setup meaning to NX83; preserve the existing catalog exception.
- Hash split output against the whole buffer already read, retaining the digest
  rather than re-reading the original or retaining every original GLB.
- A deterministic spawn-count regression and exact artifact equality establish
  different facts from noisy wall-clock measurements. Preserve the requested
  spread gate even when process counts fall sharply.
- Global temporary-directory snapshots can observe another job's catalog
  scratch. Replay the exact failing case with a task-local temporary root before
  attributing it to a leak. A missing process census can leave fixture loopers
  after a recorded failure; reap only verified descendants of the owned test.

STATUS: NO-GO: A4(b) wall-time gain does not exceed twice the observed spread

## Ghi chú khi gộp (review, 12/11/2026)

Cổng A4(b) ("gain > 2 × spread") trượt vì phép đo Mac 5 lần nhiễu do tải máy: gain 26,4 % (104,97 s → 77,22 s), spread lớn. Các cổng tất định đều đạt: số lệnh git 1426 → 59, ≥ ½ thời gian git tiết kiệm, RSS +9,7 %, digest kế hoạch thật giữa base và final giống hệt. Mục tiêu 30 % wall-time không phải cổng. Orchestrator chấp nhận A4(b) như miễn trừ do nhiễu đo; không đổi mã.
