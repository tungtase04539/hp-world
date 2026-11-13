# CIFIX77 — kiểm tra hồi quy payload CITYX của LTSTADaFU

Base ghim: `87e5130fc2451cbaeaf1cfdba93aa1db24cd8e4d`.
Nhánh: `mac/CIFIX77`. Môi trường: macOS arm64, Node cấp sẵn.
E: `/Users/macstudio/hp-world-work/jobs-out/CIFIX77`.

## Kết quả và nguyên nhân gốc

**Đã xanh trên `87e5130fc2451cbaeaf1cfdba93aa1db24cd8e4d`.** Đúng lệnh CI
cho `tests/ltstadafu_artifacts.test.mjs` đạt 6/0/0 (đạt/hỏng/skip) trước
khi sửa bất kỳ tệp nào. Giữ nguyên tệp test này, mã chạy và sidecar.

Merge thủ phạm `01e773783aeb83a398a29627d25fc1a7a5823833` đổi wire v1 → v2
trong `tools/gen_cityx_traffic.mjs`, làm tròn metadata hình học tới 10 chữ số
thập phân trước hash/serialize và sinh lại `content/cityx/traffic.json.gz`.
Oracle LTSTADaFU vẫn ghim hash toàn payload v1 nên hỏng ngay tại dòng 13,
trước kiểm provenance/validator. Đây là pin test hết hiệu lực sau một thay đổi
được đặc tả cho phép, không phải lỗi Float32 hay traffic runtime.

Commit `0dfdfb2a4ffe025c22ab1ebe4441841ae548fbe8` đã sửa trước dispatch:
chỉ đổi một chuỗi hash trong test, vẫn dùng strict equality và giữ các
assertion provenance/validator. Git xác nhận commit này thuộc base ghim.

## Bằng chứng kỳ vọng đã đổi có chủ đích

Đặc tả gốc qua MAC_ATTACH, mục 1 yêu cầu: “round/serialize floats in the
generator”; cùng mục yêu cầu “regenerate with the project's generator”.
Mục Acceptance yêu cầu Float32 round-trip xanh và giữ các test CITYX đã xanh.
`culprit.diff` thực hiện wire version 2, giữ exact Float32/graph/timing.

| Nguồn artifact | Wire | SHA-256 payload, bỏ riêng provenance |
|---|---:|---|
| Parent thứ nhất của `01e7737` | 1 | `476a195a646be671bea0c2b7d5d6933618950a45666582b0d2caa27a8d7dc7b5` |
| Merge `01e7737` | 2 | `eb9a01e1003330cb5e117aa8185313143555a8e52ddde420a5fe417033f50a5c` |
| Base ghim `87e5130f` | 2 | `eb9a01e1003330cb5e117aa8185313143555a8e52ddde420a5fe417033f50a5c` |

`E/inspect-history.mjs` đọc các blob Git bất biến, kiểm bản sửa có sẵn đúng
một pin và lưu `E/history-proof.json`. Artifact merge và base trùng cả gzip
SHA-256 `43edd5ca1d4267b3944d2fa1dbc8d506644eea0142989a3e719119eb0b392dcf`.
So trước/sau merge: graph storage core/extension (ngoài source interval và
arclength hình học), toàn bộ timing/phases ngoài context coordination/corridor,
arm assignments và audit counts khớp chính xác. Core Float32 digest giữ nguyên
`235da451d13d2f5e21ec0d2af12340756bdab26d614933c258610fde17d91b10`.
Ví dụ metadata được phép đổi: extendedRadius `5130.789412946121` →
`5130.7894129461`. Vì thế pin v2 đúng với đặc tả; không khôi phục v1.

## Thay đổi của CIFIX77

- `tests/cifix77_traffic_payload.test.mjs:1`: regression Node-only, tự nạp
  register ở câu lệnh đầu; dòng 20/27 chạy nguyên callback CITYX của test hiện
  có bằng source thật, chỉ thay bytes artifact cho đối chứng âm. Dòng 30 kiểm
  artifact chuẩn; dòng 35 sửa radius 1e-11 vẫn cùng Float32 nhưng phải bị hash
  từ chối; dòng 44/54 giả provenance bridge/hash generator phải bị từ chối
  bởi kiểm nguồn/validator thật.
