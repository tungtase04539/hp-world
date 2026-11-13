# M1b — ô hộp xám Đồ Sơn và ngân sách theo TIER

Base/HEAD trước sửa: `d67d1658e7e03846b64a63d5b0168f1f097e0e17`; nhánh giao việc `mac/M1b`. Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/M1b`. Chỉ dữ liệu và công cụ Node ngoại tuyến; toàn bộ js/**, index.html và Pages manifest giữ nguyên.

Commit mã/dữ liệu được kiểm NX112: `4720f301dd2a18132221a2a11087d10a7faa4d6b`; commit tiếp theo chỉ chốt báo cáo. Content, server/src và js/shared của bản giao giống các Git blob đã kiểm.


## Kết quả dữ liệu và nguồn

- 107 ô 450 m; 12.621 footprint thật được chấp nhận từ 47.091 dòng Overture release 2026-09-23.0. Bốn tệp đính kèm khớp bytes và SHA-256; cả 47.091 centroid nằm trong bbox yêu cầu ±50 m, 0 ngoài/0 không đọc được. H0 sidecar ghi bbox và lệnh reproduce của extract vành cũ; CSV thực tế có centroid bbox {"west":106.71063171377611,"south":20.66633240748454,"east":106.82072134537091,"north":20.794172190989304}. Giữ nguyên inputs; SOURCE lưu hash sidecar, bbox được đo và finding này.
- OSM: 122 → 2859 mảnh đường, thêm 2737; 16 mảnh bờ biển giữ nguyên. Toàn bộ đường/bờ biển M1a và source hash cũ khớp từng giá trị; thêm hash/raw provenance highway H0. ODbL 1.0, CDLA-Permissive-2.0, CC-BY-4.0/ODbL và attribution được ghi trong hai SOURCE giống hệt nhau.
- Hai lần sinh cùng input: 108 tệp khớp từng byte (run1.sha/run2.sha). Sau đó chỉ ghép tier vào manifest và thêm SOURCE/budget. Tổng content: 9129565 byte (8.707 MiB) ≤ 24 MiB; riêng gzip ô 8386024 byte. Ô lớn nhất 24,35: 213920 byte ≤ 1 MiB.
- 1192302 đỉnh mesh; r nhỏ nhất 10000.001600435 m, footprint r nhỏ nhất 10040.789124754 m; ngưỡng 9.999,99 m. Mọi record có hash id Overture, không đưa name/colour/material từ CSV vào cell. BrandHits trên từng JSON kể cả nội dung giải nén = []; không có ký tự /[À-ỹ]/u trong content.
- Histogram đối chiếu trực tiếp record trong ô và D9 cho đủ sáu section + town_core: sai lệch lớn nhất 0.002214022 ≤ 0,10; không có nhóm n < 10. Chi tiết histogram.tsv và small_groups.json.

| Lý do loại theo thứ tự hợp đồng M1a | Dòng |
|---|---:|
| invalid | 2 |
| radius | 2842 |
| outsideCell | 30026 |
| width | 81 |
| carriageway | 1498 |
| water | 21 |
| accepted | 12621 |

Không đổi thuật toán nhận/loại footprint để đạt ngân sách; tổng bảng = 47.091.

## Ngân sách hình học và instance caps

Ba số mỗi cột là triangles / calls / decoded geometry bytes; byte gzip không dùng làm chi phí resident.

| Profile | TIER | Ô resident tối đa | Bán kính m | Tổng cho phép | Mỗi ô = floor(tổng/ô) | fits |
|---|---:|---:|---:|---|---|---|
| T3 | 3 | 20 | 900 | 500000 / 160 / 83886080 | 25000 / 8 / 4194304 | true |
| T2 | 2 | 12 | 700 | 300000 / 96 / 50331648 | 25000 / 8 / 4194304 | true |
| T2M | 2 | 12 | 700 | 300000 / 96 / 50331648 | 25000 / 8 / 4194304 | true |
| T1 | 1 | 6 | 520 | 140000 / 48 / 25165824 | 23333 / 8 / 4194304 | true |
| T0 | 0 | 4 | 420 | 80000 / 32 / 16777216 | 20000 / 8 / 4194304 | true |

| Profile | Cực đại mỗi ô đo từ buffer | Cực đại cửa sổ path50 |
|---|---|---|
| T3 | 9565 / 3 / 688680 | 101080 / 60 / 7277760 |
| T2 | 9565 / 3 / 688680 | 69681 / 36 / 5017032 |
| T2M | 9565 / 3 / 688680 | 69681 / 36 / 5017032 |
| T1 | 8215 / 3 / 591480 | 32542 / 18 / 2343024 |
| T0 | 8215 / 3 / 591480 | 25618 / 12 / 1844496 |

Mỗi metric cửa sổ lấy cực đại riêng, ghi đủ vị trí/chainage/cell keys trong budget.windows.worstAt và windows.tsv. Chọn các ô gần nhất theo khoảng cách tới hình vuông, hòa thì khoảng cách tới tâm rồi key, trong radius và giới hạn số ô. Chỉ mẫu path50 có r ≥ 10.000 m.

T3/T2/T2M giữ ground 15 m; T1/T0 tính lưới 30 m (15 × 15), cùng phép cắt r=10 km bảo thủ của M1a. M1c dựng biến thể ground này từ cell; buildings và roads chỉ có một LOD, buffer không đổi. T2M dùng TIER 2 geometry và caps D9 T2M tạm thời, chờ H4 đo điện thoại thật.

| Profile | corridorItemsPerCell | aerators | pondLamps |
|---|---:|---:|---:|
| T3 | 220 | 60 | 40 |
| T2 | 180 | 40 | 30 |
| T2M | 90 | 16 | 16 |
| T1 | 50 | 0 | 8 |
| T0 | 20 | 0 | 0 |

budgetRows lấy cityxBudget và caps D9 hiện có; PROFILE_TIER đúng T3:3/T2:2/T2M:2/T1:1/T0:0. budget.json có đủ profiles/cells/windows/fits/ringSeam; mỗi hàng manifest có file và tier.T3/T2/T2M/T1/T0. CLI --write và --check có main guard; import không chạy CLI. Đối chứng âm trong bản sao evidence: T1 29.629 > 23.333 triangles/ô, cả --write và --check exit 1 sau khi đã tính lại hash/cost/tier (budget_negative.json).

## Cờ tắt, mối nối và khoảng trống

Pages selectFiles trước/sau cùng 1469 tệp, cùng hash danh sách; changed ∩ payload = ∅. js/mapdata.js object trước/sau `6c9721f6a6aec19dde93b2d2b669354a63f6c8d0`; changed ∩ STREET_PLAN_SOURCE_PATHS = ∅. tools/pages_manifest.json không được sửa và không chọn content/doson.

Seam cells: `10,19`, `11,18`, `11,19`, `9,19`, đều thuộc sectors.json. Cut [4780, 8792], rCut 10.000; stub 7.635047698 m thuộc M1d. `co-residency with ring B decided by M1d/H4; RING_BUDGET fits:false`. Chỉ cấp bằng chứng CPU cho Đồ Sơn riêng; không kết luận seam với R2, co-residency vành, GPU, hình ảnh hoặc owner approval.

Dressing, km posts, ao/đầm và landmarks thuộc các gói sau. Cờ runtime vẫn OFF; M1c sở hữu loader sau ?doson=1. Bật mặc định LITE/iOS cần H4 trên máy thật; không suy FPS hoặc ngân sách ring từ bảng này.

## Kiểm thử và bằng chứng

- A0: đọc CLAUDE/KNOWLEDGE phần liên quan, M1_CONTRACT và D9 §3/§4/§12; 11 source REQUIRES/REQUIRES_NOT đạt trên SHA ghim (requires.json). REQUIRES_LOG do host kiểm; Mac không đọc hoặc tạo final_gate.log. A1 census trước sửa: census.txt.
- Test viết trước: base_red.tap có 0 đạt/9 lỗi/0 skip; assertion đầu đúng `M1b no Đồ Sơn cells`. Đối chứng detached BASE giữ mã gốc, chỉ chép test mới: base_reproduction.tap có 0 đạt/12 lỗi/0 skip, gồm cả ba ca đỏ của ngoại lệ sửa M1a; không SyntaxError hoặc timeout.
- A2: attach_check.json, osm_regenerate.log/osm_check.log, osm_preservation.json, run1.sha/run2.sha, determinism.json. A3 plain Node: 26/0/0 và preload register: 26/0/0; final.tap/final_preload.tap; budget_check.json ok=true, breaches=[]; cells.tsv/windows.tsv/histogram.tsv/rejections.tsv.
- A4: flagoff.txt và incidental.diff. A5 hồi quy chỉ định: 46 đạt/0 lỗi/0 skip (regression.tap); ci_brand_grep, check_i18n_content --ci, check_i18n_js --ci đều exit 0. JS i18n còn 9.071 finding của ratchet hiện có, lệnh CI vẫn exit 0; không sửa baseline hoặc nguồn JS.
- Bộ chọn: `TEST_SELECT pass=716 fail=4 files=47 ms=971120 skip=8`. selection.json/selector_run.log; script Mac-attach và đường dẫn primer host có cùng SHA-256 db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43. Không chạy full suite. Lượt --run trước commit chạm dl 1800 sau khi root+net (30 tệp) và v2 (20 tệp) hoàn tất, vì các watchdog Linux /proc bị kẹt trên Mac. Tiếp tục đúng 47 tệp còn lại bằng runTests của chính script đính kèm, không chọn thêm hoặc chạy full suite. Tổng trước commit: 1.218 đạt/20 lỗi/10 skip; 18 lỗi có toàn bộ thông báo assertion/error chuẩn hóa giống BASE và test source giống byte. Hai lỗi NX112 yêu cầu content khớp HEAD được giải quyết bằng commit dữ liệu; chạy lại đúng file trên worktree sạch đạt 6/0/0, không sửa test hoặc assertion. Probe NXJ được chọn thử native headless + gpulock/Metal nhưng không lấy được GPU lease; cùng lỗi timeout trên BASE, không có kết luận GPU.
- A6/final review: provides.json, self_review.md, git diff --check và diff --stat. Bản báo cáo ở docs và jobs-out giống byte. Commit chỉ WRITE_SET và các ngoại lệ có tên bên dưới; không push/deploy/install/download/paid API.

## Base/env của regression selector

| Tệp | Ca | Nguyên nhân giống BASE | Bằng chứng BASE |
|---|---:|---|---|
| tests/fix2fu_watchdog.test.mjs | 3 | ENOENT scandir /proc | base_watchdog.tap |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | Python prctl không có trên Darwin | base_nx86.tap |
| tests/v2/fixtures/nxjc/rendered.test.mjs | 2 | GPU lease timeout, 3 slots busy; headless admission | base_origin.tap |
| tests/v2/i1e_activation.test.mjs | 1 | ENOENT scandir /proc | base_i1e.tap |
| tests/v2/nx07_migration_scope.test.mjs | 2 | supervisor yêu cầu Linux /proc/prctl | base_nx07.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Linux supervisor/startup cancellation | base_nx75.tap |
| tests/pages/build_pages.test.mjs | 2 | refusal của release plan và dry-run với stub_wrangler | base_pages.tap |

base_env_comparison.json đối chiếu nguyên thông báo assertion/error sau khi chỉ chuẩn hóa root và tên scratch; đủ 18/18 giống nhau và source test giống byte. Các lệnh BASE dùng detached worktree tại SHA ghim; worktree đã được gỡ sau đối chiếu. Watchdog cũ kẹt tại /proc được dọn chỉ theo PID, birth/ancestry và cwd đã xác minh thuộc phiên này; bằng chứng owned_*_cleanup/finish/hard.json. Không giải phóng GPU lock hoặc tác động tiến trình job khác.

Hai assertion NX112 về tracked Git blobs là điều kiện cần content đã commit, không gộp vào base/env. Lượt selector trước commit có đúng lỗi này; sau commit mã/dữ liệu, đúng file server/test/nx112_u18_cohort.test.js đạt 6/0/0, không đổi assertion. Dry-run Pages dùng tests/pages/stub_wrangler.mjs; không chạy Wrangler thật, không đọc tài khoản Cloudflare hoặc phát hành.

## Incidental (so với BASE ghim)

1. tools/data/doson_osm.mjs: dữ liệu H0 là Overpass out body (3.038 way, 18.914 node, 0 way.geometry); M1a bỏ toàn bộ way này. Giải tham chiếu node, báo lỗi khi thiếu node; bổ sung các lớp HW trong nhánh hw, giữ whitelist đường M1a. Thêm CLI --base để bổ sung package đã chuẩn hóa vì raw M1a không được ship, giữ byte-value đường/bờ và hash cũ. Ca đỏ→xanh nối cuối m1a_doson.test: `M1b real Overpass out-body highways resolve node references for every fetched class` và `M1b CLI supplements the committed normalized base without the absent raw M1a extracts` (m1a_fix_red.tap, m1a_fixes_green.tap, base_reproduction.tap).
2. tools/gen_doson.mjs: base64 số tạo token ngẫu nhiên được brandHits nhận nhầm, tái hiện bằng fixture repo (m1a_encoding_red.tap). Escape ký tự đầu và dấu +/ trong chuỗi buffer bằng JSON Unicode; giá trị sau parse và toàn bộ typed buffer của cả 107 ô giữ nguyên tuyệt đối (encoding_geometry_identity.json). Không đổi geometry, nhà, family, roads hoặc thuật toán reject. Ca đỏ→xanh nối cuối m1a_doson.test: `M1b generated numeric buffers cannot masquerade as brand text in cell JSON`.
3. tests/doson/m1a_doson.test.mjs: chỉ nối ba ca trên; giữ nguyên assertion cũ. Không có incidental census/registry/snapshot fixture.

Diff BASE đầy đủ của ba tệp: incidental.diff. Hai tools này là đúng ngoại lệ được TASK cho phép khi dữ liệu thật lộ lỗi.

## SHA-256

| Artifact | SHA-256 |
|---|---|
| H0 MANIFEST | 7def5151a7c0ac5b01bae983ad5add9aea0d183b573358e86442f6952b081e51 |
| Overture CSV | 507d2d354a1142624ae279fe6d5ddf4c638e6df08aea5bd097ba705aef100899 |
| OSM package | 6c2612b136f4ff90ceb9527f754bc012700640d6b3b3d32f800054369c145761 |
| SOURCE (hai bản) | d0070f03d8f999d6b9cb754f4f2c3c33daa10162d3125d0f12877af4704747e6 |
| manifest sinh, trước tier | 87021578ba090c20fcc982054a025b01d5f6ad73e8d1cf9ce300148d925bbd18 |
| manifest đã ghép tier | 2fd7212a47487fe2b7d211190fb596305c06e7d42f73e83706eb0f8d52f0392c |
| budget | 9c39d0e8e7b15044a63d10e63015311d07bae38d0ddaeb48f8d880b56ff8cead |

## M1b (2026-11-13)

Kiểm centroid từ WKT thật trước khi tin bbox trong sidecar; checksum chỉ chứng minh bytes, không chứng minh extract đúng vùng. Overpass out body cần join way.nodes với node lon/lat; không im lặng bỏ mạng đường khi thiếu geometry. Brand grep trên JSON phải phân biệt buffer số: JSON escaping có thể giữ nguyên mọi byte giải mã mà không sinh token chữ ngoài ý muốn. Giữ ngân sách CPU tách khỏi nghiệm thu seam/GPU/điện thoại và ghi chủ sở hữu phần chưa đo. KNOWLEDGE.md giữ read-only theo WRITE_SET, bài học được đặt tại đây.

STATUS: GO
