# REL2 — khép R1–R7, nguồn mặt tiền và cổng tên thương hiệu

Ngày 05/11/2026. **Mode A**: cả `tools/data/brand_grep_allow.json` và `tests/asset1_brand_grep.test.mjs` có ở base. Hộp nhập snapshot `40e1f54` (chỉ một commit lịch sử); ref `noibo` được đặt tại snapshot đó để làm worktree/đối chiếu. Không dùng số dòng cũ làm neo sửa. Bằng chứng: `/work/evidence/rel2/`.

Bốn commit theo item: `1bd3c40` (Item 1), `a93adf9` (Item 2), `4552ace` (Item 3), `14439d1` (Item 4); rà soát chốt `45a09bc` siết khớp hoa/thường cho object scoped, không đổi quy tắc legacy; `99a6f13` thêm kiểm hash/kích thước tám PNG hoạt động vào kiểm thử HEAD và ca độc lập không cần storage. Kế hoạch mã đã kiểm ở `99a6f139c4158c9efa65ec90b1103f1f046497bb`: **0 R1–R7, 0 OTHER, 0 brand**, 885 tệp; **0** code entry chứa `tests/fixtures/`. Báo cáo được commit riêng; kế hoạch trên commit cuối được ghi tiếp vào `plan_final.txt`/`plan_final_meta.json`.

## Từ chối gốc và cuối

Base có 7 từ chối R và 1 OTHER ngoài môi trường. Nguyên văn, giữ class tag:
```text
R1 assets/facades/manifest.json:407: còn chữ 'google' trong tệp phát hành SAU khi gỡ chú thích (1 lần; gần: …"terms": null, "inputs": null, "googleInputs": null, "status": "chờ …) — "audit/", "Street View", "Google" không được phát hành (ghi chú nguồn để trong chú thích; đổi tên khoá/chuỗi). Chỉ cụm ghi công giấy phép chủ dự án duyệt mới vào pages_manifest.json provenanceAcknowledged.
OTHER js/act3d/chess-pieces.js: 2 chữ MỚI giống chữ biển hiệu nhưng KHÔNG phải từ chung: 'L4 -56L0 -55L-2 -49' | 'L-24 -25L-22 -21L-14 -21L-14 -24L-9 -24' — biển hiệu chỉ dùng TỪ CHUNG theo loại (tools/pano_loop/sign_generic.mjs), không tên cửa hàng/người thật. Nếu là từ chung/khẩu hiệu/địa danh công cộng: thêm vào tools/pages_manifest.json "signTextAllowed".
R2 js/act3d/chess-set-data.js: 1 chữ MỚI giống chữ biển hiệu nhưng KHÔNG phải từ chung: 'M13 0C15 -12 14 -24 10 -34C8 -40 6 -46 3 -50L4 -56L-1 -51C-6 -50 -11 -47 -15 -42C-19 -37 -22 -32 -23 -27C-24 -24 -22 -21 -19 -21L-13 -22C-10 -22 -8 -24 -6 -26C-4 -20 -6 -12 -12 -6C-14 -4 -15 -2 -14 0Z' — biển hiệu chỉ dùng TỪ CHUNG theo loại (tools/pano_loop/sign_generic.mjs), không tên cửa hàng/người thật. Nếu là từ chung/khẩu hiệu/địa danh công cộng: thêm vào tools/pages_manifest.json "signTextAllowed".
R3 js/act3d/textures.js: 1 chữ MỚI giống chữ biển hiệu nhưng KHÔNG phải từ chung: '帥將仕士相象俥車炮砲傌馬兵卒' — biển hiệu chỉ dùng TỪ CHUNG theo loại (tools/pano_loop/sign_generic.mjs), không tên cửa hàng/người thật. Nếu là từ chung/khẩu hiệu/địa danh công cộng: thêm vào tools/pages_manifest.json "signTextAllowed".
R4 js/guide.js: 2 chữ MỚI giống chữ biển hiệu nhưng KHÔNG phải từ chung: '100 CC0 SFX' | '100 CC0 SFX #2' — biển hiệu chỉ dùng TỪ CHUNG theo loại (tools/pano_loop/sign_generic.mjs), không tên cửa hàng/người thật. Nếu là từ chung/khẩu hiệu/địa danh công cộng: thêm vào tools/pages_manifest.json "signTextAllowed".
R5 js/hobby/fish_world.js → assets/uikit/activities/icons/ic-phao-can-24.svg không có trong bản dựng
R6 js/hobby/fish_world.js → assets/uikit/activities/icons/ic-cau-ca-24.svg không có trong bản dựng
R7 js/act3d/seat.js → ../../tests/fixtures/j13a_standing_adapter.mjs (tests/fixtures/j13a_standing_adapter.mjs) không có trong bản dựng
```

OTHER thuộc ACT1F: hai literal thay đường SVG trong `js/act3d/chess-pieces.js:132–133`. Theo Item 0, đây là cùng loại ngoại lệ đích danh trong file REL2 được phép sửa; đã thêm hai object riêng và ca kiểm thử thất bại trên base. Không sửa consumer. Vì thế có **4 object R2–R4 được yêu cầu + 2 object cho OTHER ACT1F**, không có chuỗi toàn cục mới.

Base và cuối cùng có **2.682 dòng BOXENV**, kể cả các dòng trùng do nhiều consumer. Bảng sau giải thích toàn bộ; không có đích tham chiếu nào ngoài các catalog đã commit:

| Loại | Số dòng | Chứng minh |
| --- | --- | --- |
| ASSETS_SHA không có local | 1 | 6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae; git cat-file xác nhận thiếu commit |
| Tham chiếu GLB | 153 | Mọi đích có trong releaseGlbUrls + liteOf của base |
| Tham chiếu HLOD | 1684 | Mọi đích có trong content/horizon/manifest.json.files |
| Tham chiếu audio | 844 | Mọi đích có trong content/audio/manifest.json.entries; storageSha 2a4e1d3905dfa22c0ab415e413c5ffbee2bf737e cũng thiếu |

`planBuild` chỉ chọn GLB/HLOD/audio sau khi giải được ASSETS_SHA; thiếu object khiến cả khối này không chạy. `boxenv_proof.json` xác nhận 0 đích không biết và đồng thời liệt kê đủ R1–R7 trên chính commit chứng minh môi trường. Hai regex phân lớp (chỉ trong script bằng chứng, không sửa guard):
```text
^[^\n]+ → (?:assets|assets_lite)\/(?:[A-Za-z0-9_./-]+\.glb|audio\/[A-Za-z0-9_./-]+\.ogg|horizon\/[A-Za-z0-9_./-]+\.(?:png|bin\.gz)) không có trong bản dựng$
^ASSETS_SHA [0-9a-f]+ không có ở local — chạy: git fetch origin assets-storage$
```

`plan_refusals.mjs` chạy `planBuild({ commit: process.argv[2] || 'HEAD' })`. `plan_base.txt` và `plan_code.txt` là các transcript đầy đủ; `boxenv_code.diff` rỗng (so multiset đã sắp xếp, giữ số lần trùng). `boxenv_final.diff` ghi phép đối chiếu sau commit báo cáo. Bản cuối chỉ gồm danh sách BOXENV chung ở phụ lục; không còn dòng R/OTHER/brand.

Claude reruns `node tools/build_pages.mjs --commit <final> --out <tmp>` on the host, where the ASSETS_SHA objects exist, and must get 0 refusals.

## Kiểm thử trước khi sửa và từng R

Worktree `/work/tmp/base` tạo bằng `git worktree add /work/tmp/base noibo`; chỉ chép hai tệp kiểm thử REL2 mới. `base_worktree_before.txt` rỗng; `base_worktree_with_tests.txt` chỉ có hai tệp mới (dependency server đã cấp được nối qua đường dẫn bị gitignore). Chạy đúng hai tệp với Node test runner: **26 ca, 24 lỗi, 2 qua**, không skip. Mọi R1–R7 và cả 9 ca Mode A thất bại; hai ca qua kiểm tính toàn cục của legacy và đường dev fixture vốn phải được bảo toàn.

