# NYCa / NX133 — cỡ chữ cho nhãn trong phố

Ngày 11/11/2026. Base thực của hộp: `4f93c62e282c3a58292f56bac736f8c16b7a5d09`.
Facts đính kèm tham chiếu `ad37da55eb9216e1214e1d3bed643e2f106bee81`; đã kiểm lại toàn bộ REQUIRES trên base dispatch.
Commit triển khai: `a2c767559ed438fdf558b09441914a097e178644`.
Bằng chứng và script chỉ dùng để kiểm tra nằm trong `/work/evidence/nyca/`.

## Thay đổi và hợp đồng

Chỉ sửa `js/world_labels.js`, thêm `tests/a11y/nx133_label_scale.test.mjs` và báo cáo này.
Atlas đọc CSS `--pc-size-text-scale` khi tạo và lúc font ready; giá trị hữu hạn kẹp vào [1, 1.5], thiếu/lỗi dùng 1.
Một MutationObserver trên root theo dõi đúng `style`, `data-pc-text`; chỉ thay đổi giá trị hiệu dụng mới tăng `textScaleChanges`.
`stats()` thêm `textScale` và `textScaleChanges`.

Mỗi sprite có hàm `updateMatrix` riêng nếu hỗ trợ API đó. Hàm tạm nhân X/Y với hệ số atlas khi compose, gọi phương thức kế thừa với receiver sprite, rồi khôi phục X/Y trong `finally`; Z giữ nguyên.
Không chặn `scale.set/copy`, không sửa prototype hoặc consumer, không duyệt từng sprite khi đổi cỡ.
Nhãn động nhận kích thước mới ở lần cập nhật ma trận kế tiếp; scale caller vẫn giữ nguyên.
Không thay font, ô atlas, packing, geometry, material hoặc visibility. Đổi cỡ không vẽ lại hay upload.
Font ready và theme vẫn vẽ lại như cũ. `atlas.dispose()` idempotent, ngắt observer/listener; callback đã xếp hàng không cập nhật sau teardown.

## A1 — hồi quy đỏ và xanh

Lệnh riêng, không loader: `timeout 180s node --test tests/a11y/nx133_label_scale.test.mjs`.
Hồi quy được thêm trước sửa mã sản phẩm; cùng tệp test, không đổi kỳ vọng giữa đỏ/xanh.
`red.log`/`red.exit`: exit 1, 1 đạt/8 trượt; chiều cao matrixWorld gốc 4 m, CSS 150% vẫn 4 m thay vì 6 m.
`green.log`/`green.exit`: exit 0, 9 đạt/0 trượt/0 bỏ qua; chiều cao 4 → 6 → 4 m, sai số yêu cầu ≤2%.

Đo bằng Three thật từ `../../lib/three.module.js`, `sprite.updateMatrixWorld(true)` rồi `new THREE.Vector3().setFromMatrixScale(sprite.matrixWorld).y`.
Sau font settling, raster trước/sau: draws 4, updates 2, texture.version 3, fills 4, canvas 1; một lần 1 → 1.5 tăng bộ đếm đúng 1.
100 lần landmark `set(h*4,h,1)`, NPC `set(11,2.75,1)`, board `copy`, Z khác 1, exception khi compose đều đạt.
40 lần đổi scale và các frame không tạo thêm canvas/texture: 1 canvas, 1 texture được cấp phát.
Các ca initial 1.5, computed/data attribute 1.25, invalid/clamp, ghi lặp/không liên quan, thiếu observer/style/root/updateMatrix, duplicate/refcount/material dispose và pending teardown đều đạt.

Lệnh A18 nguyên trạng: `timeout 180s node --import ./tests/net/register.mjs --test tests/a18_labels.test.mjs`.
`a18.log`/`a18.exit`: exit 0, 7 đạt/0 trượt/0 bỏ qua.
SHA-256 A18 trước/sau: `071338101ac857738f986915639708fff1c50a4ba763f6ad3f5d10966807f7f8`.
Hash test và mã đỏ/xanh lưu trong `red-source.sha256`, `green-source.sha256`.

## A2 — diag và ảnh trong hộp

