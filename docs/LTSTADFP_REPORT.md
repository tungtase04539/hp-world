# LTSTADFP — camera ngôi thứ nhất trên khán đài

Ngày 2026-11-14; nhánh `mac/LTSTADFP`; native Darwin arm64. BASE duy nhất: `e99c8591380d7189bd0194a4ba980ae08b517677`. E: `/Users/macstudio/hp-world-work/jobs-out/LTSTADFP`. Commit cuối được ghi ở `E/commits.json`.

**LTSTADFP_DECIDED: REVERTED**
**MERGE_ADVICE: HOLD**

Không giữ feature trong delivery: cả 8 initial FP views trượt pitchFrac .20. Candidate/test đã được xuất cùng SHA-256 rồi hoàn nguyên; `stand_seat.js` bằng byte BASE, factory và test mới không còn trong repo. Commit chỉ giữ ba script QA và báo cáo. Provides runtime/test **NOT PRODUCED** trong delivery; các kiểm candidate dưới đây không được gọi là feature đã giao.

## Kết quả native quyết định

BASE và candidate cuối chạy cùng seed0x5a17, Timer dt1/30, time .4/weather clear/perfstatic, traffic off; warm assets. Một browser giữ gpulock, own static/game servers port0. Bốn profile tuần tự T3/T1 × PC1920×1080/DPR1 và phone390×844/DPR3/touch/mobile UA. Renderer thật: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Cả bốn profile có0 console/page JS errors. Phone PNG được kiểm header1170×2532.

Chỉ teleport gate(626.5,739.7), sau đó đi/climb bằng production input/physics và tương tác ngồi. W-column cách cột2.438161m. Registry row/slot được suy ra duy nhất từ captured accepted pose và descriptor bất biến; `row-slot-map.json` ghi phương pháp và sai số. Không sửa pose/camera/FOV trong QA để lấy số đạt.

Protocol: 64×36 NDC cell-centre rays/2304; THREE.Raycaster far1000, actual stadium meshes+local avatar. s=(2−origin.y)/dir.y; clear khi0<s<1000, trong game_xz way242712123 và không effective hit trước s−.001. Chỉ loại self theo production visibility/layers; giữ mọi stadium blocker. Raw/effective sorted stacks, visibility ancestry, matrices, matrix/projection/state SHA và PNG SHA ở `base/`/`head/`. Sampler contract SHA `a7a27cae76833d3fdbcbe3aa1d1b9119d52c8653877c919b524c38ab10d7fcb9` giống nhau; roofFrac chỉ diagnostic.

| View | Registry row/slot | BASE clear /2304 | FP clear /2304 | FP pitchFrac | FP roofFrac diagnostic | A3 |
|---|---:|---:|---:|---:|---:|---|
| T3 pc centre | 153/0 | 115 | 368 | 15.9722% | 23.6979% | FAIL |
| T3 pc column | 155/17 | 127 | 212 | 9.2014% | 29.5139% | FAIL |
| T3 phone centre | 153/0 | 218 | 448 | 19.4444% | 24.8698% | FAIL |
| T3 phone column | 155/17 | 210 | 342 | 14.8438% | 30.2517% | FAIL |
| T1 pc centre | 153/0 | 212 | 368 | 15.9722% | 25.0000% | FAIL |
| T1 pc column | 155/17 | 147 | 212 | 9.2014% | 30.2083% | FAIL |
| T1 phone centre | 153/0 | 308 | 448 | 19.4444% | 25.0000% | FAIL |
| T1 phone column | 155/17 | 244 | 342 | 14.8438% | 30.2517% | FAIL |

Cần >=461 mẫu ở từng view, không lấy trung bình. Khoảng FP là9.2014%–19.4444%, thấp hơn20% ở8/8. Diagnostic xác nhận potential pitch và clear pitch bằng nhau ở các initial FP views:0 blocker trước các tia chạm pitch. Đây là phân tích của các stack đã lưu, không render ablation hoặc thay metric bằng pixel xanh. FOV60°, aspect1.77777778/0.46208531 và far90000 bằng BASE; near FP=.08m.

Near clearance dùng khoảng cách từ mắt tới **mọi** triangle stadium thật (T3:14899; T1:3577), so với sphere bao toàn bộ near rectangles và eye-corner segments ở mọi hướng. Bound mạnh hơn riêng phạm vi yaw±75°/pitch±30°; lưu inclusive5° angle grid/endpoints403 vị trí; sphere bao1612 eye-corner segments của grid và toàn bộ hướng liên tục. Margin nhỏ nhất 0.600288m;8/8 entireRangeClear. Native renderer draw submissions: local avatar0, stadium5/4; raw hidden-self hits và ancestry còn nguyên. Không chỉ kiểm bốn corner points.

