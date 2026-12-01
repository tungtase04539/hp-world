# E4 — Biên CPU traffic và chỉ mục QA

## Mục tiêu và cổng

Đo CPU của update() sau các thay đổi mô phỏng P0 so với traffic đã phát hành. Seed 1; dt 0.05 s; 24000 frame mỗi khu vực, bỏ 600 frame làm nóng; 8 + 8 cặp mới, chạy nối tiếp và xen kẽ AB/BA. Giữ mọi cặp, không loại mẫu.

Pooled mỗi cặp = tổng after-mean của các khu vực / tổng before-mean; pooled của tier = trung bình các tỷ số đó trừ một. Median lấy trên cùng tập tỷ số. Per-centre là trung bình tỷ số từng cặp. Các cột ms/step là trung bình cpuMs.mean qua mọi cặp, chỉ thời gian update(); không phải msEMA hoặc FPS trong game.

| Cổng | Phép đo | Trần | Đo được | Biên còn lại (điểm %) | Kết quả |
| --- | --- | ---: | ---: | ---: | --- |
| G1 | TIER1 pooled | +3.00000 % | -13.10096 % | +16.10096 % | PASS |
| G2 | TIER1 Centre (-5,72) | +5.00000 % | -17.12167 % | +22.12167 % | PASS |
| G3 | TIER2 pooled | +5.00000 % | -28.78738 % | +33.78738 % | PASS |

## Cây tham chiếu

- CD8: 86a1055e, cây chỉ đọc /work/attach/E4-in/cd8; SHA-256 js/traffic.js: `f1c3aff9df0dfd810ddab4ceece3df45fcc95dca0cadcf66a3c5c09f26d1635e`.
- BASE snapshot trong hộp: `ca803508b699a9406cbfce980d60a7bf83dfd1ff`; SHA-256 js/traffic.js: `ed9f3721d72cc9392c623c6d5ca54a4331a43435fb9df9cd8c4cc9a6e59ffcb0`. Không suy dựng lịch sử host.
- Attach: 403 tệp, sha256sum exit 0; evidence: attach-sha256.log, preparation.json.
- Smoke cd8: exit 0, 3 kết quả; smoke-cd8.log và smoke-cd8.json.gz.
- Smoke base: exit 0, 3 kết quả; smoke-base.log và smoke-base.json.gz.
- Không có trong snapshot hoặc attach; dùng đặc tả E4 đầy đủ trong giao việc. Đường dẫn thiếu: phaseD/jobs/APPROACH_E4.md

## Lô đo BASE↔CD8

Evidence: base-vs-cd8/{protocol,pairs,summary,completion}.json và toàn bộ raw .json.gz, .log, .exit. Node v24.21.0; os.cpus().length = 24; CPU quota cgroup = 4; loadavg ban đầu 12.26, 10.89, 12.22.

| Tier | Cặp giữ lại | Pooled | Median |
| --- | ---: | ---: | ---: |
| TIER1 | 8 | -13.10096 % | -12.54920 % |
| TIER2 | 8 | -28.78738 % | -28.32834 % |

| Tier | Tâm (x,z) | Mean delta | Before ms/step | After ms/step |
| --- | --- | ---: | ---: | ---: |
| TIER1 | (-5,72) | -17.12167 % | 1.279119 | 1.050855 |
| TIER1 | (150,-455) | -16.17098 % | 0.971921 | 0.813836 |
| TIER1 | (260,450) | -0.99520 % | 0.719808 | 0.710232 |
| TIER2 | (-5,72) | -28.10880 % | 2.101982 | 1.510096 |
| TIER2 | (150,-455) | -29.19247 % | 1.869000 | 1.308105 |
| TIER2 | (260,450) | -28.62017 % | 1.520239 | 1.080690 |

## Quyết định

BASE đạt toàn bộ cổng G1–G3 của lô quyết định. Giữ nguyên toàn bộ js/; không mở bước profile hoặc cắt chi phí trình bày. Các phép chứng minh hash/instance và lô final bổ sung không áp dụng cho nhánh 3a.

Evidence quyết định: decision.json. Không giữ thay đổi trong js/.

## Kiểm thử

Lệnh: node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/net/*.test.mjs; BASE và final chạy nối tiếp cùng hộp, không cùng lúc với đo CPU.

| Cây | Tests | Pass | Fail | Skip | TODO | Exit |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| base | 659 | 637 | 0 | 15 | 7 | 0 |
| final | 661 | 639 | 0 | 15 | 7 | 0 |

Tên lỗi mới: 0. Evidence: base.tap, final.tap, tests-summary.json; giữ nguyên toàn bộ lỗi nền.

Test công cụ chỉ dùng dữ liệu giả: unit.tap; phép mutation đổi pooled sang trung bình tỷ số từng khu vực phải đỏ: mutation.tap, mutation.json. Không chạy mô phỏng trong unit test.

Brand: 0 hit trên 4 tệp mã thay đổi. CLI toàn cây có 1 hit nền và 1 hit final; cùng tập hit/stale: PASS. Không sửa nguồn ngoài phạm vi; evidence: brand-{base,final,changed,summary}.json. Lượt BASE đầu bị ngắt khi dọn worktree quá sớm; đã chạy lại hoàn chỉnh trên bản js/ chụp trước mọi sửa đổi, xem brand-base-attempt.json.

## tools/qa/cd9/README.md

Chỉ mục liệt kê đủ 14 tệp phẳng; BASE có 14 tệp. Mỗi hàng ghi ngôn ngữ, mục đích và dấu box-only; danh sách nơi nhập/dùng tên được giữ trong index.json và README. Không chuyển hoặc đổi tên script. Bản hiện tại của traffic_cd9_cityx_audit.mjs chỉ ghi manifest khi kiểm đạt và có --write; điều kiện này được xác minh lại từ source và ghi rõ trong chỉ mục.

## Còn lại

Đo msEMA và FPS trong game trên điện thoại TIER1 thật là kiểm tra phía host. Hộp không chạy trình duyệt/GPU và không có tuyên bố trực quan. Giữ nguyên 493 lượt chờ unsignalised và 19 lượt ownersTowards quá 61 s, theo docs/E1c_REPORT.md:99-102.

Tái tạo báo cáo: node tools/qa/e4/report.mjs --evidence /work/evidence/e4 --out docs/E4_REPORT.md. Các số đo trong báo cáo lấy từ evidence và bảng tổng hợp được đối chiếu lại bằng hàm summarizePairs.

STATUS: GO
