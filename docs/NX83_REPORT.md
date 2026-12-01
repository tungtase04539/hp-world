NXSe / NX83 — vòng đời child và scratch của release tests

Dispatch: `99b53889693a5c3ac6e73214de4e26e7716233f8` (snapshot một root commit). Facts attachment tại `befe55662fe198a2a87de5d15e347495db5896dc`; source pins chỉ là chẩn đoán. Bằng chứng: `/work/evidence/nxse/`. Primer, CLAUDE.md và phần KNOWLEDGE.md liên quan đã đọc; không sửa các tệp đó.

Đã xác minh SHA-256 và kích thước của 19 mục trong MANIFEST.json, 13 raw CI records có sẵn và mười REQUIRES. Ba retry logs được manifest ghi rõ không có; không dựng lại. Merge evidence từ contracts.json đã xác minh hash:

```text
NOIBO_MERGED REL1 ab751176 02:32
NOIBO_MERGED REL2 259fa45d 20:10
```

Node `v24.21.0`, Git `2.39.5`, quota 4 CPU, cgroup memory.max `6979321856` byte (6656 MiB). Số CPU/memory của host không thay thế giới hạn cgroup. Không chạy browser/GPU, full suite, cài gói, push hoặc sửa producer/policy.

Pilot original, trước sửa: `node --test --test-concurrency=1 --test-reporter=tap tests/pages/rel1_headers.test.mjs tests/pages/rel2_release_blockers.test.mjs`, bọc `timeout -k 10s 900s`, exit 0, 244939 ms; 23 tên, 22 pass, 1 skip cũ. RSS tree lấy mẫu tối đa 1835868160 byte; memory.current tối đa 2844893184 byte. Pilot được đo trước T+15; tệp budget được ghi khoảng T+17. Không có artifact chứng minh budget đã được ghi đúng T+15; đây là giới hạn thời điểm của audit. Dự toán ma trận 92–100 phút, chừa 30 phút selector và 5 phút báo cáo.

Không tái hiện được SIGKILL lịch sử: retry header của `544dd32` vẫn lỗi SIGKILL sau 171326 ms; retry blocker của cùng run xanh. Retry của `f849c84` xanh ở cả hai tệp. CI cũ không ghi RSS/cgroup; nguyên nhân OOM chưa biết. Không gọi lần retry header sau là xanh.

Base-red ban đầu được chạy trước mọi sửa existing file (bản ghi giữ tại base-red-v4.*). Sau sửa instrumentation, replay cuối dùng một checkout detached tại đúng dispatch SHA; SHA-256 của cả hai consumer và producer được kiểm trong base-red-hashes.json. Cùng byte regression/fixtures và lịch barrier đó được dùng cho bản fix và toàn bộ ma trận cuối. `/work/evidence/nxse/base-red.tap` exit 1: regression có 4 tên, 3 pass, 1 fail. Nó chạy đầy đủ original bằng Node mới, giữ child trả kết quả Git tại barrier, và cấp cấu hình ký commit/index kế thừa có chủ đích. REL1 fixture thực sự lỗi `gpg failed to sign the data`; REL2 có 7 assertion/body lỗi do inventory/index và signing, 11 pass. Đây là witness của cô lập môi trường fixture, không phải bằng chứng giải thích SIGKILL. Các lần thử instrumentation cũ giữ riêng trong `base-red-v*`/`setup-error*`, không tính là witness cuối hoặc gộp coverage.

Regression và fixture cuối được băm trong `base-red-hashes.json`; cùng byte và barrier được dùng sau sửa. Commit test trước: `31f2474`. Commit sửa fixture: `4d5b76a9e21e04e33b468dbccb8697229b85e6bf`. Hiện giữ nguyên 24 dòng assertion gốc REL1 và 68 dòng REL2, hai block HEAD, predicate envSkip và helper HP_TEST_STRICT. Chỉ thêm assertion rằng refusal không tạo sibling `.tmp`.

