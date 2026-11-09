# XB5b6FFU — tái đo CPU32 sau XB5b6F

Đã tái sinh `tests/fixtures/gfx_xb5b9/metric.json.gz` bằng phép đo CPU32 mới trên runtime hiện tại: năm pose chính đều đạt đồng thời alias ≤0,5 và coverage ≥1; extra PC đạt coverage. XB5b9 chuyển từ 7/8 sang **8/8**, XB5b6 giữ **20/20**; cả hai không skip/TODO. Lỗi nền duy nhất của hai contract là source pin `meshes.js` cũ, được lưu ở `logs/contracts_before.log`.

Đã đọc primer, CLAUDE, KNOWLEDGE, báo cáo XB5b9FUFU và ghi chú attach. Xác minh bằng nội dung tệp, không dùng ancestry để suy ra điều kiện tiên quyết:

| Tệp / đầu vào | SHA-256 |
|---|---|
| `js/gfx/street/meshes.js` hiện tại | `689e68f76261f82243520cf817f7cc5140f8332c14c8561692117a313506a36d` |
| `js/gfx/street/cull.js` hiện tại | `a33cf5b27e34dade474f28b50370e8a08a6f829fc62ba4783125a6808a04e388` |
| Runner attach `run_wire_metric.mjs` | `ecbb068a4844d584544fb366d843df9f410d4cb2914b2bddef452c8d6ade87c8` |
| Camera lịch sử `cameras.json` | `ba96b3521da496b861c855985ae3331114896e03933dca7bee3725514e54ad1e` |
| Props legacy `sources/legacy_props.js` | `22a5b183355fb6cc236bf963a0291b494d26bbf6606855f6975a026bcfb1ee5a` |
| `tools/qa/gfx/wire_alias.mjs` | `bb597bbabb50b70d05128dac62ef8e4dba946c8d67f0d237a87cd54ad4b50caf` |

Runner đọc trực tiếp cây `/work/repo`, không truyền `--source-dir` hoặc `--trials`. Camera và props legacy được chép nguyên byte từ attach sang `/work/evidence/xb5b9fufu/` vì runner ghim đường dẫn này. Output dùng tên tương đối `../xb5b6ffu/candidate`, không sửa mã runner. Chromium 156.0.8078.73, SwiftShader, một browser với context nối tiếp; quality lite và full→lite/N1 fallback đúng thủ tục cũ. DPR1, MSAA/post tắt; 32 fixed-state spatial samples, pan danh nghĩa 10s, mask union with/without >2/255. Năm pose chính 640×360 và extra C2/T3 1280×720 theo contract hiện hữu.

```sh
node /work/attach/XB5b6FFU-in/xb5b9fufu/run_wire_metric.mjs --arm candidate --name ../xb5b6ffu/candidate --settings '[{"tier":3,"width":640,"height":360,"views":["c2_walk","tangle_1","tangle_2","tangle_3"]},{"tier":1,"width":640,"height":360,"views":["c2_walk"]},{"tier":3,"width":1280,"height":720,"views":["c2_walk"]}]'
```

Legacy denominator và baseline dispatch được giữ nguyên từ XB5b9FUFU; `preflight.json` đã kiểm từng row khớp chính xác fixture ban đầu. Chỉ candidate là phép đo mới của lượt này. Baseline ở đây vẫn là snapshot XB5b9FU đã được đo trong lượt XB5b9FUFU, không phải mã hiện tại hoặc pre-FU phỏng dựng. Fixture cập nhật SHA `meshes.js` từ `abca9fb7…` sang `689e68f7…` và ghi thêm SHA `cull.js` hiện tại ngoài các SHA runner tự ghi; manifest nội dung xác nhận toàn bộ nguồn runtime/test không đổi trong suốt capture. Runner/helper/wires/material giữ nguyên SHA. Mô tả protocol nay phân biệt phép đo candidate mới với legacy/baseline lịch sử.

| Profile / pose | Legacy alias / coverage | Candidate alias / coverage | Alias ratio | Coverage ratio | Gate |
|---|---:|---:|---:|---:|---|
| T3 c2_walk | 225.724714 / 22,749 | 94.575700 / 32,911 | 0.418987 | 1.446701 | PASS AND |
| T3 tangle_1 | 275.515599 / 36,775 | 14.860312 / 37,285 | 0.053936 | 1.013868 | PASS AND |
| T3 tangle_2 | 150.489454 / 26,905 | 25.047965 / 40,140 | 0.166443 | 1.491916 | PASS AND |
| T3 tangle_3 | 286.712534 / 44,057 | 38.416240 / 58,212 | 0.133989 | 1.321288 | PASS AND |
| T1 c2_walk | 220.215194 / 20,387 | 35.219232 / 25,757 | 0.159931 | 1.263403 | PASS AND |
| T3 c2_walk PC 1280×720 | 651.213139 / 83,523 | 294.424915 / 117,629 | 0.452118 | 1.408343 | PASS coverage |

