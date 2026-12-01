# G0bFFUFUFU — kiểm thử online và purity v2, 2026-11-05

Đã sửa test purity: toàn v2 **113/113**, server hooks **7/7**, không skip. Smoke online thật đã đạt **9/9 app qua launcher**, bao gồm `rep`, exit 0. Còn lượt nghiệm thu GPU thật vì hộp chỉ cung cấp SwiftShader.

Baseline Git trong hộp là `222216df8f8f1f6c60081812948a0037c7b88b7b` (bản sao phẳng có G0bFFUFU; mốc noibo được giao là `ad4f4771`). Chỉ sửa test, QA helper, KNOWLEDGE và báo cáo này. Giữ nguyên toàn bộ runtime `js/`, `server/src/`, asset, Activities, API Board v1 của cờ và phần câu cá/diều. Không cài phụ thuộc hoặc push.

`tests/v2/contracts.test.mjs` dùng Dirent để đi đệ quy từ `js/shared/v2/`, chỉ `readFileSync` trên tệp thường `.js/.mjs`. Regex cấm browser globals, fetch, storage, Node, đồng hồ/ngẫu nhiên live và kiểm frozen exports giữ nguyên. Mã trong `story/` nay được kiểm purity thay vì gây EISDIR; không bỏ qua thư mục con.

| Kiểm tra | Kết quả | Bằng chứng dưới `/work/evidence/g0bffufufu/` |
|---|---|---|
| v2 baseline | 112 đạt / 1 lỗi EISDIR / 0 skip, exit 1 | `v2_baseline.tap` |
| v2 sau sửa | 113/113, exit 0 | `v2_final.tap` |
| Server hooks | 7/7, exit 0 | `server_hooks.tap` |
| Online lần đầu | Nút vào phố bị dialog demo chặn, exit 1 | `online/boot_smoke.json`, `online.log` |
| Online lần hai | Phiên live + `openPhone('rep')` đạt; launcher bị hộp cài đặt dữ liệu che, exit 1 | `online_retry/boot_smoke.json`, `online_retry.log` |
| Online xác nhận CPU | 9/9 tile/màn chờ trong phiên live, `openPhone('rep')=true`, exit 0 | `online_final/boot_smoke.json`, `online_final.log`, `online_result.json` |
| Live diag online và solo | Hoàn tất, mỗi lượt exit 1 chỉ vì thiếu keep fixture có sẵn | `online_final/diag_online.txt`, `solo_final/diag_on.txt` |
| Solo xác nhận | 8/8 màn chờ, rep bị từ chối, photo đạt; exit 0 | `solo_final/boot_smoke.json`, `solo_final.log`, `solo_result.json` |
| GPU thật | Chưa chạy: không có thiết bị GPU trong hộp | `environment.json` |

Các lệnh từ gốc repo:

```sh
node --test tests/v2/*.test.mjs
node --test --test-concurrency=1 server/test/v2_g0b_hooks.test.js
node tools/qa/g0b_boot_smoke.mjs /work/repo /work/base /work/evidence/g0bffufufu/online_final online
node tools/qa/g0b_boot_smoke.mjs /work/repo /work/base /work/evidence/g0bffufufu/solo_final on
node --check tools/qa/g0b_boot_smoke.mjs
git diff --check
```

Chế độ `online` tự dựng dịch vụ dev loopback với toàn bộ FEATURES, transport `ws`, PGlite memory, cờ server v2 bật và CORS giới hạn ở origin QA. `bootTestServer` chọn cổng game/admin 0 rồi lấy cổng thực từ `app.ports`. Trình duyệt dùng `v2=1&server=<dịch-vụ-cục-bộ>`, chọn nhân vật, tạo guest dùng một lần qua form thật, khai nhóm tuổi thử nghiệm và xác nhận hộp mã khôi phục. Không chụp/ghi mã này, token, header hoặc body auth vào bằng chứng. DB và browser đóng khi xong.

Helper kiểm client `mode=online`, `conn=live`, đã attach/start và đối chiếu netId với session server `active`, có kết nối và CAPS.V2. Có chứng cứ HTTP POST `/v1/auth/guest` và `/v1/join` thành công. Kiểm trực tiếp `openPhone('rep')`, sau đó bấm launcher và tile thật của cả 9 app; mỗi màn phải phát đúng route và hiện “Sắp mở” / “Tính năng này sẽ mở sớm.” khi session vẫn live. Không mount app bằng context online giả. Chế độ solo `on` giữ kiểm chụp ảnh, kiểm 8 app chờ và yêu cầu `openPhone('rep')` bị từ chối; không giả lập app thứ 9.

