# SENS1F — vòng sửa hình ảnh SENS1

Đầu vào: `rv/SENS1` (= `box/SENS1`), được đóng thành snapshot hộp `90866b2170dd630520e1363dad17e964991b2124`. Nền noibo của SENS1 là `1f5aa89622d1b69498c1d6780237a238d413cc44` (đối chiếu báo cáo LMAUDIT1 đính kèm); đã sửa đầu `docs/SENS1_REPORT.md`, giữ các SHA/lệnh lịch sử của hộp để truy vết. Hộp không có các Git ancestor noibo. Không push.

| Phát hiện | Sửa trong vòng này |
|---|---|
| Khối giống nhà kho tạm | Canvas nguyên bản vẽ biến thiên vữa, lưới cửa theo nhịp 3,4 m và số tầng, khung kính/băng tầng; hình học thêm chân đế, cornice, mái lùi có parapet/coping, sân bê tông, hai cây trong bồn và tường cao 2,55 m có nắp. TIER 0–3 chỉ thay độ phân giải, độ chia tán cây và bậu cửa; vị trí/collider xác định. |
| Vòng tường I036 giao nhau | Phụ khu đông nam đổi từ `(-587,-765),36×32` sang `(-595,-758),18×22`, giữ yaw `-0.7854`. Khoảng tách SAT với khu chính, tính cả nắp tường, 4,678 m. Phụ khu `(-487,-514)` giữ nguyên, không giao vòng khác. Toàn bộ 12 vòng/66 cặp đều tách; cặp gần nhất I061/I072 vẫn có 0,236 m giữa nắp. |
| I061 tối và biển nhỏ | Mask phát sáng riêng cho kính; vật liệu kính và biển đăng ký `world.signMats`, cập nhật theo đồng hồ ngày/đêm hiện có. Biển rộng 80% khối (10,912/13,64 m), cao 1,4 m; chữ `#f7f5ed` trên nền `#19272d`, tương phản sRGB nguồn 14,0486:1. Trên ảnh render 640×360: ngày 4,9102:1, đêm 11,9843:1 (898 pixel lõi chữ/5.281 pixel nền, trung vị độ chói mỗi nhóm, không tính rìa khử răng cưa). |
| Bồn nước cắt cổng I061 | Nguồn là danh sách `FOUNT` trong world, seed `(525.1,-448.2)`. Lọc `generalizedAt(x,z,2.2)` ở vị trí cuối sau `clrNudge`, trước tạo mesh/collider; ảnh cùng camera xác nhận bồn không còn trước cổng. |

Khi thu phụ khu, giữ envelope xoá nguồn cũ trong mask riêng, không dựng vòng tường từ mask. So footprint nguồn: SENS1 72, SENS1F 72, danh sách khớp hoàn toàn, không hồi sinh ba footprint trong dải bỏ trống. Pin `tests/fixtures/SENS1_preservation.json` nguyên byte; 44 tệp và hai đoạn builder cảng đều khớp SHA-256. I012/I088 và P011/P055/P061 giữ nguyên. Băm thêm 78 tệp phone/act3d/hobby/shared xác nhận Activities tabs, chess Board host API v1 và phân tách fishing/kite nguyên byte. Từ biển chỉ có NHÀ KHÁCH / TRỤ SỞ CƠ QUAN / CÂY XĂNG. Không thêm cờ, huy hiệu, chòi gác, tên đơn vị, tài sản tải ngoài hoặc dependency.

Ảnh: [contact sheet](SENS1_out/contact-sheet.png), [camera SENS1F](SENS1_out/SENS1F-cameras.json), [kết quả SENS1F](SENS1_out/SENS1F-summary.json). Giữ toàn bộ ảnh/camera SENS1 cũ; ảnh mới có tiền tố `SENS1F-before-`/`SENS1F-after-`. Tám cặp có sai lệch vị trí/quaternion bằng 0; 0 lỗi JS/console/HTTP và diag rỗng ở cả hai lượt. Tám cặp gồm ba camera I036 cũ (chính, side, quay), I061 ngày/đêm, I062, I063 và một góc cao bổ sung cho hai vòng tường. Baseline phục vụ đúng ba module runtime từ snapshot gốc qua HTTP overlay; mọi module khác cùng bản. Chromium 156, SwiftShader, TIER 1, quality lite, 640×360, DPR 1, service workers block; 10:00/21:00 đóng băng. HUD được ẩn bằng CSS giống nhau lúc chụp, không chỉnh pixel cảnh. Xe/người có thể khác trạng thái; cây, dây điện và nhà lân cận vẫn che một phần camera cũ. Camera I036-side nay nhìn qua khoảng trống của phụ khu thu nhỏ; dùng thêm góc cao để đánh giá cả nhà/sân/vòng tường. Cờ phố có sẵn ngoài builder ở góc quay giữ nguyên từ SENS1; không tạo cờ trong compound.

