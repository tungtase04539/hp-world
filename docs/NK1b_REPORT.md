# NK1bFUdcFF — round 7, scalp-only source edit allowance

**NO-GO.** The source+cap union remains invalid and the four CPU views are
rejected. The female hand independently makes the requested global manifold
union impossible under the scalp-only source edit allowance. This is a real
geometry/appearance failure, separate from Mac base/environment test failures.
The following older NK1b report is historical, not a claim about this round.

Fixed base: `0ed513bc29fc3bdec6c5f07badfd125d2079e228`. The exact returned evidence
root is `/Users/macstudio/hp-world-work/jobs-out/NK1bFUdcFF/`; its final report is
`NK1bFUdcFF_REPORT.md`. No generated binary asset is committed or accepted.

## Reproducible full partition

`body.py::partition_source` visits all 29,900 source ordinals per sex. It does
not infer biology from whether an output vertex survived. The v2 method is:

1. Sample ten interior barycentric UV points per triangle (positive integer
   barycentric numerators summing to six), from the original albedo. Skin
   affinity uses R>130, R−G>24, G−B>8. Brown affinity uses R<145, R≥G−3,
   G≥B−3, R−G<60 and G−B<38. A fraction is the number of matching samples / 10.
2. Define eye height as source crown minus .147 m male / .140 m female. The
   head volume is |x|<.14 m and y>eye−.20 m; source head weight >.30 or height
   above eye+.04 admits head triangles. The posterior female ponytail also
   includes |x|<.13, z<−.065, y>crown−.85 and brown fraction≥.4. Head eligibility
   is independent of the old A12 ponytail cut.
3. For angle θ=atan2(z−.014,x), hairline height is eye+.048+
   .032·max(sin θ,0)^2−.105·max(−sin θ,0)^2. Above-line triangles and brown
   triangles supply hair seeds. Warm skin samples in face/neck/ear envelopes
   supply biological seeds; all hand-weight>.30 triangles are biological.
   Eye/brow/nostril/lip ellipses are guarded only behind the anterior skin
   envelope (z<.108 male / .104 female), so a projecting fringe is not kept
   merely because it overlaps an eye rectangle. Ear and neck warm-chroma
   guards use R−G>38 and G−B>9. Exact ellipses/envelopes are in the function.
4. Traverse every original-index/UV component. An entirely eligible component
   with mean brown affinity>.80 and mean skin affinity<.15 supplies hair
   seeds unless it contains a sparse biological witness. Record mixed witness
   components explicitly. Build the surface graph only across welded edges
   with exactly two incident faces; use micrometre welds matching Node's
   `Math.round`, and edge cost centroid distance × (1+12·opposing affinity).
   Two Dijkstra passes select the nearer skin/hair seed. Unreachable eligible
   faces use their explicit anatomical initial label; non-head clothing is
   `other`. Every fallback is counted.
5. Apply the independent pinned sparse source witnesses. Optional rendered
   corrections must enumerate exact ordinals; this candidate has no hidden
   heuristic correction pass. Compare the entire resulting sequence with the
   committed `pinnedPartition.runs` count/label table BEFORE deleting indices.
   Missing, malformed or mismatched tables fail the build. Delete precisely
   label 2, retain labels 1 and 3. Labels 0 are never a default for unlisted
   rows. The host independently expands and hashes the table.

All 59,800 rows have a label; zero are unreviewed for ordinal coverage. That
coverage is not proof of correct semantics. The coloured head and whole-body
front/side renders were inspected and rejected: fringe pieces and damaged
female ear/temple/collar silhouettes remain. `renderReview.status` is explicitly
`rejected` in the committed table. `requireScalpQuality` rejects that status;
it cannot convert complete coverage into visual acceptance. No owner approval
is claimed. The formal ratios are 100% classified biological retention and
0% classified hair retention; actual semantic acceptance is **FAIL**.

Label SHA-256 (one byte per original ordinal):

- Male: `41a66ad13f3c7476688280d56ed17d041b2f2b8ef9b86deb3b4c7e2ec115d69b`.
- Female: `fb02afa71e32d22a9c23d547bd616dd8c4c45156f6f421ffcf1c0ad5ff96dce4`.

`source-partition.json` contains every ordinal, label, retained flag, counts,
source/index/component/label SHA and canonical JSON SHA. Cyan is biological,
red hair, slate other; magenta would be unreviewed. The host checks every
sparse ear/temple/neck/hand/face witness, witness 19733 absent, and all indexed
biological A12 boundary vertices against actual GLB indices.

