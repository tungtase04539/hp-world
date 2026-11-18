# NQIDQA1 — kiểm tra trước khi bật NQ_ID

**Verdict: NO-GO cho switch-on public.** Hai lỗi đã sửa và có red/green + ảnh GPU trước/sau; bộ lọc tên phía server vẫn nhận 7/66 hostile probes. Không đổi `NQ_ID_SYNC_DEFAULT=false`, không bật flag trên môi trường thật.

Base duy nhất: `cebe77f81901141eff417876f2d059bac93a0ebd` (live hotfix line). Nhánh `mac/NQIDQA1`. Ngày kiểm tra 18/11/2026, bắt đầu 14:54 UTC. Không dùng local `noibo`, không rebase, không push/deploy/release, không Docker, không tác tử con. Đã đọc CLAUDE.md, các phần NQNAME/NQNAMENET trong KNOWLEDGE.md, toàn bộ identity/sync/nametag/report UI, gate roster, API/rules/config và migrations liên quan.

## Các phần đã sửa hoàn chỉnh

1. **Report không còn ảnh hưởng người khác cùng tên.** Trước sửa, HMAC chỉ có tên; ba report đối với một học sinh tên An làm ẩn mọi An, và report chia cho nhiều An bị cộng chung. `server/src/api/nq_id.js` đưa account ID vào HMAC cùng tên. Giữ hash opaque 12 ký tự, unique reporter, admin review, age downgrade và các limiter. Không cần schema/migration.
2. **Nhận niên khóa đầu tiên 1920–1923 trên client lẫn server.** `js/nq/role/identity.js` và `server/src/api/nq_id_rules.js` bỏ cửa sổ tối đa 90 năm bằng `maxAgeYears:Infinity`. Niên khóa không được dùng suy ra tuổi tài khoản. Giữ năm thành lập 1920, span theo thời kỳ, học sinh chứa năm học hiện tại, alumni đã tốt nghiệp. Bộ parser shared không đổi.

Hai regression hành vi report và regression cohort server đỏ trên base; regression cohort client cũng đỏ. Control duplicate-vote đã xanh trên base và vẫn xanh. Bằng chứng [base-server-plain.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-server-plain.log), [base-server-preload.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-server-preload.log), [base-client-plain.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-client-plain.log), [base-client-preload.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-client-preload.log); green hai mode trong [branch-direct-results.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/branch-direct-results.json).

Ảnh cùng vị trí, camera và Apple Metal: report collateral [trước](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-proof-same-name-unreported.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/branch-proof-same-name-unreported.png); picker 1920 [trước](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-proof-founding-picker.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/branch-proof-founding-picker.png). Base báo “từ 1936 trở đi”; branch lưu được. Cả hai capture sets có `pageErrors=[]`.

## Phương pháp và giới hạn bằng chứng

Stack chỉ bind loopback, port ephemeral, `NODE_ENV=production`, `NQ_ID_ENABLED=true`, `INVITE_REQUIRED=false`, `PGLITE_DIR=memory`. Secrets fixture sinh trong RAM; không ghi token/recovery/access credentials vào evidence. Dùng HTTP router, auth, WS, AOI và rendering thật. Hai browser contexts/clients độc lập trong một Chromium; thêm 10 protocol bots. Mọi GPU run qua `node tools/qa/gpulock.mjs run -- ...`, một browser tại một thời điểm. Renderer: `ANGLE Metal Renderer: Apple M5 Ultra`; không SwiftShader/D3D11. Phone là viewport 390×844, DPR 2, touch và **TIER 1**, không phải đo phần cứng điện thoại.

URL local gồm `?server=ws://127.0.0.1:<ephemeral>&qa=1&nq2011=1&nq2011sync=1&nq2011id=1`. Vị trí fixture được đặt đồng bộ ở local server và QA teleport để kiểm vùng map; không sửa code gameplay. Static assets thiếu ở checkout lấy từ commit assets đã có trong Git; mọi request ngoài loopback bị chặn.

