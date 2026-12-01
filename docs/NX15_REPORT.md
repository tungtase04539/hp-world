# NX15 — một deadline cho admission, retry và child

Ngày 2026-11-08. BASE của hộp: `4374cc8232bfea2ca778b8dfd748582695788caa` (snapshot noibo; SHA lịch sử nêu trong đề không phải HEAD của hộp). Commit triển khai: `4939aa66e8f787e6f8cef02cc48307228fe93796`. Bằng chứng: `/work/evidence/nx15/`.

Wrapper dùng một deadline monotonic từ lúc vào `runRetry`, trước truy vấn admission đầu tiên. Mọi truy vấn, chờ admission, child, đọc task/journal và backoff dùng phần còn lại; retry không cấp lại ngân sách. Helper không IO khi import. Ngân sách không hợp lệ, `max-agents` không nguyên dương và `retries` không nguyên không âm bị từ chối trước process/file IO.

## Thời gian thực thi và cleanup

- Mặc định giữ nguyên: timeout 180 phút, tối đa 4 tác tử, 3 retry ngoài lượt đầu. Admission chờ tối đa 60 giây/lần; backoff vẫn `90000 + floor(random * 60000)` ms và được cắt theo thời gian còn lại. Lượt cuối hoặc `--retries 0` trả ngay sau kết quả.
- Truy vấn admission có giới hạn `min(10000, remainingMs)` ms, làm tròn xuống. PowerShell dùng `windowsHide: true`, timeout tường minh, `ErrorActionPreference='Stop'` và watchdog của wrapper. Lỗi, rỗng, NaN, số âm, số lẻ hoặc số không an toàn đều đóng admission.
- Xóa mọi `--timeout-min VALUE`/`--timeout-min=VALUE` đầu vào rồi thêm đúng một cặp. Giữ quy tắc giá trị xuất hiện đầu tiên; kiểm tra cả các giá trị trùng. Millisecond làm tròn xuống, minute chuyển ngược bằng `Number` không vượt ngân sách launch. Adapter kiểm lại deadline trước khi spawn và watchdog kiểm deadline gốc.
- Deadline thực thi hết hoặc có SIGINT/SIGTERM: ngừng admission/backoff, không bắt đầu task/child mới. Cleanup riêng tối đa **5000 ms**, không cấp thêm thời gian thực thi. Windows chỉ gọi `taskkill /T /F /PID <owned-child-pid>`, có timeout và `windowsHide: true`; POSIX chỉ SIGKILL process group được tạo riêng cho child đó. Query/kill lỗi hoặc hết grace là thất bại được báo cáo. Pipe bị giữ mở cũng chịu watchdog/grace.
- Kết quả do supervisor tạo có `ms` đo toàn bộ thời gian đã trôi qua, gồm cleanup. Fixture signal: 200 ms thực thi + 7 ms cleanup = 207 ms; kill treo: 60 + 5000 = 5060 ms, `ERR_CLEANUP`. Timer chịu độ trễ lập lịch/event loop của OS; đây không phải bảo đảm thời gian thực cứng. File IO đồng bộ được tính và kiểm trước/sau; IO đang chạy không thể bị preempt trong cùng luồng Node.

Continuation chỉ được chuẩn bị sau khi admission thành công và còn ngân sách launch. Kiểm lại sau đọc nguồn và sau ghi; continuation chưa launch bị gỡ nếu ghi đã dùng hết ngân sách. Giữ `<task>.contN.md`, `<tag>-contN`, nội dung nhắc đọc trạng thái, cùng hành vi khi thiếu task-file hoặc thiếu tag.

## Adapter và tương thích kết quả

`runRetry(argv, {now, sleep, process, io, random, signal})` dùng adapter tường minh; host thật chỉ được nối trong entry CLI. `createProcessAdapter` export để kiểm đúng supervisor thật. Sleep của CLI nối đúng chữ ký `timers/promises.setTimeout(ms, undefined, {signal})`. Import wrapper/helper không spawn, ghi task hoặc đặt timer.

