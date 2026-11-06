# G4c — Phụ bếp và trà đá

Kết quả kiểm chứng ngày 06/11/2026. Hai plugin và hai mount đã có cơ chế thực, log chuẩn revision 2, kiểm thử tập trung đạt 37/37. Chưa chấp nhận GO: ảnh cuối của helper trống sau cleanup; các sửa giao diện sau phiên chụp và thứ tự chụp cuối cần được kiểm lại bằng trình duyệt. Bộ v2 có một lỗi mới ở boundary isolation G4a, ngoài ba lỗi kế thừa. Bộ server có đúng hai lỗi kế thừa, không có regression mới; tên và assertion đã đối chiếu đầy đủ.

## Mốc nguồn và hợp đồng

- Cây đã đọc và dispatch BASE trong hộp: `84825676df030c2483cfadb8d88964f48595398f` (commit phẳng `base`). Mốc fact mà đề bài cung cấp: `9ada07ae431a775481af2debd8bf51500db2b18b`; object này và ref `noibo` không có trong hộp. Không suy rằng đã kiểm lịch sử ở mốc không có. Lệnh bắt buộc `git diff --name-status noibo` trả 128; đối chiếu tương đương dùng BASE đã lưu lúc vào.
- Đã đọc primer trước, CLAUDE.md, KNOWLEDGE.md §8e, APPROACH_G4, CONTRACT revision 2, hai thẻ D5/JSON, G0, G4a và các port G4b; không sửa các nguồn đó.
- `verify_attach.mjs`: 78 hash đạt. `check_contracts.mjs ... requires`: 21/21 đạt trước khi viết triển khai, DEPS_OK. Bằng chứng: `/work/evidence/g4c/verify-attach.log`, `requires.log`, `source-hashes.json`.
- SHA-256 CONTRACT: `6998e132796a84ea26f0ace9481387ca61eb9488d1a11745c64a25f9741d20be`; APPROACH: `1cda08edaab0be71bf2bff5ced3adad957672c3326d488917720a04a931e9bd8`; D5 minigames: `0d7135cf3813c2653df89cbd79b709b18de4a33aa304b0766e176e1d641526f7`; D5 budgets: `bb9b86c484efdf02977f9d86b6dc476e68fc2b0d2f9cefdfe72cfa469b45261e`.
- Hash G0 jobs_api: `7733aa041065348cb810ab71d0d469f4fe3eb543a6f2a1cc27f49f8cec01b8e5`; G4a tuning: `ab9bf8e22961eb1ea3680b209a9965cfd40e19d5bf81b5901068f72f029195c2`; G4b presentation: `ec04322f38f8ea295f1627f9080e23adeacedb1b15fc4bf1bde1611821b8c53d`; stage G4b: `773bdd15913e4b1fc718d756a9ee2707737a5b721901b6fd55fd21f5110b6e74`.

## Phạm vi đã làm

- `js/shared/v2/jobs/food/phu_bep.js`: 23 món; rửa/sơ chế bằng giữ và mẫu chà hữu hạn; nhặt lá theo tình trạng; thứ tự nguyên liệu; nhát cắt và thời gian cắt lại; nhiệt tích luỹ, đảo/lật/kiểm, cháy và làm lại; bày theo ô, chuông, khay, bàn, ra món. Hai bếp thụ động chồng thời gian, một đôi tay sơ chế; hai chip giao NPC không sinh log sơ chế của người chơi, không đạt full recipe. Ba vai trò chạy ba vòng riêng.
- `js/shared/v2/jobs/food/tra_da.js`: ủ trà theo recipe G4a, giữ rót để đo mức thực, đá từng viên, đưa ly, lời đáp từ dữ liệu đã ghim trong task, thu khay. Tràn bắt buộc thử lại, giữ grade xấu nhất. Tối đa bốn phiếu; thu không có port tiền.
- `js/jobs4/food/phu_bep.js`, `tra_da.js` và hai CSS cùng tên: bridge food-action đúng revision 2, clock/emit/presentation tiêm, không RAF/fetch/storage. Dùng cùng state machine cho phím và cảm ứng, tap-to-hold, tay trái, giảm chuyển động, huỷ/blur/dispose hai lần, khôi phục focus; gọi sink feedback với SFX D5 hiện có. Helper lifecycle dùng chung nội bộ trong tệp phu_bep của chính cặp này.
- `content/v2/jobs_food_talk.json`: sáu câu khách vi/en tự viết; mỗi câu ba đáp án fitting/neutral/mismatch và newsTag opaque; không ghi quest, bus hoặc quan hệ NPC. Model `detail.chuyen.flash` bàn giao I1.
- Ba tệp `tests/v2/g4c_*.test.mjs`, hai fixture `tests/v2/fixtures/g4c_*.json`, `tools/qa/g4c_shots.mjs`, báo cáo này và đúng một mục G4c nối cuối KNOWLEDGE.md. Không có tệp boot, G0/G4a/G4b/G2/G8/G13/G14/G16 hoặc asset nào bị sửa.