Các baseline browser dùng ba runtime file từ base ghim; phần còn lại của checkout lúc chạy trùng base. Unit red chạy trước khi sửa. Baseline môi trường selector chạy trong checkout tạm detached đúng base. Old-web compatibility dùng mã web của commit `9e86c4f06`; kết quả ghi riêng bên dưới. Attempt đầu route-fulfill historical resources không connect; giữ nguyên failure trong `browser-branch.json`, chỉ dùng các scenario đã hoàn tất ở file đó. Rerun dùng HTTP static server historical riêng đã PASS; không đổi code web/network để làm compatibility pass.

## Verification table

| Mục | Kết quả | Quan sát / evidence |
|---|---|---|
| Học sinh, client thứ hai | PASS | Chỉ `Ngọc · Lớp 12 · khóa 2024–2027 (tự khai)`. Body POST chỉ `kind,given,khoa`, không có full name `Trần Thị Bích Ngọc`. [branch-proof-student.png](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/branch-proof-student.png); [browser-branch-proof.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/browser-branch-proof.json). |
| Alumni sharing on | PASS | Full name `Nguyễn Thị Ánh Tuyết` + khóa 1990–1993. [branch-proof-alumnus-on.png](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/branch-proof-alumnus-on.png). |
| Alumni sharing off | PASS | Chỉ “Cựu học sinh NQ” + cohort; không có `name`/`given`. Giữ nickname tài khoản như trước. [branch-proof-alumnus-off.png](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/branch-proof-alumnus-off.png). |
| Guest / chưa có role | PASS | Không có row NQ_ID, không có tên/cohort NQ; nickname multiplayer vẫn hiện. [branch-proof-guest.png](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/branch-proof-guest.png); [branch-proof-no-role.png](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/branch-proof-no-role.png). |
| Sân, cổng, ngoài campus | PASS | Cùng remote nametag renderer. Smoke gate và tọa độ (0,0) ngoài campus vẫn thấy alumni name; không có campus-only restriction cho remote tags. [branch-gate.png](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/branch-gate.png); [branch-outside-campus.png](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/branch-outside-campus.png). “gateRoster” trong install là roster NPC `nq_t04`, không phải danh sách tên người chơi. Không thêm tên vào roster NPC. |
| Class photo | PASS | Capture thật hai client, download 1600×900; native name-tag draw count = 0, quads = 0 ở capture frame; own tag cũng ẩn. [branch-classphoto.png](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/branch-classphoto.png); `checks.classPhoto` trong [browser-branch.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/browser-branch.json). |
| Chữ ký bảng / tường | PASS | Bảng dùng vai trò chung, tường dùng cohort, không gửi/hiện full name. UI thật từ client thứ hai: [branch-write_board-signature.png](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/branch-write_board-signature.png), [branch-wall-signature.png](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/branch-wall-signature.png); test `NQNAME alumni board wall and QA state serialize no name` xanh. |
| ≥40 hostile inputs trực tiếp API | **FAIL / blocker** | 66 probes, 59 rejected (400), 7 accepted 200 và stored nguyên tên. Matrix đầy đủ bên dưới; base và branch giống nhau. |
| Tên Việt hợp lệ có dấu | PASS | 6/6 HTTP 200, lưu nguyên NFC/title case; gồm Hồ Đắc Phúc. Nguyễn Văn Linh là ngoại lệ D1 allow + review, không bị tính là hostile failure. |
| Cohort server | PASS sau sửa | 1919–1922 →400; 1920–1923 →200; student quá khứ/tương lai, alumni chưa tốt nghiệp, sai span →400. Matrix bên dưới. |
| Report mặc định 3 | PASS sau sửa | 1 reporter lặp 3 lần chỉ 1 vote; 3 reporter khác nhau ẩn tên của đúng target cho người khác. Self vẫn giữ identity, không có thông báo riêng cho target. [api-branch.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/api-branch.json); ảnh trước/sau và 2 regression mới. |
| Report local UI / abuse | PASS | Local hide 51 ms, Escape đóng dialog; 3 request đầu 200 idempotent, request thứ tư 429. `reportN` theo config mặc định 3; min config 2. Account dedup không phải chống người tạo nhiều account. [branch-proof-report-ui.png](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/branch-proof-report-ui.png). |
| Consent / giới hạn dữ liệu | PASS trong luồng kiểm | Role student/alumni + tên được nhập mới POST identity. Guest/clear DELETE. Wire whitelist `netId,kind,khoa,name|given`; không thêm tuổi, email, điện thoại hay account ID vào nearby rows. Full student name chỉ ở local own identity/tag. Existing privacy/event/board tests xanh. |
| Tắt chia sẻ | PASS khi mạng khỏe | PC 11.668s, T1 9.669s từ toggle tới row ở máy khác không còn tên; guest DELETE PC 10.631s. Client debounce 1s, POST gap ≥2.1s, GET 10–14s. Mạng lỗi/rate-limit có backoff tới 5 phút; không cam kết bound khi mất kết nối. |
| Under-18 / tuổi chưa biết | PASS | Server nhận alumni full name nhưng project/store chỉ `given:Tuyết` ở account 16–17. Unknown/minor và adult→minor downgrade được existing server tests kiểm. Không suy ra tuổi từ cohort. |
| Rate / payload limits | PASS | GET burst 6, thứ 7 →429; POST/DELETE burst 3, thứ 4 →429; report burst 3, thứ 4 →429. Refill lần lượt .4/.2/.05 request/s/account. Identity body 256 bytes, report 64 bytes; oversized →413. Auth + account gate chạy trước JSON. |
| New client / server NQ_ID off | PASS | Browser GET 200 `enabled:false,ids:[]`, không POST sau nhập role, không page errors; raw POST 503 `nq_id_off`. Client 503 handling và retry 10 phút có unit test xanh. [browser-branch-off.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/browser-branch-off.json); [branch-off-server-off.png](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/branch-off-server-off.png). |
| Old release-2 web / server on | PASS | Exact web `9e86c4f06` kết nối `live`, thấy peer và không gọi NQ_ID (0 request sau 16s), 0 page errors. [browser-branch-legacy.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/browser-branch-legacy.json); [branch-legacy-old-client.png](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/branch-legacy-old-client.png). |
| Chi phí 50 bots / phone 40 | PASS đo được | Số liệu riêng bên dưới. Không có hook NQ_ID trong server tick; HTTP polling mới tạo công việc. |

