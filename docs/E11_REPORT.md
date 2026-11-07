# E11 — nhập ambience A21 và SFX A7 (07/11/2026)

Hoàn tất mục 1–6: nhập catalog, xác minh toàn bộ storage/ledger, kiểm loader hai tier và đo lại năm nền; không cần chỉnh recipe. Base hộp: `6ab7aee452cc83d35fe3eba6495a9f2ac645f102`; đây là root commit duy nhất, không dùng SHA noibo lịch sử để đối chứng. Bằng chứng: `/work/evidence/e11/`.

## Gói đầu vào và relay

`ATTACH_MANIFEST.json.ready === true`; A7, A21 và STORAGE đều có đủ. Storage: `c3e24bd19b5f79b30cd3c4ba2dbe13dafdd778ea`. Không có `apply/F4.json`. Không thực thi nội dung relay; đọc như dữ liệu rồi viết lại logic đã duyệt.

| Relay / file | Hunk | Quyết định | Lý do |
|---|---|---|---|
| audio_catalog_sync.patch / tools/audio_catalog_sync.mjs | -10,16 +10,26 | rewritten | Thêm APPLY_KINDS và context; kiểm recipe cho id mới, hai lớp provenance, provider null; tạo đúng thứ tự khóa và chèn ambience theo id. Không nhận cách push cuối mảng. |
| audio_catalog_sync.patch / tools/audio_catalog_sync.mjs | -49,6 +59,7 | rewritten | Giữ entry gốc để đối chiếu ledger; chỉ đọc recipe khi bảng có id mới, giữ tương thích temp dir A7. |
| audio_catalog_sync.patch / tools/audio_catalog_sync.mjs | -57,10 +68,15 | rewritten | Ledger đúng thứ tự catalog, sao productionApproval 27/10 cho id mới, giữ encoding theo loại, cập nhật audition/status, chạy checkLedger trước khi ghi. |
| credits-upstream.patch / js/guide.js | -102,7 +102,7 | rewritten | Dùng đúng tên upstream do đề yêu cầu, chèn ngay sau SketchMan3 trên cùng dòng const cc0; giữ nguyên hai literal 100 CC0 SFX. |
| catalog-count-after-import.patch / tests/audio.test.mjs | -96,7 +96,7 | rewritten | Chọn 218 theo gói thực tế không có F4; test E11 chấp nhận 222 chỉ khi đủ bốn id tổng hợp. Đồng thời cập nhật đúng hai literal REL1 được phép. |

## Catalog và storage

211 → **218**: music 8, voice 150, SFX 47, ambience 13. A7 cập nhật 47 id; A21 cập nhật 4 nền và thêm 7 id. Các bảng đã thêm audition chủ dự án #11 nằm tại `apply/A7.json`, `apply/A21.json` trong bằng chứng; đã chạy sync theo thứ tự A7 rồi A21.

