# G0bFFUFU — tiếp nối G0bFFU, 2026-11-05

Đã hoàn tất test và tài liệu của mục2–4, cùng định dạng fixture ở mục5. Smoke chức năng đã vào phố, kiểm9 màn chờ và một sự kiện cho mỗi lần chụp; **mục1 còn giới hạn: 8 app mở qua điều hướng solo thật, `rep` kiểm bằng mount với context online giả**. Hợp đồng đã gộp quy định `rep.soloOk=false`; hộp không có dịch vụ game online. Không chứng nhận9 app qua điều hướng của một phiên online thật.

Baseline hộp là `02f38a6` (bản sao phẳng đã chứa G0bFFU). Commit test/tài liệu đầu: `1dba89c`. Candidate chỉ thay KNOWLEDGE, CONTRACTS, test server, fixture snapshot, QA helper và báo cáo này. Runtime FEATURES/v2push/sổ cái/6 emit/phone/photo giữ nguyên byte so với baseline; `scope_proof.json` lưu SHA-256 và kiểm CONTRACTS chỉ nối thêm. Không cài phụ thuộc, tạo tác tử con, sửa asset, push hoặc triển khai.

- `CONTRACTS.md` ghi G15/R1 phải cấp `session.area` quyền uy K1–K8 để `v2.lot.changed` đến người chơi; chưa có provider thì không gửi. Không suy membership từ SPAWNS/vị trí client. Test mới đi từ singleton qua push đến gateway, kiểm đủ8 khu, byte EVENT67, CAPS, khu khác, phiên chưa có khu, đổi/xoá khu.
- Test ledger ghim `enabled ⇒ v2bus.size()>0 ⇒ giới hạn v2`: config override env theo cả hai hướng, debit50 triệu khi bật, chặn quá giới hạn, quay về1,5 triệu sau stop dù policy đã cache. `isEnabled()` chỉ là đề xuất cho bản sửa hợp đồng G0 sau.
- G0c ưu tiên hơn spec cũ “không dữ liệu ảnh”: `hp-photo-shot` có Blob PNG cục bộ + photoId đã được `rememberPhoto` nhận. Câu cá/diều/bữa ăn/arcade/quay không có fact vì catalog chưa có tên/schema; chủ dự án thêm catalog trước nếu cần.
- Snapshot điện thoại chỉ đổi định dạng: deep-equal với baseline, dòng dài nhất2711→30 ký tự. Không có secscan của host trong hộp nên không tuyên bố đã chạy lại gate đó.

| Kiểm tra | Kết quả | Bằng chứng dưới `/work/evidence/g0bffufu/` |
|---|---|---|
| Server baseline | 5/5 đạt, exit0 | `server_baseline.tap`, `server_baseline_result.json` |
| Server candidate | 7/7 đạt, exit0 | `server_final.tap`, `server_final_result.json` |
| Toàn bộ v2 | 112 đạt /1 lỗi /0 skip, exit1 | `v2_final.tap`, `v2_final_result.json` |
| Test purity không sửa | 10 đạt /1 lỗi, exit1 | `contracts_unchanged.tap`, `contracts_unchanged_result.json` |
| Snapshot dữ liệu | Bằng nhau | `fixture_format.json` |
| Smoke lần đầu, off + on | Cả hai vào phố; exit1 do helper phân loại log fixture | `smoke/boot_smoke.json`, `smoke_result.json` |
| Smoke xác nhận, on | 9 màn, photo đạt; exit0 | `smoke_final/boot_smoke.json`, `smoke_final_result.json` |

Lỗi duy nhất của suite v2 là `shared modules stay pure, frozen exports and no live imports`: `tests/v2/contracts.test.mjs:37` đọc thư mục `js/shared/v2/story/` bằng `readFileSync`, gây EISDIR. Primer đã ghi bẫy này; tệp test đó không thay đổi và chạy riêng tái hiện cùng lỗi. Hai test mới của server, sáu test client G0b và các binding G0c đều đạt. Không sửa test purity hoặc mô tả toàn suite là xanh. Không chạy lại toàn server/root suite vì thay đổi runtime bằng0 và các kiểm tra liên quan đã hoàn tất.

Các lệnh đã chạy, từ gốc repo; mảng argv đã mở rộng và exit code có trong các tệp `*_result.json`:

```sh
node --test --test-concurrency=1 server/test/v2_g0b_hooks.test.js
node --test --test-concurrency=1 tests/v2/*.test.mjs
node --test --test-concurrency=1 tests/v2/contracts.test.mjs
node tools/qa/g0b_boot_smoke.mjs /work/repo /work/base /work/evidence/g0bffufu/smoke
node tools/qa/g0b_boot_smoke.mjs /work/repo /work/base /work/evidence/g0bffufu/smoke_final on
node --check tools/qa/g0b_boot_smoke.mjs
node --check server/test/v2_g0b_hooks.test.js
git diff --check
```