- `KNOWLEDGE.md:14190`: ghi nguyên nhân và phân biệt pin lỗi thời với hợp đồng
  Float32/graph/timing.
- Báo cáo này và bản sao cùng nội dung ở `E/CIFIX77_REPORT.md`.

Không sửa bất kỳ test cũ nào. Không đổi kỳ vọng, ngưỡng, skip hoặc logic
assertion. Không sửa production, asset/ASSETS_SHA, tools/ai hay bộ quét chữ.
Incidental: không có.

## Kiểm thử và đối chứng

Tất cả lệnh chạy ở gốc worktree, có timeout. Lệnh selector luôn có timeout
6000 giây (100 phút), bao gồm thời gian chờ suất Mac; không chạy full suite.

```sh
timeout 180s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ltstadafu_artifacts.test.mjs
timeout 180s node --test --test-concurrency=1 tests/cifix77_traffic_payload.test.mjs
timeout 300s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX77/tmp node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix77_traffic_payload.test.mjs tests/cityx_traffic_data.test.mjs tools/qa/trsig/sidecar_regression.test.mjs
timeout 120s node /Users/macstudio/hp-world-work/jobs-out/CIFIX77/inspect-history.mjs
```

Đối chứng lịch sử dùng `E/culprit-replay-AV1AeW`: chỉ chép test oracle từ
merge thủ phạm và regression mới nguyên byte; liên kết rõ js/tools/content,
node_modules và tests/net với worktree hiện tại. Không checkout/sửa tệp của
base. Lệnh replay dùng cùng flags CI, lần lượt chạy
`E/culprit-replay-AV1AeW/tests/ltstadafu_artifacts.test.mjs` và
`E/culprit-replay-AV1AeW/tests/cifix77_traffic_payload.test.mjs`; regression
còn chạy plain, bỏ riêng `--import ./tests/net/register.mjs`.

**Giới hạn đối chứng đỏ:** base ghim đã sửa trước dispatch, nên không thể
gọi đây là fails-on-base `87e5130f`. Lỗi tái hiện là oracle thủ phạm lịch sử
đọc artifact v2 đang phát hành, đúng actual/expected/operator CI. Không tạo
lỗi mới trên base để đáp ứng tên gọi fails-on-base.

| Kiểm tra | Trước / đối chứng lịch sử | Cây giao |
|---|---|---|
| Đúng lệnh CI, test đích | Base dispatch: 6/0/0 | 6/0/0 |
| Nguyên test từ merge thủ phạm + artifact v2 | 3/1/0; đúng hash/operator CI | Không sửa test cũ |
| Regression mới, plain Node | Oracle thủ phạm: 0/4/0 | 4/0/0 |
| Regression mới, preload | Oracle thủ phạm: 0/4/0 | 4/0/0 trong nhóm focused |
| Regression mới + CITYX sidecar 11 ca + TRSIGFUFU 3 ca | Mã/artifact giữ nguyên base | 18/0/0 |

Log: `E/before-ltstadafu.tap`, `E/after-ltstadafu.tap`,
`E/historical-ci-replay.tap`, `E/historical-red-{plain,preload}.tap`,
`E/regression-plain.tap`, `E/focused-preload.tap`. Regression sao sang fixture
giữ nguyên SHA-256, được ghi trong `E/history-proof.json`.

Lệnh selector bắt buộc (đủ 100 phút timeout, không dùng ref noibo cục bộ):

```sh
timeout 6000s env TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX77/tmp node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 87e5130fc2451cbaeaf1cfdba93aa1db24cd8e4d --run --concurrency 1 --test-timeout 300000
```

Selector chọn 57/1745, `full=no`; thực thi 56 tệp. Một
`TEST_SELECT_DARWIN_SKIP` là `tests/fix2fu_watchdog.test.mjs` (base/env,
`/proc`, CI laptop chạy lại Linux), ngoài 10 skip trong footer. Không chạy
full suite. Test mới chạy Node-only; không có phép đo/capture GPU riêng.

