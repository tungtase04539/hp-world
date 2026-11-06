> **E9aF đã cập nhật ở cuối báo cáo.** Phần E9a bên dưới là lịch sử; xem mục E9aF cho kết quả cuối và các giới hạn.

# E9a — nghiệm thu nhãn, HUD, đầu Mã, viền và replay diều

Ngày dự án: 2026-11-07 (UTC+7). Dispatch E9_BASE: `134cd2646b3b86686f269c1ecbb487fc28f9f9f1`. Ứng viên runtime/QA đã commit và chụp: `ad4626df87ca2a2f57cdd26d0c045fd3e09b2645`. HEAD khi lập báo cáo: `ad4626df87ca2a2f57cdd26d0c045fd3e09b2645`. Các commit tài liệu sau đó không đổi production; SHA cuối và đối chiếu byte nằm ở `/work/evidence/e9a/final-ref.txt`, `tested-ref.txt`, `tested-sha256.txt`, `production-lock.json`. Focused suite đã chạy trên production của f5a0723; production giữ nguyên ở ad4626d và commit báo cáo.

Bằng chứng: `/work/evidence/e9a/`; ảnh, JSON đầy đủ và tọa độ crop: `/work/evidence/quality/e9a/summary.json`. Không đưa TAP/JSON/ảnh vào Git. Primer, CLAUDE và các mục ACT1F/J13/§8e đã được đọc. Snapshot chỉ chứa js/lib/css/tests/tools từ dispatch, không thay runtime đang làm việc, không cần ref lịch sử của host. SHA-256 attachment: `hashes.log`, exit 0; tất cả 19 mục kể cả MANIFEST đạt. REQUIRES 34/34, exit 0, chạy trước sửa runtime. Provides 8/8, exit 0, trên commit cuối đã kiểm. serve/launch/enter là ba kiểm tra riêng.

## Kết quả từng item

| Item | Kết quả | Nội dung |
| --- | --- | --- |
| 1 | PARTIAL | Giữ .775R do không tìm được cỡ hợp lệ .96875–1.05R; sửa tương phản mực nhãn, giữ tên đầy đủ. G1a và yêu cầu 14px chưa đạt. |
| 2 | PASS / CLOSED | ALREADY SATISFIED ON BASE (J13cF 26ca4e7b, board-hud.js:51). Chỉ thêm coverage, không sửa HUD/copy/adapter. |
| 3 | PASS | Loft tiết diện ngang, yaw0, ratio .6075, bậc mõm/tai đạt; fill/cost và các test cũ đạt. |
| 4 | PASS quyết định settle; PARTIAL safety | NOT REPRODUCED IN FIXED-DT REPLAY. Giữ omega5; 12 ca PC có safety lỗi kế thừa, ngoài quyền sửa. |
| 5 | PASS | TIER1 đêm 1.75px; T2/T3 1.5px; T0 không hull; shader/key/count identity giữ nguyên. |

Không có burner stress E9b; chess-ai.js và j13b_ai.test.mjs không đổi. Không agent con, install, fetch, push, deploy hay sửa test/fixture cũ.

## 1. Nhãn — phép đo và giới hạn

Canvas thật, font đóng gói đã chờ tải xong cả subset Việt và Latin của Be Vietnam Pro; weight800 được tổng hợp từ font700 đóng gói. Font Hán900 cũng loaded. Mask atlas là hiệu pixel của hai tile vẽ cùng hàm, cùng glyph/seed và grain/ring; bản Việt dùng vi rỗng, bản Hán chỉ chặn strokeText/fillText. Dùng luminance linear-sRGB, p05 mực và median nền ở cùng vị trí. JSON giữ cả maskPixels, p05, median, bounds, radius; CSV đủ độ chính xác ở `metrics-atlas.csv` và `metrics-screen.csv`.

Phép quét minimum em với baseline bước .0005R, tinh chỉnh .00005R khi có ứng viên; phép quét không giả định đơn điệu của từ giới hạn Tướng dùng em bước .00025R, baseline .001R. Ở .96875R, baseline tốt nhất khoảng +.0545R/+ .055R, tile128 vẫn có radius .9352185782278387R > .93R. Không có cấu hình được thử nào trong [.96875,1.05]R đạt; `label-fit.json` best=null, `label-scan-fast.json` fit=null. Đây là bằng chứng raster theo độ phân giải quét nêu trên, không khẳng định tối ưu giải tích giữa mọi số thực. Giữ nguyên .775R và +.03R theo stop rule, maxWidth1.7R, stroke.045R, weight800, preload literal và toàn bộ manifest object byte-identical. Không transform ngang bổ sung, clip nhãn, co riêng từ, viết tắt hay thay bằng Hán.

Mực đỏ nhãn Việt/Hán là #7A190F (hue thuộc 350–20°, R≥2.5G/B); mực đen vẫn #1E1A18 (L≤.03). Màu vòng/groove/wood không đổi. CJK đỏ đêm được đổi sau atlas base trượt; CJK đỏ ngày chỉ đổi sau screen base tái hiện contrast3.215–3.573 ở attempt2. Dữ liệu red lưu `attempt2.json`, `labels-attempt2.json`, `shots-attempt2.*`. Atlas kích thước, mipmap, anisotropy, material, emissive.18 và draw không đổi; xq-pieces.js không sửa.

G1c dùng QA loadPosition 90 ô, bảy loại đỏ tại82–88 và tướng đen3 (A), đổi màu cùng các ô đó và tướng đỏ3 (B), kèm khai cuộc32 quân. Camera/pose/light/frame đóng băng giữa hai render; chỉ thay map/emissiveMap bằng atlas nhãn rỗng trong harness. DPR=1, renderer pixel ratio=1, drawing buffer390×844, qaTier1 và adaptive pinned; camera/projection trước/sau được so byte số. ROI là circle chiếu thu .9. Hướng Việt yaw0 ở cả hai phe, Hán đen pi, khôi phục quaternion thuần; không sửa runtime để đo.

| Gate | Kết quả | Số đo |
| --- | --- | --- |
| G1a | FAIL / SIZE STOP | em .775R giữ nguyên, yêu cầu≥.96875R chưa đạt; max radius ở cỡ giữ lại .921278939R vẫn≤.93R. |
| G1b | PASS | Atlas cuối 112 dòng; contrast thấp nhất 7.457183:1. |
| G1c | PASS | 28 mặt đạt em≥12px, contrast thấp nhất 4.741978:1; 36 mặt nhỏ hơn chỉ báo cáo. |
| G1d | UNRESOLVED: SIZE STOP | Viet nearest 11.396058–11.473428px <14. Không dùng FRAMING-LIMITED PASS vì chưa có em hợp lệ maximal theo G1a. |

Tất cả VI ở A/B dưới12px nên không được suy diễn PASS tương phản màn hình từ những mặt đó; gate G1c thực sự áp dụng cho các mặt Hán đủ lớn. Các dòng nhỏ, mặt xa và khai cuộc vẫn có metric đầy đủ dưới đây. `labels` exit 1 là FAIL được giữ nguyên. `shots` exit 1 cũng không được coi là PASS.

Câu hỏi điều kiện cho owner, chưa thực hiện dạng ngắn: “Nhãn Việt đầy đủ (Tướng/Tượng/Pháo…) không thể to thêm 25% mà vẫn nằm trong vòng đĩa; có cho dùng dạng ngắn trên đĩa (tên đầy đủ vẫn ở chỗ khác) không?”

## 2. Lượt văn bản

Probe thật có fonts.css/tokens.css/board3d.css; base/final mỗi bản 192/192 steady samples, đều đúng một leaf bắt đầu Lượt bạn/Your turn trên lượt bạn,0 trên choosing/elder/result. Đã bao gồm start, elder reply, notice rồi next turn, thinking on/off, result, side swap/restart elder first và resize qua1280×720/390×844/844×390, VI/EN, chess/xiangqi. Leaf hidden ancestor/display/visibility/rect/sr đều được lọc. Các transient sau status giữ riêng trong JSON, max visible=1 ở cả base/final; chúng không thay thế steady assertion.

World ngồi thực tế390×844 T1 có 16 mẫu start/elder/reply/choosing, đều đạt; HUD/copy/adapter là đúng các byte dispatch-base không đổi, cùng scene cho hai bộ piece A/B. Ma trận đầy đủ trạng thái chạy trong probe với module base/final cách ly. Test node12 tình huống profile/ngôn ngữ/game xanh trên cả base và final; fake DOM là coverage trạng thái, không phải bằng chứng CSS/resize thật. Không sửa 2D fallback.

## 3. Đầu Mã và chi phí

Head TIER≥1 loft từ các lát ngang của knightShape đã có hai replacement ACT1F, literals giữ nguyên. X theo silhouette gồm bevel1.8mm cũ; Z đối xứng theo hàm bề rộng, jaw/cheek đầy đủ, bước mõm và tai3.5mm trong1.5mm theo plan. Yaw0; shear10mm giữ vì fill. Các mặt được đóng ở cạnh ngang, normals cộng theo vị trí trùng; finishPart giữ schema, vật liệu và draw. Mắt/bờm chiếu lại lên mặt bên. Base, cao75mm, baseYaw±pi/2, dữ liệu nguồn và toàn bộ hash position TIER0 không đổi.

Ratio chọn .6075 (16.767mm bao gồm paint), lớn nhất trên lưới .0001 trong [.60,.70] đạt tất cả12 fill rows; .6076 trượt. `width.json` quét thô .001; `width-refined.json` tinh .0001; không tuyên bố nghiệm chính xác giữa các mẫu. Target .65 phải hạ theo fill ceilings.

| Tier | Axis° base→final | Ratio base→final | Muzzle mm/span | Ear mm/span |
| --- | --- | --- | --- | --- |
| 1 | -10.000000 → -0.000000010 | 0.494816 → 0.607500 | 3.500000 / 1.500 | 3.608039 / 1.750 |
| 2 | -10.000000 → 0.000000009 | 0.495140 → 0.607500 | 3.499999 / 1.500 | 3.608039 / 1.750 |
| 3 | -10.000000 → 0.000000042 | 0.494600 → 0.607500 | 3.500000 / 1.500 | 3.500001 / 1.750 |

