# NQ14RFUF — sửa OFF isolation, khung hành lang và hành động cạnh exit

BASE: `a796791254bd164a56a683308ad73c3460a183ad`; nhánh `mac/NQ14RFUF`. Evidence `E` là jobs-out/NQ14RFUF được cấp cho job. Không push/deploy/release/restart, không fetch/install, không child agent. Các khung đã được agent xem; đây không phải xác nhận hình ảnh của chủ dự án.

## Đầu vào và mục 1 — hoãn đồng phục trong phòng

Đã chạy `git merge --no-ff fix/NQ14RFU`: **Already up to date**. Ref trên Mac trỏ tới `d156b2031efdfe7d00693f38be6599e83f59fa9c` (merge NQ14R), đã là tổ tiên của BASE. Không có phaseD/jobs/NQ14RFU.md, hai patch tham khảo, tests/nq/nq14rfu.test.mjs hay mục KNOWLEDGE NQ14RFU trong đầu vào.

Do đó không có bốn test đồng phục hoặc các hunk styleActor/actorStyle của NQ14RFU để xóa. Giữ trạng thái không nối đồng phục vào actor trong phòng: `glue/install.js` nguyên byte BASE; controller chỉ đổi chọn hành động, không có styleActor/actorStyle/createNqUniform. Đồng phục ngoài trời không bị sửa. Khung lớp học 390×844 cho thấy actor áo xanh hiện hành, material `hp_humanoid` không có shader đồng phục mới. Nội dung về đồng phục trong phòng tiếp tục thuộc NQO-D3.

Ba tab Hoạt động “Đời sống phố / Câu cá & diều / Bàn cờ”, Board host API v1 và tách fishing/kite giữ nguyên; bằng chứng SHA-256 các nguồn trong `evidence/preserved-source.json`; đầu vào merge được ghi ở `evidence/merge-input.json`.

## Mục 2 — F4 và moderator ownership

Chuyển `checkBoardText` sang `js/shared/board_text.js`, giữ re-export cùng binding ở `js/nq/board/rules.js`; đổi đúng bảy consumer đã nêu sang module chung. Byte hàm (1797 B, SHA-256 `cdfefb065b91379887219781f9ada01c399b39c7a74c22a4f17920c298ea0de3`) và helper (1658 B) bằng BASE: `evidence/f4-byte-proof.json`.

Theo quyết định điều phối 14/11, chỉ thêm `js/shared/board_text.js#checkBoardText` vào hai danh sách moderator và hai assertion pin — đúng **bốn dòng thay thế** trong `js/shared/ui_text.js`, `tools/source_text_context.mjs`, `tests/ui_text/txp1a_api.test.mjs`. Không sửa logic classifier, pre_c2c hoặc build_pages. Negative controls vẫn từ chối đường dẫn giả, filter option, source literal và verdict chưa duyệt. Bảy consumer vẫn dùng userText(checkBoardText(...)) qua UiText.

OFF graph kiểm boot cùng bảy entry phone/online, với từng consumer đổi ngược làm negative control. Native OFF T1/T3 đều chỉ request `/js/nq/flag.js`, không content NQ, không cài NQ, 0 lỗi JS/HTTP: `evidence/native-off.json` (0 ảnh).

Brand gate: 0 hit, 77 allowed, 0 stale; content 0 hit/33 files. Text gate toàn repo exit 1 ở cả BASE/final: **274 lỗi bằng nguyên multiset**, thêm 0/mất 0; số tệp 1393→1394 do module chung mới. Không gọi gate toàn repo là xanh. Bằng chứng `evidence/brand-gate.log`, `text-base.json`, `text-final.json`, `text-delta.json`; API/classifier và regression riêng đều xanh. Release plan đọc từ Git commit code `a5399e052` và BASE cũng bằng nguyên multiset: 81 lỗi mỗi bên, thêm 0/mất 0 (4386→4387 tệp do module mới); `release-plan-{base,final,delta}.json`.

## Mục 3 — người chơi trong hành lang dọc

Portrait không focus dùng `lengthFit`: cửa sổ dài 2/3 quanh người chơi, góc nhìn dọc hành lang, FOV 43°. Khi gần tường vẫn ưu tiên focus; corridor mở FOV tối đa 46° và tăng khoảng cách vừa đủ. Cutaway kiểm đầu/thân/chân và hai bên thân; cả pier/arcade/vault được làm mờ khi chắn người, clone material được khôi phục/thu hồi bởi camera.

Node gate quét 47 vị trí × hai viewport. Chiều cao từ đầu đến chân tối thiểu 37,367 CSS px ở 390×844 và 42,063 px ở 430×932 (yêu cầu ≥28); bbox tối thiểu 53,753/60,773 px, không giao dải HUD. Có kiểm focus tường ở cả hai viewport. T1/T3: 940 tia kiểm hình học thật, 1187 hit đã trong suốt, 0 hit đục.

