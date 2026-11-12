CIFIX49 — kiểm lại hồi quy NX151 sau CIFIX37, ngày 2026-11-12.

Base hiện tại: `4c41a6b2dc6d14d7826eaf831be6a5a015c3343f`, cây sạch trước khi làm. Đúng lệnh CI trước và sau kiểm tra đều **3 đạt / 3 hỏng / 0 skip**, exit 1. Không có tệp nào trong danh sách đã xanh trên base này. Chưa thể sửa hồi quy thành xanh trong phạm vi hộp: native uWS cần GLIBC_2.38, nhưng runtime glibc là 2.36.

Đã đọc primer trước mọi kiểm tra khác, rồi quy tắc repo, `docs/CIFIX37_REPORT.md`, đặc tả NYFa và tư liệu CIFIX49. Không tìm merge hoặc dựng lại tổ tiên noibo. Bằng chứng được ghi dần tại `/work/evidence/CIFIX49/`; `baseline.json` giữ base, trạng thái ban đầu, hash nguồn và hash các đầu vào đính kèm.

Nguyên nhân đối chiếu với `culprit.diff`:

1. NYFa thêm mới `server/test/nx151_shop_world.test.js` và buộc `TRANSPORT:'uws'` trong cấu hình dùng chung (`culprit.diff:1619`, hiện tại `server/test/nx151_shop_world.test.js:52`). Ca HTTP còn kiểm transport thật là uWS tại dòng 95. Các ca boot mới đưa điều kiện native đã kiểm trên Mac vào CI Linux; diff này không sửa native loader hoặc cung cấp binary Linux tương thích.
2. `bootTestServer` tại `server/test/helpers/client.mjs:19` gọi boot thật. `server/src/main.js:182` tạo transport trước discovery; `server/src/net/transport.js:39` nạp package, dòng 46 giữ lỗi loader, dòng 84 từ chối explicit uWS khi không nạp được. Ba ca dừng ở đây, chưa chạy hành vi shop-world cần kiểm. Ca missing/malformed catalog vì thế nhận lỗi transport thay `v2_feature_failed:a_shop_world`; đây chưa phải bằng chứng validation catalog sai.
3. Đối chứng độc lập nạp trực tiếp `uws_linux_x64_137.node` trả `ERR_DLOPEN_FAILED` với lỗi thiếu GLIBC_2.38. Production `loadUws()` trả null; `createTransport({kind:'uws',workers:0})` cùng lỗi. Môi trường thực tế là Node **v24.21.0**, ABI **137**, Linux **x64**, glibc runtime **2.36**. Metadata package là **20.71.0**; banner lỗi ghi 20.70.0 không chứng minh cài nhầm phiên bản. SHA-256 binary: `f351ea7c11b26012c91673947ada450ebe5ded104c0fcc3f0844d76f4997546c`; lock: `938a8ec2efccbbc4cf0b82a9e1dadc1761c43119f146d91567381a2ae770eb34`. Chi tiết ở `native.json`, lệnh chạy lại trong `native-probe.mjs`.
4. Báo cáo NYFa `docs/NX151_REPORT.md:20` ghi A0 đạt trên Node v24.22.2 / ABI137 / darwin arm64. Kết quả đó không bảo đảm artifact Linux chạy được trên glibc của hp-box. Tư liệu CI đính kèm và hai lượt hiện tại cùng xác nhận ba ca, cùng điểm dừng và cùng lỗi GLIBC.

Khác với lỗi CIFIX37 đã sửa: bootstrap import-map oracle tại `server/test/nx151_shop_world.test.js:297` vẫn còn; ca geometry xanh cả hai lượt, gồm construction parity, spatial exclusions, lazy delegate và dispose. `source-check.mjs` đối chiếu từ patch được cấp, không dùng tổ tiên Git: bốn tệp mới runtime/data (`content/v2/shop_world.json`, `js/shared/v2/world/shop_catalog.js`, `server/src/game/v2/features/a_shop_world.js`, `server/src/game/v2/shop_world.js`) khớp byte NYFa. Diff test với NYFa chỉ có import/hook của CIFIX37; lưu tại `nyfa-test-vs-base.diff`. Không lặp lại sửa oracle hoặc chạy lại NX27 khi không sửa hình học.

Đặc tả `/work/attach/CIFIX49-in/orig_spec.md:67` yêu cầu nguyên văn: **“Worktree loadUws must load; mismatch/failure => NO-GO, never skip.”** TASK 5, dòng 45, yêu cầu normal FEATURES, real HTTP và **“distinct real guest/WS actors”**; TASK 4, dòng 44, cấm alternate boot. Trích đoạn và chuỗi gọi có số dòng được giữ trong `nyfa-requirements.txt`, `failure-chain.txt` và `nyfa-native-lines.txt`. Không có bằng chứng test hiện tại sai theo ngoại lệ mục 3 của CIFIX49. Đổi sang ws/auto, giả nhãn native, skip hoặc chỉ kỳ vọng lỗi loader sẽ không kiểm được yêu cầu đã duyệt.

