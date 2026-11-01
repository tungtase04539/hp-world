# TAL-A — báo cáo bàn giao

Ngày 26/10/2026; worktree `d-tal-a`, base `tonghop` tại `5f4ac3b57941753463d81b59ac8ccc1e77f549b6`. Một commit mã/test/tài liệu; không push, deploy hay áp DB production. SHA của commit chứa báo cáo: `git log -1 --format=%H -- phaseD/talent/TAL_A_REPORT.md`; bản bàn giao ngoài Git tại `C:/Users/Admin/hp-world-work/phaseD/talent/TAL_A_REPORT.md` ghi SHA đầy đủ sau commit.

## Đã triển khai

- 20 nút trade/drive/craft/social, VI/EN, đủ năm tầng, chi phí 1/2/2/2/3, cấp 1/3/5/8/10, prerequisite/milestone và effect key đúng v1. Mỗi nhánh 10 điểm. `stringsA` dùng namespace `talent.node.*` trong hai từ điển vi/en.
- `applyA` thuần trả modifier phần trăm/set và capability; `valuesA` áp một lần lên baseline ghim version, trần 30%, không nhân nối. Các mốc kiểm: pack 4→3,2 giây; giữ đơn 40→50 giây; đón khách 2→2,5 m; nấu ×1,2; mẻ 4→5.
- Adapter `createEffectsA` lấy snapshot/context/baseline/evidence từ dependency tin cậy, dùng cùng transaction `q`; kiểm recipe, cửa sổ nấu, nguyên liệu, mẻ, vị trí đón/epoch/phòng/điểm dừng, quyền giữ đơn và hạn đơn, thời gian soạn, một lần thử lại và cooldown 120 giây. Intent nhét nodes/giá/XP/thời gian bị từ chối. Thiếu adapter trả `service_unavailable`.
- Capability tầng 5 được giao CORE/ROLES; A không tự mở quán thứ hai. Không sửa QUAN, jobs3, vehicles, traffic, story, lương, giá, cap, collider hay đèn.

## Baseline thực và giới hạn tích hợp

Đã đọc tonghop: QUAN v1 nhận nấu 1–5 phần, stock tối đa 40, cap 18.000 đồng/tài khoản/ngày, nguyên liệu 500 đồng, NPC cách 30 giây. Minigame hiện có chọn nguyên liệu, chưa có timing server. Vì vậy baseline bài mới ±200 ms và mẻ 4 phần trong `baselineA` không được coi là baseline QUAN thật. CORE phải tạo authority recipe và ghim baseline khi nhận bài; không thay giá trị legacy để làm đẹp kiểm.

Catalog A ghép sơ bộ với B và validator CORE đang viết: đủ 40 nút, phân bổ craft đầy đủ tốn 10 điểm. Đây là kiểm tương thích mã đang viết, chưa phải nghiệm thu worktree ghép. CORE chưa có commit tích hợp tại thời điểm kiểm. Receipt lookup/fingerprint/revision, dedupe sourceId, consume/ledger/receipt cùng q, giới hạn trả lương và NPC limiter chung hai quán vẫn cần CORE nối. Chưa chứng nhận luồng TAL online, solo, recipe/sourceId/hold-order HTTP thật hoặc hoạt động đỉnh ROLES.

Manifest và hợp đồng hook: `phaseD/talent/impl/A/manifest.json`, `INTEGRATION.md`; fixture v1 chỉ phục vụ kiểm, không import vào sản phẩm. Bản sao bàn giao cùng đường dẫn dưới `C:/Users/Admin/hp-world-work/phaseD/talent/impl/A/` đã được đặt cho điều phối.

## Kiểm chứng

Kết quả đã xác nhận:

| Gate | Kết quả |
|---|---|
| Unit/contract TAL-A | 13/13 đạt; gồm 20 key, gate, baseline, discipline, chống intent giả, timing/radius/đơn và evidence thiếu |
| Pages + wave7 | 80 kiểm: 79 đạt, 1 bỏ qua, 0 lỗi |
| Net, qua register.mjs | 439 kiểm: 436 đạt, 1 bỏ qua, 2 lỗi trong lượt đầy đủ |
| Net kiểm lại nametags | 7/7 đạt; lỗi cấp phát của lượt đầy đủ không tái hiện khi chạy riêng |
| Net D16 còn đỏ | traffic16_sim.test.mjs:47: 40 xe không tiến đủ 1 m trong hơn 150 giây; traffic là tệp CORE, A không sửa |
| Browser qua gpulock | lite TIER 1, full TIER 3, Radeon 890M; 0 lỗi JS; modifier 20%, giá trị 240 ms và mẻ 5 khớp hàm server |
| Badges kiểm lại sau sửa fixture | 9/9 đạt với hai server đồng thời trên hai cặp cổng riêng |
| Server npm test | 766 kiểm: 761 đạt, 3 bỏ qua, 2 lỗi: SO-9 đã biết và badges do fixture dùng chung cổng; badges đã sửa bộ cấp cổng và kiểm lại 9/9 đạt, không sửa assertion |
| Cú pháp và whitespace | node --check tất cả JS/MJS mới, bash -n và git diff --check đạt |

