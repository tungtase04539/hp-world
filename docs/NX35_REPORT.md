# NX35 — GPU lease generations (2026-11-10)

Kết quả NX35: **GO** — hồi quy mới đỏ đúng lỗi trên BASE, focused 19/19 đạt, 69 lỗi selector đều tái hiện cùng tên/nguyên nhân trên BASE; không có lỗi mới được phát hiện. Selector chung vẫn exit 1 vì các lỗi có sẵn được liệt kê dưới đây.

BASE bất biến: `3d0fb211f8d0e0f2a5121a0dc254b96c7aca2e31` (HEAD thực tế trước mọi chỉnh sửa, cũng là merge-base với `noibo`). SHA `e4c879d0…` trong giao việc không phải HEAD của worktree này. Commit test trước sửa: `743afba339`. Không checkout/reset repo tích hợp; không push/phát hành.

Bằng chứng: `C:/Users/Admin/hp-world-work/jobs-out/NX35/evidence/`. Đọc `CLAUDE.md` và các bài học GPU/QA tại `KNOWLEDGE.md` (nhịp tim 60 s, ngưỡng 20 phút/3 giờ, server-live, hai GPU/hai khe và downgrade). Đề xuất bổ sung KNOWLEDGE nằm cuối báo cáo; không sửa tệp dùng chung.

## Thiết kế quyền sở hữu và chuyển thế hệ

- Mỗi thư mục lease mới có token ngẫu nhiên mật mã 192 bit (`randomBytes(24)`). `owner.txt` vẫn chứa `pid=` đọc được; PID/token/thời điểm đặt trước nhãn tự do. Ghi owner bằng `wx` để không ghi đè record thay thế.
- Danh tính gồm device/inode/birthtime của thư mục và nguyên văn owner record, gồm PID/token. Record thiếu/hỏng vẫn gắn với đúng thư mục đã quan sát; không được dùng PID hoặc pathname riêng lẻ làm quyền xoá.
- Một cổng chuyển quyền ngắn cho mỗi GPU đồng bộ hai khe, heartbeat, release, reaping và cấp khoá con. Cổng dùng các participant có tên PID + token không tái sử dụng, công bố ticket bằng `mkdir` nguyên tử và thứ tự `(ticket, name)`. Participant đang chọn ticket chặn người khác; participant đã chết chỉ được dọn ở tên duy nhất của nó. Metadata cổng không cấp thêm lease hay thay chính sách GPU. Thư mục cổng trống được giữ để tránh tái sử dụng pathname của mutex.
- Trước khi xoá, xác thực dưới cổng, rename thư mục quan sát sang tên retirement ngẫu nhiên duy nhất, rồi đọc lại danh tính và quyết định reap (PID sống/chết, token, tuổi heartbeat) tại tên đã claim. Nếu khác hoặc heartbeat đã tươi, khôi phục khi pathname gốc còn trống. Chỉ xoá đệ quy tên claim/retirement duy nhất đã kiểm tra đường dẫn tuyệt đối; không `rm` pathname GPU/child dùng lại được.
- Heartbeat chỉ chạm đúng danh tính còn sở hữu và đúng toàn bộ chuỗi cha đã quan sát. Release đồng bộ, idempotent; luôn clear interval và tháo đúng các hàm có tên `onExit`, `onSigint`, `onSigterm`, kể cả sau mất quyền. Listener của lease khác và của caller được giữ.
- Child chờ theo danh tính cha đã chụp một lần. Cha mất/thay thế thì quay về cấp lease thường, không chuyển sang cha mới. Kiểm tra lại chuỗi cha sau khi tạo child; cha biến mất trước/sau mkdir hoặc trước ghi owner đều được xử lý. Khoá con cũng có generation riêng.

## API và tương thích

Giữ đủ 7 export: `acquireGpu`, `GPU_SLOT`, `gpuSlots`, `gpuChromeArgs`, `gpuWaitPollMs`, `GPU_SLOTS_OVERRIDE`, `SERVER_LIVE`. Giữ signature mặc định, Promise trả callable release, `release.lockDir`, tên igpu/dgpu, hai khe, downgrade, override bền và server-live. `release.generation` là metadata bổ sung, không bắt caller hiện tại đổi cách gọi.