**Không sửa mã chạy hoặc test nào.** Không đổi assertion, kỳ vọng, ngưỡng, timeout, clock, fixture, dependency hoặc lock. Không có giá trị kỳ vọng cũ → mới cần chứng minh. Test trước/sau giữ SHA-256 `99118b1ebfbe9eb799026d35ca58bc252433e728421188ed5450d895008cb4e3`; `comparison.json` xác nhận 12 tệp nguồn/test/package/lock được theo dõi vẫn nguyên hash. Thay đổi bàn giao chỉ gồm báo cáo này (`docs/CIFIX49_REPORT.md:1`), ghi chú nguyên nhân tại `KNOWLEDGE.md:1` và nhật ký §10 tại `KNOWLEDGE.md:2420`.

Lệnh chạy từ gốc repo, không thêm loader hay override môi trường:

```sh
cd server && node --test --test-concurrency=1 test/nx151_shop_world.test.js
```

| Lượt | Đạt | Hỏng | Skip | Cancelled / TODO | Exit | Bằng chứng |
| --- | ---: | ---: | ---: | --- | ---: | --- |
| Trước, base `4c41a6b2` | 3 | 3 | 0 | 0 / 0 | 1 | `before.tap` |
| Sau kiểm tra, runtime/test nguyên vẹn | 3 | 3 | 0 | 0 / 0 | 1 | `after.tap` |

Các ca hỏng giữ nguyên trước/sau:

| Ca NX151 | Vị trí hiện tại | Phần bị chặn |
| --- | --- | --- |
| normal FEATURES + I1: real HTTP cart, stall/interior/counter, scheduled front offer and durable replays | `server/test/nx151_shop_world.test.js:84` | Boot trước HTTP/WS actors và replay. |
| normal FEATURES refuses missing/malformed catalog before readiness | `server/test/nx151_shop_world.test.js:229` | Transport lỗi trước validation của feature. |
| normal discovery order, disabled boot, stop without lazy construction and every Provides contract | `server/test/nx151_shop_world.test.js:371` | Disabled normal boot dừng trước kiểm route và cleanup provider. |

Ba ca catalog, invalid catalog và geometry đều đạt. Không cộng hai lượt thành 12 test độc lập. Probe ngoài repo `node /work/evidence/CIFIX49/native-probe.mjs` exit 1 vì native unavailable; đây là chẩn đoán, không phải test được làm xanh. `node /work/evidence/CIFIX49/source-check.mjs` và `node /work/evidence/CIFIX49/compare.mjs` exit 0, xác nhận nguồn và kết quả nêu trên.

Chỉ chạy tệp bị ảnh hưởng theo mục 4 của CIFIX49; không có khu vực runtime được sửa để cần thêm test. Selector chỉ xem kế hoạch bằng `node /work/attach/primer/test_select.mjs --base 4c41a6b2dc6d14d7826eaf831be6a5a015c3343f --json --no-cache`, exit 0, `full:false`, chọn 25/1.465 tệp qua các scanner tài liệu, lưu `selection.json`. Không chạy danh sách rộng này hoặc full suite; không có dòng `TEST_SELECT pass=…` để tuyên bố. Không chạy browser/GPU, không đổi asset/ASSETS_SHA, tools/ai, CI/image, đường dẫn bị cấm hoặc symlink; không cài gói, spawn tác tử, push/deploy.

Kiểm bàn giao: `git diff --check`; sau commit chạy `node /work/attach/primer/accept_check.mjs --tag CIFIX49`, lưu `accept-check.log` và `accept-check.json` ngoài repo. Kiểm cấu trúc NO-GO không thay thế kết quả test.

Cần bên cấp môi trường cung cấp uWS 20.71.0 Linux x64 ABI137 tương thích glibc 2.36, hoặc runner có glibc đáp ứng binary hiện có. Hộp cấm cài/sửa/vendor dependency và không có binary tương thích được cấp. Sau khi giải quyết native admission phải chạy lại đúng lệnh và đủ sáu ca; chưa có bằng chứng khẳng định ba ca boot sẽ xanh khi đó. Không có bản sửa runtime shop-world hợp lệ đã được chứng minh khắc phục được lỗi liên kết native này trong phạm vi giao.

STATUS: NO-GO: còn 3/6 ca NX151 hỏng trước feature vì uWS cần GLIBC_2.38 nhưng hộp có 2.36; cần binary hoặc runner native tương thích.
