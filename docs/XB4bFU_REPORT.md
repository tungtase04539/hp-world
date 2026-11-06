# XB4bFU — polish, kiểm tra đuôi CPU và chi phí shadow calls (2026-11-06)

Đã giới hạn scan contact ở 32 ứng viên/call, giữ kết quả hội tụ byte-identical, bổ sung culling động theo light-space và bảng đếm theo nhóm, cập nhật checklist XB4H và hợp đồng cut còn thiếu. **Cổng CPU 99,99% chưa đạt: T3/props, T2/props, T1/props.** Cổng nested còn 1 failure thêm theo tên. Không nhận trần 0,3 ms mỗi call đã đạt và không quy toàn bộ đỉnh cho OS/GC.

Base nội dung là snapshot một commit `f9b9906e93018198fae6b7728f16e17146cb19bf`; không có ref `noibo` hay lịch sử XB4b. Hai precondition được chạy trước thay đổi và đều PASS: `grep -q "export function createContactShadows" js/gfx/shadow/contact.js` và `test -f docs/XB4b_REPORT.md`. Primer đã đọc đầu tiên. Không cài gói, không assets game, không mạng ngoài loopback, không push, không sub-agent. Chromium/SwiftShader chỉ dùng scene tổng hợp và số đếm.

Bằng chứng nằm tại `/work/evidence/xb4bfu/`, gồm raw gzip, script tái lập, source hashes, ảnh, log, đối chứng suite và ghi chú tiến độ. Phạm vi có mâu thuẫn trong đề: `cache.js` và báo cáo mới không nằm trong câu allowlist, nhưng được nêu đích danh bởi mục 3 và acceptance. Hai yêu cầu cụ thể đó được coi là ngoại lệ; không sửa tệp nào khác ngoài danh sách và hai đích này.

## 1. Contact: pha, đối chứng và cổng CPU

Mỗi case dùng một tiến trình Node mới: 10.000 props hoặc 1.000 actor branches, 65.536 warm calls và 32.768 mẫu. V3 dùng actor trong ô ±54 m để lấp cap cả T1/T2M; v1/v2 dùng±90m và có thể chưa lấp cap, nên cột active được giữ rõ và không so trực tiếp mean khác input. Props vẫn trong ô ±90 m. Camera đổi giữa hai origin cách 6 m mỗi 512 calls, đủ cho cả roster 128-slice và 32-slice hội tụ. `world.surfaceY` không được cấp trong micro-benchmark này. Mỗi raw row giữ `call,cpuMs,wallMs,refreshSlice,phase,scanned,active,refreshStarted`; không bỏ, winsorize hay lấy trung bình theo batch. R = lời gọi thật sự scan ít nhất một ứng viên; NR = không scan, gồm follow/noop. `commit+follow` là lời gọi đổi front roster; `scan+follow` chưa commit. Cờ pha lấy từ chênh lệch `stats()` ngoài khoảng đo.

Đồng hồ CPU là WASI `clock_time_get(THREAD_CPUTIME_ID=3)`; wall là monotonic. Kiểm tra `clock_control.json` có sleep/worker/main: khi worker đốt CPU, process clock tăng khoảng322 ms còn main-thread clock chỉ khoảng7,6 ms; không nhầm wall hoặc CPU process thành CPU main thread. Mẫu bao gồm overhead đồng hồ, không trừ giá trị control. Các bảng v3 dùng cùng SHA256 harness và cùng vòng `recordCalls` cho warm/đo, gồm mọi timestamp/metadata store và nhánh pha. Các số sau là CPU Node trên AMD EPYC 7J13 64-Core Processor, v24.21.0; không phải frame-time trình duyệt.

Lượt đầu (`cpu_base_initial/`) dùng timestamp BigInt/`hrtime.bigint`, giữ nguyên như bằng chứng. Harness numeric v2 ban đầu của lượt này bỏ metadata stores ở warm, nên một nhánh ghi còn lạnh lúc bắt đầu đo; các số v2 được giữ tại `cpu_base_numeric_initial/`, `cpu_final_numeric/` và `cpu_candidate_exitgate/`, không dùng làm cặp so chính. V3 warm hai pass mặc định 32.768+32.768 calls rồi `recordCalls(samples)` với cùng thân vòng lặp và warm ghi vòng qua các sample arrays. Lượt numeric đọc hai u32 của đồng hồ để tránh cấp phát bốn timestamp BigInt mỗi mẫu; child dùng `--expose-gc --max-semi-space-size=64`, GC trước warm/đo và lưu GC quan sát được. `stats()` vẫn trả object ngoài timer, nên harness không được gọi là không cấp phát. Đối chứng rỗng gọi cùng vòng/timer/stat collection. Hai lượt v3 chạy tuần tự khi không có suite, Chromium hoặc lệnh kiểm tra nặng khác đang chạy. Đối chứng nametag bổ sung được chạy sau khi cặp CPU đã kết thúc.

