# STAIRCAM1 — tường kín và camera ô cầu thang Ngô Quyền

Base cố định: `74882c498dbdc5005706526fb12bd30f651561e1`; nhánh riêng `mac/STAIRCAM1`. Không push, deploy, release, production, Docker hoặc tác tử con. `HPW_NO_DEPLOY=1`; mọi GPU qua gpulock, ANGLE Metal. Báo cáo đang được cập nhật trong lúc chạy các cổng cuối.

## Cơ chế lỗi và phạm vi sửa

`main.js:updateCamera` bám điểm nhìn có trễ, tính trần qua `fp.ceilingAt`, hạ pitch bằng `headroomStep/cappedSin`, rồi gọi `fp.indoor.boom`. `footprints.js` dùng `cam_volumes.js`: các terrace là bản sàn mỏng, các mass là tường/trụ; mái `cover` cũng là trần, `under` cho phép hạ góc luồn dưới vòm khi còn khoảng trống. D7/D8 dựa vào trần hiên, tường parapet/spandrel và chính sách trụ mảnh có hysteresis; NQCAM3 chỉ dither các trụ được đánh dấu.

Camera cũ chỉ rút cần theo yaw hiện tại. Tia rộng lệch ±0,3 m gặp tường/bản thang/lan can gần điểm nhìn thì `nearBoom` có thể trả 0,25 m. `main.js:539` bật `cam.hid` khi cần dưới 0,6 m và chỉ hiện lại trên 0,72 m. Vì vậy tia nhìn hết bị che chưa đủ: nhân vật có thể bị chính camera tắt hiển thị. INTEG1 đã đo 1.347/7.296 tư thế bị ẩn dù tia nhìn xanh. Camera ở sát mặt sau/bên của hall, bên dưới vế thang trên hoặc sát lan can chiếu nghỉ S9 là các vị trí gây lỗi; thêm collider mà giữ nguyên hướng chỉ làm cần ngắn hơn.

WALLGAME đã nằm trong lịch sử base rồi bị rút; job này khôi phục đúng hai hunk runtime từ `0e29e30c2..mac/WALLGAME` bằng áp dụng ba chiều, không mang các ghim tổng cũ sang. Giữ tường bên/sau, chỉ chân tường và soffit/riser đã sửa; không đổi sàn đi, collider người chơi, mái, cửa hoặc nối hành lang. Camera dùng dữ liệu hall do `stairwell` khai báo cho mọi element `kind=stair` (hiện là S2/S8/S9), cùng các tam giác đã phát ra. Không thêm geometry render hoặc làm mờ tường.

Dữ liệu collider cũ không biểu diễn được đổi hướng orbit, nên thêm module camera tổng quát `js/cam_stairs.js`, không có tọa độ/tên trường cố định. Chỉ trong hall/approach và vùng chuyển tiếp hiên được khai báo, nó tìm một orbit nhìn rõ ngực/đầu, boom tối thiểu 1,1 m, tối đa 1,8 m; kiểm hai mặt tam giác và bốn góc near plane, giữ camera trong giới hạn. BVH được tạo lười và cache theo dữ liệu hall. Dự đoán hướng đi, giữ trạng thái góc/khoảng cách, làm mượt cao độ qua bậc và kiểm lại mọi điểm nội suy trước khi dùng. Vùng chuyển ra hiên chỉ kích hoạt sau khi đã ở hall; đi ngang hiên không chiếm camera. Không thay `cam.hid`, không ép avatar visible và không đổi yaw dùng cho input di chuyển.

`main.js` chỉ thay đúng một dòng để gọi nhánh có guard trước khi đặt camera; vẫn **1.798 dòng**. Các dòng còn lại giữ nguyên byte. Footprints thêm điểm nối tới module. Ngoài các vùng khai báo, đường xử lý cũ không thay đổi; 500 frame camera đã ghi từ pinned base ở phố/sân/D7/D8 giữ vị trí, quaternion, cur, hid và head giống từng giá trị trên cả T1/T3. HFF hiện 10/10, gồm hiên không co/nhả theo trụ và không bật camera qua mái; bước cao độ lớn nhất ở tuyến S9→L2 là 0,074 m trước lượt làm mượt cuối.

## Kiểm chứng mới

Mỗi tier: 14.784 tư thế, mỗi bậc/chiếu nghỉ/approach × ba vị trí ngang × 8 yaw × 4 pitch × lên/xuống. Đọc thân `updateCamera` production thật, kiểm `cam.hid`, khoảng cách tối thiểu, bounds độc lập từ mặt bằng, tia hai mặt trên tam giác toàn trường và near plane. Thêm replay 1.614 frame chuyển động ghi từ input thật của bản base và 500 frame ngoài hall. Cả T1/T3 đang xanh; regression mới đỏ trên pinned base trong plain và preload.

WALLGAME: 0 leaking rays ở cả ba hall trên cả hai tier; walking/positions/collision digest trùng pinned base sau khi bỏ duy nhất payload camera mới. Ghim của test WALLGAME được chuyển từ base lịch sử `0e29e30c2` sang base bắt buộc có NQLINK1, với phép đo base độc lập; không thay assertion hình học.

## Bằng chứng GPU đang hoàn thiện

Bản dist đầu `32e7771ff` đã đạt PC T3: S9 lên 0/270, xuống 0/276; S8 0/545; S2 0/534; sáu tuyến hoàn tất, 0 page errors. Đây là pilot trước khi bổ sung near-plane/camera smoothing cuối, không thay thế receipt nghiệm thu cuối. Base, bản cuối, ảnh 12 frame của từng flight, drum và frame-time nằm trong `/Users/macstudio/hp-world-work/jobs-out/STAIRCAM_SHARED/`.

## Delta cho integrator

| Tier | Base triangles | Sau | Delta | Draw calls | Player collision delta |
|---|---:|---:|---:|---:|---:|
| 1 | 8.898 | 9.018 | +120 | 6 → 6 | 0 |
| 3 | 23.708 | 24.080 | +372 | 6 → 6 | 0 |

Không ghim lại các shared totals mà đề bài cấm. Note gửi bằng file `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/STAIRCAM_NOTE.txt`. T1 vượt registry 9.000 đúng 18 tam giác sau khi base NQLINK1 đã dùng 51 tam giác; mọi cổng tổng sẽ được liệt kê riêng cho integrator, không giảm tường hay sửa tính năng khác để che số này.

## Kiểm thử và selector

Kế hoạch đầy đủ: `TEST_SELECT_INFO base=74882c498dbdc5005706526fb12bd30f651561e1 changed=9 selected=887/2212 full=no graph_ms=1723 parsed=6046 reparsed=6046`.

Theo lệnh cấm lượt selector rộng 53 phút, lượt `--run` được giới hạn vào regression mới bằng `--files`, vẫn truyền đúng pinned base và timeout 5.400 s. Ma trận trực tiếp bao gồm mọi test tham chiếu file đổi cùng các camera/collision suites bắt buộc, một file mỗi lần ở plain và preload. Không chạy full suite. Kết quả cuối và phân loại base/env sẽ được nối sau khi hoàn tất.

## Commits

- `32e7771ff` — khôi phục tường kín và giữ camera trong ô cầu thang.
- `bf63225e0` — làm mượt bậc thang, bảo vệ khung hình và kiểm chứng camera thật.

## NOT DONE

Đang chạy dist cuối trên hai tier, strips/drum, selector và ma trận trực tiếp. Chưa chứng nhận GO ở thời điểm ghi bản báo cáo này.

STATUS: NO-GO: đang hoàn tất bằng chứng và các cổng nghiệm thu
