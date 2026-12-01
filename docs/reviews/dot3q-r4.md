# Đợt 3 — R4: truyện chính chơi được

Phạm vi: worktree `dot3q/wt`, đầu `01df3b1`. Không push, phát hành hoặc bật cờ production; nội dung giữ `reviewed`. Không đo cổng hiệu năng trong phiên có tác tử khác.

## Gói đã gộp

- `6de9a46` — Đợt 3 D3-50: gộp `dot3q-story` (`39920ab`, `9c8c408`), tự gộp sạch; giữ các sửa phản biện R1–R7. Lint nội dung và 4 bài kiểm truyện đạt.
- `bac5dae` — Đợt 3 D3-51: authority và adapter dùng chung, lưu node/definition/carry, nhánh theo điều kiện, wait và đọc bảng thay ảnh; giữ chống lặp/correction/restart. Collect nhiều vật không có object catalog riêng vẫn từ chối thay vì tạo bằng chứng giả.
- `a1b4746` — Đợt 3 D3-52: menu truyện, thoại cây v2, thao tác thế giới, hướng la bàn, bảng dự phòng ảnh và các nhánh thay thế; tải lười, solo không nối net.
- `a6ddece` — Đợt 3 D3-53: ngăn nhánh goto thụ động lấy mất thao tác giao vật tường minh tại cùng điểm. Parent goto vẫn nhận sự kiện vùng thật.
- `a356198` — Đợt 3 D3-54: fixture cache/crash dùng nhiệm vụ generic, không giữ `dialogueId` của truyện. Mọi assertion ACK/CAS/replay/crash/thưởng giữ nguyên; không nới kiểm thoại trong engine.

Hai lớp review độc lập đã tìm và khép: legacy talk vượt cây thoại; legacy handoff thiếu vật; partial counters/eventIds không lưu; nhánh bỏ điều kiện/không chọn được hai target cùng loại; UI thiếu `anyOf`; sampling không lấy target ghim; carry không theo `nextStepId`; talk thiếu target. Bằng chứng review là tin trả về của hai reviewer trong phiên, diff ban đầu lưu `R4_shots/runtime.diff`; test hồi quy ở `server/test/quest3_story_runtime.test.js`.

## Kiểm chức năng

| Cổng | Kết quả hiện tại | Bằng chứng |
|---|---|---|
| Pure contract/onboarding/passport/ride/story | 20/20 | `R4_shots/pure-expanded.log` |
| Mạng, concurrency=1 | 396/396 | `R4_shots/net.log` |
| Pages/wave7 với Wrangler stub | 71/71 | `R4_shots/pages-stub.log` |
| Acceptance mù | 6/6 | `R4_shots/acceptance.log` |
| Lint nội dung | Đạt | `R4_shots/content.log` |
| Runtime + world + engine + regression review, sau sửa cuối | 26/26 | `R4_shots/runtime-final3.log` |
| Dựng Pages cục bộ từ `a1b4746` | Exit 0, kiểm import thành công | `R4_shots/build.log`, `build.exit` |
| Cache/crash sau tách fixture | 10/10 | `R4_shots/cache-final.log` |
| npm test máy chủ, lượt cuối | 638 bài: 636 qua, chỉ SO-9 được phép, 1 PG skip | `R4_shots/server-final.log`, exit 1 vì SO-9 |

Lượt npm test máy chủ đầu: 638 bài, 627 qua, 10 lỗi (gồm SO-9 được phép, nhóm cache/crash do fixture còn đi tắt thoại), 1 PG skip. Đã sửa fixture, chạy nhóm cache/crash 10/10 rồi chạy lại toàn bộ đạt như bảng. Không đổi kỳ vọng/assertion để bỏ lỗi.

Lượt Pages đầu bị `HPW_NO_DEPLOY=1` chặn bài kiểm giả lập chưa đăng nhập (mã 9 thay vì 2). Lượt sau chỉ thay môi trường tiến trình test, ghim Wrangler stub của repo; không chạy phát hành hoặc đăng nhập thật.