Lượt online chốt ghi `__hp.tier=1`, `__hp.gpu="ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)"`. Cả 9 màn có session client live và server active, CAPS.V2 bật (caps 55). Không có pageerror, console error bất thường, request bất thường hoặc GLB mà lần tải cuối lỗi. Có 10 phản hồi 404 dự kiến, chỉ ở 9 module app được khai báo nhưng chưa triển khai (`rep` được mở thêm một lần để kiểm API); helper chỉ miễn đúng path thiếu và status 404. Ảnh tổng hợp 864×540 và ảnh `rep` 640×360 đã được xem trực tiếp, không trống:

![9 app qua launcher online thật](../../evidence/g0bffufufu/online_final/online-phone-all.png)

Lượt solo chốt cũng exit 0: 8 app có màn chờ, `soloRepRejected=true`; đúng một lần bấm shutter cho một `hp-photo-shot` và một `hp3d:photo-taken`. Blob/photoId khớp bản ghi đã nhận và PNG tải về; metadata đóng băng, đủ khóa và hữu hạn. Nhánh photo không bị bỏ qua trong solo `on`; phase `online` chỉ kiểm launcher. Live diag solo hoàn tất với cùng lỗi fixture duy nhất.

Lượt online đầu hết thời gian chờ click `#startBtn`: log Playwright xác định `dialog.demo-dialog[open]` chặn pointer. Lượt hai đã kết nối live, server nhận CAPS.V2 và `openPhone('rep')` trả true; click launcher bị hộp cài đặt dữ liệu `#demoFeedbackDialog` tự mở lần đầu che mất. Đã bổ sung đóng thông báo demo như `tools/qa/launch.mjs` và bấm đúng nút “Đóng” của hộp cài đặt dữ liệu. Vẫn dùng fill/click Playwright qua UI thật, không bật thu thập dữ liệu hoặc gửi góp ý. Giữ nguyên source, summary và log của cả hai lần thất bại; mỗi thư mục smoke lưu `smoke_source.mjs` của chính lượt đó.

`tools/diag.mjs` **thoát 1 do thiếu sẵn fixture `audit/herokit_keep_v1.json` trong HEAD**, không phải hồi quy. `diag_fixture_baseline.json` giữ nguyên thông báo từ `checkHerokit()`. Lượt online thực sự hoàn tất các assertion live về thực thể, nhiệm vụ, giao thông và JS trên chính trang game qua CDP, không sửa diag; `expectedFixtureOnly=true` và không có vấn đề khác. Smoke chấp nhận đúng lỗi fixture nhiều dòng đã biết, giữ exit code diag riêng là 1; không ghi gate diag là PASS hoặc tạo fixture để đổi kết quả.

Hộp có Node 24.21.0, Chromium 156.0.8078.73, asset lite và phụ thuộc server đã cài. Giới hạn cgroup là **6442450944 byte (6 GiB)**; không có `/dev/dri`, `/dev/nvidia0` hoặc `nvidia-smi`. Tổng 4 lần dựng thế giới trong 4 browser nối tiếp (2 online lỗi do dialog, 1 online đạt, 1 solo đạt), chỉ một Chromium mỗi lúc; ảnh gốc 640×360, service worker bị chặn. `memory_before.txt`/`memory_after.txt` không tăng OOM/OOM-kill. Các lượt hiện tại là kiểm chức năng trên CPU, không chứng nhận GPU hay hiệu năng. `/work/base` không có nên không chạy browser baseline riêng; lịch sử thất bại G0bFFUFU trong báo cáo cũ được giữ nguyên.

`test_results.json` ghi command/count/exit và hash log. `scope_proof.json` ghi baseline, candidate, danh sách tệp thay đổi, hash source smoke và xác nhận diff runtime/asset rỗng. Bằng chứng nằm ngoài Git trong `/work/evidence/g0bffufufu/`; bản báo cáo di động là `REPORT.md` ở đó.

Đã thêm `online --gpu` cho lượt còn lại trên máy có GPU thật và ít nhất 6 GiB RAM; cần đặt sẵn `PW_PATH`/`CHROME_PATH` phù hợp máy, phụ thuộc server và asset lite. Chế độ này lấy khóa qua `acquireGpu`/`gpuChromeArgs` của `tools/qa/gpulock.mjs` trước khi mở Chromium và giữ tới khi đóng browser, kể cả diag CDP. Nó kiểm cả giới hạn RAM/cgroup, ghi `__hp.tier` + `__hp.gpu`, và từ chối renderer phần mềm/không xác định. Lệnh bàn giao (thay các đường dẫn mẫu):

