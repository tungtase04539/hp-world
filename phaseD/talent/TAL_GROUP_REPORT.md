# TAL-GROUP — báo cáo bàn giao

Ngày26/10/2026 · nhánh `d-tal-group`, worktree riêng `C:/Users/Admin/hp-world-work/phaseD/d-tal-group`, nền tonghop `5f4ac3b5`. Không push/deploy/migration production; không sửa worktree tonghop hay tệp legacy/gói khác.

Commit: bản trong git được nhận diện bằng commit chứa chính báo cáo này (`git log -1 --format=%H -- phaseD/talent/TAL_GROUP_REPORT.md`). Bản bàn giao tại `C:/Users/Admin/hp-world-work/phaseD/talent/TAL_GROUP_REPORT.md` sẽ ghi SHA đầy đủ ngay sau một commit duy nhất, tránh tự tham chiếu SHA trong nội dung commit.

## Mã và hành vi

- Catalog bốn nhiệm vụ dinner/river_guests/street_lights/neighborhood_games12/16/16/20 phút. Bốn vai t3+ do server xác minh, bốn account khác nhau cho bonus. Một người hai đỉnh vẫn chỉ một chỗ. Bản thường2/3 người chia bốn việc đơn giản, không bonus; bản tập1–3 người với tối đa3 NPC không bonus/công trạng/xếp hạng.
- `createGroupModule`: intent whitelist, chỉ trưởng assign người đã đồng ý, ordered chặng inventory/act/checkpoint/ảnh D4. Kiểm số lượng thật trong bằng chứng, route water/walk, tốc độ/epoch/phòng, STATE≤2500ms, timing và ảnh sở hữu. Thiếu adapter cần dùng trả503; không có fixture runtime.
- Reservation nguyên liệu/vật tư được consume tại chặng nấu/dựng thành công trong cùng q; finish không consume lại. Hỏng consume rollback cả chặng. Huỷ khi hết người hoặc erasure trả phần chưa dùng, giải phóng cả peer. Rời nhóm có60s thay đúng vai/cùng bảng; quá hạn chuyển tập. Giữ roster/effect/revision/catalog snapshot; từ chối join/assign thường giữa phiên. Replacement chỉ là ngoại lệ nhiệm vụ trong60s, không thay roster giải thi đấu đang chơi.
- Chuyển canonical completion source + bonusPct25 sang CORE qua q. D10 nhận10/5 cơ bản hoặc12/6 đủ vai; không nhân job, không ledger tiền nhóm, không đổi lương/giá/cap. Membership phải có trước bắt đầu và không đổi đến chốt. CORE/D10 adapter chịu dedupe nguồn, interval overlap,720XP/ngày và cap24/12 theo account/ngày; **chưa có nghiệm thu các adapter thật**.
- `rankFor`/`snapshotRoster`: Tân0–5, Thạo6–13, Cao14–20 theo điểm đã kiếm; >10% ít nhất Thạo, >20%/đỉnh liên quan là Cao; floor mùa không giảm khi respec; đội=max. Có13 môn. `competitionRules` giữ cờ216/360, không hint/engine, timing216/300, đua kín cùng xe/authority, không tăng tốc phố, tour không dừng giờ rank, phiếu không tự bầu/mỗi danh tính một phiếu, thưởng trang trí/không tiền.
- Panel dùng kit hiện có, nút52px, nhận vai/assign/ready/chọn format/chặng/ảnh D4/finish/leave và nhận người thay; mount/destroy dọn listener, chỉ cập nhật qua ACK/refresh, solo chỉ xem. Command chỉ trả projection công khai; erasure còn redaction UUID người đã xoá trong receipt GROUP của peer. CORE nối vào app hiện có. Không app Hội thứ hai, không sửa clubs/LIFE/recipe.

## Tệp đổi