## Roadprobe

Mã `js/roadprobe.js` không có diff so với `dot3`. Chạy riêng nguyên bài 5 lượt: 5/5 đạt. Bản sao chẩn đoán giữ nguyên assertions và thêm in số đo, sau sửa đường import của helper: 5/5 đạt; pothole lần lượt 1,829; 1,949; 1,885; 1,975; 1,763 µs, đều ≤2 µs. Bằng chứng: `R4_shots/roadprobe-{1..5}.log`, `roadprobe-values-fixed-{1..5}.log`, helper `roadprobe-diagnostic.mjs`. Các log helper trước sửa import là lỗi launcher, không tính kết quả đo.

Kết quả nghiêng về nhiễu do tranh tài nguyên/JIT, không chứng minh có hồi quy trong nhánh này. Không sửa thuật toán, không hạ ngưỡng và không nhận cổng hiệu năng từ các số chẩn đoán này.

## Hành trình trình duyệt

Runner `R4_shots/browser_story.mjs` dùng input thật qua collider, đọc phần chữ mới ở 180 từ/phút và 2 giây/quyết định. Không ghi bước hoàn thành, teleport, tăng tốc đồng hồ hoặc chèn thời gian để ép khoảng 5–10 phút. Chạy qua `gpulock` và `browser.sh`; HTTP chỉ bind localhost cổng 9780, staging game 9784/9785. Mọi runner có `finally` đóng Chrome và server của mình.

Artifact QA dùng build Pages cục bộ và `stage_content.mjs` chép nội dung staging giữ nguyên status. Manifest production hiện không đóng gói JSON nhiệm vụ; không mở rộng manifest để phát nội dung reviewed. Artifact QA chỉ phục vụ trên loopback và không phát hành.

Lượt R4 trước khi bị ngắt đã lấy iGPU lúc 11:00 UTC cho lượt solo chính; tier 1/Radeon 890M, boot không lỗi JS, tại thời điểm bị ngắt chưa hoàn thành đủ cảnh để nhận nghiệm thu 18 cảnh; kết quả R4b ở dưới.

Launcher đầu lấy được iGPU nhưng shell path có dấu cách bị gpulock shell Windows tách sai; chưa mở Chrome. Đã sửa gọi `bash` qua PATH. Hai waiter xin từng GPU dùng một claim file nguyên tử của riêng lượt R4, bảo đảm chỉ một journey chạy; waiter lấy GPU còn lại thoát ngay nếu journey đã được claim. Không sửa hoặc thu hồi khóa của tác vụ khác.


## Tiếp tục R4b (24/10/2026)

Không làm lại D3-50…D3-56; tự thực hiện, không gọi tác tử con. Không đo cổng hiệu năng. Giữ reviewed, localhost, gpulock + .sh, không push/phát hành.

- `f3d581fd` — D3-57: trình duyệt phát hiện tải lại giữa hai cảnh trở về ga vì D3-56 chỉ phục hồi active. Nay phục hồi checkpoint main ở cả active/done/claimed, vẫn qua findFree; kiểm hồi quy đủ ba trạng thái.
- `ae25856a` — D3-58: NPC hết giờ giữa lúc đọc thì lựa chọn bị khóa nhưng nút đổi giờ solo không xuất hiện. Tạo sẵn nút, tick cập nhật ẩn/hiện theo lịch. Đã đi tiếp từ nút settle cảnh 2.2 và kiểm lại tại 3.2 bằng UI thật.
- Sửa QA: ngưỡng dừng 3 m thành 3,9 m (luật tương tác vẫn 4 m); điểm quầy Chợ Sắt có thể đứng được ở 3,77 m. Bộ lọc giới hạn chính xác story.[1-3].[1-3], không chạy nhầm story.4_outline. Các lỗi QA giữ nguyên log gốc, không tính là lỗi adapter.
- Mã cuối: UI/truyện 10/10 (`R4_shots/R4b-ui-story.log`), runtime máy chủ 4/4 (`R4_shots/R4b-runtime.log`), hai exit 0. Không chạy lại benchmark roadprobe.

