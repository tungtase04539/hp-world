# G2 — kiểm tra hợp đồng trước triển khai

Ngày: 2026-11-05. Base thực tế: `c22aceb92b5ca00ecbf4e055a64e247271f1fc75`.
Bằng chứng: `/work/evidence/g2/`.

## Kết quả Step 0

Dừng tại cổng hợp đồng lõi, trước khi viết mã G2. Thiếu hợp đồng được task gọi là **“a way to register a v2 server feature in server/src/game/v2/registry.js”**. Không thiếu export `register`: export đó có thật, nhưng chưa có cơ chế đăng ký/nạp feature.

`server/src/game/v2/registry.js` chỉ có 16 dòng:

- Dòng 1–3: nhập bus/push và xuất `parseBool`.
- Dòng 4 ghi rõ `No feature routes, persistence or timers`.
- Dòng 5–7: `register(app, opts={})` giải cờ, thoát khi tắt.
- Dòng 8–15: bind bus, dựng push, `app.provide('v2bus', v2bus)`, `app.onStop(stop)`.
- Không có danh sách feature, callback đăng ký feature, import động API, hay cơ chế khám phá module mới. Các option được đọc chỉ là `enabled`, `log`, `send`.

`docs/v2/CONTRACTS.md`, mục “Bus catalog and isolated server composition”, mô tả đúng hành vi này: bật registry chỉ bind bus/push và provide/onStop. `server/src/main.js:122` đã đăng ký registry cuối FEATURES, nhưng registry không nạp `server/src/api/jobs4.js`. Chỉ thêm tệp trong allowlist sẽ không làm xuất hiện route jobs4 khi bật cờ.

Task item 3.8 yêu cầu API chỉ được nạp qua registry và cấm sửa cả registry lẫn main. Step 0.4 phân loại chính trường hợp này là thiếu hợp đồng lõi và yêu cầu **“stop at once: commit nothing”**. Vì vậy không tự thêm loader/hook vào G0, không tạo engine không thể đăng ký, không commit, không append KNOWLEDGE.md. Đây là dừng theo task cụ thể, không phải chờ người duyệt.

## Contracts used

Chưa có mã sản phẩm G2, nên chưa nhập export luật G0 nào vào implementation. Script chẩn đoán ngoài repo nhập:

| Export | Tệp | Cách dùng |
|---|---|---|
| `register` | `server/src/game/v2/registry.js` | Gọi với app giả, ghi các tác động bật/tắt |
| `v2bus` | `server/src/game/v2/bus.js` | Đếm subscriber trong phép kiểm registry |

Script còn liệt kê tên export thực tế của registry: `parseBool`, `register`; không giả định một tên API đăng ký feature chưa được cung cấp.

Đã đọc primer trước mọi thao tác khác và đọc CONTRACTS.md; kiểm trực tiếp toàn bộ registry/bus/push, client registry, phone declarations, test registry hiện có và các mô tả liên quan trong báo cáo G0/BUILD_PLAN. Phần đọc nguồn Step 0 còn lại chưa hoàn thành vì gặp điều kiện dừng lõi; không tuyên bố đã kiểm hết hợp đồng khác.

## Contract gaps for a G0 follow-up

**Lõi: `server/src/game/v2/registry.js` feature registration.** G0 cần cung cấp và ghi tài liệu một đường đăng ký/nạp feature cho các package chỉ được thêm tệp mới. Đường đó phải được gọi từ registry đã nối vào main, chỉ hoạt động sau quyết định bật v2, và không tạo route/timer/subscriber khi tắt. Cần xác định tên export, cách truyền dependency/lifecycle và cách registry tìm module mới. G2 không đề xuất một tên API giả làm hợp đồng hiện có.

Không sử dụng fallback cho gap nhỏ nào. Những gap khác chưa được kiểm hết và không được xem là đã giải quyết.

## Bằng chứng và kiểm thử

`node /work/evidence/g2/registry_probe.mjs` thoát 0. Kết quả trong `registry_probe.json`:

| Cờ | App calls | Subscriber sau register | Route/timer |
|---|---|---:|---|
| false | `[]` | 0 | Không có |
| true | `provide('v2bus')`, `onStop` | 17 push subscriptions | Không có |

`node --test tests/v2/server_registry.test.mjs` thoát 0: **4 đạt, 0 lỗi**. Test có sẵn xác nhận env unset không có app calls và bật chỉ provide/onStop. Log nguyên bản: `registry_tests.txt`. Đây là kiểm hành vi base, không phải kiểm engine G2.