Aim từ matrix tới pitch centre sai số tối đa 1.207e-6 độ; FP→C TP→FP có matrix/projection ban đầu bằng byte8/8. Near TP=.3. `native-invariants.json`, `aim-toggle-invariants.json`, `head-ray-summary.json`. Không gọi các quan sát này là native first-return parity hoặc toàn bộ exit/look matrix.

## Candidate đã xuất, không giao runtime

Candidate nối `stand_seat.init` với `createStandFirstPerson(ctx)`, chỉ công bố row/slot sau main áp dụng pose. Eligible là accepted row/slot trong `world.lmProc.seats.svd_lachtray` thuộc W/E/NW/SE. Pose y=row.y+.42−.86 và yaw=row.yaw giữ nguyên. Camera có private look, sensitivity/invert theo chase; không ghi chase yaw/pitch/dist. C/touch đổi FP/TP; stand trả TP; new sit trả FP. Near/projection/inverse được khôi phục ở rendered trước lần chase tiếp theo.

Head/hair/hat gộp vào skin nên candidate ẩn toàn bộ **LOCAL player group**, kể cả blob. Không sửa bone/child visibility, geometry/material chung, remote avatar hay stadium. Late outfit/helmet children kế thừa group ẩn; toggle/exit/suspend/dispose khôi phục prior group visibility. Rig publication được cache, không traverse warm rig. Nhãn button dùng tx/textContent literal vi/en, destination label, aria-pressed=FP và C hint; cache lang trong frame, không thuê onLangChange không thể unsubscribe.

Offset mắt150mm lên/80mm trước từ Head, chuẩn hóa inherited world scale. N1 male/female full/lite có Armature .01; procedural Head ở cổ. Oracle độc lập CPU-skin actual Head-weighted face vertices, eye-level68% đoạn Head→head_end và front decile trong dải4cm; không dùng helper camera hay chase target+2.2 làm oracle.

| Rig | Anatomical error (m) |
|---|---:|
| male full | .079891695 |
| male lite | .080991352 |
| female full | .049793252 |
| female lite | .048370843 |

Plain13/0/0; preload với `ltstadb_seat`/`ltstadbfu_cam`30/0/0. Đủ14244 slots: W5928/E4294/NW2020/SE2002. Test dùng existing stand_seat.init, real interaction/pose, nguyên thân production applyPose/updateCamera, built stadium. Có exact pose, near thực vào slabBoom/slabCap=.3 trước chase, first TP frame bằng reference, modes/exits/negative contexts, late rows/rigs, actual N1 full/lite và fallback, remap input thật,20 init/dispose.

BASE chỉ overlay đúng test mới: exit1, tests1/pass0/fail1/skip0 tại `LTSTADFP eye distance 7.629969`. Không dùng import/factory/syntax/timeout red. Sau rollback, hai seating/camera suite cũ17/0/0. `base-red.log`, `base-red-assertion.json`, `final-plain.log`, `final-preload.log`, `delivery-existing.log`.

Patch `E/rejected-candidate.patch` SHA-256 `bedbbc7bd2d8e43dcbb1a3bbdce27ab48226087001db716233cd74aa1ae1c33d`. `git apply --check` trên runtime đã restore BASE exit0. Bản nguồn/test cuối nằm trong `E/rejected/`:

- `js/ui/stand_seat.js`: `74b820161c24819dea5d1a9ec328fb873a4b74e915342dc365e0281619a5af4e`.
- `js/ui/stand_first_person.js`: `e15820a81adb4dce9f616375df9b23cc09232b78fc82be4007bde33e74fc2f26`.
- `tests/ltstadfp_camera.test.mjs`: `66b38f9a205622aad80123dad57db74807c2373570d51f4ed695494d187b235f`.

## Scope, contracts và dữ liệu bất biến

Ownership attachment disjoint,0 unknown/overlap; không sửa queue/dependencies/log dispatcher. CLAUDE và phần KNOWLEDGE liên quan, b/bFUF/ROOF, review và ownership đã đọc. Input hashes12 tệp. Census22912 tracked paths;10471 tệp hiện diện được băm trước/sau. Sau rollback,0 original tracked file thay byte; Git diff chỉ thêm ba QA scripts và báo cáo. `input-hashes.json`, `base-source-hashes.json`, `source-census.txt`, `scope.json`.