```sh
node tools/qa/gpulock.mjs run -- node tools/qa/g0b_boot_smoke.mjs . /path/to/optional-base /path/to/evidence/gpu online --gpu
```

Phải giữ `boot_smoke.json`, log, source và ảnh của lượt GPU, xác nhận `hardwareRequested=true`, RAM đủ, renderer thật, 9 route/màn chờ và session live. Lệnh này chưa được chạy trên GPU trong hộp; khóa GPU không tự cung cấp phần cứng.

## G0bFFUFUFUFU — kiểm tra điều kiện GPU trong hộp, 2026-11-05

Baseline lượt tiếp nối là `7597379f9247e2f341bf216b3c40ba7abc9d75e6` (`base`, bản sao riêng đã có G0bFFUFUFU và G20), trạng thái Git đầu lượt sạch. Lượt này chỉ cập nhật báo cáo và KNOWLEDGE; mã smoke và runtime giữ nguyên.

Hộp vẫn không được cấp GPU thật: không có `/dev/dri`, `/dev/nvidia0`, `/dev/nvidiactl` hoặc `nvidia-smi`. Có `card0` trong sysfs nhưng không có thiết bị render truy cập được trong container. Giới hạn RAM cgroup là **6442450944 byte (6 GiB)**, đủ điều kiện RAM. Node **24.21.0**, Chromium **156.0.8078.73**, phụ thuộc server và asset lite có sẵn.

Đã chạy probe WebGL2 trên trang trống, giữ khóa bằng chính `gpulock.mjs` và dùng các cờ Chromium của nhánh smoke `--gpu` trên Linux:

```sh
node tools/qa/gpulock.mjs run -- node /work/evidence/g0bffufufufu/renderer_probe.mjs
```

Renderer thực trả về là `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`, `hardwareAvailable=false`. Probe đóng browser khi xong; không tải thế giới. **Không chạy lượt smoke `online --gpu` trong hộp** vì không có GPU thật, theo nhánh bàn giao host của yêu cầu. Chưa có `hardwareRequested`, `__hp.tier` hoặc `__hp.gpu` của một lượt online GPU mới; các giá trị `__hp.tier=1` / `__hp.gpu=SwiftShader` ở phần trước là bằng chứng online CPU lịch sử. Probe renderer không thay thế phép đo các trường `__hp` trong game, không xác nhận lại 9 launcher hoặc phiên online.

| Kiểm tra trên baseline hiện tại | Kết quả | Bằng chứng dưới `/work/evidence/g0bffufufufu/` |
|---|---|---|
| `node --test tests/v2/*.test.mjs` | **147/147**, exit 0; không fail/skip/cancelled/TODO | `v2.log`, `test_results.json` |
| `node --test --test-concurrency=1 server/test/v2_g0b_hooks.test.js` | **7/7**, exit 0; không fail/skip/cancelled/TODO | `server_hooks.log`, `test_results.json` |
| Điều kiện GPU/RAM | RAM đủ; renderer vẫn là SwiftShader | `environment.json`, `renderer_probe.json`, `renderer_probe.log` |

Mốc 113 ca trong yêu cầu thuộc lượt trước; baseline hiện tại đã có thêm **34 ca G20**, nên toàn bộ glob nay có 147 ca. Không sửa hoặc loại test để khớp số cũ. Hai tiến trình Node đều exit 0; bộ tổng hợp bằng chứng ban đầu đọc nhầm định dạng mặc định `spec` thành TAP, đã sửa bộ đọc ngoài repo và lấy lại số đếm từ chính log gốc, không chạy lại hoặc thay nội dung log.

**Bàn giao host:** chạy lệnh `online --gpu` ở trên trên máy có GPU thật và giới hạn RAM ít nhất 6 GiB, với `PW_PATH`, `CHROME_PATH`, phụ thuộc server và asset lite phù hợp. Giữ log, source smoke, `boot_smoke.json` và ảnh; chỉ đổi STATUS khi lượt này exit 0, `hardwareRequested=true`, renderer phần cứng, có `__hp.tier` + `__hp.gpu` thực, đủ 9 route qua launcher trong phiên online live và `openPhone('rep')=true`. Không suy hiệu năng GPU từ probe hộp.

Bằng chứng mới được lưu riêng tại `/work/evidence/g0bffufufufu/`, gồm môi trường, source probe, log thô, số đếm/hash, bản báo cáo trước/sau và chứng cứ phạm vi thay đổi; không phụ thuộc thư mục bằng chứng lịch sử của lượt trước.

STATUS: PARTIAL — hộp chỉ có SwiftShader; lượt online GPU thật chuyển cho host. Kiểm thử hiện tại: v2 147/147, server hooks 7/7.