`content/talent/group/catalog.js`; `js/talent/group/{rank,view}.js`; `server/src/game/talent/group/{index,store,evidence,talents}.js`; `server/test/talent_group_store.test.js`; `tests/talent/group/{group,contract,adapter}.test.mjs`; `tools/qa/tal_group{.sh,_browser.mjs,_server.py,_session.html,_session.mjs,_ab.mjs}`; `phaseD/talent/impl/GROUP/{manifest.json,fixtures.mjs,INTEGRATION.md}`; báo cáo này; `docs/knowledge/10/TAL_GROUP.md`. Chỉ CORE thêm liên kết vào KNOWLEDGE.md gốc.

Manifest/imports/hooks/catalog/i18n/Pages/Docker và repro đã được đặt ngay tại thư mục bàn giao chung `phaseD/talent/impl/GROUP/` cho CORE, không gửi tin ra dịch vụ ngoài. Không scan filesystem runtime. SQL store dùng migration192 của CORE, không migration/bảng riêng.

## Kiểm chứng

Tất cả log/PNG/tờ xem nhanh ở `C:/Users/Admin/hp-world-work/phaseD/talent/impl/GROUP/evidence/`, ngoài git.

| Lệnh | Kết quả và phạm vi |
|---|---|
| `node --check` JS/MJS mới; Python AST; `bash -n`; `git diff --cached --check` | Đạt ở bước chốt mã |
| `node --test tests/talent/group/*.test.mjs server/test/talent_group*.test.js` |53/53 đạt; unit/contract/fixture + SQL PGlite, không phải online mission |
| `node tools/qa/tal_group_ab.mjs --a …/d-tal-a --b …/d-tal-b --roles …/d-tal-roles` |40 nút từ A eb36880a/B ef3241ba và8 vai ROLES0350a117; cooking20%→Thạo, crafting/shuttle25%→Cao, ID vai/nút khớp, đạt. CPU catalog, chưa ghép CORE |
| `node --test tests/pages/*.test.mjs tests/wave7_*.test.mjs` |79 đạt,1 skip,0 fail; runner kiểm nền HEAD trước commit, allowlist GROUP vẫn cần CORE nối |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/*.test.mjs` |436 đạt,1 skip,2 fail: roadprobe và D16 dưới đây |
| `node --import ./tests/net/register.mjs --test tests/net/roadprobe.test.mjs` |11 đạt,1 fail tái hiện: pothole3.116µs >2µs; không nới assertion |
| Server `npm test` |760 tổng:755 pass,3 skip,2 fail: SO-9 và native V8 crash trong erase_context; không tuyên bố full green |
| Server `node --test test/erase_context.test.js` | Retry riêng2/2 đạt; lần full runner có V8 fatal `jit_page_->allocations_.erase(addr) == 1`, không sửa assertion/legacy |
| `node tools/qa/gpulock.mjs run --gpu igpu -- C:/PROGRA~1/Git/bin/bash.exe tools/qa/tal_group.sh` | Lite TIER1/full TIER3, Radeon890M, mỗi lượt0 JS errors. Base gameplay + catalog preview; không phải GROUP online/performance |
| Cùng lệnh trên với `HPW_GROUP_SESSION_ONLY=1` | UI phiên: nút≥52px, pending/doubleclick/ACK/unmount/solo/D4 picker/lỗi picker/nhận người thay/dịch lỗi đạt;0 JS. testOnly, không nhiệm vụ online thật |

53 ca phủ bốn nhiệm vụ ×1/2/3/4 người với NPC, thêm bốn nhiệm vụ ×2/3 người thường; vai thiếu/đúp/hai đỉnh; quyền Google/tuổi/play-limit/block fail closed; thiếu service; rollback consume/finish; ảnh người khác; source replay; STATE cũ/mất STATE tự mở60s; tách nước/đất/tốc độ/epoch; rời60s, thay cùng bảng/khác bảng/hai người rời; chờ đủ4 thay vì tự bắt đầu2; đổi Hội; freeze roster sau đổi cây; chốt qua00:00 VN; erasure/giải phóng/redact peer receipt; rank theo điểm chưa phân/power/floor; manifest, VI/EN NFC và adapter base/bonus/AFK gap. Fixturev1 còn có719XP, respec pending/ready và retry cùng UUID/đổi payload. Không tuyên bố cap720/24/12 hoặc receipt đã đạt nhờ fixture.

Bằng chứng: `browser.json` có __hp.tier/__hp.gpu của lite/full; `quick_review.html` và `game-{lite,full}.png`, `preview-*-vi.png`/`preview-*-en-mobile.png`; `session-ui.json` + `session-ui-vi-mobile.png` là panel fixture riêng. Đã xem ảnh, chữ125% không tràn ngang, tương phản teal/kem đã sửa. Không lấy ảnh fixture UI làm chứng nhận hiệu năng phố.

## Gate còn đỏ và tích hợp cần làm

1. **CORE chưa có commit sẵn để nghiệm thu bản ghép tại lần kiểm nhánh cuối.** A/B/ROLES đã chốt, đã kiểm CPU catalog trực tiếp như trên. GROUP đã cung cấp store và talent adapter; CORE cần inject snapshot/floor/effects/observe, locks, membership/invite/block, step/completion evidence và UI/legacy hooks như `INTEGRATION.md`. Cần4-client online và2-client+NPC, thật HTTP/WS; không lấy panel preview thay gameplay.
2. CORE development hiện nhận completion prefix và fact `group_bonus`. Adapter GROUP đã ghi base→bonus riêng cùng q, đồng thời yêu cầu intervals tin cậy cho gap AFK. Cần kiểm SQL thực qua adapter này; chỉ chuyển `bonusPct` vào observe không tạo bonus. A/B thống nhất delta%; không đổi key/API đóng băng.
3. Cần kiểm thật receipt-before-revision/fingerprint/transaction/restart, late bonus đúng ngày VN/cap720, group cap24/12 theo account khi đổi Hội, không doublemerit cùng job, rankFloor đúng mùa và kết quả giải/trang trí D10. Các bộ tính/authority này thuộc CORE/legacy, module không giả thành công.
4. Net đỏ: `tests/net/roadprobe.test.mjs:213` ngưỡng CPU2µs (retry3.116µs); `tests/net/traffic16_sim.test.mjs:47` D16 congestion40 xe đứng>150s, yêu cầu0. Các tệp test/roadprobe/traffic không bị sửa trong gói; không thuộc quyền ghi GROUP. Ghi blocker cụ thể, không coi là ngoại lệ SO-9.
5. Gate cổng toàn bộ regression chưa đạt: runner legacy `server/test/helpers/client.mjs` hardcode game/admin0, dùng ephemeral OS port. GROUP unit/PGlite không listener; QA riêng chỉ10450. Không sửa runner legacy ngoài quyền; cần override từ CORE/coordinator để chứng nhận mọi listener trong10450–10459.
6. Server full runner không sạch do native V8 JIT/WASM crash trong erase_context; retry2/2 đạt nhưng chưa có một lượt npm toàn bộ sạch ngoại trừ SO-9. SO-9 tái hiện đúng `fix1_regress.test.js:458`, script `bao-ve-bi-mat.ps1` thiếu câu giữ cửa sổ; đây là ngoại lệ đã cho phép. Các tệp này không thuộc GROUP. CORE cũng cần thêm `.gitattributes` LF cho script QA mới khi ghép để tránh CRLF ở checkout khác.

## Thời gian và chi phí

Mốc artifact đầu:01:00:29 ngày26/10/2026 giờ VN; chốt kiểm và chuẩn bị commit khoảng01:46 cùng ngày, khoảng46 phút được ghi nhận, gồm chờ GPU và npm toàn bộ27,4 phút. Phần đọc trước artifact không có bộ đếm riêng. Dự toán6–8 giờ công là đầu vào, không phải thời gian đã tiêu. Không có số liệu thanh toán/token cost được công cụ cung cấp, nên không ước đoán chi phí API. Không gọi dịch vụ tính tiền hay tạo asset mới.
