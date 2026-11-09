# NX24 — Snapshot thiên phú solo nhất quán

Ngày 2026-11-09. Base thực tế của hộp: `bd62ed3cb739a91d07800621602aa97107aab579` (root commit `base` của bản xuất noibo). Mốc `9e3d9735` trong đề là mốc kiểm của host, không phải SHA root trong hộp.

Commit triển khai: `a111a87`; source/test chốt tại `33a26fb`, commit cuối chỉ cập nhật biên bản nghiệm thu trong báo cáo này. Không amend/rebase/push.

NX24 cung cấp bộ đọc đồng bộ `readSoloTalentSnapshot(options,target)`. Adapter/UI solo chỉ dùng đường mới khi cờ v2 của game bật; lời gọi ba đối số giữ hành vi cũ. Chương 0 đã claim cảnh cuối cho phép chọn nhánh thử ngay, không cần chương 6. Lựa chọn thành công lưu cả `talent.trial.chosen` và `talent.trial.chosen:<nhánh>`.

## API cho NX30

Import từ `js/talent/ui/solo_snapshot.js`; `SOLO_TALENT_SNAPSHOT_VERSION=1`.

| Đầu vào | Hợp đồng |
| --- | --- |
| `options.storage` | Storage được truyền tường minh, có `getItem`. Reader không tìm storage toàn cục. |
| `options.catalog` | Object catalog API 1 / `talent-1`, 40 node thật A+B; cùng validator UI và `shared/talent/core.js::validateCatalog`. |
| `options.chapters` | Mảng authored chapters đã chuẩn bị/kiểm qua G18 `loadV2Story`; không truyền facts hay progress vào chỗ này. Reader kiểm cấu trúc claim và gọi `chapterClaims`. |
| `options.initial` | Tùy chọn tương thích adapter: snapshot dùng khi key talent chưa có; mặc định `newSolo()`. Không được dùng để thay thế save bị hỏng. |
| `target` | Chính xác một trong `{jobId:'phu_bep'}` hoặc `{system:'npc.dialogue'}`. ID không có hiệu ứng nhận `{}` theo G19. Object có cả hai key bị từ chối. |

Ví dụ gọi nguyên văn cho NX30, dùng chapters G18 đã chuẩn bị từ game thật:

```js
import {readSoloTalentSnapshot} from './js/talent/ui/solo_snapshot.js';

const preparedG18 = await game.prepareV2Story();
const result = readSoloTalentSnapshot({
  storage: localStorage,
  catalog: talentCatalog,
  chapters: preparedG18.chapters,
}, {jobId: 'phu_bep'});
if (result.valid) {
  consumeTalentParams(result.params, {
    revision: result.revision,
    claimIdentity: result.claimIdentity,
  });
}
```

`talentCatalog` là catalog `talent-1` A+B hiện có; `consumeTalentParams` là điểm nhận của NX30, không phải API mới được NX24 triển khai. Chỉ dùng `params` sau khi kiểm `valid`.

Kết quả detached, đóng băng sâu: `{version:1,valid,code,revision,claimIdentity,snapshot,params}`. `snapshot` và `params` dùng cùng allocation/claim được chụp. `params` chỉ do `talentParams(snapshot.nodes,target)` G19 giải; không chép bảng hiệu ứng hay viết công thức lương/XP.

`revision` là số nguyên an toàn không âm đã kiểm trong talent save. Khi chưa có key, nó đến từ initial hợp lệ (mặc định 0); đọc không tăng revision. Chỉ command ghi thành công mới công bố revision tiếp theo; bài thử explicit vẫn reset về revision 0 theo hành vi cũ. `claimIdentity` là JSON của tập final claim đã xác minh, loại trùng và sắp thứ tự; claim có thể đổi trong khi revision allocation giữ nguyên. Cache phải xét cả revision và claimIdentity, kiểm valid ở mỗi lần đọc, đồng thời bỏ cache khi reset/import storage; reset ngoài adapter có thể dùng lại revision. Reader/adapter không giữ cache allocation trong đường bật v2.

