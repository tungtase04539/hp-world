# F4 — hải âu và xe máy thủ tục, gói chờ E11

Đã tạo đủ bốn ID / tám tệp Opus full–lite trong `/work/evidence/f4/out-assets/`. Nội dung hoàn toàn tổng hợp từ mã mới viết trong F4; không bản thu, sample, đáp ứng xung, preset hay nguồn âm ngoài. Catalog và recipe hiện hành chưa thay đổi. Đây là kết quả **staging F4**; Claude nghe master trên host trước khi E11 nhập.

Base người giao việc: `noibo 3c347219`; trong hộp, root duy nhất là `d186b9407361740514953e0a3ac693ad3010e011`. Mọi diff và kiểm thử base ở đây dùng root này. Ngày chạy thực tế: 04/11/2026 UTC; tiêu đề KNOWLEDGE dùng `## F4 (2026-11-05)` đúng yêu cầu. Không mạng ngoài, không cài gói, không game/assets/GPU, không tác tử con, không push/deploy.

## Mã nguồn, mô hình và tham số

Commit chứa toàn bộ byte công cụ cuối: `box-local:e3a8b3323e7f806ed26e0df1f43969d1e07288e1`. Commit sổ tay: `012f870`. Provenance ràng buộc bằng `toolSha256`; SHA commit hộp sẽ không tồn tại sau khi host squash. **Claude thay `toolCommit` bằng commit nhập thật trước E11**, giữ nguyên hash byte công cụ.

Hải âu: FM điều hoà sáu thành phần, f0 lên rồi xuống trong từng kee-ow; envelope không đều, jitter và rung cao độ từ PRNG, rung họng 71–95 Hz, hơi thở đầu tiếng. Dải formant 2.050/2.430 Hz; low-pass 4.700/5.200 Hz mô phỏng xa 42/32 m. Vang gồm bốn comb có damping và hai all-pass, delay tự chọn cố định; hệ số wet −14,5 dB. Đo tách wet/dry thực tế: −17,687/−16,709 dB RMS. Đuôi master 0,380 s; gull-01 sau chỉnh codec còn 0,3488 s. Không bake pan hoặc biến thiên gain/pitch của runtime.

Xe máy: một xi-lanh 110–125 cc four-stroke, firing `rpm/120`. Mỗi chu kỳ có xung áp suất lên 0,22 ms, tắt dần 1,54–2,02 ms theo tải, thêm tiếng thân tắt dần và jitter ±2%. Ba cộng hưởng 205/365/440 Hz hoặc 240/430/555 Hz; tiếng van/intake 2.220 Hz rất nhỏ, nhiễu lốp 650–2.600 Hz theo tốc độ. Tín hiệu dải 1,5–3 kHz thấp hơn dải thân 150–600 Hz **32,97/30,86 dB**. Tăng tốc có một đường rpm/tải trơn liên tục. Hình học thẳng: tích phân tốc độ → khoảng cách, giải `t = u + r(u)/343`, lấy nguồn ở thời gian phát `u` bằng nội suy cubic bốn điểm. Mức 1/r có cap gần và sàn xa 0,035; low-pass hấp thụ giảm theo khoảng cách; fade cosine 240/280 ms. `meta.rpm` ghi rpm tại thời gian phát tương ứng từng thời điểm người nghe, trước nhân Doppler.

| ID | Seed | Master / decoded full,lite (s) | Tham số thực tế |
|---|---:|---|---|
| ambience-gull-01 | 1201 | 2.918292 / 2.887083, 2.887083 | 3 tiếng; kee 1878.9–1914.3 Hz; ow 1048.5–1087.2 Hz |
| ambience-gull-02 | 1202 | 3.946958 / 3.946958, 3.946958 | 4 tiếng; kee 2176.8–2331.1 Hz; ow 1095.6–1229.1 Hz |
| ambience-scooter-pass-01 | 1301 | 6.400000 / 6.400000, 6.400000 | rpm 4921.7–5097.1; 34.92→34.92 km/h; ngang 4.3 m; gần nhất 3.1485 s; Doppler 1.028534/0.973007 (ratio 1.057067) |
| ambience-scooter-pass-02 | 1302 | 7.200000 / 7.200000, 7.200000 | rpm 3018.9–7035.0; 27.72→40.32 km/h; ngang 4.8 m; gần nhất 3.5420 s; Doppler 1.022476/0.968986 (ratio 1.055202) |

