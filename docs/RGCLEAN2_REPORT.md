# RGCLEAN2 — báo cáo admission và sửa hồ sơ nghiệm thu

RGCLEAN2_DECIDED: NO_CANDIDATE
MERGE_ADVICE: HOLD

Admission thất bại trước khi sửa mã: `content/audio/manifest.json:3` ghim audio storage commit `c3e24bd19b5f79b30cd3c4ba2dbe13dafdd778ea`, nhưng object này không có trong kho hoặc alternate được giao. Cả hai plan BASE có đúng 43 source refusal trong đầu vào, cộng 1.309 lỗi âm thanh. A1 đòi BASE đỏ do source, không do import/assets; điều kiện đó không đạt. Theo “NO_CANDIDATE until admission” và “Outside scope blocks GO”, không tạo candidate hoặc diễn tập lật cờ.

BASE: `dd51096e214a871308a1cf86818cf8d0b78e58ab`. Commit kiểm toán tiếng Việt: `396cd8d20d8c570c89c6d026800d584527a52172`; đây là commit rỗng, không phải candidate A2. Cây BASE và commit kiểm toán rỗng cùng `cd086838112f891f7840688bc33083d8e9e12283`. Commit sửa hồ sơ sau nghiệm thu chỉ thêm báo cáo trong docs; không phải candidate nguồn. FINAL_CANDIDATE: NONE. RELEASE: NONE. Không có FLIP hoặc bản export cờ. Bằng chứng chính: `/work/evidence/rgclean2/`; báo cáo đầy đủ ở cả `/work/evidence/RGCLEAN2_REPORT.md` và `docs/RGCLEAN2_REPORT.md`.

## Đầu vào và hợp đồng

Đã đọc primer trước các nguồn khác; đối chiếu CLAUDE/KNOWLEDGE phần release/text, TEXT_RULE của TXP1, inputs/ownership/sites, RGBUILD report/review, báo cáo và follow-up RG1/RG4a/RG4b/RG4d/RG4e/TXP2b/TXP2c. Chỉ có một source snapshot; không lấy lịch sử hoặc mạng. 37 kiểm tra REQUIRES/checksum/input/log được ghi ở `admission.json`, đều đạt; kết luận admission sau planner nằm riêng trong `admission-final.json` là FAIL. Provides: none.

Ownership input có `NOIBO_MERGED NQNAME de5a85eb2 14:28`. Đã đọc RG4b-FOLLOWUP: school/uppercase đã hoàn nguyên ở lịch sử; không áp lại hoặc tuyên bố đã re-prove bản sửa trong lượt chưa được nhận này. Dữ liệu ownership ghi GSAMPFFU sở hữu gfx, không phải js/lm/kit.js; CIFIX83 và TRJAMS2 không chồng WRITE_SET được giao. Không có queue điều phối sống để refresh trong snapshot offline; bản ownership đính kèm được giữ ở `inputs/ownership.json`. Không có sửa mã nên không phát sinh chồng quyền.

Quyết định cờ release được ghi tại `A/owner/SPEC_RGCLEAN.md:13`: NQ/SCHOOLS/v2 ON, sync OFF. `A/owner/V2DEFRF.md:12` và `A/owner/CUT_REL1711.md:77` giữ noibo defaults OFF, chỉ lật trong nhánh phát hành. Cả bốn hằng trong cây làm việc vẫn false. Bản gate E giữ nguyên assertion cờ độc lập; chỉ thay oracle plan bằng bốn diagnostic facade chính xác theo task. `gate-oracle-diff.txt` lưu diff đó.

Môi trường đã xác nhận: Node v24.21.0, esbuild 0.28.2, Chromium 156.0.8078.73, playwright-core 1.48.2. Có server/node_modules đã cấp; không cài gói. Không trình duyệt/GPU/hiệu năng nào được đo.

## Asset admission và lỗi chặn

`GIT_ALTERNATE_OBJECT_DIRECTORIES=/work/attach/RGCLEAN-assets/objects` được truyền cho planners/tests. Không chép pack, không tạo object/ref giả hoặc thay pin.

