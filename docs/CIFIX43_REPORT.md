# CIFIX43 — kiểm lại hồi quy NX152 sau CIFIX35

Ngày kiểm tra: 2026-11-12. Base được cấp: `dceec6d9dbb5af451592aaa01c99e5c6a40918dc`, cây làm việc ban đầu sạch. Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước mọi khảo sát, `CLAUDE.md`, phần KNOWLEDGE liên quan, `docs/CIFIX35_REPORT.md` và đặc tả NYFb. Phân tích merge bằng `culprit.diff` đính kèm; không bisect, tìm hoặc dựng lại tổ tiên noibo. Bằng chứng thô và script chẩn đoán: `/work/evidence/CIFIX43/`.

**Chưa sửa được hồi quy trong giới hạn được giao.** Đúng lệnh CI trước và sau kiểm tra đều cho **9 đạt / 6 hỏng / 0 skip**, exit 1. Không có tệp trong danh sách đã xanh toàn bộ trên base. Sáu lỗi còn lại là admission native uWS không đáp ứng nền tảng của hộp; không phải lỗi vòng smoke đã sửa trong CIFIX35.

## Nguyên nhân gốc và đối chiếu NYFb

- `culprit.diff` chỉ thay harness, thêm tệp NX152 và báo cáo; không thay transport hoặc worker engine. NYFb đưa vào nhánh explicit `netWorkers:0|2` dùng uWS thật. Mã hiện tại chọn transport tại `server/bots/v2_scenarios.mjs:391`, kiểm `loadUws()` và ném `i1g_uws_unavailable` tại `:394`, trước `bootTestServer` tại `:406`. Sáu ca CI đều dừng ở đây nên chưa kiểm được health/source/capture/abort như tên ca yêu cầu.
- Đối chứng độc lập qua chính `server/src/net/transport.js:39` và `createTransport` tại `:74`, với cả `{kind:'uws',workers:0}` và `{kind:'uws',workers:2}`, đều thất bại cùng lỗi hệ thống. Node **v24.21.0**, Linux x64, ABI **137**, glibc runtime **2.36**; binary được cấp `uws_linux_x64_137.node` cần **GLIBC_2.38**. Loader lưu lỗi thật tại `transport.js:46`; nhánh explicit từ chối tại `:84`, đúng hợp đồng. Lỗi đầy đủ, đường dẫn, hash binary và phiên bản gói ở `native.json`; script chạy lại là `native-probe.mjs`.
- SHA-256 binary: `f351ea7c11b26012c91673947ada450ebe5ded104c0fcc3f0844d76f4997546c`. Metadata dependency là **20.71.0**, khớp yêu cầu NYFb. Dòng lỗi wrapper ghi cứng **20.70.0** không phải bằng chứng cài nhầm gói. Không sửa wrapper, binary hay dependency.
- Nguyên nhân hồi quy CI là thêm các ca đòi native admission đã nghiệm thu trên **Mac arm64** vào runner **hp-box Debian bookworm** với artifact Linux không nạp được. Đặc tả NYFb tự nêu tại `/work/attach/CIFIX43-in/orig_spec.md:35`: “The Mac removes the hp-box glibc incompatibility”. Kết quả Mac không chứng minh native Linux tương thích. Chỉ tăng thời gian test, đổi thứ tự probe hoặc sửa thuật toán worker không cung cấp được symbol glibc còn thiếu.

Các yêu cầu ngăn một bản vá làm xanh giả, trích nguyên văn từ đặc tả gốc:

| Vị trí | Yêu cầu được duyệt | Hệ quả với sáu ca còn hỏng |
| --- | --- | --- |
| TASK 1, dòng 30 | “Both explicit cells use uWS to isolate workers.” | Explicit 0 và 2 đều phải có transport uWS thật. |
| TASK 2, dòng 31 | “Explicit worker mode must not fall back if loadUws fails.” | Không đổi sang ws/auto hoặc gắn nhãn uWS cho ws. |
| TASK 5, dòng 34 | “No skip for missing uWS.” | Không thêm gate, skip, nới assertion hoặc chỉ kiểm lỗi thiếu native thay hành vi thật. |
| A0, dòng 54 | “Worktree loadUws must load; mismatch/failure => NO-GO, never skip.” | Native admission hiện thất bại nên không được tuyên bố GO. |

Trích đoạn được giữ trong `nyfb-requirements.txt`, diff runtime trong `nyfb-runtime.diff`, danh tính tư liệu đính kèm trong `input-hashes.json`.

## Khác biệt với CIFIX35 và phạm vi thay đổi

Đã xác nhận bản sửa CIFIX35 hiện có: `server/bots/v2_scenarios.mjs:628` và `:691` dùng `do/while` để hoàn thành một lượt điều khiển sau discovery. Ca `absent legacy ws` đạt ở cả hai lượt, gồm assertion có action catalog thật, reconciliation, snapshot, 0 lỗi, 0 timer sau dừng và child exit 0. Không lặp lại sửa vòng smoke hoặc chạy lại toàn bộ 29/32 tệp của CIFIX35 khi runtime không thay đổi.

**Không sửa mã chạy hoặc bất kỳ test nào.** Không có thay đổi kỳ vọng cũ → mới cần chứng minh. Tệp NX152 trước/sau có cùng SHA-256 `6c2d063d82a7a2665ee091195a6859aa06ba45ddc5e04dd2b035fd4e3e4642db`. Các control thiếu native vẫn đạt, chứng minh hợp đồng từ chối không fallback và child exit 0 được giữ. Không có căn cứ xác định sáu test sai theo ngoại lệ mục 3 của CIFIX43.

