# CIFIX131 — chia nhỏ việc đọc bản ghi trong street planner

Base duy nhất: `134c5f737c3701e2cfba56fd866f409baf3be1c5`; nhánh `mac/CIFIX131`. Máy native macOS arm64, Node 24.22.2. E = `/Users/macstudio/hp-world-work/jobs-out/CIFIX131`. Đã đọc CLAUDE.md, KNOWLEDGE liên quan, docs/CIFIX125_REPORT.md và toàn bộ đặc tả/log/diff LTOVAL1 qua MAC_ATTACH. Không dùng ref noibo cục bộ.

## Kết quả trước sửa

**Đã xanh trên `134c5f737c3701e2cfba56fd866f409baf3be1c5`: `tests/gfx_gbre_world.test.mjs`.** Giữ nguyên byte test này, mọi assertion/threshold/clock của nó và `placeStreetAsync`.

Đúng lệnh CI:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gbre_world.test.mjs
```

Mac: **1 đạt / 0 hỏng / 0 skip**, exit 0, 148,393 s (`E/before-gfx_gbre_world.log`). Hai plan đều 86.770.615 byte, SHA-256 `c416189382596488324b9cb891fe7af3c39aa1b02ea36905346d223a70d377c2`; 6.271.281 slices, thread CPU resolution 0,001 ms. Wrapper `timeout --kill-after=10s 1100s`, TMPDIR thuộc thư mục riêng của job dưới hp-world-work/tmp.

Đối chứng Linux: image CI `hp-box:3` không có sẵn. Dùng image đã cài `hp-box:2`, Linux aarch64/Node 24.21.0, không pull/network, checkout mount chỉ đọc, RAM container 6 GiB, cùng lệnh Node: **1/0/0**, exit 0, 230,854 s (`E/linux-before-gfx_gbre_world.log`). Hai plan cùng 86.770.646 byte/SHA `afa52442773ee995c46897ef3b4605661f64baf0c1f4ad90985951dee6275c94`. Không so byte giữa hai hệ điều hành: oracle so hai worldSource độc lập trên cùng môi trường. Wrapper ngoài 1200 s, timeout trong container 1100 s, container tự xóa khi hoàn tất.

## Nguyên nhân đã chứng minh và giới hạn quy kết

Attachment CI ghi failure tại admission `js/gfx/street/place.js:41`: `Street planning slice 510.90ms exceeds 300ms`, trước khi so byte. CIFIX125 chỉ sửa validator cgroup NX82; báo cáo đó đã ghi chưa chữa được slice của world. Job này không lặp lại bản sửa validator hoặc đổi clock test.

Lỗ hổng runtime tái hiện trên chính base ghim: `copySteps` dùng `Object.entries(value)` để lấy toàn bộ cặp khóa/giá trị trước khi vòng lặp có thể nhường. Finalizer gọi helper này cho prepared input và choices. Một bản ghi có nhiều lần đọc nhỏ vẫn gom toàn bộ chi phí vào một `steps.next()`.

Regression mới gọi `placeStreetAsync` thật, prepared input đúng schema, profile T1; 96 getter thuần luôn trả cùng số, mỗi lần cộng 510,9/96 ms vào clock tất định. Không sleep hoặc tạo áp lực host. Base đọc cả 96 trước khi nhường, sau pass 8, rồi ném **đúng lỗi 510,90 ms/300 ms**. Đây là lỗi runtime, không phải thiếu import/setup. Đối chứng một getter opaque 510,90 ms đã bị từ chối trên base và phải tiếp tục bị từ chối sau sửa.

Diff LTOVAL1 giữ nguyên mã street planner; thay ground shader/raster, thêm nguồn oval và gỡ decal lanes. `worldSource` có nạp landuse gián tiếp; không được suy rằng nó không nạp chỉ từ import trực tiếp. Diagnostic trước sửa chạy planner thật hoàn tất 6.271.281 slices, max 14,114 ms CPU, không GC >20 ms (`E/planner-diagnostic.json`). Chưa có telemetry phase/GC của lần hp-box:3 để chứng minh eager enumeration chính là đoạn gây 510,90 ms lịch sử. Bản sửa đóng lỗ hổng cooperative copy đã tái hiện; **không tuyên bố tái hiện đầy đủ failure lịch sử hoặc bảo đảm mọi GC/callback dưới 300 ms**.

Ý định LTOVAL1 được giữ nguyên: shader, oval/raster, lanes, geometry, asset và mọi pin không đổi.

## Thay đổi

- `js/gfx/street/slices.js:63`: dùng danh sách khóa rồi đọc từng giá trị giữa các checkpoint; không cấp phát mảng cặp/đọc đồng loạt giá trị. Giữ thứ tự khóa enumerable-own-string, kiểm finite/cycle/nonserializable, bỏ undefined và chuẩn hóa -0.
- `tests/cifix131_street_copy.test.mjs:1`: tự register ở statement đầu, mọi import sau là dynamic. Hai ca Node gồm gradual record và opaque overrun; gradual plan so byte/SHA sync đã chụp trên base trước sửa: 10.174 byte, SHA `877124df5071b6aa03f71bb6d7045b4417d42808ecedb805ecca57122a40be4e`.
- `KNOWLEDGE.md:2`: ghi bẫy eager read, kiểm chứng và giới hạn quy kết.
- Báo cáo này, cùng byte với `E/CIFIX131_REPORT.md`.

## Test oracles updated

Không có. Không sửa, xóa, skip, nới ngưỡng hoặc đổi kỳ vọng của bất kỳ test cũ. Pin mới lấy từ sync planner nguyên bản; không repin asset, shader hay plan cũ.

## Kiểm thử trước/sau

Mọi lệnh từ worktree, có timeout ngoài và TMPDIR riêng. Số theo thứ tự đạt/hỏng/skip.

| Lệnh Node | Trước | Sau | Timeout | Evidence E |
| --- | --- | --- | --- | --- |
| `node --test --test-concurrency=1 --test-reporter=tap tests/cifix131_street_copy.test.mjs` | 1/1/0, exit 1 | 2/0/0, exit 0 | 120 s | `base-regression-plain.tap`, `after-regression-plain.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/cifix131_street_copy.test.mjs` | 1/1/0, exit 1 | 2/0/0, exit 0 | 120 s | `base-regression-preload.tap`, `after-regression-preload.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/gfx_xb5bsl_slices.test.mjs tests/gfx_gbre_yield.test.mjs` | 22/1/0, exit 1 | đang kiểm | 120 s | `base-area.tap` |
| Đúng lệnh world CI ở trên, native Mac | 1/0/0 | đang kiểm | 1100 s | `before-gfx_gbre_world.log` |

Hai lượt regression đỏ trên checkout tại HEAD đúng base, chỉ có test mới untracked; `E/base-regression-proof.json` xác nhận helper, planner, worldSource và test CI nguyên byte base. `E/copy-pin-base.json` lưu pin chụp trước sửa. Hai mode hỏng đúng assertion admission, không phải setup. Không gọi đối chứng lịch sử là fails-on-base.

Lỗi area đã có trước sửa: `XB5bSLFU pass1 and pass2 yield inside gradual callbacks with exact dispatch tapes`, cùng 206.449 byte nhưng SHA arm64 `c665cb47…` khác pin `8344fb6b…`; giữ nguyên oracle. Sẽ đối chiếu candidate theo đầy đủ payload.

## Selector

Lệnh bắt buộc dùng pinned base, timeout ít nhất 90 phút; không full suite. Preview bốn path chọn 637/2024, full=no. Kết quả chính thức đang kiểm.

## Phạm vi và Incidental

Không incidental edit. Không đổi asset/ASSETS_SHA, tools/ai, checker chữ, shader/raster/geometry LTOVAL1 hoặc test cũ; không cài/fetch, child agent, sudo, push/deploy/release hay restart dịch vụ. Container Linux chỉ chạy một test Node, không GPU. Mọi test temp ở `/Users/macstudio/hp-world-work/tmp/CIFIX131` được dọn khi xong.

STATUS: NO-GO: đang chờ kiểm hồi quy và selector
