CIFIX44 — kiểm hồi quy NX110 trên base `e344a0b449b5a9fb68c4dd265bfa42407940ff09`, ngày 2026-11-12.

Chưa thể làm xanh `server/test/nx110_ownership.test.js` trong hộp hiện tại: trước và sau kiểm tra đều 1 đạt / 6 hỏng / 0 skip, mã thoát 1. Native uWebSockets.js không nạp được vì binary cần `GLIBC_2.38`, còn hp-box có glibc `2.36`. Không có tệp nào trong danh sách đã xanh trên base này.

Đã đọc primer trước khi khảo sát, rồi `CLAUDE.md`, các mục liên quan trong `KNOWLEDGE.md`, đặc tả NXZaR và `culprit.diff`. Không tìm merge hoặc dựng lại tổ tiên noibo. Đối chiếu byte từ patch đính kèm xác nhận cả ba tệp NXZaR (controller, test, báo cáo gốc) vẫn nguyên vẹn trên base; kết quả và SHA-256 ở `/work/evidence/CIFIX44/source-check.json`. NX110 là test mới trong merge, không có kỳ vọng cũ cần cập nhật theo giá trị mới.

Chuỗi nguyên nhân được xác nhận trực tiếp:

1. Merge NXZaR thêm controller với `TRANSPORT:'uws'` tại `server/bots/v2_scen_ownership.mjs:197`; dòng 216 gọi `bootTestServer` và dòng 219 kiểm transport thực sự là uWS. Cấu hình này buộc nạp native trước khi chạy kịch bản.
2. `server/src/main.js:182` gọi `createTransport`; `server/src/net/transport.js:39` nạp uWebSockets.js và dòng 84 ném lỗi khi native không nạp được. Binary `uws_linux_x64_137.node`, Node v24.21.0/ABI137/Linux x64, yêu cầu GLIBC_2.38 trong hộp glibc 2.36.
3. `safeFailure` tại `server/bots/v2_scen_ownership.mjs:21` và lần ném lại ở dòng 450 chỉ giữ mã `nx110_*`/`i1g_*`, vì vậy lỗi loader xuất hiện trong TAP dưới dạng `nx110_run_failed`.
4. Summary của cả sáu ca hỏng đều ghi `failurePhase:"boot"`, 0 actor kết nối/hoàn tất, fixture/catalog null và routes rỗng. Chúng chưa tới kiểm writer, abort, disconnect, thu nhập hoặc đối soát. Các lỗi không khớp regex ở bốn ca điều khiển là hệ quả của cùng lỗi boot. Cleanup được báo 0 timer/socket/waiter khi boot thất bại; kết quả này không chứng minh cleanup của một kịch bản đã chạy.

Probe `/work/evidence/CIFIX44/native.mjs` kiểm độc lập `loadUws()`, nạp trực tiếp binary và `createTransport({kind:'uws',workers:0})`: cả ba cùng lỗi thiếu GLIBC_2.38. Nạp trực tiếp trả `ERR_DLOPEN_FAILED`. Metadata gói là 20.71.0, còn banner lỗi chứa 20.70.0; không dùng banner để suy phiên bản gói đã cài. SHA-256 binary là `f351ea7c11b26012c91673947ada450ebe5ded104c0fcc3f0844d76f4997546c`; lock server là `938a8ec2efccbbc4cf0b82a9e1dadc1761c43119f146d91567381a2ae770eb34`. Toàn bộ kết quả nằm ở `native.json`.

Đặc tả `/work/attach/CIFIX44-in/orig_spec.md:77` yêu cầu: “Worktree loadUws must load; mismatch/failure => NO-GO, never skip.” Báo cáo NXZaR gốc tại `docs/NX110_REPORT.md:5` xác nhận môi trường kiểm là darwin/arm64; A0 đạt trên máy đó (dòng 22) không bảo đảm binary Linux chạy trên glibc của hộp. Nguyên nhân trong merge là phụ thuộc native bắt buộc của controller/test mới; bằng chứng hiện tại chưa cho phép đánh giá các bước sở hữu/passive sau boot.

Không sửa runtime, transport, test, lock hoặc dependency. Đổi sang ws/auto, giả native, nới regex hoặc bỏ qua ca lỗi sẽ không đáp ứng A0 và không chứng minh ý định NXZaR. Hộp không cho cài gói hay nhập sửa đổi dưới node_modules; không có binary tương thích được cấp cho lượt này. Cần cung cấp uWS Linux x64 ABI137 tương thích glibc 2.36, hoặc runner có glibc đáp ứng binary hiện tại, rồi chạy lại đúng lệnh CI. Không có cách sửa mã sở hữu/passive đã được chứng minh có thể khắc phục lỗi liên kết native này trong phạm vi giao.

Các tệp thay đổi của CIFIX44 chỉ gồm `KNOWLEDGE.md:1` (nguyên nhân/bẫy và mục nhật ký §10) cùng `docs/CIFIX44_REPORT.md:1` (báo cáo này). Không đổi test nào; không sử dụng ngoại lệ sửa test sai. Không chạy cả bộ, smoke 20 actor, render hoặc các test gameplay khác khi native admission chưa đạt.

| Kiểm tra | Lệnh từ gốc repo | Đạt | Hỏng | Skip | Exit |
| --- | --- | ---: | ---: | ---: | ---: |
| Trước, đúng lệnh CI, không override môi trường | `cd server && node --test --test-concurrency=1 test/nx110_ownership.test.js` | 1 | 6 | 0 | 1 |
| Kiểm lại, cùng lệnh CI; đặt `OUT=/work/evidence/CIFIX44/after` chỉ để giữ các summary qua cơ chế sẵn có của test | `cd server && node --test --test-concurrency=1 test/nx110_ownership.test.js` | 1 | 6 | 0 | 1 |
| Đối chứng loader/native/transport, kết quả là native unavailable đã xác nhận | `node /work/evidence/CIFIX44/native.mjs` | — | — | — | 0 |
| Đối chiếu ba tệp merge với checkout, khớp byte 3/3 | `node /work/evidence/CIFIX44/source-check.mjs` | — | — | — | 0 |
| CLI một actor, giữ summary lỗi boot độc lập | `cd server && node bots/v2_scen_ownership.mjs --actors 1 --game-minutes 1 --seed 110 --run-id cifix44_boot --out /work/evidence/CIFIX44/boot.jsonl` | — | — | — | 1 |

TAP gốc và kiểm lại lần lượt ở `/work/evidence/CIFIX44/before.tap` và `after.tap`. Sáu summary riêng nằm dưới `after/nx110-test-*/`; bảng tổng hợp không chứa định danh/khóa ở `retained-summaries.json`. Summary CLI là `boot.jsonl.summary.json`; không có capture JSONL vì boot chưa xong.

Bộ chọn chỉ được chạy để xem phạm vi: `node /work/attach/primer/test_select.mjs --base e344a0b449b5a9fb68c4dd265bfa42407940ff09 --json --no-cache`, exit 0, `full:false`, 25/1455 tệp được chọn qua các cạnh đọc/quét tài liệu. Selection lưu ở `selection.json`; không chạy 25 tệp này vì chỉ đổi ghi chú/báo cáo, và yêu cầu CIFIX44 giới hạn test vào NX110 cùng khu vực mã thực sự sửa. Không có lượt `TEST_SELECT --run` hoặc kết quả pass/fail suy diễn cho selection.

STATUS: NO-GO: Native uWS cần GLIBC_2.38, hộp chỉ có 2.36; NX110 còn 6/7 ca hỏng trước khi chạy kịch bản.