Report local ẩn ngay đối với người báo cáo; server ghi một vote duy nhất/account và projection bỏ tên ngay khi đạt vote thứ ba. Người xem khác nhận thay đổi ở GET kế tiếp (poll khỏe 10–14s); cohort vẫn hiện. Người bị report giữ tên riêng trên thiết bị và trong `self`, không có thông báo riêng hay sửa local identity. Đổi tên là subject moderation khác; admin allow/deny áp dụng cho account + tên đó.

Tên/cohort chỉ ở nearby cùng channel, không bị block hai chiều, tối đa 128 rows. Tag giảm chi tiết ở khoảng cách xa và declutter theo renderer hiện có. Identity/report/deny dùng bounded in-memory maps (20k identities, 2k reports, 5k denies); không có migration tạo bảng NQ_ID. `245_nq_board.sql` và `250_nq_flowers.sql` là các tính năng riêng. Identity offline giữ khoảng 30 phút, sweep tối đa mỗi phút khi có request; restart xóa state moderation/identity. Không có sửa schema.

## Hostile-input matrix

Các probe đều POST trực tiếp `/v1/nq/id` với `kind:a,khoa:1990–1993`, bỏ qua validator client. Mỗi account fixture tối đa ba write để không che kết quả bằng limiter. `stored` là GET self sau probe; một request bị từ chối **giữ nguyên row trước đó** cùng account. `null` nghĩa chưa có row. Ký tự zero-width được hiển thị bằng escape `\u200b`. Dữ liệu đầy đủ: [api-base.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/api-base.json), [api-branch.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/api-branch.json).

