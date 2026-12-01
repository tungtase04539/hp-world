# NX175 — Hẹn gặp cho NPC Thân+

Source commit: `9f4780470cae1edea22c8d8bc77e16b77e83cbd3` trên `mac/NX175`. Bốn tệp mã/test trong commit khớp SHA-256 của bản đã kiểm thử (`validated-source.json`). Base/HEAD được chụp trước sửa: `4c58e16e17da549110219462b060181ced63661f` (`source.sha`). Mọi diff/base comparison dùng SHA ghim này, không dùng local ref noibo.

Host `darwin arm64`; bắt đầu 2026-11-12 00:24 UTC. Sửa feature cuối cùng trước T+60; phần còn lại là validation, report và commit. Không push, deploy, release, cài/tải dependency hoặc dùng child agent.

## Thay đổi

`js/v2/npc_meet.js` chiếu lịch G12 thành cửa sổ công cộng gần nhất, chọn cùng dry/wet anchor và route lookup với `npcStateAt`, trả DTO đóng băng. `meetGreeting` lấy nguyên dòng trong `relLines.than`, xoay theo ngày game. Runtime tải lười đúng hai URL anchors/paths của npc80, đặt waypoint `meet_<npcId>` / `npc_meet` và giữ một reminder có thể thay thế/hủy.

Window mở tạo một notify. Arrival trong window đo tới vị trí NPC thực từ `npcStateAt`, kể cả access leg, rồi tạo đúng một greeting notify có authored line ID. Bán kính 4 m dùng lại từ `js/home.js:248`, `js/interior/index.js:237`, `js/discover.js:82`. Không thêm balance constant, di chuyển NPC, sửa lịch/dữ liệu, thưởng điểm hoặc gọi talk/gain/gift/backend trong đường hẹn gặp.

`meetingFor(contact)` chỉ nhận `unlocks.meetings === true`; các export và shape contact cũ giữ nguyên. Section riêng trong detail chỉ hiện ở Thân/Tri kỷ, hiển thị nơi/giờ game, dùng `key:'meet'` và xác nhận đặt waypoint. Solo/online dùng chung snapshot và runtime. Reminder thuộc game session, tiếp tục sau khi đóng điện thoại, dọn khi arrival/expiry, đổi account/mode/flag hoặc abort. Copy vi/en và CSS hiện có.

