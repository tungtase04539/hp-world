# X0ePUB — xuất tập con KTX2 và ghim kho (07/11/2026)

Đã tạo commit storage và repin nguyên tử manifest + ASSETS_SHA cho tập con qua gate. **Chưa đạt mục tiêu texture mới hiện trong golden scenes**: runtime XB3 đưa cả pool về màu token khi thiếu bất kỳ row cùng pool. GPU thật xác nhận không có request KTX2 và không có pool texture mới hoạt động. Không sửa runtime ngoài phạm vi; không push, không release.

## Pin, phạm vi và artifact

- Code baseline: `d7e6afb5` trên `fix/X0ePUB`; A20 đã merge qua `b73685b8`. Pin cũ: `7e488f9fb56ce25704c1598d50683d8f0e1cac23`.
- Storage parent tại thời điểm bắt đầu: `c3e24bd19b5f79b30cd3c4ba2dbe13dafdd778ea`. Tip này chứa A20 cleanup và commit audio E11 mới hơn; không quay về pin A20.
- Storage commit mới: `50c4ff4912ca9628497000cc06d615891e62acff` trên local `assets-storage`; worktree mới: `C:/Users/Admin/hp-world-work/jobs-out/X0ePUB/assets-storage-wt`.
- Một storage commit duy nhất thêm 470 KTX2; giữ nguyên blob/mode/path của cả 2320 entry cũ. Không thêm PNG nguồn/processed, contacts hay cache.
- Storage có đúng dòng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Manifest nguồn SHA-256: `56524c5b668f6c56212b67ab3857534dc44eb93ffc423883daf40994182fb93e`; subset và `content/gfx/textures.json`: `8bbb8e013d9255f7c796a26c29129540b6a8488c0697af8f4d0dc4496cd5aef7`.
- `js/assets.js` chỉ đổi đúng dòng ASSETS_SHA. Commit code chỉ có `content/gfx/textures.json`, `js/assets.js`, báo cáo này và ghi chú `KNOWLEDGE.md`.
- Artifact ngoài repo chỉ ở `C:/Users/Admin/hp-world-work/jobs-out/X0ePUB/` và worktree storage trên. [Gallery tám ảnh đối chiếu](<C:/Users/Admin/hp-world-work/jobs-out/X0ePUB/index.html>); [audit đầu vào](<C:/Users/Admin/hp-world-work/jobs-out/X0ePUB/input-audit.json>); [ledger đầy đủ](<C:/Users/Admin/hp-world-work/jobs-out/X0ePUB/dropped_rows.json>); [storage audit](<C:/Users/Admin/hp-world-work/jobs-out/X0ePUB/storage_commit.json>).

## Tập con và kiểm tra gate

Nguồn có 552 row / 1958 tệp. Giữ **165 row / 470 tệp**; bỏ thêm 387 row ứng viên. 76 quality-rejected row đã vắng trong manifest tiếp tục bị loại. 15 hero hoãn theo owner B và năm VISUAL_CHECK_FAIL cũ vẫn không được xuất.

| Gói | Row xuất |
|---|---:|
| XD2-F10-12 | 10 |
| XD2-f123 | 22 |
| XD2-f456 | 19 |
| xd2-f789 | 8 |
| XD5 | 106 |

| Biến thể | Byte tải toàn tập | MiB trên đĩa |
|---|---:|---:|
| FULL | 99,041,178 | 94.453028 |
| LITE | 25,947,798 | 24.745749 |
| Tổng | 124,988,976 | 119.198776 |

Đây là byte encoded của inventory, không phải resident GPU. Mỗi row và metadata file giữ nguyên giá trị từ manifest gốc; chỉ lọc `rows` và tập `files` đúng tham chiếu. Tất cả 470 file giữ lại được đọc lại để kiểm bytes/SHA-256/KTX2 magic/header/dimensions/mips/layers và FULL/LITE twins.

Đối chiếu 911 hash đầu vào, đủ 138 batch và 9.790 phép đo probe/replay; mỗi UID/map có đủ năm profile ở cả phone và desktop. 236 phép đo RGBA45 fail thuộc 89 UID, tất cả bị loại toàn UID, kể cả khi chỉ một variant/profile/mip fail. 2.350 phép đo probe của tập giữ lại đều đạt. Source QC của tập giữ lại đều đạt. Không chấm RGB riêng, không miễn gate alpha/cutout, không dùng UASTC research thay verdict hiện hành.

Probe/review JSON, identity của từng case, source KTX2 SHA và sự tồn tại của raw readback đã được đối chiếu; không decode/rehash lại toàn bộ raw GPU readback. Verdict X0eP là đầu vào read-only của job này. Tour hardware bên dưới kiểm đường tiêu thụ thật, không thay các phép đo chất lượng đó.

### Quy tắc AFTER visual

Verdict giữ nguyên từ Claude, ngày 2026-11-07. Áp dụng cả tám UID bị đánh dấu và các rule hệ thống, không chỉ tám mẫu.

| Mẫu seam bị đánh dấu | seam.final.ratio |
|---|---:|
| XD5/paver_grass_block | 0.027200209296808543 |
| XD5/metal_container_red_b | 0.0009021974385782531 |
| XD5/paver_interlock_zigzag_a | 0.04128762197694958 |
| xd2-f789/gfx_xd2_civ_ceramic_tile_white_rect | 0.0001278568003835704 |

Ngưỡng loại là **seam.final.ratio >= 0.0001278568003835704**, giá trị nhỏ nhất của bốn mẫu. Dùng tỷ lệ p95/interior cuối sau de-light, đúng trường QC có giá trị 0,0412876 của paver_interlock_zigzag_a; không dùng seam trước xử lý. Rule exposure là `albedoExposure > 2.0` (dấu >, không phải >=).

Không có statistic alpha=0 sliver bên trong vùng opaque trong 628 QC, plan, final-evidence hoặc package-audit. Theo fallback ghi ngay trong verdict, chỉ loại UID vent đã bị đánh dấu cho rule này. `alphaCoverage` toàn ảnh không được suy thành sliver; 1,2% là ước lượng trong verdict, không ghi thành số đo QC mới.

| Lý do trên 552 ứng viên | UID bị loại, có chồng lấp |
|---|---:|
| rgba45 | 89 |
| visual_seam | 306 |
| visual_exposure | 57 |
| visual_flag | 8 |
| visual_opaque_alpha_slivers_fallback | 1 |

Các con số lý do có chồng lấp; hợp là 387 UID. Tất cả UID bị loại giữ fallback token; do ràng buộc pool hiện tại, các UID đã xuất cũng chưa được áp texture mới. Các row visual bị loại chuyển sang follow-up sửa source/encode; RGBA45 fail chờ X0eU redo.

## Resident budget — phương pháp XB3R used-materials

XB3R đã merge. Dùng fixed capacities của `content/gfx/material_residency.json` (`selection: used`, `reduced`), chạy chính `createMaterialLibrary.stats()` với subset, cộng reserve landmark dùng chung và gọi `maskArray()` để gồm cả mask lazy. Không dùng stress 40 material + 20 decal của `gfx/budget.json` làm số resident. Không nâng budget hay tự giảm mip.

| TIER | Owner cap MiB | Subset model desktop/phone MiB | Upper đầy đủ desktop MiB | Upper đầy đủ phone MiB |
|---|---:|---:|---:|---:|
| T3 | 384 | 0.051758 / 0.051758 | 167.817474 | 134.303474 |
| T2 | 256 | 0.050293 / 0.050293 | 105.815399 | 87.801674 |
| T2M | 96 | 0.051758 / 0.051758 | 41.989349 | 33.608162 |
| T1 | 48 | 0.047852 / 0.047852 | 15.555939 | 12.173744 |
| T0 | 16 | 0.009216 / 0.009216 | 3.887558 | 1.946404 |

Upper khởi tạo toàn bộ capacity đã reserve, thêm landmark và lazy mask, chưa gồm bảng tham số BatchedMesh thực tế. GPU ở cả T3/T1 ghi `batchParamBytes=0`. Mọi model/capability nằm trong owner cap; **không có row nào bị loại thêm vì budget**. Số subset nhỏ vì toàn bộ pool đang dùng token fallback, không được dùng nó để tuyên bố thư viện texture thật chỉ tốn vài chục KiB.

Bốn hash nguồn ghi trong residency cũ khác runtime hiện tại: `cards_data.js`, `cards.js`, `lod1.js`, `render_consts.js`. Đây là phép tính allocation với capacity thật đang được runtime dùng, không nhận là đã chạy lại full-city use bound. JSON bằng chứng ghi rõ stale sources. Không chạy lại generator nhiều giờ hay đổi catalogue/residency trong job chỉ cho phép bốn tệp. Khi owner sửa fallback/wiring phải đo lại live resident và slot capacity.

[Budget model và coverage từng pool](<C:/Users/Admin/hp-world-work/jobs-out/X0ePUB/budget_analysis.json>); script tái lập: `C:/Users/Admin/hp-world-work/jobs-out/X0ePUB/budget_probe.mjs`. GPU tour thực tế T3 0.050293 MiB; T1 0.046387 MiB (pool đã khởi tạo, chưa ép mask lazy).

## GPU tour và blocker texture

Chrome hệ thống, ANGLE D3D11 **AMD Radeon(TM) 890M Graphics**, hardware thật; từng browser chạy tuần tự dưới parent `tools/qa/gpulock.mjs run --`, đóng trong finally. T3 FULL và T1 LITE, ép `qaTier`/`qaProfile` đúng TIER, 1280×720 DPR1, `gfx2=1`. Tám camera là C1–C8 `main/walk` nguyên trạng từ `tools/qa/gfx/golden_scenes.json`; trước/sau cùng camera matrix, condition, seed 314159 và virtual clock. Không đổi material runtime hay chèn texture để làm ảnh kiểm.

| Lượt | Tier thực | Ảnh settled | JS/console error | Response lỗi | Request fail | KTX2 request |
|---|---:|---:|---:|---:|---:|---:|
| before-T3 | 3 | 8/8 | 1 | 1 | 0 | 0 |
| after-T3 | 3 | 8/8 | 0 | 0 | 0 | 0 |
| before-T1 | 1 | 8/8 | 1 | 1 | 0 | 0 |
| after-T1 | 1 | 8/8 | 0 | 0 | 0 | 0 |

Trước publish, lỗi duy nhất là 404 của manifest optional `content/gfx/textures.json` chưa tồn tại. Sau publish cả 16 ảnh đều settled, không pageerror/console.error/404/requestfailed. **Cả 16 ảnh sau đều có 0 pool nonfallback được cấp capacity và 0 request KTX2**; không đạt điều kiện texture mới visibly applied. Các texture cũ nằm trong GLB/canvas không phải bằng chứng thư viện KTX2 mới đã hoạt động.

`js/gfx/materials/library.js:66` gán `pair.fallback` nếu `pair.rows.some(...)` thiếu row/map trong manifest. Pool gom các row của toàn catalogue tương thích kích thước/format, không chỉ row xuất. Các group vốn có thể dùng texture trong manifest 552 row bị tập con làm thiếu:

- Atlas/front group: thiếu `XD2-F10-12/f11_atlas_railings`, `XD2-F10-12/f12_site_atlas_frames`.
- Trim group: cả bốn row của group bị loại.
- Streak group: thiếu `XD5/dec_streak_rust2`.

Không có pool có capacity >0 còn đủ toàn bộ row; điều này đúng ở mọi profile/capability trong model và được T3/T1 hardware xác nhận. Bỏ thêm row không khắc phục được cơ chế này. Không phục hồi row fail để lấp pool, không tạo row giả hay waiver. Owner XB3 cần fallback riêng từng row/layer, giữ contract format/capacity và kiểm lại khi sửa `library.js`; tệp đó nằm ngoài allowlist commit X0ePUB.

### Tám PNG đối chiếu

Mỗi PNG là layout lossless của bốn raw screenshot chưa chỉnh sửa: T3 trước/sau ở hàng trên, T1 trước/sau ở hàng dưới. Tổng 32 raw PNG vẫn được giữ riêng.

| Cảnh | Ảnh đối chiếu | T3 thay pixel | T1 thay pixel |
|---|---|---:|---:|
| C1 | [C1_before_after.png](<C:\Users\Admin\hp-world-work\jobs-out\X0ePUB\before-after\C1_before_after.png>) | 0 (max Δ 0) | 0 (max Δ 0) |
| C2 | [C2_before_after.png](<C:\Users\Admin\hp-world-work\jobs-out\X0ePUB\before-after\C2_before_after.png>) | 0 (max Δ 0) | 0 (max Δ 0) |
| C3 | [C3_before_after.png](<C:\Users\Admin\hp-world-work\jobs-out\X0ePUB\before-after\C3_before_after.png>) | 164630 (max Δ 1) | 138610 (max Δ 9) |
| C4 | [C4_before_after.png](<C:\Users\Admin\hp-world-work\jobs-out\X0ePUB\before-after\C4_before_after.png>) | 394129 (max Δ 2) | 46362 (max Δ 1) |
| C5 | [C5_before_after.png](<C:\Users\Admin\hp-world-work\jobs-out\X0ePUB\before-after\C5_before_after.png>) | 0 (max Δ 0) | 0 (max Δ 0) |
| C6 | [C6_before_after.png](<C:\Users\Admin\hp-world-work\jobs-out\X0ePUB\before-after\C6_before_after.png>) | 0 (max Δ 0) | 0 (max Δ 0) |
| C7 | [C7_before_after.png](<C:\Users\Admin\hp-world-work\jobs-out\X0ePUB\before-after\C7_before_after.png>) | 0 (max Δ 0) | 0 (max Δ 0) |
| C8 | [C8_before_after.png](<C:\Users\Admin\hp-world-work\jobs-out\X0ePUB\before-after\C8_before_after.png>) | 0 (max Δ 0) | 0 (max Δ 0) |