Sửa fixture Git bằng timeout 30000 ms, killSignal SIGKILL, bỏ các biến `GIT_*` kế thừa khỏi env child, tắt config system/global, signing, hooks/templates và auto maintenance trong từng lệnh. Không đổi global Git config. REL2 đọc inventory có bound/env riêng. REL1 dùng root tuyệt đối riêng cho repo, output và sibling; cleanup cả root sau khi lệnh đồng bộ trả kết quả. REL2 cleanup root riêng bằng t.after.

Runner trong namespace fixture mới gọi nguyên hai original và producer thật; không thêm shared helper của dự án hoặc implementation thay producer. Nó scrub NODE_TEST_* và NODE_OPTIONS, dùng argv/loader rõ ràng, so đúng inventory tên/count/skip, chờ runner close/worker exit, kiểm owned descendants trước cleanup. Deadline/forced kill là lỗi. Negative controls bao gồm assertion thật trên planBuild, exit sớm 7, exit 0 thiếu kết quả đúng tên, một test pass rồi exit 9, và nhật ký bị ghi dở sau khi child đóng. Barrier split append chứng minh reader đợi bản ghi hoàn chỉnh; final read vẫn từ chối dữ liệu hỏng. Interruption là failed child riêng, không tính vào 20 lượt thành công.

Tiny text fixtures chỉ kiểm success/refusal/error cleanup, hai output độc lập, refusal audio và giữ nguyên unsafe-output guards của buildPages. Chúng không thay thế HEAD. Contention giữ đúng một fixture nhỏ ở barrier trong khi original chạy planBuild; không chạy hai full suites song song. RSS/cgroup current/peak/events và PID/worker/Git events được lưu theo từng child.

Ca chưa chứng nhận: `REL1 real HEAD release paths each get one Cache-Control even while content refuses release`. Predicate gốc đọc `content/audio/manifest.json.storageSha`, lọc `!gitHas(sha + '^{commit}')`; envSkip trả false khi đủ input hoặc HP_TEST_STRICT=1. BOX thiếu audio-storage `c3e24bd19b5f79b30cd3c4ba2dbe13dafdd778ea` và ASSETS_SHA `0120be106238e95d8db230ce960061a1defa15ec`. Không repin, tạo input giả, sửa counts 218/218 hoặc thêm skip. Ca storage HEAD bị loại khỏi claimed passing coverage và còn chờ trusted merge check.

Ma trận revision đầu (digest bdc717bb9ac3cfe31e73f190b27a527c002c90eead33640ec9c2b403b1cfa9e1) đã dừng exit 1 ở contention đầu vì reader gặp một dòng JSON đang được append. repeats-v1.json/log/exit, repeats-v1-logs và failed-matrix-source giữ nguyên. Không tính bất kỳ row cũ nào vào kết quả cuối. Commit sửa instrumentation: `0d49b7cc9403baa198a70b0016e1d6c7a72ed770`; readiness JSON publish bằng rename, reader chỉ đọc dòng hoàn chỉnh lúc writer còn sống và kiểm strict sau close. Fresh dispatch replay đã được làm lại trước ma trận mới.

Ma trận cuối dùng digest SHA-256 `936c6515fddcbae39038f1b0be3c81c9f4edb97683320bba1a7c0d925ebc52d0`, ghi trước lượt đầu tại `repeats-logs/frozen.json`. Không đổi code/helper/fixture giữa các row; không retry hoặc gộp revision. Bắt đầu 2026-11-10T21:01:34.083Z, kết thúc 2026-11-10T22:03:54.789Z. Thời gian thực tế và pilot không đòi ngân sách 160 phút.

| Tệp | Isolated | Contended | Inventory mỗi lượt |
| --- | ---: | ---: | --- |
| `rel1_headers.test.mjs` | 10/10 | 10/10 | 5 tên, 4 pass, 1 skip |
| `rel2_release_blockers.test.mjs` | 10/10 | 10/10 | 18 tên, 18 pass, 0 skip |
| `nx83_release_fixture_lifetime.test.mjs` | 10/10 | 10/10 | 4 tên, 4 pass, 0 skip |