- SHA256SUMS: 5/5 tệp khớp, gồm pack/index/reverse-index/snapshot/verification.
- ASSETS_SHA: `0120be106238e95d8db230ce960061a1defa15ec`; tree `c0a9e2c3996cea54c5028dd92120e601f9fa451e` khớp.
- 2.798 entry, tổng 1.648.302.708 byte; tất cả blob tồn tại và size khớp.
- Đủ 2.577 object trong index: 2.544 blob + 32 tree + 1 commit; không thiếu object của snapshot này.
- Audio storage commit riêng `c3e24bd19b5f79b30cd3c4ba2dbe13dafdd778ea` trả nguyên văn `missing` qua `git cat-file --batch-check`. Batch process exit 0 không có nghĩa object tồn tại; dữ liệu kết quả xác nhận nó thiếu.

`assets-sha256.log`, `assets-verification.json`, `asset-object-inventory.json`, `assets-tree.txt` và `required-storage-objects.json` giữ bằng chứng. Audio manifest có 218 mục/436 biến thể. Cả 436 đường dẫn và size cũng có tại ASSETS_SHA hiện hành (`audio-availability.json`), nhưng điều đó không chứng minh tree hoặc provenance của commit âm thanh đã ghim. Không dùng availability tại pin khác để thay input A1.

Lỗi ngoài scope phân rã chính xác: 1 thiếu audio storage commit + 436 thiếu biến thể theo commit đó + 872 tham chiếu âm thanh không có trong plan = 1.309. Để nhận lại việc, cần bổ sung object closure thật của audio storage commit này, cùng checksum/snapshot/verification được refresh. Không cần sửa manifest hoặc đổi ASSETS_SHA để né lỗi.

## Plan BASE và 39 dòng còn lại

Lệnh nguyên văn và exit ở `commands.md`. A1 dùng gate đính kèm, `timeout -k 5s 900s node --test E/rgclean2_gate.test.mjs`, commit BASE, ngày cố định 2026-11-14. Exit 1: 1 assertion cờ đạt, 2 assertion plan trượt; 0 cancelled/skip/todo. Mỗi plan đọc commit, không đọc source sửa dở.

| Dự án | Số tệp plan | Tổng lỗi | Source | Ngoài source |
|---|---:|---:|---:|---:|
| phocang | 3.963 | 1.352 | 43 | 1.309 |
| haiphong3d | 3.963 | 1.352 | 43 | 1.309 |

Hai mảng lỗi thô bằng nhau, giữ nguyên thứ tự và số lần lặp trong `base/plan_phocang.json` và `base/plan_haiphong3d.json`. Multiset 43 dòng source khớp chính xác `A/sites.json`, gồm expression/reason/vị trí và duplicate. Không lọc lỗi khi assertion plan. `plans-summary.json`, `baseline-census.json` và log thô `base-gate.tap` ghi kết quả.

39 dòng mục tiêu trong 18 nguồn vẫn CHƯA SỬA: RG4a 6, RG4b 14, RG4d 15, RG4e 4. Số đã sửa = 0. Bốn dòng RG1 facade hoãn vẫn nguyên byte và nguyên diagnostic:

```text
js/facade_atlas.js:417:16: source-context: Unresolved member t
js/facade_atlas.js:417:64: source-context: Unresolved member t
js/facade_atlas.js:1207:26: source-context: Unresolved member t
js/facade_atlas.js:1207:26: source-context: Unresolved member t
```

Không có proof canvas/parity/negative control hoặc final/release gate được tuyên bố đạt. Các việc đó phụ thuộc admission và còn phải làm trong lượt có đủ input.

## Tests, selector và pin census

Baseline năm tệp FLAG-PIN chạy đúng loader `--import ./tests/net/register.mjs`, `--test-concurrency=1`, deadline 900 s: exit 1, 52 ca = 51 đạt/1 trượt/0 skip/0 cancelled. Ca trượt là `legacy storage, cells, event and supplementary literal keys equal live NQ`, assertion `tests/schoolpack/sp_nq_drift.test.mjs:19`, actual=false, expected=true. Đây là lần chạy BASE trong cây chưa sửa, không phải so sánh candidate hoặc release. Không sửa assertion khóa lưu trữ; giữ nguyên payload trong `base-flag-tests.tap`.

