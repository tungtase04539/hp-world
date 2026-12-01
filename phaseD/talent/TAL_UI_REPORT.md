# TAL-UI — báo cáo triển khai

BASE tonghop `5f4ac3b5`; worktree riêng `C:/Users/Admin/hp-world-work/phaseD/d-tal-ui`, nhánh d-tal-ui. Một commit, không push/phát hành/deploy/DB production. SHA chính xác được điền ở bản bàn giao ngoài worktree sau commit: `C:/Users/Admin/hp-world-work/phaseD/talent/TAL_UI_REPORT.md`; bản trong commit tra bằng `git rev-parse d-tal-ui`.

## Kết quả

Export đúng API: registerTalentPhone, renderTalentProfile, renderRoleBadge, destroy. App talents/order65/solo:true; cây8 nhánh×5 tầng, ordered list cho bàn phím/đọc màn hình, ArrowUp/Down/Home/End và Enter, panel hiệu ứng VI/EN. Không ghi điểm khi xem trước. Pending chỉ áp ACK hợp lệ cùng reqId; 503/mất mạng/phản hồi hỏng giữ UUID và body;409 tải lại; đổi tài khoản không replay; unmount bỏ ACK đến trễ.

Màn đổi cây hiện30.000đ,168giờ, thời điểm UTC+7, xác nhận cảnh báo quán2 và phân bổ mới. Không giả ACK khi thiếu adapter. Profile chỉ render dữ liệu công khai và danh hiệu; icon theo primaryRole/showRoleIcon từ server. Bản solo0 điểm mặc định, bài thử20 điểm chủ động, save riêng hp3d.talents.solo.v1 và không gọi mạng. Không nhập dữ liệu online vào solo, không tạo tiền/Hội/rank giả.

## Tệp

- js/talent/ui/{index,model,strings,effects}.js: UI, trạng thái/intent/local save và chữ talent.ui.*.
- css/talent.css; assets/talent/{8 vai,talents}.svg và PROVENANCE.md: CSS scoped, chín SVG tự vẽ.
- tests/talent/ui/model.test.mjs; tools/qa/tal_ui{.html,.sh,_browser.mjs,_game.mjs,_server.py}: unit/contract và browser/game harness.
- phaseD/talent/impl/UI/{manifest.json,INTEGRATION.md,catalog.fixture.json,fixtures.mjs,QUICK_REVIEW.md}: manifest và fixture40 nút, mốc0/20/thiếu gate/1 điểm/readyrespec.
- docs/knowledge/10/TAL_UI.md: nhật ký§10 riêng. Không sửa KNOWLEDGE.md gốc hoặc tệp gói khác.

## Kiểm chứng

- `node --check` cả8 tệp JS/MJS mới; `bash -n tools/qa/tal_ui.sh`; `git diff --check`: đạt.
- `node --test tests/talent/ui/*.test.mjs`: 7/7 pass. Có kiểm namespace solo, ghi lỗi không ACK, catalog40 nút/gate, không mutate preview, UUID và tier1 mở qua truyện.
- `node --test tests/pages/*.test.mjs tests/wave7*.test.mjs`:80 bài,79 pass/1 skip/0 fail.
- `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/*.test.mjs`:439 bài,436 pass/1 skip/2 fail. Nametags đo heap không ổn định khi chạy toàn bộ; chạy riêng `tests/net/nametags.test.mjs`:7/7 pass. D16 congestion còn40 xe không tiến1m quá150giây; không sửa giao thông ngoài quyền ghi UI. Đây là gate đỏ hồi quy đã có trong KNOWLEDGE, không tuyên bố net xanh.
- Browser qua gpulock/sh riêng:25 kiểm UI pass, errors=[]; ACK trễ/503/409/offline/malformed ACK/account_changed, respec,12 mount/unmount, public privacy, solo, VI/EN,125%,52px, bàn phím, reduced-motion/forced-colors. Lần đầu bắt lỗi thông báo409 không render, đã sửa và kiểm lại đạt. Kiểm mắt ảnh phát hiện font inherit làm rơi Times, đã đổi scoped CSS sang biến font UI kit và chụp lại đạt.
- CPU đọc module A/B thật ở worktree đang làm: validateCatalog40 và tier1=available, không nhập fixture vào sản phẩm.
- `cd server; npm test`:760 bài,756 pass/3 skip/1 fail, duy nhất SO-9 (owner script thiếu giữ cửa sổ PowerShell), đúng ngoại lệ được giao. Không sửa ops script ngoài quyền UI. Log server.log ngoài Git.
- App được đăng ký động vào phone trong thế giới solo thật lite/full, thiếu adapter trả service_unavailable,0 lỗi JS; __hp.tier=1/3, __hp.gpu=AMD Radeon890M/ANGLE D3D11. Không dùng catalog fixture cho hai ảnh thế giới và không chứng nhận hiệu năng. Server QA đọc blob horizon PNG/bin.gz tại ASSETS_SHA ghim, không ghi asset hay đổi tệp legacy. Lần kiểm cuối không có HTTP404 trong log tài nguyên.

Ảnh và tờ xem nhanh ngoài Git: `C:/Users/Admin/hp-world-work/phaseD/talent/ui-evidence/quick_review.html`; bảng mô tả `phaseD/talent/impl/UI/QUICK_REVIEW.md`. Không commit ảnh/log nặng. Manifest và tài liệu đã chép ra `phaseD/talent/impl/UI/` của thư mục bàn giao cho CORE.

## Gate và giới hạn

Gate tích hợp **đỏ**: CORE chưa có commit ghép sẵn để nghiệm thu UI online, profile/remote và choose_branch qua trial thật. Đã công bố manifest sớm và cập nhật bàn giao ngay khi chữ ký ổn định; không sửa legacy. Đọc trạng thái CORE thấy đã bắt đầu nối phone/soloCatalog, nhưng chưa dùng làm chứng nhận. Cần coordinator ghép commit UI, CORE cùng A/B/STORY rồi kiểm thật trên worktree ghép; không thay việc này bằng fixture.

Gate hồi quy **đỏ**: D16 congestion trong bộ net. Nametags chỉ đỏ toàn bộ, kiểm riêng xanh; ghi đầy đủ log ngoài Git. SO-9 là ngoại lệ đã biết, không được gộp vào tuyên bố toàn bộ server xanh.

Không đo hiệu năng phố bằng fixture. Cỡ44/52px, chữ125%, reduced-motion/forced-colors được kiểm ở harness; chưa có kiểm người dùng trình đọc màn hình thật. Public profile chưa có branchName khi chưa đỉnh: đã ghi đề xuất tương thích và repro vào INTEGRATION.md; không tự sửa API đóng băng. Nội dung hiệu ứng gốc→mới là bản hiển thị talent-1; baseline động nấu/reel nhận qua describeEffect hoặc hiển thị phần trăm, không bịa baseline. Thời gian chờ respec lấy serverNow ở snapshot; người chơi bấm Tải lại tiến độ khi đến hẹn, không poll theo frame. Unsupported local respec/choose báo service_unavailable; solo chỉ tập, không giả kinh tế server.

Thời gian/chi phí: mốc tệp mã đầu tiên 2026-10-25 18:07:51 UTC đến chốt báo cáo 2026-10-25 18:41:28 UTC, 33.6 phút lịch đo được, gồm chờ khóa iGPU và hồi quy toàn repo; không có timesheet cho phần đọc trước mốc này. Không gọi API tạo ảnh hay dịch vụ trả phí ngoài lượt model được giao; không có số liệu hóa đơn để quy đổi chi phí thực.
