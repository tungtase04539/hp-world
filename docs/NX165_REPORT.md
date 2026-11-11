# NX165 / NYHe — Recoverable Pages output and receipt publication

Publication now preserves a verified complete old or new pair after exceptions and process death. `buildPages` remains synchronous with its existing defaults and return shape. Planning, content/reference/brand/audio gates, transforms, stripping, headers, GLB verification, manifests and pins remain unchanged. This establishes recoverable replacement; zero-gap availability and power-loss durability are unmeasured.

Execution: native arm64 Mac, 2026-11-12 (Asia/Ho_Chi_Minh), branch `mac/NYHe`. The captured and sole diff base is `a9ab7297f66d8a42524d3f74d249f181d4e039a6`; the stale local base ref was not used. `HPW_NO_DEPLOY=1` passed before work. No push, deploy/release, deployment CLI invocation, live daemon changes, install/download, child agent, GPU measurement or world/render write occurred. All new builds used explicitly supplied synthetic repo/commit/manifest/out values; none used `DEFAULT_OUT`.

Input: SHA-verified `NYHe-in.tar`, `c5f30b0ec3af211c81ddbbd247149d9279d3e4b2fcc8005a3e43bd7ac5019ad1`. The adjacent checksum file hashes to `076e1ea64f9ba3510faada438cc699b03a9d95ea18e81412af5fd80fa35e612b`. Archive members were listed and checked for absolute/traversing paths, symlinks, hardlinks and special entries before extraction outside the worktree. No nested evidence archive was unpacked. `INPUT=/Users/macstudio/hp-world-work/jobs-out/NYHe/input/NYHe-in`; `EVIDENCE=/Users/macstudio/hp-world-work/jobs-out/NYHe`. The packet verifier passed 13 input-file hashes, six REQUIRES and four Provides. The three merged-log gates are host-attested in the verified contract and retained verbatim in `requires-log-attestation.txt`.

## Publication contract

`tools/pages_publish.mjs` is import-safe and exports synchronous `publishPagesCandidate(options)`, `recoverPagesPublication(options)` and `PAGES_PUBLISH_VERSION='pages-publish/1'`. The additional lease/preparation helpers let `buildPages` acquire exclusion after a valid plan, before recovery or shared `<out>.tmp` preparation, and hold it through cleanup. The candidate retains `.hpw_pages_tmp` until installation; candidate bytes and the complete unchanged receipt are validated before any old output movement.

The canonical sibling `<out>.hpwpub/` owns `journal.json`, `old/`, `old.build.json` and `new.build.json`. The journal records version, UUID operation ID, canonical out, phase, old/new tree and receipt SHA-256, root device/inode identity, and explicit rollback/cleanup progress flags. Tree hashes cover sorted relative directory/file paths and complete file bytes; receipt keys are unchanged and contain no tree identity. A contained seed atomically exposes the initial journal with its complete receipt. Atomic journal/receipt temporary files use operation-derived names and bounded rename replacement.

| Persisted phase | Fresh-process decision |
| --- | --- |
| prepared | Restore old; first publication leaves no published pair |
| old-moved | Restore old |
| new-installed | Restore old |
| receipt-installed | Restore old |
| committed | Verify new pair and finish forward cleanup |
| cleaned | Verify new pair; repeated recovery changes nothing |

A terminal journal and the new receipt snapshot remain as bounded ownership/recovery records; old backups are removed only after the new pair has been verified and committed. Rollback retains the owned candidate and complete receipt. Partial backup deletion is restartable using the persisted cleanup decision and verified root identity. Recovery never fabricates a receipt.

`<out>.hpwpub.lock` is created with `fs.openSync(...,'wx')` and contains PID, hostname and operation ID. Only a same-host ESRCH probe permits an atomic lock rename, followed by inode/content and owner revalidation. Live, foreign-host, malformed and uncertain owners refuse; takeover races restore exclusively without overwriting a replacement owner. Renames alone retry Windows EPERM/EBUSY/EACCES, at most five retries. A busy old directory fails before old data is removed.