| Lượt lưu giữ (không dùng làm cặp chính v3) | Workload không đạt p99 +99.99% |
|---|---|
| cpu_base_numeric_initial | T3/props, T3/actors, T2/props, T2/actors, T2M/props, T2M/actors, T1/props, T1/actors |
| cpu_final_numeric | T3/props, T3/actors, T2/props, T2/actors |
| cpu_candidate_exitgate | T2/props, T2M/props, T2M/actors |

### Base — lượt đầu, chưa sửa harness

| Profile/input | Active min..max / cap | CPU mean / p99 / max ms | Wall mean / p99 / max ms | R calls | R max ms | NR calls | NR max ms | Calls >0.3 ms | Calls ≤0.3 ms % | Strict max | p99 + 99.99% |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---|---|
| T3/props | 256..256 / 256 | 0.028704 / 0.084419 / 6.234400 | 0.030365 / 0.093815 / 6.240075 | 5056 | 3.376171 | 27712 | 6.234400 | 41 | 99.874878 | FAIL | FAIL |
| T3/actors | 256..256 / 256 | 0.033775 / 0.071113 / 8.618932 | 0.035648 / 0.074489 / 8.623647 | 512 | 1.893431 | 32256 | 8.618932 | 21 | 99.935913 | FAIL | FAIL |
| T2/props | 192..192 / 192 | 0.029670 / 0.168516 / 4.716755 | 0.031768 / 0.174785 / 4.731569 | 5056 | 3.914560 | 27712 | 4.716755 | 130 | 99.603271 | FAIL | FAIL |
| T2/actors | 192..192 / 192 | 0.024214 / 0.061796 / 7.071300 | 0.026067 / 0.065452 / 7.076538 | 512 | 0.212508 | 32256 | 7.071300 | 34 | 99.896240 | FAIL | FAIL |
| T2M/props | 128..128 / 128 | 0.017399 / 0.043772 / 7.307281 | 0.018962 / 0.046647 / 7.641765 | 5056 | 6.292941 | 27712 | 7.307281 | 27 | 99.917603 | FAIL | FAIL |
| T2M/actors | 120..122 / 128 | 0.014486 / 0.048991 / 7.004774 | 0.016118 / 0.052018 / 7.033939 | 512 | 0.190126 | 32256 | 7.004774 | 9 | 99.972534 | FAIL | FAIL |
| T1/props | 96..96 / 96 | 0.012183 / 0.041147 / 7.166658 | 0.013715 / 0.044373 / 7.170634 | 5056 | 7.166658 | 27712 | 2.122409 | 4 | 99.987793 | FAIL | FAIL |
| T1/actors | 59..61 / 96 | 0.007467 / 0.033874 / 2.117439 | 0.008864 / 0.036497 / 2.441850 | 512 | 0.090931 | 32256 | 2.117439 | 3 | 99.990845 | FAIL | PASS |
| T0/props | 0..0 / 0 | 0.001299 / 0.002855 / 2.972213 | 0.003569 / 0.007052 / 25.749675 | 0 | — | 32768 | 2.972213 | 2 | 99.993896 | FAIL | PASS |
| T0/actors | 0..0 / 0 | 0.001757 / 0.002915 / 5.442855 | 0.003516 / 0.010048 / 5.449899 | 0 | — | 32768 | 5.442855 | 11 | 99.966431 | FAIL | FAIL |

### Base — harness numeric v3, cùng vòng warm/đo với final

| Profile/input | Active min..max / cap | CPU mean / p99 / max ms | Wall mean / p99 / max ms | R calls | R max ms | NR calls | NR max ms | Calls >0.3 ms | Calls ≤0.3 ms % | Strict max | p99 + 99.99% |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---|---|
| T3/props | 256..256 / 256 | 0.027367 / 0.064261 / 3.255645 | 0.028908 / 0.067387 / 3.257882 | 5056 | 0.191129 | 27712 | 3.255645 | 4 | 99.987793 | FAIL | FAIL |
| T3/actors | 256..256 / 256 | 0.028488 / 0.066624 / 0.331261 | 0.030019 / 0.069940 / 0.341328 | 512 | 0.146364 | 32256 | 0.331261 | 1 | 99.996948 | FAIL | PASS |
| T2/props | 192..192 / 192 | 0.023490 / 0.132909 / 7.081829 | 0.025056 / 0.139180 / 7.085331 | 5056 | 2.213741 | 27712 | 7.081829 | 62 | 99.810791 | FAIL | FAIL |
| T2/actors | 192..192 / 192 | 0.020112 / 0.052558 / 1.225137 | 0.021506 / 0.054932 / 1.227843 | 512 | 0.169167 | 32256 | 1.225137 | 1 | 99.996948 | FAIL | PASS |
| T2M/props | 128..128 / 128 | 0.013657 / 0.041097 / 0.251522 | 0.014960 / 0.043932 / 0.255598 | 5056 | 0.172483 | 27712 | 0.251522 | 0 | 100.000000 | PASS | PASS |
| T2M/actors | 128..128 / 128 | 0.014723 / 0.044524 / 5.825184 | 0.016262 / 0.047389 / 5.828905 | 512 | 5.825184 | 32256 | 1.335885 | 3 | 99.990845 | FAIL | PASS |
| T1/props | 96..96 / 96 | 0.011259 / 0.038352 / 0.296075 | 0.012620 / 0.041738 / 0.306992 | 5056 | 0.296075 | 27712 | 0.210163 | 0 | 100.000000 | PASS | PASS |
| T1/actors | 96..96 / 96 | 0.010419 / 0.038792 / 1.346054 | 0.011753 / 0.041887 / 1.348348 | 512 | 0.120456 | 32256 | 1.346054 | 1 | 99.996948 | FAIL | PASS |
| T0/props | 0..0 / 0 | 0.001077 / 0.001693 / 4.143170 | 0.002174 / 0.004108 / 4.161740 | 0 | — | 32768 | 4.143170 | 1 | 99.996948 | FAIL | PASS |
| T0/actors | 0..0 / 0 | 0.001216 / 0.001473 / 1.317350 | 0.004338 / 0.003396 / 16.578087 | 0 | — | 32768 | 1.317350 | 3 | 99.990845 | FAIL | PASS |

