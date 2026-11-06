# Chỉ mục công cụ QA CD9

Các tệp `tools/qa/traffic_cd9_*` được giữ phẳng có chủ ý. Công cụ CD10 và các đợt tiếp nối nhập hoặc chạy bằng đúng tên hiện tại; không chuyển hay đổi tên chúng.

Cột **Box only** ghi Có nếu tệp dùng `/work/...`, `fcntl`, `ps`, hoặc nhập helper Python phụ thuộc môi trường đó. Các runner ESM nhận root/output từ tham số vẫn cần loader Node của bộ test khi nhập mô-đun trình duyệt. Đây là chỉ mục; không tự chạy lại các lô lịch sử.

| Đường dẫn | Ngôn ngữ | Mục đích từ đầu tệp | Box only |
| --- | --- | --- | --- |
| [tools/qa/traffic_cd9_ablate.py](../traffic_cd9_ablate.py) | Python | Replay each reviewed repair alone, only after the combined 66-job batch. | Có — qua helper Python dùng traffic_cd9_run |
| [tools/qa/traffic_cd9_analyze.py](../traffic_cd9_analyze.py) | Python | Raw-derived CD9 comparisons, including stdlib-only historical cell streaming. | Có — qua helper Python dùng traffic_cd9_run |
| [tools/qa/traffic_cd9_audit.py](../traffic_cd9_audit.py) | Python | Audit final CD9 coverage and gates from retained raw outputs and test logs. | Có — qua helper Python dùng traffic_cd9_run |
| [tools/qa/traffic_cd9_cityx_audit.mjs](../traffic_cd9_cityx_audit.mjs) | JavaScript ESM | Recompute CITYX's road audit after a core-only rendering change. A manifest update is allowed only when every shipped extension road mesh is identical. | Không — không có /work, fcntl, ps hoặc helper box |
| [tools/qa/traffic_cd9_diagnostic.mjs](../traffic_cd9_diagnostic.mjs) | JavaScript ESM | Supplemental native stationary/cycle log. The ten frozen headline files are untouched. This sampler is checked against the supplied CD8 native logs. | Không — không có /work, fcntl, ps hoặc helper box |
| [tools/qa/traffic_cd9_motion.mjs](../traffic_cd9_motion.mjs) | JavaScript ESM | Read-only 10 Hz pose observer. Same production fleet, clock, map and seeds on each source. | Không — không có /work, fcntl, ps hoặc helper box |
| [tools/qa/traffic_cd9_perf.mjs](../traffic_cd9_perf.mjs) | JavaScript ESM | Serial runner measures update() only; hash construction is outside timed calls. | Không — không có /work, fcntl, ps hoặc helper box |
| [tools/qa/traffic_cd9_perf.py](../traffic_cd9_perf.py) | Python | Four adjacent alternating AB/BA pairs per tier, with no other simulation. | Có — trực tiếp: /work, fcntl hoặc ps |
| [tools/qa/traffic_cd9_perf_extend.py](../traffic_cd9_perf_extend.py) | Python | One predeclared four-pair TIER 2 extension; retain every original sample. | Có — trực tiếp: /work, fcntl hoặc ps |
| [tools/qa/traffic_cd9_report.py](../traffic_cd9_report.py) | Python | Generate the reviewable CD9 notebook exclusively from raw-derived summaries. | Có — trực tiếp: /work, fcntl hoặc ps |
| [tools/qa/traffic_cd9_run.py](../traffic_cd9_run.py) | Python | Linux CD9 runner: immutable sources, original plan, frozen observer, streamed gzip. | Có — trực tiếp: /work, fcntl hoặc ps |
| [tools/qa/traffic_cd9_signal_geometry.mjs](../traffic_cd9_signal_geometry.mjs) | JavaScript ESM | Pure geometry evidence; no fleet or simulation frames. | Không — không có /work, fcntl, ps hoặc helper box |
| [tools/qa/traffic_cd9_snapshot.py](../traffic_cd9_snapshot.py) | Python | Seal an unmeasured local prototype, retaining its complete base-relative patch. | Có — qua helper Python dùng traffic_cd9_run |
| [tools/qa/traffic_cd9_tests.py](../traffic_cd9_tests.py) | Python | Serial Linux test runner retaining every actual failure and timeout. | Có — qua helper Python dùng traffic_cd9_run |

**Thao tác ghi:** `traffic_cd9_cityx_audit.mjs` ghi lại `content/cityx/manifest.json` khi kiểm đạt và có `--write`. Bản hiện tại mặc định chỉ đọc; nó kiểm từng mesh đường mở rộng trước khi cập nhật bộ đếm audit. Xem `KNOWLEDGE.md`, mục phản biện CD9, điểm (3), và điều kiện ghi hiện tại trong chính script.

## Các nơi còn dùng tên phẳng

