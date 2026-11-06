# KF1c — đủ 30 vật hiếm từ nguồn durable qua G16

Ngày 06/11/2026. BASE dispatch: 61e9ef661eb31acf70aa42bf93f6217ea82d1dd8. Bắt đầu 17:41:12 UTC; chốt code 18:31:13 UTC (phút 50, trước mốc 180). Làm một tác tử, dùng dependencies đã cấp, không tải/cài thêm, không push/deploy. Bằng chứng ở /work/evidence/kf1c/.

## Kết quả và phạm vi

Đã thêm pure rules, policy đã duyệt, server service/API/G0c discovery, migration242, solo producer và client lifecycle ports cho cả 30 ID KF1a. Chỉ tạo các tệp cho phép và append một mục KF1c tại EOF KNOWLEDGE.md. Không sửa provider G16/G18/G2/G15, bus/contracts/registry, test cũ, assets, package hoặc lockfile.

Client được kiểm thử với providers G18/G20/G16 thật qua port tiêm. Production boot/auth và callback mở Sổ còn là phần I1 phải mount; báo cáo này không coi đó là wiring đang live. Hợp đồng và ví dụ cụ thể ở [KF1_RARE.md](v2/KF1_RARE.md).

Giữ catalog362 rows,14 kite models, quota diều18/overall281, rare cap30 và10 hoa; không thêm ảnh/frame/cabinet, tiền, XP hoặc inventory. 13 icon hiếm thiếu vẫn thuộc Design, giữ fallback G16 đã duyệt.

## Policy, input và dispatch

Binding APPROACH_KF1 §4.4/7/8; R1 là authored source truth, R2/R3/R4 được owner duyệt “Đồng ý hết” ngày06/11/2026 khoảng22:55 giờ địa phương. Không còn quyết định policy chờ duyệt. Bản RARE_POLICY.json được commit nguyên byte thành content/v2/collectibles/rare_policy.json; không thêm threshold hoặc RNG gate.

| Input | SHA-256 |
| --- | --- |
| Primer | be2ff1ec8b61852e7be970ca7ce1b6fb24c5039153fada60e8fc1897ac976385 |
| JOB.md | 6f4a2b03fa07349d003c26b26aada6f0bdb5fc6cc71abc5a1fed31168fc6e177 |
| RARE_POLICY.json / committed policy | 4c872206e627d1d5b93d7beda0c7f5018bd0bfefa981c7f0a831d13e70959b0c |
| SOURCE_MAP.json | 75a914e09604b739eaa68ec178e92f4049afc9b39c2b6f8551923b841b256394 |
| SOURCE_HASHES.json | e264212467f44f999f0ddd3cdf478332fba0d3b3498ed494972a2e6f64c22768 |
| allowlist.json | 4684425eb554098c968001383334378471a0d8ca9401fb5aa91bc09b5bf1f11d |
| check.mjs | 8e5d64a5987a5b09dcc6d531a211f24c2754e9e5014e8e9824cdeb5911eaefc9 |
| SHA256SUMS | b1d55653b5fcff0a4470693c1e6921bcd2537aa71540e7b30016f04d45f423d1 |

Manifest đầy đủ gồm README/BASELINE tại /work/evidence/kf1c/input_sha256.json. Trước sửa: SHA256SUMS đạt, REQUIRES30/30 đạt; migration242 trống, latest240,241 dành KF1b (dispatch.json, input_hashes.log, requires.log, migration_ownership.txt). Không đổi số hoặc ghi đè migration.

125 source hashes trong packet có123 trùng dispatch. Hai khác biệt đã có tại BASE: docs/v2/CONTRACTS.md (dispatch bff6f5e09a97583ec227453dd4e990d41f1f37190f72d7fa43177bdb8bedc631) và js/shared/v2/bus_events.js (dispatch d2bf546f2550ef3fbb4da24460781e02425f2661e42221030ede542a70e17e5b); symbols KF1a/G0c theo REQUIRES đã hiện diện. Cả hai được giữ nguyên. Xem dispatch_sources.json và protected_hashes_base.json.

