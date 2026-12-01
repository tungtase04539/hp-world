# GBFXb — kiểm lỗi shader Gate B

Scanner đã đo 88/88 hàng. T3/T2/T2M đạt đủ22/22hàng sạch mỗi profile; T1 có lỗi shader `fabric_mat` tại `js/gfx/xb4_install.js:163`. Tệp này nằm rõ trong Denied nên cần owner sửa. Runtime giữ nguyên dispatch; GBFXb PARTIAL.

Ngày 11/11/2026. Dispatch noibo theo owner facts8899bf78; root snapshot trong hộp: `130ff115e328ea16d867889c6c1fced9a46dae7f`. Scanner đo full: `01cf36deb50150ac3523a212a8d0fc20a216d7f6`; SHA256 scanner: `cc9b125095bdbb5a6c70448f4718d9331b0291d0a4052d743c0f0ed7f17ed3bf`. Runtime không đổi (`runtime-identity.json`, exit0), nên `/work/evidence/gbfxb/base` là final; `base-off` cũng được dùng cho cả base/final. Không tạo lượt final lặp lại. Không có runtime fix commit mới.

Chỉ chứng minh tính hợp lệ GLSL ES3 qua Chromium/ANGLE/SwiftShader; không chứng nhận GPU thật, ảnh/màu/FPS hoặc toàn bộ Gate B. FIX1 “Host-only checks” mục1 vẫn là bước tiếp theo: RTX4060 dưới gpulock, gfx2=1 T3/T2 tại pano_231, review không dùng --compat-preexisting. Diag phần mềm chỉ bắt buộc khi sửa runtime; lượt này không sửa runtime nên không áp dụng.

Primer đọc đầu tiên. Dispatch được re-grep đủ7 dòng REQUIRES (8 mẫu regex) và1 REQUIRES_NOT (`contracts-dispatch.json`, `contracts-regrep.json`), không thiếu anchor. REQUIRES_NOT áp dụng trên dispatch, nơi chưa có báo cáo GBFXb. Các pin sau khớp byte dispatch (`source-pins-final.json`):

| Tệp | SHA256 |
|---|---|
| `lib/three.module.js` | `9052042d676cb0fdc1ddfefe193053f34b7ac0513a616fdac4535d49987812ea` |
| `lib/three.core.js` | `53f3a931c33474f07d5b45c352a044e13824cd2f5c712a5a4e96f2b3128ab88b` |
| `js/gfx/veg/leaf_light.js` | `4f28e93ef14b6deecfcf48f6c0a2c0a3f17bc65a3bbb3c834c4fc503f88b85e4` |
| `js/gfx/street/materials.js` | `4a75cb3c861d35e3ea34f0cfc5ea5b6e7bbdc09bccf96df29e45dfde89535fda` |
| `js/gfx/golden_hook.js` | `34ca2a07b48f2e6834f701e832ec3c8eb0abf3406ef20637ba734ba00479da59` |
| `js/gfx/flags.js` | `75ada36548ebe0402206650cdabab7fd64694437677e742fb913c8a0570cdd9a` |
| `tools/qa/gfx/golden_scenes.json` | `af079e14aa480a307207573d404226869aea933a4fc451088f8edce9fde2bc4b` |
| `tools/qa/gfx/xb10_probe.mjs` | `c160d93c99a0375d1dc70825a1007b73f7ee606cbe065be8915b826e81fc015c` |
| `tools/qa/gfx/xb10_programs.mjs` | `174a7476c0d65dd5bfcfc1227533c551f4d5750e19c879ec89780649dec0314b` |
| `tools/qa/gfx/xb4h_check.mjs` | `08cfeaaa073a91c7a32bc86a53bb93ad0a1d889ffe1a37e1ab4dc86a32f048b5` |

Scanner dùng params của xb10_probe, seeded Math.random314159, viewport320×180/DPR1, serviceWorkers block, MSAA0 theo probe. Một Chromium, context tuần tự tối đa8hàng/context; đóng context trước khi khởi động context tiếp theo. Mỗi lần boot đều chọn nam/Start/solo và cài golden hook chính thức. Boot bổ sung của mỗi nhóm nằm trong session.reboot, mọi lỗi của boot vẫn gắn vào hàng đầu nhóm. Không bỏ/đổi required row. Hạn golden.settle mặc định5000ms, có thể chọn1..60000; ghi nguyên trạng settled và queues.

