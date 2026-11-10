# NX46 / NXNa — metadata D2 an toàn khi phát hành và tiêu đề Sổ

BASE: `0ed513bc29fc3bdec6c5f07badfd125d2079e228` (snapshot noibo lúc dispatch). Implementation commit: `3624393035115935f026f030cdfb217919e9ca10` — “NX46: Làm sạch metadata D2 và đổi tiêu đề Sổ”. NXNa là alias của NX46. Bằng chứng: `/work/evidence/nxna/`; lệnh, deadline và exit code nằm trong `commands.jsonl`. Đọc primer trước mọi thao tác; áp dụng phạm vi chính xác của task thay cho hướng dẫn cập nhật KNOWLEDGE.md. Đã đọc CLAUDE.md, quy tắc owner và KNOWLEDGE.md §8e; không đổi thời tiết/thế giới.

Generator giữ nguyên 198 ID / 196 symbol và thứ tự D2/D5/ICN1 = 161/24/13. Mỗi row thay hai trường đường dẫn nguồn bằng `sourceId` và `sourceHashKey` ở cuối row. `sourceId` là `PKG:id`; D2 trỏ khóa hash `D2/assets/d2-icons.svg`, D5/ICN1 trỏ khóa hash `PKG/${srcFile}` đã có trong ingestion. Mọi trường source khác, alias, group, file/sprite runtime và drawings giữ nguyên. Không thêm art hoặc mã hóa URL.

Chỉ `rows[id=so_landmarks_8].title.en` đổi từ “Collector of Street Views” thành “Collector of City Sketches”. Tiếng Việt, body, ID, thứ tự, tính duy nhất và semantics mở khóa giữ nguyên. `titles.json` vẫn là nội dung viết tay, nằm ngoài 182 đầu ra generator.

Toàn bộ 198 ánh xạ nguồn cũ được lưu trong `tests/v2/fixtures/nx46/original_source_paths.json`, đối chiếu đúng attached original-icon-provenance.json và nguồn G16a. Đường dẫn lịch sử `assets/icons/*.svg`, D5 `assets/icons_d2_gap/*.svg` và tên ICN1 `rare-*.svg` chỉ dùng để lưu vết ở fixture/báo cáo. `original_titles.json` lưu đủ văn bản trước thay đổi để kiểm bảo toàn nội dung.

Kiểm thử mới dùng public manifest và I1 include overlay từ working tree, compileRules/selectFiles thật và releaseText(...).check. Tracked paths lấy từ git ls-files -z, có filesystem fallback. Text map chứa đúng hai JSON được phát hành thuộc NX46. Không thay scanner, manifest, allowlist, baseline, asset pin hoặc kiểm thử có sẵn.

| Kiểm chứng | Kết quả / bằng chứng |
| --- | --- |
| `timeout 60s node /work/attach/NXNa-in/verify.mjs --root /work/repo --phase inputs` | 226/226, exit 0; `verify-inputs.log` |
| Lệnh trên với `--phase requires` | 16/16, exit 0; `verify-requires.log`. REQUIRES_LOG thuộc admission của host; không tạo marker giả trong lịch sử box. |
| Test NX46 đỏ trước production edits | 4 pass / 3 fail, exit 1: 222 dangling source refs, title provenance, thiếu sourceId. Cả working tree BASE và bản sao evidence-only bằng git archive đều tái hiện; `regression-red-working.log`, `regression-red-base-copy.log`, `base-overlay.json`. Không lỗi import/fixture. |
| `timeout 300s node --test --test-concurrency=1 tests/v2/nx46_so_release_metadata.test.mjs` | 7/7, 0 skip/todo; `regression-green.log` |
| Negative runtime | Xóa sprite thật khỏi selected paths tạo 200 refusal; text gốc thực sự tham chiếu asset. Literal tiêu đề cũ vẫn tạo đúng một provenance refusal; brand scanner vẫn sạch. |
| Tái tạo trước khi ghi | generate(input) hai lần giống byte; CLI `--check` báo đúng một `DIFF assets/v2/d2-icons.json`, exit 1; `generation-before-write.log`, `generator-one-diff.log` |
| Ghi đầu ra | Chỉ write Map entry assets/v2/d2-icons.json, không dùng CLI write-all; `single-output-write.json` |
| `timeout 300s node tools/v2/gen_so16.mjs --input /work/attach/NXNa-in/design --check` | 182 files / 0 differences, exit 0; `generator-final-check.log` |
| 181 đầu ra khác | So sánh từng byte với git show BASE:file; 181/181 bằng nhau, drift độc lập: không có; `generation-proof.json`, `scope-audit.json` |
| `timeout 300s node --test tests/v2/g16a_ingestion.test.mjs` | 3/3, exit 0; `ingestion-explicit.log`; test và source fixture G16a nguyên byte |
| Source hashes và semantics | 42 hash hiện có giữ nguyên; mọi sourceHashKey có trong ingestion. 13 ICN1 exact additions, 14 collectible kites, 16 fish được dùng và sáu icon sea dự trữ giữ nguyên. |
| Brand toàn cây | BASE/HEAD đều 0 hit / 0 waiting / 0 stale, 77 allowed / 75 skipped giống nhau; cả hai lệnh timeout 180s exit 0. `brand-base.log`, `brand-final.log`, `brand-comparison.json`; changed-file scanBrandText và checkContent thật trong test mới. |
| Selector | Preview timeout 120s: full:false, 140/1261 tệp. Run timeout 1800s hoàn tất trong khoảng 964s, exit 1: 1438 pass / 19 fail / 22 skip. Cả 19 failure thuộc bảy tệp đều tái hiện cùng tên trên BASE; không có failure mới. `selector-preview.log`, `selector-run.log`, `inherited-failures-comparison.json`. Không chạy full suite. |
| I1 rawErrors | Sau commit implementation, mỗi planI1InternalBuild BASE/HEAD chạy riêng dưới timeout 1200s, cả hai exit 0 (lập kế hoạch, không phải build đạt). Raw errors 4945 → 4722; owned 223 → 0: bỏ đúng 222 reference refusal của catalogue và một title provenance. Multiset HEAD là tập con BASE theo identity gồm messageSha256; 0 identity mới, mọi identity không owned giữ nguyên. Bỏ ASSETS_SHA/fallback, không rebaseline. `i1-base.json.gz`, `i1-head.json.gz`, `i1-comparison.json`, `i1-identity-comparison.log`. |
| Scope / whitespace / Provides | Verifier `--phase all --base BASE` dưới timeout 60s: 255/255, exit 0; 16 REQUIRES, 6 Provides và bảy changed paths (gồm report chưa tracked khi kiểm). Scope audit: đúng allowlist, chín protected files nguyên byte, 181 generated outputs nguyên byte. Git diff --check và diff --stat BASE dưới timeout 30s: xem `whitespace-working.log`, `whitespace-patch.log`, `final-stat.log`; `verify-final.log`, `scope-audit.json`. |

