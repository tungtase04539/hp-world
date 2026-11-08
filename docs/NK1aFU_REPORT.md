# NK1aFU — Family chỉ texture hoặc part

Ngày chạy: 2026-11-08. Base trong hộp: `949f3cc8e4579ed5a758e01a60780a4c0c0b104a` (`base`, snapshot noibo). Bằng chứng: `/work/evidence/nk1afu/`.

## Tiền điều kiện và phạm vi

Cả hai tiền điều kiện hành vi và hai contract gate đều đạt trước khi sửa. Output gốc (chi tiết lệnh/exit tại `preconditions.json`):

```text
731:    if (mode === 'family' && !parts.length) issue(errors, 'EMPTY_FAMILY', 'parts');
658:      for (let tier = 0; tier < 4; tier++) if (!profiles.some(p => p.tier === tier)) issue(errors, 'PROFILE_COVERAGE', 'profiles', tier);
662:    if (!profiles.length) issue(errors, 'PROFILE_COVERAGE', 'profiles');
540:export function validateBundle(manifest, inputs = {}) {
2:  "schema": "npc5-source/1",
```

Sửa riêng `validateBundle`: family được chỉ có texture; family có part được không có tier profile. Cần ít nhất một part/texture. Riêng family chấp nhận `profiles:[]` hoặc bỏ trường này; nếu có profile thì vẫn chạy nguyên kiểm tra theo tier. Không profile vẫn cộng mọi texture theo allocationId, đủ mip, tối đa100.663.296 byte (96 MiB), trả metrics `profiles:0,declaredTextureBytes` cùng `looks`.

Mọi gate hash/bytes/path/id, GLB/skin/morph/twin, trần part/category, texture/mip/atlas/gutter giữ nguyên. CLI giữ receipt `{ok,errors,metrics,attestation}`; family hợp lệ chỉ nhận `family-subset`. Bundle giữ80 look, đầy đủ catalogue/69 prop và profile T0..3; pilot giữ sáu look và profile; world giữ profile/evidence. Import không IO tiếp tục được test.

Chỉ thay năm tệp trong allowlist: validator, test, contract docs, báo cáo này và append EOF KNOWLEDGE. Không thêm fixture/binary trong repo. Đoạn Meshy giữ nguyên byte. Source contract, ba JSON D4, SPEC và19 SVG được ghim hash trước/sau (24 tệp).

## Kiểm thử và chứng minh lỗi trên base

Lệnh A1:

```sh
timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npc5/nk1a.test.mjs
```

| Cây/file test | Exit | Kết quả |
| --- | --- | --- |
| Base + test gốc | 0 | 450 pass / 0 fail / 1 host skip, tổng451 |
| Base + test mới cuối | 1 | 463 pass / 28 fail / 1 host skip, tổng492; mọi fail thuộc test mới |
| Candidate + test mới cuối | 0 | 491 pass / 0 fail / 1 host skip, tổng492 |

Clean sparse checkout tại `/work/nk1afu-prechange` lấy đúng base. Trước copy, `git status --porcelain` rỗng; chỉ chép `tests/npc5/nk1a.test.mjs`, sau đó status chỉ có file test. Validator base SHA-256 `5a20e89f2dd3c47ef9ae85ebe1bdcc89ec2a268b0852eb234251bad85053030d` được kiểm lại nguyên byte. `prechange-checkout-proof.json` và `new-tests-on-base.patch` lưu bằng chứng; cùng file test được chạy ở candidate và clean checkout.

41 test mới (gồm subtest) kiểm family texture-only, part-only, profiles rỗng/vắng, family trống, lỗi texture/atlas/hash/bytes/path/id, skin/morph/triangle/twin khi không profile, allocation dùng chung và allocation khác nhau chứa cùng bytes, đúng96 MiB và +1 byte, CLI exit/receipt, cùng các gate bundle/pilot/world. Mọi buffer tổng hợp ở RAM; CLI inject I/O ở tiến trình con. Lượt thử harness CLI ban đầu chưa đồng bộ builtin ESM nên fail; đã sửa bằng `syncBuiltinESMExports`, dọn receipt tạm và giữ log lỗi trong evidence. Lượt cuối xanh có đúng một skip host như base.

## Các gate còn lại

```sh
timeout 1200s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
node tools/npc5/check_kit.mjs --mode source --input content/v2/npc5/source_contract.json --out "$E/source-check.json"
node tools/ci_brand_grep.mjs --json
git diff --check
git diff --stat
```

`E=/work/evidence/nk1afu`. A2 chạy exit1, chọn20/1.186 tệp, `full=no`; không dùng `--full` và không chạy toàn suite. Dòng nguyên văn (cũng lưu tại `TEST_SELECT.txt`):

```text
TEST_SELECT pass=664 fail=1 files=20 ms=176347 skip=15
```

Fail duy nhất là `tests/e10_hermetic_census.test.mjs`, tên test `E10 every pinned Git, host or box input declares its environment contract`. Test đó chạy riêng trên clean checkout base bằng lệnh dưới cũng exit1 (2 pass / 1 fail / 0 skip), đúng cùng11 mục đầu vào thiếu gate. `e10-base-comparison.json` lưu đối chiếu bằng nhau; `census-base-checkout-proof.json` xác nhận cây base sạch. Không sửa E10 vì ngoài allowlist. 15 skip là tổng các nhóm selector; riêng A1 vẫn đúng1 host skip.

```sh
timeout 60s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs
```

Source CLI exit0, `ok:true`,0 lỗi, attestation `source-ingestion`; receipt tại `source-check.json`. Brand baseline và candidate đều exit1 với đúng2 hit có sẵn: `js/gfx/lod/horizon_data.js:1556` (`SHELL`) và `js/gfx/profile.js:4` (`iPhone`);0 stale, **0 hit mới**, danh sách trùng nguyên vẹn (`brand-comparison.json`).

`git diff --check` exit0. Kiểm phạm vi xác nhận đúng5 tệp thường trong allowlist, KNOWLEDGE chỉ append tại EOF, contract docs chỉ append, câu Meshy nguyên byte và24 byte-pin không đổi (`scope-check.json`, `byte-pins-before.json`, `byte-pins-after.json`). `test-regression-proof.json` xác nhận toàn bộ phần test gốc giữ nguyên byte;28 fail trên tool cũ đều khai báo trong phần test mới.

Không có đo GPU/art thật trong lượt sửa validator; host evidence skip giữ nguyên theo yêu cầu. Không dùng mạng/Meshy, không thay runtime/gameplay/assets hoặc byte-pin.

STATUS: PARTIAL: bản sửa NK1aFU và A1/A3 đạt; A2 còn một lỗi E10 nền tái hiện trên base, ngoài allowlist