```text
TEST_SELECT pass=823 fail=17 files=56 ms=880134 skip=10
```

| Nhóm selector | Đạt | Hỏng | Skip |
|---|---:|---:|---:|
| root/net, 17 tệp | 170 | 5 | 2 |
| v2, 13 tệp | 154 | 7 | 0 |
| Pages, 4 tệp | 78 | 3 | 0 |
| other, 21 tệp | 393 | 2 | 8 |
| server, 1 tệp | 28 | 0 | 0 |

Đối chứng dùng checkout detached riêng tại `E/base-control`, đúng base ghim,
với dependency cấp sẵn qua symlink; không cài đặt/fetch. Chỉ replay tệp/ca
đã hỏng, không lặp lại phần đo bộ nhớ NX106 đã đạt. `E/validation-commands.json`
ghi đủ argv, cwd, timeout, TMPDIR, log và kết quả của 21 lượt kiểm tra/đối
chứng. `E/base-*.json`, `E/final-*.json` lưu lỗi từ Node test event, gồm
code/message/cause/actual/expected/operator, không lấy exit 1 đơn lẻ làm bằng
chứng giống lỗi.

| Tệp đã hỏng trong selector | Hỏng base → cây giao | Phân loại / nguyên nhân |
|---|---:|---|
| `tests/net/nx79_road_scope_lifetime.test.mjs` | 1 → 1 | base/inherited: inventory consumer NX37 |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 → 4 | base/env: Darwin thiếu `prctl` |
| `tests/v2/i1e_activation.test.mjs` | 1 → 1 | base/env: đọc `/proc` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 → 2 | base/env: supervisor yêu cầu Linux |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 → 4 | base/env: Linux/startup supervisor |
| `tests/pages/build_pages.test.mjs` | 2 → 2 | base/inherited: public source refusals, stub exit 1 thay vì 2 |
| `tests/pages/rg4e_ui_text.test.mjs` | 1 → 1 | base/inherited: danh mục residual cũ còn hai nhãn RG2 |
| `tests/tools/tsport_test_select.test.mjs` | 2 → 2 | base/env: fixture nằm dưới jobs-out/CIFIX77 |

Hai ca F2 nhận `job=CIFIX77` do TMPDIR nằm trong E, thay vì `job=-`/`CRIT1`
mà fixture đòi: `jobIdOf` nhận đoạn jobs-out đầu tiên. Base và cây giao dùng
cùng TMPDIR được phép của job, cùng lỗi. Không sửa fixture hay bộ chọn để
che khác biệt môi trường này. Test Pages về deploy dùng `stub_wrangler.mjs`;
không gọi deploy thật hoặc đọc tài khoản Cloudflare.

`E/failure-comparison.json` xác nhận đủ 17 lỗi khớp, 0 lỗi chưa phân loại.
Chuẩn hóa chỉ gốc checkout; riêng diagnostic semaphore F2 còn chuẩn hóa ISO
timestamp, PID, wait_ms/held_ms. Giữ nguyên job/slot, assertion, expected
regex và dữ liệu lỗi; stack không đưa vào phép so. Mọi raw log vẫn giữ nguyên.

Fixture I1e cũ để lại hai tiến trình sống sau lỗi `/proc`. Chỉ dọn PID đã
được xác minh start identity, live ancestry tới shell của chính lượt chạy
và cwd trong worktree/E, từ con sâu nhất lên parent. Không đổi lỗi đó thành
pass. Bằng chứng lượt selector: `E/selector-processes-before-cleanup.json`,
`E/selector-owned-cleanup.json`; đối chứng: `E/{base,final}-i1e-cleanup.json`.
Checkout base tạm được gỡ sau khi các lượt đối chứng hoàn tất.

Phạm vi cuối chỉ ba tệp đã liệt kê; `git diff --check` đạt. Bản xem selection
cuối giữ nguyên 57 tệp, 56 đã chạy và một Darwin quarantine; bằng chứng tại
`E/selection-final.json`, `E/selection-coverage.json`. Production, artifact
và test đích giữ nguyên byte so với base. Không push/deploy/release.

STATUS: GO