### Final — scan tối đa32, harness numeric v3

| Profile/input | Active min..max / cap | CPU mean / p99 / max ms | Wall mean / p99 / max ms | R calls | R max ms | NR calls | NR max ms | Calls >0.3 ms | Calls ≤0.3 ms % | Strict max | p99 + 99.99% |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---|---|
| T3/props | 256..256 / 256 | 0.031034 / 0.063609 / 15.255516 | 0.033555 / 0.066684 / 30.152212 | 20032 | 15.255516 | 12736 | 14.614744 | 12 | 99.963379 | FAIL | FAIL |
| T3/actors | 256..256 / 256 | 0.028981 / 0.067997 / 1.185803 | 0.030548 / 0.071753 / 1.188149 | 2048 | 0.207379 | 30720 | 1.185803 | 2 | 99.993896 | FAIL | PASS |
| T2/props | 192..192 / 192 | 0.022829 / 0.056235 / 5.226491 | 0.024392 / 0.059572 / 5.259170 | 20032 | 5.226491 | 12736 | 3.656517 | 14 | 99.957275 | FAIL | FAIL |
| T2/actors | 192..192 / 192 | 0.020871 / 0.057668 / 4.156423 | 0.022449 / 0.061334 / 4.172010 | 2048 | 0.231014 | 30720 | 4.156423 | 2 | 99.993896 | FAIL | PASS |
| T2M/props | 128..128 / 128 | 0.014704 / 0.038552 / 1.457642 | 0.016151 / 0.041057 / 1.517033 | 20032 | 1.457642 | 12736 | 0.129022 | 1 | 99.996948 | FAIL | PASS |
| T2M/actors | 128..128 / 128 | 0.013145 / 0.039625 / 0.352962 | 0.014550 / 0.042770 / 0.356035 | 2048 | 0.214492 | 30720 | 0.352962 | 1 | 99.996948 | FAIL | PASS |
| T1/props | 96..96 / 96 | 0.013084 / 0.038883 / 4.301426 | 0.014576 / 0.042169 / 4.303827 | 20032 | 4.301426 | 12736 | 0.379271 | 12 | 99.963379 | FAIL | FAIL |
| T1/actors | 96..96 / 96 | 0.011097 / 0.032582 / 0.688431 | 0.012532 / 0.035787 / 0.690370 | 2048 | 0.221415 | 30720 | 0.688431 | 1 | 99.996948 | FAIL | PASS |
| T0/props | 0..0 / 0 | 0.000945 / 0.002233 / 0.048119 | 0.002025 / 0.004378 / 0.139801 | 0 | — | 32768 | 0.048119 | 0 | 100.000000 | PASS | PASS |
| T0/actors | 0..0 / 0 | 0.001166 / 0.001674 / 0.075712 | 0.002563 / 0.003927 / 1.125793 | 0 | — | 32768 | 0.075712 | 0 | 100.000000 | PASS | PASS |

Gate công bố là **p99 ≤0,3 ms VÀ ít nhất99,99% tất cả lời gọi/case ≤0,3 ms**; với32.768 mẫu chỉ cho phép tối đa3 mẫu vượt. Cột strict max vẫn giữ riêng và không đổi nghĩa. Gate này còn FAIL ở T3/props, T2/props, T1/props. P99 và coverage được xét riêng từng case; chúng không chứng minh hard maximum của mọi call. Audit độc lập `cpu_raw_audit.json` PASS 30/30 case/control: tính lại mọi thống kê từ raw, kiểm cờ pha, trần scan 128/32, cap được lấp trong toàn bộ mẫu v3, 64 refresh/commit mỗi workload có contact, cùng source/harness SHA256.