| Tier | Body base→final | Hull base→final | Night base→final | Draws day/night | Outline px |
| --- | --- | --- | --- | --- | --- |
| 0 | 10560 → 10560 | 0 → 0 | 10560 → 10560 | 6/6 | none |
| 1 | 17872 → 17792 | 8936 → 8896 | 26808 → 26688 | 6/12 | 1.75 |
| 2 | 37792 → 36576 | 18896 → 18288 | 56688 → 54864 | 6/12 | 1.5 |
| 3 | 52240 → 52128 | 52240 → 52128 | 104480 → 104256 | 6/12 | 1.5 |

Fill phải đồng thời≤ACT1+.01 và≤pre-ACT1−.08; E9_BASE là diagnostic. Counts bao gồm hull instances, opening [16,4,4,4,2,2].

| Tier | Pitch | Side | pre-ACT1 | ACT1 | E9_BASE | Final | Final−ACT1 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 68 | -1 | 0.77943474 | 0.67800940 | 0.66478412 | 0.65997473 | -0.01803467 |
| 1 | 68 | 1 | 0.78755235 | 0.62913198 | 0.62338577 | 0.63499025 | 0.00585827 |
| 1 | 71 | -1 | 0.78008929 | 0.68079996 | 0.67151050 | 0.66381584 | -0.01698411 |
| 1 | 71 | 1 | 0.79310085 | 0.64965075 | 0.63728128 | 0.64766205 | -0.00198870 |
| 2 | 68 | -1 | 0.78504136 | 0.67882621 | 0.66688601 | 0.66452579 | -0.01430042 |
| 2 | 68 | 1 | 0.79435809 | 0.62933454 | 0.63211753 | 0.63758245 | 0.00824791 |
| 2 | 71 | -1 | 0.78656250 | 0.68494057 | 0.67003771 | 0.66995008 | -0.01499049 |
| 2 | 71 | 1 | 0.80038496 | 0.64711983 | 0.64350583 | 0.65354534 | 0.00642551 |
| 3 | 68 | -1 | 0.78690257 | 0.67869086 | 0.66953992 | 0.66542862 | -0.01326224 |
| 3 | 68 | 1 | 0.79647229 | 0.63293300 | 0.63076381 | 0.64293047 | 0.00999747 |
| 3 | 71 | -1 | 0.78821429 | 0.68511801 | 0.67307985 | 0.67216745 | -0.01295056 |
| 3 | 71 | 1 | 0.80285704 | 0.64808147 | 0.64532495 | 0.65373524 | 0.00565376 |

Outline-only identity dùng cùng body geometry ở hai phía: uniforms/userData T1=1.75,T2/T3=1.5,T0=none; key chess-outline-v1, shader, construction, compaction và material giữ nguyên. Whole-E9 triangle giảm của Mã không bị tính thành regression outline. T3 không có gate image identity toàn thay đổi.

## 4. Diều — replay và cohort lịch sử

Historical pre-ACT1 cameraFrame được ghép với đúng framing helper trong attachment PAIRING.md; base/final dùng helper riêng của revision. Không cài runtime cũ. SHA thực tế camera/helper/sim/wind trong kite-settle.json. Wind epoch cố định tại launch, seed1793481600000+run×100000; hand anchor(0,3.55,.42), empty obstacles, current launchKite/stepKite/kitePosition. Không đại diện cho vật cản trong thành phố. Settle là mẫu sớm nhất cách quaternion cuối≤1° và giữ≤1° về sau. Mỗi replay≥6.5s; không so thời lượng replay với GPU lịch sử.

144 replays =48 ca×3 source, trong 1.22s, dưới cap200/10phút:12 ca portrait dùng4 trace model-dt×runs0–2;36 ca fixed1/30 và1/60×portrait390×844 touch/landscape844×390 touch/PC1280×720 non-touch×10h/21h×runs0–2, tại square. Base settle delta lớn nhất so pre-ACT1 là 0.000ms; không ca nào>300ms. Giữ omega5, kite_world và camera/session/sim/framing/hold không đổi; không tạo e9_kite_settle test và không chụp portrait strip vì không đổi code.

Cohort attachment được inflateRawSync, zip columns/rows và kiểm rowCount cho base24/final24/candidate2 18/candidate3 2. Final portrait launch safe=1896/1896; portrait/10/square/run0 decode5453.9→5761.2ms (+307.3ms). Đây là cohort lịch sử riêng. Bốn dòng quaternion đã làm tròn có decoded settle khác summary gốc; tool giữ cả hai và liệt kê quantizedDifferences, không thay bằng số replay.

| Profile | Cases | Safe final/total | Max launch°/frame | Max flight°/frame | Worst settle delta ms |
| --- | --- | --- | --- | --- | --- |
| portrait | 24 | 7566/7566 | 6.000000 | 0.212899 | 0.000000 |
| landscape | 12 | 3522/3522 | 6.000000 | 0.044875 | 0.000000 |
| pc | 12 | 3386/3522 | 7.500000 | 0.074321 | 0.000000 |

Launch caps portrait6°, còn lại7.5° và flight6° đạt. **Safety FAIL ở12 ca PC trên cả base/final**, không phải settle regression. Ví dụ fixed30/run0/10h frame6 tại233.333ms có kite NDC x≈−1.2911, ngoài màn hình. Cần owner framing xử lý; item chỉ cho sửa ease khi settle tái hiện>300ms nên không sửa ngoài scope. `kite-settle.exit=1` giữ đúng. Existing j12b/act1_kite_camera vẫn chạy nguyên trạng.

## 5. Test, release và scope

| Command/log | Exit | Tests | Pass | Fail | Skip |
| --- | --- | --- | --- | --- | --- |
| base-focused | 1 | 354 | 353 | 1 | 0 |
| new-on-base | 1 | 45 | 23 | 22 | 0 |
| final-focused | 1 | 399 | 391 | 8 | 0 |
| release-base | 0 | 87 | 81 | 0 | 6 |
| release-final | 0 | 87 | 81 | 0 | 6 |

Base failure độc lập: `two generator runs produce byte-identical checked-in outputs` tại tests/j12b_spots.test.mjs:43; generated hash e6838525bde08b6fa8fefdff0bd7d90bc54fc17fcb5a885f2a97889db58f6dcb khác expected cf0473806efdfd77c6168329ca0edfaf8453eaeb223adac82381802868b3a09e. Final giữ đúng lỗi này, không sửa generator/output/test. Bảy lỗi mới trên final là assertion em .775R<.96875R theo size stop, ghi rõ PARTIAL. Không exclude/repin test hoặc glob; existing j13b_pieces, j13b_act1f, act1_chess_look, j13c_labels, j13aF_faces, Perft và Board contracts đều đạt.

Red proof cùng test trên snapshot production dispatch (không missing-import):

| Tên assertion đỏ trên base | Final |
| --- | --- |
| E9 Knight principal plan axis TIER 1 | PASS |
| E9 Knight head thickness TIER 1 | PASS |
| E9 Knight muzzle step TIER 1 | PASS |
| E9 Knight ear step TIER 1 | PASS |
| E9 Knight principal plan axis TIER 2 | PASS |
| E9 Knight head thickness TIER 2 | PASS |
| E9 Knight muzzle step TIER 2 | PASS |
| E9 Knight ear step TIER 2 | PASS |
| E9 Knight principal plan axis TIER 3 | PASS |
| E9 Knight head thickness TIER 3 | PASS |
| E9 Knight muzzle step TIER 3 | PASS |
| E9 Knight ear step TIER 3 | PASS |
| E9 outline pixels TIER 1 | PASS |
| E9 label em and full name: Tướng | FAIL / size stop |
| E9 label em and full name: Sĩ | FAIL / size stop |
| E9 label em and full name: Tượng | FAIL / size stop |
| E9 label em and full name: Xe | FAIL / size stop |
| E9 label em and full name: Pháo | FAIL / size stop |
| E9 label em and full name: Mã | FAIL / size stop |
| E9 label em and full name: Tốt | FAIL / size stop |
| E9 Vietnamese ink contrast red day | PASS |
| E9 Vietnamese ink contrast red night | PASS |

Node commands giữ đúng --import ./tests/net/register.mjs, --test-concurrency=1 và timeout theo acceptance; exact commands/exits/evidence ở self_review.md. New tests45: base23pass/22fail; final38pass/7fail. Không hạ test kích thước để đổi trạng thái thành xanh.

Release suites base/final81pass/6 ENV skips,0fail. `release` gọi planBuild(repo,commit,manifest của commit) trên cả hai bản; base 2753 errors, final 2753 errors, new refusals=0, exit 0. Mọi errors entry giữ nguyên trong release.json; chỉ chuẩn hóa SHA revision và line numbers. Không fetch ASSETS_SHA vắng mặt. Full release build chưa được chứng nhận khi asset/audio Git objects thiếu. Manifest toàn tệp byte-identical, đúng1 literal preload Hán và2 literal Mã live; scoped entry counts textures1/chess-pieces2/chess-set-data1/guide2 đúng, các owner objects giữ nguyên. esbuild có sẵn; không install.

Global brands base/final có một finding kế thừa ở js/gfx/profile.js:4 (comment nhận diện thiết bị), không sửa owner. Changed-file brand scan phải0 finding mới; xem scope.json. Diff-check, exhaustive allowlist, denylist và EOF-only KNOWLEDGE ở scope.json/self_review.md. Chỉ production3 tệp textures/chess-pieces/chess-outline thay đổi. HUD/copy/xq-pieces/kite và mọi owner khác không đổi.

## 6. Browser, ảnh và diag

Một Chromium tại một thời điểm, một world page hoạt động, base/final modules có cache riêng. TIER1 thực sự1 ở390×844, TIER3 thực sự3 ở960×540 mặc dù GLB remap lite; DPR/pixel ratio1. Không dùng CPU cadence làm chứng chỉ FPS. /opt/box/game-shot.mjs đã chạy một lần: game entry đạt,0 pageerror/console/JS/GLB fail, xem e9a-entry/summary.json. Các attempt lỗi vẫn giữ log/JSON, không biến timeout thành PASS.

