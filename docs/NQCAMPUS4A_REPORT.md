# NQCAMPUS4A — mặt bằng và khối tích THPT Ngô Quyền, B2

Ngày 16/11/2026 (VN), nhánh `mac/NQCAMPUS4A`, Mac native arm64. Mã khối tích cuối: `ce9c8b40c949e2f44917f54806d2d4c1b6f7fe2d`; SITE chụp/sinh lại tại `3cbfed8fe`. Evidence E: `/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4A`.

Đã dựng và commit bản B2 để đối chiếu trong game. Chưa thể chứng nhận GO: tài liệu reviewer bắt buộc `phaseD/jobs/APPROACH_NQCAMPUS4.md` không có ở các đường dẫn được cung cấp; hai khung ảnh cố định N079/N136 còn che/cắt phần khối bắt buộc. N075 cũng cần chủ nhà đối chiếu chiều cao đầu nam D3. Đây là các hạn chế thật của bản giao, không quy lỗi cho các lỗi base/env bên dưới. Chưa có lời “duyệt” B2 của chủ nhà; không thực hiện B3, push, deploy hay release.

## Nền, merge và kiểm kê

- BASE ghim: `8918d13a78b72236dfc75e01c774a026a4e5dd3e`; không dùng local noibo làm đối chứng.
- Đã `git bundle verify` bundle đính kèm, nhập nhánh `fix/NQCLOCK`, merge head `ea14b7fe401879292cee810bdd2c99c500601097`. MERGED: `19b47d3f04fe35ea30fea86de0899b38c622bafd`. `E/base.json`, `E/bundle-verify.log`.
- Ba conflict dự kiến: hai pin `tests/nx142_lm_budget.test.mjs`, `tests/lm/nhaken2g_caps.test.mjs` được đo lại trên MERGED; validator giữ lịch sử frozen false và ý định của noibo. `E/merge-checks.log`; sau merge campus T3/T1 = 14966/7788.
- `E/inventory_T1.json`, `_T3.json` là kiểm kê game trên MERGED: lần lượt 109/123 mesh hoặc instance có bbox giao hộp lô, 14 cây, 19 collider, 220 mass. `E/inventory_ownership.json` tách thptnq/campus, trees.js, world legacy, NQ props/signs, fabric. Bucket gộp toàn thành phố có bbox lớn nên đây là kiểm kê bảo thủ, không phải kết luận mọi tam giác trong bucket đều nằm trong lô; giữ tên, bounds, instance và metadata feature để truy vết.
- MERGED có 6 cây world legacy + 8 cây campus. Candidate giữ 14 cây v2b, bỏ riêng 6 legacy khi procedural bật và suppress 3 collider fabric cũ r=7. Còn collider world cũ r=7.6 tại (-271.6668252, 236.8132181), nằm trong khối D1/H phía tây, không cản tuyến sân/cổng; giữ vì giới hạn sửa world chỉ cho import + guard.
- Đã đọc CLAUDE.md và các phần KNOWLEDGE liên quan. `E/reviewer-input.json` ghi các đường dẫn thiếu APPROACH; không suy diễn đã đọc hoặc được miễn tài liệu này.

## Nguồn dữ liệu và quyết định khối tích

`tools/nq/plan_from_v2b.mjs --import <plan_v2b.json> <photo_links.json>` nhập 104 phần tử sang `tools/nq/data/nq_plan_v2b.min.json`; chỉ số liệu, kind/id/khung và PC số, không notes/roof/uncertain prose hay đường dẫn ảnh. File này ở tools, không phát hành. SHA-256 plan: `1c88c509445eb8f414cf5b49c7f0b4d4b0112f2870c1a9d2729696e94cb6b7a8`; photo_links: `b1baeef18a7c6718d63967ba3da00e45d01a50e69cb7baa541e1a5c0e5f34c15`.

Generator sinh `js/lm/thptnq_plan.js`, frozen dữ liệu vị trí/số; campus lấy vị trí từ file này. Khung stale được tính lại từ poly. Không sửa tay file sinh. Hồi quy so byte với bản sinh lại, độc lập TIER, cả KV=1 và 1.0493; reference polygon và phép T trong test lấy từ JSON, không lấy từ file JS sinh. `E/generator-tiers.json`, `E/generated_T1.js`, `_T3.js`.

Chọn phương án (c), KV_YARD=1.0493 trong lô cố định, giữ streets/sidewalks/LM_POLY. T dùng trục chuẩn hoá và origin của v2b. Bề rộng trung bình theo pháp tuyến trên phần chung hai mặt hiên đo lại: **50.421929 → 52.908777 m**, đúng nhân KV. Con số này khác 50.63/53.15 ước lượng trong đề vì dùng phần chung và mặt hiên không song song; không thay số đo để khớp ước lượng. D7 chỉ dời mặt sân, giữ tường sau; D8 tịnh tiến cứng rồi cắt lại junction J2; N1 và cây Y6 đứng yên. Đồ sân chỉ dời anchor, giữ kích thước sân thể thao. Hai outline KV có trên sheet mặt bằng.