### Empty-loop controls — cùng số mẫu và đường đo

| Lượt | Profile | Empty CPU mean / p99 / max ms | >0.3 ms | ≤0.3 ms % | p99 + 99.99% |
|---|---|---|---:|---:|---|
| Base/BigInt | T3 | 0.001559 / 0.002034 / 8.327524 | 3 | 99.990845 | PASS |
| Base/BigInt | T2 | 0.001085 / 0.002214 / 0.103133 | 0 | 100.000000 | PASS |
| Base/BigInt | T2M | 0.001744 / 0.001803 / 13.230228 | 4 | 99.987793 | FAIL |
| Base/BigInt | T1 | 0.001231 / 0.001964 / 0.271869 | 0 | 100.000000 | PASS |
| Base/BigInt | T0 | 0.001042 / 0.001855 / 0.313167 | 1 | 99.996948 | PASS |
| Base/numeric v2 | T3 | 0.001325 / 0.001864 / 0.234219 | 0 | 100.000000 | PASS |
| Base/numeric v2 | T2 | 0.001242 / 0.001653 / 0.404328 | 2 | 99.993896 | PASS |
| Base/numeric v2 | T2M | 0.001424 / 0.002615 / 2.276879 | 4 | 99.987793 | FAIL |
| Base/numeric v2 | T1 | 0.001342 / 0.003005 / 1.716338 | 1 | 99.996948 | PASS |
| Base/numeric v2 | T0 | 0.001183 / 0.002645 / 0.440206 | 1 | 99.996948 | PASS |
| Final/numeric v2 | T3 | 0.001212 / 0.002494 / 0.180409 | 0 | 100.000000 | PASS |
| Final/numeric v2 | T2 | 0.001094 / 0.001723 / 0.292047 | 0 | 100.000000 | PASS |
| Final/numeric v2 | T2M | 0.001103 / 0.001693 / 1.708413 | 1 | 99.996948 | PASS |
| Final/numeric v2 | T1 | 0.001088 / 0.001844 / 0.199404 | 0 | 100.000000 | PASS |
| Final/numeric v2 | T0 | 0.001576 / 0.001784 / 10.846418 | 3 | 99.990845 | PASS |
| Candidate/v2 exit gate | T3 | 0.001368 / 0.002574 / 1.019982 | 3 | 99.990845 | PASS |
| Candidate/v2 exit gate | T2 | 0.001267 / 0.002205 / 0.449113 | 1 | 99.996948 | PASS |
| Candidate/v2 exit gate | T2M | 0.001315 / 0.001643 / 1.776821 | 1 | 99.996948 | PASS |
| Candidate/v2 exit gate | T1 | 0.001221 / 0.002565 / 0.076954 | 0 | 100.000000 | PASS |
| Candidate/v2 exit gate | T0 | 0.001389 / 0.002274 / 0.253826 | 0 | 100.000000 | PASS |
| Base/numeric v3 | T3 | 0.001023 / 0.002395 / 0.144050 | 0 | 100.000000 | PASS |
| Base/numeric v3 | T2 | 0.001095 / 0.001544 / 0.519584 | 1 | 99.996948 | PASS |
| Base/numeric v3 | T2M | 0.001431 / 0.001893 / 13.164535 | 1 | 99.996948 | PASS |
| Base/numeric v3 | T1 | 0.001091 / 0.001503 / 0.132989 | 0 | 100.000000 | PASS |
| Base/numeric v3 | T0 | 0.001195 / 0.001643 / 0.099516 | 0 | 100.000000 | PASS |
| Final/numeric v3 | T3 | 0.001104 / 0.002234 / 0.051867 | 0 | 100.000000 | PASS |
| Final/numeric v3 | T2 | 0.001098 / 0.001493 / 0.361778 | 1 | 99.996948 | PASS |
| Final/numeric v3 | T2M | 0.001128 / 0.001583 / 0.369894 | 1 | 99.996948 | PASS |
| Final/numeric v3 | T1 | 0.001103 / 0.001784 / 0.196539 | 0 | 100.000000 | PASS |
| Final/numeric v3 | T0 | 0.001072 / 0.002264 / 0.118091 | 0 | 100.000000 | PASS |

Base có đỉnh NR lớn hơn R ở nhiều case; T0/noop và empty control cũng có đỉnh dù không scan/heap. Vì vậy refresh slice không giải thích mọi đỉnh. Control chứng minh đuôi lớn có thể xuất hiện trong đường đo/runtime khi không có công contact; nó **không chứng minh từng đỉnh contact là nhiễu**, mỗi đỉnh workload vẫn phải giữ trong bảng, kể cả khi gate thống kê đạt. GC chỉ được ghi trong cửa sổ đo; dữ liệu này không đủ để gán nguyên nhân cho từng đỉnh hoặc suy ra chắc chắn do OS. Không dùng control để trừ hoặc loại mẫu. Cả hard max lẫn coverage FAIL đều giữ trong bảng.