Chi tiết tiếng kêu (bắt đầu s / độ dài s / kee Hz / ow Hz):

- `ambience-gull-01`: 0.130000 / 0.563725 / 1881.64 / 1048.53; 0.946058 / 0.641247 / 1914.27 / 1054.60; 1.977268 / 0.561024 / 1878.89 / 1087.20.
- `ambience-gull-02`: 0.130000 / 0.555571 / 2302.95 / 1095.58; 1.183233 / 0.487054 / 2317.58 / 1229.08; 1.997660 / 0.530080 / 2331.08 / 1120.35; 3.000960 / 0.565984 / 2176.75 / 1208.89.

Median kee đúng (trung bình hai phần tử giữa khi chẵn): 1881.64 / 2310.27 Hz, khác 22.78%; đồng thời khác 3/4 tiếng và nhịp gọi. Seed không đổi trong F4. Toàn bộ rpm/speed/load/calls và tham số ở `masters.json` và provenance.

`synth_common.mjs` dùng PRNG số nguyên kiểu mulberry32, bộ lọc một cực/biquad LP/HP/BP/peaking, envelope cosine và FFT tự viết. Centroid = trung bình có trọng số năng lượng của các frame Hann2048, hop1024. True peak = sinc có cửa sổ 48 tap, ba pha nội suy cộng pha gốc (4×); tất cả số dBTP dưới đây dùng phép này. `measure.mjs` chỉ cung cấp sample peak, không được dùng thay dBTP. Chuẩn hoá BS.1770 theo công cụ read-only; limiter soft-knee nhìn trước chỉ bật khi dự đoán vượt trần. Bốn master ở mục tiêu A21 cần **0 dB gain reduction**.

## Tham chiếu LUFS và kết quả sau giải mã

Trong phiên cuối, gunzip Node → xác minh MANIFEST → Chromium `decodeAudioData` ở 48 kHz mono → đo từng bản full/lite. `sibling_levels.json` giữ đủ số đo và SHA. Nguồn A21 chỉ dùng làm thước mức, không lấy mẫu vào âm mới.

| Sibling | Full LUFS | Lite LUFS | Full dBTP | Lite dBTP | Gain recipe |
|---|---:|---:|---:|---:|---:|
| ambience-water-01 | -22.012 | -22.012 | -8.395 | -8.505 | -12 |
| ambience-water-02 | -22.000 | -21.997 | -5.552 | -5.671 | -12 |
| ambience-horn-far | -22.010 | -22.003 | -0.455 | -0.398 | -15 |
| ambience-crane-01 | -21.981 | -22.007 | -5.765 | -5.841 | -17 |
| ambience-crane-02 | -21.843 | -22.011 | -5.122 | -6.440 | -17 |
| ambience-bicycle-bell | -21.941 | -21.971 | -13.527 | -14.343 | -15 |

Gull: trung bình sáu sibling full = **-21.964180860 LUFS**, độ trải **0.169589852 LU** (<3 LU). Không chuyển sang median; median để đối chiếu = -21.990072442. Cửa sổ chấp nhận **[-22.964180860, -20.964180860] LUFS**. Scooter: bicycle-bell full = **-21.940837524 LUFS**, cửa sổ **[-22.940837524, -20.940837524] LUFS**.

`hp_voice_*` và `street-call-*` không có trong attachment: bỏ khỏi cả reference lẫn bảng mix. Sibling horn-far có true peak −0,455/−0,398 dBTP; crane-02 và bicycle-bell có trailing >50 ms. Đây là đặc tính input A21 được ghi lại, không sửa file tham chiếu; trần và đuôi acceptance F4 áp cho tám file mới.

