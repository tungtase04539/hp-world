# R2cR — vanh B phia tay nam, 2026-11-13

NO-GO thuộc **RSURF**: hai cầu bắt buộc 894916681 và 894916682 có layer 2,
làm ringSurfaceCell trả cell:null cho OWN -1,22 và -2,22.
Dừng trước production run theo TASK 1–2. Không có driver, payload 183 ô hoặc
index content; không hạ layer hay bỏ phần hình vuông ngoài đường tròn 10 km.

BASE duy nhất: `42b3d1286707ba1e7bd3f8b47ccb404f608c9e12` (snapshot noibo).
Patch fix/R2c 667eeb4d3 được áp dụng bằng git am -3, commit nhập
`7fe467f8674662ec284eab2322a29c5e27729959`, không conflict.
Tag việc R2cR, tên file/API đích vẫn R2c. Linux x86_64, CPUS=4, Node 24;
không network, install, fetch, sub-agent, browser, GPU, push hoặc deploy.
Ring O0 OFF, `claim:"none"`; không phụ thuộc ring ON hoặc XB8b2.

Đã đọc primer trước mọi thao tác; CLAUDE.md, KNOWLEDGE.md (CITYX, R0,
XB1R, §8e), docs/ring/RSURF.md, docs/ring/RSEAM.md và timing correction
RSURFRFU trong docs/RSURF_REPORT.md. KNOWLEDGE.md giữ read-only.
OUT /work/evidence. Báo cáo R2cR_REPORT.md ngoài Git có cùng byte với file này.

## Nguồn và ownership

| Nguồn | SHA-256 |
| --- | --- |
| CSV 91889960 bytes | 32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11 |
| CSV .source.json, raw bytes | 65cee6816c4ea0af150d39551a7f5caeff7818bf3e9464589a37bcf3eb97c7c9 |
| R0 sectors | 51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768 |
| OWN (z,x), LF cuối | 33d68c42829fe8114bf9497afec0e357c0e53b0dc460d5336d010f1fbe160c9b |
| BASE surface.mjs | b3e9032b954a1adb9d8ea824cb323b182ff6f8bccabb975ee7dfd8be5289ac34 |
| BASE ring_a/sw/seams.json | 77e1c5a5aba34893f601af6fc6401a63f0a9a098ca9def8a8ecacf10fc179ef5 |
| BASE ring_seam/sw.json | 3db88395d02e17ad6ce219566591adf728ff435d10b5794b2e078a873aa61a30 |
| Rewritten test | 618eee5c4f8a578ebc55a1a5a76b149db5c1cec0de6bfc9e34a3a5ead912bfaf |

A0 source REQUIRES/REQUIRES_NOT + CSV: 18/18 PASS trên git show BASE.
Không đọc/ghi queue, deps hoặc log markers; gate log do box điều phối kiểm.
requires.json và source-shas.json lưu nguồn byte thật.

OWN đúng 183 key: 166 in +17 partial; không trùng bất kỳ inventory ring_a.
OWN hợp 13 B-border của R1c =196/196 SW B in/partial. Có 20 OWN key kề R1c.
own.json lưu danh sách/hash. census.txt giữ census BASE, gồm các zone token
ring_b và schema ring-budget đã có trong js/server; không phải importer payload
CITYX ring_b. Không sửa các token này. Test mới kiểm đường dẫn/import dữ liệu.

## P1–P3, hoàn tất trước T+25

P1 PASS: sidecar pin R1c seams và surface.mjs khớp BASE, host=[], đủ 116
FACING port có hai y/dxz hữu hạn, dy hữu hạn trong tolerance, class thật
road/alley/deck và per-cell surface pin đúng. Không dùng terrain-fallback làm
road. Export RING_SEAM_TOLERANCE giữ nguyên heightM=0.0309765625 và
endpointM=0.15000000000000002. Chứng cứ precondition-p1.json.

P2 PASS: partitionRing với CSV thật, trong withDarwinResourceAdapter trên
Linux, không thay số cgroup/tmpfs. Partition wall 93901.336 ms; 437119 rows,
0 invalid, 326764 eligible, thêm 4734 RB-band rows. readHalo toàn cục 60 m
của -14,10 có 1001 rows, 591 OWN eligible. ringTerrain + ringSurfaceCell +
processRingCell(...,surface,retain:true) cho 591 buildings và meshes
roads/sidewalk/ground; validateCityxGfx deep 0 errors, 1 tile. Deck way
425523898 có finite y trên terrain, ray hit finite; mọi buffer geometry hữu
hạn, roadOverWater=0. Không gọi buildRingASector hoặc bỏ qua surface param.
Hàm gốc measureCell chưa nhận surface; dùng wrapper RSURF được tài liệu hóa.

P2 cell wall=33027.416 ms, surface=525.489 ms, process peak RSS=1109752 KiB.
precondition.json, precondition.log/.exit, partition.json, ms-per-cell.json,
precondition-input.json.gz (1001 raw halo rows +21 context records) và
precondition-cell/ giữ dữ liệu thật. Payload P2 riêng 616759 bytes, lớn nhất
-14_10.json.gz=524027 bytes; inventory/hash LF giải nén ở precondition-inventory.json.
Đây là một fixture, không phải production ring B.