| Mục | Sửa | Tên ca thất bại trên base | Dòng assertion đầu |
| --- | --- | --- | --- |
| R1 | Chỉ thay provenance; đổi khoá mặc định của repacker | REL2 R1: facade provenance is owner-recorded and passes the shipped-content guard | R1: shipped facade provenance must pass checkContent |
| R2 | Object pathMm đúng chess-set-data.js | REL2 R2: only exact non-sign literals in js/act3d/chess-set-data.js are allowed | R2: non-sign data needs an exact path-scoped exception |
| R3 | Object danh sách glyph đúng textures.js | REL2 R3: only exact non-sign literals in js/act3d/textures.js are allowed | R3: non-sign data needs an exact path-scoped exception |
| R4 | Hai object trên cùng dòng const cc0= | REL2 R4: only exact non-sign literals in js/guide.js are allowed | R4: non-sign data needs an exact path-scoped exception |
| R5 | Glob SVG icon + kiểm ba lựa chọn runtime | REL2 R5: the float icon and all concatenated fishing icons ship | assets/uikit/activities/icons/ic-phao-can-24.svg: runtime asset must be selected for release |
| R6 | Icon câu cá và bốn PNG đúng ID FISH | REL2 R6: the fishing icon and every fish ID used by the module have shipped artwork | assets/uikit/activities/icons/ic-cau-ca-24.svg: runtime asset must be selected for release |
| R7 | Transform QA trước minify + cấm tests/ | REL2 R7: the real planBuild text path strips fixture references from the release | R7: no tests/ reference may remain in the real planned seat.js |

Danh sách đầy đủ các ca thất bại và dòng lỗi đầu trên base (bao gồm từng ngoại lệ và các guard âm):

| Tên ca | Dòng lỗi đầu |
| --- | --- |
| REL2 brand: a committed shipped sign literal is refused with file, line and token | 'brand: shipped sign literal must be refused' |
| REL2 brand: a platform line hash allows only that exact line | 'brand: the allow entry must not cover a second line' |
| REL2 brand: allow entries for sign producer js/shopsigns.js are refused | 'brand: sign producers must never get an exception' |
| REL2 brand: allow entries for sign producer js/world.js are refused | 'brand: sign producers must never get an exception' |
| REL2 brand: allow entries for sign producer js/lm/example.js are refused | 'brand: sign producers must never get an exception' |
| REL2 brand: allowlist and source both come from the selected commit | 'brand: dirty allowlist and clean working source must not hide committed text' |
| REL2 brand: scan original committed comments, but only selected runtime files | 'brand: original committed source must still be scanned' |
| REL2 brand: malformed allowlists and nonempty retired baselines fail closed | 'brand: malformed allowlists must refuse the build' |
| REL2 brand: benchmark device detection has one exact platform-line exception | brand: the newly merged benchmark platform line needs one exact exception |
| REL2 R1: facade provenance is owner-recorded and passes the shipped-content guard | R1: shipped facade provenance must pass checkContent |
| REL2 R2: only exact non-sign literals in js/act3d/chess-set-data.js are allowed | R2: non-sign data needs an exact path-scoped exception |
| REL2 R3: only exact non-sign literals in js/act3d/textures.js are allowed | R3: non-sign data needs an exact path-scoped exception |
| REL2 R4: only exact non-sign literals in js/guide.js are allowed | R4: non-sign data needs an exact path-scoped exception |
| REL2 OTHER ACT1F: only exact non-sign literals in js/act3d/chess-pieces.js are allowed | OTHER ACT1F: non-sign data needs an exact path-scoped exception |
| REL2 scoped sign exceptions never allow the same literal in another file | Expected values to be strictly equal: |
| REL2 scoped sign entries reject missing fields, non-exact paths and shop-sign producers | 'Missing expected exception: path' |
| REL2 R5: the float icon and all concatenated fishing icons ship | 'assets/uikit/activities/icons/ic-phao-can-24.svg: runtime asset must be selected for release' |
| REL2 R6: the fishing icon and every fish ID used by the module have shipped artwork | 'assets/uikit/activities/icons/ic-cau-ca-24.svg: runtime asset must be selected for release' |
| REL2 fishing source has no missing module or static asset reference | static fishing URLs must also pass the real asset-reference gate |
| REL2 kite runtime URLs all ship with exact PNG provenance and exact HUD icon includes | 'assets/uikit/activities/kite-canh-en-512.png: runtime asset must be selected for release' |
| REL2 R7: the real planBuild text path strips fixture references from the release | 'R7: no tests/ reference may remain in the real planned seat.js' |
| REL2 R7: qaOnlyStrip requires exactly one original-source match and a quote-free replacement | 'R7: a reasoned qaOnlyStrip entry must exist' |
| REL2 R7 guard: all shipped references resolving into tests/ are refused, even unreferenced modules | 'R7: release must clearly refuse a tests/ reference in js/x.js' |
| REL2 R7 guard: an exact include cannot ship a file under tests/ | 'R7: tests/ remains forbidden even without a reference' |

Bằng chứng TDD theo item: `r1_red.txt`/`r1_green.txt`, `r2_red.txt`/`r2_green.txt`, `r3_red.txt`/`r3_verified.txt`, `brand_gate_red.txt`/`brand_gate_green.txt`; phép kiểm quyết định trên worktree gốc là `new_tests_on_base.txt`. Ca R7 kiểm nội dung của kế hoạch thật; kiểm generic có import tĩnh, re-export của module không được HTML gọi, import động có query, Worker và HTML src, cả khi cố include file đích.

## Bản ghi nguồn mặt tiền

Chỉ block `assets/facades/manifest.json.provenance` đổi; phần còn lại trùng byte với base. Bản ghi đã commit:
```json
{
  "tool": "OpenAI Images API via tools/ai/oa_image.mjs (model gpt-image-2.5-sunburst; batch imga 24/10/2026, commit 47ec9431)",
  "terms": "OpenAI usage terms; outputs owned by the user (project owner)",
  "inputs": "text prompts only, no reference images; prompts and usage logged outside the repo (hp-world-work/imga/A_prompts.jsonl, hp-world-work/openai/spend.jsonl)",
  "mapImageryInputs": false,
  "status": "ghi nguồn: chủ dự án 04/11/2026"
}
```

Chủ dự án xác nhận 04/11/2026: API tạo từ prompt chữ, không ảnh tham chiếu, không dùng ảnh Google làm đầu vào; outputs thuộc người dùng theo điều khoản OpenAI. Manifest phát hành dùng `mapImageryInputs: false`, không có hit `/\baudit\/|street[ _-]?view|google/i`; không thêm provenanceAcknowledged. Repacker chỉ đổi khoá mặc định thành `mapImageryInputs: null`, tiếp tục giữ bản ghi chủ dự án. Kiểm thử A16a chỉ đổi key/type và thêm phủ định khoá cũ; ca repack deterministic/giữ owner record chạy với sharp đã cấp và qua (`r1_repack.txt`: 2 ca).

Đã thử `git show 47ec9431:tools/ai/FACADE_PRODUCTION.md`: hộp không chứa object lịch sử này, lỗi nguyên văn `fatal: invalid object name '47ec9431'.` (`facade_historical.err`). Vì vậy không nhận là đã đọc blob của 47ec9431. File production hiện có ở snapshot, không sửa, khớp model và batch trong câu trả lời chủ dự án:
```text
1: # Nhóm A sản xuất + nhóm B mẫu — 24/10/2026
9: - A: Batch `batch_6adbadd164888190ab8af7cdf9bb8622`, 96/96 request thành công, 1024² medium. Duyệt đủ bốn tờ 24 ảnh: không thấy chữ lạ/logo/trục mặt đứng lệch. 12 cửa hàng có cổng đóng không đúng loại mở → loại, tạo lại bằng API thường với prompt mở cửa rõ ràng. **96 ảnh A được nhận**, tổng tạo A 108 ảnh.
11: - Tất cả là nội dung tự sáng tác từ chữ, không ảnh tham chiếu, không ảnh Google. Model đã duyệt `gpt-image-2.5-sunburst`; guardText/BANNED và sổ trần $40 dùng lại.
```

Host cần đối chiếu lại blob 47ec9431 khi có lịch sử. Không suy diễn đầu vào từ ảnh; bản ghi dựa trên câu trả lời binding của chủ dự án và nguồn production hiện có.

## Ngoại lệ chữ theo tệp