Đã chạy `/opt/box/game-shot.mjs` trước: vào game, 0 lỗi JS/console/request JS/GLB, 0 GLB lỗi cuối. Probe chụp nhiều camera dùng cùng cách vào game, ghi diag và request. Baseline có một request N1_Nam bị hủy (`ERR_ABORTED`), lần tải cuối thành công; candidate không có request hỏng và cả hai lượt có 0 GLB lỗi cuối. Ảnh chỉ kiểm chức năng/hình ảnh, không kết luận FPS/thời gian khung hoặc hiệu năng GPU. Các lần thử nội bộ giữ ở `/work/evidence/SENS1F/first-candidate/`, `second-candidate/`; không dùng ảnh lần thử thay kết quả cuối.

Kiểm chứng đã có:

- `node --test tests/sensitive_sites.test.mjs`: 9/9, 0 skip/todo; chạy với `--import ./tests/net/register.mjs` cũng 9/9. Giữ sáu guard SENS1, mở rộng build xác định cho TIER 0–3; thêm SAT, biển/mask đêm và bồn nước. Ba test mới đều trượt trên runtime SENS1 gốc (0/3).
- `node tools/waterbfs.mjs`: 5/5 đích tới được.
- Bài cache Chromium thật của bộ chọn đã qua module-worker và mở/reload thế giới ở T1/T3: không worker timeout, không lỗi cache/upload. Đây là chức năng, không phải số đo hiệu năng.
- Dữ liệu thô: `ring-sat.json`, `preservation.json`, `footprint-comparison.json`, `source-contrast.json`, `rendered-contrast.json`, log test và script chụp tại `/work/evidence/SENS1F/`.

Đối chiếu lỗi nền bằng `baseRerun` của công cụ nghiệm thu trên snapshot `90866b2` (cùng runner/môi trường): cả năm tệp dưới đây đều trượt ở base và candidate, không sửa ngoài phạm vi.

| Tệp test | Lỗi có sẵn |
|---|---|
| `e10_hermetic_census` | `tests/npc5/nk1b.test.mjs` có host path chưa khai hợp đồng môi trường. |
| `e3b_buildings` | Thiếu `audit/herokit_keep_v1.json`. |
| `gfx_capture_gate` | Fixture camera base thiếu ma trận 16 phần tử. |
| `gfx_xb2a_provides` | Cạnh `ao_geometry.js → dialects.js` chưa có trong allowlist kit. |
| `gfx_xb5b8_contract` | Pin hash renderer snapshot cũ lệch. |

Bộ chọn đã hoàn tất với lệnh `node /work/attach/primer/test_select.mjs --base 90866b2170dd630520e1363dad17e964991b2124 --run`:

```text
TEST_SELECT pass=1766 fail=5 files=195 ms=2124880 skip=25
```

195/1.239 tệp được chọn; không chạy toàn suite. Năm tệp lỗi đều trượt trên base như bảng trên, 0 lỗi mới. Các skip là điều kiện môi trường/đầu vào của bài có sẵn; không thêm skip/todo. Chín guard SENS1/SENS1F cũng đạt khi chạy trong bộ chọn. `test-select.log`, `tests-summary.json`, kết quả base `base-quick.json`/`base-static.json` giữ ngoài repo.