## Round 7 source mask and immutable-region proof

This candidate makes **zero deliberate biological/clothing retopology edits**. The exact
scalp edit masks and edited ordinal lists are empty, recorded per sex in
`scalp-mask.json`. Only reviewed hair index rows are removed. Every original
attribute array remains byte-identical, including unused source hair vertices.
No source hand, ear, neck, UV or weight is repaired outside the permission.
These deletion counts are label-relative: the rejected semantic partition
does not prove that every actual skin triangle survived.

`auditSourceTriangles` hashes every original triangle's uint32 source indices
and raw per-corner bytes of every original attribute, sorted by attribute name.
`source-triangle-hash-diff.json` returns all 59,800 before/after hash pairs,
mask membership, partition labels and indexed flags. Payload changes and
rendered presence are separate: zero payload changes outside the mask, zero
non-hair removals outside the mask, and all reviewed hair removals counted.
An unused original hair array is never described as still rendered.

The mask validator pins source/index hashes and rejects any ordinal whose
centroid is below the documented hairline, outside the head/skull envelope or
without head weighting. It then requires whole-triangle containment by one
cap face with affine depth in each front/side CPU camera. This conservative
coverage proof cannot be fooled by three point samples landing on unrelated
cap fragments. The new regression supplies a non-scalp triangle through a
forged mask; base incorrectly accepts it. A second mutant is above the
hairline but uncovered by the cap; the new gate rejects it. An empty edit
mask does not claim that a nonempty retopology has been achieved.

## Cap, texture and strict audit

The detached ellipsoid is replaced with patches sewn to directed retained
source boundaries. Large loops use their measured nonplanar radius/height
ring to loft to a horizontal crown tangent, with skull height bounded beneath
the original hair crown; small holes use tangent patches. Open chains and
pinches remain explicit. This candidate still fails the union and silhouette
checks; the loft must not be treated as an accepted skull reconstruction.

The strict audit counts the entire welded source+cap union, including inherited
open/non-manifold edges, winding and vertex links, duplicate/degenerate cap
faces, unmatched cut edges, attachment and source/cap normal angles. No source
exemption is applied. The normal limit is round 7's ≤.35 radians; boundary gap
must remain <.5 mm. The original closed-overlapping-shell regression remains
and separately fails on base and passes here.

Rebaking happens after geometry selection. The cap and retained forehead use
one sampled original forehead swatch. A 35 mm smoothstep blends non-dark
forehead texels; dark fringe pixels receive full replacement. Protection is
computed from the original pre-override footprint and restored after all UV
writes. Actual embedded PNG pixels and original/rebaked eye/brow/mouth/ear
hashes are checked. Numeric texture swatch agreement does not override the
rejected visible seams.

## Why the new source allowance cannot achieve global GO

The pinned female source has three hand edges of incidence four. One edge
uses source vertices 38606/38627, near y=.80 m, with biological triangles
29690, 29700, 29733, 29747; every corner has hand weight exactly 1. All are
outside the scalp mask and retained with exact payloads. Adding cap faces
cannot reduce incidence four to incidence two. A scalp-only source edit also
cannot change these hand triangles. `source-obstruction.json` gives the exact
source pins, indices, coordinates and weights. The host global-manifold gate
therefore cannot reach 17/17 under the current permission. This obstruction
does not excuse this candidate's own remaining scalp and visual defects.

The full return report records final commands/exits, literal TEST_SELECT,
base/env comparisons, all actual metrics and the two-clean-build hashes.

---

# NK1b — NPC-only scalp v2 và nền morph/rig chung

Kết quả **PARTIAL**: đã có builder CPU, receipt v2, rig/morph và hai lần xuất xác định; scalp thực tế chưa đạt chất lượng để nhập kho asset. Ảnh cuối còn tóc/card ở trán, thái dương, gáy và lộ chỗ nối cap, rõ nhất ở nữ. Không chuyển tiếp các body này như asset đã nghiệm thu.

## Phạm vi và đầu vào

