# X0eR — ingest redraw và publish subset qua gate

08/11/2026; base code `72d309a12bb1659b97dc8eb5e8b391a2a6115404` (`noibo` lúc bắt đầu), nhánh `fix/X0eR`. Bằng chứng, scripts và PNG: `C:/Users/Admin/hp-world-work/jobs-out/X0eR/`. Không push hoặc release.

**Publish local 1/5 redraw: ACP bạc, 4 KTX2, 1.042.391 byte.** Bốn redraw còn lại không đạt gate và không được đưa vào storage/manifest. Chưa đạt nghiệm thu texture mới xuất hiện trong game: cả năm UID vẫn bị catalogue runtime loại với `VISUAL_CHECK_FAIL`; không sửa catalogue, resolver hoặc runtime ngoài allowlist của task.

## Đầu vào và quy trình

Đã đọc CLAUDE.md, phần liên quan của KNOWLEDGE.md, `phaseD/jobs/X0ePUB.md`, cơ chế repin A20, `docs/gfx/X0e_PIPELINE.md`, báo cáo PUB/PUB2. Nguồn là năm PNG 2048×2048 RGB8 trong `gfx/design/xd2-f789/img_redraw/`, kèm half-offset và 2×2. SHA-256 của cả năm khớp `qc_redraw.json`; tất cả 15 PNG kiểm được kích thước/hash. Không sửa ảnh, listing hay hồ sơ QC nguồn.

`qc_redraw.json` còn ghi self-check ngày 07/11 và owner pending. Quyết định duyệt **08/11 trong TASK X0eR** là căn cứ tạo đúng năm record `{by:"Project owner (TASK X0eR)",at:"2026-11-08",result:"pass"}` trong bản metadata đầu vào riêng dưới output. Không sửa ngược reviewer/date trong record gốc; `input-audit.json` giữ record gốc, original/redraw hashes và kiểm tra metadata.

`prepare.mjs` sao chép đúng các JSON adapter cần vào `jobs-out/X0eR/design`, thay listing/hash cho năm ảnh và giữ nguyên tham số vật liệu. Chạy entry tool gốc:

```text
timeout 120s node tools/gfx/ingest.mjs --plan --design <OUT>/design --measurements C:/Users/Admin/hp-world-work/gfx/x0e-evidence/samples_table.json --out <OUT>/plan.json
timeout 1800s node tools/gfx/ingest.mjs --run --catalog <OUT>/plan.json --src-root <OUT>/design --out <OUT>/ktx2 --jobs 1 --contacts --check-determinism --only <5 id>
```

`OUT` là thư mục bằng chứng ghi trên. Plan: **648 rows, 0 lỗi adapter**. Stress budget toàn catalogue không phải gate used-residency; không dùng để tăng cap hoặc nhận mọi row có thể resident cùng lúc. Ingest exit 1 đúng thiết kế vì một quality rejection: **4 ok / 1 quality_reject, 16 candidate files**. FULL 1024 và LITE 512 được encode riêng từ processed pixels; mọi file được encode lặp để kiểm deterministic. Không sửa encoder, rules, verifier, budget hoặc runtime. `sharp` dùng bản có sẵn 0.35.5 tại `phaseD/art-source/node_modules`; Playwright dùng bản có sẵn tại `rev-A16bF-art/deps/node_modules`.

## Gate và quyết định từng row

Giữ cả gate số trong pipeline và rule subset đã công bố ở `docs/X0ePUB_REPORT.md:51`: loại `seam.final.ratio >= 0.0001278568003835704` hoặc `albedoExposure > 2`. Không thay rule cũ bằng seam limit 1,5 rộng hơn trong tex_rules. Phê duyệt ảnh redraw đầu vào không miễn gate sau processing. Opaque albedo cần PSNR luma ≥32 dB ở L0/L2; NRAO cần mean normal ≤3°, p99 ≤12°, roughness/AO ≥36 dB; RGBA GPU ≥45 dB giữ nguyên.

