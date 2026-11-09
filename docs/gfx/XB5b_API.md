# XB5b — API nghiệm thu và bàn giao

`tools/qa/gfx/xb5b_accept.mjs` điều phối QA, không thay source runtime. Street giữ OFF mặc định. Kết quả hộp chỉ có phạm vi CPU geometry/count/identity với art lite và SwiftShader; GPU/Gate B được bàn giao riêng.

Các ABI đọc từ dispatch, không triển khai lại trong runner:

| Export | Tệp / chữ ký |
| --- | --- |
| `STREET_PASS_IDS` | `js/gfx/street/place.js`, frozen `[1,2,3,4,5,6,7,8]` |
| `checkStreetBudget` | `tools/gfx/street_budget.mjs`, `({profiles=PROFILES,cells=null,source=null,maxPlanningMs=900000,onCell=null}={})` |
| `resolveCamera` | `tools/qa/gfx/golden_lib.mjs`, `(scene,key,LM)` |
| `conditionToHook` | `tools/qa/gfx/golden_lib.mjs`, `(c)` |
| `runProbe` | `tools/qa/gfx/xb10_probe.mjs`, async `(options={})` |
| `install` | `js/gfx/golden_hook.js`, `(h=globalThis.window?.__hp,{assetController=null}={})` |
| `DRESSING_LIMITS` | `js/gfx/street/cull.js`, frozen profile rows, derive từ budget/rules/session1 |
| `dressingCosts` | `js/gfx/street/cull.js`, `(plan,view,profile=plan.profile)` |

Các giới hạn áp dụng nguyên giá trị nguồn, thứ tự T3/T2/T2M/T1/T0: session2 calls `29/24/14/11/6`, whole-street `57/48/27/21/12`; submitted main triangles session2 `420000/280000/126000/70000/null`, whole-street `900000/600000/270000/150000/null`. T0 chỉ có ceiling triangles toàn thế giới `400000`, không có street share. Mỗi cell giữ batch caps `13+2 bikes+1 decal`; shadow báo riêng và full pipeline vẫn chịu budget toàn profile.

Bản handoff gọn xuất `profiles[].instanceCaps` từ đúng source `STREET_RULES.caps.instances` đã pin. Các chuỗi “all”, LOD/baked/planes được giữ nguyên. T0 vẫn có umbrellas 20 và bikes_mid 300; các cap zero của seating/clutter/decals/facade_clutter/bikes_near được ghi riêng. T1 decals 80 là cap kế hoạch, còn loại bỏ ground decals thuộc policy render XB3.

`profiles[].world` ghi giới hạn nguồn `budget.js` và các hàng actual toàn thế giới của count windows. Không có window thì `measured=0`, `rows=[]` cùng lý do chưa đo; không lấy Node street costs làm actual world triangles/programs/textures. Các giới hạn này không bao gồm chứng nhận frame time hay VRAM trên GPU thật.

```js
import {runStreetAcceptance} from '../../tools/qa/gfx/xb5b_accept.mjs';
const result = await runStreetAcceptance({
  base: '/work/base-red',
  out: '/work/evidence/xb5b/acceptance',
});
// result.pass, result.status, result.gates, result.handoff
```

CLI: `timeout 14400s node tools/qa/gfx/xb5b_accept.mjs --base <pristine-tree> --out <dir>`, với `NODE_OPTIONS=--max-old-space-size=1536`. Exit 0 yêu cầu mọi gate hộp đạt; FAIL hoặc dữ liệu thiếu trả exit 1/PARTIAL. Base sai/thiếu bị reject trước khi mở browser. Cây base phải là archive của root commit dispatch. Checker so Git blob, chỉ chấp nhận chuyển LF→CRLF đã được khai báo bằng `eol=crlf`, giữ SHA-256 của byte được phục vụ. Test/fixture mới trong archive không thay source baseline.

`buildHandoff` trả metadata độc lập; caller không thể sửa API map của lần gọi sau qua object đã nhận. Cửa sổ ON phải có `measurement.profile` và profile của street costs trùng profile yêu cầu. Baseline chương trình là số linked programs thật của cùng profile/pose; SHA set không được dùng thay số chương trình. Baseline không có trong ma trận OFF nguồn vẫn là thiếu bằng chứng, không vay từ tier khác.

Warm60s lưu initial position, các vị trí mẫu và `drivenMetres`; PASS còn đòi chuyển động ngang thực, rendered frames và zero program/link growth trong native dynamics. Chỉ giữ phím khi đứng yên không đủ cho drive gate.

`acceptancePlan(options)` trả snapshot mới, deterministic và không mutate caller. OFF có 9 boots: base/base-repeat/final × T3 absent/T3 zero/T1 absent, mỗi boot 16 golden walk + 24 standard views. ON có 5 boots × 48 poses từ `golden_scenes.json`, `resolveCamera`, `conditionToHook`, phone overrides và `views_std.json`. PC 640×360; phone 195×422 giữ aspect nguồn 390×844; DPR 1, CPU scale 0,5. Deadline thu OFF 600.000 ms/boot được công bố trong plan; pose còn lại giữ nguyên ID và thành unmeasured FAIL. Đây là giới hạn thu của hộp, không thay thế yêu cầu đủ ma trận.

`foldVerdicts(rows, expectedIds)` yêu cầu ID hợp lệ/duy nhất, đủ gate và `pass === true`. Không biến failure kế thừa thành allowance. `diagVerdict(record)` yêu cầu completion, borrowed browser, source SHA, stdout/stderr và exit 0; exit khác 0 hoặc signal luôn FAIL.

