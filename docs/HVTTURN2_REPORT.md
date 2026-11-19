# HVTTURN2 — Bịt kín lối quay đầu cuối cầu Hoàng Văn Thụ

Ngày kiểm chứng: 19–20/11/2026 (giờ Việt Nam). Nhánh riêng: `mac/HVTTURN2`. Base duy nhất: `32ef7417e4f04e4e05337fb98557b674cb937056` trên live hotfix line. Không rebase sang noibo, không push, không deploy và không truy cập production.

## Cơ chế rơi và bản đồ trước sửa

Bản đồ đầu tiên được xuất trước khi sửa runtime: [HVTTURN2-before.svg](/Users/macstudio/hp-world-work/jobs-out/TURN_SHARED/HVTTURN2-before.svg). Ghi chú bản đồ + bản sửa đầu đã được đặt trong `jobs-out/PROMO_SHARED/TURN_NOTE.txt` trong giới hạn 25 phút. Sweep đầu: 49.440 quỹ đạo, 12.034 trường hợp xuống dưới mặt cầu; cùng bộ đó sau bản sửa đầu còn 0.

Các điểm rơi nằm ở hai mép ngoài, góc nối với rào cuối, hai cạnh dải giữa và đầu dải giữa tại `z=-1536`. Ví dụ ô tô ở `x=-46, z=-1550`, hướng đông, vận tốc 13,89 m/s: bánh trước/sau lấy mẫu cao độ ngoài dải cầu; hệ treo kéo thân từ khoảng 10,31 m xuống đường gầm cầu ở 2 m. Bộ phân giải cao độ sau đó chọn mặt đất vì thân đã thấp hơn ngưỡng STEP_UP. Chặn cũ chỉ xét chuyển giữa hai way cầu, nên chuyển từ way ra khoảng trống không bị chặn. Hai đầu lan can giữa cũng để lọt một xe chạy dọc vào khe median.

Input thật trên dist base tái hiện ô tô và xe máy rơi ở các góc, mép ngoài, cạnh median và khi băng qua vạch sang đường. Bộ đi bộ trực diện của base không rơi; bản sửa vẫn kiểm cả người đi bộ, chạy và cao độ nhảy. Các quỹ đạo JSON ghi vị trí đầu tiên mất an toàn, không chỉ vị trí cuối sau khi xe đã xuống đường dưới.

## Khe phát hiện khi quét toàn median

Lưới theo trục z ban đầu chưa bao phủ các nhánh cong gần nút xoắn. Sweep bổ sung dùng frame của từng đoạn median và vị trí khởi tạo có mặt cầu hợp lệ: 25.536 quỹ đạo trên 532 đoạn thuộc vùng chơi. Bản sửa trước đó còn 819 lượt rơi. Tại `x≈-54,8,z≈-931,8`, chỉ mục khoảng cách tới tim đoạn không nhận ra một nêm thuộc tam giác nhựa đã vẽ; bánh xe lấy mẫu đường dưới cầu. Lookup client nay bổ sung đúng các tam giác mặt nhựa, vẫn giữ ngưỡng tầng `ref+1,2 m`.

Sau bước đó còn 25 lượt rơi ở hai đầu span/ramp (`x≈76,z≈-897` và `x≈-189,z≈-889`): hai tim đường nối nhau nhưng các mặt cắt ngang xoay khác hướng để lại khe thật. Bản cuối bù phần chưa được hai dải nhựa phủ, qua phép trừ polygon, thành 68 tam giác; nối bốn đầu lan can bằng bê tông và thép nhìn thấy; áp dụng bảo vệ cho 12 m ramp tiếp giáp. Raycast độc lập ở tâm từng tam giác bù nhận đúng một lớp nhựa, không chồng mặt. Sweep này hiện có 817.152 bước, 8.586 thử lùi, 0 rơi/thoát/kẹt, 0 vị trí đầu không hợp lệ. 206 đoạn median còn lại nằm phía sau rào đóng; kiểm sweep hình học vẫn bao phủ đủ 738 đoạn, 1476 chiều cắt.

## Thay đổi hình học, va chạm và cứu hộ

