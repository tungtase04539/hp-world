# XB10PFR — tái chạy self-parity trên Mac đủ asset

PARITY_PREFLIGHT: FAIL A2 views=48/48 exact=47/48 programSets=True selfControl=False; T1/cam_high_center bf=0 cf=1 (NONDETERMINISTIC-CONTROL); T3/cam_high_center bf=3 cf=1 (NONDETERMINISTIC-CONTROL)
PARITY_MAC_SECONDS: total=1656.135 boot_T1=58.755 boot_T3=106.571 max_boot=106.571
XB10_BASE_TREE: node tools/qa/gfx/xb10_base_tree.mjs --sha d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --like . --out /Users/macstudio/hp-world-work/jobs-out/XB10PFR/base-tree

BASE: `d5d3464759205afd2d73020cf5d58c1bb8a2a3fa`. Cây sản phẩm/harness đo: cùng SHA BASE; không đổi mã product/harness. Nhánh: `mac/XB10PFR`. Final SHA (code/tests): `f01363b744adfa6acf7c78eb3e142d992287c9a0`. Commit báo cáo theo sau; HEAD cuối ghi trong `$OUT/final-state.json`.
S: `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`. Cache: `/Users/macstudio/hp-world-work/macq/asset-cache/9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e` (tạo mới); 2810 hard-link, 4 tệp có sẵn được giữ nguyên. Cache có 2.814 tệp, horizon full/lite 842/842. Provision 6.016 giây; base-tree thoát 0, 163 liên kết và 3.998 tệp mỗi phía (kể cả dependencies). Bằng chứng: `$OUT/staged-assets.json`, `provisioning-summary.json`, `base-tree/base-layout.json`.

OUT: `/Users/macstudio/hp-world-work/jobs-out/XB10PFR`. Native arm64 macOS, Chromium 157.0.8103.79, headless SwiftShader/CPU, không gpulock. T0 05:31:37 UTC; provisioning hoàn tất 05:32:33; parity bắt đầu 2026-11-17T05:35:03.041892+00:00 (đều trong hạn). Không fetch/cài đặt/push/deploy/release, không tác tử con. Không commit evidence/runtime asset.

## Boot và thời gian

Boot probe riêng: base/T1/gfx2=0, `enterSolo` đạt 58.221 s; 0 lỗi trang/console/HTTP. Sau provision, cùng parity init và route cellsink đi qua warmup thành công; đây là đối chứng asset-restored cho blocker thiếu payload trước đây. Không có căn cứ sửa harness. `boot-probe.json`, `boot-sampler.jsonl` giữ mẫu 30 giây.

| Phiên | Boot (s) | Đóng context | Lỗi trang / console / HTTP |
| --- | ---: | --- | --- |
| base / T1 / gfx2=0 | 56.681 | True | 0 / 0 / 0 |
| final / T1 / gfx2=0 / control | 46.643 | True | 0 / 0 / 0 |
| final / T1 / gfx2=0 | 58.755 | True | 0 / 0 / 0 |
| base / T3 / gfx2=0 | 99.890 | True | 0 / 0 / 0 |
| final / T3 / gfx2=0 / control | 106.571 | True | 0 / 0 / 0 |
| final / T3 / gfx2=0 | 98.992 | True | 0 / 0 / 0 |

Lệnh giữ `--flags gfx2=1` đúng spec; plan parity hiện có cố định `gfx2=0` cho cả base/control/final (`xb10_probe.mjs:27,512`), như sáu session thực tế. Không sửa plan/capture/comparison; `parity-plan-review.json` đối chiếu argv với plan và flags đã chạy.

Tổng wall parity (gồm đóng browser): 1656.135 s; peak load average 1/5/15 phút: 46.386 / 35.877 / 31.532. `boot_T1`/`boot_T3` và fixture ghi boot lớn nhất trong ba phiên của từng profile; `max_boot` là lớn nhất toàn lượt. Capture ghi riêng mỗi view dưới đây.

## A2 — toàn bộ 48 so sánh

Pixels là số pixel RGBA khác (base→final / control→final); mỗi ảnh 320×180. SHA-set ghi số chương trình và SHA-256 rút gọn của danh sách SHA đã sắp xếp; toàn bộ tập SHA và chẩn đoán nằm trong `parity/summary.json`, `parity/parity/comparison.json` và các `*-sources.json.gz`. Capture là giây base/control/final.