| `code` | Ý nghĩa |
| --- | --- |
| `fresh` | Không có key talent; dùng initial/default. Fresh mặc định có 0 điểm, không node và params trung tính. |
| `ok` | Save hiện hữu và allocation/claim đọc được hợp lệ. |
| `storage_unavailable` | Không có storage/getItem hoặc một lần đọc key ném lỗi. |
| `talent_corrupt` | JSON/schema/revision talent không hợp lệ. |
| `story_corrupt` | Quest envelope hỏng/checksum sai hoặc reader quest báo `onQuota.reason='corrupt'`. Không dùng fresh fallback của quest reader để coi save hỏng là save mới. |
| `allocation_invalid` | Node lạ/trùng, chi phí không khớp/vượt điểm, thiếu prerequisite/cấp độ/cổng nhánh/chương. |
| `catalog_unavailable`, `chapters_unavailable`, `inputs_unavailable`, `invalid_target` | Đầu vào tương ứng thiếu/hỏng. |

Mọi lỗi trả `valid:false`, `snapshot:null`, `revision:null`, `claimIdentity:null`, `params:{}` đóng băng; không ghi storage, cấp tiến độ hay bật gameplay. Key/schema cũ giữ nguyên: `hp3d.talents.solo.v1`, `hp3d.quest3.v1`. Thiếu quest save là fresh hợp lệ; quest save hỏng là lỗi.

## Chuẩn hóa và nối UI

- Mỗi lần đọc lấy tối đa một raw string/key từ storage thật. `createTutorialSolo({storage,onQuota}).state` nhận storage bọc bằng raw quest đã chụp; các lần đọc nội bộ của G18 không đọc lại storage đang thay đổi. Không gọi save/useV2/attach.
- Chỉ status `claimed` của `chapterClaims(chapters).lastQuestId` được nhận. Join authored ID về numeric chapter, thêm `legacyMilestone` tương ứng nếu có và `v2ChapterMilestone`; ch1 kết thúc `s04`, ch2 kết thúc `s05`. Không đoán đuôi scene, không lấy `origin.facts().chaptersDone` (có cả `done`).
- Bỏ raw v2 milestone lưu trong talent save. Nhánh được suy từ claim/marker hợp lệ; giữ dữ liệu legacy, lựa chọn cũ thiếu marker nhánh và save bài thử 20 điểm của producer cũ. Bài thử vẫn dùng recipe/storage cũ, không thêm milestone hay key mới.
- `validateAllocation` chung kiểm toàn allocation trước khi có params. UI eligibility giữ chữ ký; milestone legacy được ánh xạ chỉ từ chương v2 đã claim tương ứng, nên UI và command dùng cùng các cổng thực.
- `createSoloAdapter(storage,catalog,initial,{enabled:true,content,fetchJson})` tải chapters lười qua cache validated của `loadV2Story`. UI truyền `enabled` từ `deps.game.v2.getV2Enabled()` và `content` từ `deps.game.quest3Content`. Khi tắt, không đọc content option, tải truyện hay thêm hook/write.
- Command chờ content xong rồi đọc/kiểm/ghi đồng bộ, không có await giữa lần chụp save và commit; xếp hàng trong một adapter, chuẩn hóa cả ACK và state. Hai adapter trong cùng event loop không thể cùng ACK hai allocation khác nhau từ một revision. Lỗi ghi trả `storage`, không ACK allocation. Derived story claims không được ghi ngược thành unlock bền vững trong talent save. Reset allocation hoặc đổi claim ngoài adapter được thấy ở lần đọc/lệnh tiếp theo. Initial hết hiệu lực sau khi adapter đã thấy/ghi một save bền vững.
- Solo bật v2 dùng chung `soloTrialEligible` cho nút và command: chưa chọn, và có chương 0 đã xác minh hoặc claim `story.1.3` hợp lệ. Chương 0 không tự mở nhánh; chọn nhánh chỉ thêm đúng nhánh được chọn. Online và đường UI cờ tắt giữ điều kiện cũ.

## Bằng chứng và kiểm tra

Thư mục bằng chứng: `/work/evidence/nx24/`. Không chạy Chromium, world/render, GPU, full suite hoặc cài gói.