Harness giữ mọi shader/material/thuộc tính/uniform/render pass, compile toàn bộ scene không culling, rồi gọi ba render qua composer khi có. QA giới hạn shadow raster512 và một primitive/instance trên mỗi GL draw thật để vừa hộp CPU; --native-raster tắt cả hai. Các override và số draw được ghi trong JSON, không dùng ảnh chế độ này để nghiệm thu. Renderer checkShaderErrors=true, gọi getUniforms cho diagnostics và đọc LINK_STATUS, giữ tất cả renderer.info.programs, SHA cacheKey và SHA GLSL thực. Console error/warning được giữ nguyên text, không cắt; raw compile/link/validate status và GLSL lỗi gzip được lưu riêng.

Các hàm shaderErrorsFromLog, scanVerdict, browserInit và compileAndRead khớp byte giữa commit red-proof58dbdf9 và scanner full01cf36d (`detector-parity.json`). Đối chiếu nguồn GLSL thực với native theo matching cache key, không loại trừ material/key nào (`raster-source-comparison.json`):

| Native | Lượt đối chiếu | Shared key/SHA | Mismatch |
|---|---|---:|---:|
| red-scenes | red-scan | 1137 | 0 |
| red-scenes | red-primitive | 975 | 0 |
| base-oom | base | 1455 | 0 |
| base-gc | base | 813 | 0 |

Các cảnh có thể giữ GL_INVALID_OPERATION về texture/sampler trong console warning; những dòng này được lưu nguyên văn, không phải lỗi compile/link/validate. Không chứng nhận tính đúng của draw, ảnh hoặc streaming từ phép kiểm này. Tập program có thể khác giữa các context do lịch sử streaming; các key riêng của từng lượt được giữ trong evidence, không khẳng định các tập khác nhau bằng nhau. GLB thiếu đã biết /assets/n2s/N1_body_male.glb và mọi full→lite fallback/HTTP lỗi được ghi riêng, không phân loại thành shader error. Warm-up landmarks timeout, worker fallback và settled=false được giữ rõ; đây không phải nghiệm thu streaming/warm-up.

Đỏ trên base: test mới được chạy khi module scanner chưa tồn tại, exit1 ERR_MODULE_NOT_FOUND (`test-red-base.log`). Test cuối cùng gồm5test mới và9guard r186, kết quả ở `test-acceptance.log`/`.exit`, không skip/TODO.

Red proof chỉ page.route response: xóa đúng1shadowIntensity thứ ba trong leaf; thay đúng2vColor.rgb thành vColor trong street. Tệp sản phẩm không đổi; source/served SHA và request counts ở summary. Lượt cuối `red-primitive/` có6/6hàng compile (boot/drive,C1/C5×main/variant/walk), exit1/FAIL đúng chủ ý,15observations,5runnable=false mỗi hàng,0fatal/0pageerror. Lượt native `red-scenes/` cũng hoàn tất6/6 và bắt đủ cả hai lỗi. Bằng chứng: `red-proof-final.json`, `red-primitive/T3-console.jsonl`, `red-primitive/failing-glsl.json.gz`. Hai dòng thật:

- `ERROR: 0:1618: 'getShadow' : no matching overloaded function found`
- `ERROR: 0:1869: 'assign' : cannot convert from 'in highp 4-component vector of float' to 'highp 3-component vector of float'`

| Lỗi gốc dùng làm red proof | Material | Reproducer | Sửa có sẵn |
|---|---|---|---|
| js/gfx/veg/leaf_light.js:8 — getShadow thiếu đối số3 | MeshLambertMaterial | --red-proof --profiles T3 --scenes C1,C5 | FIX1 5e5bbd0d, pin owner cung cấp; dispatch đã có |
| js/gfx/street/materials.js:16,38 — vec3 *= vec4 | MeshStandardMaterial | cùng red command | FIX1 5e5bbd0d; dispatch dùng vColor.rgb |

Lỗi hiện tại trong lượt base/final (một lỗi nguồn được gặp lại qua các context):

| Owner | Material | Profile/row đã đo | Message | Fix commit |
|---|---|---|---|---|
| `js/gfx/xb4_install.js:163`; T1 gate ở dòng312 | MeshLambertMaterial / fabric_mat | T1, boot; mọi row có R>0 xem ma trận | `ERROR: 0:78: gfx4h_opaque : redefinition` | Không có: tệp Denied, không sửa runtime |