REQUIRES18/18 trên BASE và final, kể cả REQUIRES_NOT roof fade. Candidate từng có3/3 Provides; final0/3 theo decision rollback. `final-contracts-provides.json`. Main, poseSeat, character/n1_character, gamehooks/input/i18n/dot1, footprints/lm/shared/net/server/assets/pins và KNOWLEDGE giữ nguyên. Activities/Board APIv1/fishing-kite giữ nguyên.

Stadium buffers/descriptors/material parameters hi/lite5/4 buckets bằng nhau; canonical SHA `7153dc26b802d5d64fad13eff5b8a6abeb69db96d7d78d0d72764c22599f4f52`. Chỉ thay UUID tạm bằng first-use identities để giữ alias relationships; không normalize numeric geometry/material parameters ngoài descriptor rounding1e-6 đã ghi. `built-freeze-comparison.json`.

**TRAFFIC_GATE: UNCHANGED** —37 runtime import-closure files, cùng data/tests-net bytes/loader/graph fixtures/tools-qa trjam+cd10 và hai traffic runners thành275 tệp. BASE/final canonical SHA `9536e92b3b9b6a2eac5eecfd5796c10a81b5d23de7f88cc67332f21e052a75ec`. k/12, TRJAM oracles, dormancy và traffic CPU: **NOT RUN**, không báo PASS. `traffic-manifest-method.json`, `traffic-comparison.json`.

Incidental: không có.

## Verification và khoảng trống

Mọi lệnh dài qua E/deadline.mjs, cap JOB_END_MS. Mỗi test_select, kể cả --json, dùng timeout5400s; không full suite. QA được giữ hỗ trợ collection/A3 và diag; `ok` của collection chỉ là hoàn tất, `accepted/compare` chỉ kiểm A3. Optional render-window collector không chứng nhận camera CPU hoặc A5.

| Gate / command (qua dl) | Exit / kết quả | Evidence |
|---|---|---|
| setup/source contracts/ownership/input hashes | PASS nguồn18/18; A0 strict timing thiếu như dưới | setup.json, requires.json |
| run.mjs --phase base --repo E/baseline-tree (900s) | 0, final fixed-dt4/4 profiles | base.json, base-qa.log |
| named BASE regression (300s) | 1 intended eye-distance assertion | base-red.log |
| candidate plain / preload+old (300/480s) | 0;13/0/0 và30/0/0 | final-plain.log, final-preload.log |
| run.mjs --phase head (1500s) | collection0; accepted=false | head.json, head-qa.log |
| run.mjs --phase compare (120s) | 1; A3 FAIL8/8 | compare.json, decision.json |
| delivery existing seating/camera (480s) | 0;17/0/0 | delivery-existing.log |
| selected regression (5400s) | 1;5 identical base/env,0 new | test-select.log, failure-comparison.json |
| diag --port own --quality full then lite (<=300s each) | **FAIL**,1/1; BASE1/1 cùng vấn đề | diag.json, base-diag.json, diag-comparison.json |
| ci_brand_grep.mjs (300s) | 0,0 content hits | brand.log |
| syntax changed JS/MJS; diff --check | 0 | syntax-final.json, diff-check.log |
| scope/REQUIRES/Provides/traffic/cleanup | source/traffic/cleanup PASS; Provides NOT PRODUCED | scope.json, cleanup-final.json |

Diag chạy thật trên Metal/T3+T1,0 JS errors, nhưng active traffic counters near/bikes/cars/walkers đều0; full/lite đều exit1 và tái lập nguyên problem text trên pinned BASE. Giữ gate FAIL. Launcher hiện hữu chỉ click Start trong fresh context; chưa chứng minh hoàn tất solo entry. Không sửa tools/diag/launch hoặc traffic assertion ngoài scope để lấy xanh.

A2 E/NW/SE/T0/T2 smoke,21:00/night, vi/en native hit bounds/contrast và toàn bộ native look/suspend/exit matrix: **NOT RUN** sau A3 fail. A4 strict matched outside camera/projection/state/RGBA0, BASE/BASE, RB/exterior/pitch/bench/chess/moto/drone/lmproc-off và native first-return parity: **NOT RUN**. A5 quiet Metal3 pairs120+600 frames, frozen noise/camera CPU/resources và20-cycle GPU growth: **NOT RUN**. Không lấy Node lifecycle hoặc ảnh không matched để báo các gate này đạt.