| Profile | View | Pixels BF / CF | SHA-set base / final | SHA bằng nhau | Self-control | Capture s B/C/F | Kết quả |
| --- | --- | ---: | --- | --- | --- | --- | --- |
| T1 | pano_001_h270 | 0 / 0 | 148 / f7af7718a866ecfa / 148 / f7af7718a866ecfa | True | True | 8.068/7.930/7.544 | PASS |
| T1 | pano_001_h090 | 0 / 0 | 150 / e4e84ffafecca2e2 / 150 / e4e84ffafecca2e2 | True | True | 8.941/8.434/8.376 | PASS |
| T1 | pano_007_h090 | 0 / 0 | 154 / a0a1747dabd0dec6 / 154 / a0a1747dabd0dec6 | True | True | 10.387/11.117/9.995 | PASS |
| T1 | pano_014_h180 | 0 / 0 | 155 / 4c983f0b3ab4f1db / 155 / 4c983f0b3ab4f1db | True | True | 6.637/8.178/6.829 | PASS |
| T1 | pano_021_h270 | 0 / 0 | 155 / 4c983f0b3ab4f1db / 155 / 4c983f0b3ab4f1db | True | True | 6.065/6.267/6.116 | PASS |
| T1 | pano_055_h000 | 0 / 0 | 154 / a0a1747dabd0dec6 / 154 / a0a1747dabd0dec6 | True | True | 6.234/5.913/6.044 | PASS |
| T1 | pano_062_h090 | 0 / 0 | 154 / a0a1747dabd0dec6 / 154 / a0a1747dabd0dec6 | True | True | 5.065/5.055/5.289 | PASS |
| T1 | pano_085_h180 | 0 / 0 | 154 / a0a1747dabd0dec6 / 154 / a0a1747dabd0dec6 | True | True | 5.048/5.163/4.792 | PASS |
| T1 | pano_089_h270 | 0 / 0 | 154 / a0a1747dabd0dec6 / 154 / a0a1747dabd0dec6 | True | True | 5.452/5.202/5.455 | PASS |
| T1 | pano_092_h000 | 0 / 0 | 155 / 4c983f0b3ab4f1db / 155 / 4c983f0b3ab4f1db | True | True | 6.830/7.209/6.657 | PASS |
| T1 | pano_102_h090 | 0 / 0 | 155 / 4c983f0b3ab4f1db / 155 / 4c983f0b3ab4f1db | True | True | 4.447/4.816/4.033 | PASS |
| T1 | pano_141_h000 | 0 / 0 | 154 / a0a1747dabd0dec6 / 154 / a0a1747dabd0dec6 | True | True | 7.049/7.534/6.970 | PASS |
| T1 | pano_150_h090 | 0 / 0 | 154 / a0a1747dabd0dec6 / 154 / a0a1747dabd0dec6 | True | True | 8.333/7.201/6.647 | PASS |
| T1 | pano_190_h180 | 0 / 0 | 155 / 4c983f0b3ab4f1db / 155 / 4c983f0b3ab4f1db | True | True | 5.883/6.277/5.433 | PASS |
| T1 | pano_457_h270 | 0 / 0 | 155 / 4c983f0b3ab4f1db / 155 / 4c983f0b3ab4f1db | True | True | 5.265/5.150/4.855 | PASS |
| T1 | pano_071_h180 | 0 / 0 | 154 / a0a1747dabd0dec6 / 154 / a0a1747dabd0dec6 | True | True | 5.783/4.987/4.911 | PASS |
| T1 | cam_spawn | 0 / 0 | 154 / a0a1747dabd0dec6 / 154 / a0a1747dabd0dec6 | True | True | 6.431/5.899/6.182 | PASS |
| T1 | cam_high_center | 0 / 1 | 154 / a0a1747dabd0dec6 / 154 / a0a1747dabd0dec6 | True | False | 7.352/7.596/7.642 | NONDETERMINISTIC-CONTROL |
| T1 | cam_high_lake | 0 / 0 | 155 / 4c983f0b3ab4f1db / 155 / 4c983f0b3ab4f1db | True | True | 6.351/6.135/6.014 | PASS |
| T1 | cam_street_low | 0 / 0 | 154 / a0a1747dabd0dec6 / 154 / a0a1747dabd0dec6 | True | True | 6.182/6.030/6.185 | PASS |
| T1 | game_1 | 0 / 0 | 154 / a0a1747dabd0dec6 / 154 / a0a1747dabd0dec6 | True | True | 7.012/6.912/6.750 | PASS |
| T1 | game_3 | 0 / 0 | 154 / a0a1747dabd0dec6 / 154 / a0a1747dabd0dec6 | True | True | 8.654/7.019/7.017 | PASS |
| T1 | game_6 | 0 / 0 | 154 / a0a1747dabd0dec6 / 154 / a0a1747dabd0dec6 | True | True | 6.260/6.082/6.867 | PASS |
| T1 | game_8 | 0 / 0 | 154 / a0a1747dabd0dec6 / 154 / a0a1747dabd0dec6 | True | True | 4.312/4.195/4.272 | PASS |
| T3 | pano_001_h270 | 0 / 0 | 181 / 700adde6f2f88571 / 181 / 700adde6f2f88571 | True | True | 13.037/13.989/12.126 | PASS |
| T3 | pano_001_h090 | 0 / 0 | 183 / 7d03e5f9a4f92045 / 183 / 7d03e5f9a4f92045 | True | True | 10.049/12.082/9.514 | PASS |
| T3 | pano_007_h090 | 0 / 0 | 191 / 4185f610851fdab9 / 191 / 4185f610851fdab9 | True | True | 15.628/16.186/15.426 | PASS |
| T3 | pano_014_h180 | 0 / 0 | 191 / 4185f610851fdab9 / 191 / 4185f610851fdab9 | True | True | 11.720/13.432/11.339 | PASS |
| T3 | pano_021_h270 | 0 / 0 | 191 / 4185f610851fdab9 / 191 / 4185f610851fdab9 | True | True | 9.167/9.445/8.440 | PASS |
| T3 | pano_055_h000 | 0 / 0 | 191 / 4185f610851fdab9 / 191 / 4185f610851fdab9 | True | True | 7.881/8.279/7.609 | PASS |
| T3 | pano_062_h090 | 0 / 0 | 190 / 8f6292850db69c1a / 190 / 8f6292850db69c1a | True | True | 6.677/6.919/7.526 | PASS |
| T3 | pano_085_h180 | 0 / 0 | 191 / 4185f610851fdab9 / 191 / 4185f610851fdab9 | True | True | 9.037/9.646/8.928 | PASS |
| T3 | pano_089_h270 | 0 / 0 | 191 / 4185f610851fdab9 / 191 / 4185f610851fdab9 | True | True | 8.713/9.482/8.940 | PASS |
| T3 | pano_092_h000 | 0 / 0 | 191 / 4185f610851fdab9 / 191 / 4185f610851fdab9 | True | True | 8.366/9.300/7.467 | PASS |
| T3 | pano_102_h090 | 0 / 0 | 191 / 4185f610851fdab9 / 191 / 4185f610851fdab9 | True | True | 6.851/7.419/6.640 | PASS |
| T3 | pano_141_h000 | 0 / 0 | 190 / 8f6292850db69c1a / 190 / 8f6292850db69c1a | True | True | 8.727/9.160/8.478 | PASS |
| T3 | pano_150_h090 | 0 / 0 | 191 / 4185f610851fdab9 / 191 / 4185f610851fdab9 | True | True | 10.435/11.400/9.562 | PASS |
| T3 | pano_190_h180 | 0 / 0 | 191 / 4185f610851fdab9 / 191 / 4185f610851fdab9 | True | True | 7.581/8.381/7.950 | PASS |
| T3 | pano_457_h270 | 0 / 0 | 191 / 4185f610851fdab9 / 191 / 4185f610851fdab9 | True | True | 6.265/6.597/6.688 | PASS |
| T3 | pano_071_h180 | 0 / 0 | 190 / 8f6292850db69c1a / 190 / 8f6292850db69c1a | True | True | 7.003/7.434/6.569 | PASS |
| T3 | cam_spawn | 0 / 0 | 191 / 4185f610851fdab9 / 191 / 4185f610851fdab9 | True | True | 7.946/9.201/7.308 | PASS |
| T3 | cam_high_center | 3 / 1 | 191 / 4185f610851fdab9 / 191 / 4185f610851fdab9 | True | False | 10.082/10.095/9.503 | NONDETERMINISTIC-CONTROL |
| T3 | cam_high_lake | 0 / 0 | 191 / 4185f610851fdab9 / 191 / 4185f610851fdab9 | True | True | 7.229/8.289/7.351 | PASS |
| T3 | cam_street_low | 0 / 0 | 191 / 4185f610851fdab9 / 191 / 4185f610851fdab9 | True | True | 8.121/8.452/8.542 | PASS |
| T3 | game_1 | 0 / 0 | 190 / 8f6292850db69c1a / 190 / 8f6292850db69c1a | True | True | 9.764/9.997/8.743 | PASS |
| T3 | game_3 | 0 / 0 | 190 / 8f6292850db69c1a / 190 / 8f6292850db69c1a | True | True | 7.813/9.246/8.265 | PASS |
| T3 | game_6 | 0 / 0 | 191 / 097652d913f34ea3 / 191 / 097652d913f34ea3 | True | True | 7.547/8.401/7.374 | PASS |
| T3 | game_8 | 0 / 0 | 191 / 097652d913f34ea3 / 191 / 097652d913f34ea3 | True | True | 4.966/6.446/4.639 | PASS |