- Mặt nối đi đúng đến mép **nhựa** của hai dải cầu: nửa bề rộng trừ bó lan can 0,42 m. Lấp đúng hai phần bó đã bỏ và khoảng median; không dùng mép ngoài toàn dải làm mép nhựa. Raycast trên tam giác thật xác nhận 464 điểm có đúng một mặt nhựa, bắt được cả khe hở lẫn mặt chồng. Cao độ mép nối theo các frame khảo sát, sai khác với mặt đỡ dưới 2 cm. Mặt đỡ `hvt1-gap` có sẵn đủ phủ hai mép nối trong pocket; adapter client bổ sung lookup tam giác cho khe cong, còn nguồn bộ phân giải chung giữ nguyên byte.
- Collider lấy từ cùng frame và tiết diện lan can nhìn thấy: chân bê tông 0,42 m, rail trên cao; sweep đoạn chuyển động qua mọi đoạn ngoài/median. Hai đầu median có nắp bê tông và rail ngang nhìn thấy. Rào đỏ/trắng cuối cao 1,5 m nối kín từ lan can ngoài bên này sang bên kia, qua cả median, có phản quang và biển chevron chỉ trái. Góc có phần giao nhau, không có khe 20 cm.
- `playerVolumeIndex` gắn bảo vệ vào deck instance của client một lần. Ô tô dùng khoảng hở thân 2,35 m ở cầu này để giữ bánh và góc thân trong lan can. Giữ nguyên bước con 0,4 m của xe; thêm sweep đoạn nên bước dài cũng không xuyên rào. Khi chạm, xe dừng/trượt dọc mép và vẫn có thể lùi ra. Giữ nguyên physics chung, chuyển động/camera trong `main.js` và đường dưới cầu.
- WeakMap ghi trạng thái hợp lệ trên cầu của từng thân. Nếu thân đó xuống thấp/rơi ra nước gần trạng thái trước, hook frame đưa cả người và xe đang cưỡi về làn về tại `z=-1541`, đặt lại cao độ, hướng và vận tốc/hệ treo. Người vốn ở đường gầm cầu không bị kéo lên. Thông báo dùng toast hiện có và nội dung VI/EN qua `ui_text.js`.
- Vạch hướng dẫn đứt và mũi tên dùng bán kính 8,6 m; bán kính tối thiểu của ô tô là `2.6/tan(.41) ≈ 5,98 m`, còn đủ thêm 1 m. Thêm biển “Quay đầu · 80 m” song ngữ và hai đèn trên lan can ngoài, không nằm trong làn. Đèn bật ban đêm khi ở gần khu quay đầu; không thêm chi phí point light ở nơi xa.

Đăng ký hook được giữ ở adapter client `footprints.js`, còn renderer chỉ lưu callback theo scene và xuất hàm dispatch; do đó không thêm module client vào closure server.

Runtime sửa tại `js/footprints.js`, `js/lm/cau_hoang_van_thu_turnaround.js` và bảng chữ `content/traffic/hvt_turnaround.json`. `js/hvt_turnaround.js`, `js/bridges.js`, `js/world.js`, `js/main.js`, `js/vehicles.js`, `js/mapdata.js` và `content/cityx/traffic.json.gz` giữ nguyên byte so với base. `main.js` vẫn đúng 1798 dòng. Không đổi tuyến NPC, metadata nguồn traffic, đèn cũ của cầu, trường học, CSS hay server. KNOWLEDGE chỉ được nối thêm.

## Sweep và hồi quy mới

Harness dùng `createVehicles`, `updatePlayerOnFoot`, `tryMove`, `resolveAll`, deck/height/collision production. Chỉ bỏ va chạm NPC/đồ mặt đất không liên quan trong sweep Node; input dist chạy toàn bộ thế giới. Lưới dày lấy vị trí cách 3 m, 16 hướng, đi/chạy 3 và 7 m/s; xe máy -2,2/3/7/11,11 m/s; ô tô -3/3/8/13,89 m/s; bước 60 và 20 fps. Mỗi quỹ đạo chạy 0,8 s, rồi thử lùi nếu bị chặn. Phạm vi lưới gồm toàn pocket và khoảng 600 m tiếp cận, bao trùm yêu cầu 300 m. Toàn bộ median được kiểm hình học riêng trên 738 đoạn, hai chiều qua từng đoạn: 1476 crossing checks; thêm nhảy và bước xuyên 12 m.