1. `base_contracts.json`: 14/14 REQUIRES khớp source base bằng `git show`. Các producer đều hiện hữu. Lời gọi UI ba đối số trong REQUIRES là neo base, được thay có chủ đích bằng đối số thứ tư theo FLAG_OFF.
2. Test đầu tiên mang đúng tên `claimed v2 chapter unlocks the existing solo adapter`, chỉ import API hiện hữu. Trên runtime base nó trả `unlockedBranches=[]` thay vì `['trade','social']`. `base_red.tap`, `base_copy_red.tap` lưu hai lần đỏ; lần thứ hai chạy tại `/work/nx24-base`, chỉ chép test/fixture mới, không chép runtime mới. `repro_test.mjs`, `repro_fixture.mjs` lưu nguồn tái hiện tối thiểu. `base_final_repro.tap` chạy lại đúng tên này với test/fixture bản mở rộng trên base, vẫn đỏ do hành vi, 0 skip/TODO. `first_green.tap` xác nhận cùng test xanh sau sửa.
3. `base_legacy_trace.json` lấy từ base riêng: 8 kịch bản fresh/legacy/v2/forged/saved-v2/practice/quota/reset, gồm state, command, read/write và bytes storage. Fixture committed `legacy_trace.json` so trực tiếp với lời gọi ba đối số và `{enabled:false}`; kiểm thêm 0 fetch/hook, không truy cập content/fetch hook tùy chọn.
4. Focused test kiểm hai Provides regex trên source cuối và thực thi API version 1; catalog thật, toàn bộ chapter cuối, mọi nhánh/tier, 21 job và nhiều system G19, allocation sai, checksum/revision/storage lỗi, freeze/detach, claim identity, write failure, reset/reload, lựa chọn và mount UI thật bằng DOM hành vi. Không nhận DOM này là chứng nhận hình/layout.

Lệnh focused:

```sh
timeout 240s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx24_solo_talent_snapshot.test.mjs
timeout 240s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx24_solo_talent_snapshot.test.mjs
```

Kết quả focused cuối: **19 pass / 0 fail / 0 skip / 0 TODO**, log TAP `focused_green.tap`; lệnh nguyên văn không đổi reporter được lưu trong `focused_green.txt`. Bao gồm reader khi global trình duyệt/fetch/timer/Date.now đều bị chặn. Lượt đầu `focused_first.tap` có một fixture cấp độ vượt ngân sách trước cổng cần kiểm; đã sửa fixture thành allocation 7 điểm ở cấp 7 để kiểm minLevel 8.

Rà soát phát hiện một race trong bản trung gian: hai adapter chụp cùng revision rồi cùng ACK sau await. `adapter_race_red.tap` ghi nhận 2 ACK thay vì 1; sửa bằng đoạn đọc/commit đồng bộ sau content await. Case này xanh trong focused cuối, một ACK, một `revision_conflict`, đúng một write.

Lệnh chọn test bắt buộc đã chạy trước lệnh run; `test_select_plan.json` ghi `full:false`, 69/1228 tệp được chọn:

```sh
timeout 180s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json --no-cache
timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run --no-cache
```

Kết quả literal của lượt chọn lọc đầu, `test_select_run.txt`:

```text
TEST_SELECT pass=825 fail=2 files=69 ms=1447685 skip=16
```

Hai lỗi đã đối chiếu trên base bằng đúng tên: E10 `every pinned Git, host or box input declares its environment contract` (11 input chưa gated), XB2a `static isolation: only admitted kit clients, pure workers, brands and allowlist` (`ao_geometry.js -> dialects.js`). `base_inherited.tap` và `inherited_comparison.json` lưu đối chiếu; không sửa ngoài phạm vi hoặc repin. 16 skip thuộc test kế thừa, không tính là pass. Lượt đầu bắt đầu trước hai case review cuối; `test_select_final_plan.json` vẫn `full:false`, cùng 69/1228 tệp.

Nghiệm thu trên commit sạch `33a26fb` đã chạy lại toàn bộ phần được chọn và tự chạy hai tệp lỗi trên base. Kết quả bản cuối, `final_test_select_line.txt` và `accept_check.json`:

