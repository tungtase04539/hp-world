# CIFIX67 — hồi quy pin nguồn vành A đã xanh trước dispatch

Base duy nhất cho diff/đối chứng hiện tại: `7e80cd8d033d67ec48359f5df04327be9e7ea3bc`.
Branch: `mac/CIFIX67`; máy Darwin arm64, Node 24.22.2.
E = `/Users/macstudio/hp-world-work/jobs-out/CIFIX67`.

## Kết quả và phạm vi

Đã xanh trên `7e80cd8d033d67ec48359f5df04327be9e7ea3bc`: hai lệnh CI chạy
riêng cho NE đạt 8/0/0 và SW đạt 9/0/0 (đạt/hỏng/skip), trước mọi chỉnh sửa.
Theo bước 1 của CIFIX67, giữ nguyên hai tệp đích cùng runtime/index đang xanh.
Sau thay đổi, hai tệp vẫn đạt 17/0/0; cộng regression mới là 19/0/0 ở cả plain
Node và preload. Selector có 16 lỗi có sẵn, đều tái lập trên base; lỗi mới: 0.

Chỉ commit `tests/ring_cifix67_sources.test.mjs`, `KNOWLEDGE.md` và báo cáo này.
Không đổi asset/ASSETS_SHA, generator, runtime, dữ liệu sector hoặc tools/ai.
Không cài đặt, tải mạng, push, deploy hay restart dịch vụ. Không dùng tác tử con.
Gate riêng và regression mới chỉ dùng Node. Không có tuyên bố GPU, đo lại payload
hoặc duyệt hình ảnh/chủ dự án.

## Nguyên nhân gốc và bản sửa đã có

Đã đọc CLAUDE.md, các phần KNOWLEDGE về pin vật liệu/CIFIX4/CIFIX9 và toàn bộ
đặc tả GBDCcF qua MAC_ATTACH. Các đầu vào chính: `failures.txt`, `ids.txt`,
`culprit.diff`, `culprit_log.txt` và `orig_spec.md` trong CIFIX67-in.

GBDCcF yêu cầu "repin/regenerate every artefact that pins changed GBDCc files"
và "No generator-logic changes". Diff thủ phạm `1fe5db9` đổi materials,
material_residency và cards_data nhưng không đổi sector NE/SW. Hai test đúng:
`tests/ring_a_ne.test.mjs:48` và `tests/ring_a_sw.test.mjs:83` băm byte từng
nguồn hiện tại rồi so với `sources.toolShas`; pin residency cũ làm assertion
dừng đầu tiên. Không phải lỗi render hoặc phụ thuộc Node còn thiếu.

| Nguồn | Pin cũ trong NE/SW | Pin đúng trên base dispatch |
|---|---|---|
| content/gfx/material_residency.json | `b22d5bcd8215f14f1109e8c409b74e3125ff9596a84058b1af3b1b9f7da6401c` | `010136cabf7d6f2def04154951f675cd7cf1c004478c47c73c08bd8fa037e765` |
| content/gfx/materials.json | `2ca5ba38c7fb27263f2addc3a5e8a5c19cc992db1a5223e8eac8f334e0564564` | `1c1e6b5511159dcab2073ba7e08f653159d965c847dea56c03026898a400c9f3` |
| js/gfx/kits/cards_data.js | `8bf9797ac38ad160b6c663d860f3f51bcc225ffa2b4648325c58362493e6c3ce` | `24f4b3a75662ae972dee57ced1ff3d109c5732001e3aaad529bad3a04329c1aa` |
| docs/gfx/ring_options.json | `083e8a55994266b00332085308bff40a3f2d8db579b0e4eab7ab18b61125f0a2` | `f031eae0458e3c7689cdc98c4b66456bfe608ca5d31a279a42d4bb7ec7a9363a` |

Ba nguồn đầu đổi ở thủ phạm; ring_options còn khớp tại `1fe5db9`, rồi đổi trước
dispatch. Commit `bef8523f0f97573eebd53ff74d31ae639f573f6c`, được merge bởi
base ghim với tên GBDCcFFUFU, đã sửa đủ bốn pin cho NE/SW bằng producer hiện có.
Vị trí đã sửa trước job: `content/cityx/ring_a/ne/sector.json:327` và
`content/cityx/ring_a/sw/sector.json:313`; chi tiết ở `prior-live-pin-repair.diff`.