Final shots phase=complete, pass=False, exit 1; 224 atlas rows, 384 screen rows, 350 image entries, 41 sheets. Có full frames, crop coordinates, A/B sheets cho14 mặt theo ngày/đêm Việt/Hán và khai cuộc, DOM đầy đủ VI/EN/profiles/states, Mã sáng/tối21h pitch68/71 T1/T3 cùng hai SVG tự vẽ attachment, crop outline T1. `inspection.md` ghi các sheet đã xem thực tế. Ảnh Mã nhìn từ ghế cho thấy đầu thẳng/rộng hơn nhưng vẫn là góc gần chính diện; dải viền sáng mảnh trên đầu tối T3 và speckle cần E13 xem trên GPU thật. Không tuyên bố tương đương art với SVG nhìn ngang.

T1 health0 pageerror/console/HTTP JS/GLB fail. T3 có HTTP404 và last GLB failure ở assets/n2s/N1_body_male.glb: gói lite không có shared body. Legacy N1_Nam.glb không có n2SharedBody metadata; thay thế giả sẽ vi phạm schema nên giữ request lỗi và fallback thật, không hạ TIER hay sửa asset/runtime owner. Đây là gate browser môi trường chưa đạt, dù ảnh bàn cờ đã tạo đủ. summary.json ghi GPU, font statuses, source hashes, lỗi HTTP/JS và remap thực tế.

Sau khi shots đóng browser, tools/diag.mjs nguyên bản được chạy đúng một lần với --port8177 --quality lite --software --server off và CHROME_PATH=/usr/bin/chromium. diag-input kiểm MANIFEST SHA-256, parseHeroKeep/rbHash với HERO_META.keepHash, chỉ tạo symlink input QA khi vắng, cleanup chỉ xóa link do lượt này tạo. Diag PASS exit0: toàn bộ thực thể OK,0 lỗi JS, traffic violations0. Input SHA-256 khớp MANIFEST, rbHash/keepHash=aac29fa2; setup created=true, cleanup removed=true, server dừng và không còn link audit. Kết quả ở diag.log/.exit, diag-input.json, diag-input-cleanup.json, server-ready.exit; không có audit patch. Wrapper shell nhận143 khi dừng timeout server sau cleanup thành công; brands-final được chạy riêng tiếp theo, không chạy lại diag. Không dùng in-session diag adapter.

## 7. Handoff E13 và giới hạn

E13 trên GPU thật: nhãn phone T1 ngày/đêm trên máy owner với pixel ratio thực (tối đa1.5); Mã pitch68–71 trên phone và PC T3; speckle outline T1 đêm; ACT1F#3 tools/qa/act1f_outline_ab.mjs --gpu trên RTX4060, FPS−2%/p95+5%; portrait/10/square/run0 settle so GPU historical base+300ms;60fps seated chess/xiangqi trên PC T3 và phone T1. Các mục này E13-only N/A trong hộp, không phải FPS PASS. Camera/disc sizing cho nhãn và PC launch framing cần owner ngoài E9a; không có quyết định owner giữa lượt.

Một self-review và một fix pass: review-pass.md bắt đầu19:36UTC; sửa tương phản Hán ban ngày, yaw của mẫu QA, crop/sheets và độ chặt checker, không có review/fix job thứ hai. Mandatory acceptance audit cuối là self_review.md. Thời gian đã dùng khi lập báo cáo 102.8phút; cgroup peak 3609.5MiB; tmpfs /work dùng 947.1MiB/2560MiB. Không đạt240phút hay mốc dừng implementation T+220. Chỉ giữ evidence nhỏ, không video/trace toàn khung.

## Phụ lục A — toàn bộ atlas base→final

Cột em/ink-height là pixel atlas thực; radius là R. Mỗi dòng ghi một key×day/night×Việt/Hán×size, đủ14 mặt mỗi nhóm. Số đầy đủ không làm tròn trong metrics-atlas.csv và summary.json.