389 legacy string giữ nguyên thứ tự/nội dung, SHA-256 của JSON.stringify(array): `8e3be558d77985fab5ce90225e9ff259c1e0165c61432d51fbe47381cab8750b`. Object cần path/text/reason không rỗng, đường dẫn đích danh và khớp đúng hoa/thường sau normSign, kể cả lời gọi vẽ biển. Phép đổi hoa chỉ còn cho các luật toàn cục cũ (TDD scoped_case_red/green, 2 ca);  cấm `js/world.js`, `js/shopsigns.js`, `js/lm/**`. Kiểm từng entry khớp đúng một literal trên một dòng và không miễn cùng chữ trong `js/x.js`.

| Nhóm | Path:dòng | Text đầy đủ | Reason |
| --- | --- | --- | --- |
| R2 | js/act3d/chess-set-data.js:267 | M13 0C15 -12 14 -24 10 -34C8 -40 6 -46 3 -50L4 -56L-1 -51C-6 -50 -11 -47 -15 -42C-19 -37 -22 -32 -23 -27C-24 -24 -22 -21 -19 -21L-13 -22C-10 -22 -8 -24 -6 -26C-4 -20 -6 -12 -12 -6C-14 -4 -15 -2 -14 0Z | SVG path data for a chess piece outline, not text |
| R3 | js/act3d/textures.js:128 | 帥將仕士相象俥車炮砲傌馬兵卒 | The CJK xiangqi glyph list for the font preload |
| R4 | js/guide.js:105 | 100 CC0 SFX | The count label of the CC0 credits list |
| R4 | js/guide.js:105 | 100 CC0 SFX #2 | The count label of the CC0 credits list |
| OTHER ACT1F | js/act3d/chess-pieces.js:132 | L4 -56L0 -55L-2 -49 | ACT1F SVG path replacement data for the chess knight outline |
| OTHER ACT1F | js/act3d/chess-pieces.js:133 | L-24 -25L-22 -21L-14 -21L-14 -24L-9 -24 | ACT1F SVG path replacement data for the chess knight outline |

E11 rewrites `js/guide.js` line 105. It must update the two R4 entries (`path: js/guide.js`) in `tools/pages_manifest.json`, and `tests/pages/rel2_release_blockers.test.mjs` will catch a stale entry.

## Cá và diều

Thêm 15 include chọn 17 asset có sẵn: một glob duy nhất `assets/uikit/activities/icons/*.svg` (ba icon), tám PNG đích danh và sáu SVG HUD diều đích danh. Không sửa asset hoặc `js/hobby/**`. Test lấy FISH từ module mà fish_world import, lấy tên KITE_DESIGNS và hai size từ kite_mesh, lấy sáu tên icon từ lời gọi/array trong kite_hud; mỗi URL phải tồn tại, được git theo dõi và có trong selectFiles. `checkRefs` và `checkReleaseAssetRefs` trên source cá thật đều không có lỗi cá.

