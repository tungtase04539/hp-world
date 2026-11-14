# NQNAMENET — danh tính NQ nhìn từ người khác

Base ghim: `de5a85eb23a224faed8e066641942ef1d057d213`; branch `mac/NQNAMENET`. NQNAME đã merge tại base; NQOD4 `32a5cd83553c72527eca43756c004f650cff7242`, FU `65a87fe13c7264ba0701c37ffc4032fc730681da` đều là tổ tiên đã kiểm. Asset fallback ghim `0120be106238e95d8db230ce960061a1defa15ec`, cùng nguồn asset cho BASE/HEAD. SHA commit giao nằm trong `jobs-out/NQNAMENET/commit.json` ngoài repo.

Đã đọc CLAUDE.md, các ghi chú KNOWLEDGE liên quan, SCHOOLPACK_DESIGN §0/§4, NQNAME_POLICY P1–P6/D1/D2 và TEXT_RULE qua MAC_ATTACH. Không sửa role/glue/shared/content/data, không tác tử con, cài đặt, push, deploy hay restart dịch vụ. Chỉ server/browser test riêng trên cổng ephemeral; Chrome thật qua gpulock, ANGLE Metal Apple M5 Ultra.

## Endpoint và wire

| Nguồn | Gửi lên server |
|---|---|
| Học sinh | `{kind:'s',given,khoa}`; không họ/tên đệm |
| Cựu học sinh chia sẻ | `{kind:'a',name,khoa}` |
| Cựu học sinh tắt chia sẻ | `{kind:'a',khoa}` |
| Khách, xóa, bản cũ thiếu tên, không hợp lệ | DELETE sau khi đã đăng hoặc server còn self |

`/v1/nq/id`: GET/HEAD/POST/DELETE; POST `/v1/nq/id/report`. Bearer → verifyAccess → limiter tài khoản → gateActor trước parse body, như NQOD4. OFF trả `{enabled:false,ids:[]}`, ghi 503 `nq_id_off`. POST ≤256 B, report ≤64 B; lỗi tên/khóa/schema/deny chỉ 400 `bad_request`. POST/DELETE dùng chung .2/3; GET .4/6; report .05/3. No-op không gia hạn bản ghi offline.

GET chỉ có enabled/self/ids. Feed loại self, offline/limbo, sai channel, netId lỗi, ngoài RADIUS_MAX, block hai chiều; chọn 128 gần nhất bằng sessionsNear. Dữ liệu chỉ trong RAM: 20.000 hàng, sweep lười ≤1/phút, giữ offline tối đa 30 phút, restart rỗng. Không tên/khóa trong log, analytics hay sự kiện. Observer anticheat loại `/v1/nq/*` trước đọc body.

Client chỉ lazy-load sau installation khi `nq2011=1&nq2011sync=1`, có nqId và loader không null. Reader identity riêng chỉ get(), emit no-op. Debounce 1s, ghi cách ≥2.1s; GET thực tế 10–14s kể cả lệch pha timer, unknown ≥3s. 400 dừng thử lại đến khi wanted đổi; downgrade given được chấp nhận, không lặp POST. Offline/old/disabled/dispose xóa feed; dispose public installation dọn cả sync/UI. QA sync chỉ mode/kind/posted, avatar chỉ kind/hasName/hasGiven/khoa.

## Compat

| Client / server | Request id quan sát |
|---|---:|
| Mới, sync bật / ON | GET định kỳ, POST/DELETE khi đổi |
| Mới, sync bật / OFF | 1 GET khám phá, không POST; chờ 10 phút |
| Mới, sync bật / OLD | 1 GET mỗi connection, không POST |
| NQ OFF hoặc sync OFF / ON | 0 |
| Client BASE / OLD, OFF, ON | 0 |
| SOLO, cả hai client flag bật | 0 |

GET khám phá OFF/OLD là yêu cầu TASK 5; trường hợp OFF phía client và OLD phía client có 0 request. Toàn bộ A3 có 0 pageerror.

## Visual và hiệu năng