Có 9 error observations compile/link (console Three và raw WebGL status), 22 hàng có runnable:false. Đây không phải số lỗi nguồn độc lập. GLSL fragment SHA256 `19a0639fa427abca4bb8396941d4788b0b1e520aa3c4cf8cfffbfa96b6ff0b08` có `uniform float gfx4h_opaque;` tại dòng67 và78, đồng thời lệnh dùng uniform bị chèn hai lần tại1983/1985. Chỉ có vị trí inject này trong js/gfx; hook `shareOpaquePrograms` được bật cho T1 tại xb4_install.js:312.

Bằng chứng: `base/T1-console.jsonl`, `base/failing-glsl.json.gz`, `t1-failing-source-lines.json`, `t1-owner-error.json`; pin owner `50bc728e1d2d6e4cce614c644e19989ddd6aa62b5b0b20c82ca0085162da6ec2`. Reproducer đã đo là lệnh full bên dưới, profileT1/rowboot (trước apply C1). Có thể giới hạn lệnh bằng `--profiles T1 --scenes C1 --flags gfx2=1`; subset riêng này chưa chạy. Bước tiếp theo thuộc owner: sửa inject lặp ở tệp Denied, thêm guard và chạy lại matrix/OFF trước nghiệm thu zero-error.

Full command: `NODE_OPTIONS=--max-old-space-size=1536 timeout 5400s node tools/qa/gfx/gbfxb_shader_scan.mjs --tree . --profiles T3,T2,T2M,T1 --flags gfx2=1 --out /work/evidence/gbfxb/base`. Control: `NODE_OPTIONS=--max-old-space-size=1536 timeout 2400s node tools/qa/gfx/gbfxb_shader_scan.mjs --tree . --profiles T1,T3 --flags gfx2=0 --scenes C1,C4 --out /work/evidence/gbfxb/base-off`. Các exit lần lượt ở base.exit/base-off.exit.

Ma trận base/final: P=programs, E=error observations, R=runnable:false. Final dùng chính base vì runtime không đổi. Tất cả88requiredrows phải hiện diện; hàng chưa đo giữ UNMEASURED.

