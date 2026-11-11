# XB10bJFU — bounded P3 street gate (2026-11-11 UTC)

P3 **FAIL sau đủ 300 s chờ trước drive**, owner **XB5b**. Áp dụng bản
follow-up: không dùng snapshot đầu boot làm verdict, không dừng vì STATUS
lịch sử. Trong 238 mẫu / 300291 ms, `frame.ready=false`, `failure=null`,
`planning=true`, `needsInitialPlan=true`, `replans=2`, `builds=0`, pass 3–8
đều bằng 0. Stop rule yêu cầu dừng tại đây; registry, regeneration, binding
và acceptance 1–6 chưa hoàn tất.

`XB10_BASE=7e6d3a688c00f029cbe73e5ec1c40d4332bffde6` là snapshot hộp hiện tại.
Chỉ đọc nội dung/hash và so với snapshot này; không kiểm lịch sử/ancestry.
Primer được đọc đầu tiên. Báo cáo dùng UTC; tại Việt Nam lượt này là 12/11.
Bằng chứng mới ở `/work/evidence/xb10b/` (`E` bên dưới).

## Gate P1–P6 và preflight

| Gate | Kết quả |
| --- | --- |
| P1 | ACCEPTED theo task: XB5bSLFU đủ năm profile async dưới 300 ms mỗi slice, khớp byte/SHA sync; T2M max 291.945 ms. Các STATUS street lịch sử không dùng làm stop. |
| P2 | ACCEPTED; A6 trên snapshot này PASS 3/3, `E/a6.log`. |
| P3 | FAIL sau bounded wait trước drive; dữ liệu và reproducer bên dưới. Owner XB5b; không sửa code street. |
| P4 | ACCEPTED; các kit checklist/DPR/LOD0/21:00 giữ host Gate B và owner. |
| P5 | Target NX123 là **273296 T3 / 118327 T1**. Pin cũ 272892/117923 stale +404 mỗi profile; owner NX123. Chưa chạy lm_check base/final vì P3 stop. |
| P6 | Checker inputs/requires đã chạy; provides và final kiểm trên patch dừng. Không sửa checker. Append một heading KNOWLEDGE mới có suffix JFU, giữ nguyên mọi byte cũ. |

`check.mjs inputs`: PASS 32/32; `requires`: PASS 43/43. Các contract có
trong task-file: PASS 49/49, kể cả REQUIRES_NOT; REQUIRES_LOG thuộc host
precheck, task miễn kiểm lại. `inputs.log`, `requires.log`, `requires.json`
và `task-contracts.json` giữ kết quả.

`node tools/gfx/build_actor_look.mjs --in /work/attach/XB7-in --check`
exit 0, in `XB7 generated data matches` (`xb7-check.log`). Source inventory
hash đủ bảy generator, tám upstream output, 12 canonical input và bảy raw
XB7 file; SOURCE_MAP đối chiếu 16/16 JSON/SPEC byte-identical. Hai metadata
XB7 đúng SHA task; chưa cp/stage chúng vào repo khi P3 chưa đạt.

Parser thật `parseGfx2('?gfx2=1', {qa:true})` bật đủ 14/14 key: core,
grade, kits, materials, light, sky, weather, street, veg, water, surfaces,
actors, lod, diet; không warning. **XB10_ON=gfx2=1**.
`gfx2=1,street` chỉ bật street/core và warning unknown 1; không dùng.
`flag-membership.json` giữ từng has().

Baseline đã stage bằng git archive snapshot tại `/work/xb10-base`, chỉ
link deps/lite assets bên ngoài repo. Không thay source/asset/pin hoặc
thêm symlink trong repo.

## P3 mới: bounded readiness trước drive

```sh
XB10_PRE_DRIVE=1 \
XB10_PRE_DRIVE_OUT=/work/evidence/xb10b/p3 \
NODE_OPTIONS='--import ./tests/fixtures/gfx_xb10b/p3_checks.mjs' \
node tools/qa/gfx/xb10_probe.mjs --mode combined --final . --profiles T1 --flags gfx2=1 \
  --checks tests/fixtures/gfx_xb10b/p3_checks.mjs --out /work/evidence/xb10b/p3
```

