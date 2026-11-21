# V2R5KIT1 — bộ chạy phép đo R5
BASE `d3c5d36784496212f403b83d2b726b9516199765`. SHA-256 của runner là `cf1816ac62261f7ec4f1f7d0d2140746eaa5dfedc9282c0fa1a789c196712fc5`.
Người chơi vẫn vào bản mặc định với `V2_DEFAULT=false`. V2DEFbR5 cần chốt lại SHA sau V2FIX3 và đo hành vi, chi phí trên candidate thật bằng Chromium.
Đối chứng Node đạt 24/24 boot và 144/144 view ở cả hai OUT. Đổi byte giữa chừng mở run ID mới. Ca vòng đời giữ đủ 26 attempt, kể cả timeout sau sáu view và retry UNSETTLED.
Phát lại R4 khớp 24/24 phân loại, chỉ 14 boot hợp lệ. Hai lượt T1 thoát 124 sau view thứ sáu. Ở T3, hai lượt dừng tại view thứ năm và sáu lượt thiếu số đo.
G2 trượt trên cặp đo hợp lệ vì SVG là 3/1 ở T0 và panorama là 652 so với trần 650,43 ở T1. Sáu mode server, progress và public có lịch riêng.
Hồi quy đạt 100/100 ở 8 lượt. Selector chạy 87/88 tệp, 1.121 ca đạt, 16 lỗi trùng BASE, 20 ca bỏ qua. Hai lỗi do quy tắc host chặn tín hiệu tới cwd tạm.
Fixture MIG1 của selector còn PID 94301/94302 ở lần kiểm cuối. PID 94301 đã về PPID 1 và có timeout 24 giờ. Bằng chứng ở `selector-host-limit.json`.
Lệnh H/FLIP, raw theo hàng và TAP ở `jobs-out/V2R5KIT1/` trong `HANDOFF.md`, `proof.json` và `regression-summary.json`.
STATUS: GO
