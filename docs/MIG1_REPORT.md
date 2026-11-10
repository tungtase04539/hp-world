# MIG1 — Mac orchestration port

Date: 2026-11-10. Branch: `mac/MIG1`. Runtime: native darwin/arm64, Node v24.22.2.
Base: `3d0fb211f8d0e0f2a5121a0dc254b96c7aca2e31`.

The offline port is implemented and reviewable. **Live cutover is NO-GO.** The
supplied export omits runtime queues/history and several verification inputs;
existing orchestration and selected repository checks still fail. No push,
deploy, release, owner login, VPS connection, live daemon start or real AI job
was performed. All process launches for the new regressions were self-authored
Node fixtures; no child agents were used.

## Delivered changes

- Copied 10,246 of the 10,250 export files to `~/hp-port-mac`; four
  credential-related evidence JSON files were omitted. `~/hp-port` was never
  edited. Archived game worktrees/evidence stay in the staging copy and are
  excluded from the install payload.
- Added one configuration source in env.mjs with an env.sh bridge, GNU tool PATH,
  code/state roots, temporary paths and account selection. Migrated active script
  path literals, removed Git Bash executable/path-conversion assumptions and
  replaced PowerShell process/memory/disk/PID operations with sys.mjs/sys.sh.
- Made default/mac/capability host jobs local. Missing x20/cx homes log a fallback
  to the Mac account. Updated both repository Codex wrappers for configured
  account/bin/work paths, POSIX admission and owned process-group cleanup; their
  existing journal/deadline behavior remains covered by focused tests.
- Reused mac-kit Apple locking with three independent slots and nested leases,
  Metal translation and inherited compatibility hooks. Added finite nohup
  start/stop control with logs, PID/start/command ownership, caffeinate and dry
  plans. Tests exercise start/idempotence/stop using one fake worker only.
- Added a bounded review file broker because its external primer helper was
  absent. Read roots resolve symlinks before authorization. No credential file
  was opened by verification.
- Materialized configured paths in 759 of 1,395 inspected copied spec/args/pending
  descriptors. Historical logs, running/done records, cursors and encoded
  overlap metadata are preserved. Normalized CRLF in 96 copied archived shell
  files so their syntax can be checked on macOS.
- Added the migration runbook, runtime install list, copied-state verifier and
  fails-on-base regression. Updated existing test harness bindings/fixture flags
  to exercise the portable code without changing their accounting/deadline
  assertions. No fabricated OPS2 baseline was introduced.

The install payload is **340 files**, enumerated in
`phaseD/runtime-files.list`. Per-file source-to-port additions/deletions, byte
sizes and line counts are in [MIG1_FILE_COUNTS.tsv](MIG1_FILE_COUNTS.tsv), including
staged state/archive changes; the Git payload excludes that state/archive data.
The current inventory records 1172 changed/new files across
staging and the repository. Empty line-count deltas on archive scripts denote
line-ending conversion. This appendix compares with the export for orchestration
files and with the requested Git base for repository files.

Homebrew installed/confirmed: coreutils 9.12_1, gnu-sed 4.10, findutils 4.11.0,
grep 3.12, gawk 5.4.1, gnu-tar 1.35_1 and Bash 5.3.20. GNU sed/awk/stat resolution
was checked after sourcing env.sh. No sudo or shell-profile edits were used.

## Validation

| Check | Result |
| --- | --- |
| Every copied .mjs | 3924 node --check, zero failures |
| Every copied .sh | 437 Homebrew bash -n, zero failures |
| New Mac regressions | 12 pass, zero fail/skip |
| Final related wrapper + Mac regressions | 105 pass, zero fail/skip |
| Existing orchestration tests | 27 files; 252 pass, 7 fail, 1 skip |
| Final mac-kit focused check | 24 pass, zero fail/skip; CPU leases only |
| Required regression on base | 1 expected failure: old Mac admission invokes PowerShell |
| Six-daemon copied-state pass | depsd/stallwatch/specq/overflow/hostq exit 0; selfcheck exit 1 diagnostic |
| Start/stop dry plans | both exit 0; no live daemons started |
| Required selected repository run | completed, full=no; line below |

`TEST_SELECT pass=452 fail=56 files=47 ms=389331 skip=22`