| Bộ chạy | Quỹ đạo | Bước mô phỏng | Dưới mặt cầu | Ra ngoài / vào median / kẹt | Thử lùi |
| --- | ---: | ---: | ---: | --- | ---: |
| Base, lưới coarse cuối | 49.440 | 1.420.795 | 11.401 | 0 / 0 / 0 | 1.759 |
| Branch, cùng coarse | 49.440 | 1.582.080 | 0 | 0 / 0 / 0 | 14.423 |
| Base, dense cuối | 389.632 | 11.163.973 | 93.586 | 0 / 0 / 0 | 15.410 |
| Branch, plain (physics chung) | 389.632 | 12.468.224 | 0 | 0 / 0 / 0 | 128.224 |
| Branch, preload (physics chung) | 389.632 | 12.468.224 | 0 | 0 / 0 / 0 | 128.224 |

Ngưỡng phân loại rơi là gốc thân thấp hơn mặt hỗ trợ 0,4 m; gốc mesh có dao động hệ treo bình thường (độ hạ lớn nhất quan sát GPU cuối khoảng 0,176 m). Các ca base mất tầng cầu rơi nhiều mét tới đường dưới cầu. “Dưới mặt cầu” là lỗi đầu tiên của các quỹ đạo base, trước khi tâm thân vượt biên plan; số “ra ngoài” bằng 0 ở base không có nghĩa base an toàn. Coarse cuối dùng vị trí khởi tạo đủ khoảng hở thân xe, khác lưới xuất bản đầu, nên số base 11.401 khác 12.034.

`tests/hvtturn2_safety.test.mjs`: 7/7 xanh plain và preload. Năm test ban đầu đỏ trên base ở cả hai mode (`base-final-hvtturn2_safety.test.mjs-*`); hai test bổ sung (khe cong/toàn median) cũng đỏ trên base ở cả hai mode (`base-new-seams-*`). Sweep median base có 7515 lượt rơi/25536 quỹ đạo, so với 0 ở branch. Tổng mỗi mode của bản cuối là 415168 quỹ đạo, 13285376 bước. Node dùng physics chung cho các tier; tier đồ họa được kiểm độc lập trong dist. Bao gồm seam/wheel fall, dense sweep, cứu hộ foot/moto/car ở ground/water tại ba cao độ dọc cầu, nhảy/bước dài và toàn median. `tests/hvtturn2_geometry.test.mjs`: 4/4 xanh ở cả hai mode; 3 regression hình học/đèn đỏ trên base (`seam-base-plain.log`, `seam-base-preload.log`), test byte invariance xanh trên cả hai. Sau chuyển hook, đã chạy lại đầy đủ safety 7/7 và geometry 4/4 ở cả hai mode (`safety-hook-*`, `geometry-hook-*`). Các test mới tự nạp register ở câu lệnh đầu và chỉ import module repo động sau đó.

`hvt1_bridge_clearance`, `hvt1_gate_clearance`, `hvt1_turnaround` xanh plain và `--import ./tests/net/register.mjs`. Bridge clearance: 154.240 mẫu, 1.774 mẫu khởi tạo chồng thể tích rào được phân loại guarded, 0 mẫu tự do bị chặn sai. `hvt1_bridge_provenance` và kiểm payload traffic xanh; không tái sinh graph NPC.

`node tools/diag.mjs` chạy qua wrapper HTTP port động và gpulock trên cả dist `58b9e44c0` và dist cuối `df5a0a4e8`: **TẤT CẢ THỰC THỂ OK — 0 lỗi JS**; snapshot có 132 xe/18 người, tất cả bộ đếm sai chiều/lệch đường/chồng/ngoài biên đều 0. `node tools/waterbfs.mjs`: cả 5 đích tới được. ESM syntax check bằng `node --input-type=module --check < file`, `git diff --check` và hygiene evidence đều xanh.

## Dist và bằng chứng GPU

Bộ vật lý/hình ảnh đầy đủ dùng runtime `58b9e44c0`, dựng bằng đúng lệnh dry-run yêu cầu, với `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false`, ra `E/dist-closed`: 4641 tệp, 1374,2 MB. Mã thoát 2 là kiểm đăng nhập cố ý trả false; build đã hoàn tất và chỉ in lệnh deploy. Không có lần phát hành nào.