### Pha final — không gộp commit vào follow

| Profile/input | Pha | Calls | CPU mean / p99 / max ms | >0.3 ms |
|---|---|---:|---|---:|
| T3/props | scan+follow | 19968 | 0.032731 / 0.066375 / 15.255516 | 10 |
| T3/props | commit+follow | 64 | 0.057177 / 0.109485 / 0.109485 | 0 |
| T3/props | follow | 12736 | 0.028240 / 0.057598 / 14.614744 | 2 |
| T3/actors | scan+follow | 1984 | 0.040004 / 0.094156 / 0.207379 | 0 |
| T3/actors | commit+follow | 64 | 0.042953 / 0.081252 / 0.081252 | 0 |
| T3/actors | follow | 30720 | 0.028240 / 0.065874 / 1.185803 | 2 |
| T2/props | scan+follow | 19968 | 0.024235 / 0.057697 / 5.226491 | 7 |
| T2/props | commit+follow | 64 | 0.042750 / 0.077856 / 0.077856 | 0 |
| T2/props | follow | 12736 | 0.020525 / 0.051667 / 3.656517 | 7 |
| T2/actors | scan+follow | 1984 | 0.033956 / 0.089639 / 0.231014 | 0 |
| T2/actors | commit+follow | 64 | 0.039565 / 0.113424 / 0.113424 | 0 |
| T2/actors | follow | 30720 | 0.019987 / 0.055163 / 4.156423 | 2 |
| T2M/props | scan+follow | 19968 | 0.016048 / 0.040606 / 1.457642 | 1 |
| T2M/props | commit+follow | 64 | 0.025118 / 0.046728 / 0.046728 | 0 |
| T2M/props | follow | 12736 | 0.012545 / 0.032561 / 0.129022 | 0 |
| T2M/actors | scan+follow | 1984 | 0.020106 / 0.054422 / 0.214492 | 0 |
| T2M/actors | commit+follow | 64 | 0.018547 / 0.054321 / 0.054321 | 0 |
| T2M/actors | follow | 30720 | 0.012685 / 0.038252 / 0.352962 | 1 |
| T1/props | scan+follow | 19968 | 0.014807 / 0.041648 / 4.301426 | 10 |
| T1/props | commit+follow | 64 | 0.019943 / 0.032612 / 0.032612 | 0 |
| T1/props | follow | 12736 | 0.010349 / 0.031649 / 0.379271 | 2 |
| T1/actors | scan+follow | 1984 | 0.019131 / 0.052128 / 0.221415 | 0 |
| T1/actors | commit+follow | 64 | 0.018076 / 0.050996 / 0.050996 | 0 |
| T1/actors | follow | 30720 | 0.010564 / 0.029726 / 0.688431 | 1 |
| T0/props | noop | 32768 | 0.000945 / 0.002233 / 0.048119 | 0 |
| T0/actors | noop | 32768 | 0.001166 / 0.001674 / 0.075712 | 0 |

Scan 32 là trần công xác định, không phải lời hứa trần thời gian. Heap, thứ tự scan, radius/cap không đổi. Test đóng băng digest lấy từ base trước sửa:1003 ứng viên,4 profile, origin ban đầu và sau dịch chuyển; ma trận và alpha trùng byte sau 32 update (base 8 update). Oracle full-sort độc lập kiểm nearest set; test khác pin tie và front cũ theo actor trong lúc refresh. Với 10.000 ứng viên, độ trễ hội tụ tăng79→313 update; lần đầu chưa có contact tới commit, các lần sau giữ front cũ. Input di động có thể được lấy mẫu ở frame khác. Không hạ cap theo đỉnh nhiễu.

Tái lập:

```sh
node tools/qa/gfx/xb4b_probe.mjs --contact-cpu --cpu-source /work/evidence/xb4bfu/contact_base.js --out /work/evidence/xb4bfu/cpu_base_numeric
node tools/qa/gfx/xb4b_probe.mjs --contact-cpu --out /work/evidence/xb4bfu/cpu_final
```

Runner hiện trả exit1 nếu gate p99/coverage của workload FAIL (control được giữ riêng), nhưng vẫn ghi đủ mọi case/control. Các lượt collection ban đầu chạy trước khi bổ sung exit-code này có thể thoát0; `contact_cpu.json.pass` và các cột FAIL vẫn là kết quả đo, không phải PASS ngầm.

## 2. Culling động và số draw calls

