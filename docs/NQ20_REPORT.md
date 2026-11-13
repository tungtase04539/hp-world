# NQ20 — Bức tường niên khóa

BASE: `dca2e681ced61daac69584470e6bcc69097ea852` (HEAD captured before edits).
Branch: `mac/NQ20`. Native arm64 macOS, 2026-11-13.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NQ20` (E).
`dl` means `node "$E/deadline.mjs"`. Every long command was bounded.
The attached selector is
`/Users/macstudio/hp-world-work/macq/jobs/NQ20/incoming/inputs/box-attach/primer/test_select.mjs` (SELECTOR below).
All base comparisons use the pinned SHA; the local noibo ref was not a diff target.

The implementation, content and Node gates pass. **A4 fails:** both permitted
GPU attempts exhausted the shared Apple GPU lease wait before Chrome or the
capture script launched. There are no tier 1/3 PNGs, renderer measurements,
luma measurements or 2× Vietnamese crops. These required missing witnesses
prevent GO. Neither tier was retried and no other job's lease was recovered.

## Delivered behavior

Thirty original bilingual seed memories cover eight cohorts from 1950–1953
through 2020–2023. The wall signs each memory by cohort, never by a personal
signature. All visible labels and seed text live in `wall_seed.json` with equal
VI/EN placeholders. Template labels and school-name exceptions reuse NQ07's
registered table by reference.

The independent store uses `hp3d.nq.wall.v1`, keeps at most 300 entries by
default, accepts alumni only, canonicalizes school years, and enforces one
post per Vietnam calendar day including after reload. NQ07 rejects remain
unstored with unchanged storage bytes. Stored fields are exactly
`id,khoa,kind,tpl? or text?,day,at`; storage failures retain bounded memory
and return `persisted:false`. Access to the localStorage getter is guarded.

The renderer rechecks every stored message before `userText`, draws trusted
seeds through `contentText`, and formats headings/signatures with `uiFormat`.
It wraps by grapheme into at most four lines and obtains the overflow ellipsis
only from `ui.more`. One textured plane and one merged frame use 2 calls and
50 triangles at every tier in real Three's Node geometry traversal. Texture
sizes are T0 512×256, T1 1024×512, T2/T3 2048×1024. These are **Node geometry
measurements**, not GPU observations. Dispose also releases the canvas backing.

The dialog provides read-only browsing for guests/students. Alumni get
templates and, only with strict `canFreeSay() === true`, a textarea. Submission
rechecks identity, cohort and capability. Each successful post emits exactly
`{type:'board_post',surface:'wall',khoa,kind}`. Injected sync may be a function
or an object with `post(entry)`; both synchronous and asynchronous failures
are swallowed. Close/dispose remove listeners and restore focus; no timers
are created. All DOM text uses `setUiText`.

The QA page imports vendored Three, awaits local Be Vietnam Pro font loads,
and exposes the required readiness/tier/renderer/call/triangle/bounds/font
fields. The script uses playwright-core, an ephemeral 127.0.0.1 server, Metal,
gpulock, console/page/HTTP error collection, PNG pixel luma over the wall's
screen rectangle, and a 2× crop. Its native capture path remains unvalidated
because the lease was unavailable for both authorized attempts.

## Text-rule clarification

NQ07's `checkBoardText` unconditionally refuses `freeSay:false`, including
prepared text. The supplied render expression `freeSay: e.kind === 'free'`
would therefore suppress every template, contradicting the required template
rendering test. NQ20 validates/composes the template triple, then moderates
that trusted composition with a true internal permission. Free typing still
requires the actual strict capability at submission. Stored free/template
messages both pass `userText(checkBoardText(raw, ...))` at render; null skips
the mark. No NQ07 file or rule was changed.

## A0–A6 commands and results

| Gate | Command | Exit / evidence |
| --- | --- | --- |
| A0 | `git show "$BASE":<required path>` with all supplied regexes; `git log "$BASE"` for dependency merges | 0; 12/12 source patterns. `requires.json` also has 2 merge-history witnesses normalized to `NOIBO_MERGED NQ00/NQ07 <SHA> <subject>`; these are derived markers, not a claimed external dispatch log. |
| A0 reading | CLAUDE.md; relevant KNOWLEDGE entries; NQ00/NQ07/NQ07FU/TXP1a reports; DESIGN §2/§6/§7; TEXT_RULE | Read-only. No skills, installs or child agents. |
| A1 | `git grep -n -E 'readdir|opendir|function walk|walk\(|census|inventory|ls-files' "$BASE" -- tests tools` | 0; 1,382 hits, one decision per hit in `census.txt`, before any repo edit. No census fixture edits. |
| A2 base red | `dl 300 node --test --test-concurrency=1 tests/nq/nq20_wall.test.mjs` before implementation | 1 expected: exactly first test fails, 19 implementation-absent skips. `base-red_initial.tap`; final-test re-anchor on the detached pinned base has the same 1 failure/19 skips in `base-red.tap`. |
| A2 final | Same command on frozen implementation | 0: 20 passed, 0 failed/cancelled/skipped/TODO. `final.tap`. |
| Test mode | `dl 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/nq20_wall.test.mjs` | 0: same 20/0/0/0. `with-register.tap`. First statement self-loads register; repo imports are dynamic. |
| A3 regression | Exact explicit regression command below, plain and with register | 0 in both modes: 207 passed, 0 failed/skipped/TODO. `regress-plain.tap`, `regress.tap`; final index check: `regress-index.tap`, 207 passed, 0 failed/skipped/TODO, exit 0. |
| A3 content | `dl 300 node tools/check_i18n_content.mjs --ci` | 0; `i18n-content.log`. New table is fully bilingual. |
| A3 JS | `dl 300 node tools/check_i18n_js.mjs --ci` | 0 candidate and detached base. Same 9,071 strict findings; owner count alone grows 956→959 for three clean modules. `i18n-comparison.json`. |
| A3 brand | `dl 300 node tools/ci_brand_grep.mjs` | 0, including frozen sources; `brand-final.log`. |
| A3 text | `dl 300 node "$E/text_gate.mjs"` | 0. For each changed JS, `checkContent(f, releaseText(f,s).check, rules, s).errors=[]` and `scanBrandText` has 0 hits. `text_gate.json`. |
| A4 T1 | `dl 600 node tools/qa/gpulock.mjs run -- node tools/qa/nq/nq20_wall_shot.mjs --tier 1 --out "$E/shots"` | 1, lease wait exhausted before launch; `shot-tier1.log`. Required FAIL. |
| A4 T3 | Same command with `--tier 3` | 1, same pre-launch lease failure; `shot-tier3.log`. Required FAIL. |
| A5 selection | `dl 180 node "$SELECTOR" --base "$BASE" --json --no-cache` | 0; 371/1,630 selected, `full=false`. Adding the report preserves the identical selected set: `selection-final.json`, `selection-identity.json`. |
| A5 execution | `dl 2400 node "$SELECTOR" --base "$BASE" --run --no-cache` | 124 for the required attempt (incomplete); supplemental exit 1, complete: 3593 pass / 30 base/env fail / 16 existing skips. `selected.log`, `selected-retry.log`. |
| A6 | `node --check` on three JS modules and capture MJS; `dl 300 node "$E/a6.mjs"`; `git diff --check "$BASE"`; `git diff --stat "$BASE"` plus untracked inventory | 0; exact 8-file scope, 6/6 Provides, unchanged frozen bytes, ASCII runtime JS, 0 text/brand findings. `a6.json`, `provides.json`, `diff-stat.txt`. Final index census/hygiene and report-copy checks pass. |

The exact A3 file set is:

```sh
dl 1200 node --test --test-concurrency=1 \
  tests/nq/{nq00_contract,nq07_board}.test.mjs \
  tests/v2/{g23_client,g23_places}.test.mjs \
  tests/{rel1_worker_imports,a11_lm_budget,e10_hermetic_census,nx225_hermetic_census,asset1_brand_grep}.test.mjs \
  tests/i18n/nx131_js_scan.test.mjs tests/tools/script_hygiene.test.mjs