| Khối | Quyết định đóng băng cho B2 |
|---|---|
| D6/A3 | 2 tầng, 9 nhịp, 3 nhịp giữa nhô 0.55 m; eave 10.4, tầng trên 5.0; C2 top 14.02, C1 centre 11.65 trên y0; hai parapet đầu, hip và hồi ngang giữa. |
| J1/J2 | Loggia hai tầng có void; J1 có giếng trời 3×8 m; J2 có terrace, hiên trên D8 nối sang tây 10 m; chênh tầng A3 có 6 bậc. |
| D7/D8 | 2 tầng, 13 nhịp, hiên 2.2 m hai tầng, eave 7.55/ridge 10.0; D7 đông loggia cầu thang, D8 đông hồi. S2 ô 3, L1 ô 2, S8/S9 ô cuối. |
| D1 | 3 tầng + lửng, 4 hàng cửa; tầng trệt 6.1, lửng 3.2, eave/ridge 12.4/15.3; đúng 1 cross-gable 9 m tại 49%; 5 ô giữa nhà xe trệt mở thật. |
| D2 | Giữ poly v2b; 2 tầng, mái bằng 8.85, parapet 9.42. PC02 chưa đủ hai tie độc lập nên không tự dời setback. |
| D3 | PC03 chọn nửa bắc thấp 8.6/10.77, phần gần cổng phía nam cao 12.7/15.36, split 46%, đầu nam pediment/cửa Phòng họp. N075 trông thấp hơn khối nam này; ghi câu hỏi B2, không che khác biệt. |
| D4 | Poly mái ngói, 2 tầng 9.0/11.66; thêm loggia đông 3 m, 8 vòm/tầng; mặt tây đặc. Tường tây dời đông 0.3 m theo PC06/N079/N082. Có pediment bắc; bỏ projection nam vì ảnh không đủ chứng cứ. PC08 không dời bắc D4/T1 vì thiếu hai tie độc lập. |
| D9 | Dốc từ chân đông lên tây +3.2 m, slope ≤1:6, trên cột, parapet nam quấn đầu tây. Bỏ stair/bridge tuỳ chọn PC18/19 vì sẽ chỉ còn Y5 1.42 m <1.6 m. |
| G1/G2 | G1 passage 4.2 m đóng; hai vòm đi bộ 1.8 m, rồi gatehouse; tâm gatehouse ±6.2 m dọc hàng rào và inset 1.65 m, cách G1 6.416 m; roofs 4.5 <6.92. G2 passage 5.6 m ở v2b. |
| P1/F1/N1 | P1 11×9.7 m, top .8, 5 riser trước; SITE.stage chính là P1. F1 base .8/top 11.4/r=.4. N1 một mái tôn dốc top 2.83, dài hơn 38 m, đứng yên. |
| Cảnh quan/sự kiện | 14 cây qua k.plant, giữ T20/T21/T23 sau kiểm tia/khoảng hở; Q1–Q3 4.5 m. E1 ở tiền sân D3; board/stalls ngoài footprints và dải tia ±2 m; stalls cách ≥8.01 m; không dựng stage box thứ hai. |

`E/survey.json` giữ phép đo D6 từ N037: đường kính đồng hồ 26–28 px, eave–grade 247 px ở ảnh rộng 1600; 1.10×247/26 ≈10.45 m, chốt 10.4. N041 chỉ đối chiếu xiên; N039/N124 xác nhận hai hiên và khoảng 7–8 m, chốt 7.55. Không gọi đây là đo đạc trắc địa chính xác. Grid S2 sau T có x=[-264.204408373,-259.033215603], thay cho hai ước lượng x mâu thuẫn. PC/deviation định lượng đầy đủ trong `E/deviations.json`.

SITE được capture sống rồi `tools/nq/dump_site.mjs --derive`, không sửa tay. Flag/decor/entrances/interactions đọc các anchor mới; L1 bay 2 có entry. Các consumer route “Về thăm trường”, nhiệm vụ và 20/11 vốn đọc SITE tiếp tục đi theo anchor mới. Schoolpack mirror sinh bằng tool, frozen history giữ nguyên; validator cuối ok=true, errors=0, warnings=72 (`E/schoolpack-final.log`).

## A1–A5: hình học, tia và đi bộ