Cùng atlas/mesh/material; identity chỉ ở hai TAG_LEVELS gần nhất, co chữ rồi ellipsis phần tên, luôn giữ khóa và nhãn tự khai. Không hàng identity trả đúng hash ô BASE `21e49a38397e855af2b68207fbffe7c2ef20044c43c23e6cbd6b2f7d9ffa7e6a`. Tên từ player qua userText/checkBoardText, nội dung từ bảng roles đăng ký/lazy loadContentTable; chỉ uiFormat/uiSlice/uiJoin/drawUiText ra canvas. Không đổi bộ quét hay content. Tên bị moderator từ chối/đổi rơi về vai/khóa.

| Tier | Student frame p50/p95 ms | Atlas draws | Thêm draw / texture / program | Report ẩn ms | DELETE / disconnect ms |
|---|---|---:|---|---:|---|
| 3 | 15.9 / 24.3 | 1 | 0 / 0 / 0 | 35 | 3908 / 12026 |
| 1 | 16.2 / 24.4 | 1 | 0 / 0 / 0 | 34 | 4980 / 11052 |

PNG trong `remote/`: student “Nhung · Lớp 12 · khóa 2024–2027 (tự khai)”, alumni đủ “Nguyễn Thị Ánh Tuyết”, share-off, report, DELETE, mỗi tag có ảnh zoom riêng. Node actor cách 3m, tài khoản alumni fixture 18+. Người xem C vẫn thấy tên sau khi B báo; disconnect và block đều xóa dòng. Full-scene live traffic biến động (T3 draws −1/textures 0; T1 draws −5/textures −2); số 0 ở bảng là tài nguyên atlas được đo riêng theo UUID, upload texture và program thực. RAF 60 mẫu trên máy dùng chung là quan sát, không phải chứng nhận FPS toàn game.

## Child-safety

Học sinh chỉ gửi tên gọi + khóa; họ và tên đệm không rời máy. Server dùng nguyên person_name/school_year/policy của NQNAME, isMinor(null) cũng hạ alumni về given. Hạ nhóm tuổi đang chơi xóa ngay full-name đã công khai, kể cả text hàng đợi review; own GET cũng áp lại giới hạn tuổi. Chặn hai chiều loại cả hàng; báo cá nhân chỉ ẩn đúng tài khoản đích, không ẩn tất cả người trùng tên gọi. Ngưỡng hold và review áp dụng theo hash tên. Self không báo trạng thái hold.

Thông tin tự khai, không xác minh, không cần giấy tờ. Rủi ro còn lại theo spec: tên gọi + khóa vẫn thu hẹp danh tính; người xem dưới 18 hiện vẫn có thể thấy họ tên alumni 18+ đã chọn chia sẻ. Các ngoại lệ tên thật được policy cho phép nhưng moderator canvas còn từ chối sẽ chỉ hiện vai/khóa.

## Moderation

N mặc định 3, cấu hình `NQ_ID_REPORT_N` phải ≥2. HMAC-SHA256 dùng khóa ngẫu nhiên riêng của server, hash 12 hex; queue cap 2.000 FIFO, deny account/hash cap 5.000; chỉ RAM. Cùng reporter lặp không đủ hold; ≥N reporter khác nhau giữ tên cho mọi người, khóa còn lại. reservedLike hợp lệ được đưa vào review nhưng không tự ẩn. Allow xóa reports/hold và miễn re-hold đến khi đổi tên; deny bỏ phần tên và cùng tài khoản/hash POST lại 400.

Admin hiện có: GET `/admin/api/nq/id/reports`, POST `/admin/api/nq/id/review` `{hash,action:'allow'|'deny'}`, auth admin cùng lớp IP/Host/origin/JSON của NQ board. Chỉ admin thấy text. Deny mất sau restart; quyết định vĩnh viễn phải được moderator đưa vào `content/nq/name_policy.json` theo quy trình owner. Job không sửa policy.

Nút “Tên quanh đây” chỉ với dòng có tên trong 12m, ẩn photo mode, tối đa 8 gần nhất, xác nhận trước gửi, mục tiêu ≥44px, focus trap/Tab/Esc, status không tên; dispose 0 node/timer.

## Owner kill switch