[Trang xem toàn bộ bằng chứng](/Users/macstudio/hp-world-work/jobs-out/TURN_SHARED/HVTTURN2_REVIEW.html) · [Bản đồ base](/Users/macstudio/hp-world-work/jobs-out/TURN_SHARED/HVTTURN2-final-before.png) · [Bản đồ sau sửa T3](/Users/macstudio/hp-world-work/jobs-out/TURN_SHARED/HVTTURN2-closed-after-t3.png) · [Bản đồ T1](/Users/macstudio/hp-world-work/jobs-out/TURN_SHARED/HVTTURN2-closed-after-t1.png) · [Toàn median trước](/Users/macstudio/hp-world-work/jobs-out/TURN_SHARED/HVTTURN2-whole-median-before.png) · [Toàn median sau](/Users/macstudio/hp-world-work/jobs-out/TURN_SHARED/HVTTURN2-whole-median-after.png).

| Dist `58b9e44c0` | Lượt probe | Trạng thái RAF | Lỗi trang |
| --- | ---: | ---: | ---: |
| PC T3, 10:00 | 39 | 6607 | 0 |
| PC T3, 19:30 | 26 | 4748 | 0 |
| Phone viewport qaTier=1, 10:00 | 39 | 6507 | 0 |
| Phone viewport qaTier=1, 19:30 | 26 | 4668 | 0 |

Tổng 130 probe, 22.530 trạng thái production: 0 dưới mặt cầu/ngoài envelope. Renderer thật: `ANGLE Metal Renderer: Apple M5 Ultra`; mọi lần mở GPU qua gpulock. Đây là viewport mobile/touch trên Mac, không phải đo trên điện thoại vật lý. Mỗi tình huống đặt pose/vận tốc đầu bằng QA, sau đó dùng sự kiện bàn phím thật; không sửa vị trí trong lúc ghi. 64 probe va chạm chính còn đạt ít nhất 98% tốc độ tối đa trong khoảng 60 ms di chuyển tới collider (bước 20 fps + 10 ms dung sai lấy mẫu); normal turn điều khiển W/S/A/D ở 3–3,8 m/s và kết thúc đúng làn về, đúng hướng.

Bảy probe ban đầu bị traffic giảm tốc trước rào được ghi lại từ vị trí đầu trống hơn; một probe cần lặp thêm lần nữa. Không đổi NPC hay hàm va chạm. Bản ghi gốc được giữ trong `capture-before-clear.json` và các thư mục `clear*`; receipt cuối dẫn nguồn từng lần lặp.

Có 13 tình huống (thêm khe cong và đầu nối nhánh): rào cuối, hai góc, hai mép ngoài, hai cạnh median, đầu median, zebra, vào từ làn về và U-turn. Mỗi tình huống có strip HTML 12 frame; 144 strip PNG trước/sau cho các va chạm chính và vòng quay; thêm 32 PNG cho lùi vào rào/median, U-turn rộng và gắt, tổng 176 strip. Bộ bổ sung có 14.219 trạng thái RAF, 0 mất mặt cầu/lỗi trang. Một lượt tight-turn T1 ban đêm chưa hoàn thành do harness chưa chốt trạng thái quay xong: góc atan2 đổi nhánh có thể làm script lái ngược sau khi đã vào làn về. Bản sửa harness chốt trạng thái này; giữ nguyên receipt/strip đầu trong `capture-before-tight-repeat.json` và `attempt1-*`. Có thêm 24 ảnh trước/sau biển 80 m và hai đầu nối span/ramp ở cả tier/ngày/đêm. Ví dụ: [góc đông trước sửa](/Users/macstudio/hp-world-work/jobs-out/TURN_SHARED/HVTTURN2-native-before/t3-day-car-corner-east.png), [sau sửa](/Users/macstudio/hp-world-work/jobs-out/TURN_SHARED/HVTTURN2-closed-day-t3/t3-day-car-corner-east.png), [tổng thể](/Users/macstudio/hp-world-work/jobs-out/TURN_SHARED/HVTTURN2-closed-day-t3/t3-day-overhead.png), [ban đêm](/Users/macstudio/hp-world-work/jobs-out/TURN_SHARED/HVTTURN2-closed-night-t3/t3-night-street.png).

Base daytime có đủ 33 probe mỗi tier với 0 page error; session gộp ban đầu bị đóng khi sang phần night T1 nên phần night đó không dùng. Night base đã chạy riêng đầy đủ ở `HVTTURN2-before-night-t3` và `HVTTURN2-before-night-t1` với giờ thực 19:30 và 0 page error. Các ảnh thử nghiệm giữa chừng không dùng làm bằng chứng nghiệm thu. Bộ đầy đủ `HVTTURN2-closed-*` ghi runtime `58b9e44c0`; bộ bổ sung cuối dưới đây kiểm lại đường đăng ký hook của runtime mới.