Cache giữ một roster động nội bộ để không duyệt toàn bộ static records cho mỗi cascade. Mỗi update tính world sphere một lần/caster; sphere instance/batch riêng được tính lại khi buffer identity/upload-version/count đổi, skin tính lại theo pose. Không sửa owner sphere, instance buffers hoặc texture XB3. `frustumCulled=false` giữ quyền opt-out của caller. Trước mỗi live draw, proxy được kiểm theo receiver far + margin bảo thủ + caster radius, rồi 6 plane của light camera đã cache. Margin bao toàn bộ light box đã cấp phát, kể cả upstream caster-depth, camera travel và aerial; không cắt ngắn bằng một khoảng cách receiver tùy ý. Candidate fit chưa refresh không được dùng để cull. Static membership/invalidation, dynamic pass count, programs, sampler và API giữ nguyên.

Probe dùng delta `renderer.info.render.calls` trong before/after draw callbacks của từng proxy, giữ callback gốc/BatchedMesh handler. Raw path frame có `dynamicDrawCalls.byGroup` và `byCascade`; tổng nhóm/cascade được assert bằng tổng dynamic và không vượt tổng cache. Cùng scene/schedule của XB4b: dt0,1s, đứng10s, đi bộ30s, xe máy20s; fixed sun và step1,1°/10s. Đây chỉ là **số đếm**, không phải tốc độ GPU.

| Profile | Sun | Đoạn | Total base → final | Today | Dynamic total base → final | Traffic base → final | NPC base → final | Actors / marked final |
|---|---|---|---:|---:|---:|---:|---:|---|
| T3 | fixed | stand | 1000 → 1000 | 891 | 1000 → 1000 | 200 → 200 | 800 → 800 | 0 / 0 |
| T3 | fixed | walk | 3133 → 3133 | 2840 | 3062 → 3062 | 600 → 600 | 2462 → 2462 | 0 / 0 |
| T3 | fixed | motorbike | 1285 → 1136 | 600 | 1070 → 921 | 400 → 251 | 670 → 670 | 0 / 0 |
| T3 | step | stand | 1066 → 1066 | 891 | 1000 → 1000 | 200 → 200 | 800 → 800 | 0 / 0 |
| T3 | step | walk | 3343 → 3343 | 2858 | 3100 → 3100 | 600 → 600 | 2500 → 2500 | 0 / 0 |
| T3 | step | motorbike | 1299 → 1137 | 577 | 1054 → 892 | 400 → 238 | 654 → 654 | 0 / 0 |
| T2 | fixed | stand | 1000 → 1000 | 726 | 1000 → 1000 | 200 → 200 | 800 → 800 | 0 / 0 |
| T2 | fixed | walk | 3133 → 3133 | 2183 | 3061 → 3061 | 600 → 600 | 2461 → 2461 | 0 / 0 |
| T2 | fixed | motorbike | 1509 → 1378 | 222 | 1293 → 1162 | 400 → 269 | 893 → 893 | 0 / 0 |
| T2 | step | stand | 1041 → 1041 | 726 | 1000 → 1000 | 200 → 200 | 800 → 800 | 0 / 0 |
| T2 | step | walk | 3266 → 3266 | 2171 | 3100 → 3100 | 600 → 600 | 2500 → 2500 | 0 / 0 |
| T2 | step | motorbike | 1523 → 1386 | 217 | 1300 → 1163 | 400 → 263 | 900 → 900 | 0 / 0 |
| T2M | fixed | stand | 0 → 0 | 726 | 0 → 0 | 0 → 0 | 0 → 0 | 0 / 0 |
| T2M | fixed | walk | 49 → 49 | 2183 | 0 → 0 | 0 → 0 | 0 → 0 | 0 / 0 |
| T2M | fixed | motorbike | 72 → 72 | 222 | 0 → 0 | 0 → 0 | 0 → 0 | 0 / 0 |
| T2M | step | stand | 16 → 16 | 726 | 0 → 0 | 0 → 0 | 0 → 0 | 0 / 0 |
| T2M | step | walk | 98 → 98 | 2171 | 0 → 0 | 0 → 0 | 0 → 0 | 0 / 0 |
| T2M | step | motorbike | 63 → 63 | 217 | 0 → 0 | 0 → 0 | 0 → 0 | 0 / 0 |

Scene này có traffic/NPC; cột actors/marked trên path bằng0 và được giữ công khai. Check `casterGroups` riêng thêm rồi gỡ một actor tagged và một caster qua `cache.markDynamic`: mỗi caster phải tăng đúng1 call/cascade, rồi trở về counts cũ, không refresh static hoặc tạo program mới. T1/T0: mọi path/caster group bằng0. T2M không có dynamic pass nên culling không đổi calls. T3/T2 giảm calls ở đoạn xe máy do instance batch đã ra khỏi light bounds; đứng/đi bộ không giảm vì caster còn phủ. NPC đã có culling trước đó nên counts không đổi. **Tổng T3/T2 vẫn có thể cao hơn today** do actors cập nhật mỗi frame; không nhận gate giảm tổng công so native đã đạt. Clear/bandwidth atlas và bounds của skin/roster thành phố cần host QA.

## 3. Probe compile và correctness