Owner đặt `NQ_ID_ENABLED=false` rồi restart theo quy trình vận hành; GET có auth phải enabled:false và ghi phải 503 nq_id_off. Phía client bỏ `nq2011sync` rồi tải lại trang. Giá trị commit mặc định false. Job không bật flag và không thực hiện restart/deploy.

## Kiểm chứng A0–A5

- A0: requires.json/a0.json, probe identity/get/givenName/policy và ancestry dependency đạt. Clash scan chỉ thấy hai khai báo planned endpoint SCHOOLPACK.
- A1: 143 hit, quyết định từng hit trong census-decisions.json; không shared body logger; nq_id*/netid không console/log.
- Failing-first: hai test mới đỏ bằng assertion trên BASE trước sửa mã; bản cuối đối chứng BASE cũng đỏ 17/17 client và 18/18 server, 0 skip/todo, không SyntaxError/timeout.
- A2: client plain/preload 17/17, server 18/18, không fail/skip/todo. Parity ≥200 biến thể tên và 3.872 ô ma trận khóa/VN boundary; thiếu/invalid policy từ chối module. Có regression mới cho trùng tên gọi, hạ tuổi đang chơi và lệch pha poll.
- A3: remote.json pass=true, T3/T1 native Metal, 8 mode, 0 pageerror; ảnh zoom và số liệu ở trên.
- A4: named server 52/52; named client 1.531 ca: 1.494 đạt, 2 lỗi, 28 skip, 7 todo kế thừa. CD12Rc tái hiện đúng hash lỗi trên BASE; NX188 là lỗi lấy mẫu ps đã ghi tại KNOWLEDGE.md:6, ca HEAD cô lập chạy lại đạt (10 lượt BASE cô lập cũng đạt trong job này, không nhận là đã tái hiện BASE đỏ). 78 ca liên quan cuối đạt, census rerun 16/16. i18n CI và brand grep exit 0; 9.050 finding lịch sử, 0 finding thêm; text gate tệp thay đổi errors=[] và brand 0 hit.
- A5: WRITE_SET + hai oracle và ba incidental được phép; đường được bảo vệ byte-identical. Dockerfile/.dockerignore đúng +1/0 mỗi tệp, CSS +8; Provides và scope/grep trong a5.json.

Selector ban đầu chọn 509/1797 file với base ghim, không FULL; bỏ một file Linux theo TEST_SELECT_DARWIN_SKIP và thực chạy 508. Lệnh dùng timeout 5.400s, có chờ slot; kết thúc bình thường với exit 1, không timeout:

```text
TEST_SELECT pass=6068 fail=45 files=508 ms=4815305 skip=22
```

45 lỗi được đối chiếu đầy đủ trong base_comparison.json: 9 lỗi census đã hết sau 16/16; 2 guard Git HEAD hết sau commit code `2ab96c783` (NX111/NX112 cùng OPS1 đạt 29/29); 34 lỗi còn lại tái hiện trên worktree BASE ghim sạch, không phải lỗi deliverable.

| Nhóm lỗi base/env | Số ca | Bằng chứng |
|---|---:|---|
| Snapshot/shader/material, NX86 prctl, ring, sensitive-sites, G5b arm64, TXP2b và SCHOOLPACK drift | 12 | base-controls.tap |
| NX07/NX75/NX76: Linux supervisor hoặc thiếu /opt/box/game-shot.mjs | 14 | base-linux-controls.tap |
| I1e activation đọc /proc | 1 | base-i1e.log, base-i1e-result.json |
| Pages: cùng 43 source-context finding ngoài tệp thay đổi (42 site riêng, một site lặp) | 3 | base-pages-controls.tap; hai tập site giống hệt |
| Server I1a /work, I1e /proc/self/task | 2 | base-server-controls.tap |
| NX140 minimizedReplay.verified và trần RSS 1 GiB | 2 | base-nx140-async-2.tap, rss-controls.json; BASE peak 1.096.286.208 B đỏ, HEAD 1.065.779.200 B đạt |