- BASE lúc bắt đầu: `20e2a5bafcf4b821bc38bbbb288a273fef81c381`; worktree riêng NK1b, không push/deploy.
- Facts của attachment được chốt trên `72d309a12bb1659b97dc8eb5e8b391a2a6115404`; asset pin `50c4ff4912ca9628497000cc06d615891e62acff`. Đã tìm lại các symbol trên BASE thật.
- Input chỉ đọc: `C:/Users/Admin/hp-world-work/jobs-out/SPEC_NK1/host-inputs/NK1b/`. `SHA256SUMS` đạt; unpack xác minh 31 regular files. Ba Requires trên BASE đạt, không có STALL.
- Evidence root, ký hiệu `$E`: `C:/Users/Admin/hp-world-work/jobs-out/NK1b/`; source đã unpack tại `$E/source`. Hash toàn bộ input/tool và output nằm trong `$E/evidence-summary.json` và `$E/out/MANIFEST.json`.
- Blender 5.2.3 LTS `e13b728c6880`, Python 3.13.13, NumPy 2.3.4, zlib 1.3.1, Node v24.15.0. Executable SHA-256: `9d5df7a9ac2a7c5085aa0669700021bfa5c5e92de167a2510b0d0942c34deab0`.

| Source tại `source/n1/` | SHA-256, giữ nguyên sau build |
|---|---|
| `assets/N1_Nam.glb` | `5d9990dce1c53f17efc899639de6e3a3021f36435c509ae4cc476ce7ab29c84e` |
| `assets/N1_Nu.glb` | `09249d7d3b5aa0217b463502075d81e42f8d1b3b2fd0ca98cfc6001127214cfb` |
| `assets/n2s/N1_body_male.glb` | `b77c7ff2fb3088f6d49a93895fb385cd86e5811aa58870c565a5188c3160a082` |
| `assets/n2s/N1_body_female.glb` | `a7d606b256aaee7280dfca5963e5d0bb84a63d0909588d7d2268a465fa759cda` |

Chỉ hai N1 gốc cấp geometry. Hai n2s chỉ được đọc để kiểm hash v1; không dùng prototype 55 joint, geometry recolour hoặc npc4. D4 và các input khác đối chiếu pin trước khi launch. Không sửa player source, shader, Activities, Board API v1, fishing/kite hold split hoặc pin phát hành.

## Phần đã triển khai và giới hạn

Bốn production file đúng allowlist: `body_contract.json` chỉ chứa schema/rig/hash receipt; `build_host.mjs` export `buildHost`; `core.py` export `export_family`; `body.py` export `build_body`. API, part records, unit/socket rules và lệnh chạy được mô tả tại [NPC5_BUILD.md](v2/NPC5_BUILD.md).

Launcher import inert, nhận tám tên family; NK1b cài builder `body`, family của owner sau chưa đăng ký thì báo `FAMILY_BUILDER_MISSING`. Blender chạy background, `--threads 4`, CPU, hidden Windows child, Python exit code và timeout. Bản cuối đặt child 600 s, outer 700 s, deadline tuyệt đối 16:54 UTC và reserve báo cáo 20 phút. Hai clean build cuối chạy tuần tự, hoàn thành trước 15:55 UTC; không chạy hai lượt timeout tối đa. Không đo GPU hay xin gpulock.

Exporter giữ nguyên node normalization, hierarchy, thứ tự 24 joint, inverse binds và toàn bộ clip bytes. POSITION đã là mét; không nhân scale skeleton lần hai. Fixture bone xoay 90 độ dưới scale .01 chứng minh offset .115 m thành 11.5 local units và world displacement tương ứng. Height helper chỉ trả root scale `clamp(target/crown,.90,1.06)`, dùng crown đo riêng từng giới tính.

Mười một face key đúng tên/range/giới hạn mm và ba build target có trên cả source primitive và cap. `_NPC5_SOURCE` giữ mapping class A; boundary deltas bằng 0. Spatial field chung cấp cùng delta cho điểm trùng của eye/mouth subparts; fixture chứng minh tính liên tục này, chưa phải kiểm duyệt khuôn mặt với mọi tổ hợp morph. Bản xuất có `_ASLOT=[10,4,11,3]`, material class, socket anchors, bốn ảnh hưởng hữu hạn không âm chuẩn hóa; không thêm joint.

