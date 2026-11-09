# XB5b9FUFUB — báo cáo nghiệm thu cổng alias dây

Tag của hộp là `XB5b9FUFUB`; nhiệm vụ và báo cáo kỹ thuật trước đó mang tên `XB5b9FUFU`. Lần nghiệm thu đầu chỉ báo `report_missing` vì chưa có `docs/XB5b9FUFUB_REPORT.md`. Báo cáo này bổ sung đúng đường dẫn cho tag hộp, giữ kết luận PARTIAL của công việc đã thực hiện. Toàn bộ phương pháp, số đo thô, hash, công thức và giới hạn nằm trong [báo cáo kỹ thuật XB5b9FUFU](XB5b9FUFU_REPORT.md).

Năm tư thế chính đã đạt đồng thời alias≤0,5 và coverage≥1,0. Tỷ lệ dùng legacy đo mới bằng cùng harness phục hồi, cùng camera và projection matrices:

| Tư thế | Alias/legacy | Coverage/legacy |
|---|---:|---:|
| T3 c2_walk | 0,377225 | 1,459042 |
| T3 tangle_1 | 0,055145 | 1,026268 |
| T3 tangle_2 | 0,177809 | 1,517908 |
| T3 tangle_3 | 0,129769 | 1,332777 |
| T1 c2_walk | 0,385794 | 1,311445 |

Context PC1280×720 bổ sung đạt alias0,429078, coverage1,427340. Contract gồm test `CPU fixed-state alias and coverage both pass at the same source camera` đạt **8/8**; street/GLSL/XB5b1 **43/0**; `i1d_swap.test.mjs` chạy riêng **12/12**; E9 **13/13**. Đây là kết quả các lượt đã hoàn tất, không phải lần chạy lại trong vòng sửa tên báo cáo. Vòng này đã kiểm SHA-256 nguồn hiện tại khớp fixture đã đo và kiểm lại các log kết quả; không sửa runtime, fixture, ngưỡng test hoặc các lỗi kế thừa.

Viền/bề rộng dùng uniform theo profile; T0/T1 hẹp hơn FU. Diện tích ribbon chiếu tại T1/C2 640×360 giảm từ118.461,528 xuống89.207,949px², tương đương24,6946%; số này có cộng chồng lặp, trước depth/occlusion/discard, không phải thời gian GPU. Coil/tangle được dựng thành jumper hở giữa hai sứ khác nhau, cong ra ngoài tránh thân cột; audit1.346jumper không có đoạn trùng hoặc mẫu chạm shaft. `oldWireChanges=[]`, hash luồng giữ nguyên. Bằng tương đương đầu vào chọn cell và số tam giác, T0 giữ461góc vượt/max42.068, T1 giữ3góc/max59.080; không nhận đã quét lại14.175camera.

Ảnh CPU SwiftShader PC1280×720 và điện thoại390×844 lúc10:00/21:00 đã được chụp và xem trực tiếp. Nhãn trắng là địa danh “Quán hoa” có sẵn trong FU và legacy, không do mã dây sinh ra. Các hạn chế còn giữ nguyên:

- Thiếu source XB5b9 trước FU nên chưa đo được nền XB5b9 bằng chính harness này. FU đo lại không thay thế được phép đối chứng đó. C2 thấp hơn XB5b9 lịch sử+0,1, nhưng chưa xác nhận yêu cầu so với nền được đo lại cùng runner.
- T3 còn viền mờ rộng hơn legacy, rõ nhất trên nền trời đêm; PASS metric không có nghĩa mỹ thuật đã đạt ngang legacy.
- **chưa đo GPU thật**; XB5b cần đo fill-cost T1 trên GPU.

Bằng chứng `/work/evidence/xb5b9fufu/`: `final_metrics.json`, `fill_final.json`, `contract_final.log`, `street_43_source_final.log`, `i1d_solo.log`, `e9_final.log`, `art_validation.json`, `candidate_final_t3/` và `candidate_t1/`. Selector có lỗi kế thừa đã tái hiện trên snapshot; chi tiết và ba dòng `TEST_SELECT` giữ nguyên trong báo cáo kỹ thuật, không nhận full suite sạch. Bằng chứng sửa nghiệm thu nằm ở `/work/evidence/accept/round1.txt`, `report_tag_fix.json` và `round1_fix.txt`.

Lệnh kiểm tra sau khi commit vòng sửa báo cáo:

```sh
node /work/attach/primer/accept_check.mjs --tag XB5b9FUFUB
```

STATUS: PARTIAL — thiếu đối chứng source XB5b9 cùng runner; viền T3 còn rộng/mờ hơn legacy; chưa đo GPU thật.