GPU thật Apple M5 Ultra / ANGLE Metal, giữ gpulock. Đã dùng đúng **4 lần chụp frame**, không chụp thêm: golden hành lang m1 375×812 record/check; owner hành lang/lớp học 390×844. Canonical m1 DPR2; owner PNG 780×1688, viewport 390×844 DPR2. Asset `0120be106238e95d8db230ce960061a1defa15ec`: 2798 file / 1648302708 B lấy từ object Git có sẵn, không mạng, không đổi asset trong diff.

| Frame | CSS viewport | FOV | Đầu→chân CSS px | Leave | Hit đục | JS/HTTP |
| --- | --- | --- | --- | --- | --- | --- |
| owner/nq_hanh_lang | 390×844 | 46° | 43,504 | 1 | 0 | 0/0 |
| owner/nq_lop_hoc | 390×844 | 43° | 67,000 | 1 | 0 | 0/0 |

Owner: `owner/NQ14RFUF-390x844-nq_hanh_lang.png`, `owner/NQ14RFUF-390x844-nq_lop_hoc.png`; JSON cạnh ảnh và owner/index.json có bbox, rays, material và SHA-256. Đã xem hai ảnh gốc: người áo xanh rõ, không bị cột/vòm che; lớp học không có đồng phục mới. Capture hook chỉ quan sát scene/camera, không sửa game hay chữ UI.

Golden hành lang mới được commit với hai trường SHA/bytes tương ứng trong manifest. 47 golden khác giữ nguyên. Lượt boot check độc lập: **SSIM=1,000000 ≥0,92**, 0 lỗi JS/HTTP, 18 calls / 4233 tris. Gate integrity 48 goldens: 11/11. Bằng chứng `golden-record/`, `golden-check/`, `evidence/golden-check.log`.

## Mục 4 — exit không xóa hành động khác

Panel lọc riêng exit/leave, giữ các hành động khác và dùng nút Rời phòng có sẵn. Default action/phím E chọn cùng hành động hiển thị; vẫn rời khi chỉ có exit. Regression kiểm exit gần nhất + read/sit, callback overflow, chỉ một Leave, và phím E cạnh exit; không cần chứng minh phòng hiện hành không có tình huống đó.

## Kiểm thử và selector

Code đã commit: `a5399e052` trên `mac/NQ14RFUF`. Chốt định dạng chỉ bỏ một dòng trống EOF của module mới; các byte hàm/helper giữ nguyên. Tám regression được chạy lại plain/preload sau bước này; `evidence/final-format.json`, `nq14rfu-*-clean.log`.