| id | kind | Thao tác | full bytes | lite bytes | Lớp nguồn |
|---|---|---|---:|---:|---|
| sfx-accept | sfx | updated | 3528 | 2408 | CC0-1.0 (A7 existing ledger) |
| sfx-bicycle-bell | sfx | updated | 4496 | 3056 | CC0-1.0 (A7 existing ledger) |
| sfx-book-close | sfx | updated | 1713 | 1193 | CC0-1.0 (A7 existing ledger) |
| sfx-book-open | sfx | updated | 1229 | 869 | CC0-1.0 (A7 existing ledger) |
| sfx-brake | sfx | updated | 3165 | 2165 | CC0-1.0 (A7 existing ledger) |
| sfx-bus-horn | sfx | updated | 6338 | 4298 | CC0-1.0 (A7 existing ledger) |
| sfx-button | sfx | updated | 1471 | 1031 | CC0-1.0 (A7 existing ledger) |
| sfx-camera | sfx | updated | 2076 | 1436 | CC0-1.0 (A7 existing ledger) |
| sfx-car-horn | sfx | updated | 4496 | 3056 | CC0-1.0 (A7 existing ledger) |
| sfx-complete | sfx | updated | 3286 | 2246 | CC0-1.0 (A7 existing ledger) |
| sfx-cyclo | sfx | updated | 12415 | 8375 | CC0-1.0 (A7 existing ledger) |
| sfx-delivery-bag | sfx | updated | 3770 | 2570 | CC0-1.0 (A7 existing ledger) |
| sfx-dog | sfx | updated | 2681 | 1841 | CC0-1.0 (A7 existing ledger) |
| sfx-engine-start | sfx | updated | 8395 | 5675 | CC0-1.0 (A7 existing ledger) |
| sfx-engine-stop | sfx | updated | 4375 | 2975 | CC0-1.0 (A7 existing ledger) |
| sfx-fan | sfx | updated | 18492 | 12452 | CC0-1.0 (A7 existing ledger) |
| sfx-foot-puddle-01 | sfx | updated | 1713 | 1193 | CC0-1.0 (A7 existing ledger) |
| sfx-foot-puddle-02 | sfx | updated | 2439 | 1679 | CC0-1.0 (A7 existing ledger) |
| sfx-foot-puddle-03 | sfx | updated | 2318 | 1598 | CC0-1.0 (A7 existing ledger) |
| sfx-foot-stone-01 | sfx | updated | 1955 | 1355 | CC0-1.0 (A7 existing ledger) |
| sfx-foot-stone-02 | sfx | updated | 1955 | 1355 | CC0-1.0 (A7 existing ledger) |
| sfx-foot-stone-03 | sfx | updated | 1955 | 1355 | CC0-1.0 (A7 existing ledger) |
| sfx-foot-tile-01 | sfx | updated | 745 | 545 | CC0-1.0 (A7 existing ledger) |
| sfx-foot-tile-02 | sfx | updated | 745 | 545 | CC0-1.0 (A7 existing ledger) |
| sfx-foot-tile-03 | sfx | updated | 745 | 545 | CC0-1.0 (A7 existing ledger) |
| sfx-gust | sfx | updated | 12415 | 8375 | CC0-1.0 (A7 existing ledger) |
| sfx-impact-car | sfx | updated | 3649 | 2489 | CC0-1.0 (A7 existing ledger) |
| sfx-impact-person | sfx | updated | 1834 | 1274 | CC0-1.0 (A7 existing ledger) |
| sfx-jump-land | sfx | updated | 4133 | 2813 | CC0-1.0 (A7 existing ledger) |
| sfx-knock | sfx | updated | 6190 | 4190 | CC0-1.0 (A7 existing ledger) |
| sfx-level | sfx | updated | 3770 | 2570 | CC0-1.0 (A7 existing ledger) |
| sfx-map | sfx | updated | 1350 | 950 | CC0-1.0 (A7 existing ledger) |
| sfx-marker | sfx | updated | 866 | 626 | CC0-1.0 (A7 existing ledger) |
| sfx-money | sfx | updated | 3770 | 2570 | CC0-1.0 (A7 existing ledger) |
| sfx-moto-horn-01 | sfx | updated | 3286 | 2246 | CC0-1.0 (A7 existing ledger) |
| sfx-moto-horn-02 | sfx | updated | 4496 | 3056 | CC0-1.0 (A7 existing ledger) |
| sfx-moto-horn-03 | sfx | updated | 5101 | 3461 | CC0-1.0 (A7 existing ledger) |
| sfx-notify | sfx | updated | 1955 | 1355 | CC0-1.0 (A7 existing ledger) |
| sfx-page | sfx | updated | 2681 | 1841 | CC0-1.0 (A7 existing ledger) |
| sfx-rain-tin | sfx | updated | 18492 | 12452 | CC0-1.0 (A7 existing ledger) |
| sfx-rain-umbrella | sfx | updated | 18492 | 12452 | CC0-1.0 (A7 existing ledger) |
| sfx-ship-horn | sfx | updated | 16650 | 11210 | CC0-1.0 (A7 existing ledger) |
| sfx-shop-bell | sfx | updated | 7548 | 5108 | CC0-1.0 (A7 existing ledger) |
| sfx-shutter | sfx | updated | 11904 | 8024 | CC0-1.0 (A7 existing ledger) |
| sfx-tea | sfx | updated | 12415 | 8375 | CC0-1.0 (A7 existing ledger) |
| sfx-thunder | sfx | updated | 18492 | 12452 | CC0-1.0 (A7 existing ledger) |
| sfx-wet-tires | sfx | updated | 18492 | 12452 | CC0-1.0 (A7 existing ledger) |
| ambience-harbour | ambience | updated | 109647 | 91627 | CC0-1.0 |
| ambience-market | ambience | updated | 109647 | 91627 | CC0-1.0 |
| ambience-station | ambience | updated | 109647 | 91627 | CC0-1.0 |
| ambience-street | ambience | updated | 109647 | 91627 | CC0-1.0 |
| ambience-park | ambience | new | 109647 | 91627 | CC0-1.0 |
| ambience-water-01 | ambience | new | 21517 | 17997 | CC0-1.0 |
| ambience-water-02 | ambience | new | 21517 | 17997 | CC0-1.0 |
| ambience-crane-01 | ambience | new | 2560 | 2160 | CC0-1.0 |
| ambience-crane-02 | ambience | new | 5222 | 4382 | CC0-1.0 |
| ambience-bicycle-bell | ambience | new | 8395 | 7035 | CC0-1.0 |
| ambience-horn-far | ambience | new | 20791 | 17391 | CC0-1.0 |