ΔE2000 được đo **mọi pixel FULL**, sRGB→Lab D65, kL=kC=kH=1, cả source/processed resize qua hàm linear-light gốc. X0e không quy định ngưỡng ΔE số riêng cho source→processed: báo cáo số đo cạnh exposure và visual gate, không dựng một ngưỡng mới. `albedo-audit.json` có mean/p95/max/mean-colour; montage source bên trái/processed bên phải đã được xem trực tiếp. Contact ACP có albedo/normal/roughness/AO/decoded và repeat 2×2 đã được xem; khe panel nhạt hơn sau xử lý, vẫn có grid/repeat, không có chữ/logo hoặc discontinuity mới được chấp nhận để miễn gate.

| ID (tiền tố `gfx_xd2_`) | Seam cuối | Exposure | ΔE mean / p95 | Albedo PSNR thấp nhất | RGBA thấp nhất | Quyết định |
|---|---:|---:|---:|---:|---:|---|
| civ_acp_panel_silver | 0 | 1 | 1,5086 / 2,7287 | 44,5739 dB | 54,0011 dB | Publish |
| civ_brick_red_paver_yard | 0,02987605597 | 2,208600 | 17,1695 / 18,8632 | 33,6270 dB | 52,2702 dB | Loại: seam + exposure; sáng lên rõ trong montage |
| civ_cement_tile_pattern | 0,0004200195181 | 1 | 1,4064 / 4,9782 | 39,2436 dB | 52,6816 dB | Loại: seam PUB |
| civ_washed_stone_beige | 0,00005755027978 | 1 | 1,8005 / 7,1058 | **30,1627 dB** | chưa probe | Loại: FULL albedo L0 **31,0993**, L2 **30,1627** <32 dB |
| mkt_concrete_floor_stained | 0,1977197938 | 1 | 1,6454 / 5,5098 | 36,7582 dB | 52,9813 dB | Loại: seam PUB |

Washed stone bị entry ingest dừng ngay ở FULL albedo theo cơ chế gốc; không xuất twin/làm giả pass cho các map chưa được chạy. Với bốn row encode xong: cả 16 file qua verifier/map/mip và deterministic. `publication-decisions.json` giữ đầy đủ từng measurement/reason, không chỉ bảng rút gọn.

GPU probe dùng nguyên HTML/runtime transcoder, shader đọc và gate/reviewer gốc; bản runner ngoài repo chỉ đổi import/đường dẫn host, port 18242, Chrome hệ thống và GPU thật qua gpulock. RTX 4060, D3D11, BC7: **40 map/profile cases + 2 array cases đạt**, 0 pageerror/request error, raw readback gzip/hash được giữ. Thấp nhất toàn probe **51,672821 dB**. Replay `tools/qa/gfx/ktx2_probe_review.mjs` exit 0. Đo trên phần cứng này không nhận đã chứng minh mọi target GPU điện thoại.

## Storage và repin

Nhánh local lúc publish: **`ba53911e54aedf6fbf715e38c8675937e81a5031`**, đã kiểm `git merge-base --is-ancestor 50c4ff49 <tip>` exit 0. Tạo **worktree mới detached tại chính tip này**, `--no-checkout` + `read-tree HEAD` để giữ index đầy đủ mà không checkout toàn asset nặng. Worktree của job PUB đang giữ branch được để nguyên. Commit một lần, rồi fast-forward ref local bằng compare-and-swap với expected old tip; không rewrite hoặc push.

Storage mới **`0ab506840641adc81d9c8de74599dc3da35cb5d9`**, parent đúng `ba53911e…`, trailer `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>`. Chỉ bốn addition:

| Variant/map | Byte | SHA-256 |
|---|---:|---|
| FULL albedo | 173.278 | `15d9924a032768eae4c05883ffd331d6dd158ef35659696aa2a379535278b861` |
| FULL NRAO | 726.480 | `0a94f823e5ae03538bd43229abf3627933ec50038db313da3e27e1c72555f5fe` |
| LITE albedo | 37.835 | `395de53030dbf0c2ce2e314700ac21b21b3342e3219ea44a5af9853d673a87f8` |
| LITE NRAO | 104.798 | `3f9b8afaf14cb406bab115ba569cb62f86640151c4ce84706d1b2cf20fa8e5d6` |