Mỗi quadrant hiện khớp đủ 106/106 pin và giữ 146 owned keys. So với commit thủ
phạm, toàn bộ trường index ngoài toolShas bằng nhau. Hai test đích bằng byte
với cả thủ phạm và base dispatch. UID `XD3D/xd3_d_oil_drips` và guard
`cards.sources.materials!==materials.sha` vẫn còn; giữ ý định GBDCcF.
NW ghi provenance đo lịch sử, không có assertion so mọi nguồn với byte hiện tại;
không sửa bản đo NW để chữa pin đang được kiểm ở NE/SW.
Bằng chứng: `source-pin-proof.json`, `live-source-audit.json`,
`unchanged-production-and-targets.json` và phần GBDCcFFUFU của docs/GBDCc_REPORT.md.

## Thay đổi của CIFIX67 và regression

- `tests/ring_cifix67_sources.test.mjs:1`: tự nạp register trước; chỉ import
  Node built-ins. Dòng 17 kiểm cả NE/SW; dòng 20 bắt buộc bốn pin tồn tại, dòng
  22 so SHA-256 với byte nguồn. Vòng lặp cũ chỉ kiểm các mục còn trong map,
  nên ca mới còn ngăn cách "sửa" bằng xóa pin khỏi map.
- `KNOWLEDGE.md:1`: ghi nguyên nhân, phân biệt pin đang được kiểm với provenance
  lịch sử và lưu ý base đã được sửa trước dispatch.
- `docs/CIFIX67_REPORT.md:1`: kết quả và chứng cứ; bản E/CIFIX67_REPORT.md cùng byte.

Không đổi, xóa, skip, nới ngưỡng hay đổi kỳ vọng test có sẵn. Không dùng ngoại lệ
"test sai"; các assertion CI ban đầu là đúng.

Điều kiện "new fails-on-base" không thể tái hiện trung thực trên base dispatch
đã sửa. Ca mới đạt 2/0/0 khi đọc đúng sáu blob đầu vào từ SHA ghim, không phải
ca đỏ trên base hiện tại. Đối chứng đỏ riêng dùng sáu blob từ **commit thủ phạm
lịch sử `1fe5db9191cf9b2ee2a5d2f7301227cceb4d3813`**, không dùng nó thay base
noibo hiện tại: cùng ca mới hỏng 0/2/0 vì đúng pin residency trong log CI.
Snapshot này chỉ gồm hai index, bốn nguồn cần băm và cùng byte test mới; register
trỏ về bản checkout hiện tại, không import mã game. Cả plain/preload đều đỏ như nhau.

Tám đối chứng âm độc lập xóa lần lượt từng pin ở từng quadrant đều bị từ chối:
mỗi lượt 1 đạt/1 hỏng/0 skip ở đúng quadrant bị xóa. Chỉ sửa fixture E, không
sửa sector hoặc kỳ vọng trong repo. `missing-pin-controls.json` giữ kết quả;
SHA-256 test mới: `c8b2f88cdf86376e796110ee5d7b3d6e7faafb080b999537a2ba88956cd3ed0d`.

## Lệnh và số liệu trước/sau

Mỗi lệnh dài có deadline; TMPDIR của selector/replay nằm trong E/tmp.

| Lệnh từ gốc repo | Trước | Sau / đối chứng | Nhật ký E |
|---|---|---|---|
| `timeout 180s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_a_ne.test.mjs` | 8/0/0, exit 0 | 8/0/0 | before-ring-a-ne.tap; after-targets-preload.tap |
| `timeout 180s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_a_sw.test.mjs` | 9/0/0, exit 0 | 9/0/0 | before-ring-a-sw.tap; after-targets-preload.tap |
| `timeout 120s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_a_ne.test.mjs tests/ring_a_sw.test.mjs tests/ring_cifix67_sources.test.mjs` | Hai test cũ 17/0/0 | 19/0/0, exit 0 | after-targets-preload.tap |
| Cùng lệnh ba tệp, bỏ `--import ./tests/net/register.mjs` | — | 19/0/0, exit 0 | after-targets-plain.tap |
| `timeout 60s node --test tests/ring_cifix67_sources.test.mjs` và cùng lệnh có preload | — | Mỗi chế độ 2/0/0, exit 0 | regression-plain.tap; regression-preload.tap |
| `timeout 60s node --test "$E/pinned-base-regression/tests/ring_cifix67_sources.test.mjs"` | Blob từ base ghim | 2/0/0, exit 0 | regression-pinned-base.tap |
| `timeout 60s node --test "$E/historical-culprit/tests/ring_cifix67_sources.test.mjs"` và cùng lệnh có preload | Blob thủ phạm lịch sử | Mỗi chế độ 0/2/0, exit 1 | regression-historical-red.tap; regression-historical-red-preload.tap |

