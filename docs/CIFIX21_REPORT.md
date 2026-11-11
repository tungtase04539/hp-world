# CIFIX21 — hồi quy CI sau NXPc

Base kiểm tra: `023aeb6a2c0a731ae5e3b6cd0522a22e3e1fa750`, worktree ban đầu sạch; Node `v24.21.0`, hộp Linux. Đọc primer trước, đối chiếu `orig_spec.md`, `culprit.diff` và lỗi CI được đính kèm. Không dựng lại lịch sử noibo. Bằng chứng thô và script đối chứng: `/work/evidence/CIFIX21/`.

## Kết quả và nguyên nhân gốc

- `tests/net/roadprobe.test.mjs`: **đã xanh trên 023aeb6a2c0a731ae5e3b6cd0522a22e3e1fa750**, 12 đạt / 0 hỏng / 0 skip ngay lần tái hiện bằng đúng lệnh CI. Giữ nguyên mã, test và ngưỡng. Chẩn đoán lần đầu: build CPU 124,764 ms ≤ 150 ms; query 0,269981 µs và pothole 1,084911 µs ≤ 2 µs. Không suy đoán ai đã sửa hoặc quy lỗi CI trước đây cho môi trường. Diff thủ phạm chỉ đổi runtime `js/jobs4/food/hud.js`, không đổi roadprobe.
- `tests/v2/nx65_food_camera_ownership.test.mjs`: tái hiện 33 đạt / 1 hỏng / 0 skip, đúng tên và sai khác trong CI. Ca cũ yêu cầu work giữ nguyên khi host 1280×720 → 1280×740, không phát `window.resize`. Trước NXPc, gate chỉ so `work.w`: cả hai host có work.w=800, nên bỏ qua cập nhật chiều cao và giữ layout cũ. NXPc sửa đúng gate để so cả chiều cao; test NX65 vô tình ghim hành vi HUD bị stale. Đây là kỳ vọng test lỗi thời, thuộc ngoại lệ mục 3 của CIFIX21; không sửa runtime về lại lỗi cũ.

## Bằng chứng cho việc sửa test

Chỉ một test cũ được sửa, một ca bổ sung giữ nguyên mục đích camera của test cũ. Căn cứ đặc tả NXPc `/work/attach/CIFIX21-in/orig_spec.md`:

> Work 1, dòng 32: “change only host height ... fire NO window.resize, then update. Compare layout and positioned work/control DOM with foodLayout for new bounds.”
>
> Work 2, dòng 33: “compare width AND height (absolute delta >0.1) ... then call resize(bounds) only on difference.”
>
> Work 3, dòng 34: “Preserve D5 rectangles, handedness, mode thresholds...”
>
> A1, dòng 38: “fixed-width height-only resize ... portrait/landscape/pc boundaries derived from foodLayout”.

`foodLayout` tại `js/jobs4/food/hud.js:43` và `:52` giữ công thức đã được duyệt: PC dùng hình chữ nhật tham chiếu `[220,130,800,450]`, nhân `sx=width/1280`, `sy=height/720`. Vì vậy tại host 1280×740, `sy=740/720`; giữ nguyên số pixel cũ là trái yêu cầu tính layout theo bounds mới.

| Giá trị ở host 1280×740 | Kỳ vọng cũ sau update | Kỳ vọng đúng sau NXPc |
| --- | --- | --- |
| work.x / work.w | 220 / 800 | 220 / 800 |
| work.y | 130 | 133,6111111111111 |
| work.h | 450 | 462,49999999999994 (462,5 theo số thực) |
| camera.view.height | 740 | 740 |
| camera.view.fullHeight / offsetY | chưa kiểm | work.h / −work.y mới |
| Camera sau transition | chưa kiểm | position và fov từ stationCamera với aspect 800/work.h mới |

Việc thay kỳ vọng được chứng minh thêm bằng hai đối chứng độc lập trong bộ nhớ, không sửa file runtime trong repo:

1. Khôi phục đúng gate chỉ so work.w lấy từ `culprit.diff`: test sửa mới trượt tại assertion layout với work.y=130 và work.h=450, 34 đạt / 1 hỏng / 0 skip, exit 1. Điều này chứng minh test bắt lại lỗi mà NXPc phải sửa.
2. Bỏ riêng điều kiện `fitKey.height!==b.height` của camera: ca bổ sung trượt vì `setViewOffset` được gọi 0 lần thay vì 1, 34 đạt / 1 hỏng / 0 skip, exit 1. Điều này chứng minh vẫn bảo vệ được refit khi hình chữ nhật work không đổi.

Preload đối chứng là `/work/evidence/CIFIX21/mutation-preload.mjs`; hai log có marker xác nhận runtime đích đã được thay trong bộ nhớ và assertion nghiệp vụ đã thực sự chạy. Đây không phải lỗi import hay dependency.

## Thay đổi cụ thể