Chỉ kiểm chức năng với CPU/lite; không kết luận GPU, hiệu năng hoặc thẩm mỹ.
Script máy chủ và lệnh nguyên bản: `run_diag.mjs`, `diag-command.sh`; máy chủ chỉ bind `127.0.0.1:8177`, có teardown trong finally và khi nhận signal.
Chromium được resolve từ `/opt/box/game-shot.mjs`, export trước chạy diag, lưu trong `runtime-resolution.json`.
Lệnh: `timeout 900s node tools/diag.mjs --software --quality lite`.
`diag.log`, `diag.exit`, `diag-ledger.json`: exit 1, chỉ lỗi nền không đọc được `audit/herokit_keep_v1.json`; 0 lỗi JS được báo.
Traffic: 74 xe, 10 người đi bộ; toàn bộ bộ đếm vi phạm bằng 0. Diag thực thể/thuyền/xe không báo vấn đề mới.
Không gọi check keep là đạt. `herokit-inherited.log` tái hiện lỗi; `immutable-checks.json` xác nhận blob thiếu ngay ở base và diag/launcher/A18 nguyên byte.
Boot thứ nhất 12:00:40–12:04:17 UTC, server đã đóng trong finally (`serverStopped=true`), không có request 404 trên server đó.
Diag dùng viewport mặc định của lệnh nguyên bản; ảnh game-shot dùng 640×360. Không sửa diag để thay viewport/check.
Giữ nguyên `tools/diag.mjs` và các check.
Phiên game-shot dùng helper cài sẵn, CDP chỉ đặt CSS qua observer và đọc stats/ma trận/frame; không mở thêm browser từ probe.
`timeout 930s node /work/evidence/nyca/run_shots.mjs` chạy lệnh helper có `timeout 900s` ghi nguyên văn tại `shots-command.sh`.
`shots.log`, `shots-runner.log`, `label-scale/summary.json`: exit 0, 0 pageerror, 0 console error, 0 request JS/GLB hỏng, 0 GLB lỗi lần tải cuối.
Hai ảnh đã xem: `label-scale/01.png` (100%), `label-scale/02.png` (150%), 640×360, đã vào solo, ảnh không trống.
Ảnh dùng camera spawn/HUD sẵn có; bằng chứng định lượng cỡ nhãn nằm trong ma trận, không dùng ảnh để chốt độ rõ chữ hoặc thẩm mỹ.
`label-scale-stats.json` và `launch-ledger.json`: 55 entry/63 sprite, tất cả dynamic; tỉ số matrixWorld.y/caller.scale.y min=max 1 rồi 1.5.
Một thay đổi CSS 1 → 1.5: textScaleChanges 0 → 1, draws 58 → 58, updates 4 → 4, texture.version 5 → 5.
Frame witness: [147,195] và [459,507], chỉ xác nhận có frame tiến triển, không phải số đo hiệu năng.
Boot thứ hai 12:05:24–12:11:56 UTC, không chồng boot thứ nhất; probe chỉ có một kết nối CDP, không gọi browser launch.
Tổng đúng hai boot thế giới; xác nhận lại port 8177 đã đóng. Lệnh/script và ledger giữ nguyên cả lỗi nền diag.

## A3 — test selector

`timeout 120s node /work/attach/primer/test_select.mjs --base "$BASE_SHA" --json > "$OUT/selection.json"`:
exit 0, `full=false`, chọn 149/1330 tệp, gồm hồi quy NX133 trong nhóm `other` (plain node).
Lệnh A3 `--run` nguyên vẹn chưa chạy; không chạy toàn bộ suite. `selected.log` ghi rõ việc chưa thực hiện, không có dòng TEST_SELECT giả.
Selector còn chọn `tests/gfx_xb2c_health.test.mjs`, có test tự mở game T1/T3 và reload; cần giải quyết xung đột với giới hạn tổng hai boot trước khi chạy bài đó. Không giả thiếu Chromium hay sửa check để tạo skip.
Đã hỏi làm rõ bất đồng ràng buộc trong lúc tiếp tục công việc độc lập; khi chưa có trả lời, giữ trần hai boot.
Chạy bổ sung 148 tệp còn lại bằng API runner nguyên bản của primer, môi trường Chromium vẫn khả dụng: `timeout 1800s node /work/evidence/nyca/run_without_worlds.mjs`.
Manifest: `nonbrowser-selection.json` (tên tệp lịch sử; vẫn có test DOM với WebGL tắt); log: `selected-no-worlds.log`.
Exit 124 sau 1800 giây trong nhóm Pages; chưa có dòng TEST_SELECT tổng cuối. Không thay timeout hoặc in dòng tổng giả.
Nhóm hoàn tất: root/net 390 đạt, 2 trượt, 2 bỏ qua; v2 1734 đạt, 10 trượt, 1 bỏ qua. Pages chạy một phần, nhóm other/server chưa đến ở lượt này.
Một fixture tách process group còn sống sau timeout đã được dừng rõ ràng, lưu trong `supplementary-timeout.json`; không có boot thế giới thêm.
Chạy lại đúng bốn tệp lỗi trên worktree base qua runner nguyên bản: `timeout 900s node /work/evidence/nyca/baseline_failures.mjs`.
`baseline-results.json`, `baseline/01.log` đến `04.log`, `failure-comparison.json`: cùng đúng 12 tên test trượt, không có tên lỗi mới trong các nhóm hoàn tất; worktree đã xoá.
Các lỗi kế thừa: E10 census thấy hai host path chưa khai báo; XB2a isolation thấy cạnh ao_geometry → dialects; NX34b thiếu source commit ghim; NX76 fixture NX08 không khởi động.
Lệnh so tên: `node /work/evidence/nyca/compare_failures.mjs`, `sameNames=true`, `newFailedNames=[]`.
Không sửa các tệp đó và không tính skip ENV là đạt. Đây không thay thế A3 đầy đủ; Pages chưa hoàn tất nên không tuyên bố toàn bộ selection không có lỗi mới.
Chạy bổ sung nhóm other/server chưa đến: `timeout 600s node /work/evidence/nyca/run_remaining.mjs`, exit 0, `remaining.log`.
Dòng nguyên văn của lượt bổ sung 17 tệp: `TEST_SELECT pass=222 fail=0 files=17 ms=450885 skip=16`.
Nhóm other: 158 đạt/0 trượt/14 bỏ qua; server: 64 đạt/0 trượt/2 bỏ qua. NX133 xanh cả khi chạy trong nhóm other.
Đây là dòng của lượt bổ sung, không phải lệnh A3 đầy đủ. Dòng TEST_SELECT cuối của lệnh A3 đầy đủ không có vì lệnh đó chưa chạy.
Thời hạn feature: đã xong mã lúc 12:00 UTC, trước phút 90. Kết thúc xác minh trong khoảng một giờ kể từ entry 11:53:57 UTC, trước trần 120 phút.