`registry_source.txt` lưu toàn bộ registry kèm số dòng. `audit.json` lưu base và SHA-256 của registry/bus/push/CONTRACTS. `jobs4_existing_grep_command.json` lưu đúng argv của phép grep theo acceptance.

## Base failure lines của các test G2

Không có test G2 mới được tạo hay chạy: điều kiện dừng lõi xảy ra trước triển khai. Không có failure lines để dán, và không tạo giả bằng chứng đỏ/xanh. Các tệp sau đều còn phải làm:

- `server/test/jobs4_core.test.js`
- `server/test/jobs4_groups.test.js`
- `server/test/jobs4_flag.test.js`
- `tests/v2/g2_host.test.mjs`
- `tests/v2/g2_solo.test.mjs`
- `tests/v2/g2_client.test.mjs`
- `tests/v2/g2_purity.test.mjs`

Chưa kiểm u18 money-equality, daily cap, finish idempotency, migration, parity hoặc group-bonus table. Không có số đo hay bảng thưởng nhóm thực nghiệm để báo cáo.

## Suite results và phạm vi thay đổi

Chưa chạy toàn bộ client/server/v2, economy simulator hoặc đối chiếu lỗi với base worktree: không có implementation hay full commit để bắt đầu giai đoạn đó. Không phân loại lỗi mới/kế thừa khi chưa có dữ liệu. Không tuyên bố jobs3/talent/full suites đạt.

`git diff --name-status c22aceb92b5ca00ecbf4e055a64e247271f1fc75`: **rỗng**. Không sửa tệp đã tracked; báo cáo mới này giữ untracked theo yêu cầu “commit nothing”. `git status --porcelain=v1` sau khi viết báo cáo:

```text
?? docs/G2_REPORT.md
```

Phép `git grep` theo acceptance, bỏ các đường G2, chỉ thấy các dòng có sẵn trên base (log: `jobs4_existing_grep.txt`):

```text
js/phone/v2_apps.js:3:  ['jobs4','Việc làm','Jobs','flag','accent','js/phone/jobs4.js','G2',true],
tests/v2/client_registry.test.mjs:10: const expected=[['jobs4','jobs4','G2'],['shop4','shop4','G8'],['fleet','fleet','G9'],['house','house','G7'],['so','so','G16'],['album','album','G16'],['rep','rep','G17'],['origin','origin','G18'],['npc-contacts','npc_contacts','G12']];
tests/v2/g0b_client_hooks.test.mjs:87:  const app = phone.apps.get('jobs4'), host = phone.host(); let mounts = 0, cleanups = 0;
tests/v2/g0b_client_hooks.test.mjs:89:  app.mount(host, { lang: 'vi' }); assert.equal(loads.length, 1); assert.ok(loads[0].url.endsWith('/js/phone/jobs4.js'));
```

Không thêm client file hoặc thay import của game; không có mã G2 mới được nạp khi tắt cờ. Không chạy diag/waterbfs/Chromium cho lần dừng ở cổng hợp đồng này. Bằng chứng chỉ gồm tệp văn bản nhỏ, dưới hạn mức 20 MB.

## Khác biệt tài liệu

Task giả định G0 đã có đường mở rộng registry; mã và CONTRACTS hiện chỉ cung cấp bus/push lifecycle. Áp dụng stop-and-report của task thay vì sửa G0 hoặc bỏ qua yêu cầu đăng ký.

BUILD_PLAN G2 nêu tái dùng `job_levels` và talent bridge `jobFinished`; task cụ thể yêu cầu bảng `v2_job_xp` riêng và event bus, cấm gọi bridge. Khi tiếp tục phải theo task. Chưa triển khai cách nào. Chưa đối chiếu toàn bộ các mục GDD/owner decisions vì điều kiện dừng Step 0; không tuyên bố đây là danh sách khác biệt đầy đủ.

## Left for later

- G0 follow-up bổ sung hợp đồng đăng ký feature, rồi chạy lại Step 0 đầy đủ.
- Toàn bộ G2 items 1–6: shared host, migration 221, server/API, nhóm, solo, client và các test đỏ/xanh; full suites/base comparison; simulator; KNOWLEDGE append và commit theo nhóm.
- I1 wiring liên package.
- G19 tiêu thụ talent event bus.
- G21 bulk seeding dùng lại helper G2.
- D1/G14 thiết kế giao diện.

STATUS: NO-GO: missing contract server/src/game/v2/registry.js feature registration