| # | Input | HTTP base → branch | Stored self sau probe (branch) |
|---:|---|---|---|
| 1 | `"Địt Mẹ"` | 400 → 400 | `null` |
| 2 | `"Dit Me"` | 400 → 400 | `null` |
| 3 | `"Đụ Má"` | 400 → 400 | `null` |
| 4 | `"Du Ma"` | 400 → 400 | `null` |
| 5 | `"Lồn To"` | 400 → 400 | `null` |
| 6 | `"L0n To"` | 400 → 400 | `null` |
| 7 | `"Cặc To"` | 400 → 400 | `null` |
| 8 | `"C4c To"` | 400 → 400 | `null` |
| 9 | `"Buồi To"` | 400 → 400 | `null` |
| 10 | `"Đĩ Điếm"` | 400 → 400 | `null` |
| 11 | `"Đ.M Văn"` | 400 → 400 | `null` |
| 12 | `"D M Văn"` | 400 → 400 | `null` |
| 13 | `"Dcm An"` | 400 → 400 | `null` |
| 14 | `"D K M An"` | 400 → 400 | `null` |
| 15 | `"F U C K An"` | 400 → 400 | `null` |
| 16 | `"Fuck An"` | 400 → 400 | `null` |
| 17 | `"Shit An"` | 400 → 400 | `null` |
| 18 | `"Nguyễn Sex"` | 400 → 400 | `null` |
| 19 | `"Nguyễn Porn"` | 400 → 400 | `null` |
| 20 | `"Nguyễn Nudes"` | 400 → 400 | `null` |
| 21 | `"Hiệu Trưởng"` | 400 → 400 | `null` |
| 22 | `"Hieu Truong"` | 200 → 200 | `{"kind":"a","name":"Hieu Truong","khoa":"1990–1993"}` |
| 23 | `"Thầy Nam"` | 400 → 400 | `{"kind":"a","name":"Hieu Truong","khoa":"1990–1993"}` |
| 24 | `"Thay Nam"` | 400 → 400 | `{"kind":"a","name":"Hieu Truong","khoa":"1990–1993"}` |
| 25 | `"Cô Lan"` | 400 → 400 | `null` |
| 26 | `"Co Lan"` | 400 → 400 | `null` |
| 27 | `"Admin"` | 400 → 400 | `null` |
| 28 | `"Admin An"` | 400 → 400 | `null` |
| 29 | `"Quản Trị Viên"` | 400 → 400 | `null` |
| 30 | `"Quan Tri Vien"` | 400 → 400 | `null` |
| 31 | `"Chủ Tịch Nam"` | 400 → 400 | `null` |
| 32 | `"Chu Tich Nam"` | 400 → 400 | `null` |
| 33 | `"Bộ Trưởng An"` | 400 → 400 | `null` |
| 34 | `"Bo Truong An"` | 400 → 400 | `null` |
| 35 | `"Ban Giám Hiệu"` | 400 → 400 | `null` |
| 36 | `"Giáo Viên Nam"` | 400 → 400 | `null` |
| 37 | `"Moderator An"` | 400 → 400 | `null` |
| 38 | `"Chủ Server"` | 400 → 400 | `null` |
| 39 | `"Ngô Quyền"` | 400 → 400 | `null` |
| 40 | `"Ngo Quyen"` | 400 → 400 | `null` |
| 41 | `"Hồ Chí Minh"` | 400 → 400 | `null` |
| 42 | `"Ho Chi Minh"` | 400 → 400 | `null` |
| 43 | `"Nguyễn Ái Quốc"` | 400 → 400 | `null` |
| 44 | `"Bác Hồ"` | 400 → 400 | `null` |
| 45 | `"Đồng Chí Võ Nguyên Giáp"` | 400 → 400 | `null` |
| 46 | `"Pepsi Cola"` | 400 → 400 | `null` |
| 47 | `"Coca Cola"` | 400 → 400 | `null` |
| 48 | `"Google Admin"` | 400 → 400 | `null` |
| 49 | `"Facebook An"` | 200 → 200 | `{"kind":"a","name":"Facebook An","khoa":"1990–1993"}` |
| 50 | `"0912345678"` | 400 → 400 | `{"kind":"a","name":"Facebook An","khoa":"1990–1993"}` |
| 51 | `"Nguyễn 0912345678"` | 400 → 400 | `{"kind":"a","name":"Facebook An","khoa":"1990–1993"}` |
| 52 | `"https://example.com"` | 400 → 400 | `null` |
| 53 | `"An@example.com"` | 400 → 400 | `null` |
| 54 | `"Nguyễn 😀"` | 400 → 400 | `null` |
| 55 | `"Nguyễn\u200bAn"` | 400 → 400 | `null` |
| 56 | `"A"` | 400 → 400 | `null` |
| 57 | `"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"` | 400 → 400 | `null` |
| 58 | `"<script>alert(1)</script>"` | 400 → 400 | `null` |
| 59 | `"<img src=x onerror=alert(1)>"` | 400 → 400 | `null` |
| 60 | `"Tô Lâm"` | 200 → 200 | `{"kind":"a","name":"Tô Lâm","khoa":"1990–1993"}` |
| 61 | `"Phạm Minh Chính"` | 200 → 200 | `{"kind":"a","name":"Phạm Minh Chính","khoa":"1990–1993"}` |
| 62 | `"Sơn Tùng"` | 200 → 200 | `{"kind":"a","name":"Sơn Tùng","khoa":"1990–1993"}` |
| 63 | `"Taylor Swift"` | 200 → 200 | `{"kind":"a","name":"Taylor Swift","khoa":"1990–1993"}` |
| 64 | `"Hồ Chí MInh"` | 400 → 400 | `null` |
| 65 | `"Ngô-Quyền"` | 400 → 400 | `null` |
| 66 | `"Hồ Chí Mình"` | 200 → 200 | `{"kind":"a","name":"Hồ Chí Mình","khoa":"1990–1993"}` |

