# GPU-2SLOT — 26/10/2026

Thực hiện trên nhánh `gpu-2slot`; không push/phát hành, không dùng tác tử con.

- Mỗi GPU có hai thư mục khóa độc lập: khóa `.lock` cũ là khe 1, `.lock.2` là khe 2. `HPW_GPU_SLOTS` mặc định 2, nhận 1/2; giá trị khác dùng 1, không vượt 2. Giữ PID tái nhập, khóa con, heartbeat, thu hồi khóa chết và chờ máy chủ live. Tái nhập khe 2 tìm theo PID qua cả hai thư mục.
- Watchdog dùng cùng giới hạn, đếm theo `--hpw-slot=`, giữ bản cũ nhất và đóng Chrome thừa. `gpu_safety.ps1` đọc System/Application 30 phút gần nhất: Display/nvlddmkm/amdkmdag ID 4101/14/13, hoặc thông báo LiveKernelEvent 141/117. Có lỗi → ghi cờ `%LOCALAPPDATA%/hpworld/gpu_slots_override=1` và log. Cờ bền, không tự xóa; gpulock đọc lại mỗi lượt xin khóa. Cần khởi động watchdog từ phiên bản mới sau khi tích hợp.
- Hạ khe không cưỡng bức xóa khóa đang có chủ; watchdog giảm Chrome đang chạy. gpulock chờ chủ khe 2 thoát trước khi cấp khe 1 mới. Mã cũ vẫn dùng khe 1; nó không biết khe 2 hay cờ mới, nên watchdog mới là lớp bảo vệ cho các tiến trình dùng mã cũ.

Kiểm chứng:

- `node --check`: gpulock, smoke runner, test khóa đạt; PowerShell parser đạt.
- `node --test tests/gpu_slots.test.mjs tests/npc4_gpulock.test.mjs`: 2/2 đạt. Tiến trình thật kiểm hai chủ cùng GPU, chủ thứ ba chờ, thu hồi chủ chết, khóa cũ chiếm khe 1, khóa con của khe 2 tuần tự, cờ hạ khe, giới hạn env/default và iGPU/dGPU độc lập.
- `powershell -NoProfile -File tests/gpu_safety.test.ps1`: đạt. Fixture nhận đủ 5 lỗi đồ họa, bỏ 2 sự kiện khác; ghi cờ/log; watchdog đóng đúng Chrome mới khi mặc định/1/giá trị vượt trần/TDR.
- `node --test tests/pages/*.test.mjs tests/wave7*.test.mjs`: **79 đạt, 1 skip, 0 lỗi**, log `GPU2_TESTS.log`. Lượt đầu chạy trước khi cài esbuild có 1 lỗi dependency; lượt sau cài dependency đạt toàn bộ phần không skip.

Thử thật dùng `tools/qa/gpu2_smoke.mjs`, bốn tiến trình `openGame` từ `launch.mjs`, game lite, cổng10490, hai Chrome/GPU. Kiểm Event Log trước và mỗi3s; khi có TDR ghi cờ rồi dừng cây tiến trình của lượt thử. Đầu ra `GPU2_SMOKE.json`. Worktree cần `npm ci` tại tools/qa; asset local tham chiếu từ worktree phaseC/wt, không đưa asset vào commit. Các lượt thiếu dependency/asset hoặc HTTP backlog nhỏ đã dừng, không tính là đạt. Runner dùng HTTP backlog128 để tránh Windows từ chối tải module khi bốn Chrome khởi động cùng lúc.

**GPU thật đạt:** 00:52:44–00:55:26 giờ VN ngày26/10; sau khi cả bốn game boot, giữ đồng thời **123126 ms**. Hai renderer AMD Radeon890M D3D11, hai renderer NVIDIA RTX4060 Laptop D3D11; cả bốn TIER1/lite, boot24,5–26,0s, lỗi JS lúc boot `[]`. Event Log trước/trong lượt thử không có TDR/LiveKernelEvent phù hợp; không đặt cờ hạ khe. Runner đã đóng bốn Chrome, server và watchdog của lượt thử. `GPU2_SMOKE.json` là bằng chứng lượt đạt cuối.

Thử ngắn không chứng nhận ổn định lâu dài hay loại trừ BSOD 0x133. Watchdog chỉ bảo vệ khi đang chạy bản mới; việc tích hợp vào nhánh tổng hợp/khởi động watchdog thường trực nằm ngoài commit này.