Selector read-only được chạy lại trên cây không đổi, full=false, changed=0, selected=0/1.799. Preview 766/245 server trong input không phải kết quả chạy của lượt này. Dòng runner nguyên văn:

```text
TEST_SELECT_INFO base=dd51096e214a871308a1cf86818cf8d0b78e58ab changed=0 selected=0/1799 full=no graph_ms=5185 parsed=5184 reparsed=5184
TEST_SELECT pass=0 fail=0 files=0 ms=0
```

Hai lệnh selector exit 0. Đây chỉ là xác nhận không có delta; KHÔNG thay cho A4 tại FLIP. Không chạy full suite. Không có failed candidate CASES để replay; cũng không miễn lỗi theo filename hoặc coi BASE-RED là pass.

Đã kiểm TẤT CẢ 77 source pin của `content/gfx/material_residency.json`, không dừng tại mapdata hoặc lỗi đầu: 76 nguồn repo có SHA khớp pin và byte bằng BASE; 0 stale, 0 source repo thiếu, 0 nguồn mới stale. Một input ngoài repo `XB1/types_core.json.gz` không có ở cả BASE lẫn hộp, ghi rõ unavailable, không gọi là hash pass. Xem `residency-pin-census.json` cho toàn bộ 77 hàng. Facade, residency manifest, kits, RING/AO và các tệp checker/rules/baseline/flags/assets đều bằng BASE.

A5 baseline tools: brand exit 0 (0 hits, 77 allowed, 0 stale; content 0 hits/36 files); waterbfs exit 0, đủ 5 điểm tới được. Ảnh `water_debug.png` do tool tạo đã chuyển vào E. `node --check` đủ 26 tệp WRITE_SET và `git diff --check` exit 0. Không chạy diag browser vì không có candidate đã admission; tier/GPU không có số đo. Đây là phần A5 chưa chạy, không phải PASS tổng.

## Phạm vi, bảo toàn và việc còn lại

Không sửa tệp nào trong 26 đường dẫn WRITE_SET; 10.473 tệp protected ngoài WRITE_SET đều khớp hash đầu lượt. Trước vòng sửa nghiệm thu, trackedDiff=[], untracked=[], protectedChanged=[], writeSetChanged=[]; commit kiểm toán rỗng không đổi tree. Sau yêu cầu sửa lỗi report_missing của người dùng, chỉ thêm `docs/RGCLEAN2_REPORT.md` ngoài WRITE_SET ban đầu. `scope-final.json` và `commit-proof.json` ghi cây cuối và ngoại lệ báo cáo được yêu cầu này; 26 tệp WRITE_SET và 10.473 tệp protected có sẵn đều giữ nguyên byte. Không sửa generated, checker, rules, manifests, baselines, flags, assets hoặc KNOWLEDGE. Không tác tử con, network/fetch/push/deploy, gói cài thêm, server hoặc Chrome được mở. Không còn tiến trình gate/test của lượt đang chạy.

Hash các tệp cổng quan trọng, nguyên byte so với BASE:

| Tệp | SHA-256 |
|---|---|
| `tools/build_pages.mjs` | `d2e6f58a0048687b45f48a09c16b47c1412eb44ec1a3021676ed0070d67fc652` |
| `tools/source_text_context.mjs` | `fbffaddf73bcb06218286d3fae275dc4f026778eccd26059350235361687ceb6` |
| `tools/pre_c2c_content.mjs` | `69c24a36c9c42b94e68cbca452a8d6f50d7a5ce9540d67cc1fccf291d70033ec` |
| `tools/pano_loop/sign_generic.mjs` | `0907f3d6fbe29eb4b532e82c672a7c0cce8a84e80ed0b111180fa06ce2d50c84` |
| `tools/pages_manifest.json` | `9677f4706ca9f55bbf307f5c49aa3e414473fb0097f0e2bb46e11d642a0a6263` |
| `tools/pages_sign_baseline.json` | `4fbe2bf1b42986ba9158e02e496da39cd7eb75f02b6a35733e66d676bc41acad` |
| `js/shared/ui_text.js` | `cdfa2bc53196f38b3e9da0fafd608020d057db8ad73c32d6c951cdd646533e89` |
| `js/shared/board_text.js` | `608096c62c13fa14562ab8690146ccbeb086d18d468f6abb68d2d822023cc7df` |