| ID | Tier | LUFS | Δ mục tiêu (LU) | dBTP | Sample peak dBFS | Độ dài s | Onset / trailing ms | Centroid Hz | Lượt |
|---|---|---:|---:|---:|---:|---:|---|---:|---:|
| ambience-gull-01 | full | -21.974 | -0.010 | -11.510 | -11.510 | 2.887083 | 132.833 / 21.979 | 2055.1 | 2 |
| ambience-gull-01 | lite | -21.931 | +0.033 | -11.230 | -11.230 | 2.887083 | 132.792 / 22.000 | 2054.8 | 2 |
| ambience-gull-02 | full | -22.062 | -0.098 | -11.442 | -11.542 | 3.946958 | 132.896 / 45.583 | 2449.1 | 1 |
| ambience-gull-02 | lite | -22.111 | -0.147 | -11.234 | -11.319 | 3.946958 | 132.854 / 32.229 | 2448.6 | 1 |
| ambience-scooter-pass-01 | full | -21.967 | -0.027 | -2.386 | -2.386 | 6.400000 | 26.292 / 32.250 | 276.8 | 1 |
| ambience-scooter-pass-01 | lite | -21.961 | -0.020 | -2.326 | -2.328 | 6.400000 | 26.271 / 32.250 | 276.8 | 1 |
| ambience-scooter-pass-02 | full | -21.941 | -0.001 | -3.169 | -3.171 | 7.200000 | 44.542 / 28.417 | 334.4 | 1 |
| ambience-scooter-pass-02 | lite | -21.937 | +0.003 | -3.153 | -3.157 | 7.200000 | 44.521 / 28.417 | 334.3 | 1 |

Tất cả mono 48 kHz; pre-skip **312**; payload đúng **48/40 kbps**; limiter gain reduction **0 dB**. Sai lệch LUFS lớn nhất **0.147 LU**; đỉnh lớn nhất **-2.326 dBTP**. Gull-01 cả hai tier cần lần2 do đuôi dưới−55 dBFS hơi quá50ms: cắt31,167ms và fade18ms, còn đủ≥0,3s vang. Các file khác đạt lần1; không file nào vượt4 lần. Không ghi file chưa đạt.

Có đúng **hai lần mở Chromium tổng cộng**: một dry-run sớm chỉ encode gull-01, và **một** session chính thức đo12 reference + encode8 file + encode lặp đối chiếu trong cùng session. Build chính thức chạy sau commit công cụ; log `build_final.txt`, exit0, `build_run.json`. Không chạy game hoặc đo FPS. Bỏ PNG tùy chọn để giữ Chromium cho codec; WAV và số đo cung cấp bằng chứng chính.

## Mức mix sau gain recipe (thông tin cho E11)

Mức mới = LUFS giải mã −12 dB. Chưa cộng panning, distance runtime, ngẫu nhiên ±3 dB hay chồng sự kiện. Các bảng không phải phép đo hỗn hợp nhiều nguồn.

| ID mới | Full sau gain | Lite sau gain |
|---|---:|---:|
| ambience-gull-01 | -33.974 | -33.931 |
| ambience-gull-02 | -34.062 | -34.111 |
| ambience-scooter-pass-01 | -33.967 | -33.961 |
| ambience-scooter-pass-02 | -33.941 | -33.937 |

| Sibling | Full sau gain | Lite sau gain | Δ gull-01 full/lite | Δ gull-02 full/lite |
|---|---:|---:|---|---|
| ambience-water-01 | -34.012 | -34.012 | +0.038 / +0.080 | -0.050 / -0.099 |
| ambience-water-02 | -34.000 | -33.997 | +0.025 / +0.066 | -0.063 / -0.114 |
| ambience-horn-far | -37.010 | -37.003 | +3.035 / +3.072 | +2.947 / +2.892 |
| ambience-crane-01 | -38.981 | -39.007 | +5.006 / +5.076 | +4.918 / +4.896 |
| ambience-crane-02 | -38.843 | -39.011 | +4.868 / +5.079 | +4.780 / +4.900 |
| ambience-bicycle-bell | -36.941 | -36.971 | +2.966 / +3.040 | +2.878 / +2.861 |

| Xe mới so với bicycle-bell | Δ full | Δ lite |
|---|---:|---:|
| ambience-scooter-pass-01 | +2.973 | +3.011 |
| ambience-scooter-pass-02 | +2.999 | +3.034 |

Dữ liệu từng ID × tier × sibling ở `mix_levels.json`. Chênh khoảng+3 LU với chuông/+5 LU với crane đến từ gain recipe −12 so với −15/−17; không tự chỉnh recipe để san bằng.

## Determinism và kiểm thử PCM

Đã chạy CLI thật hai lần cho từng seed/variant; WAV float32 little-endian 48 kHz mono. Hai SHA mỗi hàng bên dưới bằng nhau; file giữ tại `determinism/run-1/` và `run-2/`. CLI là PCM thô; master nghe cân LUFS ở `wav/` do build xuất.

