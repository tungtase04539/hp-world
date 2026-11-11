# NX48 / NXNc — bộ tạo manifest asset cục bộ đã xác minh

BASE: `95381b392b82f60e8975bba6422c6ab64cba9ed7` (bản sao noibo tại dispatch). NXNc là alias của NX48. Không dựng site thật, không phát hành, không thay pin/catalogue/asset hoặc đóng blocker của NXNa/NXNb.

Commit triển khai production: `19c6484deeeb9b0284c546aa15d98ce0b53ea49b`; commit tiếp theo chỉ chốt hồi quy và báo cáo. SHA-256 helper: `d0c1a1f70d04c587e597b5c75a706e8610e9f4ebc45fc8f6006b369912898090`; CLI module: `86abd8a25907b16ac80c3cd8d11e11ce5691786ce0e9f1aaf21bfa2fe104d437`. Provenance/hashes chi tiết ở `source-scope.json`, `contract-proof.json`, `base-copy-hashes.json` trong evidence; không ghim byte của job khác vào test.

Bằng chứng: `/work/evidence/nxnc/`. Primer đã được đọc trước khi khám phá mã; FACTS.md và SOURCE_ANCHORS.json trong attachment giữ nguyên byte. Kiểm đầu vào đạt 4/4; REQUIRES mã nguồn đạt 15/15. REQUIRES_LOG do host xác minh theo dispatch.

## Lệnh và hợp đồng

```sh
node tools/v2/internal_build.mjs --manifest-only \
  --repo /absolute/catalog-repo --commit <code-ref> \
  --asset-root /absolute/local-tree --quality lite \
  --out /absolute/fresh-evidence-dir --json
```

`asset-root`, `quality`, `out` phải được chỉ định. `repo` và `commit` mặc định giống CLI hiện có. Nhánh này từ chối đối số thiếu, trùng, lạ hoặc thuộc chế độ build trước khi ghi. Helper đọc nguồn ở code commit đã resolve, lấy pin bằng parseAssetsSha và membership bằng releaseGlbUrls/liteOf, không tạo catalogue thứ hai. Pin không có tại repo thì từ chối với `i1_manifest_pin_unavailable`.

Manifest UTF-8 xác định, có newline cuối, chỉ chứa `{version:1,assetsSha,quality,files:[{path,bytes,sha256}]}`. `manifest.sha256` chứa 64 chữ số hex thường và newline; digest băm đúng byte manifest, độc lập các hash payload. Summary CLI có `manifestOnly:true` và `storageIdentity:"pinned-object-verified"`.

Payload được đọc từng tệp với buffer 64 KiB. Kích thước và Git blob OID phải khớp `ls-tree` tại đúng pin (SHA-1 hoặc SHA-256 theo object format); SHA-256 của manifest row tính từ cùng luồng. Kiểm lstat từng thành phần, regular containment, fstat trước/sau và chunk GLB đầy đủ; không parse JSON của GLB hoặc đặt thêm luật BIN. Giới hạn lấy từ compileRules(public manifest tại code commit). Full thật sẽ từ chối các original OVERSIZE; lite là đường bàn giao có thể vận hành. Không cắt/sửa payload hoặc nới giới hạn.

Writer bắt buộc nhận guard và kết quả nguyên vẹn do producer tạo. Guard được gọi trước ghi và ngay trước publish. Hai tệp được staging riêng, ghi exclusive, rồi publish bằng rename thư mục; Linux dùng reservation rỗng do chính invocation tạo exclusive, Windows dùng quy tắc directory rename từ chối đích đã tồn tại. Không ghi đè đích đã có; failure chỉ dọn các tệp/thư mục còn đúng identity do invocation sở hữu. Inventory giới hạn 50 đường dẫn và 50 diagnostic, có tổng số/byte và truncated. Các phép thử của lượt này chạy trên Linux; không nhận đã kiểm Windows.

## Kiểm chứng

Hồi quy CLI được thêm và chạy trước production edit: đỏ đúng assertion manifest-only success, giữ diagnostics. Bản sao BASE có Git metadata chỉ overlay test mới, luôn truyền commit tổng hợp 40 hex thật cùng repo tổng hợp; CLI cũ từ chối commit đó trong module-root trước khi dựng. Kiểm không có site/index/receipt chạy trước assertion success. `red-before-production.log`, `red-base-copy.log`, `red-base-final-cli.log` giữ bằng chứng; `green-cli-initial.log` ghi lượt CLI xanh đầu tiên. Các lượt lỗi fixture trung gian vẫn được giữ, không tính là PASS. Bản BASE được lưu lại bằng `base-source.tar.gz`, overlay ở `base-regression.test.mjs.txt`.