Probe XB10a giữ nguyên byte. Vì probe chỉ import checks **sau** drive,
fixture được preload để bọc đúng `page.keyboard.down('ArrowUp')`: poll
`__hp.gfx.street.stats()` tối đa 300000 ms, interval tối đa 1000 ms, trước
khi chuyển input này cho Playwright. Probe đã vào solo, chọn T1, teleport
và mount xe thật. Chỉ quan sát QA; không thay world/planner/queue/clock,
không tăng slice limit, không pause/hide dynamics.

Điều kiện đọc đúng API: `stats().frame.ready`,
`stats().frame.failure`, `stats().passCounts[3..8]`. Chỉ sau khi đủ các
điều kiện mới mark journal `ready`; cuối drive mới đọc
`events('ready')`, count theo rendered frames và coverage ít nhất 60000 ms.
Fixture GBFXa frozen không bị sửa.

| Quan sát | Đầu wait | Cuối wait |
| --- | ---: | ---: |
| Browser performance.now, ms | 91535.7 | 391579.7 |
| frame.ready | false | false |
| frame.failure | null | null |
| planning / needsInitialPlan | true / true | true / true |
| replans / builds | 2 / 0 | 2 / 0 |
| pass 1 / 2 | 3068 / 17181 | 3068 / 17181 |
| pass 3 / 4 / 5 / 6 / 7 / 8 | 0 / 0 / 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 / 0 / 0 |

238 mẫu, wall wait 300291 ms; không có mẫu nào đạt admission. Probe exit 1,
`fatal=null`, `closed=true`. `drive.startedAt=null`, 0 drive frames và 0
samples: `drive.elapsedMs=300363` bao gồm barrier bị reject, **không phải
cửa sổ lái đã chạy**. Không mark `ready` sau timeout; ready-journal clause
là UNMEASURED, không nhận null/unknown-mark thành zero-create PASS.

T1/Three r186.1, Chromium156, GPU string là ANGLE Vulkan SwiftShader.
0 pageerror, 0 console error (gồm shader error), 0 HTTP error. Có **hai**
request cancellation `net::ERR_ABORTED`: `/assets_lite/lechan.glb` và
`/assets_lite/N1_Nam.glb`; giữ nguyên trong session log, không báo 0 request
failure. Một Chromium mỗi lúc; browser và hai server của probe đã đóng.

Evidence: `p3/street-before-drive.json` có toàn bộ mẫu timestamp;
`p3/street-initial.json.gz` là stats ban đầu đầy đủ;
`p3/summary.json.gz`, `p3/combined/comparison.json.gz`, `p3.log`,
`p3-verdict.json`, `p3-reproducer.md` giữ lệnh/kết quả nguyên gốc.
JSON lớn được gzip không đổi byte nội dung; compression.json giữ raw SHA/size.
Validator combined còn báo thiếu singleLibrary/patch/exposure/solar vì
fixture này chỉ đo P3; không coi đó là bốn lỗi runtime vừa tái hiện.

Lượt instrumentation đầu bị ngắt để sửa lỗi QA đọc nhầm top-level ready
thay vì frame.ready; giữ nguyên ở `p3-instrumentation-attempt/` cùng log.
Nó không được dùng làm verdict upstream. Browser cũ đóng trước lượt đủ
300 s. Không chạy lại để thay verdict FAIL sau bounded wait này.

## Kiểm thử và acceptance 1–6

Fixture có sáu behavioral tests: chờ frame.ready và toàn bộ pass, timeout
hữu hạn dù top-level ready đánh lừa, planning failure, đọc ready journal
và bắt late create dù count bằng nhau, drive đủ coverage, thiếu mark/frame
phải fail. Lệnh `node --import ./tests/net/register.mjs --test
--test-concurrency=1 tests/gfx_xb10b_*.test.mjs` xanh **6/6**, 0 skip/TODO
(`p3-fixture-green.log`). Chạy đúng test mới trên snapshot đỏ vì chưa có
fixture (`p3-fixture-base-red.log/json`). Đây là red/green của QA barrier;
không nhận là red/green của look overlay chưa triển khai.