Danh sách dưới đây lấy từ `grep -l traffic_cd9_ tools/qa/cd1*/*`; phân biệt import/chạy script với tham chiếu tài liệu hoặc tên test. `cd10/perf.py` nhập `traffic_cd9_perf.py` và gọi `traffic_cd9_perf.mjs` theo đường dẫn hiện tại.

| Tệp | Tên được tham chiếu | Loại |
| --- | --- | --- |
| [tools/qa/cd10/README.md](../cd10/README.md) | `traffic_cd9_tests.py` | tham chiếu tài liệu/tên test |
| [tools/qa/cd10/analyze.py](../cd10/analyze.py) | `traffic_cd9_analyze`, `traffic_cd9_tests` | import/chạy script |
| [tools/qa/cd10/audit.py](../cd10/audit.py) | `traffic_cd9_analyze` | import/chạy script |
| [tools/qa/cd10/collect.py](../cd10/collect.py) | `traffic_cd9_analyze` | import/chạy script |
| [tools/qa/cd10/common.py](../cd10/common.py) | `traffic_cd9_run` | import/chạy script |
| [tools/qa/cd10/conclude.py](../cd10/conclude.py) | `traffic_cd9_analyze` | import/chạy script |
| [tools/qa/cd10/isolate.py](../cd10/isolate.py) | `traffic_cd9_run` | import/chạy script |
| [tools/qa/cd10/motion.py](../cd10/motion.py) | `traffic_cd9_run` | import/chạy script |
| [tools/qa/cd10/package.py](../cd10/package.py) | `traffic_cd9_analyze` | import/chạy script |
| [tools/qa/cd10/perf.py](../cd10/perf.py) | `traffic_cd9_analyze`, `traffic_cd9_perf`, `traffic_cd9_perf.mjs` | import/chạy script |
| [tools/qa/cd10/report.py](../cd10/report.py) | `traffic_cd9_analyze`, `traffic_cd9_report` | import/chạy script |
| [tools/qa/cd10/reproduce.py](../cd10/reproduce.py) | `traffic_cd9_analyze` | import/chạy script |
| [tools/qa/cd10/run.py](../cd10/run.py) | `traffic_cd9_run` | import/chạy script |
| [tools/qa/cd10/slot.py](../cd10/slot.py) | `traffic_cd9_run` | import/chạy script |
| [tools/qa/cd11/ablate.py](../cd11/ablate.py) | `traffic_cd9_run` | import/chạy script |
| [tools/qa/cd11/focused.py](../cd11/focused.py) | `traffic_cd9_run` | import/chạy script |
| [tools/qa/cd11/report.py](../cd11/report.py) | `traffic_cd9_report` | import/chạy script |
| [tools/qa/cd11/shared.py](../cd11/shared.py) | `traffic_cd9_analyze` | import/chạy script |
| [tools/qa/cd12b/final_report.py](../cd12b/final_report.py) | `traffic_cd9_analyze`, `traffic_cd9_tests` | import/chạy script |
| [tools/qa/cd12c/final_checks.py](../cd12c/final_checks.py) | `traffic_cd9_cityx_audit.mjs` | import/chạy script |
| [tools/qa/cd12c/package.py](../cd12c/package.py) | `traffic_cd9_stopbar` | tham chiếu tên test |
| [tools/qa/cd12c/probe.py](../cd12c/probe.py) | `traffic_cd9_run` | import/chạy script |
| [tools/qa/cd12c/report.py](../cd12c/report.py) | `traffic_cd9_analyze` | import/chạy script |
| [tools/qa/cd12d/diagnosis.py](../cd12d/diagnosis.py) | `traffic_cd9_run` | import/chạy script |
| [tools/qa/cd12d/probes.py](../cd12d/probes.py) | `traffic_cd9_run` | import/chạy script |
| [tools/qa/cd12d/validate.py](../cd12d/validate.py) | `traffic_cd9_tests` | import/chạy script |
| [tools/qa/cd12e/accept.py](../cd12e/accept.py) | `traffic_cd9_analyze` | import/chạy script |
| [tools/qa/cd12e/confirm.py](../cd12e/confirm.py) | `traffic_cd9_tests.py` | import/chạy script |
| [tools/qa/cd12e/finish.py](../cd12e/finish.py) | `traffic_cd9_tests.py` | import/chạy script |
| [tools/qa/cd12e/locks.py](../cd12e/locks.py) | `traffic_cd9_run` | import/chạy script |
| [tools/qa/cd12e/raw_equal.py](../cd12e/raw_equal.py) | `traffic_cd9_analyze` | import/chạy script |
| [tools/qa/cd12e/resume_suite.py](../cd12e/resume_suite.py) | `traffic_cd9_run` | import/chạy script |

Đối chiếu chỉ mục và số tệp: `git ls-files tools/qa | grep "^tools/qa/traffic_cd9_"`. Không thay đường dẫn để gom thư mục.