C1/C2/C5/C6/C7/C8 byte-pixel-identical ở cả hai TIER; C3/C4 có delta nhỏ như bảng. Không nhận toàn tour là pixel-identical, và không quy delta này thành texture đã áp khi KTX2 request bằng 0. Raw matrix equality đúng toàn bộ cặp.

## Flag-off identity

Probe baseline gfx2 absent, candidate absent và candidate gfx2=0: **PASS**; pixelIdentity=false. [Báo cáo default identity](<C:/Users/Admin/hp-world-work/jobs-out/X0ePUB/default-identity/report.json>).

Static audit chỉ đổi đúng ASSETS_SHA line và thêm manifest: true.
- baseline-absent: tier 3, flags.on=false, manifest GET 0, KTX2 GET 0, JS/console 0, response lỗi 0, pass=true.
- candidate-absent: tier 3, flags.on=false, manifest GET 0, KTX2 GET 0, JS/console 0, response lỗi 0, pass=true.
- candidate-zero: tier 3, flags.on=false, manifest GET 0, KTX2 GET 0, JS/console 0, response lỗi 0, pass=true.

Actual pixel differences are reported above; no pixel identity is claimed. Static source, default graphics state and flag-off network gates are assessed separately.

| Cặp default cuối | Boot graphics state | State sau settle | Pixel đổi | max Δ |
|---|---|---|---:|---:|
| baseline-absent / candidate-absent | true | true | 66 | 5 |
| candidate-absent / candidate-zero | true | true | 66 | 5 |
| baseline-absent / candidate-zero | true | true | 0 | 0 |

PASS ở đây là source, graphics state và network flag-off; không nhận toàn bộ ảnh ở mọi lần lặp đều identical. Lượt kiểm trước (giữ trong `default-identity/analysis-archive/`) có cả ba ảnh khớp pixel; lượt cuối baseline-absent và candidate-zero khớp, candidate-absent lệch 66 pixel, max Δ5. Camera và state graphics sau settle trùng. Raw clock cho thấy số tick boot/settle khác nhau; không dùng chênh nhỏ này để khẳng định runtime đã đổi hay để miễn blocker texture.

Boot graphics snapshot không so danh sách key diagnostic toàn __hp tại thời điểm đầu tiên nó xuất hiện, vì `cityx` được gắn bất đồng bộ sau đó; inventory key đầy đủ vẫn bắt buộc trùng sau settle. Lượt sửa predicate QA này được chạy lại thực tế và exit 0; snapshot/report ban đầu được giữ trong archive.

## Kiểm tra chức năng và test

`node tools/check_assets.mjs`: **exit 0**, KTX2 `{files:470, rows:165, bytes:124988976}`, audio 422 file tại pin riêng, horizon 1.684 file / 475.132 building / 78.467.570 byte; mọi GLB URL có FULL/LITE. `origin/assets-storage` vẫn ở SHA cũ nên tool in cảnh báo lệch origin; Git objects tại pin mới đã được kiểm đủ. Không fetch hay push để xoá cảnh báo này.

`node tools/waterbfs.mjs`: **exit 0**, đủ năm điểm tới được; `water_debug.png` ghi ngoài repo.

| Diag thật, gfx2=1 | Exit | Kết quả |
|---|---:|---|
| T3 | 0 | [log](<C:/Users/Admin/hp-world-work/jobs-out/X0ePUB/diag-T3.log>) |
| T1 | 0 | [log](<C:/Users/Admin/hp-world-work/jobs-out/X0ePUB/diag-T1.log>) |