```

Base-red's only assertion failure is:

```text
second mark same VN day accepted: {"ok":true,"persisted":true}
```

The fallback uses the real NQ07 store with `sig:'alumni'`; its first post
passes and its 5/day quota exposes the second-post regression. The operation
log SHA-256 is identical in plain/preloaded final tests:
`d610986da4debcb00cb5ffefd8d2ad936c6d04cb4f4550e6845da458672b8f9e`;
adding one stored mark changes it.

Final review also found that a stored `tpl:null` row could throw before
retention was applied. The added assertion is red at 19 pass/1 fail
(`hydration-red.tap`); the guard skips the bad row, retains exactly `max`
valid entries and preserves writable storage. Final plain/preloaded tests
return to 20/0/0. This assertion was added after the selector had already
executed the NQ20 file. A separate malformed render-row assertion is also red
(`render-red.tap`, 19/1) before the matching render/UI guards. Its final
bytes are covered by both direct rechecks
and the final index regression/text/brand gates. The dependency graph and
selected file set are unchanged.

Literal selector result:

```text
TEST_SELECT pass=3593 fail=30 files=371 ms=2979123 skip=16
```

All 30 failures in the completed supplemental run reproduce on the pinned
base on this Mac and are `base/env`. No unverified failure remains. Error
messages and short actual/expected/operator diagnostics match after replacing
only the checkout root, the PID segment of `/proc/self/task/<pid>/`, and the
generated NX140 evidence-directory suffix.
`base_comparison.json` records every case and base command evidence. The new
NQ20 file passes all 20 tests inside the selector, with no skips/TODO.

The required 2,400-second attempt returned 124 during the server group. Its
raw line is retained as an **incomplete** result (371 is the planned file set):

```text
TEST_SELECT pass=1654 fail=24 files=371 ms=2398750 skip=12
```

The supplemental command is `dl 5400 node "$E/selector_retry.mjs"`. It invokes
the exact same attached selector, base and `--run --no-cache` flags, preserving
all 371 files, concurrency, assertions and thresholds. The wrapper bounds only
the two already-reproduced Linux-only hangs after their failures and after
their last test output, with fresh ancestry/cwd checks for each signal.
`retry_process.json`, `retry_result.json` and `retry_cleanup.jsonl` retain the
audit. This longer outer deadline is an explicit deviation from the original
2,400-second attempt. The full suite was never run.

Both existing native-origin browser tests that hit the GPU lease timeout in
the primary attempt pass headless in the supplemental run. A4 is separate:
its two NQ20 capture attempts were not repeated. Base comparisons include the
earlier matching lease failures in `base-nxjc.tap`.

| Selected existing file | Count | Identical base cause | Base evidence |
| --- | ---: | --- | --- |
| `server/test/i1a_economy.test.js` | 1 | Same missing Linux /work temporary root. | `base-server-known.tap` |
| `server/test/i1e_internal.test.js` | 1 | Same absent /proc/self/task/<pid>/children. | `base-server-known.tap` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | Same child-rss-ceiling/resource baseline and handler-observation assertions. | `base-server-known.tap` |
| `server/test/nx170_actor_gate.test.js` | 1 | Same existing owned eligibility census gap/count. | `base-server-known.tap` |
| `server/test/nx196_platform_gate.test.js` | 1 | Same existing platform policy census gap/count. | `base-server-known.tap` |
| `server/test/nx197_social_gate.test.js` | 1 | Same existing social policy census gap/count. | `base-server-known.tap` |
| `server/test/nx203_safety_routes.test.js` | 1 | Same existing safety route census gap/count. | `base-server-known.tap` |
| `tests/fix2fu_watchdog.test.mjs` | 3 | Linux /proc is absent; post-failure timers were bounded with audited descendant cleanup. | `base-fix2.tap` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Python supervisor requires the missing Linux prctl symbol. | `base-selected-known.tap` |
| `tests/pages/build_pages.test.mjs` | 2 | Same existing release source-context refusals; deploy checks use fixtures/stubs. | `base-selected-known.tap` |
| `tests/pages/glb_parts.test.mjs` | 1 | Same existing release plan source-context refusals. | `base-selected-known.tap` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | Same Git barrier/helper lifetime and interruption assertions. | `base-selected-known.tap` |
| `tests/v2/i1e_activation.test.mjs` | 1 | Same /proc scan failure before detached-fixture cleanup. | `base-i1e-activation.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | Migration supervisor explicitly requires Linux. | `base-selected-known.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Same startup cancellation/lifetime and unsupported-darwin supervisor failures. | `base-selected-known.tap` |
| `tests/v2/sevb_shelter.test.mjs` | 1 | Same historical-diff non-ASCII assertion on unchanged baseline history. | `base-sevb.tap` |

Base comparisons ran from the detached pinned checkout `E/base-control`, with
only the same preinstalled server/QA dependency directories linked by reference.
The failing-file-only commands and exit codes are preserved in
`commands.jsonl`/`exits.jsonl`: bounded FIX2FU (20 s), known root/pages/migration
cases (1,200 s), native origin (600 s), I1e activation (180 s), SEVb (300 s),
and the seven server files (900 s). No installs or full-suite run were used.


## Provides and witnesses

Every required `export function NAME\(` regex passes (`provides.json`).

| Export | Runtime witness |
| --- | --- |
| `createWallStore` | Failing-first daily quota, midnight/reload, NQ07 rejection, school restoration, role/capability/whitelist, bounded memory and corrupt storage tests. |
| `parseKhoa` | Canonical dash, 1920 boundary, 2–4 years, invalid forms and VN-year rollover. |
| `groupByKhoa` | Exact year order and membership, newest stored marks before seeds, unchanged inputs. |
| `mountWall` | Injected real vendored Three at T0–T3, 2 calls/50 triangles, update keeps resources, every geometry/material/texture disposed once, group detached and canvas cleared. |
| `drawWall` | Stored 140-code-point NFD Vietnamese becomes lossless NFC lines, each bounded and never starting with a combining mark; runtime brands never reach canvas; template composition, 8×4 cap, ellipsis and operation hash. |
| `createWallUI` | Read-only non-alumni, capability checks on open/submit, one event, sync rejection, Escape/reopen/focus and zero remaining listeners. No timers exist. |

## NQ13 / NQ15 open integration points

NQ13 owns guarded mounting under `?nq2011=1`, default OFF. Nothing in an
existing module imports this addition. Choose the world/hallway placement,
scale and facing; `at` is the wall center and yaw is in degrees like NQ00.
The unscaled face is 12×6 m. Pass registered wall/template tables by reference,
an injected `getRole() -> {role,khoa}`, and the real freeSay capability.
After post/sync changes, regroup and call `update(panels)`; dispose when leaving.
The canvas displays the first eight panels and four marks per panel; the
dialog can read every panel. NQ13 may choose a visible panel window. Remount
for language changes because mount's `lang` is fixed.

NQ15 owns the server adapter and remote panel input. `sync(entry)` or
`sync.post(entry)` receives the whitelisted local entry plus `surface:'wall'`.
There are no fetch/WebSocket calls in NQ20 feature code, and no NQ18 storage
reads. DESIGN §7's November 20 server integration remains required downstream;
its flag stays OFF until the owner's activation instruction.

## Scope, cleanup and self-review

Only the eight WRITE_SET files are committed. No screenshots, baselines,
censuses, NQ00/NQ02/NQ07/NQ18 files or KNOWLEDGE.md were edited. Incidental:
none. Diag/waterbfs/tour are N/A: this package is not mounted into the game.
Initial source snapshots are retained. The final malformed-template hydration
guards and QA typed-title correction completed at `2026-11-13T00:15:37.079Z`, before T+110;
`feature_freeze.json` and the final hash check preserve the seven code/content/
test/tool files. Remaining work was validation, documentation and commit.

The selected watchdog and I1e smoke fixtures failed on `/proc` and then held
their processes open. Only recorded descendants of this job's command roots,
with fresh ancestry and a cwd inside this worktree or E, were signalled.
`owned_cleanup.jsonl` and `signals.jsonl` preserve each audit. No process was
selected by port, name, base SHA or a broad command-line match. No other job's
processes, ports or temporary files were touched. One base FIX2FU worker remains orphaned (recorded PID 34675, PPID 1,
original start `Fri Nov 13 05:54:21 2026`, cwd `E/base-control`). The first
timeout helper sent an authorized SIGTERM while ancestry was intact, then
its parent exited before the worker finished. No further signal was sent:
MAC HOST RULES require current shell ancestry as well as a job cwd. This
fixture needs host-owner review; the detached checkout is retained to preserve
its cwd and evidence. See `base-watchdog-orphan.json`. The original helper is
preserved as `deadline_initial.mjs`; subsequent deadline cleanup kills verified
leaves before ancestors. `primary-timeout-cleanup.json` confirms the required
selector timeout itself left no surviving audited descendants.

`self_review.md` rereads TASK/A0–A6 and records PASS/FAIL, commands and evidence.
A4 is an unresolved required FAIL, so the final status is NO-GO despite green
deliverable Node gates. No push, deploy, release, secret access, paid API,
installation or child agent was used.

## NQ20 (2026-11-13)

Giữ quota ngày VN trong store riêng và kiểm duyệt lại khi render để dữ liệu
lưu cũ không đi thẳng vào canvas. JSON cần được đăng ký nơi import rồi truyền
theo tham chiếu; đo/cắt theo grapheme và mint UiText giữ được dấu tiếng Việt.
Câu mẫu cần xác minh ID rồi kiểm duyệt nội dung đã ghép, vì NQ07 coi freeSay
là quyền gọi bộ lọc chứ không nhận biết loại mẫu. Khi GPU lease không có,
ghi rõ thiếu ảnh thay vì suy diễn từ phép đo hình học Node. Dọn fixture cần
kiểm ancestry/cwd trước từng signal, khi quan hệ cha vẫn còn sống.
KNOWLEDGE.md is read-only; the lesson is recorded here.

STATUS: NO-GO: A4 Metal shots and 2× crops remain unverified after GPU lease timeouts; one base watchdog fixture remains orphaned