## Ma trận 30 nguồn

PASS ở cả hai cột nghĩa là source được đưa qua producer online/solo và real G16, đối chiếu đúng canonical ID; không chỉ kiểm tra một boolean verifier. Fixture matrix được xác thực lại với do_hiem.json và KF1a IDs/sources; final quest được sinh bằng convertSide. Mỗi story dùng pinned final reward effect với item ID tương ứng, không dùng effect ở scene trước hay trạng thái done chưa claim.

| Canonical ID | Nguồn / predicate | Online | Solo |
| --- | --- | --- | --- |
| so.rare.r01_thu_cu_that_lac | s_n11_bac_nghiem → v2side.s_n11_bac_nghiem.s3 claimed + pinned item | PASS | PASS |
| so.rare.r02_tem_buu_dien_cu | giao_hang → first done/valid; wage0 hợp lệ | PASS | PASS |
| so.rare.r03_dong_ho_qua_quyt | s_n15_ong_son → v2side.s_n15_ong_son.s3 claimed + pinned item | PASS | PASS |
| so.rare.r04_hai_do_cu | s_n37_ong_khai → v2side.s_n37_ong_khai.s3 claimed + pinned item | PASS | PASS |
| so.rare.r05_chia_khoa_co | s_n49_ong_luan → v2side.s_n49_ong_luan.s3 claimed + pinned item | PASS | PASS |
| so.rare.r06_ve_tau_cu | s_n50_xuan → v2side.s_n50_xuan.s3 claimed + pinned item | PASS | PASS |
| so.rare.r07_quan_co_sut | s_n29_ong_mui → v2side.s_n29_ong_mui.s3 claimed + pinned item | PASS | PASS |
| so.rare.r08_anh_cuoi_den_trang | s_n19_vy → v2side.s_n19_vy.s3 claimed + pinned item | PASS | PASS |
| so.rare.r09_canh_hoa_ep | s_n02_chi_thao → v2side.s_n02_chi_thao.s3 claimed + pinned item | PASS | PASS |
| so.rare.r10_mo_neo_nho | hoa_tieu → first done/valid; wage0 hợp lệ | PASS | PASS |
| so.rare.r11_phao_luoi_go | s_n33_co_hoa → v2side.s_n33_co_hoa.s3 claimed + pinned item | PASS | PASS |
| so.rare.r12_bua_dong_thuyen | s_n36_chu_phong → v2side.s_n36_chu_phong.s3 claimed + pinned item | PASS | PASS |
| so.rare.r13_the_cong_cang_cu | s_n52_bac_bay → v2side.s_n52_bac_bay.s3 claimed + pinned item | PASS | PASS |
| so.rare.r14_moc_cau_mo_hinh | lai_cau → first done/valid; wage0 hợp lệ | PASS | PASS |
| so.rare.r15_kinh_han_cu | tho_han → first done/valid; wage0 hợp lệ | PASS | PASS |
| so.rare.r16_cap_long_com_ca | s_n56_chi_duyen → v2side.s_n56_chi_duyen.s3 claimed + pinned item | PASS | PASS |
| so.rare.r17_den_bao_cau_cang | s_n59_ong_long → v2side.s_n59_ong_long.s3 claimed + pinned item | PASS | PASS |
| so.rare.r18_khung_dieu_tre | s_n63_ha → v2side.s_n63_ha.s3 claimed + pinned item | PASS | PASS |
| so.rare.r19_dui_trong_le | s_n62_ong_nam_dinh → v2side.s_n62_ong_nam_dinh.s3 claimed + pinned item | PASS | PASS |
| so.rare.r20_qua_cau_long_ga | cho_phien → personal valid shift của7 nghề, [start,end) | PASS | PASS |
| so.rare.r21_so_chep_tay_bep | s_n61_co_kim → v2side.s_n61_co_kim.s3 claimed + pinned item | PASS | PASS |
| so.rare.r22_mam_go_ban_xoi | s_n69_ba_sen → v2side.s_n69_ba_sen.s3 claimed + pinned item | PASS | PASS |
| so.rare.r23_long_chim_tre | s_n79_ong_bon → v2side.s_n79_ong_bon.s3 claimed + pinned item | PASS | PASS |
| so.rare.r24_dia_than_cu | s_n47_kien → v2side.s_n47_kien.s3 claimed + pinned item | PASS | PASS |
| so.rare.r25_chuong_xich_lo | s_n10_bac_tu → v2side.s_n10_bac_tu.s3 claimed + pinned item | PASS | PASS |
| so.rare.r26_ve_xem_hat_cu | s_n07_bac_toan → v2side.s_n07_bac_toan.s3 claimed + pinned item | PASS | PASS |
| so.rare.r27_ban_do_ve_tay | so → all distinct counting/non-waiting K1 landmark keys confirmed | PASS | PASS |
| so.rare.r28_bien_go_quan_cu | s_n30_thu → v2side.s_n30_thu.s3 claimed + pinned item | PASS | PASS |
| so.rare.r29_noi_dat_bep_phuong | s_n71_chi_phuong → v2side.s_n71_chi_phuong.s3 claimed + pinned item | PASS | PASS |
| so.rare.r30_ngoi_mai_cu | s_n20_ba_quynh → v2side.s_n20_ba_quynh.s3 claimed + pinned item | PASS | PASS |

