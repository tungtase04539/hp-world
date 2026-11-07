# XB2c — Attempt B: preflight và điều kiện dừng (2026-11-07)

Không triển khai runtime: contract gate bắt buộc trượt trên base được giao. Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước mọi thao tác kho, tạo tag `noibo` tại root commit `7bd1c875b4141914bd7cdd7f52b54eb4e4a788e7`, rồi kiểm đầu vào và REQUIRES. Không sửa contract hoặc tệp của XB3 để làm gate xanh.

## Lý do NO-GO

Dòng bắt buộc:

```text
REQUIRES: js/gfx/materials/chunks.js :: \bregisterChunk\b
```

không khớp. `js/gfx/materials/chunks.js:2` export `createChunks`; dòng 4 định nghĩa `register(slot, ...)`; dòng 13 trả `{register,hash,code,uniforms,lock,...}`. Toàn bộ tệp không chứa `registerChunk`.

API tương ứng **có tồn tại ở tệp khác**: `js/gfx/materials/library.js:182` định nghĩa `registerChunk(slot,def)`, gọi `chunks.register(slot,def)` và được đưa vào object `library` tại dòng 184. Đây là sai khác giữa locator của contract và mã base, không phải kết luận rằng khả năng đăng ký chunk hoàn toàn thiếu. Tuy nhiên task quy định “every REQUIRES line matches” và nếu không thì `STATUS: NO-GO: XB2a/XB2b chưa đủ`; không có ngoại lệ cho việc tự thay locator. Dừng ở preflight theo điều kiện cụ thể này.

Bằng chứng: `/work/evidence/xb2c/contracts_verified.json`, `chunks_base.txt`, `source_hashes.json`, `preflight_verified.txt`. Chạy lại:

```sh
node /work/evidence/xb2c/verify_preflight.mjs /work/repo
```

Kết quả script (exit 1):

```text
attachments: 79/79
contracts: 35/36
freshness: 39/39
failed: js/gfx/materials/chunks.js :: \bregisterChunk\b
```

## Đầu vào, freshness và các API đã xác nhận

Mọi tệp trong `/work/attach/XB2-in/MANIFEST.json` khớp cả SHA-256 lẫn số byte; không thiếu đầu vào. Chi tiết từng tệp: `attachments_verified.json`. `freshness_verified.json` kiểm RB_B64 UTF-8, kit index, type rules, XB1 source/aggregate, xsection, variant JSON/aggregate và toàn bộ source dictionary của card catalogue, kể cả plan/materials/generator/card code/render constants. Không stale; không chạy generator, không có commit 0.

`docs/XB2a_REPORT.md:18039` kết thúc PARTIAL: còn geometry prose/cap literal/night prose và authored material/visual acceptance. `docs/XB2b_REPORT.md:447` kết thúc PARTIAL: còn authored coverage/memory, family geometry/cost, program budget/point shadows, full-art bake/precision và ΔE/night parity. Các API assembler, batches, plan, LOD1/LOD2, card loader và facade material đều khớp regex; không coi các STATUS PARTIAL đó là nghiệm thu hình ảnh.

X0d có đủ `flags/profile/warmup/index`, `docs/gfx/render_core.md`, import `initGfx2` tại `js/main.js:82` và lời gọi tại dòng 87. Tài liệu hướng dẫn consumer đọc `window.__hp.gfx.profile.id` sau install; không tài liệu hóa session accessor sớm cho package. `parseGfx2(...).has('kits')` và `registerWarm` là các tên thực tế. Mọi boot bật cờ sau này vẫn phải truyền `qaProfile` như task; phiên này không boot.

XB9 có `sharedMaterialLibrary` tại `js/gfx/materials/shared.js`; consumer phải dùng cùng Promise/thư viện theo profile. `docs/XB9_REPORT.md:798` kết thúc PARTIAL, còn Start barrier. Quan sát mã trực tiếp: `js/gfx/warmup.js:35` gán `entry.material=entry.factory()` không await. `js/main.js:1710` chỉ chờ `_gfx.warm(...)` trước `return result`. `docs/gfx/XB9_LANDMARKS.md:43` đã yêu cầu owner thêm `await world.lmProc.gfxReady;` sau lời gọi đó. Đây là vấn đề bàn giao đã có ở base, chưa được thử hoặc giải quyết trong XB2c; không sửa main.js.