CLI truyền PID như trước, thêm `HPWORLD_GPU_LOCK_TOKEN`/`HPWORLD_GPU_LOCK_DIR` (dGPU: `HPWORLD_GPU_LOCK_DGPU_TOKEN`/`HPWORLD_GPU_LOCK_DGPU_DIR`). Đường dẫn inheritance chỉ hợp lệ ở khe đã biết và các đoạn `/child`; wrapper lồng nhau vì vậy lấy child của đúng lease trực tiếp. Token đã cung cấp nhưng rỗng/cũ/sai phải rơi về acquisition thường, tuyệt đối không thử lại bằng PID-only. Executable Windows được spawn trực tiếp để giữ quoting đường dẫn có khoảng trắng; batch/command callers vẫn dùng shell. Exit code con tiếp tục được truyền ra.

Caller hoàn toàn không có token metadata vẫn dùng giao thức live-PID-only cũ, gồm inheritance khe 2 trong test hiện hữu. **Giao thức legacy không phân biệt PID reuse hoặc thay lease bằng cùng PID; không có tuyên bố xác thực generation cho caller này.** Sau khi quan sát cha legacy, thao tác child vẫn giữ danh tính thư mục đã chụp và generation riêng của child.

Giới hạn: đây là đồng bộ giữa các process dùng helper đã sửa, không phải xác thực chống process bên ngoài cố ý sửa filesystem. Corruption/symlink không chứng minh được danh tính sẽ fail closed. Release dọn tài nguyên process ngay và cho phép chờ cổng đồng bộ tối đa 5 s; lỗi filesystem hoặc process còn sống bị treo trong transition có thể để lại thư mục cần cơ chế dead/stale recovery. Không thay daemon, watchdog, scheduler hay control plane; không có chứng nhận hiệu năng GPU.

## Red/green và cách ly

Regression được viết và chạy trước sửa production. Snapshot BASE chỉ lấy Git blobs cần thiết và harness mới; module production resolve trong snapshot. Red principal:

```text
cwd: <evidence>/base-snapshot
node --test --test-concurrency=1 --test-name-pattern=release keeps replacement B tests/gpulock_lease.test.mjs
exit 1; AssertionError: B must still exist after A.release()
```

`base-red.log` và `base-red.json` giữ lỗi hành vi thật, không phải import/syntax/setup. `base-red-final.log/.json` chạy lại cùng harness cuối và vẫn trượt đúng assertion B tồn tại, exit 1. Replay các lỗi selector dùng snapshot mở rộng đúng import/resource closure và các nguồn test mà census E10 phải đọc, không sao chép cả repo/assets. `base-snapshot-manifest.json` ghi 2619 Git blob (52.332.252 byte), hash/lý do và dependency resolution. Snapshot có Git metadata/index riêng, HEAD ghim BASE và object alternates chỉ đọc; không sửa Git dùng chung, không cài dependency. Không có dependency cần tái sử dụng khả dụng trong các context đã kiểm.

Lệnh focused (outer timeout 180 s):

```bash
timeout 180s node --test --test-concurrency=1 tests/gpulock_lease.test.mjs tests/npc4_gpulock.test.mjs tests/gpu_slots.test.mjs
```

Kết quả cuối: **19/19**, exit 0, 0 skip/TODO/cancelled trong `focused-verified.log/.exit` (26,2 s). Lượt đầu 17/18 lộ CLI quoting trong đường dẫn executable Windows; đã sửa. Lượt bổ sung từng trượt do fixture xoá owner sau khi đặt tuổi, vô tình làm mtime tươi; đã đặt tuổi sau bước xoá và kiểm lại toàn bộ focused, giữ nguyên ngưỡng/assertion.

Các ca process/temp: A.release/heartbeat sau B takeover; delayed reap và heartbeat refresh ở điểm claim; dead owner cả generation mới/legacy, malformed/missing owner hết hạn, live/malformed còn tươi; token stale/rỗng, cùng PID khác token; contender có IPC barrier ở cả GPU và capacity 1/2; hai khe và downgrade; nested sequential child/concurrent sibling; timeout; cha mất ở ba điểm tạo child hoặc thay generation khi child đang đợi; child heartbeat/release không sửa cha/child thay thế; explicit/finally, exit, SIGINT/SIGTERM; CLI nested và exit code 23. Chu kỳ listener: 48, baseline `1,1,1`, final `1,1,1`, interval còn lại 0; kiểm thêm lease khác vẫn giữ listener riêng.