Stdout giữ đúng một dòng JSON; chẩn đoán ở stderr; exit 0 khi `ok`, ngược lại 1. JSON thành công được chuyển tiếp nguyên các key và `ms` của child như trước. Kết quả thất bại bình thường tiếp tục dùng key/exit cũ; stderr tail tối đa 800 ký tự. JSON rỗng/hỏng/primitive thành lỗi có cấu trúc, `raw` tối đa 400 ký tự, không retry. Trước khi có child/result, `usage` và `out` là null, `last` rỗng; không suy diễn token hoặc thành công. Supervisor giữ thông tin usage/out đã biết từ JSON child nếu có. Không thay journaling/billing hay `oa_codex.mjs`.

## Ma trận admission/retry và bằng chứng

| Biên | Kiểm thử/đo được | Kết quả |
|---|---|---|
| 180 s tổng | `NX15 total deadline includes admission and retry`: 120 s admission + 50 s child rate limit + 10 s backoff | 180000 ms; chỉ child tại 120000 ms, timeout child 60000 ms (`--timeout-min 1`), 0 continuation; `scenario_180.json` |
| BASE thật | Chỉ overlay test mới trên archive BASE; thay import bindings/host globals, bọc top-level await; giữ nguyên câu lệnh admission/retry | Red đúng timing assertion: child tại 120000 và 260000 ms, elapsed 260001 ms; `red_base.json`, `red_base.tap`, `red_test_source.mjs` |
| Test cuối trên BASE | Bản test giao cuối, chọn đúng tên red; chỉ cần wrapper BASE, không cần helper mới/PowerShell | Exit 1, chạy thật 1 test, lỗi timing; `red_final_base.*` |
| Mutation reset | Nạp helper bị sửa expiry mỗi lần đọc, chạy cùng wrapper và cùng timing assertion | Mutant bị bắt: 120000/260000, 260001 ms; `mutation.txt`, `green_final.tap` |
| Admission | Count lỗi/rỗng/NaN/âm/lẻ/không an toàn; timeout, query hủy, query hết hạn; deadline đúng lúc query xong | Đóng admission, không ghi/spawn; `NX15 uncertain admission count …`, `NX15 production query rechecks remaining budget …` |
| Retry/continuation | Không task-file; mặc định 4 lượt; retries 0/lượt cuối; rate từ stderr hoặc 4000 ký tự cuối journal; lỗi không-rate; read/write dùng hết hạn | Giữ routing và retry rate-only; không sleep cuối; không ghi continuation khi admission/read hết hạn |
| Args/result/import | Timeout trùng/dangling/sai số; fractional/1 ms/ngân sách lớn; JSON lỗi; null usage/out; import và entry CLI qua host giả | Một timeout, một JSON stdout, exit đúng; không IO khi import |
| Cleanup giả | PowerShell/taskkill được inject, timeout và PID cụ thể; kill lỗi/treo; signal ở query/admission/backoff/child; pipe bị giữ | Grace hữu hạn; lỗi không thành công; `NX15 production watchdog invokes only the known Windows tree …` và các ca cleanup/signal |
| Watchdog thật | Node FAKE tự viết, bỏ qua timeout được truyền, chỉ process group của fixture được dừng; guard 2500 ms, test timeout 8000 ms | PID 6098 đã hết; SIGKILL, elapsed 605.731 ms, result.ms 604.892 ms, không dùng guard; `watchdog_real.json` |

Lệnh chính: `timeout 180s node --test --test-concurrency=1 tests/ai/nx15_retry_deadline.test.mjs`: **71 pass, 0 fail, 0 skip, 0 TODO**, exit 0 (`green_final.json`, `green_final.tap`). Adapter legacy/CLI và fixture nằm trong chính test; không gọi child trả phí, API/model thật, browser hoặc tải gói. Chạy test con từ script bằng môi trường đã xóa `NODE_TEST_CONTEXT`, và xác nhận số test thực chạy; kiểm thử CLI dùng VM, không spawn CLI thật.