| Cổng | Final | BASE + đúng regression mới |
| --- | --- | --- |
| node --test tests/nq/*.test.mjs, concurrency 1 | 476/0/0 | — |
| cùng bộ với --import ./tests/net/register.mjs | 476/0/0 | — |
| nq14rfu.test.mjs, plain | 8/0/0 | 0/8/0 |
| nq14rfu.test.mjs, preload | 8/0/0 | 0/8/0 |
| UiText API/classifier + regression | 103/0/0 | — |
| Golden integrity | 11/0/0 | — |

Các số là pass/fail/skip; không TODO. Fixture bổ trợ `tests/nq/fixtures/nq01/rooms.test.mjs` cũng đạt 1/0/0 cả plain/preload (`nq-fixture-*.log`); tổng các tệp .test.mjs trong NQ là 477/0/0 mỗi chế độ. Test mới tự nạp register ở câu đầu, chỉ import repo động sau đó. Đối chứng dùng JS/content/lib và fixture nguyên byte từ BASE; thất bại tại assertion OFF/pin/framing/opaque arcade/action, không lỗi preload. Một ca fail vì module mới chưa tồn tại trên BASE; bảy ca còn lại đỏ tại các assertion cụ thể. `evidence/regression-provenance.json` ghim SHA-256 và chứng minh đúng một bản test được chạy hai bên. Log `nq-all-*-final.log`, `nq14rfu-plain-final.log`, `base-regression-*-final.log`, `text-and-regression-final.log`.

Đã chạy đúng primer test_select.mjs --base a796791254bd164a56a683308ad73c3460a183ad --run (timeout 90 phút). Lượt đầu chọn 741/1760, full=false; chạy 740 tệp sau Darwin quarantine. Sau golden và hai pin incidental, kế hoạch cuối chọn 750/1760, full=false. Selector bổ sung chọn 63, chạy 62 tệp, gồm đủ chín tệp mới được chọn và các test pin cần chạy lại. Hợp hai lượt đã chạy 749 tệp khác nhau; một tệp quarantine được ghi rõ, không có tệp mới chưa được kiểm. Thêm báo cáo không làm chọn thêm test.

Dòng stdout nguyên bản:

```text
TEST_SELECT pass=8680 fail=30 files=740 ms=4281701 skip=19
TEST_SELECT pass=847 fail=12 files=62 ms=489746 skip=10
```

Lượt đầu exit 1: 28 lỗi khớp BASE + hai pin R1b/R1c đã sửa và rerun xanh 17/17. Lượt bổ sung exit 1: cả 12 lỗi đều khớp BASE; hai test R1b/R1c không còn đỏ. Không gọi selector là toàn xanh. Log: `evidence/test-select.log`, `test-select-supplement.log`, `selector-delivery-plan.json`, `selector-added.json`, `base-comparison.json`. Không cộng pass hai lượt vì có tệp chạy lại.

Không chạy full suite. Các browser test sẵn có do selector chọn đã chạy headless: `tests/club_form.test.mjs`, `tests/v2/g17b_cups_tab_dom.test.mjs`, `tests/v2/nx276_needs_d2_glyphs.test.mjs`; các ca DOM tương ứng xanh trong log selector. Restriction Node-only áp dụng gate/regression mới. Nguồn launcher/flags được ghi ở `evidence/selected-browser-sources.json`. TEST_SELECT_DARWIN_SKIP cho fix2fu_watchdog là base/env do /proc và fixture detached trên Darwin, giữ nguyên thông báo selector.

Đối chiếu từng ca qua nguyên test hoặc callback của test trên checkout BASE, dùng cùng dependency có sẵn. Cùng thông báo, actual/expected và SHA witness; chỉ chuẩn hóa đường root, PID, thời điểm và tên scratch ngẫu nhiên. Ma trận `evidence/base-comparison.json`: **30/30 ca có quyết định, 28 khớp BASE, hai incidental đã sửa; 12/12 lỗi bổ sung khớp BASE; không ca chưa phân loại**.

| Nguồn lỗi còn lại | Ca trong lượt chính | Bằng chứng BASE / phân loại |
| --- | --- | --- |
| a10_lm_night | 1 | base-a10.log; cùng hash hình học trên Mac — base/env |
| nx86_mackit_negative_fixture | 4 | base-root-other-failures.log; thiếu prctl trên Darwin — base/env |
| v2/i1e_activation | 1 | base-i1e.log; scandir /proc — base/env |
| v2/nx07_migration_scope | 2 | base-nx07.log; supervisor yêu cầu Linux — base/env |
| v2/nx75_migration_fixture_lifetime | 4 | base-nx75-nx76.log; Linux supervisor / startup marker — base/env |
| v2/nx76_phone_fixture_ownership | 8 | base-nx75-nx76.log; thiếu /opt/box/game-shot.mjs — base/env |
| pages/build_pages + glb_parts | 3 | base-pages-targets.log + base-pages-auth-guard.log; 81 refusal release bằng nguyên multiset — base/inherited |
| schools/sc07_integration + sc07r_legacy | 2 | base-schools.log; cùng hash world f8041425… so với pin 2216e6f1… — base/inherited |
| server/i1a_economy + i1e_internal | 2 | base-server-i1.log; /work và /proc không tồn tại — base/env |
| server/nx140_gateway_seq_fuzz | 1 | base-nx140-full.log; cùng assertion minimizedReplay.verified false tại dòng 33 — base/env, có biến động giữa lượt |

NX140 được giữ nguyên: chạy nguyên tệp trên BASE tái hiện lỗi asynchronous rejection; chạy riêng ca đó trên BASE có lượt xanh. Probe thêm có child-rss-ceiling ở cả final và BASE (`final-nx140-full.log`, `base-nx140-valid-1.log`); lượt valid riêng cuối trên final xanh (`final-nx140-valid.log`). Hai negative-control trong full-file có kết quả thay đổi giữa lượt. Đây là giới hạn của fixture được ghi lại, không hạ ngưỡng, sửa test hay che kết quả. GO ở đây áp dụng deliverable NQ và các gate mới; không xác nhận release toàn repo xanh.

I1e /proc fixture đã để lại hai tiến trình con trong lượt selector. Chỉ SIGTERM đúng hai PID sau khi xác minh lại live ancestry về shell của job và cwd trong worktree; dừng con trước cha. Đối chứng BASE gặp cùng lỗi, cùng cleanup hai PID riêng thuộc lượt BASE trong E. Log `evidence/i1e-owned-cleanup.json`, `base-i1e-cleanup.json`, `base-i1e.log`; không signal theo tên/cổng/nhóm, không đụng job khác. Failure I1e vẫn được giữ đỏ.

## Incidental

Đổi đúng **hai dòng provenance snapshot** `content/cityx/ring_a/{ne,sw}/sector.json`: hash tools/source_text_context.mjs từ `0470be27…` sang `fbffaddf…` vì dòng pin moderator của module mới được cho phép. Hai test R1b/R1c đã phát hiện pin cũ; mọi dữ liệu khác so deep-equal bằng BASE. Không đổi assertion, payload, geometry hay logic. Rerun 17/17 xanh. Bằng chứng `evidence/incidental.json`, `ring-pin-final.log`. Tổng incidental 2 dòng ≤10 theo host rule.

Một lượt đối chiếu toàn file Pages chạm timeout 300 s; đã chạy riêng hoàn tất cả ba ca đỏ của selector (`base-pages-targets.log`, `base-pages-auth-guard.log`). Không dùng timeout đó để phân loại base/env.

STATUS: GO
