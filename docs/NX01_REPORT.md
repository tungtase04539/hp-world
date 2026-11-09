# NX01 — Bằng chứng học món solo trên Sổ G16

Ngày thực hiện: 2026-11-08 (UTC). BASE của hộp là
`3bf9146ff8e7a9f14004675da80f470c472b3abd` (`git rev-list --max-parents=0 HEAD`),
không phải một ref `noibo` có thể truy cập trong hộp. Bằng chứng ở
`/work/evidence/nx01/`; mô tả API ở [NX01_FOOD_PROOFS.md](v2/NX01_FOOD_PROOFS.md).

Đã cung cấp adapter Sổ đồng bộ dùng cùng `q` với G4 và producer bằng chứng
find/taste/presence từ G12 + receipt tiêu thụ G10 thật. Không có producer hay
luồng thu nhận/học món mới được nối vào giao diện I1 trong việc này.

## Các tệp bàn giao

| Tệp | Thay đổi |
| --- | --- |
| `js/v2/solo/so.js` | `SO_FOOD_TX_VERSION = 1`, `foodAdapter({proofs})`; kiểm Sổ G16, thứ tự stamp, cùng store/account và vòng đời. |
| `js/v2/solo/food.js` | Giữ adapter tường minh; kiểm đồng bộ, trạng thái trước khi ra khỏi giao dịch và persistence sau commit. |
| `js/v2/solo/food_proofs.js` | `FOOD_PROOFS_VERSION = 1`, `createSoloFoodProofs`; capture, tra cứu qua q, lịch NPC và 4 m, replay/receipt/vòng đời. |
| `tests/v2/nx01_food_proofs.test.mjs` | 23 ca hợp thành thật, các ca âm, rollback/reload và kiểm Requires/Provides/chữ ký. |
| `tests/v2/fixtures/nx01/real.mjs` | Catalogue/plugin G4, catalogue G16, dữ liệu G12 thật; backend tệp và seam quan sát quanh store G0 thật. |
| `docs/v2/NX01_FOOD_PROOFS.md` | API `NX01_FOOD_PROOFS_V1`, schema, quyền sở hữu giao dịch và ví dụ hợp thành. |
| `docs/NX01_REPORT.md` | Báo cáo và ghi chú append-ready cho integrator. |

Không sửa authorities G4, store G0, G10/G16/data, `so_boot.js`, các kiểm thử cũ,
KNOWLEDGE, lock/dependency, tài sản, API host hay nhánh dịch vụ ngoài phạm vi.

## API và giới hạn của bằng chứng

`foodAdapter` trả `{read(q),write(q,next),proofs}` đóng băng. `read` trả bản sao
`{entries}` qua chuẩn hóa/validator G16 và kiểm thứ tự `tim/nem/hoc`. `write`
kiểm lại entry, membership, timestamp cũ và đúng một chuyển stamp hợp lệ bằng
`confirmEntry`; G4 `advanceRecipeLearning` và authority vẫn kiểm canonical NPC,
stage, task/log và lesson. Chỉ entry `am_thuc` thay đổi được ghi vào account
`solo` trong `root(q)` của `hp3d.v2.so.v1`. Album/photoClaims, G16 receipts,
evidence, toldStories, legacy và account khác giữ nguyên.

Producer có `captureFind`, `captureTaste`, `find`, `taste`, `teacherNear`,
`dispose`. Capture chỉ nhận ID, không nhận NPC/giờ/vị trí/receipt DTO/verified.
Danh mục canonical và alias dùng dữ liệu G4; G12 dùng `npcStateAt` với một mẫu
giờ/mưa/vị trí tin cậy, NPC phải đang làm việc, nói chuyện được, đứng tại nơi
làm và trong bán kính **4 m**. Chỉ seller null mới dùng teacher. Teacher được
tính lại tại cả start và finish, không giữ boolean từ lần trước.

Khóa proof là `v2.food.proofs.solo.v1` trong cùng tài liệu G0. Event giữ canonical
food, stage, NPC, giờ quan sát, vị trí/mưa và receipt identity; index request
giữ toàn bộ capture intent, index consumption chỉ cho một taste event dùng
một receipt. Replay y hệt trả evidenceId/giờ gốc; đổi stage/food/alias spelling
hoặc consumptionId bị từ chối. Lookup qua q kiểm lại account, food, stage,
giờ, lịch quan sát và binding của event/request/receipt.

Receipt G10 thật ở `v2needs:solo:receipt:<consumptionId>`:

```js
{intent:{action:'consume',kind:'food'|'drink',id:canonicalFoodId,tasty:boolean},
 result:{bungNo,suc,effects:{moveMul,canRun,heavyTaskMul},buffUntil}}
```