Bản đóng gói cuối `df5a0a4e8` ở `E/dist-hook` đã dựng bằng cùng lệnh dry-run bắt buộc: 4641 tệp, 1374,2 MB; `/usr/bin/false` khiến kiểm đăng nhập trả 2 sau khi build hoàn tất. Lần thử dùng lại tên `E/dist-final` bị công cụ publication từ chối vì journal cũ còn nhưng thư mục đã được dọn; dùng target mới của job, không sửa/bỏ qua công cụ đóng gói.

Bộ cuối `HVTTURN2-hook-{day,night}-t{3,1}` kiểm riêng wiring sau khi chuyển hook, trên đúng dist mới: 16 probe / 6368 trạng thái; thêm hai tight-turn T1 đêm / 1307 trạng thái với harness đã sửa, tổng 18 probe / 7675 trạng thái, 0 rơi và 0 page error. Tám lượt đâm rào đạt ít nhất 98% tốc độ tối đa ngay sát rào. Cả bốn cấu hình bật/tắt đúng hai đèn (28/0) và cứu hộ nguyên xe/người về làn về, hướng 0, có thông báo. `native-hook-acceptance.json` ghi SHA và từng cấu hình; HTML review dẫn tới các strip 12 frame của dist này.

Hai vấn đề chỉ ở quá trình ghi bằng chứng cuối được giữ nguyên hồ sơ: (1) script U-turn chưa chốt hoàn thành, nên khi atan2 đổi nhánh có thể đánh lái ngược sau khi đã vào làn về; sửa harness thành trạng thái đã hoàn thành rồi kiểm lại cả xe máy/ô tô, quay thường/quay gắt — không thay physics game; (2) lượt T1-day-car-end đầu không đạt điều kiện tốc độ ở rào, nên chạy lại cùng pose với NPC vẫn bật. Bản đầu ở `capture-before-hook-qualify.json` / `attempt1-*`; bản đạt dẫn nguồn trong `controlledRepeats`. Không loại bỏ/giấu một ca rơi: các lượt đầu này cũng giữ thân trên cầu.

Lệnh kiểm lại bằng chứng: `timeout 3m node tools/qa/hvtturn/review.mjs closed --hooks`. Capture dùng `node tools/qa/gpulock.mjs run -- node tools/qa/hvtturn/capture.mjs --dist E/dist-hook ...`; các tham số từng lượt và helper được lưu trong jobs-out. `runtime-hook.diff` chứng minh khác biệt wiring so với bản có đủ 130 probe, không đổi thuật toán hình học/va chạm/cao độ.

## Selector và base/env

Đã gọi `timeout 90m node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 32ef7417e4f04e4e05337fb98557b674cb937056 --run`; không chạy full suite. Selector đầu chọn 782/2204, `full=no`, chờ slot 2 giây. Selection cuối sau code/QA chọn 814/2206, `full=no`. Đã chạy riêng đủ 43 file tăng thêm so với selection đầu cùng các test tham chiếu trực tiếp, một file mỗi lần, plain và preload. Test browser có sẵn do selector chọn vẫn chạy headless.

Lượt `--run` đạt timeout 90 phút khi đang chạy `server/test/nx95_work.test.js`; đã hoàn tất các nhóm root/net, v2, pages/wave7/mapdata và other. Không coi thời gian chờ/timeout là NO-GO: phần server còn lại được tiếp tục bằng chính API `runTests`, cơ chế slot, serial/quarantine của primer, trên danh sách 80 file đã đóng băng từ selection gốc (bắt đầu NX91 để có phần giao). Không mở rộng sang full suite. Helper và danh sách được lưu trong jobs-out.

Dòng nguyên văn của lượt tiếp tục:

```text
TEST_SELECT pass=737 fail=1 files=80 ms=464918 skip=3
```