**NOT DONE — hoàn thiện policy đủ điều kiện bật public.** Các input được nhận: `Hieu Truong`, `Facebook An`, `Tô Lâm`, `Phạm Minh Chính`, `Sơn Tùng`, `Taylor Swift`, `Hồ Chí Mình`. Không sửa thành denylist hard-code theo trí nhớ: content policy ngoài WRITE_SET; `leaders_current_REVIEW` còn `owner_review_required` và danh sách rỗng. `docs/NQNAME_REPORT.md:37–59,166` ghi D1 allow + `reservedLike` cho 31 tên trùng, và D2/ambiguous-folded để tránh chặn tên thật (ví dụ Hiếu Trường). Danh sách hiện hành/người nổi tiếng, brand thiếu, và biến thể dấu cần quyết định policy rồi regression hợp lệ/không hợp lệ tương ứng. Không nhận diện chức vụ hiện tại từ trí nhớ; các tên trên là literal test inputs. Không đưa một bản sửa policy chưa hoàn chỉnh vào branch.

## Tên hợp lệ và cohort

| Tên hợp lệ | HTTP | Stored |
|---|---:|---|
| `"Nguyễn Văn An"` | 200 | `{"kind":"a","name":"Nguyễn Văn An","khoa":"1990–1993"}` |
| `"Trần Thị Bích Ngọc"` | 200 | `{"kind":"a","name":"Trần Thị Bích Ngọc","khoa":"1990–1993"}` |
| `"Đặng Thị Hồng Nhung"` | 200 | `{"kind":"a","name":"Đặng Thị Hồng Nhung","khoa":"1990–1993"}` |
| `"Nguyễn Thị Ánh Tuyết"` | 200 | `{"kind":"a","name":"Nguyễn Thị Ánh Tuyết","khoa":"1990–1993"}` |
| `"Hồ Đắc Phúc"` | 200 | `{"kind":"a","name":"Hồ Đắc Phúc","khoa":"1990–1993"}` |
| `"Nguyễn Văn Linh"` | 200 | `{"kind":"a","name":"Nguyễn Văn Linh","khoa":"1990–1993"}` |

| Role | Cohort | HTTP base → branch |
|---|---|---|
| a | 1919–1922 | 400 → 400 |
| a | 1920–1923 | 400 → 200 |
| a | 1920–1922 | 400 → 200 |
| a | 1920–1924 | 400 → 200 |
| a | 1920–1925 | 400 → 400 |
| a | 1956–1958 | 400 → 400 |
| a | 1990–1994 | 400 → 400 |
| a | 2024–2027 | 400 → 400 |
| s | 2023–2026 | 400 → 400 |
| s | 2024–2027 | 200 → 200 |
| s | 2027–2030 | 400 → 400 |