Producer đọc receipt bền vững qua q, kiểm action/kind/id và kết quả nhu cầu hữu
hạn/nhất quán. Các món thuộc job trà/cà phê cần receipt `drink`; không ép đồ
uống thành `food`. `tasty:false` vẫn hợp lệ, `tasty:true` không cấp quyền.
Receipt này **không có thời điểm tiêu thụ**: `atMs` là lúc producer quan sát
receipt cùng seller hiện tại, không phải `consumedAt`. Không thể chứng minh
tiêu thụ xảy ra tại seller hoặc sau find từ schema G10 hiện có. G4 chỉ so thứ
tự thời gian bằng chứng/stamp. Đây là authority solo cục bộ, không chống việc
chủ thiết bị viết lại đồng bộ toàn bộ local storage, không cấp quyền online,
tiền, XP hoặc vật phẩm.

## Giao dịch, persistence và tích hợp

G10/G16/proofs/G4 phải dùng **cùng instance `createLocalSoloStore`**; store thật
truyền chính nó làm q. Adapter từ chối q/store/account khác, persistence thiếu,
thenable, abort/dispose/stale session. Adapter không mở tx, không gọi public
async `so.confirm`, không phát sự kiện; G4 trả emits sau khi outer tx hoàn tất.
Khóa `v2.food.solo` vẫn chỉ giữ request/lesson receipts, không giữ Sổ thứ hai.

G0 hiện chuyển sang RAM khi ghi storage bị từ chối. NX01 kiểm sau commit,
trả unavailable và không đưa ra completion emit; bản RAM có thể còn trạng thái
thử ghi. Kiểm durable state bằng store mới cho thấy không có stamp `hoc` đã
lưu sau lỗi quota. Không sửa hành vi fallback của G0 ngoài phạm vi.

Cả `createStandaloneSoStore` tường minh và fallback mặc định của `createSoloSo`
đều từ chối foodAdapter với `ruleError('unavailable')`; `state`/`confirm` cũ vẫn
hoạt động. Sửa thông tin APPROACH C3: I1 mới **đã gán**
`game.soOptions.store = solo.store` trong `integration/boot.js:87–91`, và
`startSo` đọc options trong `so_boot.js:42,172`. Legacy/default mới là standalone.
NX01 không nối/import dữ liệu standalone; integrator sở hữu migration/bridge đó.
I1 vẫn phải nối input simulation tin cậy và capture từ action đã validate,
cùng luồng acquisition/lesson UI. Kiểm thử authority không chứng nhận UI hoàn chỉnh.

## Kiểm chứng

Mọi lượt dài dùng bash `set -o pipefail`, `timeout`,
`NODE_OPTIONS=--max-old-space-size=1536`; một test file process mỗi lúc, không
Chromium, không cài gói, không whole suite/`--full`. Lệnh/exit code lưu tại
`commands.txt` và các tệp `.exit` trong evidence.

BASE RED chạy trong detached scratch `/work/nx01-base`, chỉ chép kiểm thử mới
và fixture riêng; không có sửa runtime. Ca đầu thất bại bằng **ERR_ASSERTION**
`missing q-bound Sổ food adapter` (`expected function`, `actual undefined`),
trước dynamic import producer. `base-red.tap` có 0 pass / 1 fail, exit 1;
không lấy lỗi module-load làm bằng chứng RED.

```sh
timeout 480s node --test --test-concurrency=1 tests/v2/nx01_food_proofs.test.mjs
```

GREEN cuối: 23 pass / 0 fail / 0 skip / 0 todo, exit 0;
`focused-exact.log` là lệnh đúng trên, `final-green.tap` thêm reporter TAP.
Chạy lại đúng bản kiểm thử mở rộng cuối trên BASE (`base-red-expanded.tap`)
cũng thất bại bằng assertion thiếu adapter, không phải unresolved import;
`base-runtime-clean.exit = 0` xác nhận không có thay đổi runtime trong scratch.
Ca chính ghi qua backend tệp, mở backend/store/Sổ mới từ bytes trên đĩa.
Sáu plugin G4 thật đều hoàn tất full recipe bằng canonical event logs; Sổ mới
giữ `tim/nem/hoc`, progress đúng, finish/replay sau reload không thêm stamp/emit.

Lỗi chèn ở `q.set` sau Sổ và trước commit receipt được kiểm bằng store G0 thật:
trong q đã thấy `hoc` và lesson finished nhưng durable bytes vẫn là trước tx;
sau throw, entries/lesson/receipts/evidence trở lại nguyên trạng, không emit.
Retry thành công đúng một completion; retry tiếp không ghi hoặc emit thêm.
Các assertion ở `final-green.tap`, ca `throw after G16 write...` và
`canonical event logs complete every real G4 plugin...`. Raw task/log/state và
giao dịch ở `traces/canonical-composition.json`, `traces/q-identity.json`,
`traces/rollback-retry.json`; bật bằng `NX01_EVIDENCE_DIR` khi chạy focused.

Các ca âm gồm seen_unconfirmed import, stage/time sai thứ tự, evidence tương
lai/thiếu/tamper, NPC/food/account/q sai, teacher xa/ngủ, alias, thay replay,
consume sai action/kind/canonical ID, DTO/tasty giả, receipt đổi sau capture,
persistence mất, thenable, abort/dispose/stale cả trước và giữa giao dịch.
Standalone/default refusal kèm state/confirm và bảo toàn dữ liệu khác đều đạt.

