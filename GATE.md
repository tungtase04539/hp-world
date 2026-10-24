# Hiệu chỉnh màu atlas nhóm A — 24/10/2026

Baseline **47ec943**. GATE trước đó đã đạt hai endpoint mặt tiền/khối nhà so với 83c00cf; [hồ sơ gốc](../gate.md). Đây là cổng màu bổ sung, không thay kết luận cổng hình học cũ.

Thử duy nhất mức **S × 1,6 (kẹp tại 1), V^0,75** trong HSV; giữ sắc độ, vị trí pixel và mask. Chỉ đọc RGB atlas gốc, không lấy pano làm texture. Không đổi hình học, shader, material, draw call, manifest, kích thước hay mask. 29 ô tầng trên; full 2048×3584, lite 1024×1792. Nén PNG lossless và giải mã kiểm từng pixel.

Baseline dùng ảnh `gate-run/after` đã lưu tại 47ec943. Candidate chụp 20 góc pilot + 220 góc còn lại trong hai phiên Chrome, cùng RTX4060/dGPU, TIER3, 1280×634, atlas full, cổng 9890, gpulock, camera GATE, time=0,35, timefreeze, pin quality và traffic off. Tải lại cảnh liên tiếp bị treo nên dùng một lần tải cảnh mỗi phiên. Không có lỗi JS ở lượt chụp hoàn tất.

## Đo màu trên đúng 200 affected của GATE

Crop/mask giữ nguyên của `fb_probe.py`; không chọn lại mẫu. Δ sai số là mean(|candidate−REAL|−|47ec943−REAL|) theo từng góc; âm là tốt hơn. Guard phụ: không tăng sai số >2 SE.

| Chỉ số | REAL | 47ec943 | Thử màu | Δ sai số ghép cặp | SE |
|---|---:|---:|---:|---:|---:|
| medianS | 0.175176 | 0.133941 | 0.136549 | -0.001039 | 0.000335 |
| medianV | 0.436686 | 0.379745 | 0.385176 | -0.000569 | 0.000595 |
| chromaShare | 0.338833 | 0.235069 | 0.240263 | -0.002343 | 0.000512 |
| speckle | 9.691360 | 7.937071 | 7.798472 | 0.006506 | 0.022432 |

## A/B nhanh so trực tiếp với 47ec943

Chọn trước khi có kết quả: 80 affected đầu + 20 control đầu theo thứ tự seed 7 của GATE. Prompt v3-ab, cfg `022ffed746|s1.75|t1|seed7`, thinking bật, 2 mẫu đảo X/Y, DeepSeek thật qua ds_min, không stub/không bỏ cổng thấp điểm.

Đã gửi 100 góc / 200 lời gọi; dùng được 99 góc, loại 1 góc vì REAL không dùng được; thiếu 0. Chi phí ledger **$0.150327/$0,50**, tất cả giờ thấp điểm. 160 lời gọi affected được tái dùng khi bổ sung 40 lời gọi control; không chấm lại do tiến trình đầu thoát bất thường sau khi lưu kết quả.

Cổng giữ màu bảo thủ: mỗi endpoint affected phải thắng ≥ thua và meanScore ≥0; controlsOk/strataOk đều true, không endpoint bị regressed; ba mean màu tiến về REAL không vượt quá, sai số ghép cặp giảm. Không diễn giải `inconclusive` thành bằng chứng tương đương hay cải thiện.

| Nhóm | Thành phần | Thử : Gốc : Hòa | Mean score | Wilson 95% win rate | Kết luận công cụ |
|---|---|---:|---:|---|---|
| affected | facades | 2 : 0 : 77 | 0.019 | [34.2%, 100.0%] | inconclusive |
| affected | buildings | 0 : 1 : 78 | -0.006 | [0.0%, 79.3%] | inconclusive |
| affected | layout | 2 : 0 : 77 | 0.013 | [34.2%, 100.0%] | inconclusive |
| affected | overall | 4 : 2 : 73 | 0.019 | [30.0%, 90.3%] | inconclusive |
| control | facades | 0 : 0 : 20 | 0.000 | — | inconclusive |
| control | buildings | 0 : 0 : 20 | 0.000 | — | inconclusive |
| control | layout | 1 : 0 : 19 | 0.025 | [20.7%, 100.0%] | inconclusive |
| control | overall | 1 : 0 : 19 | 0.025 | [20.7%, 100.0%] | inconclusive |

controlsOk=true, strataOk=true, accepted=false. Mẫu nhỏ, nhiều hòa; không có null mới. Cổng không tụt này chỉ áp dụng cho mẫu đã nêu.

## Dung lượng và kiểm tra

| Tier RGB | 47ec943 (byte) | Thử màu (byte) | Δ |
|---|---:|---:|---:|
| full | 2,157,176 | 2,153,144 | -4,032 |
| lite | 657,650 | 654,065 | -3,585 |

Hai mask và manifest giữ byte gốc; vùng mask=0 giữ RGB gốc; cả 29 đường nối inset x3/−4 và trung bình tường ≥0,85 đạt. Công cụ cuối tái lập full/lite đúng pixel và byte của bản thử.

`node --check` các module atlas/loader/citygen và test sửa: đạt; Python AST: đạt. `node --test "tests/pages/*.test.mjs" "tests/wave7*.test.mjs"`: **77/77**. Sửa test Pages lỗi có sẵn ở 47ec943: chỉ cho phép đúng bốn PNG atlas đã được manifest duyệt, bắt buộc đủ cả bốn; giữ kiểm từng byte icon sinh lại, không mở rộng cổng phát hành.

Diag full TIER3/RTX4060 và lite TIER1/Radeon890M, cổng 9890, từng GPU giữ gpulock: **tất cả thực thể OK, 0 lỗi JS**.

## Quyết định

**Giữ nguyên RGB atlas 47ec943.** Khối nhà affected 0 thắng / 1 thua / 78 hòa, meanScore −0,006: chưa đủ ý nghĩa thống kê để nói bản màu tệ hơn, nhưng không đạt cổng bảo thủ đã công bố. Không đổi ngưỡng hay chấm chọn lại để lấy PASS. Bản thử và bằng chứng ở ngoài repo; commit chỉ giữ công cụ tái lập, sửa test và tài liệu.

Bằng chứng nội bộ: [fb đầy đủ](../color-run/fb-full.json), [A/B](../color-run/judge/_ab_summary.json), [từng góc](../color-run/judge/_ab_views.csv), [chi phí](../color-run/spend.jsonl), [pixel/hashes](../color-run/pixels.json), [quyết định](../color-run/decision.json), [diag full](../color-run/diag-full.log), [diag lite](../color-run/diag-lite.log), [tests](../color-run/tests-final.log).

COLOR: KEEP-OLD buildings non-degradation gate not met
