# NQGATE1FU — tinh chỉnh cổng Ngô Quyền

Base ghim: `a5875ec76bd57de20752ae152740d18f727c45e6`. Nhánh `mac/NQGATE1FU`. Evidence E: `/Users/macstudio/hp-world-work/jobs-out/NQGATE1FU`. Không push/deploy/release; không tác tử con.

## Kết quả

- Hai precondition tệp đều có. Hai pin ngân sách hiện tại đã cộng cả ACTGEAR3 và NQGATE1, chạy đạt 4/4: T3 322.962 module + 1.056 flame = **324.018/340.000**; T1 140.842 + 562 = **141.404/142.000**. Kiosk vẫn 616/88 tris, 4 call. Không đổi pin hoặc cap.
- T0/1: nền khe tối hơn, cạnh song có viền xám rộng đủ đọc ở mip nhỏ; đồng/nét sáng tăng value và có viền trung tính. Dùng đúng atlas, UV, bốn quad và mask đen trong emissiveMap đã có. T2/3 giữ màu sắt/đồng cũ. Không đổi hình lá, góc mở, collider hoặc API.
- Hai đai chân trụ chính ở 0,37–0,41 và 0,58–0,66 m dừng tại mặt trụ rộng 0,80 m, bỏ đoạn đua 7–8 cm xuyên qua phía bản lề cổng bé. Chỉ chỉnh bề rộng phào sẵn có; không thêm/bớt mặt.
- Painter biển nằm trong `js/lm/thptnq_detail.js`, được atlas dùng qua `thptnq.js`. Reset tracking 0 px và đặt N cuối theo biên mực của tiền tố có Ề để bỏ advance thừa của font fallback. Ba dòng vẫn lấy qua content table và UiText; không số điện thoại, không tăng texture. Khe pixel Ề–N: **2→1 px ở W512, 4→2 px ở W1024**; tracking kế thừa 2 px cho kết quả mới giống hệt 0 px.
- Đá khóa chính: giữ **0,75 m** (3,45–4,20 m), dài hơn survey 0,42 m. Ở camera phố cao mắt 1,65 m, nó vẫn đọc như dải nối trắng mảnh giữa đỉnh vòm và gờ dưới biển. Rút xuống ≤0,55 m sẽ bỏ đoạn nối tối thiểu 0,20 m hoặc kéo đáy lên trên đỉnh vòm. Giữ nguyên vì giới hạn polish/hình học và các cao độ đã fit; không tuyên bố khớp chiều cao survey. Cả năm photo-fit point và các cao độ vòm/biển không đổi.

## Kiểm thử

- `node --test tests/nq/nqgate1.test.mjs`: 5/5 parent, mỗi TIER có 10 kiểm tra con; pixel check raster Canvas2D thật chạy headless qua GPU lease.
- `node --import ./tests/net/register.mjs --test tests/nq/nqgate1.test.mjs`: đang chốt kết quả.
- Cùng byte regression trên snapshot base ghim: đang chốt logs plain/preload. Không dùng lỗi import để chứng minh hồi quy.
- Atlas/campus vẫn 512×1536 hoặc 1024×3072; T0/1/2/3 vẫn 8.797 / 8.851 / 20.133 / 23.621 tris, 6 call. Không đổi trần 9k/25k campus hoặc 142k/340k LM.

## Evidence và regression selector

Đang hoàn tất đối chứng ảnh native, text gate và selector bắt buộc. Sẽ ghi nguyên dòng TEST_SELECT cùng phân loại base/env trước khi chốt.

## Test oracles updated

Không sửa oracle ngoài phạm vi. Kiểm tra ba dòng trong test cổng được giữ nguyên nội dung/màu, chỉ gộp hai lần vẽ UiText cùng baseline trước khi so sánh vì tên nay vẽ bằng tiền tố và N cuối.

## Incidental

Chưa có.

STATUS: NO-GO: đang chạy các gate cuối