Protocol/correction journal: initial pre-edit collection đã override Clock trong khi main dùng Timer; giữ ở *-preliminary, không nhận là fixed-dt A0 proof. BASE/final quyết định đã lặp lại bằng Timer1/30. Hai sửa scaffold (canvas, tránh import assets kích Worker), một runtime dependency fix (bỏ eager Three để giữ DOM-free import), một Timer fix và hai diag-launcher fixes (Node executable, Mac leaseEnv) đều giữ log. Giới hạn literal2 correction rounds: **FAIL**. Runtime candidate hoàn tất trước45phút; sau đó chỉ sửa QA launcher. Native/perf chưa lặp lại sau hai launcher-only edits; sampler/browser/runtime candidate giữ nguyên, nhưng strict post-edit repeat được ghi **NOT RUN**, không có waiver để GO.

## Selected regression

Final selection72/1788, full=false; một file Darwin quarantine nên footer files71. Root test slot wait1ms (slot2/6); các WAIT/OVERFLOW sau là fixture riêng của tool tests. Existing selected tests chạy nguyên bởi selector. GBRc dùng functional browser fixture; NX125/NX142 chạy Node lane mặc định, optional --gpu/--box-functional không do selector yêu cầu. Không bỏ browser test theo restriction Node-only của own gates; native captures/diag của job chạy headless Metal. Không có full suite hay handpicked substitute. Final run lặp lại sau QA launcher repairs; run1 được giữ riêng.

```text
TEST_SELECT pass=917 fail=5 files=71 ms=640650 skip=7
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
```

| File/site | Fail | BASE replay / classification |
|---|---:|---|
| tests/v2/i1e_activation.test.mjs:153 | 1 | ENOENT scandir /proc tại i1_boot_smoke.mjs:285; base-env-i1e.log exit1,10/1 |
| tests/pages/build_pages.test.mjs:175,449 | 2 | cùng42 source-context findings; base-env-selected.log |
| tests/tools/tsport_test_select.test.mjs:136,157 | 2 | job=LTSTADFP không khớp job=-; null.slot cùng site; base-env-selected.log |

BASE replay hai file sau exit1,46/4; final comparison 5/5 normalized bodies bằng nhau,0 unresolved/new. Chỉ normalize repository prefix, timestamp, PID và fixture wait_ms/held_ms; giữ nguyên case/site/error text và finding sets. Không sửa checker/source/pin. Pages case dùng --dry-run và stub_wrangler; không đăng nhập Cloudflare hoặc chạy Wrangler thật. Publisher regression chỉ dùng local fixtures dưới E.

I1e Linux cleanup fixture rò parent/grandchild interval. Cả hai selector runs và BASE replay chỉ dừng đúng6 PID do session tạo, grandchild trước parent, mỗi SIGTERM có live ancestry tới own execution shell, start generation và cwd trong worktree/E. Không chọn process theo tên/port/command/base SHA. `owned-fixture-cleanup.jsonl` giữ proof; failed assertions vẫn đỏ.

## Cleanup và bàn giao

Baseline tree và đúng2 dependency symlinks tự tạo đã gỡ; không chạm preinstalled links ở worktree. 68 recorded native/test/server/browser process generations đã kiểm,0 còn live cùng generation; không signal PID đã tái dùng. Own servers/browser contexts đóng trong finally. `cleanup-final.json`. Kết quả, PNG, raw stacks, patch/test và SHA giữ trong E. Không push/deploy/restart dịch vụ/install/download/paid API/auth-home/secret/child-agent work.

Chỉ commit `tools/qa/ltstadfp/{run,browser,static}.mjs` và `docs/LTSTADFP_REPORT.md` trên nhánh riêng. Report E/repo có cùng byte. `E/self_review.md` liệt kê PASS/FAIL/NOT RUN cho từng acceptance; required FAIL/NOT RUN cấm GO.

## LTSTADFP (2026-11-14)

Đặt camera đúng mắt và loại local self occlusion không đảm bảo diện tích pitch20% ở FOV/ghế cố định. Đo từng view bằng ray protocol thật, giữ toàn bộ blocker và ghi fail nguyên số. Các lỗi bootstrap/lease của QA phải tách khỏi lỗi feature; không nhận missing proof hoặc baseline failure là một gate xanh.

STATUS: NO-GO: A3 pitchFrac trượt8/8; candidate đã xuất và hoàn nguyên, A4/A5 chưa nghiệm thu
