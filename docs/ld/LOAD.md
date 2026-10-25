# LD-LOAD — 25/10/2026

BASE cố định: `4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481` (`tonghop` lúc nhận việc). Nhánh `ld-load`, worktree `C:/Users/Admin/hp-world-work/phaseD/ld/wt-load`. Không theo nhánh tonghop đang thay đổi.

## Hành vi

- Trước: vòng preload desktop 950 m; mobile quyết định pool; hint có thể tải xa hơn vòng preload, rồi bị fetch lại khi streaming.
- Sau: vòng preload 320 m, data 220 m; giữ `def.preload`, Nhà hát/Lê Chân trong hint bắt buộc, lọc IP_REMOVED/lmReplaced như cũ. Dùng nguyên streaming/radius/place/collider của world. Pool theo LITE/TIER; không suy chất lượng từ cảm ứng.
- Hint được chuyển vào registry kể cả khi model chưa preload. Request cùng URL đang chạy dùng chung promise; lỗi được xoá khỏi bảng để retry gửi request mới. Không giữ thêm cache GLB đã parse.
- Worker và fallback abort khi không có tiến triển trong 60 s; đọc response bằng reader và đặt lại timer khi nhận chunk có dữ liệu, nên GLB lớn trên mạng chậm vẫn hoàn tất dù tổng thời gian vượt 60 s. Worker chết giải phóng pending và retry qua fetch chính. Giữ giới hạn 3 lượt/bản và backoff 2/8 s; lite lỗi chuyển full một lần. Trước parse nhường task cho UI.
- Thanh tải ghi số model gần, body GLB đã hoàn tất (MiB), lỗi/retry. Byte này không bao gồm fetch chưa xong, HLOD, mã, texture ngoài GLB hay overhead HTTP. Danh mục GLB sinh trong assetsizes được ghi rõ là ước lượng tối đa tải dần, không phải dung lượng trước vào game. Boot profile/một GLB cache không còn làm ẩn thông báo.
- `boot.finish`, `main.js`, world lifecycle, readiness, shader/reveal, nguồn full/lite và `ASSETS_SHA` không thay. Status tải không tự mở Bắt đầu.

## Kiểm và bằng chứng

Báo cáo cuối, SHA commit, mọi mẫu/median, số test thật và hạn chế: `C:/Users/Admin/hp-world-work/phaseD/ld/LD_LOAD_REPORT.md`. Artifact ngoài Git: `C:/Users/Admin/hp-world-work/phaseD/ld/evidence-load/`.

QA chạy dưới khóa GPU, cổng duy nhất 9930:

```sh
node tools/qa/gpulock.mjs run --gpu dgpu -- bash tools/qa/ld_load.sh base-control
node tools/qa/gpulock.mjs run --gpu dgpu -- bash tools/qa/ld_load.sh after-control
node tools/qa/gpulock.mjs run --gpu dgpu -- bash tools/qa/ld_load.sh final diag
node tools/qa/gpulock.mjs run --gpu dgpu -- bash tools/qa/ld_load.sh final tour
node tools/qa/gpulock.mjs run --gpu dgpu -- bash tools/qa/ld_load.sh streaming functional
node --test --test-concurrency=1 tests/ld_load.test.mjs
node --test --test-concurrency=1 tests/pages/*.test.mjs tests/wave7*.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/*.test.mjs
```

`PW_PATH` trỏ module playwright-core QA hiện có; `NODE_PATH` trỏ node_modules chứa esbuild 0.28.2, `ESBUILD_WORKER_THREADS=0`. Có thể cài dependency QA ở evidence thay vì ghi ngoài allowlist trong worktree. `HPW_NO_DEPLOY=1 node tools/build_pages.mjs --out <evidence>/pages-dry` chỉ dựng local từ commit đã ghi.

`base-*` phục vụ đúng ba tệp runtime từ git object BASE, không checkout/rebase và không đọc phaseC/wt. Asset thiếu được đọc từ git object đúng pin sang evidence. Mỗi context browser sạch, SW bị chặn, cache HTTP tắt; request ngoài localhost bị chặn trong phép đo. Số body/transfer do server local đếm tại ranh điều khiển; transfer là response HTTP header + body đẩy xuống socket, không gồm request header/TCP/TLS và không phải WAN. Không gọi cửa sổ 12 s là tổng tải. Không đo đối thủ.