## Quy tắc và mặc định

Factory nhận toàn bộ `{tables,catalog,tuning}`, trà nhận thêm `tuning.talk`; clone/freeze dữ liệu tiêm, không nhập/fetch JSON trong shared. Task lưu cấu hình đã resolve; replay không gọi makeTask. Seed số nguyên và seed chuỗi dùng PRNG G4a. Rank/role/mode không hỗ trợ trả lỗi có mã; lesson ép role=null, một recipe đầy đủ, giữ money/XP=0 từ tuning. Chủ ở counter; thợ bếp có vòng nấu+bày; học việc chỉ sơ chế hoặc rót+đá ở shift.

Đọc tolerance, fill/ice/spill, bếp/NPC/ticket, thời lượng, lead, slack và quality bounds từ G4a; không thêm mức lương/cap/XP. Nhịp cử động mà dữ liệu chưa định nghĩa tốc độ vật lý lấy từ lead và số bước/nguyên liệu trong task, lưu vào task để replay. Đây là lựa chọn triển khai, không gán thành số do chủ dự án quyết định. Lesson trà có bước ủ vì recipe đã phát hành yêu cầu bước này. Burns/retry chỉ tốn thời gian; G0 scoreLog nguyên vẹn và G2 giữ mọi quyết định kinh tế.

Mỗi cue/order đã phát luôn ở mẫu số; thiếu cue là miss, chưa phục vụ là unserved; quality mỗi order độc lập. Kiểm khóa lồng chính xác, schema giá trị, hold/release, trạm/thứ tự, bếp đang dùng, serve lặp, thời gian phản ứng khớp visibleAtMs, accuracy khớp targetAtMs, tốc độ, future/nonmonotonic, deadline và end padding. Hành động thực cuối vượt min duration; không heartbeat hoặc sửa reaction để qua G0.

## Kiểm thử đỏ/xanh