Lệnh suite chạy y hệt trước/sau với dependencies đã có của X0eP, chỉ đọc qua NODE_PATH; không cài dependency vào checkout và sáu ca image/ingest không bị skip do thiếu sharp:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=120000 tests/gfx*.test.mjs
```

| Version | Files | Tests | Pass | Fail | Skip | Cancel/TODO |
|---|---:|---:|---:|---:|---:|---|
| Baseline trước repin | 128 | 707 | 677 | 27 | 3 | 0/0 |
| Candidate | 128 | 707 | 677 | 27 | 3 | 0/0 |

Status từng test/name trùng nhau: **true**; danh sách lỗi trùng: **true**. Không có regression mới; strict all-green vẫn chưa đạt. Lỗi nền gồm isolation assertion cũ và các harness/path Windows (có đường dẫn C:\C:\...). Không sửa runtime/test ngoài scope để làm xanh. [So sánh đầy đủ](<C:/Users/Admin/hp-world-work/jobs-out/X0ePUB/tests_comparison.json>).

27 tên test lỗi ở cả hai lượt:

- X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures
- vendor integrity, inert runtime imports, game isolation and WebGL2-only new code
- X0a all static shader targets exist
- X0a WebGL2 only, deferred owner text is explicit
- XB6 direct surface patches preserve marking construction and extend cache keys
- XB6 tree hook: attributes, calls and date pin
- XB6 tree season idle refill and atlas seam
- XB6 season slices also bound visible buffer copies and cancellation
- XB6 atlas provider changes uniforms and sampling source without changing the shader family
- XB6 visible regroup data matches records, phase packing fits minimum WebGL2 attributes
- XB6 water: token colours, profile ripple variants and reflection seam
- X0d comparator pure exports work with no sharp or server dependency tree
- XB10a traversal, absolute paths, duplicate inventory and symlink escapes are invalid
- XB10a existing golden CLI resolves finite C1 world coordinates and HH:MM
- XB10a existing golden CLI records 48 distinct condition/camera cells and live dynamics
- XB10a golden flags reach both URLs and keyed raw windows
- XB10a flags reach both legacy URLs; empty flags preserve d13/std defaults byte for byte
- XB10a legacy omitted options preserve tier, viewport, default d13 and five ABBA groups
- XB2b planner CLI refuses an over-budget publication instead of lowering density
- XB3 builder is byte deterministic and refuses unchecked visuals
- XB3 real KTX2 mips agree with reduced plans for every profile and decoder target
- XB3 real one-level KTX2 clamps the extra skip and degrades its incompatible pool once
- XB3 is isolated, worker-safe helpers and checked r186 shader targets
- XB4a runtime import allowlist, no new game imports, no network or obsolete renderer API
- XB6 flag-off shader and uniform identity against archived base
- XB6 committed data equals fresh in-memory generation
- XB6 new runtime modules contain no external APIs or reference sources

Ba skip có cùng lý do ở cả hai lượt:

- generated LUT subset reproduces the committed module from the attached data # ENV X0d LUT regeneration: missing /work/attach/X0d-in/xd6_look.json — Supply the XD6 attachment used by build_luts.mjs (owner X0d; HP_TEST_STRICT=1 runs it anyway)
- XB1 CITYX gate full joined records # SKIP
- XB1 CITYX CSV coverage and legal legacy names # SKIP

## Danh sách toàn bộ row bị loại và số đo

Bảng gồm 387 ứng viên bị loại cộng 76 source quality-rejected đã vắng từ trước. Một dòng giữ tất cả lý do chồng lấp. RGBA ghi min dB và số phép đo fail; source ghi từng gate/variant/mip fail. Ledger ngoài repo giữ nguyên toàn bộ case/profile/target/hash để truy ngược.

| UID | Trạng thái nguồn | Lý do và số đo |
|---|---|---|
| XD2-F10-12/f10_decal_wall_grime | encoded candidate | RGBA45: min 44.694935dB, 3 FAIL |
| XD2-F10-12/f10_ground_garden_soil | encoded candidate | visual seam ratio 0.048829947501 >= 0.0001278568003835704 |
| XD2-F10-12/f10_ground_yard_cement | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=31.660457dB; visual seam ratio 0.077763723935 >= 0.0001278568003835704 |
| XD2-F10-12/f10_ground_yard_terracotta | encoded candidate | visual seam ratio 0.146838540209 >= 0.0001278568003835704 |
| XD2-F10-12/f10_roof_fibrocement | encoded candidate | visual exposure 2.146507 > 2; clamp 67.960739% |
| XD2-F10-12/f10_roof_tile_fishscale | encoded candidate | visual seam ratio 0.000400819695 >= 0.0001278568003835704 |
| XD2-F10-12/f10_roof_tile_interlocking_old | encoded candidate | visual seam ratio 0.006612792582 >= 0.0001278568003835704 |
| XD2-F10-12/f10_roof_ton_neutral | encoded candidate | visual seam ratio 0.000630808888 >= 0.0001278568003835704 |
| XD2-F10-12/f10_roof_ton_painted_blue | encoded candidate | visual exposure 2.251153 > 2; clamp 12.38513%; visual seam ratio 0.000385658366 >= 0.0001278568003835704 |
| XD2-F10-12/f10_roof_ton_painted_red | encoded candidate | RGBA45: min 42.703826dB, 5 FAIL; visual exposure 2.375918 > 2; clamp 8.984613%; visual seam ratio 0.000164380019 >= 0.0001278568003835704 |
| XD2-F10-12/f10_roof_ton_rusty | encoded candidate | RGBA45: min 43.740591dB, 5 FAIL; visual seam ratio 0.026859028537 >= 0.0001278568003835704 |
| XD2-F10-12/f10_trim_roof_edges | encoded candidate | visual exposure 5.740466 > 2; clamp 75.823763%; visual seam ratio 0.000182388994 >= 0.0001278568003835704 |
| XD2-F10-12/f10_wall_breeze_block | đã vắng: quality_reject | quality_reject: coverage@lite/L2=1.025391%; visual seam ratio 0.000225977988 >= 0.0001278568003835704 |
| XD2-F10-12/f10_wall_brick_exposed | encoded candidate | visual seam ratio 0.000200085818 >= 0.0001278568003835704 |
| XD2-F10-12/f10_wall_ceramic_front | encoded candidate | visual seam ratio 0.000335493391 >= 0.0001278568003835704 |
| XD2-F10-12/f10_wall_limewash_blue | encoded candidate | visual seam ratio 0.001458525327 >= 0.0001278568003835704 |
| XD2-F10-12/f10_wall_limewash_pale | encoded candidate | visual seam ratio 0.000218479549 >= 0.0001278568003835704 |
| XD2-F10-12/f10_wall_limewash_yellow | encoded candidate | visual seam ratio 0.000345537998 >= 0.0001278568003835704 |
| XD2-F10-12/f10_wall_render_raw | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=31.940697dB; visual seam ratio 0.00558860637 >= 0.0001278568003835704 |
| XD2-F10-12/f11_atlas_railings | encoded candidate | RGBA45: min 42.119048dB, 3 FAIL |
| XD2-F10-12/f11_ground_granite_drive | đã vắng: quality_reject | quality_reject: albedo_luma@full/L2=30.991853dB; visual seam ratio 0.100331142597 >= 0.0001278568003835704 |
| XD2-F10-12/f11_ground_lawn | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.919636dB, albedo_luma@full/L2=31.162931dB; visual seam ratio 0.076323858097 >= 0.0001278568003835704 |
| XD2-F10-12/f11_ground_paver_estate | encoded candidate | visual seam ratio 0.146593744235 >= 0.0001278568003835704 |
| XD2-F10-12/f11_hedge_clipped | encoded candidate | visual seam ratio 0.141306335384 >= 0.0001278568003835704 |
| XD2-F10-12/f11_roof_flat_membrane | encoded candidate | visual seam ratio 0.000358214967 >= 0.0001278568003835704 |
| XD2-F10-12/f11_roof_terrace_tiles | encoded candidate | visual seam ratio 0.006993855469 >= 0.0001278568003835704 |
| XD2-F10-12/f11_roof_tile_green_glazed | encoded candidate | visual seam ratio 0.00094642109 >= 0.0001278568003835704 |
| XD2-F10-12/f11_roof_tile_slate_grey | encoded candidate | visual seam ratio 0.000843916838 >= 0.0001278568003835704 |
| XD2-F10-12/f11_roof_tile_terracotta_new | encoded candidate | visual seam ratio 0.002104740441 >= 0.0001278568003835704 |
| XD2-F10-12/f11_trim_modern | encoded candidate | visual exposure 2.426968 > 2; clamp 81.822417% |
| XD2-F10-12/f11_trim_neoclassic | encoded candidate | visual seam ratio 0.000155065377 >= 0.0001278568003835704 |
| XD2-F10-12/f11_wall_alu_panel | encoded candidate | visual seam ratio 0.001920884193 >= 0.0001278568003835704 |
| XD2-F10-12/f11_wall_brick_slip | encoded candidate | visual seam ratio 0.000143523871 >= 0.0001278568003835704 |
| XD2-F10-12/f11_wall_granite_grey | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.745558dB, albedo_luma@full/L2=29.093942dB; visual seam ratio 0.000171375641 >= 0.0001278568003835704 |
| XD2-F10-12/f11_wall_granite_red | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.320327dB, albedo_luma@full/L2=30.513498dB; visual exposure 2.331069 > 2; clamp 26.414537%; visual seam ratio 0.00084691655 >= 0.0001278568003835704 |
| XD2-F10-12/f11_wall_paint_aged_estate | encoded candidate | visual seam ratio 0.000139034813 >= 0.0001278568003835704 |
| XD2-F10-12/f11_wall_paint_smooth | encoded candidate | visual seam ratio 0.000171337272 >= 0.0001278568003835704 |
| XD2-F10-12/f11_wall_paint_texture_stipple | encoded candidate | visual seam ratio 0.00051916074 >= 0.0001278568003835704 |
| XD2-F10-12/f11_wall_splitface_stone | encoded candidate | visual seam ratio 0.000489433626 >= 0.0001278568003835704 |
| XD2-F10-12/f11_wall_travertine | encoded candidate | visual seam ratio 0.054447665717 >= 0.0001278568003835704 |
| XD2-F10-12/f11_wall_wood_slat | encoded candidate | visual seam ratio 0.000139753526 >= 0.0001278568003835704 |
| XD2-F10-12/f12_kiosk_container_blue | encoded candidate | visual exposure 2.269693 > 2; clamp 4.280233%; visual seam ratio 0.002967161045 >= 0.0001278568003835704 |
| XD2-F10-12/f12_kiosk_container_neutral | encoded candidate | visual seam ratio 0.001219361965 >= 0.0001278568003835704 |
| XD2-F10-12/f12_kiosk_roller_shutter | encoded candidate | visual seam ratio 0.000296385903 >= 0.0001278568003835704 |
| XD2-F10-12/f12_petrol_canopy_soffit | encoded candidate | visual seam ratio 0.000132660921 >= 0.0001278568003835704 |
| XD2-F10-12/f12_petrol_fascia_bands | encoded candidate | RGBA45: min 40.233624dB, 2 FAIL; visual exposure 2.100187 > 2; clamp 85.621813%; visual seam ratio 0.002263620137 >= 0.0001278568003835704 |
| XD2-F10-12/f12_petrol_forecourt | encoded candidate | visual seam ratio 0.308286552614 >= 0.0001278568003835704 |
| XD2-F10-12/f12_site_atlas_frames | encoded candidate | RGBA45: min 40.005215dB, 5 FAIL |
| XD2-F10-12/f12_site_concrete_formwork | encoded candidate | visual seam ratio 0.000193699983 >= 0.0001278568003835704 |
| XD2-F10-12/f12_site_dust_net | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=29.915864dB, albedo_luma@full/L2=29.957626dB; visual seam ratio 0.000210938527 >= 0.0001278568003835704 |
| XD2-F10-12/f12_site_ground_mud | encoded candidate | visual seam ratio 0.118894401901 >= 0.0001278568003835704 |
| XD2-F10-12/f12_site_hoarding | encoded candidate | visual seam ratio 0.001284189893 >= 0.0001278568003835704 |
| XD2-F10-12/f12_site_sand_gravel | encoded candidate | visual seam ratio 0.021744600687 >= 0.0001278568003835704 |
| XD2-F10-12/f12_temp_bamboo_mat | encoded candidate | visual seam ratio 0.000203430012 >= 0.0001278568003835704 |
| XD2-F10-12/f12_temp_old_planks | encoded candidate | visual seam ratio 0.000213284764 >= 0.0001278568003835704 |
| XD2-F10-12/f12_temp_plywood | encoded candidate | visual seam ratio 0.002060877207 >= 0.0001278568003835704 |
| XD2-F10-12/f12_temp_tarp_blue | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.503184dB; visual seam ratio 0.000227066207 >= 0.0001278568003835704 |
| XD2-F10-12/f12_temp_tarp_striped | encoded candidate | visual seam ratio 0.001013263801 >= 0.0001278568003835704 |
| XD2-F10-12/f12_temp_ton_patchwork | encoded candidate | visual seam ratio 0.001911999062 >= 0.0001278568003835704 |
| XD2-f123/xd2_fs_details | encoded candidate | RGBA45: min 43.481423dB, 2 FAIL |
| XD2-f123/xd2_fs_railing_a | encoded candidate | RGBA45: min 38.40554dB, 5 FAIL |
| XD2-f123/xd2_fs_railing_b | đã vắng: quality_reject | quality_reject: coverage@lite/L2=1.153564% |
| XD2-f123/xd2_fs_trim_a | encoded candidate | RGBA45: min 44.844836dB, 2 FAIL; visual exposure 2.027033 > 2; clamp 58.965874% |
| XD2-f123/xd2_fs_trim_c | encoded candidate | visual exposure 4.932605 > 2; clamp 79.219294% |
| XD2-f123/xd2_fs_wall_cream | encoded candidate | visual seam ratio 0.000237611485 >= 0.0001278568003835704 |
| XD2-f123/xd2_fs_wall_greyblue | encoded candidate | visual seam ratio 0.004366301459 >= 0.0001278568003835704 |
| XD2-f123/xd2_fs_wall_ochre_deep | encoded candidate | visual seam ratio 0.000201122188 >= 0.0001278568003835704 |
| XD2-f123/xd2_fs_wall_yellow_aged | encoded candidate | visual seam ratio 0.000482524158 >= 0.0001278568003835704 |
| XD2-f123/xd2_fs_wall_yellow_peel | encoded candidate | visual seam ratio 0.000698339193 >= 0.0001278568003835704 |
| XD2-f123/xd2_fs_windows_bluegrey | encoded candidate | RGBA45: min 43.974508dB, 2 FAIL |
| XD2-f123/xd2_fs_windows_brown | encoded candidate | RGBA45: min 42.144124dB, 2 FAIL |
| XD2-f123/xd2_fs_windows_green | encoded candidate | RGBA45: min 43.388241dB, 2 FAIL |
| XD2-f123/xd2_fs_windows_mint | encoded candidate | RGBA45: min 42.407143dB, 2 FAIL |
| XD2-f123/xd2_fv_doors_gates | encoded candidate | RGBA45: min 42.310053dB, 3 FAIL |
| XD2-f123/xd2_fv_fence_balustrade | encoded candidate | RGBA45: min 40.999243dB, 3 FAIL |
| XD2-f123/xd2_fv_ridge_atlas | encoded candidate | RGBA45: min 44.928009dB, 2 FAIL |
| XD2-f123/xd2_fv_stone_plinth | encoded candidate | visual seam ratio 0.00022894876 >= 0.0001278568003835704 |
| XD2-f123/xd2_fv_trim_b | encoded candidate | visual exposure 3.46783 > 2; clamp 82.443023% |
| XD2-f123/xd2_fv_wall_cream | encoded candidate | visual seam ratio 0.000200626765 >= 0.0001278568003835704 |
| XD2-f123/xd2_fv_wall_crepi | encoded candidate | visual seam ratio 0.000183173283 >= 0.0001278568003835704 |
| XD2-f123/xd2_fv_wall_crepi_grey | đã vắng: quality_reject | quality_reject: albedo_luma@full/L2=31.850095dB; visual seam ratio 0.000259913351 >= 0.0001278568003835704 |
| XD2-f123/xd2_fv_wall_pink | encoded candidate | visual seam ratio 0.002867241974 >= 0.0001278568003835704 |
| XD2-f123/xd2_fv_wall_yellow | encoded candidate | visual seam ratio 0.000295463028 >= 0.0001278568003835704 |
| XD2-f123/xd2_fv_windows_a | encoded candidate | RGBA45: min 43.777494dB, 2 FAIL |
| XD2-f123/xd2_fv_windows_b | encoded candidate | RGBA45: min 43.620759dB, 2 FAIL |
| XD2-f123/xd2_roof_clutter | encoded candidate | RGBA45: min 42.244215dB, 3 FAIL |
| XD2-f123/xd2_roof_fibrecement | encoded candidate | visual exposure 2.209391 > 2; clamp 54.324269%; visual seam ratio 0.000229948793 >= 0.0001278568003835704 |
| XD2-f123/xd2_roof_flat_concrete | encoded candidate | visual seam ratio 0.005484951905 >= 0.0001278568003835704 |
| XD2-f123/xd2_roof_marseille_aged | encoded candidate | visual seam ratio 0.019509804492 >= 0.0001278568003835704 |
| XD2-f123/xd2_roof_marseille_new | encoded candidate | visual seam ratio 0.000407318689 >= 0.0001278568003835704 |
| XD2-f123/xd2_roof_nem_tiles | encoded candidate | visual seam ratio 0.000364421453 >= 0.0001278568003835704 |
| XD2-f123/xd2_roof_ton_blue | encoded candidate | visual seam ratio 0.006269746436 >= 0.0001278568003835704 |
| XD2-f123/xd2_roof_ton_red | encoded candidate | visual flagged: Colour shift vs reference panel: albedo is brightened by exposure x2.61 (mean value about 0.94). Brick-red/brown corrugated roof becomes pastel salmon-pink, and the red channel is near clip. Hue is preserved, so this looks like an exposure-target overshoot rather than an encoder fault.; visual exposure 2.614493 > 2; clamp 7.43103%; visual seam ratio 0.028352178008 >= 0.0001278568003835704 |
| XD2-f123/xd2_roof_ton_rust | encoded candidate | RGBA45: min 44.317603dB, 3 FAIL; visual exposure 2.220599 > 2; clamp 39.805722%; visual seam ratio 0.00466486419 >= 0.0001278568003835704 |
| XD2-f123/xd2_t9_doors | encoded candidate | RGBA45: min 44.985306dB, 2 FAIL |
| XD2-f123/xd2_t9_mosaic | encoded candidate | visual seam ratio 0.000291171602 >= 0.0001278568003835704 |
| XD2-f123/xd2_t9_paint_salmon | encoded candidate | visual seam ratio 0.003361491733 >= 0.0001278568003835704 |
| XD2-f123/xd2_t9_railings | encoded candidate | RGBA45: min 40.114165dB, 3 FAIL |
| XD2-f123/xd2_t9_tile_1030_brick | encoded candidate | RGBA45: min 44.622208dB, 1 FAIL; visual exposure 3.4867 > 2; clamp 8.456755%; visual seam ratio 0.020282089973 >= 0.0001278568003835704 |
| XD2-f123/xd2_t9_tile_1030_white | encoded candidate | visual seam ratio 0.000613219101 >= 0.0001278568003835704 |
| XD2-f123/xd2_t9_tile_2020_cream | encoded candidate | visual seam ratio 0.000257709075 >= 0.0001278568003835704 |
| XD2-f123/xd2_t9_tile_2020_pink | encoded candidate | visual seam ratio 0.000151128352 >= 0.0001278568003835704 |
| XD2-f123/xd2_t9_washed_stone | encoded candidate | visual seam ratio 0.012851770872 >= 0.0001278568003835704 |
| XD2-f123/xd2_t9_windows_a | encoded candidate | RGBA45: min 43.391155dB, 3 FAIL |
| XD2-f123/xd2_tn_acp_graphite | encoded candidate | visual exposure 4.14329 > 2; clamp 3.536582% |
| XD2-f123/xd2_tn_acp_white | encoded candidate | visual seam ratio 0.000699596756 >= 0.0001278568003835704 |
| XD2-f123/xd2_tn_glazing | encoded candidate | RGBA45: min 44.914045dB, 1 FAIL |
| XD2-f123/xd2_tn_granite_grey | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.713087dB, albedo_luma@full/L2=30.230668dB |
| XD2-f123/xd2_tn_paint_smooth | encoded candidate | visual seam ratio 0.000280002961 >= 0.0001278568003835704 |
| XD2-f123/xd2_tn_railings | encoded candidate | RGBA45: min 41.27809dB, 3 FAIL |
| XD2-f123/xd2_tn_trim | encoded candidate | visual exposure 3.735055 > 2; clamp 84.259367% |
| XD2-f123/xd2_tn_wood_slats | encoded candidate | visual seam ratio 0.000218415813 >= 0.0001278568003835704 |
| XD2-f123/xd2_to_breeze | encoded candidate | visual seam ratio 0.004279335859 >= 0.0001278568003835704 |
| XD2-f123/xd2_to_doors | encoded candidate | RGBA45: min 44.133495dB, 2 FAIL |
| XD2-f123/xd2_to_railings | encoded candidate | RGBA45: min 38.829214dB, 3 FAIL |
| XD2-f123/xd2_to_trim_a | encoded candidate | visual exposure 2.158192 > 2; clamp 56.720543%; visual seam ratio 0.000182988386 >= 0.0001278568003835704 |
| XD2-f123/xd2_to_trim_b | encoded candidate | visual exposure 2.706873 > 2; clamp 80.638742% |
| XD2-f123/xd2_to_wall_blue | encoded candidate | visual seam ratio 0.000192146018 >= 0.0001278568003835704 |
| XD2-f123/xd2_to_wall_cream | encoded candidate | visual seam ratio 0.000153505696 >= 0.0001278568003835704 |
| XD2-f123/xd2_to_wall_mint | encoded candidate | visual seam ratio 0.00036836307 >= 0.0001278568003835704 |
| XD2-f123/xd2_to_wall_ochre | encoded candidate | visual seam ratio 0.000270962721 >= 0.0001278568003835704 |
| XD2-f123/xd2_to_wall_peel | encoded candidate | visual seam ratio 0.002854454814 >= 0.0001278568003835704 |
| XD2-f123/xd2_to_wall_pink | encoded candidate | visual seam ratio 0.002376426145 >= 0.0001278568003835704 |
| XD2-f123/xd2_to_wall_raw | encoded candidate | visual seam ratio 0.000375333867 >= 0.0001278568003835704 |
| XD2-f123/xd2_to_windows_a | encoded candidate | RGBA45: min 43.910989dB, 2 FAIL |
| XD2-f123/xd2_to_windows_b | encoded candidate | RGBA45: min 43.23375dB, 2 FAIL |
| XD2-f456/f4_breeze_block | đã vắng: quality_reject | quality_reject: coverage@lite/L2=1.525879%; visual exposure 2.334898 > 2; clamp 72.2018% |
| XD2-f456/f4_decal_rust_runs | encoded candidate | RGBA45: min 44.493441dB, 2 FAIL |
| XD2-f456/f4_decal_streaks | đã vắng: quality_reject | quality_reject: coverage@lite/L2=1.043701% |
| XD2-f456/f4_extension_patchwork | encoded candidate | visual seam ratio 0.002647349403 >= 0.0001278568003835704 |
| XD2-f456/f4_ground_courtyard | encoded candidate | visual seam ratio 0.113007022953 >= 0.0001278568003835704 |
| XD2-f456/f4_roof_flat | encoded candidate | visual seam ratio 0.001361486583 >= 0.0001278568003835704 |
| XD2-f456/f4_trim_cage | đã vắng: quality_reject | quality_reject: coverage@lite/L2=2.313232% |
| XD2-f456/f4_trim_roof_clutter | encoded candidate | RGBA45: min 41.877497dB, 3 FAIL |
| XD2-f456/f4_wall_paint_mint | encoded candidate | visual seam ratio 0.000763494359 >= 0.0001278568003835704 |
| XD2-f456/f4_wall_paint_ochre | encoded candidate | visual seam ratio 0.00027464722 >= 0.0001278568003835704 |
| XD2-f456/f4_wall_paint_pink | encoded candidate | visual seam ratio 0.000813526209 >= 0.0001278568003835704 |
| XD2-f456/f4_wall_precast_panel | encoded candidate | visual seam ratio 0.000269757912 >= 0.0001278568003835704 |
| XD2-f456/f4_wall_render_neutral | encoded candidate | visual seam ratio 0.000261246902 >= 0.0001278568003835704 |
| XD2-f456/f4_wall_render_spalled_brick | encoded candidate | visual seam ratio 0.001275666756 >= 0.0001278568003835704 |
| XD2-f456/f5_curtain_blue | encoded candidate | visual seam ratio 0.004004718135 >= 0.0001278568003835704 |
| XD2-f456/f5_curtain_neutral | encoded candidate | visual seam ratio 0.000318544738 >= 0.0001278568003835704 |
| XD2-f456/f5_trim_fins_rails | đã vắng: quality_reject | quality_reject: coverage@lite/L2=1.080322% |
| XD2-f456/f5_wall_acp | encoded candidate | visual seam ratio 0.002872489594 >= 0.0001278568003835704 |
| XD2-f456/f5_wall_brick_tile | encoded candidate | RGBA45: min 44.725607dB, 2 FAIL; visual exposure 2.805031 > 2; clamp 8.562088%; visual seam ratio 0.000144733122 >= 0.0001278568003835704 |
| XD2-f456/f6_block_painted | encoded candidate | visual seam ratio 0.000357350784 >= 0.0001278568003835704 |
| XD2-f456/f6_brick_warehouse | encoded candidate | visual seam ratio 0.000469538629 >= 0.0001278568003835704 |
| XD2-f456/f6_concrete_precast | encoded candidate | visual seam ratio 0.001040777414 >= 0.0001278568003835704 |
| XD2-f456/f6_container_ribs | encoded candidate | visual seam ratio 0.006088178045 >= 0.0001278568003835704 |
| XD2-f456/f6_container_rusty | encoded candidate | RGBA45: min 43.92639dB, 5 FAIL; visual exposure 2.338314 > 2; clamp 28.666782%; visual seam ratio 0.00045954451 >= 0.0001278568003835704 |
| XD2-f456/f6_decal_oil | encoded candidate | RGBA45: min 43.075111dB, 2 FAIL |
| XD2-f456/f6_decal_rust_streaks | encoded candidate | RGBA45: min 42.482638dB, 2 FAIL |
| XD2-f456/f6_roof_galv | encoded candidate | visual seam ratio 0.003697907042 >= 0.0001278568003835704 |
| XD2-f456/f6_roof_rusty | encoded candidate | RGBA45: min 44.698781dB, 3 FAIL; visual exposure 2.380757 > 2; clamp 44.416022%; visual seam ratio 0.000645943414 >= 0.0001278568003835704 |
| XD2-f456/f6_tole_corrugated_rusty | encoded candidate | RGBA45: min 44.684829dB, 2 FAIL; visual exposure 2.006412 > 2; clamp 47.146702%; visual seam ratio 0.001673949352 >= 0.0001278568003835704 |
| XD2-f456/f6_tole_trapezoid | encoded candidate | visual seam ratio 0.000205107795 >= 0.0001278568003835704 |
| XD2-f456/f6_trim_parts | encoded candidate | RGBA45: min 41.965425dB, 3 FAIL |
| XD2-f456/f6_yard_asphalt | encoded candidate | visual seam ratio 0.156912504637 >= 0.0001278568003835704 |
| XD2-f456/f6_yard_concrete | encoded candidate | visual seam ratio 0.120015279078 >= 0.0001278568003835704 |
| XD2-f456/f6_yard_pavers | encoded candidate | visual seam ratio 0.02832432068 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_civ_atlas_doors | encoded candidate | RGBA45: min 41.528754dB, 3 FAIL |
| xd2-f789/gfx_xd2_civ_atlas_windows_colonial | encoded candidate | RGBA45: min 43.767145dB, 2 FAIL |
| xd2-f789/gfx_xd2_civ_breeze_block_geo | encoded candidate | RGBA45: min 43.001019dB, 3 FAIL |
| xd2-f789/gfx_xd2_civ_ceramic_tile_terracotta_split | encoded candidate | RGBA45: min 44.97238dB, 2 FAIL; visual exposure 2.61843 > 2; clamp 6.923532% |
| xd2-f789/gfx_xd2_civ_ceramic_tile_white_rect | encoded candidate | visual flagged: Visible blurred horizontal band at the tile boundary in the tiling preview. The grout lines wash out and smear, with a fainter vertical smear, so it would repeat as soft stripes across the white tile wall.; visual seam ratio 0.0001278568 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_civ_concrete_precast_weathered | encoded candidate | visual seam ratio 0.000433988269 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_civ_decal_rust_runs | encoded candidate | RGBA45: min 43.337448dB, 2 FAIL |
| xd2-f789/gfx_xd2_civ_granite_grey_cladding | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.651427dB, albedo_luma@full/L2=31.595945dB |
| xd2-f789/gfx_xd2_civ_granite_red_polished | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.133824dB, albedo_luma@full/L2=29.96618dB; visual exposure 3.901354 > 2; clamp 32.576632% |
| xd2-f789/gfx_xd2_civ_roof_flat_waterproof | encoded candidate | visual seam ratio 0.000872552573 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_civ_roof_tile_french_aged | encoded candidate | visual seam ratio 0.000898510063 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_civ_roof_tile_red_new | encoded candidate | visual seam ratio 0.00034762151 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_civ_steel_green_peeling | encoded candidate | visual seam ratio 0.002865187012 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_civ_terrazzo_corridor | encoded candidate | visual seam ratio 0.000235260885 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_mkt_atlas_goods_containers | encoded candidate | RGBA45: min 43.06056dB, 2 FAIL |
| xd2-f789/gfx_xd2_mkt_atlas_goods_dry | encoded candidate | RGBA45: min 41.903125dB, 3 FAIL |
| xd2-f789/gfx_xd2_mkt_atlas_goods_produce | encoded candidate | RGBA45: min 41.226394dB, 5 FAIL |
| xd2-f789/gfx_xd2_mkt_atlas_kiosk_fronts | encoded candidate | RGBA45: min 43.010991dB, 2 FAIL |
| xd2-f789/gfx_xd2_mkt_brick_red_exposed | encoded candidate | visual seam ratio 0.000266610951 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_mkt_column_paint_peeling | encoded candidate | visual exposure 2.684568 > 2; clamp 2.924037%; visual seam ratio 0.005475124188 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_mkt_decal_floor_stains | encoded candidate | RGBA45: min 41.175169dB, 2 FAIL |
| xd2-f789/gfx_xd2_mkt_decal_rust_runs_roof | encoded candidate | RGBA45: min 40.860808dB, 3 FAIL |
| xd2-f789/gfx_xd2_mkt_floor_tile_red | encoded candidate | visual seam ratio 0.088434914522 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_mkt_plaster_cream_grimy | encoded candidate | visual seam ratio 0.002472896182 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_mkt_polycarb_sheet | encoded candidate | visual seam ratio 0.014697522086 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_mkt_shutter_blue | encoded candidate | visual exposure 2.075112 > 2; clamp 18.004179%; visual seam ratio 0.000131415305 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_mkt_shutter_galv | encoded candidate | visual seam ratio 0.00036744747 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_mkt_shutter_green_grime | encoded candidate | visual exposure 5.053016 > 2; clamp 27.682042%; visual seam ratio 0.004402158144 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_mkt_stall_tile_white | encoded candidate | visual seam ratio 0.011120608445 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_mkt_stall_wood_worn | encoded candidate | visual seam ratio 0.000553731245 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_mkt_steel_grey_paint_rust | encoded candidate | visual seam ratio 0.003113385722 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_mkt_tarp_blue_faded | encoded candidate | visual seam ratio 0.00073643387 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_mkt_tarp_orange | encoded candidate | visual seam ratio 0.000258204061 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_mkt_tarp_stripe_red | encoded candidate | visual seam ratio 0.004463846295 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_mkt_tole_blue_faded | encoded candidate | visual seam ratio 0.000248872961 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_mkt_tole_galv_new | encoded candidate | visual seam ratio 0.000139771856 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_mkt_tole_red_trapezoid | encoded candidate | RGBA45: min 43.512811dB, 2 FAIL; visual exposure 2.956396 > 2; clamp 11.510277%; visual seam ratio 0.005263920609 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_mkt_tole_rust_patched | encoded candidate | RGBA45: min 44.976274dB, 2 FAIL; visual seam ratio 0.000481023072 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_mkt_vent_block_market | encoded candidate | visual flagged: Transparency is wrong in the vent holes. Ragged alpha=0 slivers (about 1.2% of pixels) sit in the top corners of every hole and show as dark shards in the encoded panel, and with cutout they would show see-through notches. The hole interiors also change from dark and deep in the source to flat tan, which loses the vent depth.; visual seam ratio 0.021424088479 >= 0.0001278568003835704; opaque alpha slivers: chưa có QC statistic; verdict ước lượng 1.2% > 0.5%, loại UID đã flag |
| xd2-f789/gfx_xd2_tmp_atlas_doors_windows | encoded candidate | RGBA45: min 41.611454dB, 3 FAIL |
| xd2-f789/gfx_xd2_tmp_atlas_ornaments | encoded candidate | RGBA45: min 42.840312dB, 2 FAIL |
| xd2-f789/gfx_xd2_tmp_atlas_props | encoded candidate | RGBA45: min 42.467506dB, 2 FAIL |
| xd2-f789/gfx_xd2_tmp_brick_paver_red_old | encoded candidate | visual seam ratio 0.024157113158 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_tmp_brick_wall_lime_moss | encoded candidate | visual seam ratio 0.00276057909 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_tmp_ceramic_lattice_vent | encoded candidate | RGBA45: min 38.668206dB, 5 FAIL; visual exposure 4.464252 > 2; clamp 64.268589%; visual seam ratio 0.000187395315 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_tmp_concrete_red_column | encoded candidate | visual exposure 4.058816 > 2; clamp 1.129055%; visual seam ratio 0.017193184802 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_tmp_decal_lichen_spots | encoded candidate | RGBA45: min 39.253821dB, 3 FAIL |
| xd2-f789/gfx_xd2_tmp_decal_moss_edges | encoded candidate | RGBA45: min 44.391712dB, 2 FAIL |
| xd2-f789/gfx_xd2_tmp_laterite_wall | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=28.434762dB, albedo_luma@full/L2=29.538955dB; visual exposure 4.199958 > 2; clamp 30.164981%; visual seam ratio 0.000220545845 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_tmp_mosaic_shards | encoded candidate | visual exposure 2.360303 > 2; clamp 44.68081%; visual seam ratio 0.000719509813 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_tmp_plaster_relief_aged | encoded candidate | visual seam ratio 0.00021104504 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_tmp_roof_tile_glazed_green | encoded candidate | visual seam ratio 0.001034493906 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_tmp_roof_tile_glazed_yellow | encoded candidate | visual seam ratio 0.000402617434 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_tmp_roof_tile_muihai_aged | encoded candidate | visual seam ratio 0.000301088213 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_tmp_roof_tile_scale_new | encoded candidate | visual seam ratio 0.040033313861 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_tmp_stone_bluegrey_plinth | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.562962dB; visual seam ratio 0.000517407563 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_tmp_stone_slab_courtyard | encoded candidate | visual seam ratio 0.118842843809 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_tmp_wood_door_panels | encoded candidate | visual seam ratio 0.0016386128 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_tmp_wood_ironwood_aged | encoded candidate | visual exposure 3.061776 > 2; clamp 12.835574%; visual seam ratio 0.003162684718 >= 0.0001278568003835704 |
| xd2-f789/gfx_xd2_tmp_wood_red_lacquer_gold | encoded candidate | visual seam ratio 0.007939658458 >= 0.0001278568003835704 |
| XD5/bark_bang | encoded candidate | visual seam ratio 0.002382892505 >= 0.0001278568003835704 |
| XD5/bark_banglang | encoded candidate | visual seam ratio 0.000488399555 >= 0.0001278568003835704 |
| XD5/bark_palm | encoded candidate | visual seam ratio 0.006877428646 >= 0.0001278568003835704 |
| XD5/bark_si | encoded candidate | visual seam ratio 0.000267771143 >= 0.0001278568003835704 |
| XD5/bark_whitewash | encoded candidate | visual seam ratio 0.0028366072 >= 0.0001278568003835704 |
| XD5/bark_xacu | encoded candidate | visual seam ratio 0.019343950231 >= 0.0001278568003835704 |
| XD5/dec_damp_kick | đã vắng: quality_reject | quality_reject: coverage@lite/L2=1.909722% |
| XD5/dec_ground_paint_drip | encoded candidate | RGBA45: min 43.504908dB, 2 FAIL |
| XD5/dec_leaf_bang | encoded candidate | RGBA45: min 41.522057dB, 3 FAIL |
| XD5/dec_leaf_banglang | encoded candidate | RGBA45: min 41.289167dB, 3 FAIL |
| XD5/dec_leaf_mixed | encoded candidate | RGBA45: min 39.506508dB, 3 FAIL |
| XD5/dec_leaf_phuong | encoded candidate | RGBA45: min 37.135683dB, 3 FAIL |
| XD5/dec_leaf_sau | encoded candidate | RGBA45: min 39.611951dB, 3 FAIL |
| XD5/dec_leaf_twigs | encoded candidate | RGBA45: min 39.764868dB, 3 FAIL |
| XD5/dec_misc_bird | encoded candidate | RGBA45: min 43.071477dB, 2 FAIL |
| XD5/dec_misc_tape | encoded candidate | RGBA45: min 44.403824dB, 2 FAIL |
| XD5/dec_moss_algae_ground | encoded candidate | RGBA45: min 43.244939dB, 2 FAIL |
| XD5/dec_moss_dots | encoded candidate | RGBA45: min 42.583391dB, 2 FAIL |
| XD5/dec_patch_peel | encoded candidate | RGBA45: min 43.837072dB, 2 FAIL |
| XD5/dec_patch_peel2 | encoded candidate | RGBA45: min 44.992024dB, 2 FAIL |
| XD5/dec_poster_flowers | encoded candidate | RGBA45: min 44.209374dB, 2 FAIL |
| XD5/dec_poster_gym | đã vắng: quality_reject | quality_reject: albedo_luma@lite/L2=31.254998dB |
| XD5/dec_poster_phone | encoded candidate | RGBA45: min 44.451995dB, 2 FAIL |
| XD5/dec_poster_propaganda | encoded candidate | RGBA45: min 44.786825dB, 2 FAIL |
| XD5/dec_poster_sale | encoded candidate | RGBA45: min 39.92483dB, 5 FAIL |
| XD5/dec_poster_stickers | encoded candidate | RGBA45: min 42.392855dB, 2 FAIL |
| XD5/dec_poster_torn2 | encoded candidate | RGBA45: min 43.737615dB, 2 FAIL |
| XD5/dec_streak_rust2 | encoded candidate | RGBA45: min 42.682161dB, 2 FAIL |
| XD5/door_glass_alu | encoded candidate | visual seam ratio 0.00181042652 >= 0.0001278568003835704 |
| XD5/door_grille_folding_a | encoded candidate | RGBA45: min 44.184508dB, 5 FAIL; visual exposure 5.888958 > 2; clamp 66.168809%; visual seam ratio 0.00033059462 >= 0.0001278568003835704 |
| XD5/door_grille_folding_b | encoded candidate | visual exposure 4.290024 > 2; clamp 43.500733%; visual seam ratio 0.042205403612 >= 0.0001278568003835704 |
| XD5/door_louvre_blue_a | encoded candidate | visual seam ratio 0.000309367154 >= 0.0001278568003835704 |
| XD5/door_louvre_blue_b | encoded candidate | visual seam ratio 0.000390158069 >= 0.0001278568003835704 |
| XD5/door_louvre_brown_a | encoded candidate | visual seam ratio 0.000163701639 >= 0.0001278568003835704 |
| XD5/door_louvre_brown_b | encoded candidate | visual seam ratio 0.000205121192 >= 0.0001278568003835704 |
| XD5/door_louvre_green_a | encoded candidate | visual seam ratio 0.000301672885 >= 0.0001278568003835704 |
| XD5/door_louvre_green_b | encoded candidate | visual seam ratio 0.000327469028 >= 0.0001278568003835704 |
| XD5/door_shutter_roll_alu_a | encoded candidate | visual seam ratio 0.000150744049 >= 0.0001278568003835704 |
| XD5/door_shutter_roll_alu_b | encoded candidate | visual seam ratio 0.000218620004 >= 0.0001278568003835704 |
| XD5/door_shutter_roll_blue_rust | encoded candidate | visual exposure 2.44484 > 2; clamp 28.443122%; visual seam ratio 0.000187511444 >= 0.0001278568003835704 |
| XD5/door_shutter_roll_green | encoded candidate | visual exposure 4.46979 > 2; clamp 26.987505%; visual seam ratio 0.00029324245 >= 0.0001278568003835704 |
| XD5/door_shutter_roll_steel_grey_a | encoded candidate | visual seam ratio 0.000148365911 >= 0.0001278568003835704 |
| XD5/door_steel_panel | encoded candidate | visual seam ratio 0.008524719817 >= 0.0001278568003835704 |
| XD5/door_window_grille_a | encoded candidate | RGBA45: min 42.977647dB, 3 FAIL; visual exposure 2.87008 > 2; clamp 98.524594% |
| XD5/door_window_grille_b | encoded candidate | visual exposure 3.040546 > 2; clamp 92.199492% |
| XD5/door_wood_panel_a | encoded candidate | visual exposure 2.2734 > 2; clamp 12.473106%; visual seam ratio 0.001223052715 >= 0.0001278568003835704 |
| XD5/door_wood_panel_b | encoded candidate | visual seam ratio 0.000542034085 >= 0.0001278568003835704 |
| XD5/door_wood_planks_old | encoded candidate | visual seam ratio 0.000180654138 >= 0.0001278568003835704 |
| XD5/fabric_canvas_blue_a | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=31.493065dB; visual seam ratio 0.003324925131 >= 0.0001278568003835704 |
| XD5/fabric_canvas_blue_b | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.858073dB |
| XD5/fabric_canvas_stripe | encoded candidate | visual seam ratio 0.026009194891 >= 0.0001278568003835704 |
| XD5/fabric_tarp_blue | encoded candidate | visual seam ratio 0.000527461406 >= 0.0001278568003835704 |
| XD5/fabric_tarp_orange | encoded candidate | visual seam ratio 0.002375180146 >= 0.0001278568003835704 |
| XD5/glass_block | encoded candidate | visual seam ratio 0.007521838037 >= 0.0001278568003835704 |
| XD5/glass_curtain_blue | encoded candidate | visual seam ratio 0.003866178555 >= 0.0001278568003835704 |
| XD5/glass_curtain_dark | encoded candidate | visual seam ratio 0.004399524149 >= 0.0001278568003835704 |
| XD5/glass_curtain_silver | encoded candidate | visual seam ratio 0.002621734821 >= 0.0001278568003835704 |
| XD5/grass_clover | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=29.662801dB, albedo_luma@full/L2=30.978354dB; visual seam ratio 0.066181749773 >= 0.0001278568003835704 |
| XD5/grass_lawn_a | đã vắng: quality_reject | quality_reject: albedo_luma@full/L2=30.405174dB; visual seam ratio 0.066291632491 >= 0.0001278568003835704 |
| XD5/grass_lawn_b | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=31.236316dB, albedo_luma@full/L2=31.96149dB; visual seam ratio 0.066229058463 >= 0.0001278568003835704 |
| XD5/grass_leaflitter | đã vắng: quality_reject | quality_reject: albedo_luma@full/L2=31.486895dB; visual seam ratio 0.057108631355 >= 0.0001278568003835704 |
| XD5/grass_patchy | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=29.198403dB; visual seam ratio 0.083854525698 >= 0.0001278568003835704 |
| XD5/grass_wild | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=29.621169dB, albedo_luma@full/L2=31.686715dB; visual seam ratio 0.044129576188 >= 0.0001278568003835704 |
| XD5/gravel_ballast | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=31.670329dB, albedo_luma@full/L2=31.019459dB; visual seam ratio 0.030442467948 >= 0.0001278568003835704 |
| XD5/gravel_crushed_grey | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=31.7554dB, albedo_luma@full/L2=30.694304dB; visual seam ratio 0.056679053309 >= 0.0001278568003835704 |
| XD5/gravel_fine_path | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=31.293267dB, albedo_luma@full/L2=31.083929dB; visual seam ratio 0.055387392788 >= 0.0001278568003835704 |
| XD5/gravel_pebbles | encoded candidate | visual seam ratio 0.125536638377 >= 0.0001278568003835704 |
| XD5/gravel_port_yard | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.627029dB; visual seam ratio 0.02958946392 >= 0.0001278568003835704 |
| XD5/insert_drain_channel | encoded candidate | visual seam ratio 0.035286302409 >= 0.0001278568003835704 |
| XD5/ke_concrete_revetment_a | encoded candidate | visual seam ratio 0.017819396123 >= 0.0001278568003835704 |
| XD5/ke_concrete_revetment_b | đã vắng: quality_reject | quality_reject: albedo_luma@full/L2=31.273171dB; visual exposure 2.402837 > 2; clamp 64.217067%; visual seam ratio 0.171825117421 >= 0.0001278568003835704 |
| XD5/ke_cut_granite_a | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.946391dB, albedo_luma@full/L2=30.425648dB; visual seam ratio 0.000205612735 >= 0.0001278568003835704 |
| XD5/ke_cut_granite_b | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.092477dB, albedo_luma@full/L2=30.049641dB; visual exposure 2.064462 > 2; clamp 45.275354%; visual seam ratio 0.001277768913 >= 0.0001278568003835704 |
| XD5/ke_mud_bank | encoded candidate | visual seam ratio 0.029821163818 >= 0.0001278568003835704 |
| XD5/ke_riprap | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=31.506486dB, albedo_luma@full/L2=30.694529dB; visual seam ratio 0.216133018158 >= 0.0001278568003835704 |
| XD5/ke_rubble_stone_a | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.48083dB, albedo_luma@full/L2=30.39011dB; visual seam ratio 0.000149565548 >= 0.0001278568003835704 |
| XD5/ke_rubble_stone_b | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.978049dB, albedo_luma@full/L2=29.819684dB; visual exposure 2.762431 > 2; clamp 58.718681%; visual seam ratio 0.002843981412 >= 0.0001278568003835704 |
| XD5/kerb_concrete_a | encoded candidate | visual seam ratio 0.001655936918 >= 0.0001278568003835704 |
| XD5/kerb_concrete_b | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=31.412272dB; visual seam ratio 0.002142923819 >= 0.0001278568003835704 |
| XD5/kerb_granite_a | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.833751dB, albedo_luma@full/L2=30.343451dB |
| XD5/kerb_granite_b | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.907962dB, albedo_luma@full/L2=30.832444dB; visual seam ratio 0.000279579841 >= 0.0001278568003835704 |
| XD5/kerb_gutter | encoded candidate | visual seam ratio 0.069025061524 >= 0.0001278568003835704 |
| XD5/mask_dirt_edge | đã vắng: quality_reject | quality_reject: mask_luma@full/L2=31.593898dB |
| XD5/mask_drip_edge | đã vắng: quality_reject | quality_reject: mask_luma@lite/L2=32.33749dB |
| XD5/mask_grunge1 | đã vắng: quality_reject | quality_reject: mask_luma@full/L2=32.940655dB |
| XD5/mask_grunge2 | đã vắng: quality_reject | quality_reject: mask_luma@full/L0=33.971361dB, mask_luma@full/L2=31.820953dB |
| XD5/mask_puddle_big | đã vắng: quality_reject | quality_reject: mask_luma@lite/L2=31.424197dB |
| XD5/mask_puddle_cluster | đã vắng: quality_reject | quality_reject: mask_luma@lite/L2=31.809628dB |
| XD5/mask_puddle_crack | đã vắng: quality_reject | quality_reject: mask_luma@full/L2=33.79954dB |
| XD5/mask_puddle_edge | encoded candidate | RGBA45: min 41.438237dB, 3 FAIL |
| XD5/mask_puddle_long | đã vắng: quality_reject | quality_reject: mask_luma@lite/L2=31.263487dB |
| XD5/mask_puddle_market | đã vắng: quality_reject | quality_reject: mask_luma@full/L2=31.541995dB |
| XD5/mask_puddle_pothole | đã vắng: quality_reject | quality_reject: mask_luma@lite/L2=33.032802dB |
| XD5/mask_puddle_ruts | đã vắng: quality_reject | quality_reject: mask_luma@lite/L2=32.13306dB |
| XD5/mask_puddle_sheet | đã vắng: quality_reject | quality_reject: mask_luma@full/L2=29.535896dB |
| XD5/mask_puddle_splotch | đã vắng: quality_reject | quality_reject: mask_luma@full/L2=30.156838dB |
| XD5/mask_wet_streak | đã vắng: quality_reject | quality_reject: mask_luma@full/L2=33.380609dB |
| XD5/metal_container_blue_a | encoded candidate | visual seam ratio 0.000245668425 >= 0.0001278568003835704 |
| XD5/metal_container_blue_b | encoded candidate | visual seam ratio 0.000803460491 >= 0.0001278568003835704 |
| XD5/metal_container_green | encoded candidate | visual seam ratio 0.001991749865 >= 0.0001278568003835704 |
| XD5/metal_container_red_a | encoded candidate | visual seam ratio 0.000682064312 >= 0.0001278568003835704 |
| XD5/metal_container_red_b | encoded candidate | visual flagged: Visible horizontal seam in the tiling preview. A dark smeared line with dark blotches and a blurred or mirrored band sits at the tile boundary, so it would repeat as a line across container walls.; visual seam ratio 0.000902197439 >= 0.0001278568003835704 |
| XD5/metal_corten | encoded candidate | visual seam ratio 0.001523992022 >= 0.0001278568003835704 |
| XD5/metal_diamond_plate_a | encoded candidate | visual exposure 3.368718 > 2; clamp 18.05799%; visual seam ratio 0.002551900967 >= 0.0001278568003835704 |
| XD5/metal_diamond_plate_b | encoded candidate | RGBA45: min 40.932261dB, 5 FAIL; visual exposure 3.385046 > 2; clamp 30.585933%; visual seam ratio 0.000416494433 >= 0.0001278568003835704 |
| XD5/metal_galvanised_a | encoded candidate | visual seam ratio 0.001587399472 >= 0.0001278568003835704 |
| XD5/metal_galvanised_b | encoded candidate | visual seam ratio 0.000509524331 >= 0.0001278568003835704 |
| XD5/metal_mesh_fence | encoded candidate | visual exposure 10.41943 > 2; clamp 98.96183% |
| XD5/metal_painted_green_a | encoded candidate | visual seam ratio 0.000549713481 >= 0.0001278568003835704 |
| XD5/metal_painted_green_b | encoded candidate | visual seam ratio 0.000930690847 >= 0.0001278568003835704 |
| XD5/metal_painted_grey | encoded candidate | visual seam ratio 0.000171171304 >= 0.0001278568003835704 |
| XD5/metal_rust_heavy | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=31.747519dB; visual seam ratio 0.000461511308 >= 0.0001278568003835704 |
| XD5/metal_rust_light | encoded candidate | visual seam ratio 0.028145539721 >= 0.0001278568003835704 |
| XD5/metal_ship_hull | encoded candidate | visual seam ratio 0.001581969351 >= 0.0001278568003835704 |
| XD5/metal_stainless_brushed | encoded candidate | visual seam ratio 0.000128214871 >= 0.0001278568003835704 |
| XD5/paver_brick_herringbone_a | encoded candidate | visual seam ratio 0.021928983277 >= 0.0001278568003835704 |
| XD5/paver_brick_herringbone_b | encoded candidate | visual seam ratio 0.161566003718 >= 0.0001278568003835704 |
| XD5/paver_cement_tile_old | encoded candidate | visual seam ratio 0.076014197174 >= 0.0001278568003835704 |
| XD5/paver_granite_slab_a | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.847854dB; visual seam ratio 0.057960906922 >= 0.0001278568003835704 |
| XD5/paver_granite_slab_b | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.271805dB; visual seam ratio 0.003764146661 >= 0.0001278568003835704 |
| XD5/paver_grass_block | encoded candidate | visual flagged: Visible seam in the tiling preview. The horizontal tile boundary shows a washed-out, ghosted row of cross-faded grass cells (double-image, desaturated) that repeats across the full width, so it reads as a stripe every tile. The regular lattice pattern makes the seam blend obvious. No vertical seam.; visual seam ratio 0.027200209297 >= 0.0001278568003835704 |
| XD5/paver_hex_grey_a | encoded candidate | visual seam ratio 0.033661603843 >= 0.0001278568003835704 |
| XD5/paver_hex_grey_b | encoded candidate | visual seam ratio 0.05558587969 >= 0.0001278568003835704 |
| XD5/paver_interlock_zigzag_a | encoded candidate | visual flagged: The seam-fix leaves a wide blurred, washed-out vertical band at the tile edges. Red and grey pavers smear into a haze at the left and right edge of the albedo and at the repeat boundary in the tiling preview. This is the most obvious seam of the batch (final seam ratio 0.041).; visual seam ratio 0.041287621977 >= 0.0001278568003835704 |
| XD5/paver_interlock_zigzag_b | encoded candidate | visual seam ratio 0.108786375414 >= 0.0001278568003835704 |
| XD5/paver_square_40_pattern_a | encoded candidate | visual seam ratio 0.070907832747 >= 0.0001278568003835704 |
| XD5/paver_square_40_pattern_b | encoded candidate | visual seam ratio 0.056011525252 >= 0.0001278568003835704 |
| XD5/paver_tactile_yellow | encoded candidate | visual seam ratio 0.017421699619 >= 0.0001278568003835704 |
| XD5/paver_terrazzo_tile_a | encoded candidate | visual seam ratio 0.020304119083 >= 0.0001278568003835704 |
| XD5/paver_terrazzo_tile_b | đã vắng: quality_reject | quality_reject: albedo_luma@full/L2=31.994376dB; visual seam ratio 0.081239291536 >= 0.0001278568003835704 |
| XD5/road_asphalt_a | encoded candidate | visual seam ratio 0.047609604031 >= 0.0001278568003835704 |
| XD5/road_asphalt_b | encoded candidate | visual seam ratio 0.059069804109 >= 0.0001278568003835704 |
| XD5/road_asphalt_cracked | encoded candidate | visual seam ratio 0.006099118803 >= 0.0001278568003835704 |
| XD5/road_asphalt_dusty | encoded candidate | visual seam ratio 0.098263478819 >= 0.0001278568003835704 |
| XD5/road_asphalt_patched_a | encoded candidate | visual seam ratio 0.188415084444 >= 0.0001278568003835704 |
| XD5/road_asphalt_patched_b | encoded candidate | visual seam ratio 0.285518929085 >= 0.0001278568003835704 |
| XD5/road_concrete_alley_a | encoded candidate | visual seam ratio 0.055555020738 >= 0.0001278568003835704 |
| XD5/road_concrete_alley_b | encoded candidate | visual seam ratio 0.183010486656 >= 0.0001278568003835704 |
| XD5/road_concrete_slab_a | encoded candidate | visual seam ratio 0.02809426522 >= 0.0001278568003835704 |
| XD5/road_concrete_slab_b | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=31.982407dB; visual seam ratio 0.106145535127 >= 0.0001278568003835704 |
| XD5/road_setts_granite_a | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.763649dB, albedo_luma@full/L2=30.646687dB; visual seam ratio 0.027261336503 >= 0.0001278568003835704 |
| XD5/road_setts_granite_b | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.368073dB, albedo_luma@full/L2=29.162966dB; visual exposure 2.375384 > 2; clamp 51.067567%; visual seam ratio 0.13592021824 >= 0.0001278568003835704 |
| XD5/roof_clay_flat_a | encoded candidate | visual seam ratio 0.000354712774 >= 0.0001278568003835704 |
| XD5/roof_clay_flat_b | encoded candidate | visual seam ratio 0.000328236626 >= 0.0001278568003835704 |
| XD5/roof_clay_interlock_a | encoded candidate | visual seam ratio 0.002079182786 >= 0.0001278568003835704 |
| XD5/roof_clay_interlock_b | encoded candidate | visual seam ratio 0.001704519856 >= 0.0001278568003835704 |
| XD5/roof_clay_ridge_mossy | encoded candidate | visual seam ratio 0.000266892088 >= 0.0001278568003835704 |
| XD5/roof_concrete_tile_grey_a | encoded candidate | visual seam ratio 0.000829433041 >= 0.0001278568003835704 |
| XD5/roof_concrete_tile_grey_b | encoded candidate | visual seam ratio 0.003133370949 >= 0.0001278568003835704 |
| XD5/roof_fibrocement_a | encoded candidate | visual seam ratio 0.007338678526 >= 0.0001278568003835704 |
| XD5/roof_fibrocement_b | encoded candidate | visual exposure 2.03841 > 2; clamp 52.426267%; visual seam ratio 0.001985266531 >= 0.0001278568003835704 |
| XD5/roof_flat_coating_green | encoded candidate | visual seam ratio 0.000218246716 >= 0.0001278568003835704 |
| XD5/roof_flat_concrete_a | encoded candidate | visual seam ratio 0.000465599948 >= 0.0001278568003835704 |
| XD5/roof_flat_concrete_b | encoded candidate | visual seam ratio 0.001111204778 >= 0.0001278568003835704 |
| XD5/roof_flat_tiled_a | encoded candidate | visual seam ratio 0.001662117016 >= 0.0001278568003835704 |
| XD5/roof_flat_tiled_b | encoded candidate | visual seam ratio 0.000736840653 >= 0.0001278568003835704 |
| XD5/roof_glazed_green_a | encoded candidate | visual seam ratio 0.000174925003 >= 0.0001278568003835704 |
| XD5/roof_glazed_green_b | encoded candidate | visual seam ratio 0.000204176812 >= 0.0001278568003835704 |
| XD5/roof_glazed_yellow | encoded candidate | visual seam ratio 0.000218802421 >= 0.0001278568003835704 |
| XD5/roof_tole_blue_a | encoded candidate | visual seam ratio 0.000804395111 >= 0.0001278568003835704 |
| XD5/roof_tole_blue_b | encoded candidate | visual seam ratio 0.000344218374 >= 0.0001278568003835704 |
| XD5/roof_tole_galv_a | encoded candidate | visual seam ratio 0.049974834116 >= 0.0001278568003835704 |
| XD5/roof_tole_patchwork | encoded candidate | visual exposure 2.248379 > 2; clamp 30.962944%; visual seam ratio 0.002328410187 >= 0.0001278568003835704 |
| XD5/roof_tole_red_a | encoded candidate | visual exposure 3.784532 > 2; clamp 15.370846%; visual seam ratio 0.004655828445 >= 0.0001278568003835704 |
| XD5/roof_tole_red_b | encoded candidate | visual exposure 3.044887 > 2; clamp 13.232946%; visual seam ratio 0.001313197848 >= 0.0001278568003835704 |
| XD5/roof_tole_rusty_a | encoded candidate | RGBA45: min 44.427226dB, 3 FAIL; visual flagged: Colour shift vs reference panel: albedo is heavily brightened (exposure x2.73, about 38% of pixels clamped). Dark brown rust reads as bright light orange with blown highlights. Hue and saturation are preserved, so this looks like an exposure-target overshoot rather than an encoder fault.; visual exposure 2.731242 > 2; clamp 37.562943%; visual seam ratio 0.011658484213 >= 0.0001278568003835704 |
| XD5/roof_tole_rusty_b | encoded candidate | RGBA45: min 44.384138dB, 3 FAIL; visual flagged: Colour shift vs reference panel: albedo is heavily brightened (exposure x3.18, about 51% of pixels clamped). Dark brown rust becomes vivid light orange with blown highlights and flattened shading. Hue and saturation are preserved, so this looks like an exposure-target overshoot rather than an encoder fault.; visual exposure 3.177724 > 2; clamp 50.749111%; visual seam ratio 0.001687287501 >= 0.0001278568003835704 |
| XD5/soil_beach_sand | encoded candidate | visual seam ratio 0.033622449973 >= 0.0001278568003835704 |
| XD5/soil_dry | encoded candidate | visual seam ratio 0.130032854752 >= 0.0001278568003835704 |
| XD5/soil_garden | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=31.989631dB; visual exposure 2.162305 > 2; clamp 54.856467%; visual seam ratio 0.210263445216 >= 0.0001278568003835704 |
| XD5/soil_path | encoded candidate | visual seam ratio 0.039398883897 >= 0.0001278568003835704 |
| XD5/soil_sand | encoded candidate | visual seam ratio 0.059748125236 >= 0.0001278568003835704 |
| XD5/soil_wet | encoded candidate | visual seam ratio 0.103580552346 >= 0.0001278568003835704 |
| XD5/trim_civic | encoded candidate | RGBA45: min 42.151761dB, 2 FAIL; visual exposure 2.872625 > 2; clamp 78.508759%; visual seam ratio 0.000155231228 >= 0.0001278568003835704 |
| XD5/trim_collective | đã vắng: quality_reject | quality_reject: coverage@lite/L0=1.18494%; visual exposure 5.520008 > 2; clamp 86.889243% |
| XD5/trim_french_cornice | encoded candidate | visual exposure 2.052527 > 2; clamp 61.621451% |
| XD5/trim_highrise | encoded candidate | visual exposure 3.534332 > 2; clamp 84.865189%; visual seam ratio 0.000163982846 >= 0.0001278568003835704 |
| XD5/trim_shopfront | encoded candidate | visual exposure 3.328112 > 2; clamp 76.330519%; visual seam ratio 0.000559028366 >= 0.0001278568003835704 |
| XD5/trim_temple | encoded candidate | RGBA45: min 43.199158dB, 3 FAIL; visual exposure 5.391678 > 2; clamp 79.889417% |
| XD5/trim_tube_house | encoded candidate | RGBA45: min 43.985523dB, 2 FAIL; visual exposure 3.170668 > 2; clamp 77.584958%; visual seam ratio 0.00013745838 >= 0.0001278568003835704 |
| XD5/trim_warehouse | encoded candidate | RGBA45: min 43.010981dB, 3 FAIL; visual exposure 5.65505 > 2; clamp 75.222468% |
| XD5/wall_acp_silver | encoded candidate | visual seam ratio 0.002352411761 >= 0.0001278568003835704 |
| XD5/wall_acp_white | encoded candidate | visual seam ratio 0.004694702676 >= 0.0001278568003835704 |
| XD5/wall_brick_french_old | encoded candidate | visual seam ratio 0.000273895537 >= 0.0001278568003835704 |
| XD5/wall_brick_hollow_a | encoded candidate | visual seam ratio 0.000242342961 >= 0.0001278568003835704 |
| XD5/wall_brick_hollow_b | encoded candidate | visual seam ratio 0.000244966282 >= 0.0001278568003835704 |
| XD5/wall_brick_painted | encoded candidate | visual seam ratio 0.001231604614 >= 0.0001278568003835704 |
| XD5/wall_brick_red_a | encoded candidate | visual seam ratio 0.001526482527 >= 0.0001278568003835704 |
| XD5/wall_brick_red_b | encoded candidate | visual seam ratio 0.000351864549 >= 0.0001278568003835704 |
| XD5/wall_brick_render_loss | encoded candidate | visual seam ratio 0.001934168368 >= 0.0001278568003835704 |
| XD5/wall_concrete_board_a | encoded candidate | visual seam ratio 0.000273069927 >= 0.0001278568003835704 |
| XD5/wall_concrete_panel_a | encoded candidate | visual seam ratio 0.000213130702 >= 0.0001278568003835704 |
| XD5/wall_concrete_panel_b | encoded candidate | visual seam ratio 0.000609895032 >= 0.0001278568003835704 |
| XD5/wall_concrete_smooth_a | encoded candidate | visual seam ratio 0.000148205372 >= 0.0001278568003835704 |
| XD5/wall_concrete_smooth_b | encoded candidate | visual seam ratio 0.000501440042 >= 0.0001278568003835704 |
| XD5/wall_granite_cladding_a | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=29.782219dB, albedo_luma@full/L2=30.221973dB; visual seam ratio 0.001454579782 >= 0.0001278568003835704 |
| XD5/wall_granite_cladding_b | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.466194dB; visual seam ratio 0.001906355552 >= 0.0001278568003835704 |
| XD5/wall_plaster_cream_b | encoded candidate | visual seam ratio 0.000384838214 >= 0.0001278568003835704 |
| XD5/wall_plaster_grey_b | encoded candidate | visual seam ratio 0.002438455786 >= 0.0001278568003835704 |
| XD5/wall_plaster_lavender_a | encoded candidate | visual seam ratio 0.000129565922 >= 0.0001278568003835704 |
| XD5/wall_plaster_lavender_b | encoded candidate | visual seam ratio 0.001294687499 >= 0.0001278568003835704 |
| XD5/wall_plaster_mint_b | encoded candidate | visual seam ratio 0.002228751081 >= 0.0001278568003835704 |
| XD5/wall_plaster_pink_a | encoded candidate | visual seam ratio 0.000208389506 >= 0.0001278568003835704 |
| XD5/wall_plaster_pink_b | encoded candidate | visual seam ratio 0.004754223574 >= 0.0001278568003835704 |
| XD5/wall_plaster_rough_a | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=31.60057dB |
| XD5/wall_plaster_rough_b | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=31.063053dB; visual seam ratio 0.001227758934 >= 0.0001278568003835704 |
| XD5/wall_plaster_terracotta_b | encoded candidate | visual seam ratio 0.000399821808 >= 0.0001278568003835704 |
| XD5/wall_plaster_twotone | encoded candidate | visual seam ratio 0.000154658822 >= 0.0001278568003835704 |
| XD5/wall_plaster_white_b | encoded candidate | visual seam ratio 0.000249831357 >= 0.0001278568003835704 |
| XD5/wall_plaster_white_c | encoded candidate | visual seam ratio 0.000454027071 >= 0.0001278568003835704 |
| XD5/wall_plaster_white_d | encoded candidate | visual seam ratio 0.000224208803 >= 0.0001278568003835704 |
| XD5/wall_plaster_yellow_a | encoded candidate | visual seam ratio 0.000915781071 >= 0.0001278568003835704 |
| XD5/wall_plaster_yellow_b | encoded candidate | visual seam ratio 0.000317519888 >= 0.0001278568003835704 |
| XD5/wall_polycarb | encoded candidate | visual seam ratio 0.000827908335 >= 0.0001278568003835704 |
| XD5/wall_render_grey_a | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.80554dB; visual seam ratio 0.002501375682 >= 0.0001278568003835704 |
| XD5/wall_render_grey_b | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=31.871744dB; visual seam ratio 0.000414515613 >= 0.0001278568003835704 |
| XD5/wall_stucco_cream_b | encoded candidate | visual seam ratio 0.000301361692 >= 0.0001278568003835704 |
| XD5/wall_stucco_ochre_a | encoded candidate | visual seam ratio 0.000182063029 >= 0.0001278568003835704 |
| XD5/wall_stucco_ochre_b | encoded candidate | visual seam ratio 0.010477164832 >= 0.0001278568003835704 |
| XD5/wall_stucco_ochre_rustic_a | encoded candidate | visual seam ratio 0.000204147111 >= 0.0001278568003835704 |
| XD5/wall_stucco_ochre_rustic_b | encoded candidate | visual seam ratio 0.000293177577 >= 0.0001278568003835704 |
| XD5/wall_stucco_peeling | encoded candidate | visual seam ratio 0.000572012189 >= 0.0001278568003835704 |
| XD5/wall_stucco_salmon_b | encoded candidate | visual seam ratio 0.001504555861 >= 0.0001278568003835704 |
| XD5/wall_terrazzo_wall | encoded candidate | visual seam ratio 0.00084881867 >= 0.0001278568003835704 |
| XD5/wall_tile_beige_large_b | encoded candidate | visual seam ratio 0.000143249949 >= 0.0001278568003835704 |
| XD5/wall_tile_brickslip_red_a | encoded candidate | visual exposure 2.875507 > 2; clamp 7.682443%; visual seam ratio 0.000184370649 >= 0.0001278568003835704 |
| XD5/wall_tile_brickslip_red_b | encoded candidate | visual exposure 3.34291 > 2; clamp 11.219025%; visual seam ratio 0.000534168433 >= 0.0001278568003835704 |
| XD5/wall_tile_mosaic_blue_a | encoded candidate | visual seam ratio 0.002954694682 >= 0.0001278568003835704 |
| XD5/wall_tile_mosaic_blue_b | encoded candidate | visual seam ratio 0.000902012752 >= 0.0001278568003835704 |
| XD5/wall_tile_pink_square_b | encoded candidate | visual seam ratio 0.000175486187 >= 0.0001278568003835704 |
| XD5/wall_tile_stonelook_grey | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.624114dB; visual seam ratio 0.046799339392 >= 0.0001278568003835704 |
| XD5/wall_tonclad_blue_a | encoded candidate | visual seam ratio 0.000213585568 >= 0.0001278568003835704 |
| XD5/wall_tonclad_blue_b | encoded candidate | visual exposure 2.113358 > 2; clamp 6.692386%; visual seam ratio 0.002331854947 >= 0.0001278568003835704 |
| XD5/wall_tonclad_grey_a | encoded candidate | visual seam ratio 0.001040175101 >= 0.0001278568003835704 |
| XD5/wall_tonclad_grey_b | encoded candidate | visual seam ratio 0.000388627389 >= 0.0001278568003835704 |
| XD5/wall_ventblock_circle | encoded candidate | RGBA45: min 43.681541dB, 1 FAIL |
| XD5/wall_ventblock_flower_a | encoded candidate | visual seam ratio 0.0103250069 >= 0.0001278568003835704 |
| XD5/wall_ventblock_flower_b | encoded candidate | visual seam ratio 0.000182410276 >= 0.0001278568003835704 |
| XD5/wall_washedstone_grey_a | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=31.752672dB, albedo_luma@full/L2=31.201376dB; visual seam ratio 0.005346380436 >= 0.0001278568003835704 |
| XD5/wall_washedstone_grey_b | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.79822dB, albedo_luma@full/L2=31.033529dB; visual seam ratio 0.001576491585 >= 0.0001278568003835704 |
| XD5/wall_washedstone_pink_b | đã vắng: quality_reject | quality_reject: albedo_luma@full/L0=30.115059dB, albedo_luma@full/L2=30.577088dB; visual seam ratio 0.000377206598 >= 0.0001278568003835704 |
| XD5/wall_wood_planks_a | encoded candidate | visual seam ratio 0.000268651339 >= 0.0001278568003835704 |
| XD5/wall_wood_planks_b | encoded candidate | visual seam ratio 0.000277730284 >= 0.0001278568003835704 |

### Hero hoãn theo owner B (15)

- xd2-f789/gfx_xd2_civ_render_cream_paint: DEFERRED_RESIDENCY_BUDGET, không xuất; không phải approval encode.
- xd2-f789/gfx_xd2_civ_render_mint_paint: DEFERRED_RESIDENCY_BUDGET, không xuất; không phải approval encode.
- xd2-f789/gfx_xd2_civ_render_paleblue_paint: DEFERRED_RESIDENCY_BUDGET, không xuất; không phải approval encode.
- xd2-f789/gfx_xd2_civ_stucco_ochre_fr: DEFERRED_RESIDENCY_BUDGET, không xuất; không phải approval encode.
- xd2-f789/gfx_xd2_civ_stucco_ochre_fr_aged: DEFERRED_RESIDENCY_BUDGET, không xuất; không phải approval encode.
- xd2-f789/gfx_xd2_civ_trim_colonial: DEFERRED_RESIDENCY_BUDGET, không xuất; không phải approval encode.
- xd2-f789/gfx_xd2_civ_trim_contemporary: DEFERRED_RESIDENCY_BUDGET, không xuất; không phải approval encode.
- xd2-f789/gfx_xd2_civ_trim_socialist: DEFERRED_RESIDENCY_BUDGET, không xuất; không phải approval encode.
- xd2-f789/gfx_xd2_mkt_trim_hall: DEFERRED_RESIDENCY_BUDGET, không xuất; không phải approval encode.
- xd2-f789/gfx_xd2_mkt_trim_shed: DEFERRED_RESIDENCY_BUDGET, không xuất; không phải approval encode.
- xd2-f789/gfx_xd2_tmp_limewash_white_aged: DEFERRED_RESIDENCY_BUDGET, không xuất; không phải approval encode.
- xd2-f789/gfx_xd2_tmp_limewash_yellow: DEFERRED_RESIDENCY_BUDGET, không xuất; không phải approval encode.
- xd2-f789/gfx_xd2_tmp_trim_gate: DEFERRED_RESIDENCY_BUDGET, không xuất; không phải approval encode.
- xd2-f789/gfx_xd2_tmp_trim_roof: DEFERRED_RESIDENCY_BUDGET, không xuất; không phải approval encode.
- xd2-f789/gfx_xd2_tmp_trim_wood: DEFERRED_RESIDENCY_BUDGET, không xuất; không phải approval encode.

### Visual refusal có sẵn (5)

- xd2-f789/gfx_xd2_civ_acp_panel_silver: VISUAL_CHECK_FAIL từ record gốc; không xuất.
- xd2-f789/gfx_xd2_civ_brick_red_paver_yard: VISUAL_CHECK_FAIL từ record gốc; không xuất.
- xd2-f789/gfx_xd2_civ_cement_tile_pattern: VISUAL_CHECK_FAIL từ record gốc; không xuất.
- xd2-f789/gfx_xd2_civ_washed_stone_beige: VISUAL_CHECK_FAIL từ record gốc; không xuất.
- xd2-f789/gfx_xd2_mkt_concrete_floor_stained: VISUAL_CHECK_FAIL từ record gốc; không xuất.

88 exclusion thường của canonical plan là ảnh look/reference/raw/rejected không đủ điều kiện texture; giữ nguyên, không chuyển thành row xuất. Không thay năm refusal hay 15 deferral để lấp pool.

## Tái lập và bàn giao

Các script/log/JSON đều ở output directory; nguồn gfx read-only. Lệnh dài có timeout. Chrome chỉ qua gpulock, từng context đóng trong finally. Cache QA đọc đúng pinned Git blob, không fallback FULL sang LITE và không hydrate binary vào code checkout. Ba lượt default đầu được lưu riêng trong `default-identity-first/`: QA server từng gán nhầm lỗi nội bộ cho CSS rỗng (HTTP vẫn 200); đã sửa xử lý file 0 byte và chạy lại probe đầy đủ. Cặp tour không có lỗi response/JS từ CSS này và PNG raw giữ nguyên.

```sh
timeout 180s node C:/Users/Admin/hp-world-work/jobs-out/X0ePUB/derive_subset.mjs
timeout 180s node --import ./tests/net/register.mjs C:/Users/Admin/hp-world-work/jobs-out/X0ePUB/budget_probe.mjs
timeout 180s node tools/check_assets.mjs
timeout 1200s node tools/qa/gpulock.mjs run -- node C:/Users/Admin/hp-world-work/jobs-out/X0ePUB/capture.mjs --mode after --tier T3 --pin 50c4ff4912ca9628497000cc06d615891e62acff
# T1 tương tự; before dùng --mode before và pin 7e488f9fb56ce25704c1598d50683d8f0e1cac23.
timeout 780s node tools/qa/gpulock.mjs run -- node C:/Users/Admin/hp-world-work/jobs-out/X0ePUB/default-identity.mjs
```

NODE_PATH dùng `X0eP/server/node_modules` và `X0eP/tools/qa/node_modules`; PW_PATH trỏ `X0eP/tools/qa/node_modules/playwright-core/index.mjs`. Log `*.result.json` ghi timeout/command/exit của check assets, waterbfs, tests; tour manifests ghi URL/tier/GPU/camera/error và image hashes.

**XB3 follow-up bắt buộc để đạt mục tiêu:** fallback từng row/layer trong pool tương thích, tái kiểm residency/capacity và tour các pose này. Không được nới source/RGBA45/visual gate hoặc đưa lại row fail.

**REL2/XB11 làm riêng theo pipeline bước 4:** thêm Pages row `lib/jsm/libs/basis/*.wasm`, row runtime `content/gfx/textures.json`, handling paired `assets/gfx/**` + `assets_lite/gfx/**` trong `tools/build_pages.mjs` và Pages manifest; kèm licence runtime liền kề theo policy owner. JS đã được glob hiện có bao phủ; không xuất `tools/vendor/**`. Release tooling và service worker không đổi trong job này; không build/deploy/release/push.

STATUS: NO-GO: runtime XB3 trả toàn pool về màu token khi thiếu row; texture mới chưa áp dụng trong golden scenes; suite còn 27 lỗi nền


## Fix round F

Ngày 07/11/2026, X0ePUBF; base được giao `rv/X0ePUB` / `fix/X0ePUB` `934292f6`, đóng gói trong hộp thành `116ff19`. SHA-256 `library.js` nền: `fca2b6ef62164948ae2953bb04831d43292eda367a4065d112a8ab413e042b9b`. Phần báo cáo X0ePUB và trạng thái NO-GO lịch sử ở trên giữ nguyên. Vòng F hoàn tất sửa code, kiểm thử Node và mô hình bộ nhớ; tour GPU cùng kiểm kho thuộc bước host sau merge.

### Thay đổi và hợp đồng

Chỉ đổi `js/gfx/materials/library.js`, thêm đúng `tests/gfx_x0epubf_fallback.test.mjs`, nối báo cáo này và ghi chú `KNOWLEDGE.md`. Không cần sửa `pool.js`. Giữ nguyên catalogue, 165 row / 470 file, `textures.json` (SHA-256 `8bbb8e013d9255f7c796a26c29129540b6a8488c0697af8f4d0dc4496cd5aef7`), `ASSETS_SHA`, residency, `capacityFor`, mip skip, budget owner, gate RGBA45/visual/seam và storage commit `50c4ff49`. Không tạo lại subset, không phục hồi row bị loại, không push/release/network.

`pair.fallback` chỉ bật khi không có manifest hoặc không còn row nào có đủ map/file của variant đang chọn. `publishedRows` kiểm cả manifest row, map bắt buộc (gồm NRAO khi cần) và file được công bố; `tokenRows` là phần còn thiếu trong pool live. Pool capacity >0 có ít nhất một row hợp lệ giữ array nén đúng format/kích thước/mip/capacity cũ. Mask vẫn khởi tạo lazy.

Chọn đường **bảng layer `noTex` đã có**, dùng chính layer đã acquire: không thêm table column, không đổi pool key và không gọi `tokenFill` cho albedo/NRAO/decal trong array nén. Row thiếu lấy typ/PBR/wet từ token, normal trung tính, AO=1, alpha=1; metal-mask chuyển sang metalness token vì không lấy alpha từ texture. Cut/decal vẫn dùng đúng program/state tương ứng. Không có KTX2 load cho row thiếu, kể cả thiếu riêng map NRAO hoặc file không nằm trong manifest.files.

Ô noTex hiện hữu nhận giá trị 2 cho row token này, còn flat glass/metal ở `capacity+i` vẫn nhận 1. Shader chuyển tint ratio → màu linear tuyệt đối khi noTex>1.5, sau khi đọc bảng và feed BatchedMesh, trước `vertex_end` extensions. Hook dùng anchor Three `#include <fog_vertex>` đã được static audit kiểm; mọi material của cùng thư viện có manifest nhận cùng đoạn shader. Cách này giữ nguyên `gfxTint` của worker XB2/XB9, `prepare`, `setInstance` và `batchParams`, tránh sửa buffer sau khi r186 đã upload. Không đổi tên uniform, định nghĩa state, custom program key hay số program. Thư viện runtime là singleton theo profile như trước; manifest được cố định trong lifetime.

Một lease albedo/decal có cả row publish và token cùng pool/program được chấp nhận: `place()` và `lease.slots` trả cùng `poolKey/kind`, layer riêng nằm trong capacity; mesh/batch dùng chung material, bảng chọn nhánh theo layer. `setInstance()` tiếp tục từ chối mesh sai pool/program. Đây là lựa chọn ít xâm lấn hơn remap row sang flatPair (làm lệch grouping của worker) hoặc thêm sampler/program/storage màu riêng.

Mask không có layer table/noTex nên pool mask trộn có thêm array token **4×4 RGBA8**, depth bằng capacity đã có và dùng đúng chỉ số slot của allocator chính; không mở rộng số lease/slot. `maskArray()` trả array theo route của các lease đang giữ. Một lease trộn mask publish/token, hoặc lease mới trái route với lease mask còn sống cùng pool, bị từ chối trước I/O với `Mask leases must use one acquired array`; mọi reference mới rollback. Consumer phải release route cũ rồi acquire route mới và lấy lại `maskArray()`. Điều này giữ một array cho mỗi pool trong API cũ, không âm thầm bind sai array cho mesh. Array phụ được dispose cùng pool, và `stats()` cộng đủ texture/CPU/HUD bytes (không cộng đôi capacity). Subset thật cần 1.280 byte token mask ở mỗi tier/caps, đã nằm trong phần fallback storage mà hợp đồng budget dự phòng.

Lỗi **residency mismatch thật** vẫn gọi `replaceWithTokenPool` cho toàn pool: hủy upload đang chờ, đổi color/NRAO sang token storage, bỏ array mask phụ, clear tokenRows, khôi phục layer params ban đầu và cập nhật uniform. Refcount/LRU/layer/table/lease vẫn giữ; tint ratio trong geometry không phải sửa lại. Pool hoàn toàn chưa publish và manifest absent/null/404 giữ đường all-token cũ. `gfx2` off không gọi material inputs/renderer/network.

### Kiểm thử trong hộp

Chạy với Node `v24.21.0`, loader vendored Three `--import ./tests/net/register.mjs`, tuần tự, có timeout. Không cài dependency. Evidence ở `/work/evidence/x0epubf/`.

| Bộ kiểm | Base | Cuối |
|---|---:|---:|
| `gfx_xb3_*.test.mjs`, `gfx_xb2b_materials.test.mjs`, `gfx_ktx2*.test.mjs` | 52 pass / 0 fail / 0 skip | 52 pass / 0 fail / 0 skip |
| `gfx_x0epubf_fallback.test.mjs` | 2 ca identity/off chạy đối chứng | 10 pass / 0 fail / 0 skip |
| Tổng suite cuối | — | **62 pass / 0 fail / 0 skip**, exit 0 |

10 ca mới gồm: mixed pool tải/upload đúng row publish và dùng chung program; pool hoàn toàn token; absent/null/404 identity; không ghi array nén khi acquire token; mock renderer/pool từ chối compressed `fill`; mask token/publish và rollback route trộn; thiếu map/file; tint worker/instance/batch + flat; residency mismatch pool-wide; gfx2 absent/0 inert. Test identity chụp byte texture/table/attributes, format/filter/wrap/version/layer updates, uniforms, shader, program keys, material state, stats và release ở cả 5 tier × desktop/phone. Snapshot được lấy từ **library base nguyên byte** bằng loader ngoài repo, SHA-256 tổng `d81f890cdf8e8e6c669486baeb2df9f05c38ee1539c2f0bab06631844cd729d0`; candidate trùng. Đây là chứng minh Node về dữ liệu/state gửi GPU, không phải phép so pixel GPU.

Danh sách lỗi nền tái hiện trong lệnh bắt buộc của hộp: **rỗng**. Lỗi host `gfx_ktx2` CRLF `113005≠112986` được task ghi nhận là có sẵn, không tái hiện trên checkout LF này; không sửa fixture/vendor để né lỗi. 27 lỗi của suite host rộng hơn trong phần X0ePUB cũ vẫn là lịch sử, không suy từ 52 test này rằng chúng đã được sửa. Lượt đầu thiếu loader không resolve được `three`; log giữ tại `base_gfx_tests.tap`, không dùng làm đối chứng. Một candidate từng trượt static audit do target nội bộ GLSL; đã thay bằng anchor Three thật, không nới audit. Log đó giữ tại `candidate_static_failure.log`.

```sh
# Base đã chạy trước sửa library:
timeout 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb3_*.test.mjs tests/gfx_xb2b_materials.test.mjs tests/gfx_ktx2*.test.mjs
# Candidate cuối:
timeout 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb3_*.test.mjs tests/gfx_xb2b_materials.test.mjs tests/gfx_ktx2*.test.mjs tests/gfx_x0epubf_fallback.test.mjs
# Identity/off trên library base, không thay working tree:
timeout 120s node --import ./tests/net/register.mjs --import /work/evidence/x0epubf/base_register.mjs --test --test-concurrency=1 --test-name-pattern='absent/null/404|gfx2 off' tests/gfx_x0epubf_fallback.test.mjs
```

`tests_comparison.json` đối chiếu đủ 52 tên, 0 đổi trạng thái/0 thiếu; `base_gfx_tests_registered.tap`, `base_identity.log` và `final_gfx_tests.log` lưu raw. Suite cuối ~30,25 s, peak child RSS 265.228 KiB; budget ~0.40 s, peak RSS 122888 KiB. Peak cgroup cả hộp (bao gồm tmpfs, không phải chỉ RSS) lúc chốt 1.313.185.792 byte, dưới 4 GB. Các lệnh đo đều có timeout; evidence tổng khoảng 2,2 MB, dưới 60 MB.

### Budget trước → sau

Probe và `subset_manifest.json` đã được chép vào evidence trước khi chạy, input read-only giữ nguyên. Script SHA-256 `709139982cadb74dfe67c477c0859bf901007cd87053fca30e2a43fdad797f5d` trùng bản được giao:

```sh
timeout 180s node --import ./tests/net/register.mjs /work/evidence/x0epubf/budget_probe.mjs /work/repo
```

Dùng fixed capacities XB3R `used/reduced`, reserve landmark hiện hữu, gọi `maskArray()` để tính cả mask lazy. Capacity trong bảng là tổng slot **pair**, không cộng lại NRAO twin/flat table/mask array phụ. “Reserved” gồm cả pool token; “usable” là capacity của pool có row publish, không phải số row được publish. Resident là allocation mô hình toàn capacity/mip/table, không phải FPS hay bộ nhớ GPU đo tại camera.

| Tier | Caps | usablePools trước → sau | Reserved capacity trước → sau | Usable capacity trước → sau | Resident MiB trước → sau | Owner cap MiB |
|---|---|---:|---:|---:|---:|---:|
| T3 | desktop | 0 → 9 | 253 → 253 | 0 → 245 | 0.051758 → 161.630280 | 384 |
| T3 | phone | 0 → 9 | 253 → 253 | 0 → 245 | 0.051758 → 129.710579 | 384 |
| T2 | desktop | 0 → 8 | 249 → 249 | 0 → 245 | 0.050293 → 105.628815 | 256 |
| T2 | phone | 0 → 8 | 249 → 249 | 0 → 245 | 0.050293 → 87.709114 | 256 |
| T2M | desktop | 0 → 9 | 253 → 253 | 0 → 245 | 0.051758 → 40.442780 | 96 |
| T2M | phone | 0 → 9 | 253 → 253 | 0 → 245 | 0.051758 → 32.460579 | 96 |
| T1 | desktop | 0 → 8 | 233 → 233 | 0 → 229 | 0.047852 → 15.509979 | 48 |
| T1 | phone | 0 → 8 | 233 → 233 | 0 → 229 | 0.047852 → 12.151497 | 48 |
| T0 | desktop | 0 → 2 | 65 → 65 | 0 → 61 | 0.009216 → 3.841599 | 16 |
| T0 | phone | 0 → 2 | 65 → 65 | 0 → 61 | 0.009216 → 1.924156 | 16 |

Cả 10 cấu hình `modelFits=true` và complete-publication upper cũng đạt. T3/T1 `usablePools>0`. Extra mip skip giữ 1 ở T3/T2/T2M/T1, 0 ở T0. Không nâng cap/đổi budget hoặc bỏ thêm row. Raw: `budget_base.log`, `budget_final.log`, `budget_analysis.json`; bảng có assertion và hash code/input: `budget_summary.json`.

Probe được chạy nguyên bản theo yêu cầu: một số mô tả tĩnh (`subsetBehavior`, `basis`) vẫn mô tả cơ chế whole-pool cũ; trường `usableRows` của probe liệt kê **mọi catalogue row trong pool live**, gồm row đang dùng token. Không dùng trường đó để tuyên bố mọi row đều có KTX2. Các số `usablePools`, capacity và bytes ở đây lấy trực tiếp từ library info/stats mới. Batch parameter rows chỉ phát sinh khi tạo BatchedMesh thật; host cần đọc `batchParamBytes` trong tour. Bốn nguồn residency stale (`cards_data.js`, `cards.js`, `lod1.js`, `render_consts.js`) và input ngoài repo thiếu `XB1/types_core.json.gz` giữ nguyên; không nhận đã tái sinh/kiểm lại full-city residency bound.

### Bàn giao host sau merge

1. Chạy **GPU thật** 8 pose C1–C8 ở **T3 và T1**, `?gfx2=1`, trước/sau cùng camera/time; xác nhận KTX2 GET >0, vật liệu thay đổi nhìn thấy và kiểm ảnh/seam. Ghi tier/GPU, network/errors, stats/batchParamBytes; không coi mock load hoặc budget là bằng chứng texture đã hiện trong golden scene.
2. Chạy `check_assets` trên host với storage commit local **`50c4ff4912ca9628497000cc06d615891e62acff`**. Commit chưa push và không có trong box store; **không chạy `tools/check_assets.mjs` trong hộp**, không nhận đã kiểm kho ở vòng F.

Hộp không có GPU/Chromium, không thực hiện tour, chụp before/after hoặc readback shader. Hai bước host còn pending là follow-up được giao; kết luận GO của vòng F chỉ bao gồm code, Node tests và budget đã hoàn tất. Không push/release.

STATUS: GO