Playable hợp lệ: boot-ready, chọn ngoại hình qua UI, bấm Bắt đầu, đóng nhắc xoay máy/hội thoại, phím W thật làm nhân vật dịch >0,05 m trong XZ. Mẫu `before.json`/`after.json` cũ chỉ đo tới ẩn màn tiêu đề, được giữ như thăm dò, không dùng chứng nhận playable. `base-control.json`/`after-control.json` là bộ đo đã sửa định nghĩa.

Không có quiet window: chỉ nhận functional, **không chứng nhận PASS hiệu năng**. Cổng vẫn là giảm ≥15% body trước playable hoặc thời gian playable, chỉ số kia không tăng >5%, 3 mẫu mỗi phía/cùng profile; không đổi ngưỡng. BASE hiện thay đa số GLB gợi ý bằng công trình thủ tục; không bỏ công trình để lấy số.

Kết quả bộ đo điều khiển thật: **FAIL**, cả hai profile không đạt cổng số học và không có quiet window. Chrome 155.0.8059.86, RTX 4060 Laptop D3D11, TIER 1/3:

| Profile | Median body trước → sau (B) | Median playable trước → sau (ms) | Δ body / Δ thời gian |
|---|---:|---:|---:|
| lite, 390×844 | 23.690.090 → 23.694.041 | 14.418,2 → 12.517,9 | +0,017% / −13,18% |
| full, 1366×768 | 66.458.659 → 66.462.610 | 16.885,2 → 14.915,6 | +0,006% / −11,66% |

Mọi mẫu ở báo cáo/JSON ngoài Git; 12 lượt điều khiển thật đều 0 lỗi JS. Đã đo lại sau khi sửa đúng nhãn danh mục MB→MiB (generator chia 1024²); lượt trước sửa nhãn giữ nguyên ở `after-control-pre-unit.json`, không trộn bộ. Không quy thay đổi thời gian này thành tác dụng của mã khi máy còn tác vụ khác. Giữ phần retry/dedup/streaming/status an toàn có ích theo LD_PLAN, không nhận đạt mục tiêu 15%.

Test riêng 21/21. Pages + wave7 79 pass/0 fail/1 skip: W7D-14 thiếu `audit/facade_fp.json` do sparse checkout, không ghi thêm audit ngoài allowlist. Net lượt cuối 419 pass/2 fail/0 skip, hai ca khóa chính sách preload cũ. BASE có kiểm soát 420 pass/1 fail/0 skip (roadprobe ngưỡng thời gian); lượt after đầu còn lỗi nametags/roadprobe, lượt cuối chúng đạt mà không sửa/skip/nới test. Diag lite/full đều exit 0, 0JS; waterbfs cả 5 bến tới được. Tour 27 ảnh mỗi quality, 0JS, đã xem 54 ảnh; một số góc bị che không đủ chứng nhận chất lượng công trình. Streaming ở `lmproc=off` để thực sự có GLB defer: Ga từ idle/non-preload thành done sau vào, đi/chạy/lái xe đạt, 0JS/404, collider giữ 21.447 lite/22.083 full. Build dry theo SHA cuối xem báo cáo bên ngoài để giữ một commit chứa mã/test/tài liệu.

## Hạn chế và tích hợp

Lượt sửa F-LD-LOAD được duyệt cập nhật hai test cũ trong `tests/net/entrypoint.test.mjs` theo bán kính/pool/danh sách hint LD. Giữ kiểm tra thứ tự theo điểm vào; các ca LD riêng tiếp tục kiểm tra def.preload, model gần spawn và full/lite. `tests/ld_load_idle.test.mjs` chạy đồng hồ ảo trên đúng mã worker sinh ra và đường fetchOne fallback: body tiến triển vượt 60 s phải hoàn tất đúng byte, body đứng phải abort, trả pool/reader và xoá in-flight/timer. Số test ở đoạn kết quả bên trên là lịch sử gói ban đầu; kết quả sửa ở mục “Đã sửa” của REVIEW_LD-LOAD.md ngoài repo.

Không mở rộng sang world streaming, SW, manifest, main/device, server queue, cloud, tiền/đồ, phone hay dữ liệu thật. Chưa có tổng byte trước vào theo mọi vị trí/mạng WAN/điện thoại thật. Đổi sâu hơn cần hook/readiness riêng ngoài phạm vi này.

Người gộp chép `docs/knowledge/10/LD_LOAD.md` vào KNOWLEDGE.md §10 trong commit tích hợp, giữ nhật ký các gói. C2 và owner quyết định demo; gói này không chứng nhận bản gộp. Rollback khi chưa phát hành: revert commit LD-LOAD được ghi trong báo cáo.