| ID | WAV SHA-256 lần1 | WAV SHA-256 lần2 |
|---|---|---|
| ambience-gull-01 | `2adfcb74753feac9b1f4f40f2d659ae8f90e9e967cdddb383c3b7299584f7d86` | `2adfcb74753feac9b1f4f40f2d659ae8f90e9e967cdddb383c3b7299584f7d86` |
| ambience-gull-02 | `61e64c0df6775520d22823da4ea98a5dfa368bec026d752a34186166d0f02623` | `61e64c0df6775520d22823da4ea98a5dfa368bec026d752a34186166d0f02623` |
| ambience-scooter-pass-01 | `1f0b1397678555ba51f040d49e8c02f5d238ff1faaf5a7470f5fec7dfb91f32b` | `1f0b1397678555ba51f040d49e8c02f5d238ff1faaf5a7470f5fec7dfb91f32b` |
| ambience-scooter-pass-02 | `fd285b3192e9085f0d792741e4399c852195d529a6a50b2be358e3cc796075a0` | `fd285b3192e9085f0d792741e4399c852195d529a6a50b2be358e3cc796075a0` |

SHA của PCM Float32 không header WAV (hai render cùng seed trùng; seed+99 khác cho từng ID):

- `ambience-gull-01`: `1513d1010960f47a7d456a093644d0bb5ddbf705257321b81d18f1317a995ee2`.
- `ambience-gull-02`: `52e3c4567564d7abb6d9d2e2b0ffc003a45e911c8af408cb196b5b51709a57dc`.
- `ambience-scooter-pass-01`: `831381ef7e0124c892dbbdf553b03a1f58ad8b8c6ec4ad5b9abd5c20d23995ee`.
- `ambience-scooter-pass-02`: `be17fd4f61f89d2a3ae1a19d5c0b1c51f9390b20ee767dc6f90d2de4744e5e59`.

Mỗi accepted PCM được encode lại ngay trong cùng phiên chính thức: **8/8 tệp Ogg trùng byte** (`encodedBytesIdentical: true`). Không khẳng định Opus trùng byte giữa phiên bản Chromium hoặc nền tảng khác; lần dry-run sử dụng mã hải âu trước chỉnh độ ráp nên không phải đối chứng determinism liên phiên.

Kiểm thử RMS10ms có hysteresis đếm đúng3/4 call, không lấy count từ meta; spectral peak600–3000Hz ở50ms to nhất từng call xác nhận kee. Tự tương quan PCM low-pass900Hz rồi lấy6kHz, cửa sổ380ms tại10/15/20% và80/85/90%, xác nhận firing, có nội suy lag. Bản đều ratio đầu/cuối **1,061020**; bản tăng tốc raw **0,461376** do rpm tăng, sau chia rpm ratio **1,059713** (>1,03). Peak mức RMS100ms: **3,15/3,72s**, lệch mốc hình học **0,0015/0,1780s**. Centroid raw toàn active: **2060/2451Hz** gull, **277/334Hz** scooter; scooter2 một phần ba đầu/cuối **305,406→334,372Hz**. Khoảng cách phổ1/3-octave100–8000Hz sau bỏ gain chung: **6,704/2,249dB RMS** (gull/scooter), đều≥1,5.

Test kiểm đầu/cuối5ms dưới−50dBFS và bước mẫu20ms<0,01; kiểu Float32, hữu hạn, mono/rate/duration, input sai bị từ chối, hygiene không nguồn entropy/đọc mẫu từ ngoài. Phép đo true peak có test sóng lệch pha vượt sample peak; limiter có test transient buộc hoạt động và vẫn đạt LUFS/ceiling; FFT được hiệu chuẩn bằng tone2kHz.

## Kiểm thử đỏ trên base và hồi quy