A2: FAIL A2 views=48/48 exact=47/48 programSets=True selfControl=False; T1/cam_high_center bf=0 cf=1 (NONDETERMINISTIC-CONTROL); T3/cam_high_center bf=3 cf=1 (NONDETERMINISTIC-CONTROL). Self-control: `False`; deterministicPass: `True` là metric bổ sung có logic bỏ qua NONDETERMINISTIC-CONTROL trong harness hiện có; không dùng metric đó để nghiệm thu XB10PFR. Nghiệm thu dùng strict `parity.pass=false` với đủ 48 view. Không loại trừ/chuẩn hóa/rebaseline. Chứng chỉ fixture được trích trực tiếp từ kết quả lượt này, không có đường dẫn host hay tên người dùng.

46/48 cặp đạt đồng thời exact base/final và self-control; tập SHA nguồn chương trình khớp ở đủ 48 cặp. Hai view lỗi vẫn được giữ trong mẫu số nghiệm thu.

## Chẩn đoán và nguyên nhân còn mở

Không còn blocker thiếu runtime: builder và sáu boot đã đi qua. Nguồn cụ thể gây pixel không ổn định chưa được xác định; không có bằng chứng để sửa harness trong phạm vi này. Owner: XB10a/GBFXa. `nondeterministic-diagnostics.json` giữ PNG paths, SHA RGBA, settle/atlas snapshots và từng pixel khác.