Sau cập nhật census: **SELECTOR_FULL_SKIPPED** — adapters fixture được 71 test dùng (>40), task cấm full suite. Giữ đồ thị và stem selection từng file: union 517, thêm 8 consumer; per-file-selection.json ghi toàn bộ. Tám file bổ sung đã chạy: client 36/36, OPS1 22/22 và browser headless NXJc/NXJcc 2/2; cùng 7 ca provenance phía server thành 29/29 ở trên. Browser dùng Chrome native, gpulock và Metal; không bỏ test browser được chọn. Không chạy full suite.

Fixture I1e cũ dùng /proc nên để hai tiến trình con của chính lượt selector sống trên Mac. Đã kiểm PID ancestry và cwd trước SIGTERM từng PID, không signal group hay process của job khác; owned-i1e-cleanup.json có bằng chứng. Các lượt QA thất bại trước lượt cuối được giữ trong remote-attempt1…5 (cá nhân trùng tên, crop/harness asset BASE, biên thời gian); lượt cuối đã qua toàn bộ ma trận.

## Test oracles updated

- `tests/nq/nqod4_look.test.mjs:215`: trước cấm mọi chuỗi nqSyncEnabled trong index; sau kiểm nguyên điều kiện nqLook callable + loadLookSync callable. Quyết định TASK 5 bắt index thêm gate nqSyncEnabled riêng cho ID. Các test runtime NQOD4 về old/offline/loader/dispose giữ nguyên và đạt; không đổi gate look.
- `tests/nq/nqname_identity.test.mjs:180`: trước cấm school_year trong unconditional graph; sau yêu cầu module này có mặt vì TASK 7 bắt gradeOf dùng chung, vẫn cấm person_name/name_policy và mọi NQ code trừ flag. Không nới privacy graph khác.

## Incidental

`server/scripts/route_census.mjs:528` bật riêng feature trong fixture census; `server/test/fixtures/nx102/routes.json` thêm đúng 6 route; `adapters.json` thêm đúng 4 player adapter/limiter, alumni opt-out làm positive body không chứa tên. Tổng numstat 7 dòng (6 thêm, 1 bỏ); không đổi assertion hay gap allowance. Đây là census phát sinh chỉ do endpoint mới tồn tại, theo MAC CENSUS INCIDENTAL.

## Vướng gì / tính gì / cần quyết gì

Vướng: không còn lỗi deliverable; các lỗi base/env giữ nguyên log để CI Linux chạy lại. NX140 có peak RSS gần trần 1 GiB trên Mac và đã đỏ cả BASE; NX188 lấy mẫu ps không ổn định. Tính: giữ dark, dùng P4 review/kill switch, chuyển vận hành cho NQOF. Owner quyết: có ẩn dòng identity với người xem dưới 18 không; giữ N=3 hay chọn ≥2; có cần panel admin trực quan không. Danh sách lãnh đạo hiện tại/còn sống vẫn theo owner review của NQNAME, không tự bổ sung.

## Release note

Danh tính NQ tự khai có thể hiện cho người chơi gần: học sinh tên gọi/lớp/khóa, alumni họ tên hoặc tắt chia sẻ; có báo cáo tên và kiểm duyệt server. Tính năng vẫn tối ở server lẫn client sync mặc định.

## KNOWLEDGE (for NQOF)

- `/v1/nq/id` RAM-only, auth/gate trước body, NQ_ID_ENABLED=false mặc định; NQ_ID_REPORT_N≥2, mặc định 3.
- Student chỉ given; alumni 18+ full tùy chọn; null/minor given, hạ tuổi live xóa full và review text ngay.
- Report cá nhân theo account/hash; hold/review theo HMAC tên, deny RAM mất khi restart; lâu dài sửa name_policy theo owner.
- Net không import NQ code; roles copy lazy khi có ID, UiText giữ provenance; atlas/cell BASE không đổi khi không có ID.
- Kill: false + restart, hoặc bỏ nq2011sync + reload; chưa deploy/bật trong job.

## NQNAMENET

Không dùng hash tên chung để ẩn cá nhân: người trùng tên gọi phải độc lập. Poller 1Hz cần chừa một quantum để khoảng GET thực tế không trượt quá 14s. Đo tài nguyên atlas riêng và giữ số toàn scene có traffic để tránh quy nhầm chi phí.

STATUS: GO