A1 chưa đạt pure-source BASE RED và không có final/release GREEN; A2 không có source candidate/FLIP/RELEASE; A3 không có hai cây đã sửa; A4 không có release selector/replays; A5 thiếu diag. Các E-only canvas/negative controls, school/uppercase re-proof, FLAG-PIN truth tables và RG/CIFIX adaptations chưa thực hiện. Không có test bị xóa/bỏ qua/nới assertion.

TRJAM: N/A, chỉ được giao text; toàn bộ traffic/harness/oracles/inputs/RNG nguyên byte. Không có claim hiệu năng hoặc traffic được suy từ CPU.

Bài học bàn giao: kiểm ASSETS_SHA đầy đủ vẫn chưa đóng dependency object của planBuild; manifest âm thanh có storageSha độc lập. Dispatch cần cấp đủ từng pin mà planner thật đọc, không chỉ commit asset chính. Khi nhận lại, giữ BASE/WRITE_SET/phân tách facade đã duyệt, bổ sung closure âm thanh thật, chạy admission lại rồi mới sửa 39 dòng và diễn tập cờ. Không xuất khẩu commit lật cờ.

Self-review từng TASK/A1–A5 ở `rgclean2/self_review.md`; mọi bước không chạy được ghi FAIL/UNRUN, không dùng các kiểm tra BASE xanh để cấp GO. Commit kiểm toán và đầu vào đã ghim đủ để tiếp tục từ chứng cứ hiện có.

## Vòng sửa sau nghiệm thu của hộp

Hộp gọi mặc định `node /work/attach/primer/accept_check.mjs --tag RGCLEAN2` và báo `report_missing: docs/RGCLEAN2_REPORT.md` (bằng chứng gốc `/work/evidence/accept/round1.txt`). Lượt trước chỉ chạy thành công với override `--report ../evidence/RGCLEAN2_REPORT.md`; kết quả đó không chứng minh lệnh mặc định tìm được báo cáo. Đây là thiếu sót hồ sơ của lượt trước.

Theo yêu cầu sửa cụ thể này, bổ sung tệp thường `docs/RGCLEAN2_REPORT.md`, nội dung đồng nhất với báo cáo ngoài repo. Không sửa helper nghiệm thu, spec, manifest, pin, source hoặc test. Tệp docs là ngoại lệ duy nhất ngoài WRITE_SET, được yêu cầu trực tiếp trong vòng nghiệm thu; không phải nới phạm vi sửa sản phẩm. Bản ghi trước vòng sửa được giữ trong `rgclean2/accept-followup/original-*`.

Đã kiểm lại hai storage pin qua `git cat-file --batch-check` với alternate được giao: asset pin tồn tại, audio pin vẫn trả `missing`. Lý do NO-GO và 0/39 dòng sửa không đổi. Commit thêm báo cáo: `27dbe6af36ea6bbb541af2440d76f0b1f0342158`; commit này chỉ thêm một tệp docs. Commit hoàn tất hồ sơ và tree SHA được ghi trong `rgclean2/commit-proof.json` để tránh tự tham chiếu SHA trong chính báo cáo.

Sau commit, chạy đúng lệnh mặc định từ `/work/repo`:

```sh
node /work/attach/primer/accept_check.mjs --tag RGCLEAN2
```

Lệnh được bọc `timeout -k 5s 900s`, exit 0; kết quả nguyên văn:

```text
ACCEPT_SUMMARY ok=1 status=NO-GO fails=-
```

Không có warning; helper nhận `docs/RGCLEAN2_REPORT.md`. Log/exit lần xác nhận này: `rgclean2/accept-followup/default-initial.log` và `.exit`; lần kiểm sau commit hoàn tất dùng `default-final.log` và `.exit`. Đã so lại SHA-256 của đủ 10.473 tệp protected và 26 tệp WRITE_SET: 0 thay đổi; diff với BASE chỉ có báo cáo docs. Kết quả kiểm hồ sơ không chứng nhận A1–A5 hoặc cấp GO sản phẩm.

STATUS: NO-GO: thiếu object closure của audio storage commit c3e24bd19b5f79b30cd3c4ba2dbe13dafdd778ea; admission thất bại, NO_CANDIDATE