Selector command: `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 3d0fb211f8d0e0f2a5121a0dc254b96c7aca2e31 --run --concurrency 1 --test-timeout 120000`.
Every long command had an outer timeout. No full game suite or archived game test
suite was run. The 27 files are the existing orchestration tests at the runtime
roots and their box/jobs/tests subdirectories, rather than embedded historical
copies of the application suites.

The first selected run stalled after an existing I1e watchdog fixture used /proc
on macOS and left its fake child/grandchild alive. Both were stopped only after
checking selector ancestry, PID/start identity and the exact MIG1 fixture path;
see selector-owned-cleanup.json. The final selector uses the same narrowly scoped
fixture cleanup monitor, records any such cleanup separately and retains the
original test failure. It does not change the selector or weaken a test.

Final focused wrapper checks resolve the import-binding failures exposed by the
initial selector; all 105 related tests now pass. The raw initial selector line
was `TEST_SELECT pass=410 fail=75 files=45 ms=1134883 skip=22`; it is retained in
test-select-initial.log. Do not interpret any remaining selected failures as
inherited without a matching baseline reproduction. The report makes no blanket
baseline-equivalence or GPU/performance claim.

Existing orchestration failures retained:

- `phaseD/box/overflow.next.test.mjs`: 2 failure(s): Mac flag absent: old and next overflow host decisions match on the same fake queue; actual old and next overflow state functions agree disabled; enabled capabilities stay out of BOX ready pool.
- `phaseD/gpusmoke.test.mjs`: 1 failure(s): máy chủ tĩnh python -I: phục vụ đúng thư mục, tắt sạch.
- `phaseD/jobs/hostq.next.test.mjs`: 1 failure(s): Mac flag absent: old and next hostq produce identical decisions on mixed fake queues.
- `phaseD/ops2.fails-on-base.test.mjs`: 1 failure(s): regression: spec of 12289 bytes cannot be published after SPECCHK.
- `phaseD/stallwatch.next.test.mjs`: 1 failure(s): util line is identical to live when Mac is disabled, and Mac jobs are split out only when enabled.
- `phaseD/tests/specq.test.mjs`: 1 failure(s): parseDraft đọc phụ thuộc + kiểm WAIT_LOG/ARGS trên bản nháp thật G3a, G3g.

Four failures need the absent original OPS2 baseline bundle; the real G3 draft
inputs are absent too. The old OPS2 oversize-spec rejection assertion conflicts
with the supplied live policy (warn and enqueue), so queue policy was preserved.
The 300-parallel-request Python static-server test sees ECONNRESET on this Mac;
its server implementation was preserved and the native listen backlog limit is
128. No privileged OS tuning or assertion relaxation was attempted. This remains
a real Mac verification limitation, not a passing smoke check.

The six one-pass runs copied supplied state JSON and added labeled fixture gates
and queue records. DEPS_OK was emitted for the fixture, overflow reached its dry
take path, and hostq left its job pending without claiming or evaluating shell
code. The verifier blocks remote/provider commands and actual account IO.
selfcheck reports stopped daemons and missing real history/dependency records;
that diagnostic is expected in this isolated copy, and is not a healthy pipeline
certificate. Actual runtime queues, final_gate.log and advreview/state were not
in the supplied export. See dry-once-final/result.json and its individual logs.

An initial CPU lease test attempted the default shared lock namespace and timed
out; the path was being captured too early. The port now honors the per-test lock
root dynamically, and all final lease runs use isolated fixture namespaces. No
real GPU operation or rendering measurement was attempted by MIG1.

## Manual completion and risks

Follow [MIGRATE_MAC.md](../phaseD/MIGRATE_MAC.md) in the repository, or
`phaseD/MIGRATE_MAC.md` in the staging payload. Before cutover the owner must:

1. Stop and checkpoint the laptop orchestration, supply the missing non-secret
   queues/logs/cursors/spec inputs/advreview state and reconcile every running
   job. Restore the original OPS2 baseline/draft artifacts for their checks.
2. Integrate the wrapper changes and install the listed runtime code into the
   final Mac layout while queues remain paused; migrate paths on an isolated
   state copy and preserve log offsets/provenance.
