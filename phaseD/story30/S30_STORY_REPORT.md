# S30-STORY

F-S30-STORY (26/10): sửa một phần sau soát. Đã khôi phục nút xe cho receipt C1–C4 v3 trên solo/online, hiển thị điểm đón S30 cố định và giữ nguyên claim/ledger. Hồi quy tập trung 33/33, farewell cuối 17/17, quest/story/coach 21/21. Hai HIGH về thao tác thật C2–C6 và thời lượng 25–30 phút **còn mở**; không có phép đo GPU mới. Chi tiết và kết quả kiểm rộng ở `C:/Users/Admin/hp-world-work/phaseD/REVIEW_S30-STORY.md`, mục “Đã sửa”; log ở `phaseD/story30/fixes/` ngoài worktree.

Kiểm rộng lượt sửa: content lint đạt; pages/wave7 79 pass, 1 skip; net 452 pass, 3 fail, 1 skip (nametags, roadprobe, D16; nametags chạy riêng lại 7/7); server 764 pass, 1 fail SO-9, 3 skip. Không hạ ngưỡng kiểm.

Nhánh `d-s30-story`, base `tonghop`. Không push, phát hành hay thay cờ production.

**Chưa đạt mục tiêu thời lượng 25–30 phút.** Lượt đi thẳng trên solo công khai đo được **11 phút 7 giây**. Nội dung và luồng chơi đã thay xong; phần nhịp chơi còn ngắn hơn yêu cầu.

## Kết quả mã và nội dung

- Sáu chương, hai cảnh/chương, 18 ID ổn định gồm mốc cuối `story.N.3`. Sáu địa điểm khác nhau có điểm công cộng thật trong khu chơi.
- VI viết trước, EN viết lại; 2.620 ký tự VI tính cả lựa chọn, mỗi chương 376–494 ký tự. Đã soát humanizer và soát giọng/lịch sử hai lượt. Không nghề, tên đội bóng, tên kinh doanh hay chuỗi lấy–mang–giao trong main.
- Kịch bản được xuất **trước khi sửa mã** tại `C:/Users/Admin/hp-world-work/phaseD/story30/TRUYEN_30P.md`; bản cùng nội dung trong thư mục báo cáo của commit.
- Nhập môn cơ bản dùng lại coach của TUT-B trong C1. Tắt tự chạy khóa học 58 bước; giữ bài tập lại và Bạn đồng khoá tự chọn. Bữa sáng dùng ghế nhựa hiện hữu, chọn món, props bữa ăn và thao tác ăn; không minigame làm nghề, không tạo giao dịch tiền.
- Mở main trong client thường; online vẫn tuân cờ QUEST3 hiện hành. Quà khởi nghiệp cấp cùng claim C1, idempotent cả solo/online. Tổng thưởng main mỗi chương giữ `{}` như base ECON-BAL; tiền đầu không đổi.
- Migration181 cho online và chuyển save solo giữ claim cuối chương, xóa tiến độ chương cũ chưa nhận mốc cuối để bắt đầu lại. Cả mở game lẫn nhập backup đều chuyển save; không đổi tiền/đồ đã nhận. Không chạy migration trên dịch vụ thật.
- Chặng dài có xe ôm NPC, 75 giây/chặng; online kiểm quyền/vị trí/STATE mới và thời gian server, chống finish sớm và lặp. C1 thêm xe Linh gửi đón nếu điểm vào xa hơn 400 m: dùng pose WALK server đã nhận, đích cố định ở bàn Linh. Bốn chặng sau có hai đầu cố định. C6 đi bộ 379,7 m theo roadnet từ tượng Lê Chân.
- Tin nhắn cuối C1 có nút phát đúng hợp đồng `window.dispatchEvent(new CustomEvent('hp3d:phone-open',{detail:{app:'map',layer:'experience'}}))`; thiếu bên nhận không gây lỗi. Không sửa map2/lớp trải nghiệm/cẩm nang.
- Không có TALENT trong base này; không tự tạo hệ thiên phú.