- `T1/cam_high_center`: NONDETERMINISTIC-CONTROL; base/final 0 pixel khác, control/final 1 pixel khác; program sets {'baseVsFinal': True, 'controlVsFinal': True}, settled {'base': True, 'control': True, 'final': True}, atlas RGBA hashes equal=True.
  Pixel (110, 3): base [182, 154, 122, 255], control [99, 108, 70, 255], final [182, 154, 122, 255]. PNG trong `parity/parity/failures/`.
- `T3/cam_high_center`: NONDETERMINISTIC-CONTROL; base/final 3 pixel khác, control/final 1 pixel khác; program sets {'baseVsFinal': True, 'controlVsFinal': True}, settled {'base': True, 'control': True, 'final': True}, atlas RGBA hashes equal=True.
  Pixel (109, 3): base [105, 145, 115, 255], control [109, 146, 119, 255], final [109, 146, 119, 255]. PNG trong `parity/parity/failures/`.
  Pixel (133, 3): base [109, 146, 117, 255], control [132, 153, 141, 255], final [132, 153, 141, 255]. PNG trong `parity/parity/failures/`.
  Pixel (135, 3): base [106, 145, 116, 255], control [106, 145, 116, 255], final [131, 152, 141, 255]. PNG trong `parity/parity/failures/`.

## A1 / A3 / selector

Failing-first: cùng byte test mới trên detached BASE, cả plain và preload, 0 pass / 2 fail với `AssertionError: XB10PF parity cert missing`; chỉ bắt ENOENT của chính fixture. Bằng chứng `cert-detached-base-plain.log`, `cert-detached-base-preload.log`. Final: 16 pass / 0 fail ở cả plain và preload, gồm hai ca chứng chỉ; `a1-final-plain.log`, `a1-final-preload.log`. Chứng chỉ mô tả đúng kết quả thực, không nâng FAIL thành PASS. Selector: `TEST_SELECT pass=1701 fail=18 files=153 ms=2435185 skip=20` (`selector-run.log`); kế hoạch `selector-plan.log`.

| Tệp A3 bắt buộc | BASE | Final |
| --- | --- | --- |
| tests/gfx_xb10a_probe.test.mjs | PASS | PASS |
| tests/gfx_xb10a_control.test.mjs | PASS | PASS |
| tests/gfx_xb10a_perf.test.mjs | PASS | PASS |
| tests/gfx_xb10a_residual.test.mjs | PASS | PASS |
| tests/gfx_xb10a_followup.test.mjs | PASS | PASS |
| tests/gfx_xb10a_bundle.test.mjs | PASS | PASS |
| tests/gfx_xb10ardy_street.test.mjs | PASS | PASS |
| tests/gfx_xb10b_p3_barrier.test.mjs | PASS | PASS |
| tests/gfx_gbfxa_late.test.mjs | PASS | PASS |
| tests/gfx_golden_tools.test.mjs | PASS | PASS |
| tests/gfx_perf_gate.test.mjs | PASS | PASS |
| tests/gfx_gbfxc_rng.test.mjs | PASS | PASS |
| tests/gfx_xb7_qa.test.mjs | PASS | PASS |
| tests/gfx_xb5bpln_contract.test.mjs | PASS | PASS |
| tests/fix2fu_programs.test.mjs | PASS | PASS |
| tests/e10_hermetic_census.test.mjs | PASS | PASS |
| tests/nx225_hermetic_census.test.mjs | PASS | PASS |
| tests/tools/script_hygiene.test.mjs | PASS | PASS |