Selector preflight `--json`: 146/1204 tệp, `full=false`
(`test-select-preflight.json`). Lượt chạy thêm `--concurrency 1` để tất cả nhóm
tuân giới hạn một test process:

```sh
timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run --concurrency 1
```

Kết quả, exit 1 (`test-select-run.log`):

```text
TEST_SELECT pass=1082 fail=5 files=146 ms=1051878 skip=20
```

CHROME_PATH/PW_PATH trỏ tới hai đường dẫn không tồn tại ghi trong `commands.txt`,
vì đề bài cấm Chromium. Không sửa hoặc lọc kiểm thử cũ. Đã chạy lại đúng bốn tệp
lỗi trên detached BASE bằng cùng env, register loader và concurrency 1:

```sh
timeout 480s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/club_form.test.mjs tests/e10_hermetic_census.test.mjs tests/gfx_xb2a_provides.test.mjs tests/v2/g9_phone.test.mjs
```

BASE có 5 pass / 5 fail, exit 1; cả **năm tên lỗi giống candidate**
(`baseline-inherited.tap`, `inherited-comparison.json`):

| Tệp / ca | Lý do tái hiện trên BASE |
| --- | --- |
| `club_form.test.mjs`: club polling preserves edited form… | Import Playwright bị chặn bởi env không trình duyệt, trước launch. |
| `e10_hermetic_census.test.mjs`: every pinned Git, host or box input… | 12 test/fixture upstream có external input chưa khai env contract. |
| `gfx_xb2a_provides.test.mjs`: static isolation… | Upstream `js/gfx/street/input.js -> js/gfx/kits/plan.js` chưa trong ranh admitted. |
| `v2/g9_phone.test.mjs`: G9FU fleet phone entry… | Assertion `host.children[0].textContent.startsWith(title)` sai ở BASE. |
| `v2/g9_phone.test.mjs`: G9 real Chromium Fleet phone… | Browser path bị vô hiệu hóa theo nhiệm vụ; runner từ chối trước launch. |

20 skip kế thừa giữ nguyên: 3 browser/font/DOM, 8 Python/Pillow, 6 release/pinned
asset storage, 3 attachment/data-gated (R0/G23). Danh sách nguyên văn ở
`selected-skips.txt`. Các kiểm tra này chưa xác minh. Không có lỗi mới trong
phần đã chạy; không lấy lỗi/skip kế thừa làm PASS hay sửa ngoài phạm vi.

Audit cuối ở `audit.json` gồm tất cả đường dẫn đổi **và untracked**, regular
files/allowlist, scanBrandText(file,text,allowlist thật), Requires/Provides bằng
`new RegExp(pattern,'m')`, diff check và SHA-256. Self-review từng acceptance ở
`self_review.md`; diff stat ở `diff-stat.txt`. Cả 12 Requires / 5 Provides đạt;
3 runtime files không có brand hit hoặc pictograph/SVG text mới. Phạm vi có
7 regular files hợp lệ, không symlink hoặc tệp dependency/asset mới.

Phần code và các kiểm chứng thuộc NX01 đạt. Verdict toàn lượt là PARTIAL vì
hồi quy còn năm lỗi kế thừa/môi trường và 20 ca skip upstream; kiểm tra cần
Chromium phải được integrator thực hiện trong lane được phép. Không đẩy lên
remote hoặc triển khai. `accept_check --tag NX01` chạy sau commit; với báo cáo
PARTIAL, checker chỉ xác nhận báo cáo/status, không thay thế bằng chứng test
và audit tự thực hiện ở trên.

## NX01 (2026-11-08)

- NX01_FOOD_PROOFS_V1 cung cấp createSoloSo.foodAdapter({proofs}) đồng bộ cùng
  G0 q cho G4; chỉ cập nhật food entries account solo ở root G16 hiện có,
  không nested confirm/tx hay Sổ copy. Standalone/default từ chối adapter;
  state/confirm cũ vẫn dùng được.
- createSoloFoodProofs dùng catalogue G4, schedule G12 + clock và input vị
  trí/mưa tin cậy, bán kính 4 m; event/request/consumption index ở
  v2.food.proofs.solo.v1. Taste đòi durable G10 consume receipt đúng food/drink,
  không nhận DTO hoặc tasty/verified làm bằng chứng; atMs là giờ quan sát,
  G10 không có consumedAt. Chỉ là local solo authority.
- Fresh I1 đã dùng solo.store cho Sổ; legacy/default fallback là standalone.
  I1 còn nối inputs/captures từ action đã validate và acquisition/lesson UI;
  standalone import/bridge thuộc integration. NX01 không sửa so_boot.
- Focused 23/23, real G0/G10/G16 + sáu plugin lesson, rollback/retry/reload/
  idempotence đạt. Hồi quy và giới hạn môi trường xem docs/NX01_REPORT.md;
  API/schema/ví dụ xem docs/v2/NX01_FOOD_PROOFS.md.

STATUS: PARTIAL: 5 lỗi hồi quy tái hiện trên BASE và 20 skip môi trường; không chạy Chromium theo giới hạn nhiệm vụ.