Lệnh tập trung: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g4c_*.test.mjs`.

- Viết ba tệp test trước production: `red-focused.log`. Đối chứng cuối với chính test/fixture hiện tại overlay lên snapshot BASE 16.399.379 byte (không production overlay, asset store hay node_modules): `red-final-overlay.log`, exit 1. Isolation thất bại ở assertion tệp plugin/mount chưa tồn tại; mounts/rules có ERR_MODULE_NOT_FOUND chỉ đúng module đích. Không dùng lỗi thiếu tệp test để nhận đỏ. Manifest snapshot: `base-red-manifest.json`.
- Sau triển khai: `focused-05.log`, exit 0, 37/37 đạt (gồm chín test G4b được đăng ký khi tái dùng helper DOM bất biến). Nghiệm xây dựng cho đủ 23 lesson và mọi món ở peak shift/counter; đủ bốn rank, ba mode, role được hỗ trợ, seed nguyên/chuỗi. Hai NPC, hai bếp đồng thời, grade từng order khác nhau, spill/retry cảm ứng, burn/restart đủ thao tác và lesson không thể lấy fragment role.
- Fixture qua runTask/replayLog và G0: phu_bep perfect 1,25 / average 1,005625 / sloppy 0,80; tra_da 1,25 / 0,998333 / 0,80; bot bị từ chối. Replay deep-equal, input không đổi. Log lớn nhất đã xây dựng: 145 event, body 20.435 byte với hai ID xấu nhất 160 code unit; mỗi event ≤256 byte, dưới 2.000 event và 256 KiB. Không nhận diện seed fixture trong tuning.
- Có thêm đối chứng đỏ cho lỗi native Enter/Space và lời khách bị feedback xoá (`focused-extra-red-02.log`), rồi sửa và xanh; kiểm focus sau dispose, các listener/hold/serving được giải phóng, thiếu playback không ảnh hưởng log. Isolation quét external imports và không có import ở đường flag-off.

Hai bộ toàn phần bắt buộc đã chạy tuần tự, tách khỏi phiên QA Chromium G4c (các browser test vốn có trong full suite giữ nguyên):

| Bộ | BASE | Candidate | Đối chiếu |
|---|---|---|---|
| tests/v2 | 884: 868 đạt, 3 lỗi, 13 skip; exit 1 | 921: 904 đạt, 4 lỗi, 13 skip; exit 1 | Ba lỗi kế thừa cùng một lỗi mới boundary G4a, chưa được chấp nhận |
| server npm test | 1600: 1582 đạt, 2 lỗi, 16 skip; exit 1 | 1600: 1582 đạt, 2 lỗi, 16 skip; exit 1 | Hai tên + assertion khớp BASE, không có regression mới |

Bằng chứng đầy đủ: `baseline-v2.log`, `baseline-server.log`, `final-v2.log`, `final-server.log` cùng `.exit`; `comparison-final.log` và `suite-comparison.json` so tên + assertion, chỉ bỏ thời lượng test. Không sửa test nguồn/G0 hoặc lỗi upstream. Các lỗi cụ thể:

| Bộ / test | Kết luận |
|---|---|
| V2 — G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap | inherited_identical |
| V2 — migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS | inherited_identical |
| V2 — migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS | inherited_identical |
| V2 — G4a flag-off has no imports from existing client/server/entry paths | new_failure, chặn GO |
| Server — F2: OPS1 catalog stays byte-identical and unknown kinds fold to ops | inherited_identical |
| Server — /probe answers PING, closes on anything else, enforces the per-socket limits | inherited_identical |

## Chromium và D5

Lệnh: `node tools/qa/g4c_shots.mjs --out /work/evidence/g4c --helper /opt/box/game-shot.mjs`; hai lượt resume dùng cùng CDP/session, không tạo Chromium thứ hai. Helper SHA-256 `43f5bf908587d69a68256251fc03158fb9cd05668e11a49ecac800410ca73b35`. Stage chỉ là HTML trong evidence; G4b stage bất biến.

Đã lưu 10 ảnh riêng và hai contact sheet trong `shots/`, 18 log canonical `log-*.json`, rectangles D5 và source SVG hashes trong `browser.json`. Cả hai nghề có 1280×720, 390×844, 844×390; portrait greyscale/reduced, landscape left/reduced; thêm profile T3/T2/T2M/T0 ở 960×540. Mỗi lượt dùng DOM keyboard/pointer/reply thật qua mount, so event chính xác với task/fixture, G0 valid 1,25, replay bằng nhau và task bất biến. Đã xem contact sheets và ảnh gốc. Rectangle/control không chồng T-WORK, target tối thiểu 44 px; budget delta và room/reserve đạt. Pin weather clear, time 21; renderer thực SwiftShader, `__hp.tier=0`, WebGL2; không dùng thời gian CPU để chứng nhận GPU/perf.

| Nghề | Calls T3/T2/T2M/T1/T0 | Triangles T3/T2/T2M/T1/T0 |
|---|---|---|
| phu_bep | 6/6/6/6/5 | 2660/2660/2520/1900/1138 |
| tra_da | 3/3/3/3/3 | 428/428/336/244/198 |

Cleanup của mount: HUD 0 con, scene 0 object sở hữu, geometry 0, program 0; texture 1 bằng baseline renderer đã warm material chuẩn r186 (DFG do renderer giữ), không tính cache host thành leak mount.

Các lần lỗi được giữ nguyên tại `attempts/01..03`: đầu trang QA thiếu stylesheet host; sau đó assertion cleanup đòi texture=0 sai với DFG; cuối helper chụp sân khấu sau cleanup nên ảnh 01.png một màu, helper exit 1 dù 18 lượt chức năng/layout đã đạt. CLI đã sửa để preview một scene thật trước publish cho helper; chưa chạy lại vì chỉ được phép một phiên. Ảnh còn cho thấy mô tả khách biến mất và hàng bếp portrait bị cắt; đã sửa hint sau presentation.update và bố trí hàng bếp gọn. Hint/focus/native-key có test DOM xanh, nhưng ảnh cuối với các sửa này và helper exit 0 còn thiếu. P5 chưa đạt đầy đủ; không biến log lỗi thành PASS hoặc khởi chạy phiên thứ hai.

## Bàn giao

G4f/I1 ghép hai factory/mount, tiêm `tuning.talk`, giữ nguyên task/clock/emit và bridge; sau khi G0 valid lấy plugin.score order details cùng task/log. G2 runner/server chưa có trong BASE, không phải REQUIRES của G4c: chưa tuyên bố đã thử HTTP hoặc runner G2 thật. I1 giữ unpaid NPC/equal shares, kinh tế/caps/XP ở G2, counter passive venue ở G8/G11 và news/relation ở chủ I1; không thêm owner number hoặc viết các tệp ngoài allowlist.

Cần lượt QA được điều phối riêng để xác nhận CLI cuối, lời khách, focus/native controls và hàng bếp portrait sau sửa. Không có câu hỏi chủ dự án về tuning.

**Boundary G4a cần chủ G4a/I1 xử lý:** test `G4a flag-off has no imports from existing client/server/entry paths` tại `tests/v2/g4a_isolation.test.mjs:9` quét cả các mount MỚI trong js/jobs4/food rồi cấm import shared food. Mount phu_bep/tra_da phải replay cùng rules của chúng, trong khi chưa có bất kỳ import boot/runtime nào tới các mount. Không đổi đường import để lách regex hoặc sao chép state machine. Đây là lỗi mới trong full suite, chặn GO; triển khai tính năng dừng tại đây. Hunk theo dõi ngoài phạm vi, CHƯA ÁP DỤNG, dành cho chủ G4a/I1 sau review:

```diff
--- a/tests/v2/g4a_isolation.test.mjs
+++ b/tests/v2/g4a_isolation.test.mjs
@@
-  if(p.startsWith(g4)||!/\.(?:js|mjs|html)$/.test(p))continue;
+  if(p.startsWith(g4)||p.startsWith('js/jobs4/food/')||!/\.(?:js|mjs|html)$/.test(p))continue;
```

Giữ đồng thời test G4c external-import scan để đường boot/client/server hiện có vẫn không nhập các mount. Không có tệp upstream hay G0 test nào được sửa. Lỗi này không được phân loại là kế thừa.

Brand CLI trả 1 vì token đã tồn tại tại js/gfx/profile.js:4; các dòng encoded literal chỉ là chẩn đoán. Đối chứng từ 634 blob JS BASE và scan từng tệp thay đổi lưu trong `source-audit.json`; không sửa profile hoặc brand tooling. 332 tệp test hiện có, 40 hash nguồn ghim, G0/So/harness/G4a/G4b/boot không đổi; G4c external-import scan đạt. Dữ liệu chi tiết của phiên browser và giới hạn bằng chứng ở `browser-review.json`, không dùng ảnh trước sửa để xác nhận giao diện sau sửa.

## Cổng cuối và lưu mốc

- Đã tạo checkpoint `c0c208f71d191558df4564a7d25fd423b568fd0e` lúc 07:59:46 UTC, trước mốc 130 phút từ entry 06:10:26. Dừng tính năng ngay khi full V2 phát hiện boundary ngoài allowlist; không lách import, không sửa upstream. Commit báo cáo cuối giữ nguyên code checkpoint; không amend/push.
- Cổng cuối lưu `contracts-final.log` (21 REQUIRES trên BASE + 5 Provides), `scope-final.log` (gồm mọi tệp mới/staged), `source-audit-final.log` (brand/emoji/SVG + source/test hashes), `diff-check-final.log`, `diff-stat-final.log`, `name-status-base-final.log`. `noibo-name-status-final.log` ghi lỗi ref không có và exit128, không nhận đó là PASS; dùng BASE entry để đối chiếu 15 tệp hợp lệ.
- Tự rà soát từng acceptance: `/work/evidence/g4c/self_review.md`. Bằng chứng thường + thư mục trong `/work/evidence/g4c/`, khoảng 22 MiB trước chốt, dưới 50 MiB; có manifest/hash cho snapshot BASE giới hạn, không sao chép asset store/node_modules, không cài gói, network/download, subagent hay push. Full suite và dedicated Chromium chạy tuần tự.
- P1–P4 và red-on-base đạt trong phạm vi hai plugin/mount; P5 cuối và P6 không-regression chưa đạt vì hai gap ghi trên. `diag.mjs`/`waterbfs.mjs` N/A do không đổi entrypoint/render/world; G4c không nhận N/A cho browser bắt buộc của mình.

STATUS: PARTIAL: lỗi mới boundary isolation G4a cần review của G4a/I1; helper ảnh cuối trống và thiếu QA giao diện cuối.