R3 kiểm cả bảy nghề ban_hang_cho, phu_bep, banh_da_cua, nem_cua_be, banh_mi_que, tra_da, ca_phe từ jobModifiers thật. Event start hoặc client có mặt không đủ; NULL started_at bị loại, NULL ended_at dùng scheduled end theo clock G15 để scheduler trễ không kéo dài quyền nhận. Solo sync ở ngày khác vẫn xét lịch của ngày finishedAt.

R4 tính từ catalog thực:10 rows/aliases quy về7 progress keys. Danh sách dưới đây chỉ là expectation kiểm thử, không là policy hardcode runtime:

- so.landmarks.passport_opera
- so.landmarks.passport_quanhoa
- so.landmarks.passport_lechan
- so.landmarks.passport_dennghe
- so.landmarks.lm_thptnq
- so.landmarks.lm_thcsnq
- so.landmarks.lm_rap78

Mỗi key thiếu một lần, duplicate aliases và seen-only import đều không đủ. r18_khung_dieu_tre giữ nguồn s_n63_ha. Số liệu/source plan đầy đủ: source_matrix.json.

## Tính bền vững và thứ tự

Server xét tối đa30 ứng viên; truy vấn account/source tận dụng index quest_progress và jobs4 history, LIMIT1 cho từng nguồn và từng nhánh bảy nghề/event; không tải toàn task/history hoặc lưu cursor. Landmark rows được đọc ngoài producer transaction, rồi account active/age được kiểm tra lại dưới khóa accounts đầu tiên. Receipt có PK account+entry, opaque receiptId SHA-256 từ PK, provenance và found_at bất biến, so_pending chỉ chuyển true→false.

Một transaction producer vừa insert receipt vừa gọi real G16 confirm với cùng q. Sau COMMIT, toàn bộ G16 afterCommit chạy trước mọi v2.rare.found mới. Rollback không để receipt, G16 row hay fact thoát ra. G16 thiếu thì receipt pending được lưu, lần reconcile sau xác nhận mà không phát lại fact hoặc đổi timestamp. Races/duplicate/restart chỉ tạo một transition. Tombstone cleanup và cascade đều đã kiểm public/game.

Wake-up chỉ invalidation: story.progress, shift.done và so.confirmed thuộc landmarks. Service đọc lại nguồn committed, không nghe rare.found để cấp; rare confirmations không tự recurse. Request coalesced có dirty pass cho nguồn mới trong lúc lượt trước còn chạy. stop unsubscribe và drain; mở Sổ/boot khôi phục event đã mất.