Lỗi duy nhất của phần tiếp tục là `server/test/srvimg_image.test.js`: bản thử đã thêm `js/gamehooks.js` vào closure server, ngoài ba tệp HVT1 vốn thiếu trên base. Đã chuyển đăng ký hook sang adapter client `footprints.js`; renderer giữ callback theo scene trong WeakMap. Sau sửa, chạy lại plain/preload chỉ còn đúng **ba** tệp thiếu giống base: `content/traffic/hvt_turnaround.json`, `js/hvt_turnaround.js`, `js/lm/cau_hoang_van_thu_turnaround.js`. Không sửa Dockerfile, manifest hay test server. Đối chứng: `srvimg-hook-plain.log`, `srvimg-hook-preload.log`, `srvimg-base.log`, `srvimg-base-preload.log`.

Selection cuối không tăng thêm file sau sửa hook: `TEST_SELECT_INFO base=32ef7417e4f04e4e05337fb98557b674cb937056 changed=18 selected=814/2206 full=no`.

Bộ tham chiếu trực tiếp cuối có 56 lượt (28 file × plain/preload): 50 xanh, 6 đỏ ở `lmsign1_manifest_provenance`, `pages/rgclean3b_slice`, `pages/rgclean3d_slice`, đều đối chứng cùng lỗi trên base. `final-coverage.json` xác nhận không thiếu file nào của selection cuối trong hợp các lượt chạy.

Selector bắt đầu khi đang làm bản sửa đầu; mọi failure sau đó được chạy lại trên mã cuối và đối chứng checkout đúng pinned base. Các lỗi provenance traffic do bản thử ban đầu đã hết khi giữ nguyên nguồn kế hoạch cầu; không sửa metadata để né kiểm tra. Các bài chỉ đỏ vì pin cũ/loader thiếu hoặc Linux `/proc` được ghi riêng base/env với log hai phía.

Các nhóm đỏ cuối và đối chứng (tên rút gọn, đường dẫn đầy đủ trong JSON):

| Nhóm | Tệp / nguyên nhân | Chứng cứ |
| --- | --- | --- |
| Root, 10 file | `centralstrip_integration`, `cifix83_wlake_integration`, `cvhflag1_runtime`, `gfx_xb5bsl_slices`, `gfx_xb9_mapping`, `park1_world`, `rel2fix1_regression`, `ring_a_ne`, `ring_a_sw`, `trong1_drum`: số liệu/hash/asset pin cũ giống base | `base-comparison.json`: 10/10 cùng diagnostic |
| Pages, 5 + 2 file | `build_pages` (10650/42648), `cifix112_registered_school_oracles`, `cifix116_cultural_sign_manifest`, `cifix127_entry_manifest`, `nx83_release_fixture_lifetime`; thêm `rgclean3b_slice`, `rgclean3d_slice` từ bộ trực tiếp | `late-comparison.json`, `base-gates.json`; NX83 plain xanh cả hai, preload EPERM cả hai |
| Nội dung/địa danh/trường | `i18n/nx131_js_scan`, `lm/m2l2_baodai`, `nq/nqgate1fufu`, `nq/nqoe_cert`, `nqo/nqoc_build`, `schoolpack/cifix88_uniform_storage`, `sp_nq_drift`, `sp_nq_pack`, `sp_scaffold`, `lmsign1_manifest_provenance` | 28 cặp mode trong `late-comparison.json` cùng nhãn lỗi/diagnostic (chỉ chuẩn hóa đường checkout và thời gian); renderer sửa không sinh text finding |
| Loader / nền tảng | `e9_xq_labels` và `net/traffic16_review` plain thiếu register; `nx86_mackit_negative_fixture`, `nx20_hermetic_inputs`, `v2/nx75_migration_fixture_lifetime`, `v2/nx07_migration_scope`, `v2/nx76_phone_fixture_ownership`, `v2/i1e_activation`: giả định Linux `/proc`/fixture | `selector-delta-results.json`, `selector-delta2-results.json`, `v2-env.json`, `base-i1e-macos.log` |
| Ảnh server | `srvimg_image`: ba omission HVT1 y hệt base, sau khi bỏ dependency hook mới | `srvimg-hook-*`, `srvimg-base*` |

`cifix77_traffic_payload`, `cityx_traffic_data`, `ltstadafu_artifacts` đã xanh sau khi giữ nguyên metadata/nguồn base. `v2/i1c_qa` chạy lại xanh ở cả branch/base. Census E10 xanh sau incidental row được phép. Không gọi các lỗi do bản sửa gây ra là base/env trước khi khắc phục.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: base/env theo quarantine của Mac. Test `i1e_activation` có fixture Linux bị kẹt; chỉ hai PID con 80247/80246 của selector job này được SIGTERM sau khi xác minh chuỗi cha đến command của phiên và cwd trong worktree. Base tái hiện đúng ENOENT `/proc`; fixture base cũng được dọn theo PID/ancestry/cwd riêng. Có biên bản `owned-i1e-cleanup.json`, `base-i1e-cleanup.json`; không signal job khác.

