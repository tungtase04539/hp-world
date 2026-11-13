# CIFIX70 — đồng bộ danh mục consumer NX83 sau RG3

Base ghim: `2c1d0ef11a86459125499f9d3d0bd9e04ff93685`; nhánh `mac/CIFIX70`, macOS arm64, Node v24.22.2. Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/CIFIX70`.

## Nguyên nhân và bằng chứng cho thay đổi fixture

Đã tái hiện đúng lệnh CI trên base: `node --test --test-concurrency=1 tests/pages/nx83_release_fixture_lifetime.test.mjs`, exit 1, 3 đạt / 1 hỏng / 0 skip (`base-lifetime.tap`). Consumer REL2 trong lần chạy này thoát 0, 17 đạt / 0 hỏng / 0 skip, nhưng fixture NX83 vẫn đòi 18 tên. Hai chẩn đoán là `named-test/skip inventory mismatch` và `incomplete or failed TAP`; không phải lỗi vòng đời Git hoặc assertion producer.

`MAC_ATTACH/culprit.diff` cho thấy RG3 bỏ hàng `['js/act3d/chess-set-data.js', ['R2', 1]]` khỏi `scopedTargets` và bỏ ngoại lệ SVG tương ứng khỏi manifest, nhưng không cập nhật `nx83_inventory.json`. Git commit `fd9092a50b6c15ba3326a8ca678185b6066de795` thuộc merge thủ phạm ghi rõ việc chỉnh REL2 theo grammar path.

Ngoại lệ sửa kỳ vọng được chứng minh từ `MAC_ATTACH/orig_spec.md`, TASK 1: “Path data (both signLikeLiterals and signCallLiterals, after normSign, before the existing filters).” Chuỗi SVG hợp grammar phải được loại khỏi chữ biển ở mọi tệp. `js/act3d/chess-set-data.js:267` chứa đúng path mà RG3 đã bỏ khỏi manifest. Ca R2 cũ đòi một ngoại lệ theo đường dẫn và một literal do scanner trả về; điều đó trái hợp đồng mới. RG3 đã chủ đích bỏ ca đó trước dispatch; job này giữ nguyên consumer hiện tại và chỉ đồng bộ danh mục chạy của NX83.

| Kỳ vọng fixture | Trước | Sau | Lý do |
| --- | --- | --- | --- |
| REL2 R2: only exact non-sign literals in js/act3d/chess-set-data.js are allowed | Có, skip=null | Không có | RG3 đã bỏ ca ngoại lệ SVG riêng cho tệp |
| Số tên REL2 / số đạt yêu cầu | 18 / 18 | 17 / 17 | Trùng đầy đủ TAP hiện tại; mọi tên/thứ tự/skip còn lại giữ nguyên |
| Ngoại lệ manifest / literal path do scanner trả về cho R2 | 1 / 1 | 0 / 0 | Grammar RG3 áp dụng chung cho path hợp lệ; job này không đổi các giá trị đó |

## Thay đổi

- `tests/pages/fixtures/nx83/nx83_inventory.json:29`: bỏ đúng một bản ghi đã hết hiệu lực (4 dòng); đây là dữ liệu runtime của supervisor test.
- `tests/pages/cifix70_nx83_inventory.test.mjs:1`: regression tự nạp register trước import repo, chạy consumer REL2 đầy đủ qua `runTest`; các đối chứng thiếu/thừa/đổi tên/lệch skip vẫn phải bị từ chối.
- `KNOWLEDGE.md:1`: ghi nguyên nhân và bẫy đồng bộ inventory khi chủ đích đổi consumer.

Không sửa test cũ, comparator tên/count/skip, deadline, assertion, vòng đời child hoặc mã sản phẩm. `tools/build_pages.mjs`, manifest, asset và ASSETS_SHA giữ nguyên.

## Kiểm thử

Mọi lệnh chạy từ worktree, có timeout; TMPDIR/TMP/TEMP nằm trong thư mục bằng chứng riêng. NX83 có timeout 2700 giây, regression plain/preload 1800 giây. Các lệnh selector có timeout 5400 giây, cho phép chờ slot toàn Mac.

| Lệnh / bằng chứng | Trước sửa (đạt/hỏng/skip) | Sau sửa |
| --- | --- | --- |
| `node --test --test-concurrency=1 tests/pages/nx83_release_fixture_lifetime.test.mjs` — `base-lifetime.tap`, `final-lifetime.tap` | 3/1/0, exit 1 | 4/0/0, exit 0 |
| `node --test --test-concurrency=1 tests/pages/cifix70_nx83_inventory.test.mjs` — `base-regression.tap` | 1/1/0, exit 1; consumer thoát 0, assertion inventory đỏ đúng nguyên nhân | 2/0/0 trong lượt plain bên dưới |
| `node --test --test-concurrency=1 tests/pages/cifix70_nx83_inventory.test.mjs tests/pages/rg3_gate_precision.test.mjs` — `final-regression-plain.tap` | Regression mới đỏ trên base như trên | 20/0/0, exit 0 (2 CIFIX70 + 18 RG3) |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/cifix70_nx83_inventory.test.mjs` — `final-regression-preload.tap` | Không dùng preload làm witness đỏ | 2/0/0, exit 0 |