Solo lưu serialized G18 strings theo account trong v2.kf1c.storyStorage qua Storage facade mới; REAL createQuest3Solo sở hữu pack/checksum/state/claim, REAL createSoloOrigin được attach vào reader thật. Producer decode lại qua G18 và so với active reader; thiếu port, foreign account/store, memoryOnly hoặc corrupt pinned data không được coi là source committed. Không invent getter G20 của G18, không chép reducer, không nhập save global của online account khác.

Receipt và real G16 confirm dùng cùng một synchronous outer G20 tx. Async confirm được gọi không await hoặc return trong tx, xác nhận output staged đúng store/account trước khi ghi receipt; promise được await sau commit. Kiểm persistence trước và sau vì G20 quota có thể chuyển memory mà không throw. Missing/unready G16 để pending; explicit sync sau readiness phục hồi. Đổi backend giữa lúc đọc state, nested tx failure và quota không tạo durable phantom; dispose thoát được ngay cả khi state port đang chờ.

## Kiểm thử và đối chiếu BASE

Hai tệp mới không skip, chạy bằng đúng commands:

```sh
timeout 1200s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/kf1c_*.test.mjs
(cd server && timeout 1800s node --test --test-concurrency=1 test/kf1c_*.test.js)
```

| Nhóm | BASE | Candidate | Evidence |
| --- | --- | --- | --- |
| KF1c client mới | red: thiếu module KF1c | 41/41,0 skip | red_base_client.log, final_client_new.log |
| KF1c server mới | red: thiếu module KF1c | 41/41,0 skip | red_base_server.log, final_server_new.log |
| Client regression C4 |105/105,0 skip|105/105,0 skip|base_client.log, final_client_regression.log|
| Server regression C4 |57/57,0 skip|57/57,0 skip|base_server.log, final_server_regression.log|

BASE red được dựng bằng git archive đúng BASE, chỉ overlay hai final test files và fixture KF1c; supplied deps liên kết trong tree ngoài repo, không chép/vendor. Cả hai thất bại ERR_MODULE_NOT_FOUND ở module mới đúng owner, không phải thiếu dependency/test/env. Tree tạm đã xóa; red_base_check.py, red_base_manifest.json giữ commands và SHA-256 final overlay.

Exhaustive story tests dùng24 final quests từ converter: online thực hiện final claim bằng G18 engine/store trên durable done rows; solo thực hiện acknowledgement cuối và claim qua G18 thật trên persistent G20 facade. Một final quest s_n02_chi_thao được start và đi qua mọi bước physical/dialogue trước claim ở cả online/solo; prerequisites trước final quest được seed claimed. Các gate/scene khác của G18 vẫn thuộc upstream, không được mở bằng KF1c. Source boundary xét final claimed quest đúng như R1.

Luồng G2 thực: online crane offer→accept→recorded controls→real replay→finish và food banh_mi_que; solo welder và food với real plugins/G2 adapter, sau đó producer/G16 thật. Các mapping còn lại dùng durable rows có dữ liệu account/source/status/valid/time. R3 thử riêng cả7 nghề; R4 xác nhận đủ7 key bằng G16 thật. Không stub success verifier để làm bằng chứng award.

Negatives gồm done-unclaimed, earlier quest, wrong item/option/source/pinned dialogue, malformed choices, old pinned prose, cross-account, invalid/unrelated shift, valid wage0, event không ca cá nhân, hai biên thời gian, NULL start/end, late scheduler, lịch lịch sử/restart, từng K1 key thiếu, aliases, Q7 seen-only và client booleans. Các test race/replay/rollback/erase/missing-so/dropped-event/identity-abort/ready/quota/nested-tx đều giữ một timestamp/transition và không có durable phantom.

Test thứ tự capture lỗi listener ra ngoài vì bus thật cô lập listener exceptions; kiểm toàn bộ callback G16 trước mọi fact rare, không fact trước commit. Snapshot source trước/sau đảm bảo G18 effects-status, G2 task/pay/XP, ledger/entitlements/inventory giữ nguyên. Real Album upload JPEG tự tạo, mission claim và G16 rewards chứng minh byte ảnh, metadata, mission eligibility và các khung tem trước/sau rare grants không đổi ngoài quyền vốn do mission G16 cấp.