Paths là `assets/gfx/tex/xd2-f789/gfx_xd2_civ_acp_panel_silver.<map>.ktx2` và twin `assets_lite/`. **2.790 entry cũ byte/object-identical**, không source PNG/contact/cache/manifest vào storage. Branch đã advance và worktree mới đã remove, ghi `storage.json`.

Checkout storage cũ của PUB không bị sửa file/index; sau khi ref được advance, checkout đó cần đồng bộ index/worktree với tip mới trước lần ghi storage tiếp theo. Không dùng index cũ làm một commit xóa bốn addition vừa publish.

Manifest code tăng **165→166 rows, 470→474 files**, toàn bộ row/file cũ deep-equal. Rules hash và encoder identity bằng manifest cũ. `js/assets.js` chỉ đổi dòng ASSETS_SHA. `tools/gen_assetsizes.mjs` tái sinh file có sẵn: 916/285/285→915/290/290 MiB (FULL/LITE/mobile), phản ánh các GLB đã có ở tip hiện tại của storage, không phải tăng 5 MiB do texture. `check_assets` exit 0, KTX2 add-on **474 files /166 rows /126.031.367 byte** và GLB/audio/horizon đạt. Remote tracking SHA khác pin local là thông tin bình thường vì task cấm push.

## Runtime, budget và kiểm thử

Catalogue `content/gfx/materials.json` hiện vẫn ghi năm `VISUAL_CHECK_FAIL`, không có năm UID trong accepted material rows. `library.js` lập `rowPairs` từ catalogue; PUB2 consumer hiện chỉ acquire `XD5/wall_plaster_white_a`. Vì allowlist chỉ có texture manifest/pin/generated sizes/report/KNOWLEDGE, không tự nối vật liệu, sửa resolver, thêm catalogue/residency hoặc gọi acquire giả để làm GET mới >0. Muốn ACP xuất hiện cần công việc catalogue + consumer và tái kiểm used-residency trong phạm vi tương ứng.

`budget.mjs` gọi library thật với cùng XB3R `selection:used`, `residencyOption:reduced`, publication-aware landmark reserve, lazy mask và capability sets hiện tại. Không thay capacity, mip skip hoặc owner cap. Tất cả **10/10** đạt, thêm ACP không tăng allocation vì chưa có catalogue consumer:

| Profile | Desktop model MiB | Phone model MiB | Owner cap MiB |
|---|---:|---:|---:|
| T3 | 164,297638 | 131,711220 | 384 |
| T2 | 105,628815 | 87,709114 | 256 |
| T2M | 41,110138 | 32,961220 | 96 |
| T1 | 16,177338 | 12,652138 | 48 |
| T0 | 5,700241 | 3,188622 | 16 |

Đây là allocation model của library, không phải VRAM do driver đo. Số runtime và capture/check/test cuối được ghi dưới đây sau khi hoàn tất.

Test mới đặt ngoài repo tại `publication.test.mjs` theo allowlist commit: kiểm đúng một ACP addition, giữ toàn bộ 165 row/470 file, không nhận UID bị loại, provenance 08/11, đủ bốn twin, pin ancestry/hash/byte/magic và identity assets.js ngoại trừ pin. `X0ER_BASE_REF=noibo node --test <test>` **đỏ** vì missing approved redraw; cùng test trên candidate **1/1 xanh**. Không commit test/helper ngoài allowlist.

`node tools/waterbfs.mjs` exit 0, năm tuyến nước tới được. Các command dài đều có timeout; không chạy full suite, không spawn sub-agent, không API/key, không sửa release tooling. XB11 vẫn cần runtime manifest, paired KTX2 và transcoder WASM/licence theo runbook; task này không phát hành Pages.

## Kết quả kiểm chứng cuối