Paths come from canonical out and its parent. Unknown/malformed/contradictory journals and markers, arbitrary receipts, mismatched pairs, root/ancestor/traversing/outside-parent targets, symlink/junction/hardlink escapes and cross-target reuse refuse before data movement. Nested outputs below another receipt, active ancestor lease, `.tmp` or `.hpwpub` namespace also refuse: a valid old backup receipt cannot confer ownership on a second publisher. Legacy receipts need only their existing valid sha/builtAt/summary schema and contained tree; their initial identities are computed before movement.

## Validation and evidence

Final new tests: **75 total, 74 pass, 0 fail, 1 skip** (`final-new-tests.tap`). The skip explicitly requires win32 junction support. All platform-independent containment cases ran on this Mac. Synthetic child deadlines are at most 28 seconds (Git/build/recovery children at most 25 seconds), with owned children reaped in finally.

The main phase/action matrix has **104 exact-pair cases**: 52 throws and 52 SIGKILLs. Each mode covers 20 legacy replacements, 20 replacements with an existing terminal journal, and 12 first publications. It covers every persisted phase, the gap between old tree/receipt moves, both sides of candidate/receipt renames, commit and cleanup. Additional cases cover six parent-terminated persisted-phase barriers with live conflicting publisher/recovery refusals, rollback failure and later fresh recovery, death inside rollback including the marker recreation gap, partial recursive backup cleanup, the second committed journal write, candidate/receipt partial writes, repeated recovery, corruption and outside sentinels. Every recovered pair is compared by relative paths and byte hashes plus exact receipt SHA-256. `pair-hashes.json`, `final/matrix-*.json` and per-case JSON/JSONL traces retain the comparisons.

| Pair | Tree SHA-256 | Receipt SHA-256 |
| --- | --- | --- |
| Old | `884674a263e704d15cf37a943a7ef21ec2fe11e6b17b757df6e9c1877345f937` | `8d475d96be77c9c1d6dfa9b3d9ee4fac8b569ef3aaee537d9ac7caae508ecb77` |
| New | `6a4ded4a235ad20da4547885bf4aebb93184914830ecabb23ec44e2b73c8c606` | `5f2415cd4b93055c1c3970c571b5edb441fe27df1c8cfcce479e7b57970567b7` |

The regression failed on the untouched pinned checkout before implementation: a test-owned child preload threw on the exact tmp-to-out rename after the base removed the old tree. The old tree became absent while its old receipt remained (`base-regression.tap`, `base/rename-regression.trace.jsonl`). It does not depend on a missing helper. The final test source was also checked against the raw pinned builder blob: the failure window remained red while successful bytes/receipts/headers and invalid plan cases passed (`base-final-regression-compatibility.tap`). `compatibility.json` records identical successful old/new pairs and headers, plus unchanged audio-plan refusal text and no invalid-plan residue. `unchanged-gates.json` verifies byte-identical plan/content/transform/header functions, candidate writes/GLB verification and CLI. The original NX83 tiny build child passes its own assertions on both versions; its enclosing Mac observer is classified below.

Review found and fixed two intermediate issues, with red evidence retained. Whole-file hashing exceeded the unchanged NX106 memory criterion; streaming uses one reusable 64 KiB buffer, checks the opened file identity and closes descriptors in finally. The original frozen 64/192 MiB test now passes (`nx106-memory-final.tap`), with build self maxRSS 151,040 / 286,832 KiB in the final selector versus base 148,672 / 284,192 KiB; these are Mac self-RSS observations, not Linux descendant-tree measurements. The multi-chunk test independently verifies binary bytes, paths and empty directories. A second-target publisher could initially consume a live old backup; `namespace-before-fix.tap` demonstrates that failure, and the live backup interleaving/refusal tests now pass. The interrupted validation attempt and every earlier failure remain in evidence.

Final selector preview: **64/1391, full=false**. No full suite was run. Final acceptance line (verbatim):

```text
TEST_SELECT pass=552 fail=25 files=64 ms=1041255 skip=11
```

All 25 remaining failures are matched on the pinned base and classified **base/env**, following the Mac rule; no deliverable/new-test failure remains. `failure-classification.json` maps every named assertion and matching diagnostic to bounded raw base TAP. The baseline comparisons use the pinned Git source and preinstalled dependencies, with no trusted checkout patching. The temporary bulk export was removed after validation; pinned critical sources and hashes remain in `base-source-evidence/` and `base-source-identities.json`, with every raw TAP and phase trace retained.