| Profile | Scene | Condition | Camera | Base P/E/R | Final P/E/R | Settled |
|---|---|---|---|---:|---:|---|
| T3 | boot | — | — | 181/0/0 | 181/0/0 | false |
| T3 | drive | — | — | 182/0/0 | 182/0/0 | n/a |
| T3 | C1 | main | walk | 182/0/0 | 182/0/0 | false |
| T3 | C1 | variant | walk | 182/0/0 | 182/0/0 | false |
| T3 | C2 | main | walk | 182/0/0 | 182/0/0 | false |
| T3 | C2 | variant | walk | 182/0/0 | 182/0/0 | false |
| T3 | C3 | main | walk | 183/0/0 | 183/0/0 | false |
| T3 | C3 | variant | walk | 183/0/0 | 183/0/0 | false |
| T3 | C4 | main | walk | 182/0/0 | 182/0/0 | false |
| T3 | C4 | main | high | 183/0/0 | 183/0/0 | false |
| T3 | C4 | variant | walk | 183/0/0 | 183/0/0 | false |
| T3 | C4 | variant | high | 183/0/0 | 183/0/0 | false |
| T3 | C5 | main | walk | 183/0/0 | 183/0/0 | false |
| T3 | C5 | variant | walk | 183/0/0 | 183/0/0 | false |
| T3 | C6 | main | walk | 183/0/0 | 183/0/0 | false |
| T3 | C6 | variant | walk | 183/0/0 | 183/0/0 | false |
| T3 | C7 | main | walk | 183/0/0 | 183/0/0 | false |
| T3 | C7 | variant | walk | 179/0/0 | 179/0/0 | false |
| T3 | C8 | main | walk | 179/0/0 | 179/0/0 | false |
| T3 | C8 | main | high | 179/0/0 | 179/0/0 | false |
| T3 | C8 | variant | walk | 179/0/0 | 179/0/0 | false |
| T3 | C8 | variant | high | 179/0/0 | 179/0/0 | false |
| T2 | boot | — | — | 189/0/0 | 189/0/0 | false |
| T2 | drive | — | — | 190/0/0 | 190/0/0 | n/a |
| T2 | C1 | main | walk | 190/0/0 | 190/0/0 | false |
| T2 | C1 | variant | walk | 190/0/0 | 190/0/0 | false |
| T2 | C2 | main | walk | 189/0/0 | 189/0/0 | false |
| T2 | C2 | variant | walk | 189/0/0 | 189/0/0 | false |
| T2 | C3 | main | walk | 189/0/0 | 189/0/0 | false |
| T2 | C3 | variant | walk | 189/0/0 | 189/0/0 | false |
| T2 | C4 | main | walk | 182/0/0 | 182/0/0 | false |
| T2 | C4 | main | high | 182/0/0 | 182/0/0 | false |
| T2 | C4 | variant | walk | 182/0/0 | 182/0/0 | false |
| T2 | C4 | variant | high | 182/0/0 | 182/0/0 | false |
| T2 | C5 | main | walk | 182/0/0 | 182/0/0 | false |
| T2 | C5 | variant | walk | 182/0/0 | 182/0/0 | false |
| T2 | C6 | main | walk | 182/0/0 | 182/0/0 | false |
| T2 | C6 | variant | walk | 182/0/0 | 182/0/0 | false |
| T2 | C7 | main | walk | 180/0/0 | 180/0/0 | false |
| T2 | C7 | variant | walk | 180/0/0 | 180/0/0 | false |
| T2 | C8 | main | walk | 180/0/0 | 180/0/0 | false |
| T2 | C8 | main | high | 180/0/0 | 180/0/0 | false |
| T2 | C8 | variant | walk | 180/0/0 | 180/0/0 | false |
| T2 | C8 | variant | high | 180/0/0 | 180/0/0 | false |
| T2M | boot | — | — | 145/0/0 | 145/0/0 | false |
| T2M | drive | — | — | 146/0/0 | 146/0/0 | n/a |
| T2M | C1 | main | walk | 146/0/0 | 146/0/0 | false |
| T2M | C1 | variant | walk | 146/0/0 | 146/0/0 | false |
| T2M | C2 | main | walk | 146/0/0 | 146/0/0 | false |
| T2M | C2 | variant | walk | 146/0/0 | 146/0/0 | false |
| T2M | C3 | main | walk | 148/0/0 | 148/0/0 | false |
| T2M | C3 | variant | walk | 148/0/0 | 148/0/0 | false |
| T2M | C4 | main | walk | 147/0/0 | 147/0/0 | false |
| T2M | C4 | main | high | 147/0/0 | 147/0/0 | false |
| T2M | C4 | variant | walk | 150/0/0 | 150/0/0 | false |
| T2M | C4 | variant | high | 150/0/0 | 150/0/0 | false |
| T2M | C5 | main | walk | 150/0/0 | 150/0/0 | false |
| T2M | C5 | variant | walk | 147/0/0 | 147/0/0 | false |
| T2M | C6 | main | walk | 147/0/0 | 147/0/0 | false |
| T2M | C6 | variant | walk | 148/0/0 | 148/0/0 | false |
| T2M | C7 | main | walk | 145/0/0 | 145/0/0 | false |
| T2M | C7 | variant | walk | 145/0/0 | 145/0/0 | false |
| T2M | C8 | main | walk | 145/0/0 | 145/0/0 | false |
| T2M | C8 | main | high | 145/0/0 | 145/0/0 | false |
| T2M | C8 | variant | walk | 145/0/0 | 145/0/0 | false |
| T2M | C8 | variant | high | 145/0/0 | 145/0/0 | false |
| T1 | boot | — | — | 115/3/1 | 115/3/1 | false |
| T1 | drive | — | — | 116/0/1 | 116/0/1 | n/a |
| T1 | C1 | main | walk | 116/0/1 | 116/0/1 | false |
| T1 | C1 | variant | walk | 116/0/1 | 116/0/1 | false |
| T1 | C2 | main | walk | 116/0/1 | 116/0/1 | false |
| T1 | C2 | variant | walk | 116/0/1 | 116/0/1 | false |
| T1 | C3 | main | walk | 118/0/1 | 118/0/1 | false |
| T1 | C3 | variant | walk | 118/0/1 | 118/0/1 | false |
| T1 | C4 | main | walk | 117/3/1 | 117/3/1 | false |
| T1 | C4 | main | high | 117/0/1 | 117/0/1 | false |
| T1 | C4 | variant | walk | 117/0/1 | 117/0/1 | false |
| T1 | C4 | variant | high | 117/0/1 | 117/0/1 | false |
| T1 | C5 | main | walk | 117/0/1 | 117/0/1 | false |
| T1 | C5 | variant | walk | 117/0/1 | 117/0/1 | false |
| T1 | C6 | main | walk | 117/0/1 | 117/0/1 | false |
| T1 | C6 | variant | walk | 117/0/1 | 117/0/1 | false |
| T1 | C7 | main | walk | 115/3/1 | 115/3/1 | false |
| T1 | C7 | variant | walk | 115/0/1 | 115/0/1 | false |
| T1 | C8 | main | walk | 115/0/1 | 115/0/1 | false |
| T1 | C8 | main | high | 115/0/1 | 115/0/1 | false |
| T1 | C8 | variant | walk | 115/0/1 | 115/0/1 | false |
| T1 | C8 | variant | high | 115/0/1 | 115/0/1 | false |