`prove-import.mjs` đọc base bằng `git show <root>:content/audio/manifest.json`. Kết quả `proof.log`:

```json
{
  "base": "6ab7aee452cc83d35fe3eba6495a9f2ac645f102",
  "storageSha": "c3e24bd19b5f79b30cd3c4ba2dbe13dafdd778ea",
  "before": 211,
  "after": 218,
  "unchanged": {
    "music": 8,
    "voice": 150,
    "rainThunder": 2,
    "ledgerRows": 160
  },
  "updatedOnlyDurationFullLite": 51,
  "existingKeyOrderAndRelativeOrderUnchanged": true,
  "enabledKindsAndRolesUnchanged": true,
  "verifiedStorageRecordsBytesSha256AndGitOid": 436,
  "verifiedCatalogTierPaths": 436,
  "importedRows": 58,
  "optionalF4": false
}
```

Đã kiểm cả 436 record STORAGE bằng số byte, SHA-256 và Git blob OID; mọi đường dẫn catalog đều khớp record. Không nhập blob vào repo. 51 entry cũ được cập nhật chỉ khác duration/full/lite; các khóa khác và thứ tự khóa giữ nguyên. 150 voice, 8 music, rain/thunder deep-equal; enabledKinds/enabledRoles và thứ tự tương đối của entry cũ giữ nguyên.

```
Audio storage music: 8 entries, 16 tier paths, 0 errors
Audio storage voice: 150 entries, 300 tier paths, 0 errors
Audio storage sfx: 47 entries, 94 tier paths, 0 errors
Audio storage ambience: 13 entries, 26 tier paths, 0 errors
Audio storage: 218 entries at c3e24bd19b5f79b30cd3c4ba2dbe13dafdd778ea; 0 errors
Audio ledger OK: 218 ids, matching production/role status and full SHA; music OFF=true.

```

Ghi công JaggedStone đã thêm đúng một dòng; REL2 18/18 đạt, `tools/pages_manifest.json` không đổi. `tests/a7_audio.test.mjs` và `tests/a21_ambience.test.mjs` nguyên byte. Bộ audio trước nhập 39/39; cuối 47/47. Test E11 trên base: 1 đạt / 7 lỗi (thiếu API mới, id mới, storage tool và credits), cuối 8/8 đạt.

## Loader và giọng (OV7-C)

Lượt nghiệm thu cuối dùng **một phiên audioBrowser**, phục vụ web root ngoài repo tại `/work/e11-web/`; assets/full và lite trỏ tới storage đính kèm, repo trỏ tới `/work/repo`. Tải tuần tự qua FileAudio thật (URL `?v=sha256`, fetch, kiểm byte/SHA, Opus probe và decode); TIER 1 dùng decoder 24 kHz, TIER 3 dùng OfflineAudioContext 48 kHz. Ghi ngay sự kiện loaded/load-failed của từng clip vào `playback.ndjson`, không dựa vào log vòng 240 sự kiện.

| Tier / decoder | Ambience | SFX | Voice | V13 | V14 | V05/V06/V07/V08 | Lệch duration tối đa | RMS active thấp nhất |
|---|---:|---:|---:|---:|---:|---|---:|---:|
| 1 / 24000 Hz | 13/13 | 47/47 | 78/78 | 30/30 | 40/40 | 2/2 mỗi vai | 6.521 ms | -32.320 dBFS |
| 3 / 48000 Hz | 13/13 | 47/47 | 78/78 | 30/30 | 40/40 | 2/2 mỗi vai | 6.501 ms | -31.221 dBFS |