Hair classifier xóa index theo mẫu UV và anatomical guards; arrays gốc giữ nguyên byte, vertex tóc mất index vẫn còn để chuyển class A. Cap có core kín và hai vertex stitch trên mỗi giới tính. Core kín **không chứng minh** union manifold với toàn bộ bề mặt gốc. Ở nữ, mask A12 cắt qua ponytail: 790 boundary vertex còn nguyên byte nhưng chỉ 304 còn được index; phân loại ngữ nghĩa để chứng minh mọi face/neck triangle sinh học còn hiển thị chưa hoàn tất. Vì vậy yêu cầu bảo toàn phần sinh học và loại hết tóc chưa đạt bằng chứng đầy đủ.

Rebake ghi texture NPC mới, bảo vệ hợp của cửa sổ eye/brow/mouth/ear qua các UV chồng nhau. Audit ghi male 5,856 pixel đổi / 12,585 pixel bảo vệ, female 10,103 / 20,022; hash vùng bảo vệ trước/sau khớp. Fixture trực tiếp chứng minh source image bất biến, eye pixels không đổi, forehead được rebake. Host test cuối giải nén PNG nhúng trong cả tám GLB và đối chiếu SHA-256 toàn bộ RGBA với rebake audit. Albedo giữ 2048²; normal giảm xuống 1024², roughness 512² (`source-texture-sizes.json`). Các phép này chưa chứng minh màu và join đạt chất lượng nhìn.

## Số đo trên body thật

| Chỉ số | Male | Female |
|---|---:|---:|
| Source vertices / triangles | 32,450 / 29,900 | 47,590 / 29,900 |
| Source bind crown, m | 1.75 | 1.630000114440918 |
| Index triangle bị xóa | 4,464 | 12,878 |
| Cap triangles / source seam pairs | 3,970 / 2 | 3,970 / 2 |
| Output triangles, full = lite | 29,406 | 20,992 |
| Protected boundary vertices / còn index | 220 / 220 | 790 / 304 |
| Joint / clip count | 24 / 10 | 24 / 10 |
| Sai khác rest/bind/source attribute bytes | 0 | 0 |

Full/lite ở đây cùng geometry hero, **không phải L0**. Không tuyên bố đạt ngân sách triangle/payload runtime. Family checker chỉ cấp `family-subset`, 0 errors, 0 profiles, declared texture allocation 64,312,648 bytes. NK1k xử lý unused vertices, decimation và tier; không giao việc sửa scalp cho decimator.

Tại build weight .7, Node đo lại từ tam giác xuất, độc lập với measurement receipt:

| Giới / target | Chest | Waist | Hip | Shoulder |
|---|---:|---:|---:|---:|
| Male slim | .940006192 | .940000000 | .940000000 | .970000000 |
| Male heavy | 1.099985634 | 1.100000000 | 1.100000000 | 1.030000000 |
| Male athletic | 1.020006191 | 1.020000000 | 1.020000000 | 1.050000000 |
| Female slim | .940000000 | .940000000 | .940000000 | .970000000 |
| Female heavy | 1.100000001 | 1.100000000 | 1.100000000 | 1.030000000 |
| Female athletic | 1.020000000 | 1.020000000 | 1.020000000 | 1.049999999 |

Girth là perimeter convex hull của section torso theo bone mask tại .69/.58/.51 crown; shoulder band .76–.79 crown. Sai số multiplier lớn nhất < .000015. Không dùng chiều cao minh họa 1.70 m làm rig reference. Support/maximum displacement từng key nằm trong `evidence-summary.json`; mutant seam/head leak/oversculpt bị từ chối.

## Hai clean build và hash

Build key: `ad026a5fafd491976b9b32656dcda76ecc277c24a8a0a7bfc1a6a7e7945c9ff5`. Seed 0, thứ tự cố định, receipt làm tròn 9 chữ số; manifest không có timestamp, machine path hoặc object ID. Manifest SHA-256: `8e1419b8791477947122925499adc68723266b9bfd02b077e6d9534191f3f8e8`.

`$E/out` và `$E/out-repeat` có manifest giống nhau; toàn bộ 4 GLB + 10 PNG byte-identical. Không xuất KTX nên không có hash KTX sản xuất để chứng nhận. Danh sách đủ 14 file với byte count, hash cả hai lượt: `$E/evidence-summary.json`.

| Body, cùng hash cho full/lite và cả hai run | Bytes | SHA-256 |
|---|---:|---|
| `N1_body_male.glb` | 26,190,224 | `751114a9de802d5ad438168c9df0d0d20489500294c2791b5b4c76060372e48c` |
| `N1_body_female.glb` | 32,988,476 | `4a3f2ed9b35dc9a163a7350d68a63f94d0f46aa474857ef34b7dbe4826b5b127` |