Lịch sử Lê Chân đối chiếu [Cổng thông tin phường Lê Chân](https://lechan.haiphong.gov.vn/tin-tuc-su-kien/phuong-le-chan-vung-dat-an-bien-lich-su-rang-ro-nhung-ngay-le-hoi-truyen-thong-nu-tuong-le-chan-873142). Chỉ dùng dữ kiện khai lập An Biên, câu thoại tự viết.

## Kiểm tra

Log và ảnh ngoài Git: `C:/Users/Admin/hp-world-work/phaseD/story30/`.

| Kiểm tra | Kết quả hiện có |
|---|---|
| Content lint | 143 quest, 48 hội thoại, 13 NPC, hợp đồng hợp lệ |
| Contract/story/coach, import backup, lịch NPC và farewell sau claim | 23/23 |
| Quest3/story/authority tổng hợp | 55/55 |
| Production-world story, migration, ride authority | 16/16 |
| Cache/crash/replay | 10/10 |
| Lịch NPC khi đang mở thoại | 1/1 |
| Content4 hồi quy độc lập main | 1/1 |
| Pages + wave7 | 79 pass, 1 skip |
| Net toàn bộ, lượt cuối | 440 bài: 437 pass, 2 fail, 1 skip. D16 kẹt 40 xe; roadprobe pothole 2,203 µs vượt cổng 2 µs, chạy riêng vẫn chưa đạt. Các tệp liên quan không đổi so với base; không hạ cổng. Nametags chạy riêng lại 7/7 |
| npm test server | 766 bài: 761 pass, 2 fail, 3 skip. Content4 bị ràng vào cấu trúc main cũ đã sửa và chạy riêng lại đạt; còn SO-9 có sẵn (`bao-ve-bi-mat.ps1`) |
| Trình duyệt online | Đi hết 6 chương, 18 claim, đúng 4 món khởi nghiệp, 0 lỗi JS; smoke có bỏ cảnh xe chở |
| Trình duyệt solo công khai | PUBLIC_SOLO_SITE=true, 18 claim, 4 món khởi nghiệp, 0 lỗi JS, không WebSocket/API v1; không bỏ đọc/cảnh chở |
| Diag lite/full | Radeon 890M, TIER1/TIER3: 0 lỗi JS, tất cả thực thể đạt |

Lượt chơi công khai dùng build `fe0f840e`: 2.575 tệp, kiểm manifest/import/giới hạn asset đạt. Bản dựng chỉ ở máy này. Sau lượt chơi có thêm hồi quy import backup và đổi thanh gợi ý C1 thành 11 thao tác cơ bản, không còn hiển thị 58 bước ở luồng tự động. Các thay đổi sau lượt chơi được kiểm tra tập trung; bản dựng cuối được tạo lại.

Lượt smoke kiểm thao tác; số đo dưới đây lấy từ lượt không bỏ cảnh trên GPU thật. Hai lượt thử trước dừng vì driver đứng xa ghế hoặc gặp xe chắn đường, được giữ riêng, không dùng để báo hoàn thành. Driver hiện né vật cản bằng input đi bộ thường; không dịch vị trí hay bỏ collision.

## Đo thời gian

Mục tiêu thiết kế ban đầu: 27 phút. Kết quả thực tế ngắn hơn; **chưa nghiệm thu tiêu chí 25–30 phút**. C1 đạt giới hạn ≤7 phút.

Driver `tools/qa/story30.mjs`, `gpulock` + `.sh`, Radeon 890M/TIER1, bản solo công khai dựng từ commit. Đi bộ thường 3 m/s qua collision; xe chở có đủ thời gian cảnh. Đọc lời NPC và các lựa chọn ở 15 ký tự/giây. Không tính boot hay chụp ảnh bằng chứng.

| Chương | Đi bộ (s) | Đọc (s) | Xe chở (s) | Thao tác khác (s) | Tổng |
|---|---:|---:|---:|---:|---:|
| 1 · Sáng đầu tiên | 38,39 | 32,93 | 76,05 | 12,58 | 2:40 |
| 2 · Qua chợ | 0 | 31,20 | 75,55 | 1,64 | 1:48 |
| 3 · Gió phía bến | 0 | 28,47 | 75,31 | 1,85 | 1:46 |
| 4 · Nói to thôi | 0 | 26,27 | 75,57 | 1,43 | 1:43 |
| 5 · Dưới tán phượng | 0 | 30,73 | 0 | 1,90 | 0:33 |
| 6 · Một chỗ trên thềm | 130,43 | 25,07 | 0 | 1,40 | 2:37 |
| **Tổng** | **168,82** | **174,67** | **302,48** | **20,80** | **11:07** |

Tuyến bộ C1 131,68 m, C6 379,70 m; các chặng xa có NPC chở. Xe chở được tính vào chương rời đi. Online có thêm xe đón C1 nếu xuất hiện xa; lượt đó không dùng làm số đo solo.

Driver biết trước đường/lựa chọn; phép đo này chưa đại diện cho người mới. Tuy nhiên, chưa có bằng chứng để xác nhận thời lượng trung bình 25–30 phút. Không cộng thời gian nghề tự chọn vào truyện chính. Chương 5 hiện đặc biệt ngắn; cần bổ sung hoạt động sinh hoạt có ý nghĩa nếu giữ mức thời lượng tối thiểu 25 phút.

Bằng chứng: `timed-solo.json`, `online-smoke.json`, `browser.json`, ảnh sáu chương, ảnh lưu bằng máy ảnh thật, `diag-lite.log`, `diag-full.log`, `build.log` và các log test trong thư mục ngoài Git nêu trên.

Bổ sung chuyển lưu cũ: nếu đã claim C1 nhưng hoãn nhập môn, SQL/solo bổ sung đúng bốn quyền khởi nghiệp còn thiếu và kết thúc nhập môn, không phát lại tiền hay claim. Chạy SQL hai lần vẫn một bản quyền mỗi món; kiểm tra runtime cuối 16/16 và tập trung 23/23.