## Lệnh và kết quả

Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/NX175`. Tất cả lệnh dài dùng `dl`, `set -o pipefail` bật; không chạy full suite. Các lượt TAP thêm `--test-reporter=tap` vì Node trên host mặc định xuất spec; lệnh dispatch nguyên dạng cũng được lưu.

```sh
dl(){ s=$1; shift; node -e 'const [s,...c]=process.argv.slice(1);const r=require("child_process").spawnSync(c[0],c.slice(1),{stdio:"inherit",timeout:+s*1000,killSignal:"SIGKILL"});process.exit(r.status??124)' "$s" "$@"; }
```

| Gate | Lệnh / exit / kết quả | Evidence |
| --- | --- | --- |
| A1 viết trước production | `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx175_*.test.mjs`; exit 1, 17/17 đỏ do module thiếu hoặc thiếu nút Thân; 0 skip/TODO/cancel | `base-red.spec.log`, `base-red.tap`, `base-red.exit` |
| A1 bản test cuối trên base | Cùng test file cuối, production byte-identical base, module mới vắng; exit 1, 22/22 đỏ, không lỗi setup/timeout/skip/TODO | `baseline-tree-proof.txt`, `base-red-final.tap`, `comparison-commands.json` |
| A1 bản giao | Lệnh dispatch nguyên dạng exit 0, 22/22; sau phục hồi byte-identical chạy TAP lần nữa exit 0, 22/22, 0 skip/TODO/cancel | `final-exact.log`, `final-exact.exit`, `final.tap`, `restoration.json` |
| A2 | `dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx45_contact_detail.test.mjs tests/v2/nx116_contact_cards.test.mjs tests/v2/nx116_projection.test.mjs tests/v2/g12_talk.test.mjs tests/v2/i1d_apps.test.mjs`; exit 0, 57/57, test cũ không sửa | `contacts-final.log`, `contacts-final.exit` |
| i18n | `dl 180 node tools/check_i18n_js.mjs --ci --json`; exit 0, ratchet pass, newFindings/growth rỗng; module mới 0 finding, contacts giữ 13 finding kế thừa | `i18n-fixed.json`, `i18n-fixed.exit` |
| A3 chọn test | `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c58e16e17da549110219462b060181ced63661f --json --no-cache`; exit 0, `full=false`, 456/1413 tệp | `selection.json`, `selection.exit` |
| A3 lượt hoàn tất | Cùng Node command `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c58e16e17da549110219462b060181ced63661f --run --no-cache`, timeout ngoài `dl 3600`; exit 1 với 39 case legacy đã chẩn đoán dưới đây; 22/22 NX175 xanh trong lượt này | `selected.log`, `selected.exit` |
| Base comparison | `dl 2400 node "$OUT/base_compare.mjs"`; exit 0. Chỉ các case selected lỗi, exact name filter, mỗi group timeout 900 s; command/cwd/args/exit đầy đủ được giữ | `base-comparison.log`, `comparison-commands.json`, `base-env-0.tap` … `base-env-3.tap` |
| Native transient replay | `dl 600 node --test --test-reporter=tap --test-concurrency=1 tests/v2/fixtures/nxjc/rendered.test.mjs`; exit 0, 2/2 trên bản giao; base cũng 2/2 | `transient-final.tap`, `transient-final.exit`, `base-env-1.tap` |
| A4 brands | `dl 300 node tools/ci_brand_grep.mjs --json`; exit 0, hits=0, waiting=0 | `brand.json`, `brand.exit` |

Literal line giữ nguyên:

```text
TEST_SELECT pass=5058 fail=39 files=456 ms=2961373 skip=16
```

A1 kiểm tra hai bộ JSON độc lập cho Linh; frozen DTO không freeze input; window hiện tại, wrap và endpoint 24; dry/wet; authored greeting theo ngày game kể cả ngày âm; strict unlock/shape; lazy load; arrival 4 m và NPC đang di chuyển; không đổi points/talkDays; rearm/race/expiry/dispose; DOM vi/en × solo/online; account/mode/flag/abort. A1(d) chụp trước khi load module: 80 NPC × 5 instant × dry/wet = 800 output `npcStateAt` byte-identical sau load/plan/arm/tick/dispose; toàn bộ input JSON giữ nguyên.

## Base/env và các lượt trung gian

37 case còn lỗi có cùng test và failure signature trên cây production ghim base: `base/env`. `comparison-summary.json` ghi từng case, file, primary error và TAP tương ứng; chỉ chuẩn hóa thư mục tạm và PID trong `/proc/self/task/<pid>/children`. Không có case lỗi chưa được đối chiếu.

| Tệp / nhóm | Số case base/env | Nguyên nhân kế thừa |
| --- | ---: | --- |
| `tests/e10_hermetic_census.test.mjs` | 1 | host-path contract của `tests/npc5/nk1b.test.mjs` |
| `tests/nx86_mackit_negative_fixture.test.mjs`, `tests/nx87_overlap_fixture_contract.test.mjs` | 9 | Python/libc `prctl` không có trên Darwin |
| `tests/v2/i1e_activation.test.mjs` | 1 | Linux `/proc` census |
| `tests/v2/nx07_migration_scope.test.mjs`, `nx75_migration_fixture_lifetime.test.mjs`, `nx76_phone_fixture_ownership.test.mjs` | 14 | Linux supervisor và NX08 startup/lifetime fixtures |
| `tests/pages/build_pages.test.mjs`, `glb_parts.test.mjs`, `nx83_release_fixture_lifetime.test.mjs` | 6 | HEAD build refusals và release-fixture lifecycle assertions, cùng base |
| `server/test/i1a_economy.test.js`, `i1e_internal.test.js` | 2 | `/work/i1a-restart-*` và `/proc/self/task/*/children` |
| `server/test/nx140_gateway_seq_fuzz.test.js`, `nx91_lifecycle.test.js` | 4 | protocol canary/seeded/lifecycle assertions, cùng base |

Hai failure còn lại trong selected là GPU lease contention ở fixture native origin. Cả base và bản giao đều replay 2/2 xanh sau khi có lease; ghi là transient đã khép, không gọi là lỗi feature. Các build-from-HEAD checks đọc object Git của HEAD ghim trước commit; không dùng làm chứng nhận publish của feature.

Lượt selector đầu dùng nguyên timeout dispatch `dl 2400`, hết 40 phút khi đang vào nhóm server (exit 124). Lượt thứ hai dừng trước sửa nguồn để xử lý 5 finding i18n mới. Lượt hoàn tất dùng cùng Node command với timeout ngoài 60 phút trong tổng ngân sách 180 phút. Giữ mọi log: `selected-attempt1.*`, `selected-attempt2.*`.

Fixture I1e `/proc` để lại hai interval process sau khi đã báo fail. Chỉ dọn PID được xác minh bằng ancestry, cwd và đúng fixture source; assertion/failure giữ nguyên. Receipt: `selector-fixture-cleanup.json`, `selector-retry-cleanups.json`, `comparison-commands.json`. Khi timeout/dừng lượt, chỉ dọn descendants đã ghi nhận và có birth time không đổi (`selector-timeout-cleanup.json`, `selector-attempt2-cleanup.json`). Không phục hồi thủ công GPU lock của job khác.

Lỗi trung gian của NX175: trùng tên biến detail, setup test cần clone record đã frozen, và 5 finding i18n của copy mới. Đã sửa hết, không đổi assertion, không sửa baseline/allowlist/checker. `attempt*.tap`, `contacts-attempt*.log`, `i18n-current.json` giữ bằng chứng lỗi và kết quả sau sửa.

## Contract và phạm vi

10 REQUIRES source regex và cả 4 Provides regex đều PASS (`contracts.txt`, `contracts.exit`). Trusted depsd chịu trách nhiệm log admission theo dispatch; không tạo marker. Bốn merge dependency có trong lịch sử pinned base (`dependency-history.txt`).

Grep evidence (`provides-grep.txt`):

```text
js/v2/npc_meet.js:10: export function planMeeting
js/v2/npc_meet.js:38: export function meetGreeting
js/v2/npc_meet.js:47: export function createNpcMeet
js/phone/npc_contacts.js:123: key:'meet'
```

WRITE_SET đúng 5 tệp: `js/v2/npc_meet.js`, `js/npc80/contacts.js`, `js/phone/npc_contacts.js`, `tests/v2/nx175_meet.test.mjs`, `docs/NX175_REPORT.md`. Diff stat, tracked/untracked scope và commit receipts: `scope-final.txt`, `scope-final.json`, `commit.txt`. Shared clock/schedule, npc80 index, content, map2, phone registry, mọi test cũ, generated/world/render files, Activities, Board host API v1 và fishing/kite hold split giữ nguyên.

Không đổi world/render, nên browser/GPU/diag evidence riêng NX175 không áp dụng theo A4. Legacy native fixtures được replay để khép lease failure; không tuyên bố GPU/performance cho feature. Không còn required gap của deliverable. Laptop CI sẽ chạy lại trên Linux sau merge theo dispatch.

## NX175 (2026-11-12)

- Hẹn gặp là projection của lịch G12; dùng cùng dry/wet anchor và route lookup với `npcStateAt`. Waypoint là anchor nhưng arrival phải đo tới vị trí NPC thực trên access leg, trong đúng window, với bán kính tương tác hiện có 4 m.
- Ngày chọn `relLines.than` là ngày game từ `gameTime`, không phải ngày thật VN. Window đang mở có startsInMs=0; endpoint 24 dùng giờ 0 của `realMsUntilGameHour`, cộng đúng một ngày game khi cần wrap.
- Copy label trước khi `freezeData` để không đóng băng object input. Copy UI mới nên dùng object `{vi,en}` để scanner i18n chứng minh cặp dịch, kể cả trong callback lồng nhau.
- Snapshot npc80 có records/profiles nhưng không có anchors/paths. Runtime đọc lười hai JSON nội dung đã có, không khởi động NPC authority mới. Reminder thuộc game session; đóng điện thoại vẫn đi tới điểm hẹn, và dọn frame hook sau arrival/expiry/identity invalidation.

Bản này và `$OUT/NX175_REPORT.md` giống từng byte. Self-review cuối ánh xạ từng TASK/A1–A4 với command/evidence tại `$OUT/self_review.md`.

STATUS: GO