```text
TEST_SELECT pass=827 fail=2 files=69 ms=1778786 skip=16
ACCEPT_SUMMARY ok=1 status=GO fails=-
```

Checker xác nhận **0 lỗi mới / 2 lỗi kế thừa**, `full:false`, 0 skip/TODO mới, 0 thay đổi chưa commit. Hai cảnh báo: `tests_preexisting` cho E10/XB2a; `provides_unverifiable` cho một dòng văn xuôi trong mục Provides của đề. Cả hai regex Provides có thể kiểm bằng máy đều đạt và được focused test thực thi.

Kiểm bổ sung bằng cờ G0 thật: `node --import ./tests/net/register.mjs /work/evidence/nx24/actual_flag_probe.mjs` đạt. `isV2Enabled()` và `getV2Enabled()` mặc định OFF; `registry.init` cung cấp quyết định thật cho `game.v2`. Mount UI khi OFF không hiện lựa chọn chương 0 và có 0 fetch/write mới; ON xác minh claim rồi lưu đúng craft. `actual_flag_probe.json`/`.txt` lưu trước/sau. Đây là Node context không có renderer, không khởi động world.

`node /work/evidence/nx24/check_final.mjs` đạt: syntax cả ba JS, `git diff --check`, 14 REQUIRES base, 2 Provides, wiring UI, không skip/TODO mới, đúng 9 tệp trong WRITE_SET, không symlink hoặc sửa ngoài phạm vi. `final_checks.json` giữ danh sách đường dẫn/hash. Brand checker `scanBrandText` trên mã/fixture và `brandHits` trên báo cáo: **0 hit mới, 0 hit kế thừa trong các tệp đổi**, xem `brand_scan.json`. E10/XB2a là lỗi test kế thừa, không phải hit brand của NX24.

Nghiệm thu sau commit dùng `node /work/attach/primer/accept_check.mjs --tag NX24 --out /work/evidence/nx24/accept_check.json`; log `accept_check.txt`, kiểm cuối `final_checks.json` và self-review `/work/evidence/nx24/self_review.md` được lưu ngoài repo. Không thay file shared/core/v2, server, UI effects/strings, content, dependencies, wallet, Activities/Board/fish-kite hay asset/map/herokit. Không thêm respec/role/work-slot authority. Chưa có bằng chứng jobs đã tiêu thụ params; việc đó thuộc NX30.

## Ghi chú sẵn để integrator nối EOF KNOWLEDGE.md

```markdown
## NX24 (2026-11-09)

- `js/talent/ui/solo_snapshot.js` export `SOLO_TALENT_SNAPSHOT_VERSION=1`, `readSoloTalentSnapshot({storage,catalog,chapters,initial?},{jobId}|{system})` đồng bộ, detached/frozen, không fetch/ghi/bật gameplay. Chapters phải do G18 chuẩn bị; consumer kiểm valid trước dùng params G19.
- Snapshot/result cùng allocation/claim; revision là revision talent save, claimIdentity là tập final claimed scene đã sắp thứ tự. Cache xét cả hai và bỏ khi reset/import; raw v2 milestone trong talent save không phải bằng chứng. Envelope hỏng khác fresh vắng key.
- Adapter đối số thứ tư `{enabled:true,content,fetchJson?}` mới vào đường chuẩn hóa; ba đối số/cờ tắt giữ state/command/read-write base. UI lấy cờ/content từ game thật. Chapter 0 claimed mở lựa chọn thử, ghi marker đúng nhánh; không cần chương 6, không mở nhánh khác.
- Shared validateCatalog/validateSnapshot/validateAllocation kiểm save và allocation trước talentParams; không dùng origin.facts().chaptersDone vì gồm done. G18 chapterClaims định nghĩa scene cuối thật (ch1 s04, ch2 s05). Write lỗi không ACK, đọc lại thấy reset/claim mới; chỉ allocation/lựa chọn được persist, không lưu ngược derived claims.
- Giữ bài thử local/legacy, không có role/work-slot/respec mới, chưa nối params vào jobs. Kết quả và lỗi kế thừa: docs/NX24_REPORT.md; bằng chứng /work/evidence/nx24/.
```

STATUS: GO