Lượt bàn giao cũ trên `dec3cb2` dùng `accept_check --no-tests`: chỉ đạt kiểm tra cấu trúc, có cảnh báo `tests_skipped`; chưa phải nghiệm thu đầy đủ. Giữ nguyên log `accept-check.json/.log` để truy vết. Sau bàn giao, hộp chạy đầy đủ và trả `ACCEPT_FAIL tests_timeout` sau 2.069.928 ms (ngưỡng công bố 2.070 giây), khi đã sang nhóm server; log gốc tại `/work/evidence/accept/round1.txt`. Lượt này chưa có tổng kết test nên không được tính là đạt.

Lượt khắc phục nghiệm thu chạy trên commit sạch `d494882` bằng `node /work/attach/primer/accept_check.mjs --tag SENS1F --tests-timeout-sec 5400 --out /work/evidence/SENS1F/accept-full.json`, kết thúc 05:56 UTC ngày 10/11/2026. Dùng tùy chọn thời hạn có sẵn vì lượt bộ chọn độc lập cần 2.124.880 ms; giữ nguyên bộ chọn, test, runtime và bước chạy lại lỗi trên base. Đối chiếu manifest xác nhận từ bàn giao cũ chỉ báo cáo thay đổi. Không dùng `--no-tests`.

```text
TEST_SELECT pass=1766 fail=5 files=195 ms=2141573 skip=25
ACCEPT_SUMMARY ok=1 status=GO fails=-
ACCEPT_WARN tests_preexisting: 5 tệp hỏng CẢ Ở BASE
```

Kết quả đầy đủ `accept-full.json/.log`: 0 lỗi mới, 5 lỗi có sẵn đều được công cụ tự chạy lại và xác nhận FAIL trên base (không timeout/unknown), 0 skip/todo mới, 0 tệp chưa commit. `test-select-full.log` ghi mốc nhóm và dòng tổng kết; log test chi tiết của lượt độc lập trước vẫn giữ ở `test-select.log`. Lượt đạt này dùng thời hạn 5.400 giây; không chứng minh ngưỡng mặc định của hộp đủ thời gian.

Kiểm tra lại lệnh mặc định trên commit sạch `eb64bf8`: `node /work/attach/primer/accept_check.mjs --tag SENS1F --out /work/evidence/SENS1F/accept-default.json`. Lượt này không thêm tùy chọn thời hạn hoặc preload. Kết thúc 06:31 UTC ngày 10/11/2026 với `ACCEPT_SUMMARY ok=0 status=GO fails=tests_timeout`: bộ chọn bị giết sau 2.099.935 ms (ngưỡng 2.100 giây), đang ở nhóm server; không có tổng kết pass/fail đầy đủ. JSON/log giữ tại `accept-default.json/.log`, đầu vào tại `accept-default-inputs.json`. Đây là lần timeout tái hiện, không phải một lượt đạt.

Chốt PARTIAL vì hạn mặc định vẫn chưa đủ cho 195 tệp được chọn trong hộp. Không có căn cứ sửa thêm art/runtime SENS1F để bảo đảm thời hạn đó; không sửa bộ chọn, cắt test, đổi concurrency, thêm skip/todo hoặc sửa năm lỗi nền. Các sửa hình ảnh, 9/9 guard, tám cặp ảnh, tương phản và pin bảo toàn vẫn giữ nguyên. Muốn xác nhận lại toàn bộ bằng công cụ có thể dùng chính lệnh có `--tests-timeout-sec 5400` đã đạt ở trên; đây là yêu cầu thời gian kiểm tra, không phải kết luận hiệu năng game.

Sau commit báo cáo PARTIAL, chạy lại `accept_check --tag SENS1F` để kiểm tra trạng thái bàn giao: `ACCEPT_SUMMARY ok=1 status=PARTIAL fails=-`, `tests=null`. Theo thiết kế công cụ, trạng thái PARTIAL không chạy các gate dành cho GO; kết quả này chỉ xác nhận báo cáo hợp lệ, không xóa hai lần timeout hoặc thay thế lượt nghiệm thu đầy đủ. Kết quả cuối được lưu riêng tại `/work/evidence/SENS1F/accept-partial.json/.log`.

STATUS: PARTIAL: sửa hình ảnh và 9/9 guard hoàn tất; nghiệm thu đầy đủ với hạn 5.400 giây đạt (1.766 pass, 5 lỗi nền, 0 lỗi mới), nhưng nghiệm thu mặc định vẫn timeout ở 2.100 giây.