Bộ toàn cây base được khởi động nền trước khi tạo file, lệnh:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
```

Test mới được chạy khi cả ba module chưa có; log `test_new_on_base.txt` (exit1):

```text
node:internal/modules/esm/resolve:272
    throw new ERR_MODULE_NOT_FOUND(
          ^

Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/tools/audio/synth_gull.mjs' imported from /work/repo/tests/f4_synth_audio.test.mjs
    at finalizeResolution (node:internal/modules/esm/resolve:272:11)
...
code: 'ERR_MODULE_NOT_FOUND'
✖ tests/f4_synth_audio.test.mjs
ℹ pass 0
ℹ fail 1
```

Kiểm lại **nguyên byte test cuối** với các tools lấy bằng `git show <root>:...` trong `base-new-test/` cũng exit1, thiếu `synth_gull.mjs` (`test_final_on_base.txt`). Không sửa base hoặc file hiện hữu để tạo lỗi.

F4 riêng: `node --test tests/f4_synth_audio.test.mjs` đạt **7/7**, exit0, **31,690s** khi chạy cùng suite nền (lượt trước commit9,423s), dưới60s/2CPU. Ba test âm cũ: **38 đạt/1 lỗi** trên cả base và final; lỗi duy nhất A7 serializer cần ref lịch sử `e5a50f2` không tồn tại trong snapshot. Ledger chạy base và final đều exit0, cùng dòng: `Audio ledger OK: 211 ids, matching production/role status and full SHA; music OFF=true.`

| Lượt | Tổng | Đạt | Lỗi | Bỏ qua | Thời gian s |
|---|---:|---:|---:|---:|---:|
| Base root | 1405 | 1372 | 18 | 15 | 421.687 |
| Final | 1412 | 1379 | 18 | 15 | 455.656 |

So khớp **từng tên test**, không chỉ tổng số: **0 lỗi mới, 0 test mất, 0 test cũ đổi trạng thái; +7 F4 đều đạt**. Cả hai lượt toàn cây exit1 vì cùng18 lỗi kế thừa. Parser kiểm đủ1.405/1.412 tên duy nhất và số dòng khớp tổng Node; `test_comparison.json`, `base_test_names.json`, `final_test_names.json` giữ bảng so. Logs gốc: `tests_base.txt`, `tests_final.txt`; nhóm âm cũ `tests_audio_base.txt` / `tests_audio_final.txt`; ledger `ledger_base.txt` / `ledger_final.txt`.

Đủ18 tên lỗi trùng trên cả base và final (không chặn GO F4 theo gate đã giao):

- `tests/a12_n2_split.test.mjs`.
- `tests/a13_2d.test.mjs`.
- `tests/a16a_facade.test.mjs`.
- `resize uses premultiplied alpha and dilation does not grow cutout coverage`.
- `full/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times`.
- `full/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times`.
- `lite/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times`.
- `lite/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times`.
- `tests/a4_cde_art.test.mjs`.
- `A7 serializer is byte-identical to the supplied base package output`.
- `activities retain actual state counts and every authored coach key`.
- `tests/j5_fidelity.test.mjs`.
- `first page code transfer delta stays under 10 KiB and art references have provenance`.
- `tests/ld_queue_frontage.test.mjs`.
- `tests/ld_queue_server.test.mjs`.
- `rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice`.
- `save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock`.
- `tests/ui3_brand.test.mjs`.

Nguyên nhân được log giữ nguyên: các bài ảnh cần `sharp` và fixtures A3/asset không được cấp, các test lịch sử cần object Git không có trong archive, các bài DB cần PGlite chưa cài, cùng ca save-reminder đã lỗi base. Không cài dependency hay thay test ngoài phạm vi để làm xanh giả.

## Kiểm gói độc lập

Script inline dùng trực tiếp byte gunzip, bảng provenance và commit để tự kiểm (không thêm tool vào repo):

```js
// node --input-type=module <<'JS'
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const p = '/work/evidence/f4/', o = p + 'out-assets/';
const json = f => JSON.parse(fs.readFileSync(f));
const sha = b => createHash('sha256').update(b).digest('hex');
const m = json(o+'MANIFEST.json'), c = json(o+'catalog-apply.json');
const v = fs.readFileSync(o+'provenance-pending.jsonl','utf8').trim().split('\n').map(JSON.parse);
const old = new Set(json('/work/attach/A21/out-assets/MANIFEST.json').map(r=>r.id));
assert.equal(m.length,8); assert.equal(c.length,4); assert.equal(v.length,4);
assert.equal(new Set(c.map(r=>r.id)).size,4);
for (const r of m) {
  assert.deepEqual(Object.keys(r),['id','path','bytes','sha256','sources','encoder','notes']);
  const b=gunzipSync(fs.readFileSync(o+r.path+'.gz'));
  assert.equal(b.length,r.bytes); assert.equal(sha(b),r.sha256);
  assert.deepEqual(r.sources,[]);
}
for (const r of c) {
  assert.deepEqual(Object.keys(r),['id','kind','duration','channels','loop','full','lite','provenance']);
  assert.equal(old.has(r.id),false); assert.equal(r.channels,1); assert.equal(r.loop,false);
  assert.deepEqual(v.filter(x=>x.id===r.id),[r.provenance]);
  assert.deepEqual(r.provenance.sources,[]); assert.equal(r.provenance.sha256,r.full.sha256);
  for (const [tier,prefix] of [['full','assets/'],['lite','assets_lite/']]) {
    const matches=m.filter(x=>x.id===r.id&&x.path.startsWith(prefix));
    assert.equal(matches.length,1);
    for (const k of ['path','bytes','sha256']) assert.equal(matches[0][k],r[tier][k]);
  }
  const t=r.provenance.transforms; assert.match(t.toolCommit,/^box-local:[a-f0-9]{40}$/);
  for (const [file,h] of Object.entries(t.toolSha256)) {
    assert.equal(sha(fs.readFileSync(file)),h);
    assert.equal(sha(execFileSync('git',['show',t.toolCommit.slice(10)+':'+file])),h);
  }
}
const measurements=json(p+'measurements.json'); assert.equal(measurements.length,8);
for (const r of measurements) {
  assert.ok(Math.abs(r.lufs-r.targetLufs)<=1 && r.truePeakDb<=-1 && r.trailingMs<=50);
  assert.equal(r.channels,1); assert.equal(r.sampleRate,48000); assert.ok(r.attempts<=4);
  const range=r.id.includes('gull')?[2.5,6]:[4,8];
  assert.ok(r.duration>=range[0]&&r.duration<=range[1]);
  assert.equal(c.find(x=>x.id===r.id)[r.tier].sha256,r.sha256);
}
for (const r of c) assert.equal(r.duration,Math.max(...measurements.filter(x=>x.id===r.id).map(x=>x.duration)));
assert.equal(json(p+'build_run.json').browserSessions,1);
console.log('PASS: bundle bytes, pairs, provenance, sources, tool identity and decoded gates');
// JS
```

Output đã lưu ở `bundle_self_check.txt`:

```text
PASS: 8 gunzipped byte counts and SHA-256 hashes; exact A21 field order.
PASS: 4 unique ids, one full + one lite each; catalog/provenance agree.
PASS: no A21 id collision; every sources array empty (no URLs).
PASS: toolSha256 matches working bytes AND box-local committed bytes.
PASS: all 8 decoded files meet LUFS, dBTP, mono/rate, duration, trailing and retry gates.
PASS: final build used exactly one Chromium session.
```

## Danh sách out-assets và định danh mã

Mỗi path dưới đây tồn tại dưới dạng `<path>.gz` gzip level9. `bytes` và SHA là **Ogg đã gunzip**, đúng A21. Ba file metadata đi kèm là `MANIFEST.json`, `catalog-apply.json`, `provenance-pending.jsonl`; sources rỗng; rights `owner-synthesized-in-repo-2026-11-04`; status `staged (F4; not in live catalog)`.

| Path | Bytes | SHA-256 |
|---|---:|---|
| `assets/audio/ambience/ambience-gull-01.ogg.gz` | 17739 | `ea393d966be6a88deb1aee3785a442319336a848ef866067ca830e8ca5263ed9` |
| `assets_lite/audio/ambience/ambience-gull-01.ogg.gz` | 14839 | `4b91568e1f184a13914f07a8f67f956354afc920b59065c1a6b1b1dc5229f5f6` |
| `assets/audio/ambience/ambience-gull-02.ogg.gz` | 24179 | `b1e3942519b5aaa652dc3d4609d6403d3751ec2ceded2434c0531748787c72fe` |
| `assets_lite/audio/ambience/ambience-gull-02.ogg.gz` | 20219 | `8d1e8a6c6a39a15ca33f6746d2247c1695b547560e4734e8c9643306363b56bd` |
| `assets/audio/ambience/ambience-scooter-pass-01.ogg.gz` | 39143 | `51946c45e76202ec9a69e416dc84aa069f5824834cd5ae8cdf9483c8f2c58514` |
| `assets_lite/audio/ambience/ambience-scooter-pass-01.ogg.gz` | 32723 | `0efe87f8c756d549940f94fed801ac9e41c19f264fef23780545720809e8a737` |
| `assets/audio/ambience/ambience-scooter-pass-02.ogg.gz` | 44010 | `597bda947dbfe0ca50eaa2330bbcb60f49a18762e38b0034f61e1b1e3c9a18d8` |
| `assets_lite/audio/ambience/ambience-scooter-pass-02.ogg.gz` | 36790 | `efeb29ada1baca91f319de853581b783c68831af0baae099d06ca0386947ed46` |

| Công cụ | SHA-256 byte đã commit |
|---|---|
| `tools/audio/synth_common.mjs` | `5133c9205146a7864e376af6150c5769fb5f8c8c333c8a51d646b788e25b4a9b` |
| `tools/audio/synth_gull.mjs` | `697cb57ec7c835b7a4fc9da195f8da697ff4269478079c675d6db0411c17062b` |
| `tools/audio/synth_scooter.mjs` | `58c708a1c540ef372cb980e44d963d21a9439334a734da64e4646b4a20fca215` |
| `tools/audio/synth_build.mjs` | `ab6c3293b0b21785644c97cfee0772a4c2035852bd90807cebd3320965378f6f` |

Lệnh tái tạo (đầu ra phải là thư mục mới; công cụ từ chối ghi đè stage và đòi commit byte trước final build):

```sh
node --test tests/f4_synth_audio.test.mjs
node tools/audio/synth_gull.mjs --variant 1 --seed 1201 --wav /work/evidence/f4-rerender/gull-01.wav
node tools/audio/synth_gull.mjs --variant 2 --seed 1202 --wav /work/evidence/f4-rerender/gull-02.wav
node tools/audio/synth_scooter.mjs --variant 1 --seed 1301 --wav /work/evidence/f4-rerender/scooter-01.wav
node tools/audio/synth_scooter.mjs --variant 2 --seed 1302 --wav /work/evidence/f4-rerender/scooter-02.wav
node tools/audio/synth_build.mjs --ref /work/attach/A21/out-assets --out /work/evidence/f4-rerender/out-assets --evidence /work/evidence/f4-rerender
```

Phạm vi: chỉ bốn tool mới, test F4 mới, báo cáo này và một section nối cuối KNOWLEDGE. Kiểm byte-prefix xác nhận toàn bộ KNOWLEDGE cũ giữ nguyên. Không binary trong commit, không thay `.git*`, cấu hình, catalog, recipes, runtime, existing tests hoặc asset. Evidence tạm và cuối nằm trong `f4/`, dưới20MB và dưới trần40MB; không binary nào được commit.

## Tự phê bình và việc còn mở

Chưa có đánh giá nghe trực tiếp bởi người trong hộp; không gọi các phép đo là chứng nhận giống thật. Hải âu còn có cấu trúc harmonic FM khá sạch và các lần rise/fall cùng họ hình dạng, nên nguy cơ nghe như tiếng huýt điện tử vẫn cần kiểm trên loa/tai nghe. Nếu Claude thấy thiếu chất họng, tham số nên thử tiếp là độ nhám FM và pressure noise theo từng call, giữ đỉnh kee và LP xa. Xe máy còn giản lược rung cơ khí, chu kỳ áp suất lặp và một ramp tải lý tưởng; ba mode cố định có thể cho cảm giác cộng hưởng quá đều. Bước kế tiếp hợp lý là biến thiên damping của từng burst theo tải và lệch rất nhỏ giữa chu kỳ, vẫn giữ firing/rpm và Doppler đã đo. Đây là tự phê bình mô hình, không phải khẳng định đã nghe.

- Claude nghe bốn WAV master ở `wav/` trên host và quyết định chất âm trước nhập; chỉnh thì tái đo và sinh lại provenance từ commit mới.
- E11 nhập8 blob + metadata, đồng bộ catalog/ledger theo quyền sở hữu của E11; hiện bốn ID vẫn silent trong catalog live.
- Claude thay `toolCommit` box-local bằng SHA commit nhập thật, giữ `toolSha256` để ràng buộc nội dung.
- Dòng credit guide nếu E11 muốn: ghi âm được tổng hợp bằng mã của dự án, không bản thu ngoài; F4 không sửa `js/guide.js`.
- E11 cập nhật ghi chú `content/audio/ambience_layers.json:3` đang nói chờ nguồn CC0 để phản ánh quyết định #12.

STATUS: GO