P3 PASS: dòng RSURF_MS_PER_CELL trong docs/RSURF_REPORT.md sau RSURFRFU
cho max=18003 ms. Projection dùng max(33027.416,18003):
1.25 × max ×183×2/4/60000 =62.958512 phút, <=95 phút.
Không lấy timing rows rỗng hoặc số đo GPU. Toàn lượt monitor ghi peak cgroup
4936871936 bytes và /work 1598324736 bytes;
đều trong trần 5.25/2.25 GiB (resources.json/.jsonl). Không có full worker run.

## Chặn capability, không phát content

bridges-preflight.json đếm đủ 37 bridge ways giao OWN. Hai way 894916681,
894916682 (Cầu Đa Độ) có br=yes, layer=2 và tim ở z>10171 m. Cả hai chạm
OWN -1,22 và -2,22, world=in; ô phủ z=9900..10350 m. Full-square ownership
bắt buộc giữ chúng dù tim ở ngoài radius 10000 m.

Probe với R0 đầy đủ trả cell:null cho cả hai key, unsupported ghi cả hai
wayId với reason="layer > 1". Fixture tối thiểu chỉ giữ nguyên hai graph
edges, roads/water/features rỗng, cũng trả null. Lệnh
`dl 120 node /work/evidence/rsurf-unsupported.mjs` thoát 1.
rsurf-unsupported.json/.log/.exit, rsurf-layer2-fixture.json và test giữ phản
ví dụ. Capability thuộc RSURF; không thuộc RSEAM hoặc R1c.
Không tuyên bố 35/37 rendered vì chưa build/audit 35 cầu còn lại.

TASK 1–3/5–6 còn thiếu: production buildRingBSector/CLI/worker pool/resume,
183 ô hai lượt, manifest frozen hp.gfx.cityx/1, graph/water gzip, index
hp.ring-b.sector/1 <=4 MiB, rows.proposed source-grounded, 915 cost rows,
p95/ratio per profile, strictAudit toàn OWN. content/cityx/ring_b/sw/ không
được tạo, production payload /work/evidence/ring_b/sw/ không được tạo.
Partial-WORLD: 17 ô chưa sinh, fallback/share toàn khu chưa đo; far-cell over
T1/T0 chưa có danh sách, không gán rỗng hay coi là zero. det.json, costs.json,
cellmix.json và checkpoints.json ghi not-run với lý do rõ ràng.

## Seam probe và bàn giao

Probe riêng dựng lại 17 OWN surface cells từ R0 đầy đủ qua RSURF, dùng
portSurfaceKind/samplePortSide của shared tool, hướng a=fromKey, b=toKey.
116/116 port có source way ID hữu hạn, y thật, dxz=0. Max |R2-yOwn-pin|
=0.000499922 m; max |R2-yR1-pin|=0.002000072 m, dưới heightM. seam.json
chứa 116 reverse obligations cùng way/edge và tolerance export. Không sửa
R1 inventories hoặc RSEAM sidecar. Probe không thay cho production payload.
Cổng R2a/R2d và mép 10 km để R2e chưa phát; chưa nhận là đã nối.

RING_B_SEAM6K_PROBE: PASS 116/116 max_dy=0.002000072 max_endpoint=0
RING_B_DET: NOT RUN — RSURF layer-2 capability gate
RING_B_SEAM6K: NOT RUN — production payload absent; surface probe only
RING_B_COST_P95: NOT RUN — no 183 ×5 production measurements

## Kiểm thử, lệnh và exit

Setup đã lưu BASE trước git am/edits, set -o pipefail; deadline.mjs gửi
SIGTERM process group, SIGKILL sau 5 giây, trả 124 nếu timeout. env.sh lưu dl.

| Lệnh | Exit | Kết quả/bằng chứng |
| --- | --- | --- |
| node OUT/a0.mjs | 0 | requires.json, own.json, precondition-p1.json |
| dl 1100 node --max-old-space-size=2048 OUT/precondition.mjs | 0 | P1/P2/P3 PASS; precondition.json |
| dl 120 node OUT/rsurf-unsupported.mjs | 1 | expected capability FAIL; hai OWN cell null |
| dl 300 node OUT/seam-probe.mjs | 0 | seam.json, 116/116 surface probe |
| detached BASE + rewritten test, dl 300 node --test --test-reporter=tap tests/ring_b_sw.test.mjs | 1 | failing-first-base.tap:4 pass/2 fail/0 skip |
| A9 explicit regression, dl 1800 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 (spec list) | 1 | regression.tap:211 pass/7 fail/2 skip |
| failed existing files replay on detached BASE | 1 | regression-base.tap:16 pass/5 fail/0 skip |
| node OUT/compare-tap.mjs | 0 | regression-comparison.json:5/5 identical name/code/full normalized error |
| dl 600 node tools/waterbfs.mjs | 0 | waterbfs.log:5 successes,0 blocked/no-water; water_debug.png ngoài repo |
| dl 300 node tools/ci_brand_grep.mjs | 0 | brand.log, 0 content hits |
| dl 300 node tools/gfx/ring_budget.mjs --check (BASE/final) | 1/1 | stdout byte-equal, budget-base/final.log/.exit |
| cmp OUT/budget-base.log OUT/budget-final.log | 0 | SHA-256 0e2ed7b476cfaf1e83b1e4474869d4579bf238de2b44353935e29ee5cc3ccd4d |
| dl 180 node primer/test_select.mjs --base BASE --json --no-cache | 0 | selection.json:51/1732 files,full=false |
| dl 2400 node primer/test_select.mjs --base BASE --run --no-cache | 1 | selection-run.log/.exit; 53 inherited +2 R2c gates |