Consumer REL1 vẫn 5/0/0 và REL2 vẫn 17/0/0 trước/sau; trạng thái supervisor REL2 đổi false → true. Không có skip audio-storage trên checkout Mac này. Hai lượt NX83 không timeout, forced kill, scratch leftover hoặc owned-process leak. `preservation.json` chứng minh chỉ bỏ đúng bản ghi R2; bảy tệp consumer/supervisor/builder/manifest/pin kiểm byte-unchanged với base. `rg3-contract-proof.json` kiểm path thật vẫn hợp grammar, không bị scanner trả về và không còn ngoại lệ theo tệp.

Regression mới có cùng byte trước/sau sửa fixture; SHA-256 `653b50f3030d759f97e9872395ff5a0848b7bc56bd5f4d626c50a6ed6321a219`. Đối chứng âm đã đạt trên base; không chấp nhận SyntaxError, thiếu export hoặc skip làm witness đỏ.

## Selector

Lệnh ban đầu: `timeout --signal=TERM --kill-after=10s 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2c1d0ef11a86459125499f9d3d0bd9e04ff93685 --json --no-cache`.

`SELECTOR_FULL_SKIPPED`: selector báo FULL vì `nx83_inventory.json` được 52 test dùng (>40); job cấm full suite. Đã lấy tập phụ thuộc trước bước nâng FULL theo từng tệp đã đổi, cộng regression đích và test khu vực RG3: 58 tệp, 57 chạy sau quarantine Darwin. Không chạy 1738 tệp.

`select-narrow.mjs` trong thư mục bằng chứng dùng chính `buildGraph`, `reach`, `modesOf`, `stemHits` của selector; kiểm số chọn mỗi tệp bằng `selectedBeforeFull`. `selection-per-file.json` ghi từng danh sách. `selection-equivalent.json` chứng minh năm nguồn trong `selection-sources.txt` cho đúng tập 58 tệp đó, `missing=[]`, `added=[]`, `full=false`. Lệnh thực thi có `--files-from` nên selector in `base=files`; việc xác định thay đổi ban đầu và mọi đối chiếu vẫn dùng base ghim, không dùng local noibo.

```sh
timeout --signal=TERM --kill-after=10s 5400s env \
  TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX70/tmp \
  TMP=/Users/macstudio/hp-world-work/jobs-out/CIFIX70/tmp \
  TEMP=/Users/macstudio/hp-world-work/jobs-out/CIFIX70/tmp \
  NX83_EVIDENCE_DIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX70/selector-lifetime \
  node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs \
  --base 2c1d0ef11a86459125499f9d3d0bd9e04ff93685 \
  --files-from /Users/macstudio/hp-world-work/jobs-out/CIFIX70/selection-sources.txt \
  --run --no-cache --concurrency 1 --test-timeout 900000
```

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: quarantine có sẵn vì watchdog dùng `/proc` và rò child trên macOS; phân loại base/env, laptop CI chạy lại Linux. Không thêm skip vào test hoặc selector. Lượt chạy chờ slot 136354 ms rồi nhận slot 5/6.

```text
TEST_SELECT pass=786 fail=57 files=57 ms=1444028 skip=10
```

Exit 1 được giữ nguyên. Mười skip có sẵn: hai ca cần R0_OV/R0_ATTACH và tám ca Python+Pillow; không tính là coverage đạt. Không có skip trong NX83 hoặc regression mới. Trong selector, NX83 vẫn 4/0/0, CIFIX70 2/0/0 và RG3 18/0/0.

## Đối chứng các lỗi selector