| Size | Mode | Time | Key / tên | Em px B→F | Ink H B→F | Contrast B→F | Radius/R B→F |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 512 | viet | day | K / Tướng | 49.600 → 49.600 | 53 → 53 | 4.9776 → 7.4610 | 0.895205 → 0.921279 |
| 512 | viet | day | A / Sĩ | 49.600 → 49.600 | 42 → 42 | 5.1121 → 7.6625 | 0.553421 → 0.553421 |
| 512 | viet | day | E / Tượng | 49.600 → 49.600 | 53 → 53 | 4.9751 → 7.4572 | 0.895205 → 0.921279 |
| 512 | viet | day | R / Xe | 49.600 → 49.600 | 41 → 41 | 5.0631 → 7.5892 | 0.630542 → 0.630542 |
| 512 | viet | day | C / Pháo | 49.600 → 49.600 | 43 → 43 | 5.0119 → 7.5124 | 0.892473 → 0.892473 |
| 512 | viet | day | H / Mã | 49.600 → 49.600 | 42 → 42 | 5.0631 → 7.5892 | 0.669965 → 0.669965 |
| 512 | viet | day | P / Tốt | 49.600 → 49.600 | 49 → 49 | 5.0631 → 7.5892 | 0.765226 → 0.765226 |
| 512 | viet | day | k / Tướng | 49.600 → 49.600 | 53 → 53 | 12.1009 → 12.1009 | 0.895205 → 0.895205 |
| 512 | viet | day | a / Sĩ | 49.600 → 49.600 | 42 → 42 | 12.4341 → 12.4341 | 0.553421 → 0.553421 |
| 512 | viet | day | e / Tượng | 49.600 → 49.600 | 53 → 53 | 12.1009 → 12.1009 | 0.895205 → 0.895205 |
| 512 | viet | day | r / Xe | 49.600 → 49.600 | 41 → 41 | 12.3214 → 12.3214 | 0.630542 → 0.630542 |
| 512 | viet | day | c / Pháo | 49.600 → 49.600 | 43 → 43 | 12.1905 → 12.1905 | 0.892473 → 0.892473 |
| 512 | viet | day | h / Mã | 49.600 → 49.600 | 42 → 42 | 12.3214 → 12.3214 | 0.669965 → 0.669965 |
| 512 | viet | day | p / Tốt | 49.600 → 49.600 | 49 → 49 | 12.3151 → 12.3151 | 0.765226 → 0.765226 |
| 512 | viet | night | K / Tướng | 49.600 → 49.600 | 53 → 53 | 3.7442 → 7.4610 | 0.895205 → 0.921279 |
| 512 | viet | night | A / Sĩ | 49.600 → 49.600 | 42 → 42 | 3.8453 → 7.6625 | 0.553421 → 0.553421 |
| 512 | viet | night | E / Tượng | 49.600 → 49.600 | 53 → 53 | 3.7423 → 7.4572 | 0.895205 → 0.921279 |
| 512 | viet | night | R / Xe | 49.600 → 49.600 | 41 → 41 | 3.8085 → 7.5892 | 0.630542 → 0.630542 |
| 512 | viet | night | C / Pháo | 49.600 → 49.600 | 43 → 43 | 3.7700 → 7.5124 | 0.892473 → 0.892473 |
| 512 | viet | night | H / Mã | 49.600 → 49.600 | 42 → 42 | 3.8085 → 7.5892 | 0.669965 → 0.669965 |
| 512 | viet | night | P / Tốt | 49.600 → 49.600 | 49 → 49 | 3.8085 → 7.5892 | 0.765226 → 0.765226 |
| 512 | viet | night | k / Tướng | 49.600 → 49.600 | 53 → 53 | 12.1009 → 12.1009 | 0.895205 → 0.895205 |
| 512 | viet | night | a / Sĩ | 49.600 → 49.600 | 42 → 42 | 12.4341 → 12.4341 | 0.553421 → 0.553421 |
| 512 | viet | night | e / Tượng | 49.600 → 49.600 | 53 → 53 | 12.1009 → 12.1009 | 0.895205 → 0.895205 |
| 512 | viet | night | r / Xe | 49.600 → 49.600 | 41 → 41 | 12.3214 → 12.3214 | 0.630542 → 0.630542 |
| 512 | viet | night | c / Pháo | 49.600 → 49.600 | 43 → 43 | 12.1905 → 12.1905 | 0.892473 → 0.892473 |
| 512 | viet | night | h / Mã | 49.600 → 49.600 | 42 → 42 | 12.3214 → 12.3214 | 0.669965 → 0.669965 |
| 512 | viet | night | p / Tốt | 49.600 → 49.600 | 49 → 49 | 12.3151 → 12.3151 | 0.765226 → 0.765226 |
| 512 | han | day | K / Tướng | 65.280 → 65.280 | 65 → 65 | 5.0773 → 7.6105 | 0.683315 → 0.683315 |
| 512 | han | day | A / Sĩ | 65.280 → 65.280 | 66 → 66 | 5.1121 → 7.6625 | 0.660422 → 0.660422 |
| 512 | han | day | E / Tượng | 65.280 → 65.280 | 65 → 65 | 5.0657 → 7.5931 | 0.669965 → 0.669965 |
| 512 | han | day | R / Xe | 65.280 → 65.280 | 66 → 66 | 5.0657 → 7.5931 | 0.667775 → 0.667775 |
| 512 | han | day | C / Pháo | 65.280 → 65.280 | 66 → 66 | 5.0657 → 7.5931 | 0.669965 → 0.669965 |
| 512 | han | day | H / Mã | 65.280 → 65.280 | 66 → 66 | 5.0631 → 7.5892 | 0.691483 → 0.691483 |
| 512 | han | day | P / Tốt | 65.280 → 65.280 | 66 → 66 | 5.0631 → 7.5892 | 0.643192 → 0.643192 |
| 512 | han | day | k / Tướng | 65.280 → 65.280 | 66 → 66 | 12.4341 → 12.4341 | 0.685099 → 0.685099 |
| 512 | han | day | a / Sĩ | 65.280 → 65.280 | 60 → 60 | 12.3214 → 12.3214 | 0.567362 → 0.567362 |
| 512 | han | day | e / Tượng | 65.280 → 65.280 | 66 → 66 | 12.4341 → 12.4341 | 0.622750 → 0.622750 |
| 512 | han | day | r / Xe | 65.280 → 65.280 | 65 → 65 | 12.4341 → 12.4341 | 0.640911 → 0.640911 |
| 512 | han | day | c / Pháo | 65.280 → 65.280 | 64 → 64 | 12.3214 → 12.3214 | 0.685811 → 0.685811 |
| 512 | han | day | h / Mã | 65.280 → 65.280 | 66 → 66 | 12.3214 → 12.3214 | 0.656715 → 0.656715 |
| 512 | han | day | p / Tốt | 65.280 → 65.280 | 65 → 65 | 12.4405 → 12.4405 | 0.621180 → 0.621180 |
| 512 | han | night | K / Tướng | 65.280 → 65.280 | 65 → 65 | 3.8192 → 7.6105 | 0.683315 → 0.683315 |
| 512 | han | night | A / Sĩ | 65.280 → 65.280 | 66 → 66 | 3.8453 → 7.6625 | 0.660422 → 0.660422 |
| 512 | han | night | E / Tượng | 65.280 → 65.280 | 65 → 65 | 3.8104 → 7.5931 | 0.669965 → 0.669965 |
| 512 | han | night | R / Xe | 65.280 → 65.280 | 66 → 66 | 3.8104 → 7.5931 | 0.667775 → 0.667775 |
| 512 | han | night | C / Pháo | 65.280 → 65.280 | 66 → 66 | 3.8104 → 7.5931 | 0.669965 → 0.669965 |
| 512 | han | night | H / Mã | 65.280 → 65.280 | 66 → 66 | 3.8085 → 7.5892 | 0.691483 → 0.691483 |
| 512 | han | night | P / Tốt | 65.280 → 65.280 | 66 → 66 | 3.8085 → 7.5892 | 0.643192 → 0.643192 |
| 512 | han | night | k / Tướng | 65.280 → 65.280 | 66 → 66 | 12.4341 → 12.4341 | 0.685099 → 0.685099 |
| 512 | han | night | a / Sĩ | 65.280 → 65.280 | 60 → 60 | 12.3214 → 12.3214 | 0.567362 → 0.567362 |
| 512 | han | night | e / Tượng | 65.280 → 65.280 | 66 → 66 | 12.4341 → 12.4341 | 0.622750 → 0.622750 |
| 512 | han | night | r / Xe | 65.280 → 65.280 | 65 → 65 | 12.4341 → 12.4341 | 0.640911 → 0.640911 |
| 512 | han | night | c / Pháo | 65.280 → 65.280 | 64 → 64 | 12.3214 → 12.3214 | 0.685811 → 0.685811 |
| 512 | han | night | h / Mã | 65.280 → 65.280 | 66 → 66 | 12.3214 → 12.3214 | 0.656715 → 0.656715 |
| 512 | han | night | p / Tốt | 65.280 → 65.280 | 65 → 65 | 12.4405 → 12.4405 | 0.621180 → 0.621180 |
| 1024 | viet | day | K / Tướng | 99.200 → 99.200 | 105 → 105 | 5.0119 → 7.5124 | 0.895835 → 0.913244 |
| 1024 | viet | day | A / Sĩ | 99.200 → 99.200 | 83 → 83 | 5.1121 → 7.6625 | 0.548686 → 0.548686 |
| 1024 | viet | day | E / Tượng | 99.200 → 99.200 | 106 → 106 | 4.9751 → 7.4572 | 0.895835 → 0.913244 |
| 1024 | viet | day | R / Xe | 99.200 → 99.200 | 81 → 81 | 5.0657 → 7.5931 | 0.620811 → 0.620811 |
| 1024 | viet | day | C / Pháo | 99.200 → 99.200 | 85 → 85 | 5.0119 → 7.5124 | 0.894540 → 0.894540 |
| 1024 | viet | day | H / Mã | 99.200 → 99.200 | 84 → 84 | 5.0631 → 7.5892 | 0.660538 → 0.660538 |
| 1024 | viet | day | P / Tốt | 99.200 → 99.200 | 97 → 97 | 5.0631 → 7.5892 | 0.766919 → 0.766919 |
| 1024 | viet | day | k / Tướng | 99.200 → 99.200 | 105 → 105 | 12.1070 → 12.1070 | 0.895835 → 0.895835 |
| 1024 | viet | day | a / Sĩ | 99.200 → 99.200 | 83 → 83 | 12.4341 → 12.4341 | 0.548686 → 0.548686 |
| 1024 | viet | day | e / Tượng | 99.200 → 99.200 | 106 → 106 | 12.1009 → 12.1009 | 0.895835 → 0.895835 |
| 1024 | viet | day | r / Xe | 99.200 → 99.200 | 81 → 81 | 12.3214 → 12.3214 | 0.620811 → 0.620811 |
| 1024 | viet | day | c / Pháo | 99.200 → 99.200 | 85 → 85 | 12.1905 → 12.1905 | 0.894540 → 0.894540 |
| 1024 | viet | day | h / Mã | 99.200 → 99.200 | 84 → 84 | 12.3214 → 12.3214 | 0.660538 → 0.660538 |
| 1024 | viet | day | p / Tốt | 99.200 → 99.200 | 97 → 97 | 12.3151 → 12.3151 | 0.766919 → 0.766919 |
| 1024 | viet | night | K / Tướng | 99.200 → 99.200 | 105 → 105 | 3.7700 → 7.5124 | 0.895835 → 0.913244 |
| 1024 | viet | night | A / Sĩ | 99.200 → 99.200 | 83 → 83 | 3.8453 → 7.6625 | 0.548686 → 0.548686 |
| 1024 | viet | night | E / Tượng | 99.200 → 99.200 | 106 → 106 | 3.7423 → 7.4572 | 0.895835 → 0.913244 |
| 1024 | viet | night | R / Xe | 99.200 → 99.200 | 81 → 81 | 3.8104 → 7.5931 | 0.620811 → 0.620811 |
| 1024 | viet | night | C / Pháo | 99.200 → 99.200 | 85 → 85 | 3.7700 → 7.5124 | 0.894540 → 0.894540 |
| 1024 | viet | night | H / Mã | 99.200 → 99.200 | 84 → 84 | 3.8085 → 7.5892 | 0.660538 → 0.660538 |
| 1024 | viet | night | P / Tốt | 99.200 → 99.200 | 97 → 97 | 3.8085 → 7.5892 | 0.766919 → 0.766919 |
| 1024 | viet | night | k / Tướng | 99.200 → 99.200 | 105 → 105 | 12.1070 → 12.1070 | 0.895835 → 0.895835 |
| 1024 | viet | night | a / Sĩ | 99.200 → 99.200 | 83 → 83 | 12.4341 → 12.4341 | 0.548686 → 0.548686 |
| 1024 | viet | night | e / Tượng | 99.200 → 99.200 | 106 → 106 | 12.1009 → 12.1009 | 0.895835 → 0.895835 |
| 1024 | viet | night | r / Xe | 99.200 → 99.200 | 81 → 81 | 12.3214 → 12.3214 | 0.620811 → 0.620811 |
| 1024 | viet | night | c / Pháo | 99.200 → 99.200 | 85 → 85 | 12.1905 → 12.1905 | 0.894540 → 0.894540 |
| 1024 | viet | night | h / Mã | 99.200 → 99.200 | 84 → 84 | 12.3214 → 12.3214 | 0.660538 → 0.660538 |
| 1024 | viet | night | p / Tốt | 99.200 → 99.200 | 97 → 97 | 12.3151 → 12.3151 | 0.766919 → 0.766919 |
| 1024 | han | day | K / Tướng | 130.560 → 130.560 | 130 → 130 | 5.1121 → 7.6625 | 0.684675 → 0.684675 |
| 1024 | han | day | A / Sĩ | 130.560 → 130.560 | 130 → 130 | 5.1147 → 7.6665 | 0.665692 → 0.665692 |
| 1024 | han | day | E / Tượng | 130.560 → 130.560 | 129 → 129 | 5.1005 → 7.6451 | 0.681996 → 0.681996 |
| 1024 | han | day | R / Xe | 130.560 → 130.560 | 130 → 130 | 5.1121 → 7.6625 | 0.673078 → 0.673078 |
| 1024 | han | day | C / Pháo | 130.560 → 130.560 | 132 → 132 | 5.1005 → 7.6451 | 0.681996 → 0.681996 |
| 1024 | han | day | H / Mã | 130.560 → 130.560 | 130 → 130 | 5.0657 → 7.5931 | 0.696869 → 0.696869 |
| 1024 | han | day | P / Tốt | 130.560 → 130.560 | 131 → 131 | 5.0631 → 7.5892 | 0.641981 → 0.641981 |
| 1024 | han | day | k / Tướng | 130.560 → 130.560 | 130 → 130 | 12.4405 → 12.4405 | 0.685566 → 0.685566 |
| 1024 | han | day | a / Sĩ | 130.560 → 130.560 | 121 → 121 | 12.4251 → 12.4251 | 0.582464 → 0.582464 |
| 1024 | han | day | e / Tượng | 130.560 → 130.560 | 130 → 130 | 12.4405 → 12.4405 | 0.622578 → 0.622578 |
| 1024 | han | day | r / Xe | 130.560 → 130.560 | 129 → 129 | 12.4405 → 12.4405 | 0.646434 → 0.646434 |
| 1024 | han | day | c / Pháo | 130.560 → 130.560 | 126 → 126 | 12.4059 → 12.4059 | 0.685566 → 0.685566 |
| 1024 | han | day | h / Mã | 130.560 → 130.560 | 130 → 130 | 12.3214 → 12.3214 | 0.662106 → 0.662106 |
| 1024 | han | day | p / Tốt | 130.560 → 130.560 | 130 → 130 | 12.4405 → 12.4405 | 0.625805 → 0.625805 |
| 1024 | han | night | K / Tướng | 130.560 → 130.560 | 130 → 130 | 3.8453 → 7.6625 | 0.684675 → 0.684675 |
| 1024 | han | night | A / Sĩ | 130.560 → 130.560 | 130 → 130 | 3.8473 → 7.6665 | 0.665692 → 0.665692 |
| 1024 | han | night | E / Tượng | 130.560 → 130.560 | 129 → 129 | 3.8366 → 7.6451 | 0.681996 → 0.681996 |
| 1024 | han | night | R / Xe | 130.560 → 130.560 | 130 → 130 | 3.8453 → 7.6625 | 0.673078 → 0.673078 |
| 1024 | han | night | C / Pháo | 130.560 → 130.560 | 132 → 132 | 3.8366 → 7.6451 | 0.681996 → 0.681996 |
| 1024 | han | night | H / Mã | 130.560 → 130.560 | 130 → 130 | 3.8104 → 7.5931 | 0.696869 → 0.696869 |
| 1024 | han | night | P / Tốt | 130.560 → 130.560 | 131 → 131 | 3.8085 → 7.5892 | 0.641981 → 0.641981 |
| 1024 | han | night | k / Tướng | 130.560 → 130.560 | 130 → 130 | 12.4405 → 12.4405 | 0.685566 → 0.685566 |
| 1024 | han | night | a / Sĩ | 130.560 → 130.560 | 121 → 121 | 12.4251 → 12.4251 | 0.582464 → 0.582464 |
| 1024 | han | night | e / Tượng | 130.560 → 130.560 | 130 → 130 | 12.4405 → 12.4405 | 0.622578 → 0.622578 |
| 1024 | han | night | r / Xe | 130.560 → 130.560 | 129 → 129 | 12.4405 → 12.4405 | 0.646434 → 0.646434 |
| 1024 | han | night | c / Pháo | 130.560 → 130.560 | 126 → 126 | 12.4059 → 12.4059 | 0.685566 → 0.685566 |
| 1024 | han | night | h / Mã | 130.560 → 130.560 | 130 → 130 | 12.3214 → 12.3214 | 0.662106 → 0.662106 |
| 1024 | han | night | p / Tốt | 130.560 → 130.560 | 130 → 130 | 12.4405 → 12.4405 | 0.625805 → 0.625805 |