Tổng **276/276**; V13/V14 **70/70 mỗi tier**. Active-part RMS tính trên khoảng từ mẫu đầu đến mẫu cuối vượt −55 dBFS, năng lượng trung bình theo kênh; tất cả cao hơn −50 dBFS. Tất cả duration trong ±30 ms; đúng sample rate và số kênh catalog. Lượt cuối: 0 pageerror, console error, requestfailed, HTTP ≥400, request ngoài localhost; 0 load-failed, 0 mismatch byte/hash, 0 lỗi decode. Dữ liệu: `playback-summary.json`, `playback.json`, `browser-errors.json`.

## Đo lại nền A21

Đã đọc harness/DSP tham chiếu trước khi dùng; giữ bản gốc ở `ref-a21/render.mjs`, `ref-a21/measurement-summary.json` và DSP tại `dsp.mjs`. Harness đã thích nghi: `browser-and-render.mjs`. Bank được decode từ blob thường trong storage qua FileAudio, không gzip/blob mới, không dựng lại blob cũ. Dùng CrossfadeLoop và AmbienceScheduler production, deck thật, filter thật, 180 s/khu, seed 21021, 14:00, khô, ambience/voice = 1. Full chạy TIER 3 (decode 48 kHz), lite TIER 1 (decode 24 kHz); cả hai render stereo ở 48 kHz như harness A21 để giữ hệ số BS.1770 và cùng lưới đo. Không dùng Chromium để đo hiệu năng.

LUFS: K weighting, block 400 ms/hop 100 ms, gate −70 LUFS rồi −10 LU tương đối; năng lượng hai kênh. Seam: chênh năng lượng cửa sổ 200 ms trước/sau **trung điểm crossfade** theo seamLevels của A21. ACF envelope: RMS 40 ms; waveform: lowpass 800 Hz rồi 2 kHz, bước lag 0,5 ms. Báo cực đại trên toàn miền 0,75–29,99 s (kể cả biên miền, không chỉ đỉnh nội bộ). Đây là lý do park/lite có max 0,076820 ở 0,76 s, trong khi peak nội bộ staged là 0,070561 ở 10,08 s. Ngưỡng áp dụng vẫn <0,20.

Số blob cũ lấy nguyên từ `ref-a21/measurement-summary.json`: beforeLUFS là trước A21; current là code A21 còn dùng blob cũ; staged là preview A21. Không có blob cũ trong gói nên không tái render.

| Khu | Decoder / tier | Cũ before LUFS | Cũ current LUFS / seam dB | A21 staged LUFS / seam dB | E11 LUFS | ΔLU với staged | Seam max dB | Envelope ACF max @ lag | Waveform ACF max @ lag | Gate |
|---|---|---:|---|---|---:|---:|---:|---|---|---|
| harbour | 48000 / 3 | -18.901 | -18.862 / 0.426 | -18.868 / 0.257 | -18.828 | +0.040 | 0.165 | 0.081 @ 2.5600 s | 0.063 @ 15.2620 s | PASS |
| market | 48000 / 3 | -20.821 | -21.313 / 2.251 | -20.879 / 0.234 | -20.839 | +0.039 | 0.233 | 0.075 @ 1.3200 s | 0.066 @ 18.3920 s | PASS |
| station | 48000 / 3 | -18.920 | -18.882 / 0.305 | -18.858 / 0.266 | -18.874 | -0.016 | 0.209 | 0.133 @ 2.3600 s | 0.074 @ 21.3225 s | PASS |
| street | 48000 / 3 | -19.663 | -19.924 / 1.784 | -19.667 / 0.221 | -19.616 | +0.051 | 0.281 | 0.091 @ 1.4400 s | 0.067 @ 21.5475 s | PASS |
| park | 48000 / 3 | -18.901 | -18.855 / 0.274 | -18.923 / 0.245 | -18.891 | +0.032 | 0.221 | 0.078 @ 0.7600 s | 0.059 @ 18.5105 s | PASS |
| harbour | 24000 / 1 | -18.901 | -18.862 / 0.426 | -18.868 / 0.257 | -18.868 | -0.000 | 0.257 | 0.083 @ 11.8000 s | 0.071 @ 11.8940 s | PASS |
| market | 24000 / 1 | -20.821 | -21.313 / 2.251 | -20.879 / 0.234 | -20.879 | +0.000 | 0.234 | 0.075 @ 1.2400 s | 0.068 @ 14.6365 s | PASS |
| station | 24000 / 1 | -18.920 | -18.882 / 0.305 | -18.858 / 0.266 | -18.858 | +0.000 | 0.266 | 0.124 @ 2.3600 s | 0.068 @ 15.4185 s | PASS |
| street | 24000 / 1 | -19.663 | -19.924 / 1.784 | -19.667 / 0.221 | -19.667 | +0.000 | 0.221 | 0.099 @ 1.4400 s | 0.071 @ 22.9260 s | PASS |
| park | 24000 / 1 | -18.901 | -18.855 / 0.274 | -18.923 / 0.245 | -18.923 | +0.000 | 0.245 | 0.077 @ 0.7600 s | 0.054 @ 29.6210 s | PASS |