Blend container được loại khỏi byte-identity; host fixture mở cả hai blend mỗi giới, so mesh vertex/shape-key/rest-bone signatures: male `5c078a0948461b668b9c5f8e107db5ec0b4ba448631392cdfab47484b7653fc5`, female `252e85d0fe3e865bb6256766fcb67b3291d14a26423017a5ccb38fa963a2f248`. Fixture cuối còn so topology, UV, normals, skin weights và object transforms; hash chi tiết nằm trong `host-evidence.json`. GLB rig/clip và geometry hash được kiểm riêng. Resume thực tế kiểm lại source/tool/executable/checkpoint/manifest/output hashes; hermetic mutants làm hỏng source, tool, body, copied checker, bỏ/nhân đôi output entry, path escape, reference hash lệch và manifest sai family đều bị từ chối. Hai output trước khi siết gate resume đã được giữ nguyên byte dưới `out-before-resume-fix` và `out-repeat-before-resume-fix`; final `out`/`out-repeat` được dựng mới với tool hash cuối.

## Kiểm thử, lệnh và exits

Các biến trong bảng: `INPUT_DIR` là attachment nói trên, `INPUT=$E/source`, `REPO` là worktree này. Log/exit đều ở `$E`; các script bằng chứng không được commit.

| Lệnh | Exit / bằng chứng |
|---|---|
| `(cd "$INPUT_DIR" && timeout 60s sha256sum -c SHA256SUMS)` | 0, `input-integrity.log`; cuối job kiểm lại |
| `timeout 120s node "$INPUT_DIR/check_contracts.mjs" requires "$BASE"` | 0, `requires-initial.log`; cuối job kiểm lại |
| `timeout 120s node "$INPUT_DIR/unpack_sources.mjs" "$INPUT_DIR" "$INPUT"` | 0, `unpack.log`: regular=31 hashes=PASS |
| `NPC5_CHILD_TIMEOUT_MS=600000 NPC5_DEADLINE_MS=1794156840000 timeout 700s node tools/npc5/build_host.mjs --family body --sources "$INPUT/n1" --d4 "$INPUT/D4" --out "$E/out"` | 0, `build-final.log/.exit` |
| Cùng lệnh với `--out "$E/out-repeat"` | 0, `build-repeat.log/.exit` |
| Cùng CLI `--out "$E/out" --resume`, outer 180 s | 0, `resume-final.log/.exit`, resumed=true |
| `(cd "$E/out" && timeout 120s node "$REPO/tools/npc5/check_kit.mjs" --mode family --input "$E/out/MANIFEST.json" --out "$E/body-check.json")` | 0, `body-check.log/.exit`, family-subset |
| `NPC5_HOST=1 timeout 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npc5/nk1b.test.mjs` | **1, 16 pass / 1 fail / 0 skip**, 31.67 s, `host-quality-final.log/.exit`: pinned visible hair card remains; outer được hạ dưới 1,200 s để giữ reserve |
| `timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npc5/nk1b.test.mjs` | 0, 16 pass / 0 fail / đúng 1 host skip, `hermetic-final.log/.exit` |
| Cùng new test cuối trên detached BASE, chỉ copy test + fixture | Expected 1; 1 FEATURE assertion fail, 1 host skip, `base-feature-final.log/.exit` |
| `timeout 1200s node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base noibo --run --concurrency 1 --test-timeout 60000` | 1, `test-select-bounded.log/.exit`; literal bên dưới |
| Cùng selector trên `noibo` sau sửa resume, outer 1,200 s | **124**, `test-select-final.log/.exit`: selected 241/1190, chưa có final TEST_SELECT |
| Selector bổ sung `--base 20e2a5bafcf4b821bc38bbbb288a273fef81c381 --run --concurrency 1 --test-timeout 60000`, outer 600 s | **124**, `test-select-saved-base.log/.exit`: selected 38/1190, chưa có final TEST_SELECT |
| Trên detached BASE: `timeout 120s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern 'G4b flag off: no incoming\|G4c isolation: flag-off boot\|XB3 is isolated, worker-safe\|XB4a runtime import allowlist' tests/gfx_xb3_static.test.mjs tests/gfx_xb4a_static.test.mjs tests/v2/g4b_isolation.test.mjs tests/v2/g4c_isolation.test.mjs` | Expected 1, đúng 4 fail / 0 skip, `base-followup-four.log/.exit`: bốn tên lỗi bổ sung đều tái hiện trên BASE |

