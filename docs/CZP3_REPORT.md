# CZP3 — private NX106 catalog scratch census

BASE: `68a64a1c6281361cc10f8b5d96b53d89cf637d4e`, recorded from HEAD before edits. Branch: `mac/CZP3`.
Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/CZP3`. Native darwin/arm64, Node v24.22.2.

## Root cause and change

The NX106 test compared all `hp-pages-catalog-*` entries in the shared `os.tmpdir()`. Another Pages process could create or remove its own scratch directory between snapshots, making this test fail even though its own builds cleaned up. Production `readCatalogBlobs` already removes its own directory in `finally` and is unchanged.

The task-supplied NX301 trace added `hp-pages-catalog-TbXTgr`; `docs/NX301_REPORT.md:69` records the extra BASE-only catalog entry. `docs/NX269_REPORT.md:93` records a continuation failure followed by an exact-file BASE pass. `docs/NX286_REPORT.md:128` records the shared-temp comparison and a passing private-TMPDIR rerun. These observations fit cross-process census interference.

Only the catalog/refusal test block changes. It creates a private `hp-nx106-tmp-*` root, saves all three previous environment values, sets TMPDIR/TMP/TEMP before fixture construction and every planBuild/buildPages, and counts catalog names only under that root. Unconditional assertions verify `os.tmpdir() === tmpRoot` after switching and the original result after restoring. Missing environment variables are deleted again; set values are restored exactly. The root is removed in `finally`.

The comparison helper retains the original `deepEqual` assertion and message after every refusal. A fake `hp-pages-catalog-leak` created between snapshots must raise ERR_ASSERTION with that exact entry as its actual census; removing it makes the same helper pass. No leaked names are filtered from this private census.

An inline foreign Node child keeps at least one catalog directory present in the real temp root, creates each next name before removing the previous one, and rotates every 100 ms for at least 30 s. Every file run also has the external 10 ms helper used for BASE reproduction. Before SIGTERM, the test verifies a fresh child PID/parent-PID/cwd handshake, awaits its close event and removes only its unique directory prefix. The three inline witnesses ran at least 30021 ms; their largest observed rotation gap was 105 ms. Each run asserts exact environment restoration and root removal.

The runtime tmpdir assertion is unconditional on darwin/linux/win32; this job executes darwin/arm64. `os-tmpdir-source.txt` records this Node build's implementation, including direct per-call TEMP/TMP reads on Windows. No Linux or Windows execution is claimed here.

## Failing-first and focused evidence

All three source REQUIRES match the pinned BASE (`requires.json`). Pre-edit `git grep` results are in `census.txt`; the E10 allow row is unchanged.

The unchanged BASE ran with the external rotating helper before any source edit: `base-red.tap` is **0 pass / 1 fail / 0 skip**, exactly the original `catalog scratch is cleaned after refusals` assertion at line 1013, with different foreign-directory generations. It is an assertion failure, with no timeout or skip. `base-red-foreign.log` records >=30 s and helper reaping.

The same named-test command after the fix is **1/0/0**, in `final-green.tap`; `final-green-foreign.log` records the same external witness. Both commands use:

`dl 900 node "$E/foreign-run.mjs" node --test --test-reporter=tap --test-concurrency=1 --test-name-pattern="NX106 catalog batches" tests/pages/build_pages.test.mjs`

Here `dl N ...` means `node "$E/deadline.mjs" N ...`. The owned-process deadline wrapper launches a detached group, verifies ancestry/cwd before signalling, and uses exit 124 for a timeout. No required command timed out.

The required focused command `dl 900 node --test --test-reporter=tap --test-concurrency=1 --test-timeout=840000 --test-name-pattern="NX106" tests/pages/build_pages.test.mjs` is **2/0/0**, exit 0 (`a2-focused.tap`). The changed case also passes with `--import ./tests/net/register.mjs`: **1/0/0**, exit 0 (`final-registered.tap`).

## Whole-file CI command, three runs

Each run uses `dl 1800 node "$E/foreign-run.mjs" node --test --test-reporter=tap --test-concurrency=1 tests/pages/build_pages.test.mjs`. Counts are pass/fail/skip; the added reporter changes only output formatting.

| Run | Pass | Fail | Skip | NX106 | Exit | Evidence |
| --- | ---: | ---: | ---: | --- | ---: | --- |
| 1 | 32 | 2 | 0 | 2/2 | 1 | `a3-file-1.tap`, `a3-file-1.stderr.log` |
| 2 | 32 | 2 | 0 | 2/2 | 1 | `a3-file-2.tap`, `a3-file-2.stderr.log` |
| 3 | 32 | 2 | 0 | 2/2 | 1 | `a3-file-3.tap`, `a3-file-3.stderr.log` |

The only remaining failures in every run are these exact inherited cases:

- `kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD`.
- `deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản`.

The detached pinned BASE whole-file control is **31/3/0**, exit 1 (`base-file.tap`): those same two cases plus the original NX106 shared-temp failure. The two remaining failure blocks in all three candidate runs match BASE byte for byte after removing only duration and checkout-path differences (`pages-inherited-comparison.json`). They are base/env under the Mac rule, not CZP3 regressions.

## Neighbours and selected regression

- `dl 1200 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs`: **8/0/0**, exit 0 (`a4-census.tap`). BASE also **8/0/0** (`base-census.tap`).
- `dl 900 node --test --test-reporter=tap --test-concurrency=1 tests/pages/nx224_git_batch.test.mjs`: **1/0/0**, exit 0 (`a4-nx224.tap`).
- `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 68a64a1c6281361cc10f8b5d96b53d89cf637d4e --json --no-cache`: exit 0; `selection.json` has **full=false**, 38/1592 files.
- `dl 2700 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 68a64a1c6281361cc10f8b5d96b53d89cf637d4e --run --no-cache`: exit 1 from inherited cases only, completed before commit (`test-select.log`). Literal footer:

```text
TEST_SELECT pass=604 fail=15 files=38 ms=576363 skip=10
```

The 10 existing skips comprise two attachment opt-ins and eight Python/Pillow-dependent cases; `test-select.log` retains their names and reasons. No NX106 case is skipped.

All 15 selected failures have the same named diagnostic on the detached pinned BASE; `selected-inherited-comparison.json` records every name, normalized message hash and zero unresolved rows. Checkout paths and reporter indentation are normalized for this cross-reporter comparison. Exact non-Pages control commands, loader modes, counts and TAP paths are in `base-controls-results.json`; the Pages command is in `base-results.json`. The inherited list is:

- `tests/nx86_mackit_negative_fixture.test.mjs` (4): `NX86 actual original consumer passes inside a three-slot outer environment`; `NX86 supervisor reaps detached descendants and removes owned fixtures on failure`; `NX86 supervisor reaps detached descendants and removes owned fixtures on abort`; `NX86 supervisor reaps detached descendants and removes owned fixtures on deadline`.
- `tests/v2/g16a_ingestion.test.mjs` (1): `G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps`.
- `tests/v2/nx07_migration_scope.test.mjs` (2): `NX07 migration scope: migration 220 target accepts current catch-up`; `NX07 migration scope: G9r migration 240 target accepts current catch-up`.
- `tests/v2/nx46_so_release_metadata.test.mjs` (1): `NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs`.
- `tests/v2/nx48_asset_manifest.test.mjs` (1): `NX48 SHA-256 object-format repositories use their Git blob algorithm`.
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs` (4): `NX75 lifetime: actual NX07 target cancellation drains startup before the next target`; `NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts`; `NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection`; `NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal`.
- `tests/pages/build_pages.test.mjs` (2): `kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD`; `deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản`.