| Include | Why đã commit |
| --- | --- |
| assets/uikit/activities/icons/*.svg | Fishing float, reel and rod UI icons; self-made source: assets/uikit/activities/PROVENANCE.md |
| assets/uikit/activities/fish/fish-ca-doi-256.png | Original activities3d UI artwork; self-made source: assets/uikit/activities/PROVENANCE.md |
| assets/uikit/activities/fish/fish-ca-ro-phi-256.png | Original activities3d UI artwork; self-made source: assets/uikit/activities/PROVENANCE.md |
| assets/uikit/activities/fish/fish-ca-chep-256.png | Original activities3d UI artwork; self-made source: assets/uikit/activities/PROVENANCE.md |
| assets/uikit/activities/fish/fish-ca-bong-256.png | Original activities3d UI artwork; self-made source: assets/uikit/activities/PROVENANCE.md |
| assets/uikit/activities/ic-cuon-day-24.svg | Original activities3d UI artwork; self-made source: assets/uikit/activities/PROVENANCE.md |
| assets/uikit/activities/ic-day-dieu-24.svg | Original activities3d UI artwork; self-made source: assets/uikit/activities/PROVENANCE.md |
| assets/uikit/activities/ic-do-cao-24.svg | Original activities3d UI artwork; self-made source: assets/uikit/activities/PROVENANCE.md |
| assets/uikit/activities/ic-gio-24.svg | Original activities3d UI artwork; self-made source: assets/uikit/activities/PROVENANCE.md |
| assets/uikit/activities/ic-tha-day-24.svg | Original activities3d UI artwork; self-made source: assets/uikit/activities/PROVENANCE.md |
| assets/uikit/activities/ic-tha-dieu-24.svg | Original activities3d UI artwork; self-made source: assets/uikit/activities/PROVENANCE.md |
| assets/uikit/activities/kite-canh-en-512.png | Original activities3d kite skin; self-made source: assets/uikit/activities/PROVENANCE.md; js/hobby/kite_mesh.js original-skins record and docs/J12b_REPORT.md |
| assets/uikit/activities/kite-canh-en-256.png | Original activities3d kite skin; self-made source: assets/uikit/activities/PROVENANCE.md; js/hobby/kite_mesh.js original-skins record and docs/J12b_REPORT.md |
| assets/uikit/activities/kite-canh-phuong-512.png | Original activities3d kite skin; self-made source: assets/uikit/activities/PROVENANCE.md; js/hobby/kite_mesh.js original-skins record and docs/J12b_REPORT.md |
| assets/uikit/activities/kite-canh-phuong-256.png | Original activities3d kite skin; self-made source: assets/uikit/activities/PROVENANCE.md; js/hobby/kite_mesh.js original-skins record and docs/J12b_REPORT.md |

`assets/uikit/activities/PROVENANCE.md:1` ghi nguyên văn:
```text
Claude Design, Phố Cảng, self-made. Source: activities3d design package, 2026-10-31.
```

Dòng 3 của cùng file nhận nguồn bốn PNG cá và ba icon:
```text
Used files are unmodified 256 px fish illustrations (cá đối, cá bống, cá rô phi, cá chép) and the 24 px fishing, reel and float icons. No business marks, photographs or SVG text. Reference boards: P5-Ca, P6a-HudCauCa and P7-GhimDanhBa; original package attached to J12a. Game inventory IDs, prices and species remain unchanged.
```

Bốn PNG cá ánh xạ từ các ID thật: `fish_ca_doi`, `fish_ca_ro_phi`, `fish_ca_chep`, `fish_ca_bong`. Với bốn PNG diều, dòng 1 nhận nguồn chung gói activities3d; bản ghi cụ thể của consumer `js/hobby/kite_mesh.js:4` là `Original skins: Claude Design, Phố Cảng, self-made (activities3d, 2026-10-31).`; `docs/J12b_REPORT.md:82` cũng xác nhận nguồn self-made, và đoạn kế tiếp mô tả skin phượng/én, TIER 256/512. Các PNG đều có dòng nguồn self-made hiện hữu; không tạo lại hoặc thêm bản sao ảnh.

Kiểm PNG của HEAD bổ sung đúng tám record tên/byte/dimensions/SHA-256 (activity_png_pins.json), trước nhánh PNG mặc định. Không sửa hoặc bỏ assertion cũ. Ca độc lập xác minh byte hiện hữu và từ chối byte bị đổi; activity_png_guard_base.txt cho thấy cả tám blob gốc bị rules base từ chối và rules REL2 chấp nhận. Hai ca REL1 cuối file không có kết quả đầy đủ trong lượt base force-exit được chạy riêng không force-exit, 2/2 qua (base_rel1_tail.txt).

## Nhánh QA và cổng tests/

`qaOnlyStrip` đã commit:
```json
[
  {
    "path": "js/act3d/seat.js",
    "find": "{if(!qaAllowed()||!qa)return;module=await import('../../tests/fixtures/j13a_standing_adapter.mjs');loadedModules.add('/tests/fixtures/j13a_standing_adapter.mjs');}",
    "replace": "{return;}",
    "reason": "The standing adapter is a localhost QA fixture; release disables only that branch while dev retains its qaAllowed/qa guards"
  }
]
```

`qaOnlySource` kiểm mọi find trên source gốc: đúng một lần, không chồng lấn; thiếu target code được chọn cũng là lỗi. Replacement không được có dấu nháy hoặc import (mọi hoa/thường). Biến đổi chạy trước siteNetworkSource/releaseText. Source dev `seat.js` trùng byte với base, vẫn kiểm qaAllowed/qa và import fixture tồn tại; node import xác nhận `createGame` là function và ?qa=1 chỉ mở QA theo host. Không cần fallback sửa seat.js.

Bổ sung cấm cứng `tests/**`; `checkRefs` quét cả module không tới được từ HTML để từ chối đích dưới tests/, với thông báo `tham chiếu tests/ bị CẤM trong bản phát hành`. Nội dung kế hoạch thật không chứa `tests/fixtures/` ở bất kỳ code entry nào; số đếm 0 lưu trong plan metadata.

## Brand gate Mode A

ASSET1 hiện quét `js/**/*.js`; REL2 giữ đúng phạm vi và các skip nội bộ vốn có của ASSET1. Guard chữ biển của Pages vẫn kiểm riêng producer. `scanBrandText(rel,text,allow)` là phép tách thuần từ vòng quét cũ, CLI cũng gọi nó; không đổi lexer/context/pattern/denylist/baseline hay kiểm thử ASSET1. `planBuild` đọc allowlist và baseline từ Git blob của commit, validate trước quét, rồi gọi scanner trên source gốc được chọn trước QA/site/minify; mỗi token thành `brand: <file>:<line>: <token>`. Pin không còn khớp trong tệp được phát hành cũng từ chối.

CLI base rc=1: một hit tại `js/gfx/bench.js:44` do X0b thêm nhận diện thiết bị, 76 allowed/0 stale. Sau tách hàm, rc vẫn 1 và `--json` trùng byte (`brand_refactor.diff` rỗng); chạy lại CLI cuối với allowlist gốc cũng trùng byte (`brand_refactor_verified.diff` rỗng). Sau đúng một entry sau, CLI rc=0: 0 hit/77 allowed/0 stale.

```json
{
  "file": "js/gfx/bench.js",
  "token": "iphone",
  "category": "platform",
  "reason": "Neutral device name in benchmark platform detection; only the original detection line is allowed",
  "line_sha256": "0f357df82e971e4ed4cb3201ef79414a636fa2c2840640fab9e6baa1e995ac4a"
}
```

Đây là từ thiết bị trung tính ở dòng nhận diện platform, category platform, chỉ đúng SHA-256 dòng gốc. Ca benchmark riêng thất bại trên base khi thiếu entry; fixture git chứng minh entry không phủ dòng hai, sửa dòng làm pin stale, allow/source chưa commit không đổi kết quả, và mọi allow entry cho ba nhóm producer đều bị từ chối. Token trong các fixture kiểm gate lấy lúc chạy từ danh sách detector và xác nhận brandHits khớp; không chép tên kinh doanh vào tệp kiểm thử. `tests/asset1_brand_grep.test.mjs`: 8/8 qua, file giữ nguyên byte.

## Đối chiếu kiểm thử

Lệnh whole suite gốc được khởi chạy trước sửa và giữ ở `tests_base_requested.txt`. Sau khi ca máy chủ đã báo lỗi, process con giữ handle mở; việc này lặp ở `ld_queue_frontage` và `ld_queue_server`. Log/watchdog/restart giữ trong evidence. Để lấy đủ ca, chạy lại **worktree gốc nguyên trạng**, rồi bản cuối, với cùng `--test-force-exit --test-reporter=tap`; không sửa assertion hoặc thêm skip. Từng process dùng `NODE_OPTIONS=--max-old-space-size=1024`, concurrency=1.

Lệnh đối chiếu toàn bộ:
```sh
node --import ./tests/net/register.mjs --test --test-force-exit --test-reporter=tap --test-concurrency=1 tests/*.test.mjs tests/pages/*.test.mjs
```

| Cây | Tests | Pass | Fail | Skip | TODO |
| --- | --- | --- | --- | --- | --- |
| Base | 1726 | 1616 | 88 | 21 | 1 |
| Final | 1755 | 1645 | 88 | 21 | 1 |

So theo tên ca (giữ số lần lặp): **0 lỗi mới**, 88 lỗi kế thừa, 0 lỗi cũ hết, 29 ca được ghi thêm khi chạy (26 ca trong hai tệp REL2 mới và một ca PNG trong build_pages; chênh còn lại là ca REL1 hiện hữu, kiểm riêng ở base_rel1_tail.txt), 0 ca bị mất. `test_comparison.json` lưu toàn bộ phép so.

Lệnh acceptance hai tệp REL2 (`new_tests_final.txt`, không force-exit): {"tests": 26, "suites": 0, "pass": 26, "fail": 0, "cancelled": 0, "skipped": 0, "todo": 0}.

Lệnh tập trung `tests/a1_release_guard.test.mjs tests/a16a_facade.test.mjs tests/pages/*.test.mjs` (`tests_focused.txt`, không force-exit): {"tests": 93, "suites": 0, "pass": 86, "fail": 2, "cancelled": 0, "skipped": 4, "todo": 1}.

| Lỗi trong tập trung | Dòng đầu; cũng lỗi trên base |
| --- | --- |
| deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | CHƯA ĐĂNG NHẬP Cloudflare. Làm MỘT LẦN (chủ dự án, trên máy này): |
| REL1 real HEAD release paths each get one Cache-Control even while content refuses release | Expected values to be strictly equal: |

Các skip trong tập trung: `kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD`; `kế hoạch dựng từ HEAD: phông woff2 + biểu tượng PNG là kind 'bin' (chép nguyên byte, không qua chuỗi UTF-8)`; `kế hoạch dựng với manifest cho phép audit/** → có lỗi, buildPages sẽ không ghi`; `kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB`.

Các lỗi kế thừa theo tên ca (tất cả, không gộp mất subtest):

<details><summary>Danh sách lỗi kế thừa và dòng lỗi đầu</summary>

| Tên ca | Vị trí | Dòng lỗi đầu |
| --- | --- | --- |
| all 32 clothing GLBs: budgets, no identity meshes/maps, all clips, five poses and 12 CPU depth orbits | tests/a12_n2_split.test.mjs:144:1 | "ENOENT: no such file or directory, open '/work/attach/A12-in/src/assets/n2/anh_trang_bien_male.glb'" |
| same input gives identical GLB bytes in both tiers and supplied repaints are the texture source | tests/a12_n2_split.test.mjs:225:1 | "ENOENT: no such file or directory, open '/work/attach/A12-in/src/assets/N1_Nam.glb'" |
| pending outfit keeps body/mixer/hold, rapid selection is atomic, and 404 uses old actor | tests/a12_n2_split.test.mjs:238:1 | "Cannot read properties of undefined (reading 'traverse')" |
| invalid outfit leaves the previously visible actor intact | tests/a12_n2_split.test.mjs:257:1 | "Cannot read properties of undefined (reading 'traverse')" |
| both shared body profiles preserve every N1 geometry/skin/clip accessor and adds no second lossy image encode | tests/a12_n2_split.test.mjs:265:1 | "ENOENT: no such file or directory, open '/work/attach/A12-in/src/assets/N1_Nam.glb'" |
| Design repaints encode once; A12F trung_thu changes only forearms and preserves all hem accents | tests/a12_n2_split.test.mjs:281:1 | "ENOENT: no such file or directory, open '/work/evidence/out-assets/assets/n2s/hai_dang_male.glb.gz'" |
| two actors share outfit resources, retain independent bones and release only after the last wearer | tests/a12_n2_split.test.mjs:307:1 | "Cannot read properties of undefined (reading 'geometry')" |
| rig B reserves a resolved outfit before rig A releases during its base await | tests/a12_n2_split.test.mjs:318:1 | "Cannot read properties of undefined (reading 'material')" |
| failed base acquire releases its reservation without disposing the remaining wearer | tests/a12_n2_split.test.mjs:333:1 | "Cannot read properties of undefined (reading 'material')" |
| bare lite keeps legacy body; wearing and removing clothes swaps surfaces on the live rig | tests/a12_n2_split.test.mjs:347:1 | "Cannot read properties of undefined (reading 'traverse')" |
| partial lite publication falls back atomically when its shared body has not arrived | tests/a12_n2_split.test.mjs:379:1 | Expected values to be strictly equal: |
| a reordered garment joint palette binds by name, as required after host gltfpack | tests/a12_n2_split.test.mjs:386:1 | Expected values to be strictly equal: |
| CPU visibility gate detects an accidentally restored covered body | tests/a12_n2_split.test.mjs:402:1 | "Cannot read properties of undefined (reading 'traverse')" |
| the same selected outfit can be retried after a failed attachment | tests/a12_n2_split.test.mjs:412:1 | The input did not match the regular expression /skeleton/. Input: |
| whole worn actor stays below 64 MiB at TIER 2, including retained base buffers and grip textures | tests/a12_n2_split.test.mjs:420:1 | "ENOENT: no such file or directory, open '/work/evidence/out-assets/MANIFEST.json'" |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_binh_giao.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 2c62ebc4e5929428a7cb6c0bcf6beb96f2baf894 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_hien_lai.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 31466c19290787a6984f75c8ca5134145d96e26b |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_loc_ho.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 99369bec8ceaeece968c96d2467fe1203df23fb7 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_mai_nhac.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 02a6e5f142992020dbaf90dc11b5b92c7fc6af97 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_man_ga.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 837c4eefae7538aee3bb72541b060539e8fafd2b |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_nghiem_buu.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 1419d450de3c6f65c81e23315db890b851f85f0e |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_phuc_anh.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 3cd4a3dd9d80963ce80d20718833f1146199be90 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_sau_bien3.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 69bd0a84003d224a218e99fc50ea3c79827a2bb1 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_thao_hoa.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob d452499db0e4dbbf7e1dbea24f30eda3fc47d693 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_truc_so.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 73b5f97ddd26f856300fb2ebd67754aeee3e8e46 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_yen_tra.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob f6b390a17d6430b8a67fa22006cd322e1e2e68d8 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/entry-female.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 63ee3e7c63a22e3f9c78fa0292180a91d0268301 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/entry-male.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 19c0be15b11b2146259ef94b5315a566b306ce41 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/hero-day.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 75f1c30c556434af75f73549d58b09eeb2c45eaf |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/hero-night.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob a19f51f9b64958911654d2a681bb572ccb7d0dbe |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/wall-day.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 3dea6c351db6dd4f1c1c35c9bb57d9e2ced8dec2 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/wall-night.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 39d620724031219e42c5f5506eec17d578ea7f7a |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-128.png | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 4546e624e7bd87b9f188ebfea16ec942b67c5242 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-128.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob e2a6bf33bc8d9b8500e240b46660416fd1d98fed |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-256.png | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob fd19ff1a10a64d8b1397206c52112bcd45311e1a |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-256.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 5e97061135b008237e86c57491fecbe83a60e98b |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-64.png | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 98dc0150860a1ddc92945993543857bf929c51ff |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-64.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 4892e509ee2376b35180be4a5c582a0c393c89c7 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-128.png | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob b877341fbe803c2c9e336f5865740399bbf47e60 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-128.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob da0bf91c76a99d179396451f73de1fec7473e56c |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-256.png | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 95fcb97868950e0ad416fe7167e3241e9917a5f4 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-256.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 89cb2b5a7cd3d1538bec26647f39f3ee0ee19242 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-64.png | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 340c50c184c893c9d29653d3cc8b8866552db340 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-64.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 0a5087dd9ef363fc376b7dd4e393cc9d83411a02 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-128.png | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob fbfb34581281ed1e5448dd6c574e5537c8782db6 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-128.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 1ffdce5d9cc0e1c4dda4c5a728a9014f3e70f180 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-256.png | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 720d6f854420550e2b9ba7bd8212251523ad1bc7 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-256.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob be3a9723f84756e4d4ddfb0d17efea73a27d1a89 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-64.png | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 5d3379fa8240494cc9f04fdb259104619393dbfb |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-64.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob f70d5730217c9cbfed06b67c52200003c0507ad7 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-128.png | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob f238bef548b9657e371983e02920d7e63a334a95 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-128.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob c4bd67522923705b844081cdf298c516bcdb2bd8 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-256.png | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob e168b73b9999b6b7eafa94b22fd36c69482f0a38 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-256.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 2eb0412a3e2c3043701d1c04826e7dfa58e5a6bd |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-64.png | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob cb50c33d09c23fa628347ee7b167c5ac60292ce3 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-64.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 547b52602c9a5ea821408ef954bf5e3685218428 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-128.png | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob a14f18d772123c2753621678ded0890a2909e63a |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-128.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob e67637c6dc95ef7bdde7cda71e5642dff422e0b2 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-256.png | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 422a7df746140cefac3b29a4ead2bf83d4057f82 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-256.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 1730ec7702662d0f6a6952142efa18414a6d1bcc |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-64.png | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob b6c8ad82a8d038af075e600e5c931cb69bf68635 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-64.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 2672d86d4ce7e56b48d406fc2d1120c443cd54a7 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/map-club-128.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 40aa4465df252c4d185fc121efa1693271b0b901 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/map-club-256.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob ee3a07e5e50b08a432903b184113f43708c109ba |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/map-club-64.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob a2b257acf663a8425d3795ee5e697531cdd0a25a |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-128.png | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 7db47c7e79fe4bf662e62fbd2f2e74f775b4eadb |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-128.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob baf0bd19ad7e8485c2242d99a65fa8b3dd8c9ea5 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-256.png | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob d695ca0bac2161918c1e42c69dee530c8f2339c2 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-256.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 5d9d64ffd6c6bf95dce1cd63daccc256e4eea494 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-64.png | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 58054095452c68edb681d7639982d0af3a1227eb |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-64.webp | tests/a13_2d.test.mjs:25:13 | Command failed: git cat-file blob 7e12bbf8863456022d79f33c72b9c297e1410b49 |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds | tests/a13_2d.test.mjs:22:1 | '56 subtests failed' |
| A13F: desktop and phone each fit 2,400,000 bytes; on-disk total is informational | tests/a13_2d.test.mjs:38:1 | Expected values to be strictly equal: |
| A13: deterministic encodes use pinned originals and reject untrusted source bytes | tests/a13_2d.test.mjs:72:1 | Command failed: git cat-file blob 837c4eefae7538aee3bb72541b060539e8fafd2b |
| full/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times | tests/a3_n1_shoes.test.mjs:146:3 | 'A3 acceptance requires A3_DESIGN_ROOT, A3_SOURCE_ROOT, A3_LITE_SOURCE_ROOT; see docs/A3_REPORT.md. A3_ALLOW_MISSING_FIXTURES=1 is unit-only, not acceptance.' |
| full/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times | tests/a3_n1_shoes.test.mjs:146:3 | 'A3 acceptance requires A3_DESIGN_ROOT, A3_SOURCE_ROOT, A3_LITE_SOURCE_ROOT; see docs/A3_REPORT.md. A3_ALLOW_MISSING_FIXTURES=1 is unit-only, not acceptance.' |
| lite/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times | tests/a3_n1_shoes.test.mjs:146:3 | 'A3 acceptance requires A3_DESIGN_ROOT, A3_SOURCE_ROOT, A3_LITE_SOURCE_ROOT; see docs/A3_REPORT.md. A3_ALLOW_MISSING_FIXTURES=1 is unit-only, not acceptance.' |
| lite/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times | tests/a3_n1_shoes.test.mjs:146:3 | 'A3 acceptance requires A3_DESIGN_ROOT, A3_SOURCE_ROOT, A3_LITE_SOURCE_ROOT; see docs/A3_REPORT.md. A3_ALLOW_MISSING_FIXTURES=1 is unit-only, not acceptance.' |
| tests/act1_chess_look.test.mjs | tests/act1_chess_look.test.mjs:1:1 | 'test failed' |
| rendered guest reminder waits for its trigger and respects snooze | tests/d9_identity.test.mjs:23:1 | "Cannot set properties of undefined (setting 'flexShrink')" |
| tests/j5_fidelity.test.mjs | tests/j5_fidelity.test.mjs:1:1 | 'test failed' |
| first page code transfer delta stays under 10 KiB and art references have provenance | tests/ld_invite.test.mjs:128:1 | Command failed: git show 4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481:index.html |
| mandatory content has no frontage requirement, and all leased fronts leave story/jobs/party APIs usable | tests/ld_queue_frontage.test.mjs:9:1 | "Cannot read properties of undefined (reading 'substring')" |
| disposable capacity 2: burst and two tabs preserve cap, reconnect preserves session and durable balance/progress | tests/ld_queue_server.test.mjs:7:1 | "Cannot read properties of undefined (reading 'substring')" |
| deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | tests/pages/build_pages.test.mjs:448:1 | CHƯA ĐĂNG NHẬP Cloudflare. Làm MỘT LẦN (chủ dự án, trên máy này): |
| REL1 real HEAD release paths each get one Cache-Control even while content refuses release | tests/pages/rel1_headers.test.mjs:38:1 | Expected values to be strictly equal: |
| rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | tests/preship_fixset.test.mjs:127:1 | "Cannot read properties of undefined (reading 'substring')" |
| save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock | tests/tour_overlay_policy.test.mjs:5:1 | "browserType.launch: Failed to launch chromium because executable doesn't exist at C:/Program Files/Google/Chrome/Application/chrome.exe" |

</details>

## Phạm vi và việc còn mở

Chỉ các file được phép thay đổi; bằng chứng `scope_check.json` và `git diff --stat noibo`. `KNOWLEDGE.md` chỉ nối một mục REL2 ở cuối. Các consumer chess-set-data/textures/guide/seat, toàn bộ js/act3d và js/hobby, fixture, PNG/SVG, pages_sign_baseline, js/brands.js, brand denylist/baseline, ASSET1 tests, server/content/css đều trùng byte với base. Repacker chỉ đổi dòng mặc định provenance; manifest facade chỉ đổi block nguồn. Không push/deploy hoặc sửa ASSETS_SHA.

**Still open:** không còn OTHER hoặc brand hit phải giao lại job khác. Host cần có các object storage để dựng thật, đối chiếu lại blob nguồn 47ec9431, và xử lý riêng các lỗi bộ kiểm thử kế thừa nếu muốn toàn bộ suite xanh. REL1 headers còn ca đòi 211+211 audio blob trong hộp thiếu storage; kiểm đăng nhập Cloudflare là lỗi nền, REL2 không thực hiện đăng nhập. Ca HEAD đang skip còn giữ assertion kích thước atlas facade cũ 2048×3584/1024×1792, trong khi PNG đã repack ở base là 2048×1024/1024×512; đây là kiểm thử kế thừa cần A16a/host đồng bộ riêng, không phải từ chối planBuild. REL2 giữ nguyên assertion đó. Không dùng hộp CPU để kết luận hiệu năng và không chụp game không có asset.

## Phụ lục BOXENV chung — nguyên văn

Danh sách sau là toàn bộ các dòng còn lại trong bản cuối và cũng xuất hiện trên base có đủ R1–R7. Kết hợp với tám dòng ngoài môi trường ở đầu báo cáo là toàn bộ danh sách base.

<details><summary>2.682 dòng BOXENV (giữ nguyên thứ tự/lần trùng của base)</summary>

```text
BOXENV ASSETS_SHA 6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae không có ở local — chạy: git fetch origin assets-storage
BOXENV content/audio/manifest.json → assets/audio/music/music-dawn.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/music/music-dawn.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/music/music-evening.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/music/music-evening.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/music/music-afternoon.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/music/music-afternoon.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/music/music-night.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/music/music-night.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/music/music-complete.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/music/music-complete.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/music/music-quest.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/music/music-quest.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/music/music-rain.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/music/music-rain.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/music/music-mist.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/music/music-mist.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_001.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_001.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_002.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_002.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_003.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_003.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_004.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_004.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_005.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_005.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_006.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_006.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_007.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_007.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_008.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_008.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_009.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_009.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_010.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_010.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_011.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_011.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_012.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_012.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_013.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_013.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_014.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_014.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_015.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_015.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_016.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_016.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_017.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_017.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_018.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_018.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_019.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_019.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_020.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_020.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_021.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_021.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_022.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_022.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_023.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_023.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_024.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_024.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_025.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_025.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_026.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_026.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_027.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_027.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_028.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_028.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_029.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_029.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_030.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_030.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_031.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_031.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_032.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_032.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_033.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_033.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_034.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_034.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_035.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_035.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_036.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_036.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_037.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_037.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_038.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_038.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_039.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_039.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_040.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_040.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_041.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_041.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_042.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_042.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_043.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_043.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_044.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_044.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_045.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_045.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_046.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_046.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_047.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_047.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_048.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_048.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_049.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_049.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_050.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_050.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_051.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_051.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_052.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_052.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_053.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_053.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_054.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_054.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_055.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_055.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_056.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_056.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_057.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_057.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_058.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_058.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_059.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_059.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_060.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_060.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_061.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_061.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_062.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_062.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_063.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_063.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_064.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_064.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_065.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_065.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_066.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_066.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_067.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_067.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_068.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_068.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_069.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_069.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_070.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_070.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_071.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_071.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_072.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_072.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_073.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_073.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_074.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_074.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_075.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_075.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_076.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_076.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_077.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_077.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_078.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_078.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_079.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_079.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_080.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_080.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_081.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_081.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_082.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_082.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_083.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_083.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_084.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_084.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_085.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_085.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_086.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_086.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_087.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_087.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_088.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_088.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_089.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_089.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_090.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_090.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_091.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_091.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_092.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_092.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_093.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_093.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_094.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_094.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_095.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_095.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_096.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_096.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_097.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_097.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_098.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_098.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_099.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_099.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_100.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_100.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_101.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_101.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_102.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_102.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_103.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_103.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_104.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_104.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_105.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_105.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_106.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_106.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_107.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_107.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_108.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_108.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_109.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_109.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_110.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_110.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_111.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_111.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_112.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_112.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_113.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_113.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_114.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_114.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_115.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_115.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_116.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_116.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_117.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_117.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_118.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_118.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_119.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_119.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_120.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_120.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_121.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_121.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_122.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_122.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_123.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_123.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_124.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_124.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_125.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_125.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_126.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_126.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_127.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_127.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_128.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_128.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_129.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_129.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_130.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_130.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_131.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_131.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_132.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_132.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_133.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_133.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_134.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_134.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_135.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_135.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_136.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_136.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_137.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_137.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_138.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_138.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_139.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_139.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_140.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_140.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_141.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_141.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_142.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_142.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_143.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_143.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_144.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_144.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_145.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_145.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_146.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_146.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_147.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_147.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_148.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_148.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_149.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_149.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/voice/hp_voice_150.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/voice/hp_voice_150.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-accept.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-accept.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-bicycle-bell.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-bicycle-bell.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-book-close.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-book-close.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-book-open.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-book-open.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-brake.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-brake.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-bus-horn.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-bus-horn.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-button.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-button.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-camera.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-camera.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-car-horn.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-car-horn.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-complete.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-complete.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-cyclo.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-cyclo.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-delivery-bag.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-delivery-bag.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-dog.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-dog.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-engine-start.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-engine-start.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-engine-stop.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-engine-stop.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-fan.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-fan.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-foot-puddle-01.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-foot-puddle-01.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-foot-puddle-02.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-foot-puddle-02.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-foot-puddle-03.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-foot-puddle-03.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-foot-stone-01.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-foot-stone-01.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-foot-stone-02.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-foot-stone-02.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-foot-stone-03.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-foot-stone-03.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-foot-tile-01.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-foot-tile-01.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-foot-tile-02.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-foot-tile-02.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-foot-tile-03.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-foot-tile-03.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-gust.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-gust.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-impact-car.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-impact-car.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-impact-person.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-impact-person.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-jump-land.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-jump-land.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-knock.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-knock.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-level.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-level.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-map.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-map.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-marker.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-marker.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-money.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-money.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-moto-horn-01.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-moto-horn-01.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-moto-horn-02.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-moto-horn-02.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-moto-horn-03.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-moto-horn-03.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-notify.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-notify.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-page.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-page.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-rain-tin.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-rain-tin.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-rain-umbrella.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-rain-umbrella.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-ship-horn.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-ship-horn.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-shop-bell.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-shop-bell.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-shutter.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-shutter.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-tea.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-tea.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-thunder.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-thunder.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/sfx/sfx-wet-tires.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/sfx/sfx-wet-tires.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/ambience/ambience-harbour.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/ambience/ambience-harbour.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/ambience/ambience-market.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/ambience/ambience-market.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/ambience/ambience-rain.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/ambience/ambience-rain.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/ambience/ambience-station.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/ambience/ambience-station.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/ambience/ambience-street.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/ambience/ambience-street.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets/audio/ambience/ambience-thunder.ogg không có trong bản dựng
BOXENV content/audio/manifest.json → assets_lite/audio/ambience/ambience-thunder.ogg không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/classes.png không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_23.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-7_24.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_23.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-6_24.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_23.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-5_24.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_23.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-4_24.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_23.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-3_24.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_23.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-2_24.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_23.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/-1_24.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_23.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/0_24.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/1_23.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/2_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/3_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/4_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/5_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/6_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/7_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/8_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/9_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/10_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/11_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/11_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/11_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/11_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/11_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/11_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/11_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/11_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/11_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/11_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/11_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/11_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/11_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/11_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/11_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/11_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/11_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/11_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/11_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/12_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/13_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/13_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/13_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/13_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/13_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/13_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/13_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/13_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/13_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/13_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/13_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/13_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/13_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/13_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/13_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/13_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/14_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/14_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/14_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/14_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/14_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/14_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/14_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/14_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/14_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/14_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/14_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/14_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/14_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/14_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/14_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/15_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/15_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/15_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/15_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/15_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/15_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/15_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/15_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/15_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/15_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/15_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/15_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/15_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/16_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/16_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/16_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/16_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/16_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/16_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/16_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/16_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/16_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/16_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/16_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/16_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/16_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/16_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/17_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/17_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/17_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/17_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/17_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/17_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/17_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/17_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/17_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/17_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/17_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/17_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/17_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/17_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/17_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/18_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/18_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/18_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/18_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/18_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/18_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/18_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/18_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/18_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/18_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/18_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/18_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/18_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/19_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/19_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/19_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/19_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/19_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/19_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/19_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/19_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/19_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/19_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/19_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/19_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/20_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/20_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/20_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/20_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/20_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/20_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/20_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/21_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/21_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/21_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/21_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/21_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/21_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/22_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/22_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/22_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/22_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/22_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/22_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/23_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/23_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/23_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/23_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/23_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/23_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/23_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/24_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/24_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/24_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/24_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/24_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/24_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/24_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/24_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/25_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/25_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/25_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/25_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/25_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/25_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/25_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/26_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/26_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/26_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/26_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/26_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/26_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/26_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/26_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/27_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/27_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/27_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/27_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/27_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/27_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/27_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/27_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/28_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/28_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/28_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/28_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/28_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/29_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/29_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/29_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/29_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/29_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/29_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/30_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/30_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/30_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/30_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/30_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/30_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/30_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/30_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/30_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/30_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/31_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/31_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/31_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/31_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/31_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/31_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/31_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/31_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/31_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/31_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/31_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/31_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/32_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/32_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/32_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/32_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/32_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/32_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/32_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/32_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/32_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/32_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/33_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/33_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/33_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/33_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/33_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/33_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/34_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/34_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/34_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/34_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/34_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/34_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/34_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/34_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/34_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/34_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/34_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/35_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/35_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/35_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/35_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/35_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/35_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/35_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/35_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/35_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/35_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/36_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/36_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/36_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/36_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/36_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/36_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/36_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/36_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/37_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/37_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/37_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/37_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/37_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/37_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/37_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/37_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/37_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/37_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/37_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/37_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/38_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/38_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/38_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/38_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/38_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/38_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/38_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/39_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/39_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/39_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/39_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/39_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/39_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/39_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/40_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/40_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/40_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/40_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/41_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/41_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/41_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/41_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/41_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/41_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/42_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/42_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/42_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/42_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/43_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/43_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/43_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/43_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/43_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/44_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/44_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/44_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/45_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/46_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/46_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/46_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/46_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/46_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/46_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/47_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/47_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/47_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/classes.png không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_23.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-7_24.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_23.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-6_24.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_23.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-5_24.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_23.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-4_24.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_23.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-3_24.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_23.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-2_24.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_23.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/-1_24.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_23.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/0_24.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/1_23.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/2_22.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/3_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/4_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/5_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/6_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/7_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/8_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/9_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/10_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/11_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/11_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/11_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/11_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/11_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/11_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/11_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/11_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/11_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/11_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/11_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/11_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/11_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/11_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/11_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/11_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/11_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/11_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/11_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_17.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_18.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_19.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/12_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/13_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/13_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/13_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/13_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/13_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/13_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/13_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/13_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/13_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/13_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/13_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/13_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/13_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/13_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/13_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/13_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/14_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/14_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/14_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/14_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/14_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/14_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/14_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/14_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/14_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/14_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/14_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/14_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/14_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/14_20.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/14_21.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/15_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/15_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/15_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/15_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/15_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/15_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/15_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/15_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/15_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/15_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/15_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/15_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/15_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/16_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/16_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/16_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/16_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/16_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/16_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/16_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/16_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/16_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/16_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/16_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/16_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/16_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/16_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/17_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/17_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/17_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/17_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/17_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/17_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/17_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/17_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/17_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/17_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/17_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/17_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/17_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/17_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/17_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/18_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/18_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/18_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/18_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/18_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/18_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/18_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/18_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/18_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/18_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/18_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/18_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/18_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/19_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/19_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/19_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/19_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/19_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/19_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/19_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/19_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/19_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/19_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/19_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/19_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/20_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/20_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/20_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/20_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/20_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/20_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/20_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/21_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/21_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/21_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/21_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/21_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/21_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/22_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/22_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/22_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/22_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/22_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/22_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/23_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/23_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/23_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/23_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/23_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/23_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/23_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/24_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/24_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/24_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/24_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/24_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/24_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/24_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/24_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/25_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/25_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/25_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/25_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/25_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/25_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/25_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/26_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/26_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/26_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/26_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/26_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/26_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/26_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/26_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/27_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/27_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/27_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/27_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/27_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/27_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/27_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/27_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/28_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/28_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/28_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/28_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/28_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/29_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/29_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/29_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/29_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/29_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/29_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/30_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/30_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/30_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/30_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/30_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/30_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/30_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/30_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/30_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/30_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/31_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/31_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/31_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/31_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/31_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/31_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/31_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/31_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/31_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/31_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/31_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/31_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/32_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/32_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/32_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/32_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/32_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/32_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/32_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/32_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/32_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/32_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/33_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/33_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/33_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/33_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/33_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/33_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/34_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/34_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/34_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/34_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/34_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/34_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/34_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/34_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/34_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/34_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/34_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/35_-6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/35_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/35_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/35_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/35_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/35_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/35_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/35_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/35_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/35_16.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/36_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/36_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/36_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/36_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/36_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/36_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/36_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/36_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/37_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/37_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/37_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/37_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/37_6.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/37_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/37_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/37_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/37_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/37_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/37_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/37_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/38_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/38_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/38_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/38_12.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/38_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/38_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/38_15.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/39_7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/39_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/39_9.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/39_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/39_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/39_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/39_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/40_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/40_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/40_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/40_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/41_-1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/41_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/41_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/41_11.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/41_13.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/41_14.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/42_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/42_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/42_4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/42_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/43_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/43_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/43_1.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/43_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/43_8.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/44_-7.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/44_-2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/44_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/45_0.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/46_-5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/46_-4.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/46_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/46_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/46_5.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/46_10.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/47_-3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/47_2.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/47_3.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/core.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets/horizon/land.png không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/core.bin.gz không có trong bản dựng
BOXENV content/horizon/manifest.json → assets_lite/horizon/land.png không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P1_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P1_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P1_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P1_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P1_l0_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P1_l0_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P1_l1_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P1_l1_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P1_l1_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P1_l1_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P1_l2_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P1_l2_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P1_l2_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P1_l2_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P2_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P2_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P2_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P2_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P2_l0_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P2_l0_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P2_l1_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P2_l1_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P2_l1_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P2_l1_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P2_l2_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P2_l2_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P2_l2_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P2_l2_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P3_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P3_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P3_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P3_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P3_l0_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P3_l0_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P3_l1_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P3_l1_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P3_l1_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P3_l1_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P3_l2_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P3_l2_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P3_l2_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P3_l2_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P4_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P4_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P4_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P4_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P4_l0_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P4_l0_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P4_l1_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P4_l1_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P4_l1_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P4_l1_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P4_l2_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P4_l2_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P4_l2_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P4_l2_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P5_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P5_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P5_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P5_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P5_l0_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P5_l0_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P5_l1_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P5_l1_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P5_l1_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P5_l1_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P5_l2_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P5_l2_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P5_l2_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P5_l2_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P6_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P6_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P6_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P6_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P6_l0_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P6_l0_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P6_l1_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P6_l1_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P6_l1_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P6_l1_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P6_l2_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P6_l2_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P6_l2_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P6_l2_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P7_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P7_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P7_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P7_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P7_l0_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P7_l0_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P7_l1_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P7_l1_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P7_l1_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P7_l1_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P7_l2_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P7_l2_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P7_l2_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P7_l2_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P8_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P8_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P8_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P8_l0_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P8_l0_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P8_l0_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P8_l1_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P8_l1_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P8_l1_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P8_l1_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P8_l2_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P8_l2_f0.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets/npc4_P8_l2_f1.glb không có trong bản dựng
BOXENV content/npc4/expand.json → assets_lite/npc4_P8_l2_f1.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/phuong_do_male.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/phuong_do_female.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/hai_dang_male.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/hai_dang_female.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/long_van_male.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/long_van_female.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/anh_trang_bien_male.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/anh_trang_bien_female.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/pho_cang_male.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/pho_cang_female.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/cong_so_male.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/cong_so_female.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/tet_male.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/tet_female.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/trung_thu_male.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/trung_thu_female.glb không có trong bản dựng
BOXENV js/assets.js → assets/N1_Nam.glb không có trong bản dựng
BOXENV js/assets.js → assets/N1_Nu.glb không có trong bản dựng
BOXENV js/assets.js → assets/lechan.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/phuong_do_male.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/phuong_do_female.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/hai_dang_male.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/hai_dang_female.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/long_van_male.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/long_van_female.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/anh_trang_bien_male.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/anh_trang_bien_female.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/pho_cang_male.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/pho_cang_female.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/cong_so_male.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/cong_so_female.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/tet_male.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/tet_female.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/trung_thu_male.glb không có trong bản dựng
BOXENV js/assets.js → assets/n2/trung_thu_female.glb không có trong bản dựng
BOXENV js/assets.js → assets/lechan.glb không có trong bản dựng
BOXENV js/assets.js → assets/lechan.glb không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/music/music-dawn.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/music/music-dawn.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/music/music-evening.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/music/music-evening.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/music/music-afternoon.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/music/music-afternoon.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/music/music-night.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/music/music-night.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/music/music-complete.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/music/music-complete.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/music/music-quest.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/music/music-quest.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/music/music-rain.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/music/music-rain.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/music/music-mist.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/music/music-mist.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_001.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_001.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_002.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_002.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_003.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_003.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_004.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_004.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_005.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_005.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_006.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_006.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_007.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_007.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_008.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_008.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_009.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_009.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_010.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_010.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_011.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_011.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_012.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_012.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_013.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_013.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_014.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_014.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_015.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_015.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_016.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_016.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_017.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_017.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_018.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_018.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_019.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_019.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_020.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_020.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_021.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_021.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_022.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_022.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_023.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_023.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_024.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_024.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_025.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_025.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_026.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_026.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_027.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_027.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_028.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_028.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_029.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_029.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_030.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_030.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_031.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_031.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_032.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_032.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_033.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_033.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_034.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_034.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_035.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_035.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_036.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_036.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_037.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_037.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_038.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_038.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_039.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_039.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_040.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_040.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_041.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_041.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_042.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_042.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_043.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_043.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_044.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_044.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_045.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_045.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_046.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_046.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_047.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_047.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_048.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_048.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_049.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_049.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_050.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_050.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_051.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_051.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_052.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_052.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_053.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_053.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_054.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_054.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_055.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_055.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_056.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_056.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_057.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_057.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_058.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_058.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_059.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_059.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_060.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_060.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_061.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_061.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_062.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_062.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_063.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_063.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_064.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_064.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_065.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_065.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_066.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_066.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_067.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_067.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_068.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_068.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_069.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_069.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_070.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_070.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_071.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_071.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_072.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_072.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_073.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_073.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_074.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_074.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_075.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_075.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_076.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_076.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_077.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_077.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_078.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_078.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_079.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_079.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_080.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_080.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_081.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_081.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_082.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_082.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_083.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_083.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_084.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_084.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_085.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_085.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_086.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_086.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_087.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_087.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_088.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_088.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_089.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_089.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_090.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_090.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_091.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_091.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_092.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_092.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_093.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_093.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_094.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_094.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_095.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_095.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_096.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_096.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_097.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_097.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_098.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_098.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_099.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_099.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_100.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_100.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_101.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_101.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_102.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_102.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_103.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_103.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_104.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_104.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_105.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_105.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_106.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_106.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_107.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_107.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_108.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_108.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_109.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_109.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_110.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_110.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_111.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_111.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_112.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_112.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_113.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_113.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_114.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_114.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_115.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_115.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_116.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_116.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_117.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_117.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_118.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_118.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_119.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_119.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_120.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_120.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_121.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_121.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_122.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_122.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_123.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_123.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_124.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_124.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_125.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_125.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_126.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_126.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_127.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_127.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_128.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_128.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_129.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_129.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_130.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_130.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_131.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_131.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_132.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_132.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_133.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_133.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_134.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_134.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_135.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_135.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_136.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_136.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_137.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_137.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_138.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_138.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_139.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_139.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_140.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_140.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_141.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_141.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_142.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_142.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_143.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_143.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_144.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_144.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_145.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_145.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_146.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_146.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_147.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_147.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_148.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_148.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_149.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_149.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/voice/hp_voice_150.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/voice/hp_voice_150.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-accept.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-accept.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-bicycle-bell.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-bicycle-bell.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-book-close.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-book-close.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-book-open.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-book-open.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-brake.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-brake.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-bus-horn.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-bus-horn.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-button.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-button.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-camera.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-camera.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-car-horn.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-car-horn.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-complete.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-complete.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-cyclo.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-cyclo.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-delivery-bag.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-delivery-bag.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-dog.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-dog.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-engine-start.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-engine-start.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-engine-stop.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-engine-stop.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-fan.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-fan.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-foot-puddle-01.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-foot-puddle-01.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-foot-puddle-02.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-foot-puddle-02.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-foot-puddle-03.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-foot-puddle-03.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-foot-stone-01.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-foot-stone-01.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-foot-stone-02.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-foot-stone-02.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-foot-stone-03.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-foot-stone-03.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-foot-tile-01.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-foot-tile-01.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-foot-tile-02.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-foot-tile-02.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-foot-tile-03.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-foot-tile-03.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-gust.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-gust.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-impact-car.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-impact-car.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-impact-person.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-impact-person.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-jump-land.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-jump-land.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-knock.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-knock.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-level.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-level.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-map.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-map.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-marker.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-marker.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-money.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-money.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-moto-horn-01.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-moto-horn-01.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-moto-horn-02.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-moto-horn-02.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-moto-horn-03.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-moto-horn-03.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-notify.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-notify.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-page.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-page.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-rain-tin.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-rain-tin.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-rain-umbrella.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-rain-umbrella.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-ship-horn.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-ship-horn.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-shop-bell.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-shop-bell.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-shutter.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-shutter.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-tea.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-tea.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-thunder.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-thunder.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/sfx/sfx-wet-tires.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/sfx/sfx-wet-tires.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/ambience/ambience-harbour.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/ambience/ambience-harbour.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/ambience/ambience-market.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/ambience/ambience-market.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/ambience/ambience-rain.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/ambience/ambience-rain.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/ambience/ambience-station.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/ambience/ambience-station.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/ambience/ambience-street.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/ambience/ambience-street.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets/audio/ambience/ambience-thunder.ogg không có trong bản dựng
BOXENV js/audio_catalog.js → assets_lite/audio/ambience/ambience-thunder.ogg không có trong bản dựng
BOXENV js/n1_assets.js → assets/N1_Nu.glb không có trong bản dựng
BOXENV js/n1_assets.js → assets/N1_Nam.glb không có trong bản dựng
BOXENV js/world.js → assets/lechan.glb không có trong bản dựng
BOXENV js/world.js → assets/lechan.glb không có trong bản dựng
```

</details>

Claude reruns the real `node tools/build_pages.mjs` on the host at merge; release still needs the owner's approval (owner answer #6)

STATUS: GO