BASE proof dùng đúng final test SHA-256 `617021d424a6269de3a922b2254cf9a67604cb4f35bc10dc661d0415289cf0bc`, fixture body `4d99e2f1c11959294bfc2095b7dedfdd84940cd30bbef1f43eaf8e40528a45b7` và hair witness `f23b101cfc517489ce487ef3f7966040580499a1b223e37a50526e16c787a4b7`; BASE không nhận implementation và tracked tree sạch. Lỗi là `AssertionError [ERR_ASSERTION]: FEATURE: NPC-only scalp v2/morph builder is missing on BASE`, không phải loader/fixture error. Ordinary test chỉ dùng fixture text/JSON và buffer tổng hợp; chỉ một host subtest, guard đứng trước mọi host path/IO/tool access.

Host test đọc cả hai body và full/lite của cả hai run, kiểm source bytes/rig/binds/clips, morph support/ranges, twins/hashes; corrupt bind, moved dominant-neck vertex và sag .801 đều bị từ chối trên body thật. Fixture CPU nhỏ thực thi hai public Python APIs, socket units, coherent eye/mouth field, immutable outputs và guarded pixel rebake. Những phần này hoàn tất trước assertion chất lượng cuối. `hair_samples.json` ghim tam giác tóc 19733 của nguồn nữ, vertices `[3111,2533,2537]`, pixel CPU `(411,310)`, màu `(44,31,25)`, position `(0.047465625,1.483928239,0.105755953)` m. Final host test kiểm topology của witness với source pin rồi kiểm trực tiếp index GLB: card này vẫn được render ở cả hai run/full/lite. Lỗi mới đúng tên `FEATURE: scalp still renders the pinned visible hair card beside the female eye`; chi tiết `scalp-quality.json`. Đây là minimum regression witness, chưa phải classifier toàn bộ hair/skin. Log trước khi thêm witness (`host-final.log`, 17/17) chỉ là structural evidence, không phải final A1 pass.

Literal selector:

```text
TEST_SELECT_INFO base=0b82aecb11b5dc183a4140fa87e58419ff772928 changed=19 selected=187/1190 full=no graph_ms=735 parsed=3501 reparsed=2
TEST_SELECT pass=1611 fail=144 files=187 ms=942458 skip=21
```

Ref `noibo` đã tiến trong lúc job chạy; BASE riêng vẫn giữ nguyên. Selection rộng do các khác biệt upstream; không sửa file của owner khác. Không chạy whole suite hay `--full`. Test NK1b đạt trong selector; final test được chạy riêng lại sau các sửa kiểm tra.

Hai lượt selector sau sửa resume đều hết outer timeout, không thay thế summary lịch sử bằng kết quả green. Literal đầu lượt cuối và lượt bổ sung trên BASE cố định:

```text
TEST_SELECT_INFO base=cb226077e55c5bffcbf6931bd55fbacf8d1c63ab changed=40 selected=241/1190 full=no graph_ms=908 parsed=3501 reparsed=0
TEST_SELECT_INFO base=20e2a5bafcf4b821bc38bbbb288a273fef81c381 changed=10 selected=38/1190 full=no graph_ms=585 parsed=3501 reparsed=0
```

Cả hai dừng ở nhóm Pages sau worker I1e/watchdog treo; logs/exits và `selector-timeouts-{final,saved-base}.jsonl` được giữ nguyên. Phân loại 143/144 dưới đây chỉ áp dụng lượt selector hoàn tất ban đầu. Lượt cuối quan sát 42 tên fail, lượt BASE cố định 19; toàn bộ 42/42 và 19/19 tên đã tái hiện trên BASE, kể cả bốn tên bổ sung G4b/G4c/XB3/XB4a được chạy riêng đúng name-pattern (`base-followup-four.log`, 4 fail). Danh sách đầy đủ tại `selection-followups.json`; chỉ phân loại phần log đã có, không suy kết quả cho file chưa chạy. A2 cuối chưa đạt.