## Selector, contract và phạm vi

Đã preview `--json` **trước** `--run`: `test_select_preview.json`, 18/1202 tệp, `full=false`. Đã chạy đúng:

```sh
timeout 1200s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
```

`TEST_SELECT pass=219 fail=1 files=18 ms=228424 skip=14`, exit 1, 230177 ms quan sát (`test_select_run.log`, `test_select_run_command.json`). Các skip thuộc test kế thừa/asset Git hoặc công cụ ảnh tùy chọn. Lỗi duy nhất là `E10 every pinned Git, host or box input declares its environment contract`. Clone snapshot BASE và chạy riêng E10: 2 pass/1 fail giống candidate; đúng cùng 12 đường dẫn bị cờ, không có NX15 trong danh sách (`base_checks.json`, `e10_base_comparison.json`). Các thay đổi cuối về hủy timer/query/signal đã được kiểm lại bằng 71 test owned. Không chạy toàn suite.

5 REQUIRES được lưu **trước sửa** trên BASE; 2 Provides khớp source và có tên test/result PASS trong `contracts.json`:

| Provides | Behavior PASS |
|---|---|
| `tools/ai/retry_deadline.mjs :: export function createRetryDeadline\(` | `NX15 helper has one expiry, clamps reads, and validates budgets and clocks` |
| `tools/ai/oa_codex_retry.mjs :: export async function runRetry\(` | `NX15 total deadline includes admission and retry` |

Không có version constant mới. Self-review được ghi tại `/work/evidence/nx15/self_review.md`; phạm vi có snapshot trước stage, sau stage và sau commit. Giá trị mặc định, query 10000 ms, cleanup 5000 ms và timer chunk 2147483647 ms đều được assert. Scope kiểm cả staged, unstaged, untracked và diff từ BASE: chỉ wrapper, helper, test, báo cáo này. `git diff --check` sạch. NX16 runner/journal/tests, cấu hình Windows, W/.next, deps/package, KNOWLEDGE.md, game và asset giữ nguyên. Không chạy diag/Chromium vì không có thay đổi world/render; không sub-agent, cài gói, push/deploy hoặc đọc thông tin đăng nhập.

`timeout 120s node tools/ci_brand_grep.mjs --json` exit 1 do 2 hit có sẵn trong 2 tệp runtime không đổi; chạy cùng lệnh trên clone BASE cho kết quả giống hệt (`brand_base_comparison.json`). `brandHits` trên từng tệp thay đổi: 0 hit mới (`brand_comparison.json`). Không sửa lỗi ngoài phạm vi.

## Host Windows smoke còn cần — chỉ FAKE Node

Fixture PowerShell giả trên Linux **không chứng nhận cây tiến trình Windows**. Trên host Windows, ở repo root, lưu đoạn ESM dưới đây vào `%TEMP%/nx15-win-smoke.mjs` và chạy `node "$env:TEMP/nx15-win-smoke.mjs"` trong PowerShell. Script import adapter, không nạp `oa_codex.mjs`, không cần key/model/service. Nó chỉ tạo Node FAKE root/leaf, kiểm CIM thật và `taskkill /T /F` theo đúng PID của fixture, thử cả timeout và signal. Guard hữu hạn dọn đúng PID đã ghi; query/kill lỗi phải báo FAIL. Lưu stdout/stderr, elapsed, PID và kết quả CIM vào evidence host.