Mọi nền: seam ≤0,5 dB, |ΔLU| ≤1, mọi ACF <0,20, không có gap ở phần render sau attack. Market/street full đạt 0.233 / 0.281 dB; lite đạt 0,234 / 0,221 dB, so với blob cũ 2,251 / 1,784 dB.

| Kiểm riêng | 48 kHz / TIER 3 | 24 kHz / TIER 1 | Trần |
|---|---|---|---|
| Station envelope 2–8 kHz, lag 0,75–3 s | 0.041 @ 0.7600 s | 0.066 @ 0.7600 s | <0,20 |
| Harbour HF 4–12 kHz: max tại seam / P99,5 toàn render | -43.790 / -44.721 dBFS | -43.927 / -43.173 dBFS | P99,5 +3 dB |
| Harbour HF vượt P99,5 | +0.931 dB | -0.754 dB | ≤+3 dB |

Station dùng RMS 40 ms sau highpass 2 kHz/lowpass 8 kHz; không có đỉnh ≥0,20 tại chu kỳ tick cũ 1,33 s. Harbour dùng năng lượng frame 5 ms sau highpass 4 kHz/lowpass 12 kHz; lấy mọi frame giao cửa sổ ±20 ms quanh trung điểm seam **và cả hai đầu crossfade**, rồi so với nearest-rank percentile 99,5 của toàn 180 s. Riêng trung điểm: full +0,931 dB, lite −0,811 dB. Không có số cũ cho hai phép đo band riêng này trong summary A21; không suy đoán.

Lượt đầu của harness đã gán FAIL cho harbour/full vì nhầm dùng **toàn crossfade 2,5 s** làm cửa sổ HF (max +6,236 dB); đỉnh ở 97,2225 s cách seam center 0,8125 s. Đề yêu cầu ±20 ms, vì vậy sửa harness theo cửa sổ ấy, giữ thêm số toàn fade để kiểm tra. Lượt đầu cũng có một console 404 không kèm URL trong trang QA; đã phục vụ favicon rỗng ngoài repo và ghi thêm vị trí console cho lượt cuối. Đã đóng Chromium trước khi chạy lại; mỗi lượt dùng một phiên, không chạy đồng thời. Toàn bộ lượt đầu, wrapper exit 1 và các số đo còn ở `initial/`, `browser-and-render.initial.mjs`, `renders.initial.json`. Lượt cuối exit 0, không lỗi trình duyệt. LUFS/ACF giữa hai lượt chỉ lệch tối đa 4,30e−9 LU / 6,35e−9; seam và chuỗi event trùng nhau (`render-repeat-check.json`). Không sửa game hay blob để xử lý lỗi harness.

**10/10 nền đạt; không chỉnh base.gainDb/eq/segment/crossfade.** Thay đổi recipe duy nhất là câu notes gull/scooter. Chi tiết: `renders.json`, `render-summary.json`; envelope/ACF/chuỗi HF gốc nằm ở `features/*.json.gz`; không lưu PCM/Opus mới trong evidence.

## Kiểm thử base và cuối

Lệnh gốc chạy nền đầu tiên ở worktree `/work/base` từ root commit; đã kết thúc trước Chromium. Toàn bộ script dùng localhost hoặc đầu vào đính kèm, không tải mạng/cài dependency. Suite cuối chạy sau render, không đổi test ngoài allowlist. Những bài cần sharp/PGlite/ws không thể cài trong hộp; lỗi thiếu gói đã được giữ và đối chiếu.