Regression dùng nguyên commands C4, không mở whole-suite:

```sh
timeout 1200s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/npc_so.test.mjs tests/v2/g16a_*.test.mjs tests/v2/g16d_*.test.mjs tests/v2/g18b_*.test.mjs tests/v2/g2_solo.test.mjs
(cd server && timeout 1800s node --test --test-concurrency=1 test/so_v2.test.js test/g18_story.test.js test/jobs4_core.test.js test/v2_features.test.js)
```

Existing tests giữ nguyên byte, vì vậy assertion không bị sửa/yếu đi; normalized test names, outcomes và skips so bằng regression_compare.json. PGlite chạy tuần tự, migration thật; chứng minh transaction/replay trong PGlite, không đại diện lịch khóa nhiều connection PostgreSQL trên host.

## Scope, handoff và giới hạn

Contracts all35/35 đạt; diff --check, name-status/stat/untracked, protected hashes/EOF append và changed-file brand scan đạt. Fixture JSON tổng5.551 bytes, dưới128KiB. Đối chiếu5.919 baseline tracked regular files chỉ thấy KNOWLEDGE.md thêm đúng một mục KF1c tại EOF; prefix giữ nguyên byte. Commands/evidence đầy đủ ở /work/evidence/kf1c/self_review.md.

C6 chưa đạt: command scope chính thức thoát1 vì scanner lex Markdown của KNOWLEDGE.md có sẵn trên BASE ném lỗi Unterminated string tại offset2050572, line11828. Tái hiện cùng lỗi trên knowledge_base.bin trước append và candidate (scope_guard_baseline.json). Đây là lỗi của đường kiểm nằm ngoài allowlist: KF1c không sửa checker, brand tooling hoặc nội dung KNOWLEDGE cũ để làm nó xanh. Kiểm độc lập xác nhận cả14 paths đúng allowlist,13 CREATE mới, một EOF append, không rename/delete/symlink; changed-file/append brand scan có0 finding mới (scope_independent.json, changed_brand_scan.json). Các kiểm bổ sung này không thay thế kết quả FAIL của gate bắt buộc. Owner checker cần xử lý lex Markdown để có thể chốt GO.

Brand CLI BASE và candidate cùng exit1 do một finding nền ở js/gfx/profile.js:4 và các thông báo encoded literal nền; output so nguyên byte, không có finding mới trong tệp KF1c/append. Không sửa tooling/allowlist hoặc né kiểm. diag/waterbfs/Chromium N/A vì không đổi world/render/UI/art; box không có GPU/Chromium/assets, không đo hiệu năng.

Giới hạn upstream có sẵn: scorer G3e thợ hàn so JSON.stringify theo thứ tự khóa nên task round-trip JSONB có thể bị task_substitution. Probe lưu ở online_g2_debug.log, cũng đã được base KNOWLEDGE G3h ghi nhận; giữ nguyên owner code. KF1c nhận đúng các durable done/valid shifts hiện hữu, không đặt thêm gate và không tuyên bố sửa luồng tạo shift đó. Luồng G2 online positive dùng crane verifier thực có canonical comparison.

I1 cần làm đúng bốn việc: (1) mount startRareItems sau quyết định flag và identity/auth, cung cấp authenticated request(path,options) trả parsed DTO; (2) dùng chung persistent G20 store/account với G16, inject facade vào chính G18 reader game và attach createSoloOrigin; (3) cấp active G16 ready/backend/state/refresh đúng hình dạng, sync sau readiness/Sổ-open/source commit; (4) đổi epoch, abort/dispose/drain khi đổi identity hoặc teardown. Không scrape credential, không polling/fallback online→solo. Xem ví dụ providers thật và ownership đầy đủ ở docs/v2/KF1_RARE.md. Không sửa main/net/phone/gateway hoặc giả định production đã mount.

STATUS: PARTIAL: scope checker không parse được KNOWLEDGE.md của BASE; chức năng và hồi quy đạt