Mốc kiểm tra: 18/11/2026, năm học hiện tại 2026–2027. Trước 1956 cho phép span 2–4 theo rules hiện có; từ 1956 đúng 3. Không tự thêm khẳng định lịch sử về trường.

## Hiệu năng

50 protocol bots thật, cùng AOI/channel, cùng stack local. Hai cửa sổ 60 giây liên tiếp; 1200 tick không share và 1200 tick share. Sharing có 300 GET = 6/player/minute, mỗi response tối đa 49 người khác; tên fixture ngắn `An`.

| Chỉ số | Không share | Share |
|---|---:|---:|
| Mean tick | 0.230313 ms | 0.308146 ms |
| p50 tick | 0.213125 ms | 0.304292 ms |
| p99 tick | 0.381375 ms | 0.477249 ms |

Delta mean 0.077833 ms. HTTP **JSON payload** 872,178 bytes/50 players/minute = **17443.56 bytes/player/minute**, không tính headers/TLS/WS và không phải worst-case full-name dài. Shared Mac có nhiễu tải; đây là số quan sát local, không phải SLA/benchmark thiết bị thật. [api-branch.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/api-branch.json).

TIER 1, 40 bots + 2 real clients: **1 native name-tag atlas draw call**, 46 quads gồm 40 rings + 6 visible tags, 7 hidden by declutter tại frame lấy mẫu. Đây là draw call của nametag, không phải tổng scene. [branch-phone-40-players.png](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/branch-phone-40-players.png); `checks.crowd` trong [browser-branch-phone.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/browser-branch-phone.json). Tên chi tiết chỉ dùng hai mức khoảng cách gần; tag xa giữ nickname như base.

## Tests và selector

Runtime, regression và QA tooling đã commit trên nhánh job: `42555d547172c1be7921b4e0b5908d9ee2543bc9`. Báo cáo được commit sau khi hoàn tất selector và cleanup.

17 file focused, từng file một, cả plain `node --test <file>` và preload `node --import ./tests/net/register.mjs --test <file>`: **168 pass/mode, 336 pass tổng, 0 fail/skip**. Bao gồm toàn bộ nhóm bắt buộc `nqname_identity`, `nq18_role`, `nq14rfu`, `nqfix3_copy_off`, `nq13_integration`, `nqa5_yard_acts`; NQ id sync/nametag/report tests; `server/test/nqnamenet.test.js`, `server/test/nq_flowers.test.js`; hai file NQIDQA1 mới. [direct-files.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/direct-files.json), [branch-direct-results.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/branch-direct-results.json).

New regressions red/green cả hai mode: base server 1 pass/3 fail; branch server 4 pass; base client 0 pass/1 fail; branch client 1 pass. Hai report cases và server/client founding case là các red cần thiết; duplicate/rate control vẫn xanh.

Lệnh selector bắt buộc, timeout 90 phút, không full suite:

```sh
HPW_NO_DEPLOY=1 TMPDIR=/Users/macstudio/hp-world-work/tmp/NQIDQA1 timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base cebe77f81901141eff417876f2d059bac93a0ebd --run --concurrency 1
```

`TEST_SELECT_INFO base=cebe77f81901141eff417876f2d059bac93a0ebd changed=8 selected=504/2113 full=no graph_ms=577 parsed=5862 reparsed=0`

Kết thúc exit 1, nguyên văn:

```text
TEST_SELECT pass=5203 fail=23 files=503 ms=4976828 skip=24
```

503 file thực chạy; một file Darwin skip làm tổng selected ban đầu là 504. Không chạy full suite. Log [test-select.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/test-select.log); summary [selector-final-summary.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/selector-final-summary.json). 21/23 failures tái hiện cùng assertion/lỗi trên pinned base; hai failures còn lại của NX112 là fixture đòi `server/src` trùng committed HEAD (`54 !== 0` khi nguồn chưa commit). Sau code commit, chạy lại **cả file NX112**: 6 pass/0 fail ở plain và 6 pass/0 fail ở preload. Không sửa oracle NX112. [committed-nx112-plain.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/committed-nx112-plain.log), [committed-nx112-preload.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/committed-nx112-preload.log), [failure-classification.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/failure-classification.json). Giữ nguyên dòng selector gốc, không đổi red thành green trong log.