Môi trường smoke: giới hạn cgroup6GiB (6442450944B), Chromium156.0.8078.73, CPU SwiftShader, tier1, `quality=lite&qa=1&aq=0`, lượt bật thêm `v2=1`. Chỉ một Chromium hoạt động tại một thời điểm; không chạy PGlite cùng browser. Tổng3 lần dựng thế giới trong2 phiên browser nối tiếp, service worker bị chặn, ảnh640×360; ảnh tổng hợp864×540. Không có OOM ở cả hai lần chạy. Đây là kiểm chức năng, không phải phép đo hiệu năng GPU. `/work/base` không tồn tại nên không có lượt browser baseline riêng; off/on dùng cùng runtime của hộp.

Lượt v2 cuối đăng ký đúng9 app: jobs4/shop4/fleet/house/so/album/rep/origin/npc-contacts. Mỗi màn có “Sắp mở” và “Tính năng này sẽ mở sớm.”. `rep` vẫn bị từ chối qua `openPhone('rep')` trong solo; helper lấy app đã đăng ký thật rồi mount bằng context UI online giả trên màn điện thoại, không đổi net/session hay luật solo. Ảnh tổng hợp đánh dấu rõ fixture này.

Mỗi lượt v2 bấm shutter thật đúng1 lần, nhận đúng1 `hp-photo-shot` và1 `hp3d:photo-taken`; photoId trùng bản ghi đã nhận, Blob là cùng object trong session, các metadata được đóng băng. PNG tải về ở lượt cuối640×360,239715B, khớp kích thước Blob. Ảnh gốc, màn “Ảnh đã lưu.” và9 màn chờ đều đã được xem trực tiếp, không trống.

Không có pageerror, request bất thường hay GLB tải cuối lỗi. Có10 phản hồi404 dự kiến cho9 đường dẫn module app chưa triển khai (jobs4 được yêu cầu thêm một lần để dựng khung cho fixture rep); lỗi console404 tương ứng được lưu riêng. Helper chỉ miễn đúng đường dẫn khai báo mà tệp còn thiếu và đúng status404, không bỏ qua lỗi JS/GLB khác. Lượt off không tải module v2; mỗi lượt on tải registry và v2_apps.

`tools/diag.mjs` thực sự chạy trên thế giới live qua CDP, thay duy nhất launcher bằng adapter dùng lại trang đã tải. Lệnh con là `node --import <out>/diag-register.mjs tools/diag.mjs`; assertion của diag giữ nguyên. Cả off/on lần đầu và on xác nhận đều hoàn tất kiểm phương tiện, NPC/nhiệm vụ và bất biến giao thông; các bộ đếm vi phạm đều0. Exit của diag luôn1 do **thiếu sẵn `audit/herokit_keep_v1.json`**, gồm thông báo git nhiều dòng; không tạo fixture thay thế. Log: `smoke/diag_off.txt`, `smoke/diag_on.txt`, `smoke_final/diag_on.txt`.

Lần smoke đầu exit1 vì helper tách một lỗi fixture thành3 dòng rồi yêu cầu chỉ có1 dòng. Đã sửa nhận diện bằng so khớp nguyên khối đúng lỗi thiếu fixture; thêm bất kỳ vấn đề khác vẫn làm gate trượt. Giữ nguyên toàn bộ kết quả/source lần đầu (`smoke_first_source.mjs`), không sửa lại thành pass. Lượt xác nhận riêng `on` chạy lại đầy đủ thao tác và diag, exit0; source chốt ở `smoke_final_source.mjs`.

Ảnh tổng hợp9 màn chờ; ô `rep` là fixture đã nêu:

![9 màn v2, rep dùng context online giả](../../evidence/g0bffufu/smoke_final/on-phone-all.png)

PNG từ lần bấm chụp cuối:

![Ảnh gốc đã lưu](../../evidence/g0bffufu/smoke_final/on-photo-original.png)

[Màn xác nhận lưu ảnh](../../evidence/g0bffufu/smoke_final/on-photo-saved.png) · [Vào phố mặc định](../../evidence/g0bffufu/smoke/off.png) · [Vào phố v2](../../evidence/g0bffufu/smoke_final/on.png). Từng ảnh app gốc nằm cùng thư mục, tên `on-phone-<id>.png`. Bản báo cáo di động với liên kết ảnh tương đối là `/work/evidence/g0bffufu/REPORT.md`; bằng chứng được mang ra cùng lượt, không đưa PNG vào Git.

G15/R1 vẫn là chủ phần cấp membership khu. Phần cần xác minh thêm của smoke là điều hướng `rep` trong một phiên online thật; giới hạn đó không được thay bằng tuyên bố9 app đã đi qua launcher online.

STATUS: PARTIAL