| Kiểm tra / lệnh | Kết quả và evidence trong `/work/evidence/nxnc/` |
| --- | --- |
| `timeout 600s node --test --test-concurrency=1 tests/v2/nx48_asset_manifest.test.mjs` | **54 PASS, 0 FAIL, 0 skip/todo**, exit 0; `new-tests-final.log`, `.exit` |
| `timeout 120s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json` | `full:false`, 26/1261; `test-select-preview.json`, `test-select-preview-final.json` |
| `timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run` | Hoàn tất, exit 1; 15 lỗi kế thừa đã đối chiếu từng tên; `test-select-run.log` |
| `node /work/evidence/nxnc/contract-proof.mjs /work/evidence/nxnc/synthetic-final` | PASS, exit 0; byte/effect equality BASE và HEAD, manifest pair đầy đủ và roundtrip; `contract-proof.json`, `.log` |
| `timeout 180s node tools/ci_brand_grep.mjs --json` | exit 0; 857 tệp, 0 hit/waiting/stale; `brand-full.json`, `.exit` |
| `scanBrandText` trên cả 4 tệp thay đổi | 0 hit, 0 exemption, 0 skipped span; `brand-changed.json` |
| `timeout 60s node /work/attach/NXNc-in/verify.mjs --root /work/repo --phase all --base "$BASE"` | **27/27 PASS**: inputs 4, REQUIRES 15, Provides 4, scope 4; `verify-all.log` |
| `timeout 30s git diff --check` và `timeout 30s git diff --stat "$BASE"` | exit 0, đúng 4 tệp allowlist; `diff-check.log`, `diff-stat.txt` |

Dòng selector nguyên văn:

```text
TEST_SELECT pass=266 fail=15 files=26 ms=930619 skip=20
```

15 FAIL thuộc 4 tệp: `tests/e10_hermetic_census.test.mjs`, `tests/v2/g3a_isolation.test.mjs`, `tests/v2/g3c_isolation.test.mjs`, `tests/v2/nx21_port_isolation.test.mjs`. E10 vẫn báo host path của `tests/npc5/nk1b.test.mjs`; G3a/G3c và các positive control NX21 vẫn báo `NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage`, kéo theo matrix thiếu `no-git-source-export`. Chạy đúng tên E10/G3 và toàn bộ tệp NX21 trên BASE để giữ setup/matrix; `base-e10-exact.log`, `base-g3-exact.log`, `base-nx21-complete.log` tái hiện đủ cùng tên và multiplicity. `compare-failures.py` / `inherited-failures.json` xác nhận candidate 15 = BASE 15, **0 lỗi mới**. Kiểm E10 sau stage test mới cũng chỉ có lỗi cũ (`head-e10-staged-exact.log`). Không sửa các assertion/owner đó. 20 skip thuộc kiểm cũ về storage/attachment/platform; không tính chúng là xác minh asset thật. Bộ NX48 không có nhánh skip và không cần attachment thật.

54 ca mới bao phủ deterministic lite/full, exact schema/raw digest, source commit thay vì working tree/HEAD, release bans, pin thiếu, OID/size/missing payload, symlink file/dir, nonregular/FIFO và pinned nonregular/missing, GLB magic/version/length/chunk bounds/alignment/truncation, extra opaque chunks, oversize, unsafe/absolute/traversal/case collision, SHA-256 object format, inode/size/mtime thay đổi, inventory cap, guard/result không hợp lệ, protected/existing/linked output, ngắt ghi cả helper lẫn CLI, publish race/no overwrite, và đối số thiếu/trùng/lạ/incompatible. Mọi manifest CLI subprocess đều có synthetic repo + commit 40 hex thật và timeout 60 s.

`contract-proof.json` chứng minh nguyên prefix module cũ (bỏ duy nhất import mới), thân CLI cũ và 6 exported functions giữ nguyên byte; prefix bao gồm private `attachedAssets`, constants và refusal partition. 10 tệp owner quan trọng giữ SHA-256 giống BASE, gồm pin, public/internal manifest và các bộ kiểm policy. Public/internal planner, normal build receipts, default overlay refusal, output guard và fallback có kết quả BASE/HEAD bằng nhau trên fixture được kiểm soát. Chỉ build fixture nhỏ trong evidence/temp, không build site thật.