Cả sáu row có đủ 32 samples/10s danh nghĩa, camera world/inverse/projection/projectionInverse khớp chính xác legacy và không đổi trước/sau. Ba context đều valid; 0 pageerror/console error/request lỗi/asset lỗi cuối. C2 T3/T1 đều đạt cổng không tệ hơn baseline +0,1; PC giữ đúng cổng coverage của contract. Tangle_1 có biên coverage nhỏ nhất: 37285/36775, dư 510 px (1,3868%). Không có lần đo trượt bị loại hoặc chọn lại mẫu.

`stream_comparison.json` đối chiếu nguyên browser records do cùng runner xuất với candidate XB5b9FUFU attach: T3/640 và T3/1280 đều 31987 dây, T1/640 có 17207 dây, mỗi context 3071 items; wires/items/colliders đều khớp toàn bộ. Hash browser T3 `01879f0cc0ee5d25060b75238104f7920f8e78f4c7ee5289f65d5273093ef953`, T1 `22754e6f7b5aff372081327ca594f52d17bc26d014d1ed2ba14f82df3fac2b05`; đây là representation browser, không đổi pin canonical Node. Contract XB5b6/XB5b9 tiếp tục kiểm stream/profile và submitted reservations hiện hữu.

Bằng chứng tại `/work/evidence/xb5b6ffu/`: `candidate/summary.json` chứa số đo thô, ma trận và context errors; `candidate/plan_*.json.gz` chứa stream; `validation.json`, `fixture_diff.json`, `stream_comparison.json`, `preflight.json`, `tracked_before.json.gz`, `before/` và `historical/` ghi provenance/đối chiếu. `regenerate_metric.mjs` và `check_streams.mjs` là script evidence-local đã chạy thành công. Diff JSON chỉ gồm 24 giá trị candidate (alias/coverage/withVariance/backgroundVariance), hai source pin và protocol; mọi trường khác giữ nguyên. Ảnh C2/640 đã xem: cảnh game thật, không trống. Runner kết thúc exit 0 sau khi đủ cả 6 row; không chạy thêm một browser đo khác.

| Kiểm tra | Kết quả | Evidence log |
|---|---|---|
| Hai contract trước sửa | XB5b6 20/20; XB5b9 7/8, chỉ trượt mesh SHA cũ | `logs/contracts_before.log` |
| XB5b9 sau tái sinh | 8 pass /0 fail /0 skip /0 TODO | `logs/gfx_xb5b9_after.log` |
| XB5b6 sau tái sinh | 20 pass /0 fail /0 skip /0 TODO | `logs/gfx_xb5b6_after.log` |
| Selector theo primer | 214 pass /1 fail /14 skip, 24 tệp, full=no | `logs/test_select.log` |

```sh
node /work/evidence/xb5b6ffu/regenerate_metric.mjs
node /work/evidence/xb5b6ffu/check_streams.mjs
node --import ./tests/net/register.mjs --test tests/gfx_xb5b9_contract.test.mjs
node --import ./tests/net/register.mjs --test tests/gfx_xb5b6_contract.test.mjs
node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
```

Selector: `TEST_SELECT pass=214 fail=1 files=24 ms=288448 skip=14`. Lỗi duy nhất là `tests/e10_hermetic_census.test.mjs`:11 tham chiếu Git/host/attach chưa có khai báo environment gate; toàn bộ tệp MJS mà census đọc giữ nguyên nội dung so snapshot đầu lượt. Các 14 skip là guard đầu vào tùy chọn, không tính là test đạt. Giữ nguyên lỗi/guard ngoài phạm vi; checker tự chạy lại tệp lỗi trên snapshot gốc để phân loại. Kiểm nghiệm thu sau commit dùng `node /work/attach/primer/accept_check.mjs --tag XB5b6FFU --report docs/XB5b6FFU_REPORT.md --out /work/evidence/xb5b6ffu/accept_check.json`; lưu cả log ở evidence.

Thay đổi cuối chỉ `tests/fixtures/gfx_xb5b9/metric.json.gz`, báo cáo này và một dòng KNOWLEDGE. Runtime, tests/assertions, thresholds, các fixture khác, wire stream và legacy denominator giữ nguyên. Decal art, diag/brand baselines và real-GPU nằm ngoài nhiệm vụ. CPU32 kiểm alias/coverage; không suy ra hiệu năng hay phê duyệt mỹ thuật/GPU của các lượt trước.

STATUS: GO