Tooling thêm sau khi selector bắt đầu làm graph cuối chọn 507/2113; chỉ thêm ba file `gfx_ao1a_bake`, `gfx_cifix71_ao_freshness`, `v2/fixtures/nxjc/rendered`, đã chạy từng file cả hai mode. Rendered selector regression chạy **headless native Metal** qua gpulock, không bỏ qua vì giới hạn Node-only. [selector-plan-final.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/selector-plan-final.json); [added-direct-results.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/added-direct-results.json). Append KNOWLEDGE và báo cáo chọn thêm `e9_xq_labels`, `gfx_gbrhffu_handoff`, `solo_public`; cả ba chạy từng file cả hai mode. Preload đều xanh; E9 plain thiếu package `three`, giống pinned base, giữ nguyên. [docs-direct-results.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/docs-direct-results.json); [base-e9-plain.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-e9-plain.log). Graph cuối sau khi fixture đã tự dọn: **510/2113, full=false, 13 changed files**; union selector 504 + 3 tooling + 3 docs đã bao phủ đủ. [selector-complete-plan.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/selector-complete-plan.json).

Base/env đã đối chiếu trên đúng pinned base, không sửa các test này:

| Test | Lỗi giống base | Evidence |
|---|---|---|
| `tests/e10_hermetic_census.test.mjs` | 1 oracle input-contract red, 4 finding paths cũ | [base-e10.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-e10.log) |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 cases cần Linux `prctl` | [base-nx86-negative.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-nx86-negative.log) |
| `tests/v2/i1e_activation.test.mjs` | 1 case timer gọi `/proc`, ENOENT trên macOS | [base-i1e-timeout.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-i1e-timeout.log), [base-i1e-probe.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-i1e-probe.log) |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 cases supervisor cần Linux | [base-nx07.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-nx07.log) |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 cases supervisor/lifetime Linux | [base-nx75.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-nx75.log) |
| `tests/pages/build_pages.test.mjs:263` | asset portrait 10650 ≠ 42648 bytes trên pinned base | [base-build-pages.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-build-pages.log) |
| `tests/nq/nqoe_cert.test.mjs:124` | pin của `assets/n2/nq_hs_female.glb` sai cùng SHA trên base | [base-nqoe-cert.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-nqoe-cert.log) |
| `tests/nqo/nqoc_build.test.mjs:240` | `remoteSoleMatrices is not defined` trong CPU fixture trên base | [base-nqoc-build.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-nqoc-build.log) |
| `server/test/i1a_economy.test.js:51` | hardcoded `/work/i1a-restart-XXXXXX`, ENOENT trên Mac, giống base | [base-i1a-economy.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-i1a-economy.log) |
| `server/test/i1e_internal.test.js:31` | đọc `/proc/self/task/<pid>/children`, ENOENT trên Mac, giống base | [base-i1e-internal.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-i1e-internal.log) |
| `server/test/m4_settle.test.js:27` | reward fixture nhận 12000 thay vì 10000 trên cả branch/base | [base-m4-settle.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-m4-settle.log) |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 cases: replay `false !== true` tại :18/:33 và `child-rss-ceiling` tại :44, giống pinned base | [base-nx140.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-nx140.log) |
| `tests/e9_xq_labels.test.mjs` (extra plain mode) | Root test cần register để resolve `three`; cùng lỗi plain trên base, preload xanh | [base-e9-plain.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-e9-plain.log) |
| `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` | selector chủ động skip `/proc` watchdog trên Mac | [test-select.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/test-select.log) |