NX86 and NX07/NX75 require unavailable Linux supervisor primitives; G16a/NX46 disagree with existing generated art; NX48 rejects the existing SHA-256 manifest pin; the Pages pair retains existing source-context refusals. No inherited input, fixture, product gate or assertion was changed.

## Scope, cleanup and review

Only `tests/pages/build_pages.test.mjs` and this report change. The 68849 bytes preceding the catalog test are byte-identical to BASE (SHA-256 `76074d694bd6988e083b4273aedcca8d660da9ce361d363750eedb4941783759`), including the entire scaled memory test and fixture helper. The original catalog build/refusal body is also byte-identical after substituting only the shared comparison calls (`scope.json`). Product scratch handling, manifest, all other tests, thresholds, timeouts and memory criteria remain unchanged. The E10 row stays valid without a census allowance edit.

`cleanup.json` verifies every recorded private root and uniquely owned foreign prefix is gone, and the repo/E report copies match. The foreign children are killed only after ownership verification and awaited through close. The detached BASE control checkout is removed after validation. `self_review.md` maps TASK 1–4 and A0–A6 to commands and evidence as the final step. Commit is restricted to the current branch and the two WRITE_SET files, with the requested Vietnamese subject and co-author trailer. No push, actual deployment/release, downloads, credential access, GPU run or child agent was used; the existing deploy test uses its local dry-run stub.

## CZP3 (2026-11-13)

- Kiểm kê scratch của test phải giới hạn trong root do chính test sở hữu. Lưu/phục hồi chính xác TMPDIR/TMP/TEMP trong finally và xác nhận os.tmpdir() đọc lại môi trường trước khi gọi builder.
- Cùng helper deepEqual phải bắt được thư mục catalog rò rỉ giả, đồng thời vẫn xanh khi tiến trình khác liên tục đổi tên catalog ngoài root riêng. Không quét/xóa scratch của job khác và không nới tiêu chí bộ nhớ để chữa flake kiểm kê.
- Bằng chứng CZP3: BASE đỏ đúng assertion ở dòng 1013, bản sửa xanh với helper ngoại >=30 s, ba lượt CI giữ cả hai NX106 xanh, các lỗi còn lại khớp detached BASE. KNOWLEDGE.md giữ read-only; mục này sẵn để chủ nhánh nối vào sổ tay.

STATUS: GO