TEST_SELECT pass=729 fail=55 files=51 ms=838475 skip=26

Test 1–2 giữ nguyên byte. Test 3 dùng RSURF cho ground/deck 425523898,
validate deep và finite geometry. Test 4 đọc RSEAM sidecar, pin nguồn và đủ
116 finite-y ports/tolerance. Test 5 là phản ví dụ layer-2 thực từ R0; test 6
kiểm không có importer dữ liệu ring B trong js/server. Guarded import chỉ
map ERR_MODULE_NOT_FOUND của đúng surfaceURL; lỗi dependency khác được throw.

Failing-first BASE test đầu thất bại đúng `R2c missing 183 of 183 owned keys`.
Final R2c mới:4 pass/2 fail/0 skip, gồm thiếu 183 ô và RSURF layer-2. Không
xóa assertion để làm xanh. Stable-ID và bad key-sha/CSV rejection của driver
chưa có, TASK 7 chưa đạt. Hai skip explicit regression là R0_OV/R0_ATTACH
unset, không phải skip mới. P2 vẫn dùng chính CSV đã ghim.

Năm lỗi explicit có sẵn: cityx_data generated count; E10 contract census;
NX225 E10/NX20 census; R1c source_text_context pin. Tên/code/toàn lỗi chuẩn
hóa đường dẫn giống BASE, lưu raw TAP và regression-comparison.json.
Selector:729 pass/55 fail/26 skip, 51 files, full=false. Đủ 53/53 lỗi ngoài R2c
được xác nhận có sẵn:52/52 paired errors +1 E10 từ explicit replay.
selection-result.json kiểm tổng 53+2=55; không có lỗi chưa phân loại.
Lệnh đầy đủ lưu trong run-regression.sh ngoài repo.
Selector failures được replay theo file trên BASE; selector-comparison.json
lưu đối chiếu name/code/full error, chỉ chuẩn hóa root/temp, TAP duration và
PID chẩn đoán. Thiếu @electric-sql/pglite và ancestor Git được giữ là giới
hạn môi trường khi cùng lỗi tại BASE; không cài dependency hoặc sửa pin.

## Fences, Provides và tự kiểm

A8 git diff --exit-code BASE trên mọi fence thoát 0. 134 pre-existing
CITYX/mapdata hashes giữ nguyên. build_pages selectFiles HEAD/BASE có 2020
file mỗi phía, added=[], removed=[]. Changed text và JSON giải nén của P2
brandHits=0. fences.json, protected-shas.json và pages-compare.json giữ chứng cứ.

Changed+untracked chỉ có tests/ring_b_sw.test.mjs, docs/ring/R2_SW.md,
docs/R2c_REPORT.md. Không sửa runtime, shared builder, R1, RSEAM, content
hoặc KNOWLEDGE.md. Provides doc schema đạt; production tool và sector thiếu,
đúng trạng thái NO-GO, không nhận là hoàn tất. provides.json ghi FAIL trung thực.
self_review.md soát lại P1–P3, TASK 1–7 và A0–A10; required FAIL cấm GO.
Mọi scratch được dọn sau khi giữ evidence. Commit chỉ WRITE_SET, subject
`R2cR: sinh du lieu vanh B phia tay nam`, trailer Co-Authored-By theo yêu cầu.

## R2cR (2026-11-13)

Full-square ownership giữ cầu ở góc ngoài 10 km dù tim ở ngoài bán kính.
Phải kiểm bridge census/supported class trước pool; projection đạt và seam
có y không chứng minh mọi OWN square được hỗ trợ. Dùng đúng wrapper RSURF,
không truyền surface vào hàm cũ rồi coi tham số bị bỏ qua là đã dùng. Không
hạ layer, lọc radius hoặc tạo deck riêng để che thiếu capability. RSURF cần
hỗ trợ hai way trên, RSEAM tái pin nếu surface đổi, rồi chạy lại toàn bộ
R2cR hai lượt với đủ cost/XB1R/index/inert gates.

STATUS: NO-GO: RSURF unsupported layer-2 bridges 894916681,894916682 in OWN -1,22 and -2,22