## Test oracles updated

Quyết định chủ sở hữu được viện dẫn: HVTTURN2 §EDGES yêu cầu lan can/rào cuối/đầu median đặc và §PHYSICS yêu cầu giữ toàn thân xe trên cầu. Oracle HVT1 trước đó yêu cầu đi xuyên một số pose đã chồng các thể tích này.

| File:line | Trước → sau | Lý do |
| --- | --- | --- |
| `tests/hvt1_bridge_clearance.test.mjs:43` | Margin foot trên span 0,80 → 0,95 m | 0,42 m bê tông + radius 0,45 m; mẫu cũ nằm sâu 7 cm trong rào. Ramp giữ 0,80 m. |
| `tests/hvt1_bridge_clearance.test.mjs:53` | Loại mẫu sát rào cuối 2 m → `max(2, effectiveRadius + .4)` | Tâm xe với thân 2,35 m không phải pose trống khi nằm cách rào 2 m. |
| `tests/hvt1_bridge_clearance.test.mjs:40` và `:56` | Mọi pose blocked đều lỗi → chỉ pose thực sự chồng capsule rào mới ghi guarded | Vẫn duyệt đủ các làn/hướng; mọi pose tự do vẫn bắt buộc blocked=0. |
| `tests/hvt1_bridge_clearance.test.mjs:63` | `deepEqual(blocked, [])` → `equal(blocked.length, 0)` + 8 ví dụ | Giữ nguyên assertion zero; tránh dump hàng nghìn bản ghi khi đỏ. |

Không xóa test hay nới assertion của tính năng khác.

## Incidental

`tests/e10_hermetic_census.test.mjs:16`: thêm đúng 1 registry row khai báo pinned Git input của test geometry mới, đọc offline có timeout 30 s và fail nếu thiếu. Đây là dòng census phát sinh do file mới; không đổi assertion logic. Bộ census xanh cả hai mode.

## Commit, phạm vi chưa làm và bàn giao

Các commit local tiếng Việt: `38c06dbbc` (bảo vệ đầu tiên), `5d96a7291` (đóng đầu median/cứu hộ), `a6053223b` (giữ nguồn NPC/base), `97e4092e7` (chevron/bản đồ), `a1723ae4c` (đèn cục bộ), `bbe652867` (khép đúng mặt nhựa), `cf1e500b2` (QA/census/bằng chứng), `58b9e44c0` (khe cong và hai đầu nối), `bfbf36bdd` (xác minh tốc độ lúc tới rào), `df5a0a4e8` (đăng ký hook phía client, bằng chứng lùi/quay rộng/gắt), `06d257e46` (chốt trạng thái quay trong harness, validator của dist cuối). So với runtime `58b9e44c0`, bản `df5a0a4e8` chỉ chuyển nơi đăng ký frame callback và dispatch theo scene; nội dung callback, mọi hình học/va chạm/cao độ/cứu hộ giữ nguyên. Dist mới kiểm lại riêng wiring này; không gắn nhầm bằng chứng cũ vào commit mới.

Không có item runtime giao nửa chừng. Không tuyên bố thử điện thoại vật lý/Safari; đã dùng lựa chọn real-GPU của spec. Lưới hữu hạn và các sweep đoạn được ghi rõ ở trên, không tuyên bố thử mọi số thực của vận tốc. Full suite, push, deploy và release không thực hiện theo lệnh cấm.

Checkout base tạm đã được gỡ sau khi hoàn tất đối chứng; chỉ dọn thư mục tạm do job này tạo. Các log/base replay bằng Git object và bằng chứng vẫn được giữ.

Báo cáo hoàn tất được đồng bộ tại `docs/HVTTURN2_REPORT.md`, `E/HVTTURN2_REPORT.md`, `/Users/macstudio/hp-world-work/jobs-out/HVTTURN2/HVTTURN2_REPORT.md`. Bằng chứng nằm ở TURN_SHARED; không commit E/.

STATUS: GO