Tour giữ nguyên tám camera C1–C8 main/walk, condition riêng từng scene, seed314159, virtual clock/settle≥6 frame, 1280×720 DPR1, `?gfx2=1`, **cityx=1 đúng golden JSON**. Chrome hệ thống qua `gpulock run --gpu dgpu`, ghi actual `__hp.tier` và renderer RTX4060 D3D11. Asset server lấy blob thật từ pin; không dùng GLB lite thay FULL. Before dùng manifest165/pin50c4ff49; after dùng manifest166/pin0ab50684. QA overlay `acquire` chỉ ghi UID/stack và được áp giống nhau cho hai bản, lưu source runner; không sửa code runtime trong commit.

| Lượt | Ảnh settled | Pageerror | Console.error | HTTP/request lỗi | KTX2 GET cũ / mới | Runtime MiB / cap |
|---|---:|---:|---:|---:|---:|---:|
| Before T3 | 8/8 | 0 | 0 | 0 | 2 / 0 | 162,628998 /384 |
| After T3 | 8/8 | 0 | 0 | 0 | 2 / **0** | 162,628998 /384 |
| Before T1 | 8/8 | 0 | **1** | 0 | 2 / 0 | 15,758698 /48 |
| After T1 | 8/8 | 0 | **1** | 0 | 2 / **0** | 15,758698 /48 |

T1 có cùng shader error nền trên cả before/after: material `fabric_mat`, `gfx4h_opaque: redefinition`. Không đổi CITYX sang0 để nhận tour chính xanh; không lọc console error. T3 tour đạt điều kiện error/network nhưng **new-row GET gate vẫn fail**. Server ghi GET khi response kết thúc, không suy từ ResourceTiming. Hai GET200 mỗi tier đều là albedo/NRAO `XD5/wall_plaster_white_a`; tap acquire cũng chỉ có UID này. Không có acquire/GET ACP.

**16 cặp PNG before/after** tại `pairs/T<tier>_C<pose>.png` (2560×720; before trái/after phải), 32 PNG riêng, hash/camera/raw stats ở các `manifest.json`, gallery `index.html` và bảng `comparison.json`. Đã xem cả tám pose ở hai tier qua contact sheet. Ảnh không trống; fog C3/C4 theo condition golden. C1/C5/C7/C8 T3 và C1/C5/C6/C7/C8 T1 trùng pixel. Những khác biệt khác tối đa1 mức màu, riêng fog C3 T1 tối đa2; không gán chúng cho ACP khi UID không được dùng.

Flag-off boot không có gfx2, CITYX mặc định tắt, C1 main ở T3/T1; normalize pin về cùng candidate cho hai bản để tách nội dung storage tip hiện tại. Cả bốn lượt 0 page/console/HTTP/request error; không GET manifest/KTX2. `flagoff-source.json`: **549/549 text request paths mỗi tier**, byte/blob bằng base sau chuẩn hóa ASSETS_SHA và ngoại lệ generated asset sizes được task cho phép. Camera và điều kiện thật giống nhau. Tuy vậy **strict pixel identity chưa đạt**: T3 khác190 pixel/maxΔ1, T1 khác1 pixel/maxΔ1. T1 raw program multiset98→97, thiếu một variant NPC4 clothmask/dither; không lọc variant. T3-before bắt đầu trước khi bổ sung recorder program key nên không có inventory để so; T3-after có201. Giữ nguyên raw captures, không dùng source identity hay tolerance để miễn pixel/program gate.

`diag` chạy đúng entry qua gpulock ở port18241, `assetsrc=local`, qaTier3/full và qaTier1/lite, gfx2=1, serveroff: **exit0 cả hai**, zero JS, traffic không vi phạm (T3:132 xe/18 walker; T1:74 xe/10 walker). `waterbfs` exit0. Browser/server probe, tour và diag đã đóng sau mỗi lượt.

Selector đã chạy xong qua wrapper có deadline1500s (command ngoài timeout1560s), gọi:

```text
node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base noibo --run --test-timeout 120000
TEST_SELECT_INFO base=f581b8d87d34d074eac5c716eb22202ede3ba750 changed=12 selected=214/1183 full=no graph_ms=692 parsed=3482 reparsed=0
TEST_SELECT pass=1334 fail=111 files=214 ms=1179195 skip=15
```

Exit1, không global timeout, không chạy full suite. `noibo` đã advance độc lập từ base ban đầu `72d309a1` lên `f581b8d8` (merge STMP1, tám path về tem/knowledge/report/tool/test); không merge/rebase nhánh đó vào job. Vì thế lượt cuối chọn **214 file**, khác195 file của lượt đầu. `skip=15` gồm13 skipped +2 TODO theo reporter selector.

| Nhóm selector | File | Pass | Fail | Skip / TODO |
|---|---:|---:|---:|---:|
| root+net (register) | 131 | 771 | 26 | 11 /2 |
| v2 (register) | 65 | 430 | 20 | 2 /0 |
| pages | 7 | 44 | 32 | 0 /0 |
| other | 7 | 78 | 2 | 0 /0 |
| server | 4 | 11 | 31 | 0 /0 |

35 file FAIL được liệt kê nguyên trong `test-select.log`. Các nhóm lỗi gồm release/static identity cũ, URL Windows (`C:\\C:\\...`), thiếu esbuild/Playwright tại đường dẫn test cố định/PGlite, `/proc` không tồn tại, và hai assertion đường dẫn/symlink voice QA. Không sửa assertion, không biến FAIL thành skip; lượt selector vẫn đỏ.

Lượt đầu giữ ở `test-select-initial-hung.log`: watchdog dùng `/proc` Linux báo ba lỗi rồi để handle/child sống trên Windows. Đã dừng đúng cây selector do job mở rồi chạy lại. Trong lượt cuối phải terminate đúng worker `fix2fu_watchdog.test.mjs` sau idle>120s, giữ các assertion FAIL và để selector tiếp tục. `test-select-hung-worker.json` ghi PID/ownership/reason. Đối chứng base cũng gặp leak này; `base-v2-hung-worker.json` ghi riêng cây I1e smoke đã hoàn tất assertion nhưng còn interval child, được dừng sau idle>240s. Không dừng tiến trình Git/build còn làm việc.

Đối chứng chỉ replay file/case lỗi tại worktree riêng của **base ban đầu `72d309a1`**, không chạy suite base: root26 lỗi +2 TODO trùng vị trí/tên; v2 cả20 lỗi trùng (sáu file có register đúng như selector, hai file I1e có log replay riêng); server31 lỗi và other2 lỗi cũng trùng. Pages replay **26/32** ca lỗi và khớp, bao gồm case audio; sáu ca build/plan/deploy dài không replay thêm, giữ nguyên trạng thái chưa đối chứng riêng. Tổng **105/111** lỗi đã tái hiện trên base; không khẳng định sáu lỗi còn lại đã được chứng minh là lỗi nền. `failure-comparison.json` và các `base-failures-*.log/json` giữ tên/vị trí, lệnh, timeout và phần chưa đối chứng.

Test mới publication **1 pass, 0 fail**, đỏ trên cả base ban đầu và `noibo` hiện tại vì chưa có ACP. Tiến trình QA/test của job đã đóng. Git đã gỡ đăng ký và xóa nội dung worktree base tạm; còn thư mục rỗng `jobs-out/X0eR/noibo-baseline` sau lỗi Windows Permission denied. Hai lệnh PowerShell xóa riêng thư mục rỗng bị kiểm duyệt tự động chặn với thông báo `blocked by policy`; không thử vượt chặn. Worktree storage mới của task đã remove hoàn toàn như `storage.json`. Chỉ năm file allowlist được commit.

STATUS: NO-GO: bốn redraw trượt gate; ACP mới GET=0 do thiếu catalogue/consumer; T1 lỗi shader nền; flag-off chưa trùng pixel tuyệt đối; selector 111 fail