3. Complete Mac Codex/Claude Code logins and separate API/SSH provisioning;
   install locked advreview dependencies; prepare Docker or OrbStack and the
   reviewed images. Container architecture compatibility remains unverified.
4. Resolve the static-server burst failure and remaining selected repository
   gates, rerun verification against the complete state, then use one reviewed
   CPU canary before any GPU, provider or VPS canary. This job did not exercise
   those authenticated paths.

blackidle.ps1, gpuguard.ps1 and stayawake.ps1 are intentionally unported;
caffeinate covers sleep. keywatch is retired and Windows production wrappers
ship_server/ship_ui3 refuse execution. Releases need a separate migration.
Historical one-off scripts retain their existing unquoted-path assumptions;
the requested default Mac roots have no spaces. The shared env bridge itself
is tested with spaces and apostrophes. Archives are not executable install input.

The final report and raw evidence live in the job output directory. Key evidence:
copy-inventory.json, path-migration.json, syntax-results.json,
existing-test-results.json, existing-tests/, mac-final-focused.log,
mackit-final.log, fails-on-base.log, test-select.log, selector-owned-cleanup.json, selector-final-owned-cleanup.json,
dry-once-final/, start-plan.log, stop-plan.log and MIG1_FILE_COUNTS.tsv.

STATUS: NO-GO: missing live migration state and unresolved orchestration/selected checks; owner cutover and authenticated canaries remain pending.

## MIG1F — vòng sửa tương thích Windows, 2026-11-10

Nhánh thực hiện: `mac/MIG1F`; base được giao:
`59069f695b24cdd6e0e794582cddff966079386b`. Phạm vi chỉ gồm mặc định
Codex, điều kiện chạy test theo nền tảng/đầu vào và bằng chứng kiểm thử MIG1.
Kết luận của phần MIG1 phía trên là lịch sử; lần này không thử chuyển pipeline.

- Windows dùng lại bản npm Codex 0.162.1 ở
  `~/AppData/Roaming/npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe`
  và home `~/.codex-hp`, cùng vị trí trong `git show noibo:tools/ai/oa_codex.mjs`.
  Mac giữ `codex` và `~/.codex-mac`. `HPW_CODEX_BIN`, `HPW_CODEX_HOME` và
  lựa chọn `HP_CODEX_HOME` vẫn được tôn trọng; không đọc account material.
  Admission Windows trong `oa_codex_retry.mjs` đã có nhánh PowerShell riêng,
  không cần sửa runtime; NX15 nay ghim cả câu lệnh CIM và các tham số cũ.
- Các test dùng Homebrew Bash, symlink thật, process group POSIX và Apple GPU
  leases có `skip: process.platform !== 'darwin'`. Các kiểm tra thuần vẫn chạy:
  chọn account, parser ps/vm_stat/df giả, PID reuse, daemon plan, usage journal,
  deadline/admission Windows và byte size. Test account xử lý đúng trường hợp
  home `cx` chính là default Windows, không gắn cứng giả định hai home khác nhau.
- Helper OPS2 lấy mã từ checkout (`HPW_SCRIPT_PD`), không yêu cầu cài bản mã thứ
  hai ở `HPW_WORK/phaseD`. Snapshot cũ có thể cấp bằng `OPS2_BASE_DIR`; thiếu
  snapshot thì test parity báo `base/env` và skip trước khi đọc. Không chế tạo
  baseline OPS2 hoặc đổi quyết định của hostq/overflow/stallwatch.
- Specq báo rõ thiếu bản nháp G3/đề SPEC_XB8. Assertion thuần về dependency và
  UTF-8 size được tách để vẫn chạy. Assertion OPS2 cũ đòi reject 12289 bytes
  xung đột chính sách WARN + enqueue đã giao; nó chỉ còn kiểm snapshot OPS2
  khi có đầu vào đó. Test `specq.next` vẫn chạy với cả host/box, 12288/12289
  bytes và tiếng Việt, bảo vệ chính sách hiện tại.
- Gpusmoke vẫn kiểm Python phục vụ đúng thư mục, MIME/404 và tắt sạch. Chỉ
  phép thử 300 request đồng thời bị skip khi thiếu Python hoặc backlog/file
  descriptors. Mac này có `kern.ipc.somaxconn=128`, thấp hơn backlog 512 của
  fixture. Khi đủ giới hạn, assertion 300 phản hồi đều 200 vẫn giữ nguyên.
  Không đổi máy chủ, giới hạn OS hoặc chạy GPU thật.