Thay đổi bàn giao chỉ gồm báo cáo này và kiến thức kiểm lại tại `KNOWLEDGE.md:1`, cùng dòng mới đầu mục §10. Không thay dependency/package/lock, image, CI, helpers, asset/ASSETS_SHA hay tools/ai; không cài gói, tạo tác tử con, push hoặc deploy. `baseline.json` và `identities.json` lưu hash trước/sau của test, harness, transport, helper, package và lock.

## Kiểm thử trước/sau

Lệnh dưới chạy từ gốc repo, không đổi biến môi trường hoặc thêm loader:

```sh
cd server && node --test --test-concurrency=1 test/nx152_workers.test.js
```

| Lượt | Exit | Đạt | Hỏng | Skip / TODO / cancelled | Bằng chứng |
| --- | --- | --- | --- | --- | --- |
| Trước, base `dceec6d9` | 1 | 9 | 6 | 0 / 0 / 0 | `before.tap`, `before-result.json` |
| Sau kiểm tra, runtime/test nguyên vẹn | 1 | 9 | 6 | 0 / 0 / 0 | `after.tap`, `after-result.json` |

Sáu ca hỏng giống nhau trước/sau; tất cả nhận `i1g_uws_unavailable`:

| Ca | Vị trí assertion hiện tại | Hành vi chưa tới được |
| --- | --- | --- |
| `NX152 real owned v2 API/IPC: uws workers=0` | `server/test/nx152_workers.test.js:165` | Server/traffic/proof với uWS 0. |
| `NX152 real owned v2 API/IPC: uws workers=2` | `server/test/nx152_workers.test.js:165` | Server/traffic/proof với uWS 2. |
| `NX152 labelled probe-failure control: child exits 0 before capture while parent reports proof error` | `server/test/nx152_workers.test.js:207` | Từ chối health bị sửa sau boot thật. |
| `NX152 labelled malformed boot-source control: health cannot replace the owned source identity` | `server/test/nx152_workers.test.js:226` | Từ chối source sau boot thật. |
| `NX152 real uws+2 abort cleanup before capture` | `server/test/nx152_workers.test.js:243` | Abort sau boot/proof uWS thật. |
| `NX152 real uws+2 abort cleanup after capture` | `server/test/nx152_workers.test.js:243` | Abort sau bắt đầu capture uWS thật. |

`comparison.json` so số liệu và từng tên lỗi với log CI đính kèm; không coi ca lỗi admission là đã kiểm được chức năng bên trong. Không cộng hai lượt chạy thành số test độc lập.

Đối chứng native chạy từ gốc repo:

```sh
node /work/evidence/CIFIX43/native-probe.mjs
```

Exit 1: `loadUws` trả null và cả hai nhánh explicit production cùng lỗi GLIBC nêu trên. Đây là script chẩn đoán ngoài repo, không phải test bổ sung hoặc transport giả. Hai lệnh phụ `readelf --version-info …` và `readelf --dyn-syms --wide …` không chạy được vì hộp không có `readelf` (exit 127, `diagnostic-attempts.json`); không dựa vào chúng để kết luận.

Không có khu vực runtime mới sửa để chạy thêm test server khác. Đã xem kế hoạch selector bằng lệnh sau (exit 0):

```sh
node /work/attach/primer/test_select.mjs --base dceec6d9dbb5af451592aaa01c99e5c6a40918dc --json --no-cache
```

`selection.json` ghi `full:false`, chọn 25/1.450 tệp qua các scanner đọc KNOWLEDGE hoặc toàn cây docs; không chọn NX152 vì runtime/test không đổi. Không chạy danh sách rộng này: mục 4 của CIFIX43 giới hạn vào tệp lỗi và khu vực mã sửa; lượt này chỉ bàn giao tài liệu. Không có dòng `TEST_SELECT pass=…` và không tuyên bố các tệp đó đã đạt. Số trước/sau báo cáo chỉ là tệp NX152 chạy đúng lệnh hai lần nêu trên; không chạy cả bộ.

`git diff --check` đạt, exit 0. Nghiệm thu bàn giao sau commit dùng `node /work/attach/primer/accept_check.mjs --tag CIFIX43`, lưu stdout/stderr tại `accept-check.log`. Với báo cáo NO-GO, công cụ chỉ xác nhận cấu trúc bàn giao, không thay thế việc chạy test hoặc làm xanh sáu lỗi.

## Điều kiện còn thiếu

Cần bên cấp môi trường cung cấp uWS 20.71.0 Linux x64 ABI137 tương thích glibc 2.36, hoặc runner có glibc đáp ứng yêu cầu binary hiện tại, rồi chạy lại nguyên lệnh NX152 và kiểm cả 15 ca, 0 skip. Không thực hiện cài/thay môi trường hay native dependency trong lượt này: môi trường offline, dự án cấm cài/sửa/vendor dependency và NYFb cấm thay image/lock/CI. Chưa có đủ bằng chứng xác nhận các ca native sẽ xanh sau khi gỡ admission; phải chạy thật mới kết luận. Báo cáo không chứng nhận hiệu năng, GPU hoặc native worker functionality.

STATUS: NO-GO: còn 6 ca NX152 hỏng trước boot vì uWS Linux ABI137 cần GLIBC_2.38 nhưng hp-box có 2.36; không có bản sửa runtime hợp lệ trong phạm vi, cần môi trường native tương thích.