## Hook, test và nghiệm thu

Không tạo runtime/worker/cache/probe/test XB2c, không thêm hook. Hunk `js/citygen.js` và `js/world.js` đều rỗng; `git diff --numstat noibo -- js/world.js js/citygen.js` không in dòng nào, tương ứng mỗi tệp +0/-0.

| Mục | Kết quả phiên này |
| --- | --- |
| Tests đỏ trên base, Provides, runtime/worker/cache tests | Chưa chạy/viết vì dừng ở contract gate; không có bằng chứng red/green |
| Whole suite base/final theo tên | Chưa chạy; không tạo base worktree sau gate trượt |
| Flag-off T1/T3: 24 views, pixel/shader/structure/RB/grid/collision | Không boot, không có kết quả raster hoặc snapshot; mã game không thay đổi so base |
| Flag-on T3/T2M/T1/T0: coverage, calls/tris, share, golden, night, memory, slice/tick | Không triển khai/không đo; không báo đạt |
| Drive và programs sau Start, non-kit chunk parity | Chưa chạy |
| Swap: monotonic/timing/no-hole/ΔE | Chưa chạy |
| Cache hit, IndexedDB lỗi, context loss/restore | Chưa chạy |
| Legacy sign offsets >0.15 m | Chưa đo |
| diag, waterbfs | Chưa chạy vì không tới bước triển khai/QA |
| Static runtime inert/pure worker/WebGL1/eval/brand scan | Không có mã runtime mới để kiểm |

Không có số đo hiệu năng hay màu từ SwiftShader. Không chọn provisional constants, không nới radius/share/budget. Không thêm `## Runtime` hoặc Provides giả cho tính năng chưa tồn tại. Chỉ tạo báo cáo này và append một mục cuối KNOWLEDGE; source game giữ nguyên byte. Bằng chứng kiểm allowlist, numstat, prefix KNOWLEDGE và dung lượng nằm trong `final_audit.json`; diff thực tế trong `diff_stat.txt`.

## Claude decides và bàn giao

1. Sửa REQUIRES thành `js/gfx/materials/library.js :: \bregisterChunk\b` nếu API instance hiện tại chính là hợp đồng dự định; hoặc giao owner XB3 bổ sung API được duyệt vào `chunks.js`. Cần kiểm lại gate trên snapshot dùng để dispatch, không thêm comment chứa tên chỉ để thỏa regex.
2. Giải quyết Start barrier của XB9/X0d trước khi yêu cầu XB2c bảo đảm compile/publication trước Start. Anchor thực tế của hook được XB9 đề xuất là callback ở `js/main.js:1710`, sau `await _gfx.warm(renderer, camera, scenePass?.sceneRT)` và trước `return result`. Consumer XB2c còn cần chứng minh fade chunk đăng ký trước lần warm đầu trên cùng thư viện.
3. Sau khi contract thống nhất, chạy lại công việc từ commit 1 (tests đỏ), rồi runtime, worker/cache, citygen, world, probe, report. Không có thay đổi runtime XB2c để merge từ Attempt B này.

XB10 chưa có golden runtime mới; XB11 chưa có Pages rows/card publication mới; XB5b/G8 chưa có anchors/offsets đo trong game; XB8 chưa có runtime feed mới; XB13 chưa có kit cells mới. XH1 vẫn cần đo CPU submit/chi phí kitsTick và idle slices trên điện thoại, GPU ms của LOD0 batches theo profile, và memory soak iOS sau khi có bản tích hợp. Hộp không thay thế các phép đo đó.

## Tự phản biện và phần còn mở

Lỗi contract là sai locator có thể sửa ở điều phối, không chứng minh runtime bất khả thi. Dừng theo điều kiện ràng buộc giúp tránh tự miễn gate, nhưng toàn bộ mục 1–7 và nghiệm thu game của XB2c vẫn chưa thực hiện. Đọc code không thay thế kiểm frame đầu, shader variants, bộ nhớ hay ảnh. Không có pass giả từ việc game giữ nguyên; báo cáo này chỉ chốt preflight NO-GO và nguyên nhân có thể tái lập.

STATUS: NO-GO: XB2a/XB2b chưa đủ