`timeout --signal=TERM --kill-after=10s 5400s python3 /Users/macstudio/hp-world-work/jobs-out/CIFIX70/replay-base.py` hoàn tất exit 0. Script lưu nguyên bốn tệp và index, tạm khôi phục đúng base trên cùng worktree; `base-replay-clean.txt` xác nhận HEAD ghim, nhánh riêng và Git status sạch. Mỗi tệp đỏ chạy nguyên với timeout 1200 giây, concurrency=1, test-timeout=900000 và cùng preload của nhóm selector; `HPW_TEST_SEM_HELD=1` giữ đúng môi trường child selector. Command argv và TAP từng tệp có trong `base-replay-results.json` / `base-replay-*.tap`.

| Tệp đối chứng trên base | Đạt/hỏng/skip | Chẩn đoán giữ nguyên |
| --- | --- | --- |
| tests/e10_hermetic_census.test.mjs | 2/1/0 | base: hai pinned Git input cũ chưa khai báo env contract |
| tests/net/nx79_road_scope_lifetime.test.mjs | 0/1/0 | base: inventory consumer NX37 không khớp |
| tests/nx86_mackit_negative_fixture.test.mjs | 2/4/0 | base/env: thiếu symbol Linux `prctl` trên Mac |
| tests/pages/build_pages.test.mjs | 32/2/0 | base: release plan còn refusal; dry-run với stub thoát 1 thay vì 2 |
| tests/pages/rg4e_ui_text.test.mjs | 11/1/0 | base: snapshot còn đòi dòng world_meshes đã hết residual |
| tests/tools/tsport_test_select.test.mjs | 14/2/0 | base/env: job=CIFIX70 thay vì job=-; slot config null trong child selector |
| tests/v2/g3a_isolation.test.mjs | 1/1/0 | base: NX21_UNKNOWN_EDGE từ import động trong lm/index.js |
| tests/v2/g3c_isolation.test.mjs | 1/1/0 | base: cùng NX21_UNKNOWN_EDGE |
| tests/v2/g4d_isolation.test.mjs | 5/1/0 | base: off-graph vẫn liệt kê nhóm food |
| tests/v2/i1e_activation.test.mjs | 10/1/0 | base/env: bộ giám sát đọc `/proc` trên Mac |
| tests/v2/nx07_migration_scope.test.mjs | 1/2/0 | base/env: supervisor yêu cầu Linux, /proc và prctl |
| tests/v2/nx21_port_isolation.test.mjs | 11/36/0 | base: UNKNOWN_EDGE/controls, source export và proof matrix |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 2/4/0 | base/env: startup barrier và supervisor Linux |

Tổng đối chứng chỉ 13 tệp đỏ: 149 test = 92 đạt / 57 hỏng / 0 skip. `selector-base-comparison.json` xác nhận đúng 57 tên lỗi và số lần xuất hiện ở cả hai cây: `sameFailureNamesAndMultiplicity=true`, `newFailures=[]`, `baseOnlyFailures=[]`. Không quy mọi lỗi nền thành lỗi môi trường; bảng phân biệt base và base/env. Không sửa các tệp đó.

`base-replay-restored.json` chứng minh khôi phục nguyên byte working files và staged patch, không chuyển nhánh hoặc commit trên base. Script đối chiếu bỏ qua TAP được nhúng trong YAML diagnostic, tránh đếm hai lần lỗi child NX21.

## Cleanup và kiểm tra cuối

I1e đã báo lỗi `/proc` nhưng để fixture chạy vô hạn. Dọn đúng hai PID của lượt selector và hai PID của lượt base, sau khi xác minh riêng từng PID, thời điểm bắt đầu, ancestry về tiến trình phiên và cwd trong worktree trước mỗi SIGTERM. `owned-cleanup.jsonl` lưu đủ chuỗi kiểm tra; `cleanup-check.json` xác nhận cả bốn tiến trình gốc đã thoát. Không signal tiến trình của job khác hoặc tìm mục tiêu theo tên/cổng/SHA.

`node --check tests/pages/cifix70_nx83_inventory.test.mjs`, `git diff --check`, phép kiểm phạm vi bốn tệp và preservation đều đạt. Gate mới chỉ dùng Node; không chạy browser/GPU riêng. Các ca selector giữ chế độ có sẵn. Không có thay đổi mã sau các lượt xanh; chỉ hoàn thiện báo cáo.

## Incidental và phạm vi

Không có incidental ngoài phạm vi. Fixture inventory là bản sửa chính có bằng chứng ở trên. Không cài gói, fetch mạng, push, deploy hoặc restart dịch vụ; không dùng child agent.

STATUS: GO