## Phụ lục B — toàn bộ màn hình base→final

Đơn vị drawing-buffer px, không CSS/DPR-scaled. A/B mỗi nhóm gồm7 quân kiểm và tướng đối diện để giữ position; opening32 quân là diagnostic. Gate chỉ cho A/B em≥12. G1d xét nearest Việt trong A/B; font Hán được báo riêng. Giá trị đầy đủ ở metrics-screen.csv và summary.json.

| Pos | Hour | Mode | Key@cell | Near | Em px B→F | Ink H B→F | Contrast B→F | Gate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | 10 | viet | k@3 |  | 5.905507 → 5.905507 | 7 → 7 | 3.7393 → 3.7393 | report |
| A | 10 | viet | P@88 | yes | 11.473428 → 11.473428 | 15 → 15 | 3.1952 → 4.7129 | report |
| A | 10 | viet | C@87 | yes | 11.425133 → 11.425133 | 13 → 13 | 3.2040 → 4.7309 | report |
| A | 10 | viet | R@82 | yes | 11.473428 → 11.473428 | 13 → 13 | 3.3510 → 5.0060 | report |
| A | 10 | viet | H@83 | yes | 11.425133 → 11.425133 | 13 → 13 | 3.3752 → 5.0870 | report |
| A | 10 | viet | E@84 | yes | 11.396058 → 11.396058 | 15 → 15 | 2.8661 → 3.9833 | report |
| A | 10 | viet | K@85 | yes | 11.429261 → 11.429261 | 14 → 14 | 2.8805 → 4.0039 | report |
| A | 10 | viet | A@86 | yes | 11.396058 → 11.396058 | 13 → 13 | 3.1972 → 4.6810 | report |
| B | 10 | viet | r@82 | yes | 11.473428 → 11.473428 | 13 → 13 | 8.6422 → 8.6422 | report |
| B | 10 | viet | h@83 | yes | 11.425133 → 11.425133 | 13 → 13 | 8.8616 → 8.8616 | report |
| B | 10 | viet | e@84 | yes | 11.396058 → 11.396058 | 15 → 15 | 6.1203 → 6.1203 | report |
| B | 10 | viet | a@86 | yes | 11.396058 → 11.396058 | 13 → 13 | 7.7515 → 7.7515 | report |
| B | 10 | viet | k@85 | yes | 11.429261 → 11.429261 | 14 → 14 | 6.2348 → 6.2348 | report |
| B | 10 | viet | c@87 | yes | 11.425133 → 11.425133 | 13 → 13 | 7.9374 → 7.9374 | report |
| B | 10 | viet | p@88 | yes | 11.473428 → 11.473428 | 15 → 15 | 7.8363 → 7.8363 | report |
| B | 10 | viet | K@3 |  | 5.905507 → 5.905507 | 7 → 7 | 2.3540 → 2.9398 | report |
| opening | 10 | viet | r@0 |  | 5.971662 → 5.971662 | 6 → 6 | 4.9647 → 4.9647 | report |
| opening | 10 | viet | h@1 |  | 5.936852 → 5.936852 | 6 → 6 | 8.6923 → 8.6923 | report |
| opening | 10 | viet | e@2 |  | 5.911862 → 5.911862 | 7 → 7 | 3.7393 → 3.7393 | report |
| opening | 10 | viet | a@3 |  | 5.896817 → 5.896817 | 6 → 6 | 4.7362 → 4.7362 | report |
| opening | 10 | viet | k@4 |  | 5.900432 → 5.900432 | 7 → 7 | 3.9612 → 3.9612 | report |
| opening | 10 | viet | c@19 |  | 6.752939 → 6.752939 | 7 → 7 | 4.9183 → 4.9183 | report |
| opening | 10 | viet | p@27 |  | 7.267947 → 7.267947 | 9 → 9 | 5.1506 → 5.1506 | report |
| opening | 10 | viet | a@5 |  | 5.896817 → 5.896817 | 6 → 6 | 4.8225 → 4.8225 | report |
| opening | 10 | viet | e@6 |  | 5.911862 → 5.911862 | 7 → 7 | 3.8542 → 3.8542 | report |
| opening | 10 | viet | h@7 |  | 5.936852 → 5.936852 | 6 → 6 | 8.3405 → 8.3405 | report |
| opening | 10 | viet | r@8 |  | 5.971662 → 5.971662 | 6 → 6 | 5.5385 → 5.5385 | report |
| opening | 10 | viet | c@25 |  | 6.752939 → 6.752939 | 7 → 7 | 5.0384 → 5.0384 | report |
| opening | 10 | viet | p@29 |  | 7.195166 → 7.195166 | 9 → 9 | 4.1491 → 4.1491 | report |
| opening | 10 | viet | p@31 |  | 7.170741 → 7.170741 | 9 → 9 | 4.4804 → 4.4804 | report |
| opening | 10 | viet | p@33 |  | 7.195166 → 7.195166 | 9 → 9 | 5.5449 → 5.5449 | report |
| opening | 10 | viet | p@35 |  | 7.267947 → 7.267947 | 9 → 9 | 5.1493 → 5.1493 | report |
| opening | 10 | viet | P@54 |  | 9.037135 → 9.037135 | 12 → 12 | 2.9197 → 4.0589 | report |
| opening | 10 | viet | P@56 |  | 8.946638 → 8.946638 | 12 → 12 | 2.7645 → 3.7189 | report |
| opening | 10 | viet | P@58 |  | 8.916268 → 8.916268 | 12 → 12 | 2.9201 → 4.0380 | report |
| opening | 10 | viet | P@60 |  | 8.946638 → 8.946638 | 12 → 12 | 2.6967 → 3.6430 | report |
| opening | 10 | viet | P@62 |  | 9.037135 → 9.037135 | 12 → 12 | 2.7904 → 3.8087 | report |
| opening | 10 | viet | C@64 |  | 9.715599 → 9.715599 | 11 → 11 | 2.8819 → 4.0293 | report |
| opening | 10 | viet | C@70 |  | 9.715599 → 9.715599 | 11 → 11 | 2.7887 → 3.7450 | report |
| opening | 10 | viet | R@81 | yes | 11.540702 → 11.540702 | 12 → 12 | 3.3510 → 5.0060 | report |
| opening | 10 | viet | H@82 | yes | 11.473428 → 11.473428 | 13 → 13 | 3.4134 → 5.1582 | report |
| opening | 10 | viet | E@83 | yes | 11.425133 → 11.425133 | 15 → 15 | 3.1471 → 4.4337 | report |
| opening | 10 | viet | A@84 | yes | 11.396058 → 11.396058 | 12 → 12 | 3.1972 → 4.6810 | report |
| opening | 10 | viet | K@85 | yes | 11.429261 → 11.429261 | 14 → 14 | 2.8805 → 4.0039 | report |
| opening | 10 | viet | A@86 | yes | 11.396058 → 11.396058 | 13 → 13 | 3.1972 → 4.6810 | report |
| opening | 10 | viet | E@87 | yes | 11.425133 → 11.425133 | 15 → 15 | 3.0147 → 4.3014 | report |
| opening | 10 | viet | H@88 | yes | 11.473428 → 11.473428 | 13 → 13 | 3.3095 → 4.9367 | report |
| opening | 10 | viet | R@89 | yes | 11.540702 → 11.540702 | 13 → 13 | 3.3095 → 4.9367 | report |
| A | 10 | han | k@3 |  | 7.772409 → 7.772409 | 9 → 9 | 7.2199 → 7.2199 | report |
| A | 10 | han | P@88 | yes | 15.100512 → 15.100512 | 18 → 19 | 3.2153 → 4.7420 | yes |
| A | 10 | han | C@87 | yes | 15.036950 → 15.036950 | 19 → 19 | 3.4594 → 5.2347 | yes |
| A | 10 | han | R@82 | yes | 15.100512 → 15.100512 | 19 → 19 | 3.4371 → 5.2654 | yes |
| A | 10 | han | H@83 | yes | 15.036950 → 15.036950 | 18 → 18 | 3.4893 → 5.3990 | yes |
| A | 10 | han | E@84 | yes | 14.998683 → 14.998683 | 19 → 19 | 3.4184 → 5.1611 | yes |
| A | 10 | han | K@85 | yes | 15.042382 → 15.042382 | 18 → 18 | 3.5734 → 5.5406 | yes |
| A | 10 | han | A@86 | yes | 14.998683 → 14.998683 | 19 → 19 | 3.3110 → 4.9693 | yes |
| B | 10 | han | r@82 | yes | 15.100512 → 15.100512 | 18 → 18 | 9.3423 → 9.3423 | yes |
| B | 10 | han | h@83 | yes | 15.036950 → 15.036950 | 18 → 18 | 8.8473 → 8.8473 | yes |
| B | 10 | han | e@84 | yes | 14.998683 → 14.998683 | 19 → 19 | 9.9532 → 9.9532 | yes |
| B | 10 | han | a@86 | yes | 14.998683 → 14.998683 | 16 → 16 | 8.2615 → 8.2615 | yes |
| B | 10 | han | k@85 | yes | 15.042382 → 15.042382 | 18 → 18 | 9.6299 → 9.6299 | yes |
| B | 10 | han | c@87 | yes | 15.036950 → 15.036950 | 17 → 17 | 8.9567 → 8.9567 | yes |
| B | 10 | han | p@88 | yes | 15.100512 → 15.100512 | 18 → 18 | 7.7439 → 7.7439 | yes |
| B | 10 | han | K@3 |  | 7.772409 → 7.772409 | 9 → 9 | 3.2824 → 4.8289 | report |
| opening | 10 | han | r@0 |  | 7.859478 → 7.859478 | 9 → 9 | 5.4190 → 5.4190 | report |
| opening | 10 | han | h@1 |  | 7.813664 → 7.813664 | 9 → 9 | 4.9213 → 4.9213 | report |
| opening | 10 | han | e@2 |  | 7.780774 → 7.780774 | 9 → 9 | 7.4150 → 7.4150 | report |
| opening | 10 | han | a@3 |  | 7.760973 → 7.760973 | 8 → 8 | 3.5776 → 3.5776 | report |
| opening | 10 | han | k@4 |  | 7.765730 → 7.765730 | 9 → 9 | 6.7615 → 6.7615 | report |
| opening | 10 | han | c@19 |  | 8.887739 → 8.887739 | 11 → 11 | 6.6311 → 6.6311 | report |
| opening | 10 | han | p@27 |  | 9.565556 → 9.565556 | 12 → 12 | 3.7488 → 3.7488 | report |
| opening | 10 | han | a@5 |  | 7.760973 → 7.760973 | 8 → 8 | 3.5750 → 3.5750 | report |
| opening | 10 | han | e@6 |  | 7.780774 → 7.780774 | 9 → 9 | 9.1175 → 9.1175 | report |
| opening | 10 | han | h@7 |  | 7.813664 → 7.813664 | 9 → 9 | 4.3382 → 4.3382 | report |
| opening | 10 | han | r@8 |  | 7.859478 → 7.859478 | 9 → 9 | 5.1231 → 5.1231 | report |
| opening | 10 | han | c@25 |  | 8.887739 → 8.887739 | 11 → 11 | 6.5644 → 6.5644 | report |
| opening | 10 | han | p@29 |  | 9.469767 → 9.469767 | 12 → 12 | 4.5026 → 4.5026 | report |
| opening | 10 | han | p@31 |  | 9.437621 → 9.437621 | 12 → 12 | 4.5257 → 4.5257 | report |
| opening | 10 | han | p@33 |  | 9.469767 → 9.469767 | 12 → 12 | 4.5817 → 4.5817 | report |
| opening | 10 | han | p@35 |  | 9.565556 → 9.565556 | 12 → 12 | 3.7398 → 3.7398 | report |
| opening | 10 | han | P@54 |  | 11.894036 → 11.894036 | 14 → 14 | 2.6980 → 3.6151 | report |
| opening | 10 | han | P@56 |  | 11.774930 → 11.774930 | 14 → 14 | 2.7531 → 3.7518 | report |
| opening | 10 | han | P@58 |  | 11.734959 → 11.734959 | 14 → 14 | 2.7132 → 3.6688 | report |
| opening | 10 | han | P@60 |  | 11.774930 → 11.774930 | 14 → 14 | 2.7575 → 3.7552 | report |
| opening | 10 | han | P@62 |  | 11.894036 → 11.894036 | 14 → 14 | 2.7188 → 3.6742 | report |
| opening | 10 | han | C@64 |  | 12.786981 → 12.786981 | 16 → 16 | 3.4113 → 5.1883 | report |
| opening | 10 | han | C@70 |  | 12.786981 → 12.786981 | 16 → 16 | 3.3808 → 5.0977 | report |
| opening | 10 | han | R@81 | yes | 15.189053 → 15.189053 | 18 → 18 | 3.4184 → 5.2347 | report |
| opening | 10 | han | H@82 | yes | 15.100512 → 15.100512 | 18 → 18 | 3.5122 → 5.3990 | report |
| opening | 10 | han | E@83 | yes | 15.036950 → 15.036950 | 19 → 19 | 3.4841 → 5.3580 | report |
| opening | 10 | han | A@84 | yes | 14.998683 → 14.998683 | 18 → 18 | 3.2932 → 4.9058 | report |
| opening | 10 | han | K@85 | yes | 15.042382 → 15.042382 | 18 → 18 | 3.5734 → 5.5406 | report |
| opening | 10 | han | A@86 | yes | 14.998683 → 14.998683 | 19 → 19 | 3.3110 → 4.9693 | report |
| opening | 10 | han | E@87 | yes | 15.036950 → 15.036950 | 19 → 19 | 3.4169 → 5.1963 | report |
| opening | 10 | han | H@88 | yes | 15.100512 → 15.100512 | 18 → 18 | 3.4232 → 5.2010 | report |
| opening | 10 | han | R@89 | yes | 15.189053 → 15.189053 | 18 → 18 | 3.3689 → 5.0705 | report |
| A | 21 | viet | k@3 |  | 5.905507 → 5.905507 | 7 → 7 | 4.8712 → 4.8712 | report |
| A | 21 | viet | P@88 | yes | 11.473428 → 11.473428 | 15 → 15 | 3.4577 → 5.2374 | report |
| A | 21 | viet | C@87 | yes | 11.425133 → 11.425133 | 13 → 13 | 3.4435 → 5.2139 | report |
| A | 21 | viet | R@82 | yes | 11.473428 → 11.473428 | 13 → 13 | 3.5205 → 5.3540 | report |
| A | 21 | viet | H@83 | yes | 11.425133 → 11.425133 | 13 → 13 | 3.4980 → 5.3338 | report |
| A | 21 | viet | E@84 | yes | 11.396058 → 11.396058 | 15 → 15 | 3.2487 → 4.8423 | report |
| A | 21 | viet | K@85 | yes | 11.429261 → 11.429261 | 14 → 14 | 3.2809 → 4.8813 | report |
| A | 21 | viet | A@86 | yes | 11.396058 → 11.396058 | 13 → 13 | 3.4677 → 5.2867 | report |
| B | 21 | viet | r@82 | yes | 11.473428 → 11.473428 | 13 → 13 | 5.9481 → 5.9481 | report |
| B | 21 | viet | h@83 | yes | 11.425133 → 11.425133 | 13 → 13 | 5.9934 → 5.9934 | report |
| B | 21 | viet | e@84 | yes | 11.396058 → 11.396058 | 15 → 15 | 5.5733 → 5.5733 | report |
| B | 21 | viet | a@86 | yes | 11.396058 → 11.396058 | 13 → 13 | 6.0010 → 6.0010 | report |
| B | 21 | viet | k@85 | yes | 11.429261 → 11.429261 | 14 → 14 | 5.6391 → 5.6391 | report |
| B | 21 | viet | c@87 | yes | 11.425133 → 11.425133 | 13 → 13 | 5.8737 → 5.8737 | report |
| B | 21 | viet | p@88 | yes | 11.473428 → 11.473428 | 15 → 15 | 5.9291 → 5.9291 | report |
| B | 21 | viet | K@3 |  | 5.905507 → 5.905507 | 7 → 7 | 2.9282 → 4.1981 | report |
| opening | 21 | viet | r@0 |  | 5.971662 → 5.971662 | 6 → 6 | 5.3626 → 5.3626 | report |
| opening | 21 | viet | h@1 |  | 5.936852 → 5.936852 | 6 → 6 | 5.9440 → 5.9440 | report |
| opening | 21 | viet | e@2 |  | 5.911862 → 5.911862 | 7 → 7 | 4.8604 → 4.8604 | report |
| opening | 21 | viet | a@3 |  | 5.896817 → 5.896817 | 6 → 6 | 5.3995 → 5.3995 | report |
| opening | 21 | viet | k@4 |  | 5.900432 → 5.900432 | 7 → 7 | 4.9928 → 4.9928 | report |
| opening | 21 | viet | c@19 |  | 6.752939 → 6.752939 | 7 → 7 | 5.3090 → 5.3090 | report |
| opening | 21 | viet | p@27 |  | 7.267947 → 7.267947 | 9 → 9 | 5.3866 → 5.3866 | report |
| opening | 21 | viet | a@5 |  | 5.896817 → 5.896817 | 6 → 6 | 5.4160 → 5.4160 | report |
| opening | 21 | viet | e@6 |  | 5.911862 → 5.911862 | 7 → 7 | 4.9253 → 4.9253 | report |
| opening | 21 | viet | h@7 |  | 5.936852 → 5.936852 | 6 → 6 | 5.9440 → 5.9440 | report |
| opening | 21 | viet | r@8 |  | 5.971662 → 5.971662 | 6 → 6 | 5.5590 → 5.5590 | report |
| opening | 21 | viet | c@25 |  | 6.752939 → 6.752939 | 7 → 7 | 5.3671 → 5.3671 | report |
| opening | 21 | viet | p@29 |  | 7.195166 → 7.195166 | 9 → 9 | 5.0745 → 5.0745 | report |
| opening | 21 | viet | p@31 |  | 7.170741 → 7.170741 | 9 → 9 | 5.2558 → 5.2558 | report |
| opening | 21 | viet | p@33 |  | 7.195166 → 7.195166 | 9 → 9 | 5.5071 → 5.5071 | report |
| opening | 21 | viet | p@35 |  | 7.267947 → 7.267947 | 9 → 9 | 5.4367 → 5.4367 | report |
| opening | 21 | viet | P@54 |  | 9.037135 → 9.037135 | 12 → 12 | 3.2581 → 4.8813 | report |
| opening | 21 | viet | P@56 |  | 8.946638 → 8.946638 | 12 → 12 | 3.1968 → 4.7544 | report |
| opening | 21 | viet | P@58 |  | 8.916268 → 8.916268 | 12 → 12 | 3.3096 → 4.8846 | report |
| opening | 21 | viet | P@60 |  | 8.946638 → 8.946638 | 12 → 12 | 3.1576 → 4.6896 | report |
| opening | 21 | viet | P@62 |  | 9.037135 → 9.037135 | 12 → 12 | 3.2203 → 4.8192 | report |
| opening | 21 | viet | C@64 |  | 9.715599 → 9.715599 | 11 → 11 | 3.2280 → 4.8441 | report |
| opening | 21 | viet | C@70 |  | 9.715599 → 9.715599 | 11 → 11 | 3.2163 → 4.8160 | report |
| opening | 21 | viet | R@81 | yes | 11.540702 → 11.540702 | 13 → 13 | 3.5105 → 5.2445 | report |
| opening | 21 | viet | H@82 | yes | 11.473428 → 11.473428 | 13 → 13 | 3.4956 → 5.3302 | report |
| opening | 21 | viet | E@83 | yes | 11.425133 → 11.425133 | 15 → 15 | 3.3087 → 5.0165 | report |
| opening | 21 | viet | A@84 | yes | 11.396058 → 11.396058 | 13 → 13 | 3.4492 → 5.2264 | report |
| opening | 21 | viet | K@85 | yes | 11.429261 → 11.429261 | 14 → 14 | 3.2809 → 4.8813 | report |
| opening | 21 | viet | A@86 | yes | 11.396058 → 11.396058 | 13 → 13 | 3.4677 → 5.2867 | report |
| opening | 21 | viet | E@87 | yes | 11.425133 → 11.425133 | 15 → 15 | 3.3293 → 5.0566 | report |
| opening | 21 | viet | H@88 | yes | 11.473428 → 11.473428 | 13 → 13 | 3.4825 → 5.3078 | report |
| opening | 21 | viet | R@89 | yes | 11.540702 → 11.540702 | 13 → 13 | 3.5410 → 5.3957 | report |
| A | 21 | han | k@3 |  | 7.772409 → 7.772409 | 9 → 9 | 5.7941 → 5.7941 | report |
| A | 21 | han | P@88 | yes | 15.100512 → 15.100512 | 19 → 19 | 3.4624 → 5.2445 | yes |
| A | 21 | han | C@87 | yes | 15.036950 → 15.036950 | 18 → 18 | 3.5739 → 5.4703 | yes |
| A | 21 | han | R@82 | yes | 15.100512 → 15.100512 | 18 → 18 | 3.5430 → 5.3972 | yes |
| A | 21 | han | H@83 | yes | 15.036950 → 15.036950 | 19 → 19 | 3.5430 → 5.4230 | yes |
| A | 21 | han | E@84 | yes | 14.998683 → 14.998683 | 19 → 19 | 3.4980 → 5.3711 | yes |
| A | 21 | han | K@85 | yes | 15.042382 → 15.042382 | 18 → 18 | 3.5916 → 5.5001 | yes |
| A | 21 | han | A@86 | yes | 14.998683 → 14.998683 | 18 → 18 | 3.5105 → 5.3765 | yes |
| B | 21 | han | r@82 | yes | 15.100512 → 15.100512 | 18 → 18 | 6.0739 → 6.0739 | yes |
| B | 21 | han | h@83 | yes | 15.036950 → 15.036950 | 18 → 18 | 5.9975 → 5.9975 | yes |
| B | 21 | han | e@84 | yes | 14.998683 → 14.998683 | 18 → 18 | 6.1557 → 6.1557 | yes |
| B | 21 | han | a@86 | yes | 14.998683 → 14.998683 | 16 → 16 | 5.9481 → 5.9481 | yes |
| B | 21 | han | k@85 | yes | 15.042382 → 15.042382 | 18 → 18 | 6.0810 → 6.0810 | yes |
| B | 21 | han | c@87 | yes | 15.036950 → 15.036950 | 19 → 19 | 6.0172 → 6.0172 | yes |
| B | 21 | han | p@88 | yes | 15.100512 → 15.100512 | 18 → 18 | 6.0060 → 6.0060 | yes |
| B | 21 | han | K@3 |  | 7.772409 → 7.772409 | 9 → 9 | 3.4577 → 5.2374 | report |
| opening | 21 | han | r@0 |  | 7.859478 → 7.859478 | 9 → 9 | 5.5519 → 5.5519 | report |
| opening | 21 | han | h@1 |  | 7.813664 → 7.813664 | 9 → 9 | 5.3626 → 5.3626 | report |
| opening | 21 | han | e@2 |  | 7.780774 → 7.780774 | 9 → 9 | 5.8989 → 5.8989 | report |
| opening | 21 | han | a@3 |  | 7.760973 → 7.760973 | 8 → 8 | 4.8956 → 4.8956 | report |
| opening | 21 | han | k@4 |  | 7.765730 → 7.765730 | 9 → 9 | 5.7738 → 5.7738 | report |
| opening | 21 | han | c@19 |  | 8.887739 → 8.887739 | 11 → 11 | 5.7081 → 5.7081 | report |
| opening | 21 | han | p@27 |  | 9.565556 → 9.565556 | 12 → 12 | 4.9843 → 4.9843 | report |
| opening | 21 | han | a@5 |  | 7.760973 → 7.760973 | 8 → 8 | 4.9096 → 4.9096 | report |
| opening | 21 | han | e@6 |  | 7.780774 → 7.780774 | 9 → 9 | 6.0172 → 6.0172 | report |
| opening | 21 | han | h@7 |  | 7.813664 → 7.813664 | 9 → 9 | 5.1965 → 5.1965 | report |
| opening | 21 | han | r@8 |  | 7.859478 → 7.859478 | 9 → 9 | 5.4833 → 5.4833 | report |
| opening | 21 | han | c@25 |  | 8.887739 → 8.887739 | 11 → 11 | 5.7237 → 5.7237 | report |
| opening | 21 | han | p@29 |  | 9.469767 → 9.469767 | 12 → 12 | 5.2618 → 5.2618 | report |
| opening | 21 | han | p@31 |  | 9.437621 → 9.437621 | 12 → 12 | 5.3276 → 5.3276 | report |
| opening | 21 | han | p@33 |  | 9.469767 → 9.469767 | 12 → 12 | 5.3450 → 5.3450 | report |
| opening | 21 | han | p@35 |  | 9.565556 → 9.565556 | 12 → 12 | 4.9961 → 4.9961 | report |
| opening | 21 | han | P@54 |  | 11.894036 → 11.894036 | 14 → 14 | 3.1856 → 4.7369 | report |
| opening | 21 | han | P@56 |  | 11.774930 → 11.774930 | 14 → 14 | 3.2070 → 4.7989 | report |
| opening | 21 | han | P@58 |  | 11.734959 → 11.734959 | 14 → 14 | 3.2048 → 4.7956 | report |
| opening | 21 | han | P@60 |  | 11.774930 → 11.774930 | 14 → 14 | 3.2070 → 4.8024 | report |
| opening | 21 | han | P@62 |  | 11.894036 → 11.894036 | 14 → 14 | 3.1675 → 4.6752 | report |
| opening | 21 | han | C@64 |  | 12.786981 → 12.786981 | 16 → 16 | 3.4980 → 5.3338 | report |
| opening | 21 | han | C@70 |  | 12.786981 → 12.786981 | 16 → 16 | 3.4980 → 5.3338 | report |
| opening | 21 | han | R@81 | yes | 15.189053 → 15.189053 | 18 → 18 | 3.5233 → 5.3595 | report |
| opening | 21 | han | H@82 | yes | 15.100512 → 15.100512 | 19 → 19 | 3.5430 → 5.4230 | report |
| opening | 21 | han | E@83 | yes | 15.036950 → 15.036950 | 19 → 19 | 3.5430 → 5.4230 | report |
| opening | 21 | han | A@84 | yes | 14.998683 → 14.998683 | 19 → 19 | 3.5086 → 5.2702 | report |
| opening | 21 | han | K@85 | yes | 15.042382 → 15.042382 | 18 → 18 | 3.5916 → 5.5001 | report |
| opening | 21 | han | A@86 | yes | 14.998683 → 14.998683 | 18 → 18 | 3.5105 → 5.3765 | report |
| opening | 21 | han | E@87 | yes | 15.036950 → 15.036950 | 19 → 19 | 3.5430 → 5.3972 | report |
| opening | 21 | han | H@88 | yes | 15.100512 → 15.100512 | 19 → 19 | 3.5454 → 5.4009 | report |
| opening | 21 | han | R@89 | yes | 15.189053 → 15.189053 | 19 → 19 | 3.5081 → 5.3750 | report |