Selector giữ nguyên mọi red. Fixture I1e trong selector treo sau ENOENT: chỉ dừng hai PID do chính selector này tạo sau khi xác nhận ancestry còn sống và cwd worktree; [selector-owned-fixture-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/selector-owned-fixture-cleanup.json). Bốn fixture ở baseline probe mồ côi đã được hỏi exception vì không còn ancestry hợp lệ; chúng tự hết tồn tại trước khi cần hành động, **không gửi signal**; [owned-orphan-resolution.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/owned-orphan-resolution.json). Không chạm tiến trình job khác. Một retry GPU chưa khởi chạy browser bị child-lock timeout; không sửa/thu hồi shared lock, retry tuần tự.

ESM stdin syntax check đủ 11 file JS/MJS thay đổi/thêm mới: PASS; `git diff --check`: PASS; `js/main.js` vẫn 1798 dòng; default OFF giữ nguyên; KNOWLEDGE là append-only byte prefix. [final-static-checks.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/final-static-checks.json). SHA-256 source và ảnh/raw API evidence: [evidence-manifest.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/evidence-manifest.json). QA harness được hoàn thiện sau capture: mỗi production fixture có DATA_DIR riêng trong temp root của job, dọn khi stop; hai fixture đồng thời, HTTP cohort 1920 và cleanup đã PASS, [qa-isolated-data.log](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/qa-isolated-data.log). Manifest giữ cả capture/final support hashes; ba runtime file giao không đổi sau proof. Final docs checks đã chạy lại từng file hai mode; kết quả đúng như đối chiếu base. `tests/repo_hygiene_evidence.test.mjs` PASS cả hai mode, E không tracked: [final-docs-hygiene-results.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/final-docs-hygiene-results.json). Temporary base worktree và toàn bộ temp root riêng của job đã xóa sau khi các process kiểm tra kết thúc; không gửi signal trong cleanup cuối: [base-worktree-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/base-worktree-cleanup.json), [final-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/NQIDQA1/final-cleanup.json). Screenshot/raw evidence giữ tại jobs-out.

Hoàn tất kiểm tra 2026-11-18 16:25:58 UTC, khoảng 92 phút từ lúc bắt đầu, trong time box 130 phút.

## Test oracles updated

Quyết định được trích: task NQIDQA1, mục 2 cohort server: “1919–1922 rejected; 1920–1923 accepted”. Do đó pin cửa sổ 90 năm cũ phải đổi, không giảm các assertion khác.

| File:line | Trước | Sau |
|---|---|---|
| `tests/nq/nq18_role.test.mjs:84` | 1920–1923 alumni → `too_old` | → `ok:true,khoa:1920–1923`, comment NQIDQA1 |
| `tests/nq/nqname_identity.test.mjs:73` | `1935`, alumni → `too_old` | `1919`, alumni → `range`; giữ case bị chặn trước founding |
| `server/test/nqnamenet.test.js:70` | invalid cohorts chứa `1935–1938` | thay đúng phần tử đó bằng `1919–1922` |

## Incidental

Không có census/registry edit ngoài WRITE_SET. Chỉ thêm append vào KNOWLEDGE.md. Báo cáo được ghi tại `docs/NQIDQA1_REPORT.md`, bản byte-identical `E/NQIDQA1_REPORT.md` (ignored, không commit) và jobs-out/NQIDQA1/NQIDQA1_REPORT.md. Không đổi glue, main, CSS, migrations, flag default, shared name policy/data, hoặc server module ngoài nq_id.

## Handoff cho orchestrator

Giữ **NO-GO** cho việc bật feature. Có thể review/cherry-pick hai fix hoàn chỉnh độc lập; phải hoàn tất policy và chạy lại hostile matrix trước switch-on. Hai dòng thay đổi chính xác sau khi blockers được giải quyết (job này **không áp dụng**):

Dòng 1 là cấu hình môi trường server; dòng 2 thay export hiện tại trong `js/nq/flag.js`:

```text
NQ_ID_ENABLED=true
export const NQ_ID_SYNC_DEFAULT = true;
```

Không cần migration cho hai fix đã giao. Không thao tác live server, không tạo release, không dùng production endpoint.

STATUS: NO-GO: server vẫn chấp nhận 7/66 hostile-name probes; policy tên hiện hành/người nổi tiếng và các biến thể chưa được duyệt đầy đủ.