Lệnh đã chạy:

```text
node --test tests/talent/a/contract.test.mjs server/test/talent_a.test.js
node --test tests/pages/*.test.mjs tests/wave7*.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/*.test.mjs
node --import ./tests/net/register.mjs --test tests/net/nametags.test.mjs
cd server; npm test
node tools/qa/gpulock.mjs run --gpu igpu -- C:/PROGRA~1/Git/bin/bash.exe tools/qa/tal_a.sh
node --check <từng tệp JS/MJS mới>
git diff --check
```

Từ J15 (01/11/2026) `ports-loader.mjs` chỉ chuyển tiếp: mọi fixture dùng cổng 0 và đọc cổng thật, không còn dồn vào 10422–10429, chạy server song song an toàn; đoạn dưới là ghi chép lịch sử.

Server chạy với `NODE_OPTIONS=--import=file:///C:/Users/Admin/hp-world-work/phaseD/d-tal-a/tests/talent/a/ports-register.mjs`. Loader chỉ chuyển cổng fixture trong bộ nhớ vào 10422–10429, không sửa assertion hay tệp legacy. Static/browser dùng 10420. Lượt server thăm dò đầu bị dừng khi phát hiện fixture còn dùng cổng tự chọn; lượt giới hạn cổng mới là lượt dùng báo cáo. Hai server đồng thời trong kiểm badges cần bộ cấp cặp cổng riêng; bộ cấp cổng đã được sửa và kiểm lại riêng. Không chạy browser ngoài gpulock.

Lượt Pages đầu thiếu esbuild; đã nối dependency QA hiện có và chạy lại. Lượt browser đầu thiếu đúng hai PNG horizon; server QA riêng đọc blob PNG tại asset commit `6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae`, không sửa asset. Ảnh gameplay là phố nền thực cùng kiểm import hàm dự báo, không phải UI thiên phú đã nối và không chứng nhận hiệu năng phố.

Log/ảnh không commit, ở `C:/Users/Admin/hp-world-work/phaseD/tal-a-evidence/`. Tờ xem nhanh `quick_review.html`, ảnh `lite.png`, `full.png`, dữ liệu `gameplay.json` ghi `__hp.tier` và `__hp.gpu`. Chi tiết lỗi và số lượng cuối ở các log `contract.log`, `pages-wave7-ready.log`, `net.log`, `nametags-recheck.log`, `server-ranged.log` và log kiểm lại có tên tương ứng.

## Tệp bàn giao và thời gian

Mã: `js/shared/talent/branches-a.js`, `server/src/game/talent/effects-a.js`. Kiểm: `tests/talent/a/{contract.test,ports-register,ports-loader}.mjs`, `server/test/talent_a.test.js`. QA: `tools/qa/tal_a.sh`, `tal_a_gameplay.mjs`, `tal_a_server.py`. Tài liệu/fixture/manifest: `phaseD/talent/impl/A/`, báo cáo này và nhật ký `docs/knowledge/10/TAL_A.md`. Không sửa KNOWLEDGE.md gốc; CORE thêm liên kết nhật ký.

Thời gian thực: 00:58:43 đến 01:37:15 UTC+7, khoảng 38,5 phút theo thời điểm mở phiên oa_codex; gồm đọc hợp đồng, triển khai và chờ hồi quy/GPU. Không có số liệu chi phí API trong phiên; không tự suy chi phí từ dự toán 4–5 giờ công. Không gọi tác tử con.

Gate còn đỏ: nghiệm thu tích hợp CORE (recipe/sourceId/hold-order, receipt và giao dịch thật, online/solo, quán thứ hai/ROLES); D16 ùn xe ngoài phạm vi A; SO-9 là ngoại lệ đã biết. Lượt npm đầy đủ vẫn ghi hai lỗi lịch sử của lượt chạy; kiểm lại riêng xác nhận badges đã được xử lý ở fixture. Không tuyên bố bản ghép hoàn tất.