| Gate | Kết quả cuối |
|---|---|
| A1 footprints | 14 envelope collision/support phát ra đối chiếu reference JSON+PC+T; Hausdorff lớn nhất **0.044650 m**, sai lệch diện tích lớn nhất **0.229814%**. G1/G2/F1/C1 trong tolerance. |
| A2 | Kiểm trên vertices/normals/ranges thực: eaves, ridge/pediment, 4 hàng D1, centre/width cross-gable, cửa nhà xe không shutter, hai parapet A3, D9 slope/rail, P1/F1; pass T1/T3. |
| A3 full world | T1 1118 object/6160 instance, T3 879/9346; mỗi tier 3 tia **[0,0,0]**. Danh sách mọi object đã test ở sightline_T*.json, chỉ sky_dome nền không tính. BASE tương ứng **[21,22,8] / [25,34,9]**. |
| Legacy on/off | Guard bằng lmActiveList giữ nguyên loop; native procedural on=[0,0,0,0,0,0], off=[1,1,1,1,1,1] cả T1/T3 (`E/legacy-trees.json`). |
| A4 triangles | T1/T3: 0 invalid, bad normal, degenerate, duplicate, coplanar overlap hoặc vertex ngoài lô. T0/T2 build pass 6381/8602 tris, cùng các số lỗi bằng 0. |
| A4 ground | Lot 8853.97 m²; đất trống reference 5074.570079, lát phát ra 5073.721756; sai khác **0.0095813% diện tích lô**, dưới 1%. Bases lệch support tối đa .04 m. |
| A4 streets | Audit tam giác campus với 65 tam giác road/sidewalk lân cận lấy từ renderer: **0 hit** T1/T3. Oracle Node có 44 tam giác clipped, cùng phần giao; mutation chèn triangle lên road bị bắt. |
| Rear/lane | D8–D4 north **2.819247 m**, min **2.445230 m**; D8–N1 min **6.957864 m**; gốc T20/21/22 cách tường moved ít nhất **3.345044 m**. |
| A5 | 10 tuyến với capsule .35, clearance yêu cầu .45, lấy mẫu .25 m; min **.453503 m** ở S8. Cả T1/T3 input thật hoàn thành: hai vòm G1, P1, G2→D9, S2/S8/S9, passage S2, D3, Y6→N1. |
| Negative | Input qua cánh giữa G1, D2, B1 và cạnh P1/B4 đều bị chặn; mutation blocker trên route bị bắt. Passage S2 đi ở grade, headroom ≥2.05 m. |

Bản số lô giao mặt ngõ cố định ở một mảnh phía tây 2.130127859 m². Không đổi đường/ranh; generator lấy mask roadnet số, loại phần đó khỏi paving; bỏ tường tây tự suy diễn dài 23.7366 m, giữ tường nam N1. Không nới tolerance để bỏ qua road. `E/street-audit_T1.json`, `_T3.json`; KNOWLEDGE §8e ghi loại sai sót này.

Evidence: `E/layout-summary.json`, `E/routes.json`, `E/live_routes_T1.json`, `_T3.json`, `E/negative_live_T1.json`, `_T3.json`, `E/sightline.json` cùng raw per-tier, `E/tiers-0-2.json`. Regression mới tự load register ở statement đầu, import repo động; cùng test đỏ trên BASE và MERGED cho footprints/storeys/legacy guard cả hai tier (`E/negative-controls.json`, `E/negative-BASE.log`, `E/negative-MERGED.log`). Full-world BASE cũng đỏ rõ trên tia; không chỉ dùng metadata làm negative control.

## A7: ngân sách và đo scene native

| Nguồn | Campus T3/T1 | Raw tổng T3/T1 | Tổng gồm queued flame T3/T1 | Headroom T3/T1 |
|---|---:|---:|---:|---:|
| BASE | 14766 / 7848 | 313619 / 139863 | 314675 / 140425 | 25325 / 1575 |
| MERGED | 14966 / 7788 | 313819 / 139803 | 314875 / 140365 | 25125 / 1635 |
| Candidate | **8651 / 6381** | **307504 / 138396** | **308560 / 138958** | **31440 / 3042** |

Queued flame =1056/562; limits giữ nguyên 340000/142000. Campus **6 calls**, dưới 4A 30000/8900 và 8 calls; không cần tăng row registry (vẫn 25000/9000/6), không hạ landmark khác. Trees do trees.js instancing, ghi trong scene delta. `E/lm-thptnq.json`, `E/lm-all.json`, `E/lm-all-BASE.json`, `E/lm-all-merged.json`, `E/budget-ledger.json`; ba pin geometry cuối pass trong `E/massing-pins-final.log`.