```js
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawn, execFile, execFileSync } from 'node:child_process';
import { performance } from 'node:perf_hooks';
assert.equal(process.platform, 'win32');
const { createProcessAdapter } = await import(pathToFileURL(path.resolve('tools/ai/oa_codex_retry.mjs')));
const owned = new Set();
const emergency = () => {
  for (const pid of owned) {
    try { execFileSync('taskkill', ['/T', '/F', '/PID', String(pid)], { windowsHide: true, timeout: 1000, stdio: 'pipe' }); }
    catch (error) { console.error('FAKE cleanup command failed', pid, error.status ?? error.code); }
  }
};
const guard = setTimeout(() => { console.error('FAIL: host smoke guard'); emergency(); process.exit(1); }, 12000);
const live = () => {
  const filter = [...owned].map(pid => `ProcessId = ${pid}`).join(' OR ');
  if (!filter) return '';
  return execFileSync('powershell', ['-NoProfile', '-Command',
    `$ErrorActionPreference='Stop'; Get-CimInstance Win32_Process -Filter '${filter}' | Select-Object -ExpandProperty ProcessId`],
    { encoding: 'utf8', windowsHide: true, timeout: 2000 }).trim();
};
try {
  for (const mode of ['timeout', 'signal']) {
    const controller = new AbortController();
    let signalTimer, root, leaf, buffer = '';
    const proc = createProcessAdapter({
      platform: 'win32', execPath: process.execPath, execFile,
      now: () => performance.now(), setTimer: setTimeout, clearTimer: clearTimeout,
      kill() { throw new Error('unexpected POSIX kill'); },
      spawn(file, args, options) {
        const child = spawn(file, args, options); root = child.pid;
        assert.ok(Number.isSafeInteger(root) && root > 0); owned.add(root);
        child.stdout.on('data', data => {
          buffer += data;
          if (!buffer.includes('\n') || leaf) return;
          const ids = JSON.parse(buffer.split('\n')[0]);
          assert.equal(ids.root, root); leaf = ids.leaf;
          assert.ok(Number.isSafeInteger(leaf) && leaf > 0); owned.add(leaf);
          if (mode === 'signal') signalTimer = setTimeout(() => controller.abort('SIGTERM'), 50);
        });
        return child;
      },
    });
    const count = String(await proc.queryRunning({ timeoutMs: 2000 })).trim();
    assert.match(count, /^\d+$/);
    const fake = `const {spawn}=require('node:child_process');
      const leaf=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{windowsHide:true,stdio:'ignore'});
      console.log(JSON.stringify({root:process.pid,leaf:leaf.pid}));setInterval(()=>{},1000);`;
    const start = performance.now();
    const result = await proc.runChild(['-e', fake], { timeoutMs: 1500, signal: controller.signal });
    clearTimeout(signalTimer);
    assert.ok(root && leaf); assert.equal(result.cleanupError, null);
    if (mode === 'timeout') assert.equal(result.timedOut, true);
    else assert.equal(result.signal, 'SIGTERM');
    assert.equal(live(), '');
    console.log(JSON.stringify({ mode, root, leaf, elapsedMs: performance.now() - start, stopped: true }));
    owned.clear();
  }
} catch (error) {
  console.error('FAIL:', error); emergency(); process.exitCode = 1;
} finally { clearTimeout(guard); }
```

Chưa chạy smoke này trong hộp Linux. Host còn phải kiểm quyền CIM/taskkill và root/leaf thật đều thoát; không dùng kết quả fake để đóng mục đó.

## NX15 (2026-11-08)

Ghi chú append-ready cho integrator, chỉ nối ở EOF KNOWLEDGE.md trong merge commit: `oa_codex_retry.mjs` nay dùng một deadline monotonic cho admission, retry/backoff và child; mặc định vẫn 180 phút/4 tác tử/3 retry, chỉ retry rate limit. Query lỗi đóng admission; mọi timeout đầu vào được thay bằng đúng một timeout còn lại; không sleep sau lượt cuối. Wrapper import-safe, có adapter đồng hồ/process/IO để test; watchdog độc lập giám sát child và chỉ dừng cây PID sở hữu. Cleanup tối đa 5 giây riêng, tính vào `ms` lỗi supervisor; lỗi kill là thất bại. Bằng chứng NX15: 71 test xanh, red BASE và mutation reset; E10/brand lỗi kế thừa có BASE đối chiếu. Smoke cây Windows thật bằng Node FAKE root/leaf còn phải chạy trên host. Xem `docs/NX15_REPORT.md`; không đổi NX16 usage journal hoặc W orchestration.

STATUS: GO