Lượt đang dùng: `probe_final/probe.json.gz`; renderer `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`; WebGL2, MSAA off,512², một browser, service workers blocked. Baseline ở `probe_base/`; JSON lớn được gzip sau khi thu thập, runner vẫn xuất JSON thường. Source hashes được giữ và phải `sourceUnchanged=true`.

| Profile | Programs warm | Late | Page / shader / HTTP / request errors | Shadow samplers / cap | Contact added |
|---|---:|---:|---|---|---:|
| T3 | 12 | 0 | 0 / 0 / 0 / 0 | 4 / 4 | 0 |
| T2 | 12 | 0 | 0 / 0 / 0 / 0 | 3 / 3 | 0 |
| T2M | 11 | 0 | 0 / 0 / 0 / 0 | 1 / 1 | 0 |
| T1 | 8 | 0 | 0 / 0 / 0 / 0 | 0 / 0 | 0 |
| T0 | 8 | 0 | 0 / 0 / 0 / 0 | 0 / 0 | 0 |

| Profile | Depth m | Accepted / excluded | Matched | Agreement % | Pass |
|---|---:|---|---:|---:|---|
| T3 | 20 | 116 / 5 | 116 | 100.000 | True |
| T3 | 80 | 115 / 6 | 114 | 99.130 | True |
| T3 | 200 | 99 / 22 | 99 | 100.000 | True |
| T2 | 20 | 116 / 5 | 115 | 99.138 | True |
| T2 | 80 | 106 / 15 | 103 | 97.170 | True |
| T2M | 20 | 121 / 0 | 121 | 100.000 | True |

Các bước rotate/actor move/soft/aerial/ground đều 0 new programs sau warm; contact không thêm chương trình `hp-kit-shadow`. Ray/receiver agreement, seam, 24 bước xoay,0,3 texel shift, actor/contact motion, scripted paths và đối chiếu lịch static/native đều PASS ở profile áp dụng. T2M giữ actor khỏi static map; T1 contact-only, T0 không contact/map mới. Ảnh `probe_final/T*_contact.png` là scene tổng hợp; không dùng để nhận look/assets/GPU thành phố. Dữ liệu điểm/ray/seam/pixel delta và per-frame counts đều có trong JSON, không chỉ bảng rút gọn.

```sh
node tools/qa/gfx/xb4b_probe.mjs --out /work/evidence/xb4bfu/probe_final
```

## 4. XB3 cut — still open theo contract gate

Không tạo `cut.js`. `docs/gfx/XB3_MATERIALS.md` mô tả low-level `createPool` và layer table8row, nhưng không công bố đường public từ `library,poolKey` tới colour array texture và layer-table texture thực tế của pool đó. `place`/`info().pools` là metadata; `maskArray` chỉ trả mask. Thiếu cả binding identity/lifetime qua acquire/release/dispose và đường warm registration/lifetime của adapter Mesh/InstancedMesh/BatchedMesh; `registerWarm` chỉ là callback được inject vào constructor. Phần “Still open — XB3 cut depth contract” trong API ghi chính xác các thiếu hụt này, không đặt tên getter tưởng tượng hoặc đọc private uniforms. Zero late-program ở trên chỉ kiểm opaque/token path; XB3 cut vẫn cast solid, chưa được nhận alpha-tested depth đúng.

## 5. Tests, exports và phạm vi

```sh
node --import ./tests/net/register.mjs --test tests/gfx_xb4b*.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
node tools/waterbfs.mjs
```

Shadow:28/28 PASS,0fail, 0.775s (<90s). Chín test mới có scan convergence/tie/front tracking và culling per-cascade/retained fit/upstream/aerial, stale instance/batch bounds + buffer/count changes, skin pose, opt-out/visibility và không tính bounds động vô ích trên T2M. Red-before logs được giữ. Water base/final đều5/5; ảnh cuối ở `water_final/water_debug.png`.

| Nhóm/tree | Tests | Pass | Fail | Cancel | Skip | TODO | Duration s |
|---|---:|---:|---:|---:|---:|---:|---:|
| Root/base | 2138 | 2080 | 18 | 0 | 40 | 0 | 574.445 |
| Root/final | 2147 | 2089 | 18 | 0 | 40 | 0 | 551.382 |
| Nested/base | 2569 | 2455 | 26 | 1 | 80 | 7 | 1037.356 |
| Nested/final | 2569 | 2454 | 27 | 1 | 80 | 7 | 1020.544 |
| Nested/final-initial (giữ cả lỗi) | 2569 | 2454 | 27 | 1 | 80 | 7 | 1048.638 |

