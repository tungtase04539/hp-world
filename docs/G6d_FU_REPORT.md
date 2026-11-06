# G6dFU — đánh bóng G6d, 06/11/2026

Đã thêm test hồi quy cho thao tác sửa sai bước, sửa tương phản nút vô hiệu và khoảng trống của hai màn chơi. Giữ nguyên hợp đồng xuất và scorer đã gộp. Kiểm chức năng đạt; xác nhận trên GPU thật còn mở vì hộp chỉ có SwiftShader.

Base của lượt: `1c9decc` (`base`, bản sao noibo một commit). Primer `/work/attach/primer/PROJECT_PRIMER.md` được đọc đầu tiên; SHA noibo ghi trong primer là nguồn tham chiếu, không phải Git ancestor của hộp. Bằng chứng ngoài repo: `/work/evidence/g6dfu/`. Chỉ đổi `js/jobs4/service/mechanic.js`, hai `css/v2/service_*.css`, `tests/v2/g6d_mechanic.test.mjs` và báo cáo này. Ghi kiến thức vào báo cáo trong allowlist; không sửa `KNOWLEDGE.md` ngoài phạm vi.

## Kết quả theo yêu cầu

1. **Test hồi quy:** thêm đúng một test có 15 trường hợp, gồm `remove/patch/pump/replace/assemble` khi đang `diagnose/torque/test_engine`. Dùng bộ phận đã biết chưa thực hiện operation đó, cue và reaction hợp lệ; kiểm bước không tiến, `failedOrder=true`, rồi hoàn tất chuỗi và kiểm `order=soft_fail`, diagnose/torque vẫn perfect, replay G0 hợp lệ. Scorer không đổi. Test tổng hợp cũ chỉ kiểm không có `invalid_chain` vẫn được giữ; test mới kiểm hành vi đầy đủ. Loader chỉ dùng trong evidence mô phỏng lại nhánh `invalid_chain`: test mới thất bại đúng `remove during diagnose`, exit 1; mã hiện tại đạt.

2. **Bảng đo PC:** giữ `top:296px` sẵn có ở cả hai CSS. Chromium 156.0.8078.73 chạy qua `gpulock`, tại 1280×720, ngày/đêm, hai bảng đo không đè ô “Ước tính”: diện tích giao 0, khoảng cách dọc 166px. Có ảnh `layout/{mechanic,market}-pc-{day,night}.png`. Đây là sân G6 với kit double, không phải bằng chứng G2/G14 tích hợp thật hoặc Chrome trên GPU phần cứng. Phần xác nhận phần cứng của mục này **chưa hoàn tất**.

3. **Nút vô hiệu:** CSS trong từng root dùng nền `--glass-solid`, chữ `--ink`, viền 2px nét đứt; không giảm alpha. `opacity:1` chỉ hủy `.75` của CSS chung nằm ngoài allowlist. Giữ native `disabled` và điều kiện cue. Đo chữ/nền của mọi nút vô hiệu đang hiện ở 10 trạng thái bố cục, gồm Chốt/Chào/Đề máy ngày/đêm: tương phản tối thiểu **14,156:1**, opacity 1, border dashed; ngưỡng 4,5:1 đạt. Màu ink theo theme nên ban đêm vẫn đọc rõ.

4. **Khoảng trống:** panel chợ PC bỏ neo đáy để co theo tab đang hiện; tab Bày giảm từ 400px xuống 320px, chỉ còn 15px từ nội dung cuối tới viền dưới. Tab Bán/Cân cũng đo 15px, không tràn panel. Sửa xe portrait có thẻ danh sách triệu chứng lấy nguyên từ task, bắt đầu y736; một triệu chứng kết thúc y798, hai triệu chứng y818 tại 390×844. Thẻ chỉ hiện trên phone portrait; vùng body cho cuộn khi điện thoại thấp hơn. Nút Dấu hiệu và phím S đóng/mở đồng thời hai cách trình bày, cập nhật `aria-expanded`; không tạo log chơi. Ảnh hai triệu chứng, mirror và reduced motion đã kiểm trong `layout/`.

