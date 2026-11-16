# NPCIDLE3 — shortlist chuyển động đứng nam Meshy

Base duy nhất: `092284a6c6af4398bc184d6badb45cd9c0640985`. Nhánh `mac/NPCIDLE3`.

Mặc định vẫn C3. Năm ứng viên M1–M5 đang được kiểm cuối; ô thứ sáu ghi không có ứng viên đạt.

## Shortlist

| Variant | Nguồn | Đánh giá |
|---|---|---|
| M1 | Text-to-Motion prime 1, retarget_clip | Thả lỏng, chuyển trọng tâm nhẹ |
| M2 | Idle_6 | Chờ lâu, chuyển trọng tâm chậm |
| M3 | Idle_7 | Đứng lệch chân, vai thả lỏng |
| M4 | Idle_11 | Dáng gọn, cử động nhỏ |
| M5 | Idle_12 | Chờ bình thản, nhịp chuyển chậm |

## Validation

Đang chạy gates và tạo owner package. Kết quả cuối sẽ thay phần này.

## Test oracles updated

`tests/npcidle2.test.mjs`: danh sách C1/C2/C3 → C1/C2/C3/M1/M2/M3/M4/M5 theo task NPCIDLE3 bước 3 (giữ C1–C3, thêm shortlist M). Không đổi assertion khác.
`tests/pages/rgclean3b_slice.test.mjs` và `rgclean3d_slice.test.mjs`: trừ đúng một include JSON shortlist, theo ngoại lệ WRITE_SET NPCIDLE3. Giữ byte compare mọi phần còn lại.

## Incidental

`tests/e10_hermetic_census.test.mjs`: một dòng registry cho bounded offline Git reads của test mới; không đổi assertion, theo CENSUS INCIDENTAL 13/11.

STATUS: NO-GO: validation in progress