STATUS: PARTIAL: cỡ nhãn Việt/G1a và G1d chưa đạt theo stop rule; safety PC replay kế thừa trượt; browser TIER3 thiếu shared-body asset; các lỗi/môi trường khác giữ nguyên và nêu trong acceptance audit.


## E9aF — vòng sửa duy nhất (2026-11-07, UTC+7)

**Kết quả F1/F2 và các sàn tương phản: PASS.** Mẫu mực sáng #8A1F14 không đạt sàn atlas nên không dùng; màu cuối là #7C0A04. Báo cáo E9a phía trên là lịch sử trước vòng sửa, bao gồm bảy test đỏ đã được khép ở đây.

Baseline hộp: `2b61f7e` (snapshot được giao của rv/E9a = box/E9a). Production cuối đã kiểm/chụp: `330c29c2275b6563a40d9aef601425b9147880cc`; commit báo cáo sau đó không đổi production. Đọc primer đầu tiên. Hai đầu vào `jobs/E9a.md`, `jobs/APPROACH_E9.md` không tồn tại trong repo hoặc attachment; dùng yêu cầu F1–F3, báo cáo/QA E9a và contracts đính kèm, không dựng lại đặc tả còn thiếu. Attachment19/19 SHA-256, Provides8/8 đạt.