- `tests/v2/nx65_food_camera_ownership.test.mjs:7`: import planner `foodLayout` hiện hữu để đối chiếu với bounds mới theo đặc tả.
- `tests/v2/nx65_food_camera_ownership.test.mjs:189`: thay kỳ vọng stale bằng so toàn bộ layout, buộc work thay đổi, kiểm toàn bộ view offset và đúng một lần refit, rồi kiểm position/fov sau transition 300 ms. Không phát sự kiện resize.
- `tests/v2/nx65_food_camera_ownership.test.mjs:202`: giữ trường hợp bounds đổi nhưng work không đổi bằng chiều cao 720→720,0625 px, dưới dung sai 0,1 px sẵn có của NXPc. Layout phải giữ nguyên identity và giá trị; camera vẫn phải nhận chính xác chiều cao render mới, refit đúng một lần và không refit lại qua 10 update ổn định. Không thêm hay nới dung sai assertion.
- `KNOWLEDGE.md:2353`: ghi nguyên nhân và bẫy phân biệt dung sai layout với bounds chính xác của camera.

Runtime HUD/camera, roadprobe, test roadprobe và JSON layout đều khớp từng byte với base; SHA-256 đối chiếu trong `preserved-sources.json`. 33 ca NX65 còn lại giữ nguyên; không xoá/skip/todo, không đổi ngưỡng và không sửa test nào khác. Không đổi asset/ASSETS_SHA, tools/ai, dependencies hay file bị cấm; không push/deploy.

## Lệnh và kết quả trước/sau

Chạy từ gốc repo; mỗi tệp CI chỉ định được chạy riêng đúng lệnh. Cột kết quả là **đạt / hỏng / skip**.

| Lệnh | Trước | Sau | Exit trước → sau |
| --- | --- | --- | --- |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/roadprobe.test.mjs` | 12 / 0 / 0 | 12 / 0 / 0 | 0 → 0 |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx65_food_camera_ownership.test.mjs` | 33 / 1 / 0 | 35 / 0 / 0 | 1 → 0 |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx66_food_host_resize.test.mjs` | 15 / 0 / 0 | 15 / 0 / 0 | 0 → 0 |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g4b_hud.test.mjs tests/v2/g4f_stage.test.mjs` | 11 / 0 / 0 | 11 / 0 / 0 | 0 → 0 |

Tổng kiểm tra trong phạm vi: trước 71 đạt / 1 hỏng / 0 skip; sau 73 đạt / 0 hỏng / 0 skip. NX65 tăng một ca vì tách rõ hai hợp đồng resize. Raw: `roadprobe-{before,after}.tap`, `nx65-{before,after}.tap`, `nx66-{before,after}.tap`, `food-focused-{before,after}.tap`.

Lệnh hai đối chứng (mỗi lần chạy cả file NX65; cùng test đã sửa, chỉ đổi runtime trong bộ nhớ):

```sh
CIFIX21_MUTATION=width-only-hud node --import ./tests/net/register.mjs --import /work/evidence/CIFIX21/mutation-preload.mjs --test --test-concurrency=1 tests/v2/nx65_food_camera_ownership.test.mjs
CIFIX21_MUTATION=ignore-root-height node --import ./tests/net/register.mjs --import /work/evidence/CIFIX21/mutation-preload.mjs --test --test-concurrency=1 tests/v2/nx65_food_camera_ownership.test.mjs
```

Raw tương ứng: `mutation-width-only-hud.tap`, `mutation-ignore-root-height.tap`; mỗi lần exit 1 như dự kiến. Các kiểm tra đối chứng không cộng vào số pass/fail sản phẩm ở bảng trên.

Theo ưu tiên phạm vi của CIFIX21, chỉ chạy hai tệp được giao và test khu vực food HUD/stage, không chạy cả bộ. Có xem JSON từ `node /work/attach/primer/test_select.mjs --base 023aeb6a2c0a731ae5e3b6cd0522a22e3e1fa750 --json`: lần chỉ đổi test chọn 29/1387 tệp; sau thêm KNOWLEDGE và báo cáo chọn 33/1387 tệp, cả hai `full=false`. Phần lớn là scanner/release/AI ngoài khu vực này. Không chạy `--run` vì vượt danh sách test nhiệm vụ cho phép, nên không có dòng `TEST_SELECT pass=…` và không coi JSON là kết quả test. `selected-initial.json` và `selected-final.json` giữ danh sách thực tế.

Kiểm tra bàn giao sau commit dùng `node /work/attach/primer/accept_check.mjs --tag CIFIX21 --spec /in/task.md --report docs/CIFIX21_REPORT.md --no-tests --out /work/evidence/CIFIX21/accept-check.json`, để kiểm report/commit/phạm vi mà không chạy lặp bộ test ngoài phạm vi. CI noibo chịu trách nhiệm chạy đầy đủ sau gộp. Không cần browser/GPU vì chỉ sửa test và tài liệu; không đưa ra chứng nhận hiệu năng.

STATUS: GO