A3 ghép cặp: 251 pass / 0 fail / 0 skip ở cả hai cây, `--test-concurrency=1` tránh đụng cổng fixture. Không chạy full suite. Census cuối sau khi stage test/fixture: PASS (`census-final.log`), gồm E10, NX225 và script_hygiene.

## Phân loại selector theo đúng tên

`TEST_SELECT_DARWIN_SKIP` là base/env theo host rule; danh sách nguyên văn nằm trong selector-run.log. Không chạy full suite.

Đối chiếu đủ 18 tên red: 18 base/env, 0 mới/chưa giải quyết; không có tên chưa phân loại. selector-names.json giữ phép đối chiếu với tổng fail của footer.
- base/env: `ENTRY1OR manifest changes only authentication keys and lists exact full phrases with measured bounds`; tệp `tests/entry1_release.test.mjs`; replay BASE: `selector-base-entry1.log` — base: cùng assertion include; manifest đã thêm content/shuttle/copy.json và content/match4v4/*.json, oracle cũ chưa trừ hai include.
- base/env: `NX188 native process evidence includes ownership, RSS and explicit memory availability`; tệp `tests/net/nx77_traffic_fixture_isolation.test.mjs`; replay BASE: `selector-base-nx188-correct.log` — base/env: cùng assertion cleanup.owned.length >= 3 tại dòng 108; snapshot ps của probe ngắn không giữ đủ ba tiến trình.
- base/env: `g5b`; tệp `tests/nx20_hermetic_inputs.test.mjs`; replay BASE: `selector-base-nx20.log` — base/env arm64: cùng G5b deepEqual, -0.7253087079993067 so với -0.7253087079993069; thuộc parent NX20 defaults consume originals.
- base/env: `NX20 defaults consume originals and reject missing/corrupt/version/override inputs in both strict modes`; tệp `tests/nx20_hermetic_inputs.test.mjs`; replay BASE: `selector-base-nx20.log` — base/env: parent fail do g5b nêu trên; BASE cùng 5 pass / 2 fail (child và parent).
- base/env: `NX86 actual original consumer passes inside a three-slot outer environment`; tệp `tests/nx86_mackit_negative_fixture.test.mjs`; replay BASE: `selector-base-nx86.log` — base/env macOS: cùng AttributeError dlsym(RTLD_DEFAULT, prctl): symbol not found trong supervisor Linux.
- base/env: `NX86 supervisor reaps detached descendants and removes owned fixtures on failure`; tệp `tests/nx86_mackit_negative_fixture.test.mjs`; replay BASE: `selector-base-nx86.log` — base/env macOS: cùng AttributeError dlsym(RTLD_DEFAULT, prctl): symbol not found trong supervisor Linux.
- base/env: `NX86 supervisor reaps detached descendants and removes owned fixtures on abort`; tệp `tests/nx86_mackit_negative_fixture.test.mjs`; replay BASE: `selector-base-nx86.log` — base/env macOS: cùng AttributeError dlsym(RTLD_DEFAULT, prctl): symbol not found trong supervisor Linux.
- base/env: `NX86 supervisor reaps detached descendants and removes owned fixtures on deadline`; tệp `tests/nx86_mackit_negative_fixture.test.mjs`; replay BASE: `selector-base-nx86.log` — base/env macOS: cùng AttributeError dlsym(RTLD_DEFAULT, prctl): symbol not found trong supervisor Linux.
- base/env: `I1e smoke timeout cleans a real detached grandchild before returning`; tệp `tests/v2/i1e_activation.test.mjs`; replay BASE: `selector-base-i1e-preload.log` — base/env macOS: cùng ENOENT scandir /proc; cả BASE/final cần dọn fixture con của chính lượt chạy sau assertion; owned-i1e-processes.json và owned-i1e-cleanup.json xác minh PID ancestry/cwd, không còn fixture PID.
- base/env: `NX07 migration scope: migration 220 target accepts current catch-up`; tệp `tests/v2/nx07_migration_scope.test.mjs`; replay BASE: `selector-base-nx07.log` — base/env: identical NX75 supervisor requires Linux /proc + prctl; unsupported platform: darwin.
- base/env: `NX07 migration scope: G9r migration 240 target accepts current catch-up`; tệp `tests/v2/nx07_migration_scope.test.mjs`; replay BASE: `selector-base-nx07.log` — base/env: identical NX75 supervisor requires Linux /proc + prctl; unsupported platform: darwin.
- base/env: `NX75 lifetime: actual NX07 target cancellation drains startup before the next target`; tệp `tests/v2/nx75_migration_fixture_lifetime.test.mjs`; replay BASE: `selector-base-nx75.log` — base/env: identical assertion real migration 220 startup must be held after 35 s; Linux supervisor cannot start on Darwin.
- base/env: `NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts`; tệp `tests/v2/nx75_migration_fixture_lifetime.test.mjs`; replay BASE: `selector-base-nx75.log` — base/env: identical NX75 requires Linux /proc + prctl; unsupported platform: darwin.
- base/env: `NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection`; tệp `tests/v2/nx75_migration_fixture_lifetime.test.mjs`; replay BASE: `selector-base-nx75.log` — base/env: identical NX75 requires Linux /proc + prctl; unsupported platform: darwin.
- base/env: `NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal`; tệp `tests/v2/nx75_migration_fixture_lifetime.test.mjs`; replay BASE: `selector-base-nx75.log` — base/env: identical NX75 requires Linux /proc + prctl; unsupported platform: darwin.
- base/env: `kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD`; tệp `tests/pages/build_pages.test.mjs`; replay BASE: `selector-base-pages-head.log` — base: identical assets/art/cde/D_portrait_man_ga.webp size assertion 10650 !== 42648; unchanged asset and oracle.
- base/env: `F2: HPW_TEST_SLOTS=1 ⇒ waiter overflow sau wait max; holder SIGKILL ⇒ waiter lấy được trong < 5 s`; tệp `tests/tools/tsport_test_select.test.mjs`; replay BASE: `selector-base-tsport-f2.log` — base/env: cùng assertion dòng 154; log thực có job=XB10PFR, oracle yêu cầu job=-. BASE và final đều chạy trong cây job có mã nhận diện.
- base/env: `F2: hai lượt giữ cùng lúc tuần tự hoá; override chỉnh nóng N; 1 suất dành cho găng`; tệp `tests/tools/tsport_test_select.test.mjs`; replay BASE: `selector-base-tsport-f2.log` — base/env: cùng TypeError Cannot read properties of null (reading slot) tại dòng 171 sau waiter overflow 1/2; BASE và final đều trả null cho lease c.

SELECTOR_FULL_SKIPPED: tests/fixtures/gfx_xb10pf/parity_cert.json được 79 test dùng (> 40). Giữ đủ 84 affected tests trước FULL, cộng A3 thành union 98 tệp; runner closure chọn 153/1991 tệp, full=no. Dùng --base BASE --files-from OUT/affected-tests.txt --run; chứng minh từng changed file trong affected-tests.json. Timeout 5400 s cho mọi lệnh selector theo host rule tối thiểu 90 phút, thay bound 180/2400 s trong spec. Hai path primer yêu cầu có cùng SHA-256.

Regression browser: E9 real-font atlas đã chạy thực tế headless và PASS; các nhánh GPU opt-in của test khác giữ theo harness sẵn có. Không dùng kết quả regression thay A2 SwiftShader. Bằng chứng rà harness: selected-browser-review.log.

I1e trên BASE và final đều lỗi /proc rồi giữ fixture interval. Đã dọn sáu PID fixture của chính job sau khi kiểm lại ancestry đến launcher đã tạo, birth/command identity và cwd trước từng SIGTERM; không còn PID fixture. owned-i1e-processes.json, owned-i1e-cleanup.json và host-cleanup-notes.md ghi đầy đủ. Lượt NX188 chọn nhầm tệp không được dùng làm đối chứng; chỉ lượt selector-base-nx188-correct xác nhận tên ca.

## A4 / phạm vi

PASS: `a4-scope.json` ghi đúng năm tệp WRITE_SET, trừ chính xác 2.810 runtime đã stage cục bộ; không có runtime asset trong index. `git diff --stat BASE` và `git diff --check BASE` đạt; lịch sử XB10PF (ngoài ba machine line và section thêm mới) cùng STATUS cuối giữ nguyên byte. KNOWLEDGE append bốn dòng. ESM syntax của test đổi đạt. Brand CLI thoát 0, 0 hit / 0 stale; added-line scan 0 hit. Fixture 264 byte, không có đường dẫn host hoặc tên người dùng. Bằng chứng `a4-final.log`, `brand-cli.log`.

## Ngoài WRITE_SET (cần thiết)

Không có.

## Incidental

Không có.

## Test oracles updated

Không có.

## Lệnh và bằng chứng

Mọi lệnh dài có timeout; `commands.jsonl` và từng `*.command.json` ghi argv, cwd, bound, exit, wall và peak load. Các lệnh đọc/kiểm tra ngắn không sửa dữ liệu. Bảng dưới ghi các gate đã chạy; cập nhật gate cuối trước chốt báo cáo.

| Gate | Bound s | Exit | Wall s | Lệnh / log trong OUT |
| --- | ---: | ---: | ---: | --- |
| provisioning | 900 | 0 | 6.096 | `python3 /Users/macstudio/hp-world-work/jobs-out/XB10PFR/provision.py`; `provisioning.log` |
| cert-base-plain | 120 | 1 | 0.138 | `node --test tests/gfx_xb10pf_cert.test.mjs`; `cert-base-plain.log` |
| cert-base-preload | 120 | 1 | 0.149 | `node --import ./tests/net/register.mjs --test tests/gfx_xb10pf_cert.test.mjs`; `cert-base-preload.log` |
| base-tree | 300 | 0 | 10.467 | `node tools/qa/gfx/xb10_base_tree.mjs --sha d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --like . --out /Users/macstudio/hp-world-work/jobs-out/XB10PFR/base-tree`; `base-tree.log` |
| base-regression-create | 180 | 0 | 2.405 | `git worktree add --detach /Users/macstudio/hp-world-work/jobs-out/XB10PFR/base-regression d5d3464759205afd2d73020cf5d58c1bb8a2a3fa`; `base-regression-create.log` |
| cert-detached-base-plain | 120 | 1 | 0.151 | `node --test tests/gfx_xb10pf_cert.test.mjs`; `cert-detached-base-plain.log` |
| cert-detached-base-preload | 120 | 1 | 0.154 | `node --import ./tests/net/register.mjs --test tests/gfx_xb10pf_cert.test.mjs`; `cert-detached-base-preload.log` |
| a3-base | 1200 | 0 | 27.282 | `zsh -c set -o pipefail; node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10a_*.test.mjs tests/gfx_xb10ardy_street.test.mjs tests/gfx_xb10b_p3_barrier.test.mjs tests/gfx_gbfxa_late.test.mjs tests/gfx_golden_tools.test.mjs tests/gfx_perf_gate.test.mjs tests/gfx_gbfxc_rng.test.mjs tests/gfx_xb7_qa.test.mjs tests/gfx_xb5bpln_contract.test.mjs tests/fix2fu_programs.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/tools/script_hygiene.test.mjs`; `a3-base.log` |
| boot-probe | 900 | 0 | 69.987 | `node /Users/macstudio/hp-world-work/jobs-out/XB10PFR/boot-probe.mjs`; `boot-probe.log` |
| a3-final | 1200 | 0 | 25.689 | `zsh -c set -o pipefail; node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10a_*.test.mjs tests/gfx_xb10ardy_street.test.mjs tests/gfx_xb10b_p3_barrier.test.mjs tests/gfx_gbfxa_late.test.mjs tests/gfx_golden_tools.test.mjs tests/gfx_perf_gate.test.mjs tests/gfx_gbfxc_rng.test.mjs tests/gfx_xb7_qa.test.mjs tests/gfx_xb5bpln_contract.test.mjs tests/fix2fu_programs.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/tools/script_hygiene.test.mjs`; `a3-final.log` |
| brand-cli | 180 | 0 | 20.001 | `node tools/ci_brand_grep.mjs`; `brand-cli.log` |
| diagnostics-t1 | 120 | 0 | 0.107 | `node /Users/macstudio/hp-world-work/jobs-out/XB10PFR/diagnose.mjs`; `diagnostics-t1.log` |
| environment | 30 | 0 | 0.061 | `node --input-type=module -e import os from "node:os"; console.log(JSON.stringify({platform:process.platform,arch:process.arch,node:process.version,osRelease:os.release(),cpus:os.cpus().length}));`; `environment.log` |
| parity | 2700 | 1 | 1656.135 | `node tools/qa/gfx/xb10_probe.mjs --mode parity --base /Users/macstudio/hp-world-work/jobs-out/XB10PFR/base-tree --final . --profiles T3,T1 --flags gfx2=1 --out /Users/macstudio/hp-world-work/jobs-out/XB10PFR/parity`; `parity.log` |
| make-report | 120 | 0 | 0.151 | `python3 /Users/macstudio/hp-world-work/jobs-out/XB10PFR/make-report.py`; `make-report.log` |
| diagnostics-final | 120 | 0 | 0.168 | `node /Users/macstudio/hp-world-work/jobs-out/XB10PFR/diagnose.mjs`; `diagnostics-final.log` |
| selector-plan | 5400 | 0 | 1.934 | `node /Users/macstudio/hp-world-work/macq/jobs/XB10PFR/incoming/inputs/box-attach/primer/test_select.mjs --base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --json --no-cache`; `selector-plan.log` |
| a1-final-preload | 600 | 0 | 1.919 | `zsh -c set -o pipefail; node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10pf_*.test.mjs`; `a1-final-preload.log` |
| a1-final-plain | 600 | 0 | 1.812 | `zsh -c set -o pipefail; node --test --test-concurrency=1 tests/gfx_xb10pf_*.test.mjs`; `a1-final-plain.log` |
| a4-final | 120 | 0 | 0.345 | `node /Users/macstudio/hp-world-work/jobs-out/XB10PFR/a4-check.mjs`; `a4-final.log` |
| census-final | 600 | 0 | 3.500 | `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/tools/script_hygiene.test.mjs`; `census-final.log` |
| affected-tests | 5400 | 0 | 1.834 | `node /Users/macstudio/hp-world-work/jobs-out/XB10PFR/affected-tests.mjs`; `affected-tests.log` |
| selector-affected-plan | 5400 | 0 | 1.794 | `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --files-from /Users/macstudio/hp-world-work/jobs-out/XB10PFR/affected-tests.txt --json --no-cache`; `selector-affected-plan.log` |
| commit-cert | 180 | 0 | 0.127 | `git commit -m Ghi chứng chỉ self-parity Mac: đủ asset, còn lệch pixel đối chứng -m Co-Authored-By: gpt-6.1-sol <noreply@openai.com>`; `commit-cert.log` |
| selector-base-entry1 | 300 | 1 | 0.192 | `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern ^ENTRY1OR manifest changes only authentication keys and lists exact full phrases with measured bounds$ tests/entry1_release.test.mjs`; `selector-base-entry1.log` |
| selector-base-nx188 | 300 | 0 | 0.107 | `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern ^NX188 native process evidence includes ownership, RSS and explicit memory availability$ tests/repo_hygiene_evidence.test.mjs`; `selector-base-nx188.log` |
| selector-base-nx188-correct | 300 | 1 | 0.349 | `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern ^NX188 native process evidence includes ownership, RSS and explicit memory availability$ tests/net/nx77_traffic_fixture_isolation.test.mjs`; `selector-base-nx188-correct.log` |
| selector-base-nx20 | 600 | 1 | 9.164 | `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern NX20 defaults consume originals tests/nx20_hermetic_inputs.test.mjs`; `selector-base-nx20.log` |
| selector-base-nx86 | 600 | 1 | 0.258 | `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern ^NX86 (actual original\|supervisor reaps) tests/nx86_mackit_negative_fixture.test.mjs`; `selector-base-nx86.log` |
| selector-base-i1e | 300 | 1 | 192.663 | `node --test --test-concurrency=1 --test-name-pattern ^I1e smoke timeout cleans a real detached grandchild before returning$ tests/v2/i1e_activation.test.mjs`; `selector-base-i1e.log` |
| selector-base-i1e-preload | 300 | 1 | 170.969 | `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern ^I1e smoke timeout cleans a real detached grandchild before returning$ tests/v2/i1e_activation.test.mjs`; `selector-base-i1e-preload.log` |
| selector-base-nx07 | 300 | 1 | 0.181 | `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern ^NX07 migration scope: (migration 220\|G9r migration 240) tests/v2/nx07_migration_scope.test.mjs`; `selector-base-nx07.log` |
| selector-base-nx75 | 300 | 1 | 36.185 | `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern ^NX75 lifetime: tests/v2/nx75_migration_fixture_lifetime.test.mjs`; `selector-base-nx75.log` |
| selector-base-pages-head | 600 | 1 | 62.082 | `node --test --test-concurrency=1 --test-name-pattern ^k.*version[.]json = HEAD$ tests/pages/build_pages.test.mjs`; `selector-base-pages-head.log` |
| selector-base-tsport-f2 | 300 | 1 | 1.421 | `node --test --test-concurrency=1 --test-name-pattern ^F2: (HPW_TEST_SLOTS=1\|hai lượt giữ cùng lúc) tests/tools/tsport_test_select.test.mjs`; `selector-base-tsport-f2.log` |
| selector-run | 5400 | 1 | 3016.537 | `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --files-from /Users/macstudio/hp-world-work/jobs-out/XB10PFR/affected-tests.txt --run --no-cache --concurrency 1`; `selector-run.log` |

## Kết luận và tự duyệt

A1, A3 và A4 đạt; A2 không đạt vì self-control không exact ở các view liệt kê trên. Xem `$OUT/self_review.md` để đối chiếu từng yêu cầu với lệnh và bằng chứng. Chỉ cần một lỗi bắt buộc còn mở là không được GO.

STATUS: NO-GO: A2 views=48/48 exact=47/48 programSets=True selfControl=False; T1/cam_high_center bf=0 cf=1 (NONDETERMINISTIC-CONTROL); T3/cam_high_center bf=3 cf=1 (NONDETERMINISTIC-CONTROL); owner XB10a/GBFXa