Hai original chỉ chạy một lần đầy đủ trong mỗi lượt regression và child TAP đó được tính vào cùng 20 lượt; interruption/negative controls được ghi FAIL riêng, không tính vào 20 success rows. Toàn bộ tên, counts, skip reason, command, exit/signal, thời lượng, PID/worker events, root/output ownership và RSS/cgroup samples nằm trong `repeats.json` và `repeats-logs/*/{regression,consumers}/`. `repeat-summary.json` và `matrix-audit.json` tổng hợp kiểm tra; audit cuối có 530/530 PASS.

Inventory tên đầy đủ của revision cuối (cùng thứ tự trong TAP mỗi lượt):

| Tệp | Tên ca | Kết quả mỗi lượt |
| --- | --- | --- |
| `rel1_headers.test.mjs` | REL1 file-derived headers cover the fixture once and preserve all non-asset rules | PASS |
| `rel1_headers.test.mjs` | REL1 real HEAD release paths each get one Cache-Control even while content refuses release | SKIP cũ: ENV REL1 audio storage: missing Git audio storage commit c3e24bd19b5f79b30cd3c4ba2dbe13dafdd778ea — restore the audio manifest storageSha object; keep the catalog-count assertions for E11 (owner REL1; HP_TEST_STRICT=1 runs it anyway) |
| `rel1_headers.test.mjs` | REL1 effective headers match all rules, join duplicates, detach and distinguish segment from splat | PASS |
| `rel1_headers.test.mjs` | REL1 rejects unverified audio, excessive rule count and a 2001-character header line | PASS |
| `rel1_headers.test.mjs` | REL1 buildPages refuses a manifest-injected unhashed audio file without writing a build | PASS |
| `rel2_release_blockers.test.mjs` | REL2 R1: facade provenance is owner-recorded and passes the shipped-content guard | PASS |
| `rel2_release_blockers.test.mjs` | REL2 R2: only exact non-sign literals in js/act3d/chess-set-data.js are allowed | PASS |
| `rel2_release_blockers.test.mjs` | REL2 R3: only exact non-sign literals in js/act3d/textures.js are allowed | PASS |
| `rel2_release_blockers.test.mjs` | REL2 R4: only exact non-sign literals in js/guide.js are allowed | PASS |
| `rel2_release_blockers.test.mjs` | REL2 OTHER ACT1F: only exact non-sign literals in js/act3d/chess-pieces.js are allowed | PASS |
| `rel2_release_blockers.test.mjs` | REL2 scoped sign exceptions never allow the same literal in another file | PASS |
| `rel2_release_blockers.test.mjs` | REL2 scoped sign entries reject missing fields, non-exact paths and shop-sign producers | PASS |
| `rel2_release_blockers.test.mjs` | REL2 preserves legacy global signs except the approved SENS1 retirements | PASS |
| `rel2_release_blockers.test.mjs` | REL2 R5: the float icon and all concatenated fishing icons ship | PASS |
| `rel2_release_blockers.test.mjs` | REL2 R6: the fishing icon and every fish ID used by the module have shipped artwork | PASS |
| `rel2_release_blockers.test.mjs` | REL2 fishing source has no missing module or static asset reference | PASS |
| `rel2_release_blockers.test.mjs` | REL2 kite runtime URLs all ship with exact PNG provenance and exact HUD icon includes | PASS |
| `rel2_release_blockers.test.mjs` | REL2 R7: the real planBuild text path strips fixture references from the release | PASS |
| `rel2_release_blockers.test.mjs` | REL2 R7 dev: the QA branch still resolves a fixture exporting createGame | PASS |
| `rel2_release_blockers.test.mjs` | REL2 R7: qaOnlyStrip requires exactly one original-source match and a quote-free replacement | PASS |
| `rel2_release_blockers.test.mjs` | REL2 R7 guard: all shipped references resolving into tests/ are refused, even unreferenced modules | PASS |
| `rel2_release_blockers.test.mjs` | REL2 R7 guard: an exact include cannot ship a file under tests/ | PASS |
| `rel2_release_blockers.test.mjs` | REL2: fishing map pins built by concatenation in js/life2.js are in the release plan | PASS |
| `nx83_release_fixture_lifetime.test.mjs` | NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings | PASS |
| `nx83_release_fixture_lifetime.test.mjs` | NX83 independent real build outputs clean success, refusal and error siblings | PASS |
| `nx83_release_fixture_lifetime.test.mjs` | NX83 child assertion, early exit, absent result and late nonzero all fail the parent | PASS |
| `nx83_release_fixture_lifetime.test.mjs` | NX83 interruption fails the owned child and reaps descendants before scratch deletion | PASS |