## A4 — hợp đồng, phạm vi và tên thương mại

`timeout 30s node "$INPUT/check.mjs" inputs`: exit 0; `inputs.log`.
`timeout 30s node "$INPUT/check.mjs" requires "$BASE_SHA"`: exit 0, đủ 10 REQUIRES; `requires.log`.
`timeout 30s node "$INPUT/check.mjs" provides`: exit 0, đủ 3 Provides; `provides.log`.
`timeout 30s node "$INPUT/check.mjs" scope "$BASE_SHA"`: exit 0, đúng 3 tệp trong allowlist; `scope.log`.
`timeout 120s node "$INPUT/check.mjs" brands "$BASE_SHA"`: exit 0, quét đủ 3 tệp thay đổi, không hit; `brands.log`.
`timeout 30s git diff --stat "$BASE_SHA"`: exit 0; `diff-stat.log`. `git diff --check "$BASE_SHA"`: exit 0.
Diff A18 rỗng: `a18-unchanged.diff`; allowlist: `allowlist-diff.txt`.

## A5 — bàn giao

Mã và hồi quy trong commit `a2c767559ed438fdf558b09441914a097e178644`; các commit báo cáo tiếp theo xem `final-git-log.txt`.
Commit dùng tiếng Việt và trailer `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>`; không push/deploy.
Không thay control-plane, dependency, asset hay file consumer. `final-code-hashes.json` kiểm mã/test không đổi sau QA.
Kiểm tra bàn giao theo primer: `timeout 120s node /work/attach/primer/accept_check.mjs --tag NX133 --spec /in/task.md --report docs/NX133_REPORT.md --out /work/evidence/nyca/accept-check.json`.
Log bàn giao: `accept-check.log`; nó không thay cho A3 còn thiếu. Self-review cuối: `/work/evidence/nyca/self_review.md`, có PASS/FAIL từng A1–A5 và từng hợp đồng/phạm vi/brand/diag.

## Bài học có thể nối vào sổ dự án

- Nhãn có consumer ghi đè scale theo khoảng cách cần áp cỡ chữ lúc compose ma trận. Kích thước `matrixWorld` phản ánh cỡ thực; `sprite.scale` là dữ liệu của consumer.
- Đổi cỡ nhãn chỉ cần đổi hệ số atlas; giữ atlas raster và upload y nguyên. Chờ font ready và drain microtasks trước khi so bộ đếm, vì redraw font là hành vi độc lập.
- Teardown cần chặn callback observer/ready/theme đã xếp hàng và upload microtask, đồng thời ngắt đăng ký đúng một lần.
- Follow-up: `js/landmarks.js:490-491` tính occluder bằng h chưa nhân cỡ chữ; thuộc chủ sở hữu khác.
- `js/net/nametags.js` dùng atlas riêng, chưa thuộc NX133.
- NYBh cần tính projected label bounds từ `matrixWorld`, không từ `scale`.
- Sprite bị frozen (`matrixAutoUpdate=false`) nằm ngoài hợp đồng; atlas labels hiện tại được tạo động sau freezeStatic.

STATUS: PARTIAL: A3 đầy đủ chưa chạy do trần hai boot; lượt bổ sung timeout trong Pages, chưa hoàn tất các check Pages