### F1 — cỡ chữ và tương phản đã khép

Giữ đầy đủ Tướng/Sĩ/Tượng/Xe/Pháo/Mã/Tốt, em1.05R, baseline+.04R; scaleX=.92 quanh tâm và scaleY=1, maxWidth1.7R, stroke.045R. Đây là nhánh co ngang được F1 cho phép; không cần xuống dòng, dạng ngắn hay TODO. Mực đen #1E1A18, literal CJK và xq-pieces.js nguyên byte; vòng/gỗ/atlas-size/mipmap/anisotropy/emissive không đổi.

| Gate | Cuối E9aF | Số đo |
| --- | --- | --- |
| G1a | PASS | em1.05R; radius mực tối đa 0.896244R≤.93R; hai tile128/256,14mặt×2chế độ×ngày/đêm. |
| G1b | PASS | 112mặt atlas: min7.736617:1≥7.46. |
| G1c | PASS | 56mặt gần đủ em≥12px (28VI+28Hán): min4.546872:1≥4.5. Hán riêng28mặt min4.869525:1≥4.74. |
| G1d | PASS | 28mặt VI ở hàng gần: 15.439821–15.544645px≥14; base11.396058–11.473428px. |

Phương pháp giữ như E9a: font bundled loaded (Be Vietnam Pro800 tổng hợp từ700), paired pixel difference với cùng seed/ring/grain; p05 mực/median gỗ theo linear-sRGB. Screen cùng scene/camera/projection/light, đổi map/emissiveMap sang mặt không chữ; phone390×844, DPR=rendererRatio=1, TIER1 thật. Camera/piece/disc scale không sửa. Toàn bộ 384dòng screen base+final gồm A/B bảy loại mỗi phe và khai cuộc32quân, ngày10h/đêm21h, VI/Hán. Các mặt xa/khai cuộc được báo đầy đủ; không biến chúng thành mẫu đủ kích thước.