Solo đã hoàn tất 9/9 cảnh bằng UI; ảnh `R4_shots/solo-story.<chương>.<cảnh>.png`; không JS error, không request net/API và không WebSocket. `solo-resume-smoke.json` trên build ae25856a cũng passed và không net. Phiên có các lần gián đoạn được ghi ở các tệp R4b-attempt*, không lấy thời gian nghỉ làm thời gian đọc/chơi. Cảnh 1.2 phục hồi từ checkpoint ngay trước claim: đoạn nhận lại thưởng 3,029 giây không thay cho thời lượng cảnh gốc 432,376 giây. Cảnh 2.2 chỉ có số đo theo từng đoạn, không nhận là một lần đo liền mạch.

Online đã chơi xong qua server thật/PGlite cục bộ 9784/9785; tài khoản và khoá fixture chỉ nằm ngoài repo, không đưa vào báo cáo/commit. Đã qua collect story.1.1, ngắt transport rồi nối lại giữ đúng step/choices. Đồng hồ fixture cũ khởi tạo chưa trừ DAY_START nên bắt đầu ngoài giờ NPC; không sửa/nhảy đồng hồ online. Các lần chờ mở cửa và thời gian đọc được giữ nguyên, không dùng skip_wait. Checkpoint QA bổ sung văn bản panel, trạng thái nút và đồng hồ để phân biệt chờ lịch với kẹt.

## Bảng đo R4b cuối cùng

Đã chơi **18/18 lượt cảnh**, không ghi completion, teleport, tăng tốc đồng hồ online hoặc dùng skip_wait. Nhân vật đi/chạy bằng input, qua collider; thoại chọn trên UI, đọc phần chữ mới ở 180 từ/phút và 2 giây/quyết định. Số tổng tính từ chuyển cảnh tới claim, gồm tới NPC, chờ lịch, đọc và đi đường. Cột sau nhận tính từ nút start tới claim, không gồm tới NPC/chờ nhận. Không chèn thời gian để khớp 5–10 phút.

Dấu †: gián đoạn, không nhận là phép đo liền mạch. Solo 1.1 giữ số cũ có ảnh hưởng ngắt phiên, chưa đủ bằng chứng loại hết thời gian nghỉ. Solo 2.2 cộng ba đoạn chạy 83,528 + 603,588 + 26,439 = 713,555 giây (loại khoảng nghỉ giữa các đoạn, vẫn gồm đường đi lặp vì lỗi khôi phục). Online 1.1 cộng hai đoạn 251,357 + 487,561 = 738,918 giây; cả lần ngắt đầu đều trước nhận nên thời gian sau nhận là liền mạch. Các log gốc vẫn được giữ.

| Cảnh | Solo tổng | Solo sau nhận | Online tổng | Online sau nhận |
|---|---|---|---|---|
| 1.1 | 13:12 (791.6 s) † | 12:38 (757.9 s) † | 12:19 (738.9 s) † | 2:36 (155.9 s) |
| 1.2 | 7:12 (432.4 s) | 3:06 (186.3 s) | 23:02 (1381.6 s) | 18:59 (1139.3 s) |
| 1.3 | 5:47 (347.4 s) | 3:00 (179.8 s) | 5:39 (339.0 s) | 2:58 (178.3 s) |
| 2.1 | 6:18 (378.0 s) | 3:07 (187.0 s) | 6:06 (365.9 s) | 3:05 (185.0 s) |
| 2.2 | 11:54 (713.6 s) † | 4:47 (287.0 s) † | 16:35 (995.4 s) | 2:41 (161.2 s) |
| 2.3 | 11:03 (662.7 s) | 10:13 (612.9 s) | 21:45 (1304.7 s) | 21:11 (1270.9 s) |
| 3.1 | 9:27 (567.4 s) | 8:36 (515.9 s) | 24:19 (1459.4 s) | 23:47 (1427.0 s) |
| 3.2 | 15:50 (950.2 s) | 13:34 (813.8 s) | 44:40 (2679.9 s) | 38:46 (2326.1 s) |
| 3.3 | 12:43 (762.8 s) | 7:03 (422.6 s) | 24:12 (1451.7 s) | 18:57 (1136.7 s) |