| Selected file | Matched failures | Classification |
| --- | ---: | --- |
| `tests/cityx_traffic_data.test.mjs` | 2 | base/env |
| `tests/e10_hermetic_census.test.mjs` | 1 | base/env |
| `tests/nx78_cityx_fixture_isolation.test.mjs` | 1 | base/env |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 5 | base/env |
| `tests/pages/build_pages.test.mjs` | 1 | base/env |
| `tests/pages/glb_parts.test.mjs` | 1 | base/env |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | base/env |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env |

The matches include the identical floating-point actual/expected values; the same two existing hermetic-census host inputs; missing Linux prlimit/prctl/proc facilities and explicit unsupported-supervisor errors; the same migration startup assertion; 2,123 identical committed public-plan refusals; and the same NX83 event/observer and interruption assertions. The I1e proc failure leaves detached fixture processes running on this host. Only job-owned fixture parents/grandchildren, verified by UID, source command and this job's unique temporary PID-file path, were reaped; the failure remains recorded. `i1e-owned-cleanup.jsonl` retains those actions. No test was changed or silently excluded to obtain the selector result.

The required exclusions prevent these existing `tests/pages/build_pages.test.mjs` bodies from running: line 449, `deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản`; line 668, `deploy_pages: cấu hình wrangler cạnh dist + địa chỉ THẬT trong đầu ra wrangler deploy (workers.dev / tên miền riêng)`; line 694, `stub wrangler deploy: đọc cấu hình, in địa chỉ workers.dev mà deploy_pages đọc được`. The first test command ran the supplied exclusion probe; explicit TAP confirms pass=1/fail=0 and no forbidden sentinel body. The existing mac_compat import was preserved and this exact option was appended for every test/selector:

```sh
export NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--test-skip-pattern=^(?:deploy_pages:|stub.*wrangler.*deploy:)"
```

## Commands and final checks

Exact command strings, deadlines and evidence files are in `commands.json`. Core commands, from the worktree, used the pinned base and the extracted INPUT:

```sh
node "$INPUT/run-deadline.mjs" 30 node --test "$INPUT/deployment-skip.test.mjs"
node "$INPUT/run-deadline.mjs" 30 node "$INPUT/check_packet.mjs" --root "$PWD" --base a9ab7297f66d8a42524d3f74d249f181d4e039a6 --phase requires
node "$INPUT/run-deadline.mjs" 120 node "$INPUT/primer/test_select.mjs" --base a9ab7297f66d8a42524d3f74d249f181d4e039a6 --json --no-cache
node "$INPUT/run-deadline.mjs" 600 node --test --test-reporter=tap --test-concurrency=1 tests/pages/nx165_*.test.mjs
node "$INPUT/run-deadline.mjs" 2400 node "$INPUT/primer/test_select.mjs" --base a9ab7297f66d8a42524d3f74d249f181d4e039a6 --run --no-cache --concurrency 1
node "$INPUT/run-deadline.mjs" 30 node "$INPUT/check_packet.mjs" --root "$PWD" --base a9ab7297f66d8a42524d3f74d249f181d4e039a6 --phase final
```

The required native host selector path was also run: `/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs`. It is byte-identical to the verified attachment copy (SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`). Its preliminary line was `TEST_SELECT pass=548 fail=26 files=64 ms=1970056 skip=11`; the additional failure was the memory regression fixed above. The final acceptance run held all four code/test hashes constant (`validation-source-stable.txt`).

Final staged packet, changed-file brand scan, whitespace check, exact diff stat, commit and report-copy identity are retained in `final-packet.log`, `diff-stat.txt` and `self_review.md`. Only the six allowed files changed; knowledge is one EOF NYHe section. Activities, Board API v1, fishing/kite split, public content gates, pins and runtime files remain untouched. Windows-specific native sharing/junction behavior and power-loss/zero-gap serving remain unmeasured. No production Pages output was built or removed.

STATUS: GO