### Trước/sau và hồi quy

Mọi log/bản nguồn đối chiếu nằm trong
`/Users/macstudio/hp-world-work/jobs-out/MIG1F/`. Các lượt dùng timeout ngoài,
`--test-concurrency=1`, `--test-timeout=60000`, temp riêng trong thư mục kết quả.
`HPW_WORK`/`HPW_PD`/`HPW_REPO` trỏ vào checkout đang kiểm;
`HPW_LOCAL_MAC=0` chỉ mô phỏng làn laptop cho các fixture OPS2 cũ. Test local Mac
tự đặt `HPW_LOCAL_MAC=1`. Không khởi động daemon thật hoặc tác tử AI.

| Kiểm tra | Trước (base 59069f69) | Sau MIG1F |
| --- | --- | --- |
| 11 tệp liên quan (wrapper/Mac/OPS2/specq/gpusmoke) | 146 pass, 9 fail, 1 skip | 151 pass, 0 fail, 10 skip |
| NX16 win32 defaults, test mới phủ lên base | 0 pass, 1 fail, 0 skip: `.codex-mac` thay vì `.codex-hp` | pass, gồm đúng đường dẫn exe npm |
| NX16 toàn tệp, gồm 3 mutation parser | 22 pass | 24 pass, 0 fail/skip |
| Giả lập `process.platform=win32`, 4 tệp có test Mac/hostq | không áp dụng | 6 pass, 0 fail, 15 skip |
| `node --check` các tệp JS đổi | không áp dụng | 14 tệp pass |

Log: `base-59069-before.log`, `touched-final.log`, `fails-on-base.log`,
`nx16-final.log`, `win32-gates-final.log`, `syntax-results.json`.
Lượt đầu thừa kế roots mặc định, thử đọc các module phaseD ngoài checkout
(không có) và tạo temp fixture dưới `HPW_WORK/tmp`; hook dọn của test đã dọn
các fixture đó. Các lượt sau gắn roots vào checkout và temp vào thư mục kết quả.
Giữ `touched-before.log` để đối chiếu, không dùng nó làm số trước/sau. Chín lỗi của
snapshot sạch gồm bảy lỗi MIG1 đã liệt kê và hai test thiếu `SPEC_XB8.md` trên
checkout này. Một lượt giữa phát hiện fixture mutation NX16 chưa chép env.mjs;
đã bổ sung file cấu hình thật vào fixture và chạy lại đủ ba mutation, đều đỏ
đúng assertion khi làm hỏng accounting.

### Bằng chứng baseline parity

`noibo` được cố định ở `433f29fb31f08504640c06474356f834e1619163` khi kiểm.
Ref này không chứa runtime/test orchestration `hostq`, `overflow`, `stallwatch`
hoặc helper OPS2; chúng được đưa vào Git trong MIG1. Vì vậy không có phép chạy
nguyên trạng các test đó trên noibo. `noibo-parity-overlay/` dùng đúng overlay
chỉ đọc từ 59069f69 để gọi các probe cũ; `baseline-provenance.json` ghi từng
file, ref nguồn và SHA-256. Đây là bằng chứng lỗi đầu vào của harness, không
phải chứng nhận quyết định runtime cũ/mới giống nhau.

| Probe cũ chưa sửa | Base 59069f69 | Noibo + overlay đã ghi nguồn | MIG1F khi thiếu đầu vào |
| --- | --- | --- | --- |
| hostq, Mac flag absent | ENOENT `OPS2/base/phaseD/jobs/hostq.sh` | cùng ENOENT | skip `base/env` |
| overflow, Mac flag absent | ENOENT `OPS2/base/phaseD/box/overflow.mjs` | cùng ENOENT | skip `base/env` |
| overflow, actual state parity | cùng snapshot overflow thiếu | cùng ENOENT | skip `base/env` |
| stallwatch, util parity | ENOENT `OPS2/base/phaseD/stallwatch.mjs` | cùng ENOENT | skip `base/env` |