Header thiếu/trùng, audio chưa xác minh/tampered, forbidden asset/test references, exact provenance và QA-strip negatives vẫn nằm trong các original, không được thay bằng tiny fixture. 92 dòng assertion gốc không thiếu dòng nào; xem assertion preservation và TAP đầy đủ.

Resource matrix: RSS tree lấy mẫu cao nhất 2112544768 byte; memory.current lấy mẫu cao nhất 3582238720 byte; cgroup memory.peak cao nhất 3589193728 byte. Cgroup gồm tmpfs và tiến trình của phiên; peak là high-water của cả cgroup từ đầu phiên, không phải số đo riêng từng child. Linux /proc và cả current/peak/events có sẵn. Raw `memory.events` giữ trong từng row; không suy nguyên nhân CI lịch sử từ số đo BOX. Cleanup và reaping được audit sau close; không success row nào timeout/forced kill/signal/leak hoặc dùng lại root/output.

Kết quả acceptance trực tiếp cuối: regression 4/4 pass, exit 0 (regression.tap); originals 23 tên, 22 pass, đúng 1 skip cũ, exit 0 (originals.tap). Không tính skip storage là pass. Full named inventory và assertion preservation nằm ở assertions-base.json, preservation-pre-matrix.json và các row/TAP.

Acceptance commands (từ `/work/repo` trừ dispatch replay được ghi rõ, bounded, giữ exit; tên log dưới `/work/evidence/nxse/`):

| Lệnh | Exit | Bằng chứng |
| --- | ---: | --- |
| `timeout -k 10s 900s node --test --test-concurrency=1 --test-reporter=tap tests/pages/nx83_release_fixture_lifetime.test.mjs (dispatch replay cuối trong /tmp/nx83-base-v5/tree; bản trước sửa existing files giữ riêng)` | 1 | `base-red.tap; base-red-hashes.json` |
| `timeout -k 10s 900s node --test --test-concurrency=1 --test-reporter=tap tests/pages/nx83_release_fixture_lifetime.test.mjs (sau sửa)` | 0 | `regression.tap` |
| `timeout -k 10s 900s node --test --test-concurrency=1 --test-reporter=tap tests/pages/rel1_headers.test.mjs tests/pages/rel2_release_blockers.test.mjs` | 0 | `originals.tap` |
| `timeout -k 10s 9600s node tests/pages/fixtures/nx83/repeat.mjs --isolated 10 --contended 10 --out /work/evidence/nxse/repeats.json` | 0 | `repeats.log; repeats.json` |
| `timeout -k 10s 120s node /work/attach/primer/test_select.mjs --base 99b53889693a5c3ac6e73214de4e26e7716233f8 --json` | 0 | `selection.json` |
| `timeout -k 10s 1800s node /work/attach/primer/test_select.mjs --base 99b53889693a5c3ac6e73214de4e26e7716233f8 --run --concurrency 1` | 1 | `test_select.log` |
| `timeout -k 10s 60s node tools/ci_brand_grep.mjs --json` | 0 | `brand-repo.json` |

Các lệnh regression dùng `NX83_EVIDENCE_DIR` để ghi child logs vào evidence. Selector được kiểm `full=false`, có đủ ba tệp và chạy toàn bộ 21 tệp đã chọn, concurrency 1; không bỏ selected test. Dòng literal cuối:

```text
TEST_SELECT pass=186 fail=15 files=21 ms=520964 skip=21
```

Selector giữ exit 1 và 15 failures, không đổi thành pass. Đối chiếu dispatch bằng checkout riêng, cùng loader và nguyên bốn tệp lỗi, đã tái hiện các lỗi kế thừa; source SHA-256 của test/helper/probe/exporter khớp. Replay có 54 tests, 39 pass, 15 fail, 0 skip, exit 1; mọi tên lỗi candidate đều xuất hiện trên base. Xem selector-base-hashes.json, selector-base.tap, selector-base-result.json và selector-inherited.json.

| Tệp lỗi kế thừa | Chẩn đoán |
| --- | --- |
| `tests/e10_hermetic_census.test.mjs` | host path có sẵn trong `tests/npc5/nk1b.test.mjs` |
| `tests/v2/g3a_isolation.test.mjs` | NX21_CRANE_LAYOUT: predictor clipped outside stage, 390×844 |
| `tests/v2/g3c_isolation.test.mjs` | cùng lỗi NX21_CRANE_LAYOUT |
| `tests/v2/nx21_port_isolation.test.mjs` | ordinary consumers, positive controls và source export kế thừa lỗi crane; proof matrix thiếu row sau assertion fail |

Không sửa các nguồn ngoài WRITE_SET hoặc bỏ selected test. Toàn selector có 21 skip sẵn có, giữ đủ tên nguyên văn và lý do trong `selector-inventory.json` / `test_select.log`; không tính skip vào claimed coverage và không thêm skip mới:

| Nhóm skip | Số ca | Lý do giữ nguyên |
| --- | ---: | --- |
| Ring / CITYX | 2 | R0_OV hoặc R0_ATTACH không được đặt |
| Pages HEAD / deploy | 4 | thiếu pinned ASSETS_SHA và audio-storage Git objects |
| REL1 HEAD headers | 1 | đúng predicate audio-storage đã ghi ở trên |
| Python image helper | 8 | thiếu python+Pillow theo gate sẵn có |
| Platform host lane | 6 | platform gate sẵn có, chi tiết tên ca trong evidence |

REQUIRES cuối và merge evidence kiểm trong `contracts-final.json`; Provides là dòng STATUS cuối báo cáo. Brand CLI chỉ quét js/, vì vậy mọi changed/new test, fixture và report còn được gọi riêng `scanBrandText` với allowlist gốc đã validate; xem `brand-changed.json` (bao gồm untracked trong allowlist check), `brand-repo.json`, `static-audit.json`. Không đổi rule, baseline hoặc allowlist.

`diff-check.txt`, `diff-stat.txt`, `changed.txt`, `status.txt` ghi các lệnh git diff/status bounded 30 giây so với root dispatch SHA. WRITE_SET gồm đúng hai original, regression, namespace fixture NX83 và báo cáo; không có production/shared oracle/helper, manifest, pin, dependency, generated data, asset, config/hook hoặc symlink thay đổi. Bản full-storage HEAD vẫn pending theo predicate/name ở trên; không có coverage claim cho ca skip.

Bài học: cô lập cấu hình Git trong từng child; root sở hữu phải bao cả repo/output/sibling; chỉ nhận TAP sau close và worker exit; phân biệt lỗi assertion/refusal, timeout, signal và thiếu storage. Producer/refusal guards, counts và nguyên bản provenance/QA-strip/header/audio/reference negatives giữ nguyên. Không có bằng chứng đủ để đổi serialOnly, nên không sửa hoặc đề xuất một thay đổi host như đã được chấp nhận. Trusted admission chưa được quan sát. Audit chấp nhận cuối nằm tại `/work/evidence/nxse/self_review.md`; các tiêu chí còn FAIL buộc giữ PARTIAL.

STATUS: PARTIAL: chưa tái hiện/giải thích SIGKILL header lịch sử và chưa có trusted full-storage HEAD admission; selector còn 15 lỗi kế thừa tại bốn tệp E10/G3a/G3c/NX21, đã đối chiếu dispatch.