143/144 tên lỗi selector tái hiện trên BASE: thiếu sharp/esbuild/playwright/pg, Windows URL double-drive, Linux `/proc` watchdog, shader hash/DOM/database và năm lỗi CLI fixture NK1a. Danh sách tên đầy đủ cùng log đối chiếu tại `failure-classification.json`. Một tên chưa tái hiện trong lượt BASE là `0 cấp phát mỗi khung ở vòng nóng (96 người đi trong đám đông dày) — nametags.js và remote_avatars.js`: selector đo 339.16 B/frame; chạy riêng lại candidate và BASE đều 7/7, lần lượt 30.61 và 31.63 B/frame. Hash test và hai runtime file giống BASE. Giữ lỗi selector gốc như một allocation-sampling fluctuation, không đổi thành green.

Final host hair-card failure là lỗi mới của NK1b, tách khỏi lỗi selector khi host subtest được skip. Bốn trial cap chỉ ở `$E/trial-cap-*` vẫn hở join và không được đưa vào implementation hoặc output cuối. Không thay hash output để né lỗi.

Lượt selector đầu bị dừng tại inherited watchdog và không có final TEST_SELECT (`test-select.log`). Lượt phân loại BASE outer 1,100 s hết hạn ở server group (`base-selected-failures.log`, exit 124); chạy **đúng** 13 failed server files qua exported `runTests`, không mở rộng dependency, hoàn thành exit 1 (`base-exact-server.log`: pass=1 fail=81 files=13). Các worker watchdog treo chỉ bị dừng sau khi xác minh PID/ancestry của job; log `selector-timeouts.jsonl`. Không che các lượt lỗi/hết hạn này.

## Review, integrity và bàn giao

Mandatory contract/brand/changed-file/scope/EOF/input/cleanup checks và từng Work/A1–A4 PASS/FAIL được ghi ở `$E/self_review.md`. Contract symbols cần đi cùng bằng chứng behavior nói trên; không dùng receipt làm attestation asset hoàn chỉnh. Không sửa runtime/world/render integration nên `tools/diag.mjs` không áp dụng cho patch offline này; không có browser/GPU/tier/recognition claim.

Final Provides 4/4, Requires 3/3 và input SHA256SUMS đều exit 0. `ci_brand_grep.mjs --json` exit 1 với đúng hai hit kế thừa (`horizon_data.js:1556`, `profile.js:4`); so BASE có 0 hit repo mới. Scanner export thật chạy trên toàn bộ changed source/data/tests, không exemptions: 0 hit. `review_checks.mjs` exit 0: đúng 10 file text allowlist, không untracked/unstaged, KNOWLEDGE prefix 2,742,054 byte giữ nguyên và chỉ append tag NK1b, 31/31 source hash đúng, final tool hashes khớp manifest, final test/fixtures trên BASE giống candidate và BASE thiếu implementation/tracked clean. `cleanup-final.json` xác nhận 0 worker/known PID của job còn lại; giữ hai runner PID 45340/54536 và mọi evidence, không đụng process khác.

Ảnh CPU cuối: `$E/out-{male,female}-{front,side}.png`; gallery `$E/index.html`, hash ảnh/source/rasterizer ở `visual-evidence.json`. Renderer là CPU orthographic evidence-only; không chứng nhận shader GPU, renderer thiết bị hoặc owner đã xem. Các bản phát triển chưa đạt vẫn giữ dưới `$E/dev-out-*`, không trộn vào output cuối.

Owner tiếp theo: NK1b follow-up phải giải quyết phân loại tóc/skin theo source, phục hồi/chứng minh biological face/neck usage và tạo join cap sạch; dựng lại hai clean run và kiểm ảnh trước khi chuyển NK1c/NK1d hoặc nhập kho NK1m. NK1k chỉ nhận phần decimation khi nguồn body được chấp nhận. Các family khác, compressed hair/grip props, PackedTint đầy đủ, pilot, runtime và GPU nằm ngoài deliverable này.

Meshy: 0 credits of 1,878 (resets 24/11). Reason: kit parts must share the N1 24-joint skin, the A12 garment topology/UVs and the PackedTint masks; Meshy returns unrigged meshes with arbitrary topology and baked colour, unusable for class A/B, hair or overlays; hats/props are simple D4-dimensioned solids built procedurally. Any later Meshy use needs a new approach with a per-part credit estimate.

STATUS: PARTIAL: final host test phát hiện tóc/card còn render và cap join lộ; chưa chứng minh đầy đủ biological face/neck preservation; A2 còn lỗi nền và hai lượt selector cuối hết timeout.