Ảnh gốc: `R4_shots/{solo,online}-story.<chương>.<cảnh>.png` (18/18 tệp, đã xem bảng ghép `R4b-solo-contact.png`, `R4b-online-contact.png`). Solo 1.2 dẫn thêm `solo-story.1.2-search.png` gốc ở Bưu điện; ảnh kết sau phục hồi ở ga thể hiện lỗi D3-57, không thay cho ảnh hành trình gốc. Timestamps, lựa chọn, số từ và readingMs nằm trong hai journey.json; checkpoint/raw attempt giữ riêng.

## Kiểm cuối và giới hạn nghiệm thu

- Solo 9/9, online 9/9 hoàn tất và claim; hai journey cuối đều passed, 0 lỗi JS. Solo và kiểm tải lại riêng không tải net/API, 0 WebSocket. Online chạy trên máy chủ thật cục bộ; reconnect ở 1.1 giữ step/choices. `R4b-online-final-db.json`: truy vấn SELECT sau khi server đóng có đúng 9 dòng claimed, step_id=null, search=1 và closing=1 ở mỗi cảnh. Không đọc/in bảng khoá.
- Mobile 812×375: chạm mở/đóng/mở lại và VI/EN đạt; panel y=55,25…299 trong 375 px, cuộn auto, select và mọi nút hiển thị tối thiểu 48 px. Phép đo đầu tính nhầm cả nút set_time đang hidden (0 px); chỉ sửa bộ lọc phần tử hiển thị, không hạ ngưỡng, giữ raw `R4b-mobile-before-visible-filter.json`. Bằng chứng `mobile-story.json`, ảnh VI/EN.
- Diag cuối lite tier1 và full tier3 trên RTX 4060 đều exit0, 0 lỗi JS (`diag-final-{lite,full}.log`, `story-run.claim.json`). Đây là cổng chức năng; không nhận bất kỳ cổng hiệu năng nào từ diag hoặc số roadprobe cũ. Kiểm UI/truyện 10/10, runtime máy chủ 4/4 trên mã ae25856a. Các cổng rộng của R4 trước vẫn ở phần đầu, không chạy lại benchmark trong phiên có tác vụ khác.
- Nội dung vẫn reviewed; không push, phát hành hoặc mở cờ production. Tự làm một mình ở R4b. Các helper/ảnh/raw nằm ngoài repo tại R4_shots; không đưa private_fixture/credentials vào commit. `R4b-cleanup.json`: clean=true, cổng 9780/9781/9784/9785 đã tắt, không runner R4b, không khóa GPU của lượt; Chrome được đóng trong finally. Không đụng tiến trình/khóa của tác vụ khác.

**Chưa nhận đạt R4 toàn bộ:** hoàn tất chức năng 18/18 không chứng minh nhịp 5–10 phút. Có cảnh ngắn dưới 5 phút sau nhận; nhiều cảnh dài do quãng đường và lịch NPC khóa cả giữa thoại. Online 3.2 mất 44:40 khi tới trễ khung 17–22, chờ ngày sau rồi về lại gặp NPC đã hết ca. Không sửa lịch/nội dung để che số đo, không tính các đoạn gián đoạn là đo liền mạch, không tuyên bố cổng hiệu năng đạt. Hai lỗi chức năng phát hiện đã sửa bằng D3-57/D3-58; cần một lượt điều chỉnh nhịp truyện/lịch và đo lại để nhận đặc tả thời lượng.

STATUS: failed chưa đạt thời lượng 5–10 phút cho mọi cảnh; ba phép đo có gián đoạn cần đo lại liền mạch, dù chức năng đã chơi xong 18/18