5. **Mesh:** chưa thay. G14 hiện là UI kit (`js/ui/v2kit.js`), không phải kit mesh sân sửa xe/sạp chợ. Pack được cấp chỉ có thiết kế, dữ liệu và layout; chưa có descriptor/map asset ready cho các actor/prop dịch vụ. Kit công trình/chợ đường phố khác không phải bộ mesh theo scene port này. Giữ scene/assets ports và các placeholder như yêu cầu khi kit chưa có; không tạo/download art, thêm GLB hoặc giả kit đã tích hợp.

6. **FPS:** không đo. Hộp không có `/dev/dri`, renderer xác minh là `ANGLE ... SwiftShader Device (Subzero) ... SwiftShader driver`. Không lấy FPS CPU hoặc đếm cảnh làm GPU perf. Evidence giữ `__hp.tier=1`, `__hp.gpu='G6 QA placeholder scene / SwiftShader'`, `stageAdapter=true`; đây là adapter của sân, không phải tier tự phát hiện của game. T0–T3/T2M trong shooter tiếp tục chỉ là số đếm placeholder. Cần host có GPU thật để đo FPS kèm metadata `__hp` thật.

## Kiểm tra và bằng chứng

| Kiểm | Kết quả |
| --- | --- |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g6d_*.test.mjs` | Base 27/27, candidate 28/28; không fail/skip/TODO. `baseline-tests.tap`, `focused-final.tap` |
| `node --test tests/v2/g6d_mechanic.test.mjs` | 8/8; `mechanic-test.tap` |
| `node --loader /work/evidence/g6dfu/invalid-chain-loader.mjs --test --test-name-pattern='repair attempts during diagnose' tests/v2/g6d_mechanic.test.mjs` | Chủ động trả nhánh lỗi cũ: đúng 1 fail, exit 1; `invalid-chain-mutation.tap/.exit` |
| `node tools/qa/gpulock.mjs run -- node tools/qa/g6_shots.mjs --jobs mechanic,market --out /work/evidence/g6dfu/final-shots` | Cùng lệnh với out `baseline-shots` cho lượt nền; hai lượt nối tiếp, mỗi lượt một Chromium do `/opt/box/game-shot.mjs` sở hữu, đều exit 0/pass=true, 0 JS/request lỗi. Bàn phím/cảm ứng của cả hai nghề replay chất lượng 1,25; 9/67 event, ca 240.700ms, cleanup đạt; ba viewport, grayscale/reduced motion và targets đạt |
| `node tools/qa/gpulock.mjs run -- node /work/evidence/g6dfu/layout-review.mjs` | Exit 0, 10 kiểm tra, 6 ảnh; ngày/đêm, PC/portrait, ba tab chợ, triệu chứng/keyboard/mirror/reduced motion đạt. `layout/summary.json`, `layout-metrics.json`; không JS/HTTP lỗi |
| Hash/hợp đồng/phạm vi | `contract-sources.json`: hai plugin, customerMood, mountMarket và frame nguyên byte so base. Mount aliases, input/replay/dispose được test G6d kiểm. `git diff --check` đạt; không dependency/asset/đường dẫn ngoài allowlist |

Đã mở xem ảnh nền/candidate PC chợ, phone sửa xe và ảnh ngày/đêm của lượt đo; một lượt phone đầu chỉ có một triệu chứng, sau đó chạy seed 0 với hai triệu chứng và giữ cả hai bộ bằng chứng. `layout-one-symptom/` là lượt đầu; `layout/` là lượt cuối. Số đo thô, log input và môi trường được lưu dần, không chỉ kết luận trong báo cáo.

Không chạy lại full client/server, diag/tour hoặc đo world: shared scorer và đường boot/world không đổi; bộ G6d và hai browser probe kiểm phần thay đổi. Chưa khẳng định G2 payment/authority, G14 thật, world scene hoặc GPU perf. Host cần chụp lại sân hai nghề 1280×720 bằng Chrome phần cứng qua gpulock và kiểm renderer; chỉ đo FPS khi có `__hp.tier`/`__hp.gpu` thật, không dùng adapter của sân làm metadata game.

STATUS: PARTIAL — mã/test/UI chức năng hoàn tất; thiếu xác nhận PC trên GPU thật. Thay mesh chưa áp dụng vì chưa có kit; FPS phần cứng không khả dụng trong hộp.