| Acceptance | PASS/FAIL | Evidence / phần chưa hoàn tất |
| --- | --- | --- |
| 1 | FAIL — NOT IMPLEMENTED | Chỉ QA barrier 6/6; chưa có registry/generator/look/binding, hai temp generation, numeric overrides và rejection tests. xb10_look.mjs --check chưa có để chạy. |
| 2 | FAIL — NOT RUN | P3 stop trước acceptance invocation. parity-expected.json: 48 comparisons UNMEASURED, không re-baseline. |
| 3 | FAIL — UNMEASURED | counts-expected.csv/json: 288 expected rows, 0 measured; value/control/split/class=null, limit lấy budgetFor thật. Không tạo allocation catalog khi chưa có unknown-texture census. |
| 4 | FAIL — NOT RUN | P3 không thay SAME invocation acceptance 2. Drive chưa bắt đầu; ready journal/library/patch/exposure/solar chưa được nghiệm thu. |
| 5 | FAIL — NOT RUN | lm_check, waterbfs, whole-client base/final và diag không chạy sau P3 stop. Không nhận pin NX123 đã được đo trong lượt này. |
| 6 | FAIL — PARTIAL | Provides 1/5, thiếu bốn implementation files; native scope/append/brand, whitespace và parity pin kiểm riêng cho patch dừng. |

Không có measured count row để phân loại INHERITED/GFX2. Không thay
budget.js hoặc parity pins. Một lượt tiếp theo chỉ được ghi GATEB_ENTRY GO
khi đủ các acceptance quy định và đủ 288 row non-null; mọi over-budget row
cần same-cell/profile control, correlated subsystem split và class.

## Phạm vi, tài nguyên và bàn giao

Chỉ đổi hai tài liệu, append một heading KNOWLEDGE và thêm fixture/test P3.
Không có product/generator/generated-output/material binding/camera diff,
không hand-edit mapdata. C2/C5 walk và C4 phone giữ owner
X0cF-FOLLOWUP/XH0a; C8 seams giữ owner XB8. Không có defect hunk runtime.

CPU quota cgroup 8; RAM cap 6979321856 B, peak tới sau P3 6473588736 B;
/work dùng 1496715264 / 2684354560 B lúc chụp resources-after-p3.json,
evidence lúc đó 14445975 B. Snapshot base ngoài repo khoảng 321 MiB.
Regression selector hoàn tất sau khi browser đóng, exit 1:
`TEST_SELECT pass=394 fail=2 files=37 ms=942624 skip=20`.
37/1391 tệp, full=false; test-select.log và test-select-plan.json giữ chi tiết.
Hai lỗi kế thừa đã replay trên snapshot theo đúng tên: E10 environment
census (cùng hai path host thiếu gate), J12b two generator runs (cùng hai
SHA generated/committed không khớp). e10-comparison.json và
j12b-comparison.json giữ lệnh và hash; không sửa test/producer ngoài phạm vi.
20 skip giữ nguyên log, không nhận là PASS. Không có lỗi mới được phát hiện.
Một selector trước khi hoàn tất scope docs bị ngắt; giữ test-select-pre-docs*
riêng, không nhận là kết quả cuối.

Native final đạt `PASS scope/append/brand 5 paths`, zero changed-file brand
hit; whitespace, parity-pin và product-source diff đều exit0. KNOWLEDGE giữ
nguyên prefix2866926byte, thêm đúng một heading suffix JFU. Primer
accept_check sau commit đầu đạt STATUS PARTIAL; kết quả sau commit cuối
trong self_review.md. Đây là kiểm hành chính patch dừng, không đóng các
acceptance hoặc tạo bốn implementation PROVIDES còn thiếu.

Owner XB5b cần tái hiện bounded browser admission bằng đúng lệnh/fixture
trên và bảo đảm pass 3–8 dương trước drive. Không quy nguyên nhân chỉ từ
slice timing CLI; không sửa package của owner khác. Sau khi gate đạt, tiếp
tục toàn bộ registry/overlay/binding và acceptance 1–6, giữ round1
`overrides=[]`, metadata XB7 cp byte-identical và pin NX123 hiện hành.

no GPU timing, colour or Gate B claim

GATEB_ENTRY: NO-GO: P3 failed after 300 s bounded wait; acceptance 1,2,4,5,6 incomplete and 0/288 count rows measured
STATUS: PARTIAL