32thử canvas giữ tên đầy đủ đều đạt .93R khi co ngang .90/.92; chọn .92 và em tối đa1.05R. Lần chụp `b96a709` giữ trong `visual/`: #7E0F08 đạt atlas7.512401/Hán4.742364 nhưng Tướng đỏ lớn ban ngày chỉ4.401644, exit1 đúng. Sáu cấu hình screen tiếp theo thử em.96875/1/1.025 hoặc baseline+.03/+.05 và màu #7C0A04; chỉ cấu hình màu cuối đạt đủ14mặt VI đỏ ngày/đêm (min4.546872). Bản cuối chạy/chụp lại bằng module đã commit, không nhận số liệu chỉ thay map QA là nghiệm thu production.

### F2 — thu gáy, làm rõ bậc mõm/tai

Chỉ sửa hàm bề rộng của Mã TIER≥1: phần sau cổ dưới gáy hẹp dần trong cao độ25–63mm, giảm tổng rộng tối đa5.5mm; hàm giữ≥15mm và rộng hơn gáy đo tại điểm kiểm≥2mm. Bậc mõm/tai danh định3.5→3.85mm tận dụng nguyên các lát loft. Không tăng tam giác, material hay draw. Hai literal path ACT1F, shear10mm, cao75mm, baseYaw±pi/2, TIER0 hashes và chess-set-data giữ nguyên. Yaw phụ vẫn0; không suy đoán quyền xoay15° khi đặc tả gốc thiếu và test trục vẫn≤1°.

| Tier | Ratio dày | Mõm tổng/mỗi bên mm | Tai tổng/mỗi bên mm | Span mõm/tai mm |
| --- | --- | --- | --- | --- |
| 1 | 0.605688 | 3.839523 / 1.919761 | 3.854737 / 1.927368 | 1.500000 / 1.750000 |
| 2 | 0.605688 | 3.836324 / 1.918162 | 3.854737 / 1.927368 | 1.500000 / 1.750000 |
| 3 | 0.605688 | 3.835518 / 1.917759 | 3.850000 / 1.925000 | 1.500000 / 1.750000 |

| Tier | Body tri | Hull tri | Night tri | Draw ngày/đêm |
| --- | --- | --- | --- | --- |
| 0 | 10560 | 0 | 10560 | 6/6 |
| 1 | 17792 | 8896 | 26688 | 6/12 |
| 2 | 36576 | 18288 | 54864 | 6/12 |
| 3 | 52128 | 52128 | 104256 | 6/12 |

Các trần10560/26808/56688/104480 và draws6/12/12/12 đều giữ; đây là số hình học gửi theo fixture, không phải phép đo hiệu năng SwiftShader. ACT1F xanh. Fill so đúng fixture ACT1 và pre-ACT1 gzip ghim SHA:

| Tier | Pitch | Side | ACT1 | Cuối | ΔACT1 | Giảm so pre-ACT1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 68 | -1 | 0.678009 | 0.658585 | -0.019424 | 0.120850 |
| 1 | 68 | 1 | 0.629132 | 0.616411 | -0.012721 | 0.171141 |
| 1 | 71 | -1 | 0.680800 | 0.662663 | -0.018137 | 0.117426 |
| 1 | 71 | 1 | 0.649651 | 0.628732 | -0.020918 | 0.164369 |
| 2 | 68 | -1 | 0.678826 | 0.664385 | -0.014441 | 0.120657 |
| 2 | 68 | 1 | 0.629335 | 0.622573 | -0.006762 | 0.171785 |
| 2 | 71 | -1 | 0.684941 | 0.670005 | -0.014936 | 0.116558 |
| 2 | 71 | 1 | 0.647120 | 0.638399 | -0.008720 | 0.161986 |
| 3 | 68 | -1 | 0.678691 | 0.663678 | -0.015013 | 0.123224 |
| 3 | 68 | 1 | 0.632933 | 0.623871 | -0.009062 | 0.172601 |
| 3 | 71 | -1 | 0.685118 | 0.670267 | -0.014851 | 0.117948 |
| 3 | 71 | 1 | 0.648081 | 0.636346 | -0.011736 | 0.166511 |

Đã chụp và xem bốn sheet `final/knight-t{1,3}-{68,71}-sheet.png`, cả Mã sáng/tối đặt cạnh hai SVG tự vẽ đính kèm, cùng camera/light với base; có cả bàn khai cuộc từ ghế. Ảnh cho thấy gáy gọn hơn và bậc hàm/tai rõ thêm nhẹ; góc ghế gần chính diện vẫn không giống silhouette SVG nhìn ngang. Không tuyên bố đổi thành mẫu nghệ thuật nhìn ngang hay chứng nhận art/GPU thay E13.

### F3 — giới hạn sáng đã đo, không đổi vòng

#8A1F14 có tương phản6.435547 trên atlas, dù mẫu gỗ #D9BC86 đạt5.023668:1. #851C12/#80190F cũng chỉ6.775096/7.130812 nên không nhận; không hạ sàn7.46 của F1. #7E0F08 còn trượt nhãn Việt màn hình như trên. Màu cuối #7C0A04 tăng kênh R122→124, hue5.607°→3°, saturation87.705%→96.774%; luminance lại giảm .048673→.045109 để giữ nét nhỏ sau lọc. Với gỗ phẳng đạt6.039300:1; atlas/screen cuối ở bảng G1. Đây là chỉnh sắc/bão hòa trong ngân sách tương phản, **không phải đã đạt độ sáng của mẫu #8A1F14**. Màu vòng #A8261B và đỏ đêm giữ nguyên.

### Kiểm thử, phạm vi và bằng chứng

`node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/e9_*.test.mjs tests/j13b_act1f.test.mjs tests/j13c_labels.test.mjs tests/j13aF_faces.test.mjs tests/j13b_pieces.test.mjs tests/act1_chess_look.test.mjs`: **75/75**,0fail/skip/TODO; riêng toàn bộ E9 **49/49**. Base E9:45tests/38pass/7fail. Bảy test tên đầy đủ vẫn giữ sàn em.96875R; chỉ thay lệnh cấm transform bằng kiểm scaleX≤.92/scaleY=1 theo F1. Thêm ba kiểm bề rộng gáy/hàm và một kiểm Chromium raster thật đủ112mặt; không bỏ/hạ gate.

Scope/diff-check/Provides đạt; production chỉ `textures.js` và hàm Knight trong `chess-pieces.js`. Không sửa chess-game/seat/xq-game/board-boot/xq-pieces/chess-set-data/outline/kite/CSS/assets/manifest. KNOWLEDGE chỉ nối mục E9aF ở cuối. Release plan trên base và330c29c đều2753lỗi kế thừa,0refusal mới, manifest nguyên byte; không nhận đây là full release PASS khi assets/Git objects vắng. Không npm/pip/install/fetch/push/tác tử con.

Box game-shot vào game T1,0pageerror/request JS/GLB lỗi. Lượt final đầu bị SIGTERM/exit143 khi vào T3; cgroup oom=0, đã giữ nguyên384dòng screen và ảnhT1, tiếp tục riêngT3 bằng --resume-t3 trên cùng330c29c. Không tính lượt bị cắt là PASS; summary lưu metadata resume. Final capture T1 sạch; T3 đúng tier3 và0pageerror, vẫn ghi raw404 shared-body N1_body_male đã giao E13, không sửa/thay asset hay chạy lại bài kiểm riêng cho lỗi đó. PC kite framing và secscan HARD không xử lý trong vòng này. SwiftShader chỉ xác minh chức năng/ảnh; GPU thật và các mục bàn giao E13 giữ nguyên.

Bằng chứng ngoài Git: `/work/evidence/e9af/`. Lệnh/exits: `commands.txt`, `exits.json`, `final-tests.tap`, `final-visual.log`, `final-resume.log`, `release-final.log`; số đo đầy đủ/camera/source hashes/crop ở `final/summary.json.gz`, bản tóm tắt `acceptance.json`, hash mã đã test ở `tested-sha256.json`; atlas/ảnh/reference sheets cùng thư mục `final/`. `label-trials.json.gz`, `screen-fit/summary.json.gz`, `visual/summary.json.gz` giữ cả các thử thất bại. Hình học cuối `final-geometry.json`, fill/neck trials, `scope-final.json`, `contracts-final.json`, `release-final.json.gz`, `inspection.md` kèm theo. Không đưa bằng chứng thô vào repo.

STATUS: PASS các sửa trong phạm vi E9aF và sàn nghiệm thu; mẫu đỏ sáng F3 bị giới hạn bởi tương phản như đã đo. Các việc E13 không thuộc kết luận này.