Roundtrip đầy đủ được giữ tại `synthetic-final/{lite-manifest,full-manifest}/`: lite 2 rows, full 4 rows, tất cả là fixture tự tạo. Consumer repo có byte nguồn/pin giống producer nhưng không có storage commit. Fallback xác minh **4/4**, giữ `mode:'attached-hashes'`, `pinnedObjectUnavailable:true` và ghi rõ không nhận Git-object identity. Hai refusal tham chiếu tính trước attachment vẫn còn nguyên; không sinh exemption để xóa chúng. Raw-byte tamper, digest sai/thiếu, duplicate/unsafe/missing rows và payload sai tiếp tục bị từ chối; chỉ các ca row-validation chủ đích tính digest mới.

Self-review cuối: `self_review.md`. Acceptance checker sau commit đã chạy lại selector với `--no-base-rerun` để tránh worktree checkout theo giới hạn task. Nó hoàn tất cùng 266 pass / 15 fail và dòng `TEST_SELECT pass=266 fail=15 files=26 ms=953752 skip=20`, nhưng **exit 1 / ACCEPT_SUMMARY ok=0 status=GO fails=tests_failed** vì không tự phân loại được 4 tệp lỗi khi base-rerun bị tắt. Bằng chứng giữ tại `accept-check-go-attempt.log` / `.json` / `.exit`; đối chiếu archive độc lập đủ 15 tên/multiplicity ở `inherited-failures.json` không phải đầu vào mà checker hỗ trợ. Không tạo shim, sửa checker hoặc gọi worktree checkout để vượt ràng buộc. Vì vậy trạng thái cuối **PARTIAL cho cổng nghiệm thu tự động**, dù 54 test mới, scope/brand/contracts và đối chiếu BASE đều đạt. Lượt checker cuối kiểm trạng thái báo cáo PARTIAL lưu ở `accept-check.log` / `.json`; không coi nó là lượt suite xanh. Không chạy whole suite, browser, GPU, deploy hoặc cài gói.

## Bàn giao và ghi chú sẵn để nối vào sổ tay

Operator cung cấp catalogue repo có đúng storage commit ghim và một local tree có byte khớp pin, rồi chạy manifest-only tới thư mục evidence mới. Bàn giao cả manifest lẫn digest riêng cho `planI1InternalBuild({repo,commit,assetHashes,assetHashesSha256})`. Consumer thiếu storage object chỉ xác minh attachment theo hợp đồng cũ; không tự tạo manifest hoặc tự tính lại digest được cung cấp.

Theo FACTS và hợp đồng consumer, full thật có original OVERSIZE nên producer sẽ từ chối; lite là đường bàn giao vận hành. Ca tổng hợp đã kiểm giới hạn này; không nhận đã chạy producer trên tree thật hoặc đã kiểm storage pin thật. Quyền/các gate phát hành thực tế, provenance, real-site build và GPU vẫn thuộc owner hiện có, gồm NXNa/NXNb.

> Ghi chú sẵn để nối KNOWLEDGE: NX48 (10/11) thêm CLI explicit `internal_build.mjs --manifest-only` và helper `createI1AssetManifest` / `writeI1AssetManifest`. Producer cần đúng storage object tại pin của code commit và byte local trùng Git blob OID; không fetch, repin hay biến manifest thành fallback tự động. Manifest v1 đi cùng digest của raw manifest bytes; consumer receipt `attached-hashes` giữ identity riêng. Out là evidence mới, ngoài source/site/asset tree; writer bắt buộc guard và publish exclusive. Full original vượt limit vẫn từ chối; dùng lite và bàn giao real-input theo owner.

Không có đo GPU/browser/diag: N/A vì chỉ đổi công cụ ngoại tuyến. Không đổi Activities tabs, Board API v1, fishing/kite hold split, owner numbers, runtime, dependency, CI, policy/provenance/brand baseline hay public/internal manifest. Dữ liệu thử đều tự tạo, không chứa nội dung của bên thứ ba.

STATUS: PARTIAL: checker bắt buộc không phân loại lỗi kế thừa khi tắt BASE worktree checkout theo giới hạn task; 54 test mới đạt, 15 lỗi selector đã đối chiếu archive BASE