Harness xoá các biến inheritance/slot từ môi trường ngoài và đặt TMP/TEMP/TMPDIR/LOCALAPPDATA trước import helper. Mỗi scenario có root tạm riêng; các contender trong cùng scenario chia namespace đó có chủ ý. Kiểm mọi đường dẫn lock/override/server-marker và mọi mutation nằm dưới root này. Selector cũng có namespace riêng `<evidence>/selector-temp`. Không đọc/chiếm GPU lease thực; không mở browser/GPU. Chỉ dừng PID process con do lượt này tạo. Xoá đệ quy temp chỉ sau kiểm target tuyệt đối.

## Selector và lỗi có sẵn

Preflight:

```bash
timeout 180s node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base noibo --merge-base --json --no-cache
```

`selector-preflight.json/.stderr` và `selector-preflight-final.json/.stderr`: exit 0, `full=false`, 60/1246 file, merge-base đúng BASE. Preflight cuối gồm cả báo cáo trong 4 changed files. Không chạy full suite.

Lượt chọn:

```bash
timeout 1800s node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base noibo --merge-base --run --no-cache --concurrency 1
```

Lượt chốt (verbatim):

```text
TEST_SELECT pass=443 fail=69 files=60 ms=974464 skip=12
exit 1
```

`selector-final.log/.exit/.json` giữ kết quả, cwd, timeout 1.800.000 ms, argv chính xác và hash production/test/fixture trước/sau bằng nhau (`sourceStable=true`). Lượt đầu: `TEST_SELECT pass=442 fail=69 files=60 ms=1336952 skip=12`, exit 1 (`selector-run.log/.exit`); ca heartbeat hợp lệ bổ sung đã tăng 1 pass ở lượt chốt.

Ca I1e có sẵn báo lỗi Windows rồi bỏ lại hai Node interval; đã xác minh chuỗi selector → test → wrapper/leaf và dừng đúng PID 38436/34588 ở lượt đầu để tiếp tục, giữ nguyên lỗi. Lượt cuối tự động dọn đúng descendant PID 47036/54352 theo namespace riêng. Bằng chứng `selector-owned-cleanup.json`, `selector-final-owned-cleanup.json`; không dừng process khác. Không coi việc dọn này là test đạt. Failure event do asynchronous activity sau test I1e được đối chiếu riêng cùng tên test đó, ngoài các footer assertion. BASE cũng dùng cleanup đúng descendant (`base-i1e-owned-cleanup.json`).

BASE replay: `timeout 1800s node <evidence>/replay_failures.mjs selector-final.log`; cwd/argv/exit của 13 process được ghi trong `base-comparison-per-file.json`, từng process có timeout 180 s hoặc 800 s cho pages. Các process đều hoàn tất exit 1, không bị timeout. Bộ đối chiếu ban đầu trả exit 1, matched 67/69 vì G3a/G3c còn xuất hiện lần nữa trong log NX21. `reconcile_failures.mjs` ghép toàn bộ pool theo source/name và giữ số lần xuất hiện, so thông báo lỗi/mã lỗi, chỉ chuẩn hoá root tuyệt đối, PID và hậu tố mkdtemp ngẫu nhiên. Kết quả `base-cause-comparison.json/.log/.exit`: **69/69, 13 tệp, exit 0**.

| Tệp test | Sự kiện lỗi | Nguyên nhân có sẵn trên BASE |
| --- | ---: | --- |
| `a1_release_guard` | 1 | Không có esbuild đã cài |
| `e10_hermetic_census` | 1 | Input ngoài chưa khai báo contract |
| `gfx_ktx2` | 1 | Windows pathname thành `C:\\C:\\...basis_node.mjs` |
| `gfx_x0es2_publication` | 1 | Không có dependency xử lý ảnh |
| `gfx_xb10a_bundle` | 1 | Windows từ chối tạo symlink (EPERM) |
| `gfx_xb10a_perf` | 5 | Teleport thiếu toạ độ và loader URL Windows không hợp lệ |
| `v2/g3a_isolation` | 2 | NX21_PROBE, gồm lần import trong NX21 |
| `v2/g3c_isolation` | 2 | NX21_PROBE, gồm lần import trong NX21 |
| `v2/i1e_activation` | 7 | Thiếu esbuild; `/proc` trên Windows và sự kiện sau test |
| `v2/nx21_port_isolation` | 27 | Probe/mutation/assertion môi trường Windows |
| `pages/build_pages` | 10 | Thiếu esbuild và assertion plan/deploy có sẵn |
| `pages/rel2_release_blockers` | 9 | Thiếu esbuild |
| `voice_qa/contracts` | 2 | Windows từ chối tạo symlink (EPERM) |