Full verdict `FAIL`, fullGateVerdict `FAIL`, rows 88/88, shader error observations 9, pageerror 0. Control verdict `PASS`, rows 16/16, shader errors 0. OFF source-set parity riêng chỉ bắt buộc khi sửa runtime; không áp dụng vì toàn bộ js/lib/index.html byte-identical dispatch.

Các lượt không đạt được giữ nguyên: red/ timeoutStart300s; red-complete/ drive chưa có completed frame; red-raster/ và red-final/ dừng để sửa harness; red-scan/ hoàn tất với thử nghiệm scissor sau đó đã bỏ. base-shadow-only/ dừng trước boot. base-oom/ có8hàngT3 sạch rồi OOM khi brand grep đồng thời; base-gc/ có5hàng sạch/6attempted rồi dừng vì bộ nhớ; base-primitive-oom/ có13hàng sạch rồi OOM C5/variant khi không chạy kiểm thử khác. memory.events ghi2OOMkills trước bản chia context; không dùng hàng thiếu của các lượt đó thay ma trận cuối.

| Gate | Kết quả | Bằng chứng |
|---|---|---|
| A1 | PASS | test-red-base.log; test-acceptance.log/.exit (14/14,0skip/TODO khi đạt) |
| A2 | PASS | red-proof-final.json; hai dòng lỗi thật và GLSL gzip nêu trên |
| A3 | FAIL — lỗi shader T1 thuộc Denied | base/summary.json,rows.json; scanVerdict import trong acceptance-verdicts.json |
| A4 | PASS | base-off/summary.json; runtime-identity.json,base là final |
| A5 | PASS | selector-final.log/.exit; named-comparison.json khi có lỗi kế thừa; không sửa runtime nên diag không áp dụng |

Node command: `NODE_OPTIONS=--max-old-space-size=1536 timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gbfxb_shader_scan.test.mjs tests/gfx_r186_glsl.test.mjs`. Brand: `timeout 60s node tools/ci_brand_grep.mjs`; whitespace: `timeout 30s git diff --check`. Selector: `NODE_OPTIONS=--max-old-space-size=1536 timeout 2400s node /work/attach/primer/test_select.mjs --base 130ff115e328ea16d867889c6c1fced9a46dae7f --run`. Chromium được đóng trước các kiểm tra này.

Selector: `TEST_SELECT pass=480 fail=2 files=46 ms=1949470 skip=20`, exit1.

Lỗi kế thừa đã chạy lại trên candidate và đúng dispatch, đối chiếu theo file + tên assertion đầy đủ (`named-comparison.json`):

| Tệp | Tên lỗi |
|---|---|
| `tests/e10_hermetic_census.test.mjs` | E10 every pinned Git, host or box input declares its environment contract |
| `tests/j12b_spots.test.mjs` | two generator runs produce byte-identical checked-in outputs |

Candidate pass=5; base pass=5; newFailures=0; comparison pass=True.

Chỉ thay6tệp trong WRITE_SET: scanner mới, test mới, fixture log769byte, báo cáo này, một dòng kết quả dated append vào shader notes và EOF append KNOWLEDGE.md. Không sửa runtime, existing tests, vendor, assets, package hay cấu hình bị cấm. Provides được import+grep, scope/line bounds/append-only/brand/noChromium và clean commit được ghi trong `/work/evidence/gbfxb/self_review.md` cùng các JSON audit. Không push/deploy.

STATUS: PARTIAL: lỗi shader T1 fabric_mat/gfx4h_opaque ở js/gfx/xb4_install.js:163 thuộc Denied