Root: 0 lỗi mới theo tên, 0 test mất, 9 test mới. Nested: 1 lỗi mới theo tên, 0 test mất. Đối chiếu dùng tên test, kể cả file-level startup failures, không chỉ trừ tổng fail. Các lỗi đã có trên base do thiếu dependency/asset/Git input và assertion có sẵn được giữ trong `suite_comparison.json`; không cài gói để che chúng. Lượt bổ sung đầu bị kẹt trên base trong `tests/net/interior_lifecycle.test.mjs`, được dừng sau hơn4 phút và giữ tại `tests_nested_base_initial_hang.txt`; không sửa mã lifecycle ngoài phạm vi. Nested suite được chạy riêng trên worktree base nội dung và tree final, cùng loader/concurrency1 và `--test-timeout=90000`, để bao hết 361 tệp trong các thư mục con của `tests/` ngoài root.

Lượt nested final đầu có thêm1 failure theo tên: `ROADS_DT thật: dựng lưới ≤150ms` (base134,909ms CPU, final194,990ms). Không sửa hoặc nới test đó. Test, loader, helper CPU, `roadprobe.js`, `xsection.js` và `mapdata.js` giữ cùng SHA256; test này không import shadow. Đối chứng3 cặp được chạy tuần tự và yên sau root suite:

| Lượt đối chứng | Base CPU build ms / exit | Final CPU build ms / exit |
|---|---|---|
| 1 | 121.746 / 0 | 205.730 / 1 |
| 2 | 122.725 / 0 | 121.830 / 0 |
| 3 | 122.016 / 0 | 149.743 / 0 |

Một retake sau đối chứng bị SIGTERM (tool exit143) sau1006 test records, trước summary; nguồn tín hiệu chưa rõ. Log dở `tests_nested_final_repeat_aborted.txt` và metadata được giữ, không tính là PASS hoặc một suite hoàn tất. Retake được khởi chạy lại và theo dõi tới summary; bảng giữ cả hai lượt final đầy đủ, không thay PASS cho failure trong log đầu. Chi tiết ở `suite_nested_comparison_initial.json`, `road_control/summary.json` và các log đi kèm. Chỉ dùng kết quả đối chiếu thực tế trong `suite_nested_comparison.json` cho cổng lượt cuối; giới hạn timing của test cũ vẫn được công khai. `server/test/` cần dependency không được cấp trong hộp; không cài hoặc nhận đã chạy nhóm đó.

Gate nested cuối **chưa đạt**: `0 cấp phát mỗi khung ở vòng nóng (96 người đi trong đám đông dày) — nametags.js và remote_avatars.js` FAIL, đo 333,6 B/frame so ngưỡng 64 (base 31,573; final đầy đủ đầu 34,960 đều PASS). `ROADS_DT` trong lượt cuối PASS 143,576 ms CPU. Hai cặp đối chứng nametag định trước được chạy sau benchmark CPU:

| Đối chứng nametag | Base B/frame / exit | Final B/frame / exit |
|---|---|---|
| 1 | 28.213 / 0 | 30.427 / 0 |
| 2 | 29.413 / 0 | 333.253 / 1 |

SHA256 của test, helper, loader, hai module nametag/avatar, constants/quant và vendor Three đều trùng base/final; không module shadow nào được nối vào game. Lỗi cấp phát vẫn tái hiện ở một lượt final cô lập, nên không gọi toàn bộ suite đạt hoặc quy chắc cho nhiễu. Giữ `nametags_control/summary.json` cùng mọi log; không sửa test hay runtime nametag ngoài allowlist và không chạy lại cả suite để chọn một lượt đẹp.

`verification.json` kiểm cả9 khai báo export/signature giữ nguyên từng dòng; `csm.js` và `index.js` giữ nguyên byte. `stats()`/`info()` và các method trả về không thêm field public; culling/telemetry dùng state nội bộ hoặc probe. **Bảy regex PROVIDES nguyên văn không có trong snapshot/attachment**: báo cáo cũ chỉ tham chiếu `spec_provides.txt` ngoài repo. Đã yêu cầu các dòng nguyên văn bất đồng bộ; không tự tạo7 regex thay thế rồi nhận là bộ gốc. Giữ9 declaration là kiểm độc lập mạnh về symbol, nhưng lượt chạy đúng literal7 regex còn cần bộ gốc.

`KNOWLEDGE.md` giữ nguyên prefix base, chỉ append một section `## XB4bFU (2026-11-06)` cuối tệp. API docs có checklist XB4H đánh số với symbol chính xác và bẫy stale static shadow. Không sửa shader/vendor/budget/material source, dependency, asset, symlink hoặc các tệp cấu hình bị cấm. Diff chỉ có contact/cache,2 test mới,2 probe files,2 tài liệu XB4b, report mới và KNOWLEDGE; hai ngoại lệ phạm vi được giải thích ở đầu. Commit tiếng Việt với trailer đúng yêu cầu; không push.

Còn mở: coverage CPU T3/props, T2/props, T1/props; gate nested có 1 failure thêm theo tên; bộ7 PROVIDES nguyên văn; hợp đồng XB3 cut (defer hợp lệ theo đề); QA look/GPU/scene thật của XB4H. Không dùng SwiftShader timing làm bằng chứng hiệu năng.

STATUS: PARTIAL