Dòng tổng kết nguyên văn của lệnh `timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run`:

```text
TEST_SELECT pass=1438 fail=19 files=140 ms=963573 skip=22
```

Các lỗi selected đã tái hiện cùng tên trên bản sao BASE: E10 host path trong tests/npc5/nk1b.test.mjs; SENS1 ghim hash js/jobs4/port/crane.js; G3a/G3c NX21_CRANE_LAYOUT tại 390x844; I1d online queue không tìm thấy row; NX21 mutation/positive-control/source-export/proof-matrix thất bại tiếp từ NX21_CRANE_LAYOUT; NX34b thiếu pinned revision `60351fe1b63ffe550d243cd8e40ca925f8bc1599`. Log: `base-e10.log`, `base-sensitive-sites.log`, `base-g3-isolation.log`, `base-i1d-online.log`, `base-nx21.log`, `base-nx34b.log`. BASE copy lấy regular files bằng git archive; census dùng external index read-tree BASE; ESM resolver chỉ chia sẻ dependency đã cài cho các lượt cần dependency, không thay source/test. `base-tree.txt` và `base-overlay.json` lưu snapshot/overlay; bản sao materialized được dọn sau kiểm để không đóng gói cả repo vào evidence. Không sửa hoặc nới các assertion đó.

| SHA-256 | Giá trị |
| --- | --- |
| D2 sprite nguồn | `a4858cfceb63bf361ee6c1ec4e8e57c858cec5b2f78284a049b6453b3d333a64` |
| Sprite runtime giữ nguyên | `14851c4b37fb5c4d052618d66ad70f4d67d54d44577caa5f962ecb10df42b8b8` |
| Bản đồ ingestion.sourceHashes (JSON.stringify) | `670ceeb888ecfe10aaedecce096b0f3ea48f0d698088342be073d28d68d54039` |
| Generator mới | `b4b83fa18114c646aae31f72e6be8fb1f68c66fbc3bf6689fe41c8462234dfa6` |
| Manifest mới | `dbacb00c1344f94a27a938422795795cde84a0dbcd38dcac81d932d548d97bf4` |
| Titles mới | `0a2ae7fd5c3449d73267288dbf6c87c22f27386a765a6433692ce4d8934145a0` |
| Source fixture G16a giữ nguyên | `aa6417d5a725b214f8468db367ce50d98582573fd90e5b6480d9de9f50609b4e` |

Ghi chú sẵn để nối vào handbook: metadata lưu nguồn của D2 dùng identity cùng khóa hash đã kiểm, không đưa URL design chưa phát hành vào catalogue runtime. Chạy gate ref bằng selected paths của public manifest + I1 overlay và giữ negative xóa sprite thật. Sổ titles là nội dung viết tay; quét brand không thay cho provenance checkContent. Dùng fixture G16a ICN1-complete để tái tạo portable, so 182 outputs nhưng chỉ ghi đầu ra được owner cho phép.

Ngoài phạm vi, HEAD vẫn có 4722 raw errors (gồm một ASSETS_SHA); sau policy cũ còn 1949 lỗi planner. Ví dụ giữ nguyên: provenance js/gfx/street/index.js, sign js/gfx/street/sign_atlas.js, source-context js/act3d/textures.js, reference content/audio/manifest.json và import js/gfx/kits/worker.js. Đây vẫn là refusal thật, không được miễn hay rebaseline trong NX46.

Kiểm tra primer sau commit: `timeout 2400s node /work/attach/primer/accept_check.mjs --tag NX46 --spec /in/task.md --report docs/NX46_REPORT.md --tests-timeout-sec 1800 --out /work/evidence/nxna/accept-check.json`; log tại `accept-check.log`. Self-review cuối tại `/work/evidence/nxna/self_review.md`.

Activities tabs, Board API v1 và fishing/kite hold split giữ nguyên theo allowlist. Không world/render edit; diag.mjs, tour và GPU screenshot: N/A. Không cài dependency, gọi agent con, push hoặc deploy. Kết quả NX46 không tuyên bố toàn bộ release/internal build đã xanh; các lỗi ngoài phạm vi tiếp tục bị checker hiện hành từ chối.

STATUS: GO