`excessOverNoise(base, repeat, final)` nhận record cùng pose/profile/viewport/hide policy/condition/camera/projection, complete scene/geometry audit, ba canonical SHA và tập SHA nguồn GLSL đã link thực. OFF còn yêu cầu không có street API/mesh/GPU/atlas allocation. Pixel phải là RGBA đã decode đúng viewport. Mỗi channel dùng `max(0, abs(final-base) - abs(repeat-base))`; bất kỳ excess nào khác 0 đều FAIL. Missing/mismatch fail trước phép trừ. Noise khác 0 không được ghi pixel-identical. Runner giữ raw decoded deltas riêng cho cặp bị reject; các số đó không cấp noise allowance.

Audit hash byte BufferAttribute trước callback authored giải phóng CPU array; chỉ giữ hash, vẫn gọi callback gốc. Draw audit giữ actual uniforms/state; linked GLSL lấy toàn bộ raw source set, không loại bớt owner. `programAudit.rawProgramCount` là số chương trình thực; số SHA duy nhất được báo riêng. Program budget dùng baseline raw đúng profile/source pose, không suy từ độ dài SHA set hay profile khác. Không có baseline thì hàng programs FAIL.

ON đếm 8 completed rendered frames/pose bằng đồng hồ native, giữ traffic/NPC và condition nguồn. Chỉ phase screenshot mới bật image clock/golden hook. Counts dùng actual composed owner, `DRESSING_LIMITS`, `dressingCosts` và `budget.js`: calls toàn pipeline/main, submitted main/shadow triangles, memory allocation estimate, texture row và programs over base. Allocation chưa rõ không thành memory PASS. Mỗi cell giới hạn 13 kit + 2 bike + 1 decal calls.

| Profile | Session2 / whole-street calls | Session2 / street main tris | Whole-world tris |
|---|---:|---:|---:|
| T3 | 29 / 57 | 420.000 / 900.000 | 6.000.000 |
| T2 | 24 / 48 | 280.000 / 600.000 | 4.000.000 |
| T2M | 14 / 27 | 126.000 / 270.000 | 1.800.000 |
| T1 | 11 / 21 | 70.000 / 150.000 | 1.000.000 |
| T0 | 6 / 12 | null / null | 400.000 |

Shadow được ghi riêng và tính trong whole-pipeline triangle row. Bảng là giới hạn nguồn được đọc qua API, không nâng trần. Memory accounting là CPU allocation estimate; physical VRAM vẫn DEFERRED. Sau đủ 48 path được đo/warm, runner dùng existing land vehicle và ArrowUp ít nhất 60 giây; yêu cầu không có SHA mới, raw program count tăng hoặc linkProgram mới. Không nhận timing SwiftShader thành perf chứng nhận.

`visibilityPolicy(row)` giữ planned/eligible/rendered/policyDisabled và authored source/reason. Eligible category bắt buộc mà rendered 0 là FAIL. Closed hours, literal zero-cap và T1 ground-decal exclusion được ghi riêng. Đếm từ frustum/LOD IDs, parked submitted index ranges với transformed bounds và wire batches/source segments/frustum/radius. Crop inspection không cấp visibility PASS; không suy occlusion. C2/C3/C5/C8 dùng nguyên source camera/conditions.

Atlas dùng final `createStreetSignAtlas`, real Canvas2D/FontFace và WebGL upload trong browser đang sở hữu. Lỗi từng type được giữ, không thay từ authored để cứu phép đo. `sap_cho` giữ policy không biển. Layout không có production join được ghi factory-only exemplar. Bounds/crops Ể/Ộ/Ỗ/Ữ dùng `inspectGlyphs` và actual transforms; fallback diagnostic nếu factory reject không phải PASS. Be Vietnam Pro 800 tổng hợp từ font 700 được công bố. Resource stats trước/sau dispose được lưu; CPU slice duration không là timing gate.

Runner gọi `street_budget.mjs --profile all --json` một lần, lưu JSON gzip cùng command/source/output hashes. Nếu cùng output đã có bản đo và pins/bytes đúng với `executions:1`, runner dùng lại, không tự chạy lại failure. JSON đầy đủ nằm trong `handoff.json → worldBudget.data`. Node topology không phải world renderer; shadow 0 khi `shadowPasses:0` không chứng minh shadow thực.

Một Chromium process phục vụ các context tuần tự, gồm cả diag và atlas. Diag chạy nguyên `tools/diag.mjs`/`launch.mjs`; loader tạm đổi biên Playwright sang browser đang sở hữu, chọn solo và chỉ đóng context mượn. Assertions/stdout/stderr/exit gốc được giữ. `runProbe` được import callable và dùng các helper camera/GLSL có thật; không gọi launcher của `runProbe` bên trong runner. Lượt đo này có cập nhật các QA observer trong cùng process; source/hash và những lần cài lỗi đều ở evidence. Đây không phải replay sạch của duy nhất phiên bản source cuối; xem `docs/XB5b_REPORT.md`.

`buildHandoff(input)` và `validateHandoff(h)` tạo/kiểm `hp.gfx.street.handoff/1`: APIs, pass IDs/counts, source/base/input/plan/evidence hashes, world budget JSON, all-profile rows, coverage/rejections, glyph/identity và deferredToGateB. PARTIAL vẫn giữ null/lý do cho dữ liệu chưa đo; GO còn cần đủ measured fields và mọi gate. Published compact JSON trong `XB5b_HANDOFF.md` được parse/assert bởi test; bản đầy đủ ở evidence.

XB10b phải REQUIRES `STREET_PASS_IDS` + `runStreetAcceptance` + `hp.gfx.street.handoff/1`, thêm dependencies XB5b + XB2cH và đợi `NOIBO_MERGED XB5b` cùng XB2cH. Các tệp XB10b không được sửa. Mọi item deferredToGateB vẫn DEFERRED; street OFF.