Lần BASE đầu của vendor-integrity thiếu LICENSE trong closure, nên không được tính là bằng chứng lỗi kế thừa. Đã bổ sung đúng blob LICENSE theo VENDOR.json, kiểm SHA-1/SHA-256/size (`vendor-resource-completion.json`), chạy lại riêng đúng test với timeout 60 s (`base-vendor-corrected.json/.log`, test exit 1) và xác nhận cùng lỗi đường dẫn hai lần ổ đĩa như candidate. Không sửa fixture/test cũ, không cài dependency để làm đổi môi trường so sánh.

## Contract, brand, write-set

`requires.json`: 10/10 REQUIRES đạt trên BASE, mỗi regex dùng flag `m`. Test mới kiểm đủ 7 Provides bằng regex `m`, import/call các hàm thật và xác minh hai path constants trong root riêng. `candidate-audit.json/.log`: 7/7 Provides, syntax cả 3 tệp JS, `git diff --check` và allowlist đúng 4 tệp; lệnh `timeout 120s node <evidence>/audit.mjs`, exit 0, chạy sau khi chốt nội dung báo cáo.

Brand: dùng trực tiếp `brandHits` và `scanBrandText` từ `tools/ci_brand_grep.mjs`, so BASE/candidate trên toàn bộ changed text (Markdown được quote thành literal cho context scanner). Một từ số đếm tiếng Anh ở tên test bị raw scanner bắt; đổi thành chữ số, không thêm allowlist. Audit cuối có 0 inherited hit, 0 new/raw/context hit trên cả 4 tệp.

Write-set cho phép duy nhất helper, test mới, fixture NX35 và báo cáo này. `KNOWLEDGE.md`, test cũ và mọi game/render/generated/vendor/assets đều giữ nguyên. Diag không áp dụng vì không thay world/render. Chưa push/deploy hoặc cài dependency; không in/commit khoá; không dùng sub-agent.

`diff-stat.txt` và `diff-names.txt` là kết quả `git diff --stat BASE` / `git diff --name-only BASE`. `self_review.md` ngoài repo liệt kê từng mục nghiệm thu, command/exit/evidence; kiểm cả isolation, immutable BASE, contract, brand, listener, write-set và các giới hạn nêu trên. Commit test có trước fix; code/test đã được đóng băng suốt lượt selector cuối. Không có thay đổi control-plane hoặc runtime consumer bắt buộc mới.

## Đề xuất append KNOWLEDGE cho integrator

```markdown
## NX35 (2026-11-10)

- gpulock lease có token generation ngẫu nhiên trong owner.txt bên cạnh pid=. Heartbeat/release/reap và child cleanup chỉ tác động đúng generation/chuỗi cha đã quan sát; rename-retire dưới cổng chuyển quyền rồi xác thực lại trước xoá, không rm pathname GPU dùng lại được.
- CLI thêm HPWORLD_GPU_LOCK_TOKEN/_DIR và HPWORLD_GPU_LOCK_DGPU_TOKEN/_DIR, giúp nested wrapper lấy đúng child. Token đã cung cấp nhưng stale/rỗng/sai phải acquisition thường; chỉ khi token hoàn toàn vắng mới giữ live-PID-only legacy. Legacy không xác thực generation, không phân biệt PID reuse/same-PID replacement.
- Release đồng bộ/idempotent tháo đúng listener riêng và timer kể cả mất ownership. Test bằng process trong namespace TMP/TEMP/TMPDIR/LOCALAPPDATA riêng, không mượn lock GPU thật. Chạy focused gpulock_lease + npc4_gpulock + gpu_slots; bộ cuối và selector xem docs/NX35_REPORT.md.
```

STATUS: GO