Mọi đo game giữ GPU lock; `__hp.gpu` = `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, `__hp.tier` ghi mỗi hàng. Native GPU, không SwiftShader/D3D11. Counter renderBufferDirect đếm mọi pass, tắt HUD/minimap/avatar cho hai phía; texture bytes cùng phương pháp. Timing chỉ báo cáo, không gate.

| Tier/camera | Calls BASE→candidate (delta) | Texture delta | Giới hạn calls / texture |
|---|---:|---:|---:|
| T1 N032 | 375→375 (0) | .333333 MiB | +2 / +1.5 MiB |
| T1 N037 | 300→302 (+2) | .333333 MiB | +2 / +1.5 MiB |
| T3 N032 | 341→342 (+1) | 1.333333 MiB | +4 / +6 MiB |
| T3 N037 | 271→273 (+2) | 1.333333 MiB | +4 / +6 MiB |

Khoảng frame của lượt capture ~16.7 ms; không suy ra đảm bảo FPS trên shared host. `E/scene-deltas.json`, `E/scene_{BASE,candidate}_T*.json`. Boot T1/T3: 0 pageerror, 0 shadererror; asset HTTP misses ghi riêng, không giấu.

## A6/A8 và selector

Chạy tập bắt buộc `tests/nqcampus*.test.mjs tests/nq/*.test.mjs tests/schoolpack/*.test.mjs tests/nx142_lm_budget.test.mjs tests/lm/nhaken2g_caps.test.mjs tests/pages/build_pages.test.mjs`, một lượt plain `node --test`, một lượt thêm `--import ./tests/net/register.mjs`: mỗi lượt **812 tests, 801 pass, 1 fail, 10 skip** có sẵn. Failure duy nhất: build_pages portrait `assets/art/cde/D_portrait_man_ga.webp`, actual 10650 != expected 42648 tại assertion line 263. BASE chạy đúng test cũng lỗi này (34 tests, 33 pass, 1 fail). Không sửa asset/pin/test đó. `E/a6-plain-final.log`, `E/a6-preload-final.log`, `E/pages-BASE.log`.

Release flags hiện tại và BASE đã đúng `NQ_DEFAULT/SCHOOLS_DEFAULT=true`, `NQ_SYNC_DEFAULT/V2_DEFAULT=false`, nên hai lượt trên đồng thời là release flag tree; không flip cờ. `E/release-flags.json`. `planBuild({repo,commit:'HEAD',targetProject})` cho phocang và default errors=[]; `E/pages-plans.json` ghi commit đo.

`node tools/diag.mjs`, `node tools/tour.mjs` dùng GPU lock/native và cùng offline localhost. Candidate/BASE đều exit 1 do cùng thông báo resource 404, không có khác biệt diagnostic duy nhất; diag 7/7 dòng, tour cuối 14/14 dòng, không khẳng định toàn log byte-identical. `waterbfs` exit 0 hai phía; chạy thêm dưới lease ngoài cho yêu cầu A8 (`E/waterbfs-locked.json`). Tour có 27 ảnh mỗi phía, ảnh NQ `E/tour-candidate/tour-thptnq.png`. `E/diagnostics-comparison.json` và raw logs giữ nguyên. `ci_brand_grep`, `check_i18n_js --ci`, `check_i18n_content --ci` đều exit 0; JS fingerprints chuẩn hoá mới=0, mất=0 so BASE (`E/i18n-comparison.json`).

Đã chạy đúng `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8918d13a78b72236dfc75e01c774a026a4e5dd3e --run`, bọc timeout 6600 s (≥90 phút). Lượt chuẩn đầu hết timeout, exit 124, do fixture I1e đọc `/proc` rồi giữ handle; BASE tái hiện (`E/i1e-BASE-force-exit.log`, `E/selector-BASE-fifth-server-cwd.log`). Retry chuẩn cũng giữ handle, được dừng sau khi lượt hoàn chỉnh bên dưới kết thúc; exit 137. Chỉ dừng đúng sáu PID con của shell phiên này, xác minh ancestry, thời điểm tạo và cwd worktree ngay trước từng signal; `E/owned-retry-cleanup.json` giữ chứng cứ, không còn các PID đó. Không dừng process của job khác hoặc xoá lock/temp dùng chung.

Để hoàn thành đúng selection, wrapper chỉ ở E chèn cờ Node chính thức `--test-force-exit` vào tiến trình test con: không sửa selector, selection, assertion, fixture hay thời hạn test. `E/test_select_force_exit.mjs`, `E/test-select-force-exit.log`; chạy 5 nhóm, browser selected chạy headless. Kết quả thô exit 1 (trước bản sửa oracle OPSQ):

```text
TEST_SELECT pass=9634 fail=50 files=891 ms=3880544 skip=30
```

Plan cuối: **42 file đổi, 892/1902 selected, full=no** (`E/test-select-final-plan.json`). Một file `tests/fix2fu_watchdog.test.mjs` bị chính Darwin selector quarantine vì cleanup `/proc` không dùng được trên Mac (WDMAC), nên 891 file phân biệt được chạy; laptop CI chạy lại file này trên Linux. Không tự thêm skip vào test. Plan sau oracle/caption/report không thêm test so selection đã chạy. Selection supplemental do census vật liệu cũng đã hoàn tất:

```text
TEST_SELECT pass=131 fail=0 files=12 ms=22668
```

Không gọi selector là xanh. `E/selector-failures.json` liệt kê **50 case / 24 file** cùng proof cụ thể: **44 base/env** cùng assertion đỏ trên BASE; **4** CENTRALSTRIP/CIFIX105 là snapshot base-red cộng delta cây NQ bắt buộc (giải thích dưới); **1** CIFIX76 là oracle do guard gây ra, đã sửa tối thiểu và kiểm 19/19 plain/preload; **1** NX140 là lỗi tài nguyên tạm thời không còn khi chạy lại riêng. Bảng proof tổng hợp:

| Nhóm lỗi selected | Chứng cứ BASE ở E |
|---|---|
| A10 helper hash, E3b audit thiếu, XB5bSL dispatch hash | selector-BASE-first.log |
| XB2c browser cache/horizon thiếu, NX86 prctl Linux, Chùa Dư Hàng hash | selector-BASE-second.log |
| NX07 migration 220/240 thiếu scope fixture | selector-BASE-nx07.log |
| CIFIX112 memory, RGCLEAN3d/g/h/m manifest/flags/plan/pending Promise, NX75 Linux, NX76 thiếu /opt/box/game-shot.mjs | selector-BASE-third.log |
| CIFIX105 strip và NQNAME pending Promise | selector-BASE-fourth.log; nqname-BASE-plain-force.log |
| I1e activation smoke /proc cleanup | i1e-BASE-force-exit.log |
| I1a /work/i1a-restart và I1e /proc startup cleanup | selector-BASE-fifth-server-cwd.log |
| Portrait size build_pages | pages-BASE.log |
| NX140 async replay verified=false, expected=true | selector-BASE-seventh.log |
| CIFIX76 BASE xanh, sau mandatory guard cần oracle exception | selector-BASE-sixth.log; opsq-oracle-plain-final.log; opsq-oracle-preload-final.log |

NX140 seeded case selected lỗi `child-rss-ceiling/resource-baseline`; chạy lại riêng trên candidate **pass**, BASE **pass** (`E/selector-candidate-nx140-focused.log`, `E/selector-BASE-seventh.log`). Case async replay riêng vẫn đỏ cả hai ở cùng assertion. Không khẳng định RSS failure giống BASE; toàn `server/**` không đổi so BASE. Đây là giới hạn của lượt selected trên shared host, không dùng làm chứng nhận hiệu năng hoặc sửa/nới trần harness.


Riêng CENTRALSTRIP/CIFIX105: baseline có sẵn sai updater 19≠18 và census outside 7243≠7298 trên BASE. Candidate census thành 7247 vì 4 gốc NQ chuyển qua z=260 theo v2b (10→14 trong vùng “outside” của CENTRALSTRIP); hash vì vậy **không byte-identical BASE**. Không repin snapshot của feature khác. Audit độc lập toàn world, loại duy nhất roots trong LM_POLY.thptnq, chứng minh cả 8378 cây ngoài lô giữ nguyên count/order/mọi scalar hash (canonical scale .0001): T1 `d2543913188ea8a0466ea9877bc5ac7caeb668cb79692ac1d3255e988a7d5471`, T3 `cc8721030f33f76a9af61c032eb887f4bbe672a98f4bcd732d73570f7ad5f9f9`, hai phía trùng. Đây là base-red snapshot cộng delta NQ được task 3 yêu cầu, không gọi là lỗi identical base/env. `E/tree-scope-comparison.json` và raw records/logs giữ đầy đủ.

Các test browser do selector chọn đã chạy headless theo quy tắc regression scope, không bỏ vì “Node-only”. Không chạy full suite; selector không chọn FULL nên không có SELECTOR_FULL_SKIPPED. Những lỗi base/env không được dùng làm lý do NO-GO của khối tích; hạn chế B2/thiếu reviewer input ở đầu báo cáo là lý do trạng thái cuối.

## A9: B2 sheets và camera

`E/owner/B2_mat_bang.jpg` là ortho T3 thật, rộng 1600 px, vẽ outline/id/KV=1 đứt nét và legend chức năng bằng canvas. Tám `B2_<id>.jpg` là ảnh chủ nhà | game T3 | game T1 nhỏ, 1600×720, time=13.5. Ảnh riêng chỉ ở E/sheets, không textures, không commit. Không dùng drone/event/satellite. Các góc có * áp T đúng một lần cho camera.

`E/cameras.json` đóng băng 4 tie/ảnh, eye 1.6 m, vị trí/dir theo input; fit hFOV/pitch/roll, reuse nguyên cho 4B. RMS lớn ở nhiều ảnh: đây là sai khác phối cảnh/plan và cam nguồn xấp xỉ, không chứng nhận photogrammetry tốt. Không refit để che sai khối.

| Ảnh | hFOV / RMS px (1600) | Khớp khối tích | Chưa khớp / giới hạn |
|---|---:|---|---|
| N032 | 115.0938 / 84.33 | Cổng giữa đóng, đồng hồ thẳng phía sau; mái gatehouse thấp. | Hai vòm/nhà bên khó đọc ở góc đứng gần cố định; xem góc bổ sung G1. |
| N037* | 78.5625 / 149.13 | A3 toàn mặt, clock/pediment, bục, cột cờ bên trái, D7 bên phải. | Mặt A3 phẳng/đơn giản hơn ảnh; còn sai phối cảnh. |
| N041* | 75.4063 / 201.86 | P1, 5 bậc, B4/B5, cột cờ góc nam. | Eave/mái đơn giản, lệch tie lớn nhất; không dùng sheet này để khẳng định centimet. |
| N042* | 109.3438 / 94.39 | B3/T7, loggia J1, các ô tây D7/S2. | Cây generic chưa có rễ phụ; 4B chi tiết; fit không sát. |
| N039* | 97.7188 / 134.54 | Hai hiên D8, ô đông/drum, đầu bắc D4. | Mặt đứng/mái còn đơn giản, tỷ lệ phối cảnh chưa sát ảnh. |
| N079 | 92.0938 / 29.98 | Có hiên hai tầng D8. | Góc D4 che hồi đông/lối sau trong khung cố định; **chưa đạt yêu cầu must-show của hàng này**. Góc bổ sung riêng cho thấy lane. |
| N075 | 115.3438 / 77.78 | Cửa đầu nam D3/Phòng họp và pediment. | Khối nam game cao/3 hàng trông khác ảnh 2 tầng; đã ưu tiên PC03 + A2 heights, cần chủ nhà quyết định split/height. |
| N136 | 64.1875 / 68.82 | Khối Hội trường, các hàng cửa và gate phụ. | Khung cố định cắt hàng trên và phần lớn D9; **chưa đạt must-show đầy đủ**. Góc D9 bổ sung thấy dốc và mặt nam bốn hàng. |

Chú thích ngay trên hai sheet N079/N136 ghi rõ phần bị che/cắt. Các sheet đã được compose lại từ nguyên game frames; không đổi camera hay geometry (`E/final-sheet-captions.log`, `E/final-deliverables.json`, camera SHA-256 `64ef85f7b049763936e023c91e2e453367aacdb9456d00f423273dfc5a8df1ab`). Ba ảnh game T3 bổ sung, không thay tám camera đóng băng: `B2_G1_bo_sung.jpg`, `B2_D8_D4_bo_sung.jpg`, `B2_D9_bo_sung.jpg`; `E/context-cameras.json` giữ camera/eye 1.65/GPU. Đã xem các sheet và ảnh tour NQ. Hình render 4A để duyệt khối; mặt đứng, ornament, signs/material polish thuộc 4B.

Không có ffmpeg trên máy: dùng fallback `E/owner/B2_di_bo/` gồm 54 JPEG, 2 fps, **26.5 s**, 1280×720 và index.html/walk.json. Input thật đi từ sidewalk qua vòm nam, ra trục qua X1 rồi lên P1, end y=2.8; min cách tâm X1 .968 m < bán kính 1.8. Không có MP4 giả. `E/owner/B2_tom_tat.txt` đúng 15 dòng tiếng Việt, ghi KV và câu hỏi mở.

## Phạm vi và Incidental

`E/scope.json` chứa stat/danh sách BASE→MERGED và MERGED→candidate. BASE→MERGED đúng tập file NQCLOCK; chỉ ba conflict đã nêu. Diff của job nằm trong WRITE_SET, trừ incidental và oracle exception được cho phép dưới đây. `git diff --check MERGED` sạch. Registry, shared kit/school_kit, js/mapdata.js, đường/vỉa hè, assets, ASSETS_SHA/pins và Pages manifest không đổi. world.js chỉ import lmActiveList và guard loop sáu cây. tools/schoolpack/validate.mjs chỉ đổi ở merge task 0. Không sửa tools/source_text_context, pre_c2c_content hay build_pages để qua gate.

**Incidental:** `content/gfx/lm_materials.json:245` thêm đúng một dòng `"thptnq:nq_paving": "paving"` do vật liệu sân mới xuất hiện trong census XB9; 1 dòng, không đổi assertion logic. Được phép theo CENSUS INCIDENTAL 13/11. Test XB9 và supplemental selection liên quan đã pass.

`assets/v2/d6/{elev,vista}/thptnq*.svg` là design-package art, không từ geometry, giữ nguyên theo lệnh; far-view package còn lệch campus mới, cần owner riêng xử lý ở bước phù hợp. Không có school triangle mới ngoài lô/qua lane 2 Mê Linh. Không xóa/chạm file tạm hay process của job khác; dùng ephemeral ports, offline servers của riêng session, không child agent.

## Test oracles updated

Quyết định viện dẫn: task 2 (KV trong lô cố định), task 3 (PC/owner massing, podium thay stage, stairs/trees/courts), task 4 (guard/sightline), task 6 (SITE/consumer), task 7 (đo lại đúng ba pin), task 8 (chuyển test layout cũ, không xóa/skip), cùng quy tắc người dùng TEST ORACLES OUTSIDE WRITE_SET ngày 14/11 cho pin OPSQ bị chặn bởi đúng hai chỉnh sửa world.js bắt buộc của task 4. `E/test-oracles.diff` và `E/test-oracles.json` giữ toàn bộ before/after nguyên văn **42 hunk trong 11 file** so MERGED; bảng dưới liệt kê từng vị trí hunk đổi, không tính hồi quy mới là sửa oracle cũ.

| File:line sau sửa | Before → after | Quyết định |
|---|---|---|
| tests/lm/nhaken2g_caps.test.mjs:25 | Tổng 314875/140365 → 308560/138958, gồm flame thật | task 7 |
| tests/nx142_lm_budget.test.mjs:116 | Không có delta campus4 → delta T3 -6315/T1 -1407 | task 7 |
| tests/nx142_lm_budget.test.mjs:121, :122 | Subtotal upstream chưa có campus4 → thêm đúng delta, giữ các landmark khác/caps | task 7 |
| tests/nq/nqflagfix.test.mjs:56 | 7788/14966 → 6381/8651; calls 6 giữ | task 7 |
| tests/nq/nqflagfix.test.mjs:102 | Hoist 1.2…9.815 → 2.0…10.215 do pole/podium | task 3,6 |
| tests/nq/nq00_contract.test.mjs:96 | Yard chữ nhật quarter-grid, eave 9.4, stage 6×3 → poly v2b, eave10.4, P1 11×9.7×.8, bay2 L1, event/building/sightline clearances | task 2,3,6,8 |
| tests/nq/nq00_contract.test.mjs:116 | Hai đoạn thẳng gate→pole giả định yard trống → cả hai aperture, route thật và lên podium, clearance ≥.45 | task 3,5,8 |
| tests/nq/nq11_yard.test.mjs:7 | Chưa import live SITE → import để kiểm anchor mới | task 6 |
| tests/nq/nq11_yard.test.mjs:85 | Flag rest 1.2 → 1.2+SITE base .8 | task 3,6 |
| tests/nq/nq11_yard.test.mjs:109 | [1580,1844,6116,7004] → [1520,1784,6056,6944], bỏ stage trùng 60 tris | task 3,6 |
| tests/nq/nq11_yard.test.mjs:163 | Footprint có stage box → bỏ box vì dùng P1 | task 3,6 |
| tests/nq/nq11_yard.test.mjs:167 | Mọi prop phải trong yard cũ → trong lot/forecourt; test mới kiểm actual footprint và dải tia | task 3,8 |
| tests/nq/nq11_yard.test.mjs:185 | Đếm mọi vertex buffer → 8 góc indexed duy nhất thật; cloth hai mặt vẫn bắt buộc | task 3,8/A4 |
| tests/nq/nq11_yard.test.mjs:191 | Cloth y11.86…12.85 → 12.26…13.25; tolerance .003 cho hai mặt cách .004 | task 3,6/A4 |
| tests/nq/nq11_yard.test.mjs:244 | Triangles prop cũ → trừ đúng 60 stage, off-window -12 giữ | task 3,6 |
| tests/nq/nq11_yard.test.mjs:321 | Stage deck .65 → SITE.stage.y .8, khoảng margin giữ | task 3,6 |
| tests/nq/nq11_yard.test.mjs:324 | Headline top margin tại stage cũ → dịch theo delta deck .15 | task 3,6 |
| tests/nqcampus_access.test.mjs:24 | Blocker trên veranda cũ → blocker trên route S2 mới; phải throw vẫn giữ | task 3,5,8 |
| tests/nqcampus_access.test.mjs:47 | 8 cây/9 colliders → 14/15 (campus-only) | task 3,8 |
| tests/nqcampus_clock_opposite.test.mjs:17 | Clock local u/v cũ → C1 point+normal/actual card offset | task 3,8 |
| tests/nqcampus_clock_opposite.test.mjs:29 | Normal tolerance 15° → chặt 3° | A2 |
| tests/nqcampus_clock_opposite.test.mjs:53 | 8 cây →14 cây, installed rays vẫn phải sạch | task 3,4,8 |
| tests/nqcampus_clock_opposite.test.mjs:63 | Feature north/west → D7_arcade/D6, ray triangle vẫn thực | task 3,8 |
| tests/nqcampus_clock_opposite.test.mjs:86 | Pole11 →11.4, collider r.4 giữ | task 3,8 |
| tests/nqcampus_followup.test.mjs:23 | Shed/rear arcade cũ 7m+/2m → N1 >38m, depth≥2.9, D8 strip≥4 | task 2,3,8 |
| tests/nqcampus_followup.test.mjs:27 | Drum alcove và soffit toạ độ cũ → đúng một drum, cả S2/S8/S9 và tia underside từng flight | task 3,8 |
| tests/nqcampus_followup.test.mjs:33 | Chỉ thêm dòng trắng, không oracle | formatting |
| tests/nqcampus_followup.test.mjs:37 | Loại feature west cũ → loại D6, inward arcades mới | task 3,8 |
| tests/nqcampus_followup.test.mjs:44 | Bbox close gable≤5.2 →≤6.1 (C2 trên ba nhịp D6 mới) | task 3,8 |
| tests/nqcampus_fufu.test.mjs:35 | Tất cả inward trừ west → đúng D7/D8 arcades | task 3,8 |
| tests/nqcampus_fufu.test.mjs:44 | Veranda1.93 →2.17 hữu dụng (depth2.2 trừ mép) | task 3,8 |
| tests/nqcampus_fufu.test.mjs:49 | 11 tia local stair cũ → actual ceiling/tall enclosure và underside cả 11 flights S2/S8/S9 | task 3,8 |
| tests/nqcampus_fufu.test.mjs:55 | Tên test 8 cây →14 cây, thêm dòng trắng | task 3,8 |
| tests/nqcampus_fufu.test.mjs:59 | 8 installed trees →14, six calls giữ | task 3,8 |
| tests/nqcampus_geometry.test.mjs:23 | Clock wall9.4/features cũ/6 tile triangles → D6 10.4/9 nhịp, ≥6 triangulated faces và đúng 4 slope normals; roof rise/red normals/landing checks giữ | task 3,8 |
| tests/nqcampus_geometry.test.mjs:31 | Chỉ thêm dòng trắng | formatting |
| tests/nqcampus_geometry.test.mjs:35 | Tên test8 cây →14 | task 3,8 |
| tests/nqcampus_geometry.test.mjs:45 | 8 cây/installedTotal≤9k/25k →14 cây, campus geometry≤8.9k/30k; instanced trees kiểm riêng scene A7 | task 3,7,8 |
| tests/nqcampus_geometry.test.mjs:48 | Bed/shed/clock toạ độ cũ → bed lips .4m đúng winding, braces≤10.4, N1 roof kín hai mặt, clock11.65 | task 3,8 |
| tests/nqcampus_geometry.test.mjs:53 | Tile/court28×15 atlas cũ → authored grey interlocking texture repeat, K1 27.06×14.68/line .05; no photographic pixels giữ | task 3,8 |
| tests/nqcampus_geometry.test.mjs:59 | Chỉ thêm dòng trắng | formatting |
| tests/opsq_square_ground.test.mjs:93 | Hash nguyên world.js theo bytes trước guard → chuẩn hoá duy nhất exact import lmActiveList và exact guard sáu cây NQ trước khi hash; mọi byte nguồn khác, hash/capture cũ và negative mutations giữ nguyên | task 4 + oracle exception 14/11 |

OPSQ là exception ngoài WRITE_SET, không phải census incidental. CIFIX76 tương ứng pass 6/6 trên BASE (`E/selector-BASE-sixth.log`) nhưng pin whole-world cũ đỏ sau guard bắt buộc. Sau sửa, OPSQ+CIFIX76 đạt **19/19** cả plain/preload (`E/opsq-oracle-plain-final.log`, `E/opsq-oracle-preload-final.log`), gồm kiểm từ chối sửa từng nguồn, đổi provenance và phá capture. Không quy lỗi này cho base/env. Lượt sửa đầu gặp Buffer trong replay fixture; đã đổi đọc nguồn sang String, giữ log thử đầu riêng.

Không xóa hoặc skip test cũ. Hồi quy mới thêm negative mutations cho đường đi và đường phố; BASE/MERGED fail cùng file test mới. Các oracle NQCLOCK nhập cùng merge có bảng riêng tại `docs/NQCLOCK_REPORT.md`; pin conflict task0 đo trên MERGED rồi task7 đo lại geometry cuối.

STATUS: NO-GO: missing binding APPROACH_NQCAMPUS4.md; fixed-camera B2 N079/N136 framing unresolved