`noibo-parity.log`: 0 pass, 4 fail, không skip trước sửa. Tên lỗi, mã ENOENT
và đường dẫn tương đối thiếu giống base; chỉ prefix thư mục kiểm khác.
Không ghi các test thiếu snapshot là PASS. Các assertion so sánh giữ nguyên
và chạy khi được cấp snapshot. Lỗi oversize OPS2 cũng tái hiện trên base
(`oversize spec was enqueued`); không đổi chính sách hàng đợi để làm xanh
assertion lịch sử. Các đầu vào thật còn thiếu vẫn thuộc phần việc cutover.

### Bộ chọn test bắt buộc

Lệnh bắt buộc (timeout ngoài 900 s, roots/temp như trên):

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 59069f695b24cdd6e0e794582cddff966079386b --run --concurrency 1 --test-timeout 60000
```

Lượt đầu: `TEST_SELECT pass=316 fail=18 files=28 ms=416692 skip=10`,
`full=no`, chọn 28/1247 tệp. Census phát hiện thêm đường dẫn giả của NX16;
đã dùng helper `env_gate.pathHas` có sẵn cho dependency journal trong checkout,
khai báo contract của fixture với census mà không skip kiểm tra Windows.
Fixture mutation chép cả dependency helper; NX16 cuối vẫn 24/24.

Đối chiếu sáu tệp lỗi trên **mã base 59069f69 thật**, thay tạm đúng 15 tệp
đổi bằng `git show`, chạy riêng các trường hợp được chọn rồi khôi phục mọi byte
bản sửa trong `finally` (`baseline-restoration.json`: 15/15 đúng SHA-256):

| Nhóm lỗi còn lại | Lượt base trên Mac | Phân loại |
| --- | --- | --- |
| E10 census | 2 pass, 1 fail; chỉ `tests/npc5/nk1b.test.mjs: host path` | `base/env` |
| G3a/G3c/I1e/NX21 | 47 pass, 15 fail, 0 skip; cùng `NX21_CRANE_LAYOUT` khung 390×844 và ENOENT `/proc` | `base/env` |
| Hai trường hợp build_pages được chọn | 0 pass, 2 fail, 0 skip; cùng source-context/ref errors và exit 1 thay vì 2 ở dry-run với stub_wrangler | `base/env` |

Log: `selected-base-root.log`, `selected-base-v2.log`,
`selected-base-pages.log`, `selected-base-results.json`. Phép thử dry-run chỉ
dùng `stub_wrangler`, không gọi tài khoản Cloudflare hoặc phát hành. Dọn fixture
I1e sau lỗi bằng PID/parent/start/command đã quan sát thuộc lượt kiểm; cả lỗi
assertion và log cleanup vẫn giữ. Không sửa `/proc`, watchdog, game, census
hoặc build rules để làm xanh. Không chạy full suite.

Kết quả bộ chọn cuối:
`TEST_SELECT pass=316 fail=18 files=28 ms=353881 skip=10` (`full=no`).
`test-select-final.log`/`test-select-final-result.json` giữ exit 1 của selector.
`selected-failure-comparison.json` xác nhận cùng tên các trường hợp lỗi với base,
census chỉ còn NPC5, và đủ 1629 dòng diagnostic dạng quoted của hai lỗi Pages
giống nhau. Toàn bộ 18 lỗi còn lại được ghi `base/env`; không có lỗi mới của
deliverable. `owned-cleanup-verified.json` xác nhận sáu PID fixture của ba lượt
đã dừng, đối chiếu cả start/command để tránh nhầm PID tái sử dụng.

**GO cho vòng sửa MIG1F.** Mặc định Windows được khôi phục, test mới đỏ trên base
và xanh trên bản sửa; test liên quan 151 pass/0 fail, 10 skip có lý do. Giả lập
win32 đạt 6 pass/0 fail/15 skip; chưa chạy pipeline thật trên laptop. Giới hạn
thiếu snapshot OPS2 và dữ liệu cutover không được coi là chứng nhận parity/live
health. Quyết định live cutover của MIG1 phía trên vẫn chưa thay đổi.
`KNOWLEDGE.md` giữ nguyên vì không có kỹ thuật mới cần bổ sung.

STATUS: GO