CI đính kèm tại thủ phạm ghi NE 7/1/0 và SW 8/1/0; đây là số lịch sử Linux,
không gán cho base dispatch hiện tại.

## Selector và đối chứng base

Lệnh bắt buộc đã chạy nguyên selector, không chạy full suite:

```sh
timeout 1900s python3 "$E/run.py" 1800 selector-run.log node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 7e80cd8d033d67ec48359f5df04327be9e7ea3bc --run --no-cache --test-timeout 300000
```

Quyết định `full:false`, chọn 50/1688 tệp cho ba tệp thay đổi; đủ năm nhóm đã
thực thi, exit thô 1. Footer nguyên văn:

`TEST_SELECT pass=746 fail=16 files=50 ms=889967 skip=10`

Mười skip có sẵn: R0_OV/R0_ATTACH chưa bật (2), thiếu Python+Pillow (8).
Gate riêng và ca mới không skip. Ca browser E9 real-font atlas được selector
chọn đã chạy thành công qua launcher headless hiện có; không bật lane GPU opt-in
của NX125. Không bỏ test browser chỉ vì gate riêng là Node.

Các tệp lỗi được replay có giới hạn bằng `timeout 2400s python3 "$E/baseline_replay.py"`.
Helper cất đúng ba thay đổi của job vào E, để HEAD/base ghim cùng toàn bộ tracked
byte và git status sạch, rồi chạy chỉ các tệp đỏ; cuối cùng khôi phục đúng byte.
Proof ở `base-clean-proof.json`, `base-after-status.txt`, `candidate-restored-status.txt`;
lệnh chính xác từng nhóm trong `base-replay-meta.json`.
Riêng watchdog đã replay đúng hai blob test/tool của base, chỉ import Node
built-ins, tại E/pinned-watchdog; `base-watchdog-source-proof.json` xác nhận byte.

| Tệp / nhóm lỗi | Số lỗi candidate → base | Phân loại và chẩn đoán |
|---|---|---|
| tests/fix2fu_watchdog.test.mjs | 3 → 3 | base/env: ENOENT khi scandir `/proc` |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 → 4 | base/env: Python không tìm được symbol `prctl` |
| tests/v2/i1e_activation.test.mjs | 1 → 1 | base/env: ENOENT khi scandir `/proc` |
| tests/v2/nx07_migration_scope.test.mjs | 2 → 2 | base/env: NX75 supervisor từ chối Darwin, yêu cầu Linux `/proc`/prctl |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 → 4 | base/env: ba lần từ chối Darwin; một assertion readiness `real migration 220 startup must be held` giống base |
| tests/pages/build_pages.test.mjs | 2 → 2 | base/existing: cùng source-context/signage release refusals; không sửa các công cụ kiểm chữ |

Đối chứng (đạt/hỏng/skip): watchdog 0/3/0; NX86 2/4/0; nhóm V2 13/7/0; Pages 32/2/0.
`selected-comparison.json` đối chiếu đủ 16 tên test và chẩn đoán: 0 lỗi mới.
Chỉ chuẩn hóa đường dẫn của bản sao watchdog và hai biến thể stack nội bộ
Node khi thông báo child exit/pipe close ở NX86; giữ nguyên mọi thông báo,
traceback Python, assertion và findings release. Không coi exit 1 của selector
là toàn xanh; 14 lỗi base/env và hai lỗi release có sẵn được ghi riêng ở trên.

Watchdog để lại fixture bị chặn và worker giữ SIGTERM handler sau khi ba assertion
đã đỏ. Chỉ dọn PID do phiên này tạo, kiểm lại birth identity, ancestry tới shell
của job và cwd trong worktree/E trước từng signal. Worker watchdog được dọn sau
deadline 300000 ms. I1e chỉ dọn fixture sau khi các assertion đã kết thúc, con
trước cha. Ghi nhận trong `selector-owned-*-cleanup.json`, `selector-i1e-*.json`,
`base-owned-worker-cleanup.json` và audit `base-*.log.json`. Không signal process
ngoài cây sở hữu, không dọn port hoặc temp của job khác.

Incidental: không có.

STATUS: GO