| Lệnh / tập kiểm | Base | Cuối | Bằng chứng |
|---|---|---|---|
| `node --test tests/e11_audio_import.test.mjs tests/a21_ambience.test.mjs tests/a7_audio.test.mjs tests/audio.test.mjs` | Ba tệp cũ 39/39; E11 mới đặt vào base: 1 đạt/7 lỗi | 47/47 | base-targeted.log, e11-on-base.log, targeted-followup.log |
| `node tools/audio/check_ledger.mjs` | 211 id OK | 218 id OK | base-ledger.log, ledger.log |
| `node tools/audio/check_storage.mjs --root /work/attach/E11-in/storage` | Chưa có tool; unit fixture cũng lỗi thiếu module trên base | 436 tier paths, 0 lỗi | storage.log; e11-on-base.log |
| `node --import ./tests/net/register.mjs --test tests/pages/rel2_release_blockers.test.mjs` | 18/18 | 18/18 | base-rel2.log, rel2.log |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` | 2.484 đạt/29 lỗi/40 skip, 2.553 tổng | 2.492 đạt/29 lỗi/40 skip, 2.561 tổng | base-suite.log, final-suite-followup.log |
| `node --test tests/pages/rel1_headers.test.mjs` (hộp có preload như lệnh REL2) | 4 đạt/1 ENV skip | 4 đạt/1 ENV skip | base-rel1.log, rel1.log |

Tám test E11 mới đều đạt. A7 giữ nguyên, chạy riêng 11/11 trước commit mục 1. Test A21 giữ nguyên; không có assertion cần đổi vì id mới. REL1 giữ nguyên E10 gate; chỉ đổi hai số 211 →218. Skip thiếu assets-storage Git object trong hộp không chứng minh đường release đó đã đạt. Những failure của lệnh toàn bộ dưới đây xuất hiện **cùng tên ở cả base và cuối**; không có lỗi chỉ ở cuối hoặc chỉ ở base. Vị trí log là dòng 1-based để xem đủ nguyên nhân/stack.

| Test lỗi | Base | Cuối | Dòng bằng chứng base / cuối |
|---|---|---|---|
| tests/a12_n2_split.test.mjs | FAIL | FAIL | base-suite.log:45 / final-suite-followup.log:45 |
| tests/a13_2d.test.mjs | FAIL | FAIL | base-suite.log:68 / final-suite-followup.log:68 |
| tests/a16a_facade.test.mjs | FAIL | FAIL | base-suite.log:116 / final-suite-followup.log:116 |
| resize uses premultiplied alpha and dilation does not grow cutout coverage | FAIL | FAIL | base-suite.log:200 / final-suite-followup.log:200 |
| tests/a4_cde_art.test.mjs | FAIL | FAIL | base-suite.log:238 / final-suite-followup.log:238 |
| J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract | FAIL | FAIL | base-suite.log:287 / final-suite-followup.log:287 |
| all shipped VI/EN keys and text are complete and intact | FAIL | FAIL | base-suite.log:601 / final-suite-followup.log:601 |
| E10 every pinned Git, host or box input declares its environment contract | FAIL | FAIL | base-suite.log:637 / final-suite-followup.log:637 |
| E15 allowed shader statements are pinned; interfaces and texture reads equal base | FAIL | FAIL | base-suite.log:656 / final-suite-followup.log:664 |
| E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích | FAIL | FAIL | base-suite.log:659 / final-suite-followup.log:667 |
| E3c1 REQUIRES verified against saved immutable BASE | FAIL | FAIL | base-suite.log:708 / final-suite-followup.log:716 |
| E3c1 Provides plus shapesContain | FAIL | FAIL | base-suite.log:709 / final-suite-followup.log:717 |
| E3c1 sink step placement/exclusions/padding/report; shops reason list unchanged | FAIL | FAIL | base-suite.log:718 / final-suite-followup.log:726 |
| E3c1 gate gap coverage remains passing | FAIL | FAIL | base-suite.log:722 / final-suite-followup.log:730 |
| E3c1 unconditional creation / real queue / direct flush-delete / collider loop identical | FAIL | FAIL | base-suite.log:723 / final-suite-followup.log:731 |
| X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures | FAIL | FAIL | base-suite.log:927 / final-suite-followup.log:935 |
| X0a all static shader targets exist | FAIL | FAIL | base-suite.log:1075 / final-suite-followup.log:1083 |
| XB2a static isolation: no game consumer, pure workers, brands and allowlist | FAIL | FAIL | base-suite.log:1343 / final-suite-followup.log:1351 |
| XB2b data alpha is checked independently of the X0e RGB gate | FAIL | FAIL | base-suite.log:1354 / final-suite-followup.log:1362 |
| tests/gfx_xb2b_encoding.test.mjs | FAIL | FAIL | base-suite.log:1379 / final-suite-followup.log:1387 |
| XB2b CIEDE2000 uses the published reference pair | FAIL | FAIL | base-suite.log:1408 / final-suite-followup.log:1416 |
| tests/gfx_xb4a_tex.test.mjs | FAIL | FAIL | base-suite.log:1567 / final-suite-followup.log:1575 |
| every J11 CSS rule excludes the desktop HUD | FAIL | FAIL | base-suite.log:1809 / final-suite-followup.log:1817 |
| two generator runs produce byte-identical checked-in outputs | FAIL | FAIL | base-suite.log:2064 / final-suite-followup.log:2072 |
| frame annotations reject allocation syntax; blank river and lazy byte budget | FAIL | FAIL | base-suite.log:2117 / final-suite-followup.log:2125 |
| tests/ld_queue_frontage.test.mjs | FAIL | FAIL | base-suite.log:2418 / final-suite-followup.log:2426 |
| tests/ld_queue_server.test.mjs | FAIL | FAIL | base-suite.log:2438 / final-suite-followup.log:2446 |
| rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | FAIL | FAIL | base-suite.log:2726 / final-suite-followup.log:2734 |
| tests/ui3_brand.test.mjs | FAIL | FAIL | base-suite.log:2938 / final-suite-followup.log:2946 |

Danh sách lỗi, stack gốc và so sánh máy đọc được: `test-summary.json`. Các nhóm bao gồm dependency không có, input audit/attach lịch sử không gửi, và pin/contract có sẵn trên base; không sửa ngoài phạm vi E11 để làm xanh. REL2 và các test audio không có lỗi.

## Việc Claude chạy trên host

- `node tools/check_assets.mjs`: dòng Audio storage dùng checkAudioAssets tại storageSha mới phải báo 0 lỗi.
- `node --test tests/pages/rel1_headers.test.mjs`: 218 đường dẫn mỗi tier trên Git object thật; trong hộp ca này ENV skip vì thiếu object storage, không coi là đã đạt.
- `node tools/build_pages.mjs`: 0 refusals và audio lấy từ storageSha mới.
- Chạy OV7-C release audio browser cho toàn bộ V13/V14 trên bản release thực.

Bốn id gull/scooter tiếp tục pending F4 theo owner #12 (tổng hợp phần mềm, không nguồn ngoài). Notes chỉ cập nhật câu này. Nhạc tắt, không đổi giọng.

## Phạm vi và bàn giao

Commit mục 1: `a8c8d5d`; mục 2–3: `d864a01`; rà soát bổ sung mục 1/test: `9ea1efc` (SFX-only chứa id mới bị từ chối mà không đọc recipe; checkStorage dùng fixture tệp tạm thật). Sau rà soát đã chạy lại audio 47/47 và whole suite: 2.492/29/40, cùng 29 tên lỗi nền. Không có commit chỉnh recipe vì tất cả nền đạt. Báo cáo và một section KNOWLEDGE được commit riêng sau kiểm tra phạm vi. Diff từ root chỉ gồm 12 tệp được phép; không binary, audio blob, dependency, symlink hoặc tệp cấm. `check-scope.mjs` xác minh cả giới hạn dòng guide/counts, notes-only và KNOWLEDGE chỉ append một section. Evidence khoảng 19 MiB, dưới trần 40 MiB; chỉ script/JSON/log và feature JSON gzip, không bản sao blob.

GO cho phần E11 trong hộp theo các cổng đã giao. Bốn kiểm host ở trên vẫn do Claude thực hiện với Git objects/release thật; không coi storage tree đính kèm là một lượt build release. Không push/deploy.

STATUS: GO
