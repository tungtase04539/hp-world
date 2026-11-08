# STMP1 — nhập hai tem khắc ga/cầu đã được chủ duyệt

Ngày: 08/11/2026. Base hộp `c5379eefaf0305562c5ca521e73591b334b91af6` (`noibo` snapshot); candidate nội dung `9c387c16a0483ccd1e6cd4b8b7d6c53feb20984c`. Chỉ làm một mình, không cài gói, không push/deploy. Bằng chứng: `/work/evidence/stmp1/`.

## Kết quả

Đã chép nguyên byte hai WebP do Claude Design tự vẽ, chủ dự án duyệt 08/11, từ `/work/attach/STMP1-in/` vào đúng URL runtime cũ. Cả bản base và drop-in đều **128×128 WebP có alpha**; không resize hoặc tái nén. Drop-in lossless; kích thước pixel không khác game.

| Tệp dưới `assets/art/cde/` | Base (B) | Mới (B) | SHA-256 drop-in |
|---|---:|---:|---|
| `C_stamp_station.webp` | 8.264 | 10.332 | `d111ec85b2c57fb4979d7883d13878bb0dc2dee4dc04c0758d5045452372ce36` |
| `C_stamp_bridge.webp` | 7.646 | 10.566 | `f2b20cc555c37fde20bb77c11e90395653e21fe9fb45a8614d95923b57e6e85b` |

Tăng tổng 4.988 B so với hai tem tạm A4F; vẫn trong ngân sách từng tem của A4. Ga có mặt tiền vàng, cầu có vòm đỏ, chữ serif tiếng Việt theo master đã duyệt. **31 ảnh CDE khác giữ nguyên byte**, gồm 12 tem còn lại và taxi (`retention.json`). Không sửa JS/CSS runtime.

Không có thư mục `assets/art/cde/src/` ở base nên không thêm SVG vào repo. SVG masters, `manifest.json`, `check.json` được giữ ở `inputs/` trong bằng chứng. Manifest ghi nguồn tự vẽ từ tỷ lệ công trình của game, không ảnh/tracing; chữ DejaVu Serif Bold đã outline thành path, Bitstream Vera licence. Provenance lưu SHA-256 hai SVG và tài liệu nguồn.

## Ledger và công cụ

Thêm chế độ chỉ cập nhật ledger vào **công cụ đóng gói CDE hiện có**; không sửa tay dữ liệu sinh:

```sh
python3 tools/art/package_cde.py --refresh-runtime \
  --approved-stamps /work/attach/STMP1-in --approved-date 2026-11-08
```

Chế độ này không cần đầu vào Windows/Pillow của pipeline lịch sử. Nó kiểm bytes/SHA-256 theo manifest và bản copy runtime, rồi cập nhật đúng **hai** mục trong `docs/art/CDE_runtime.json` cùng hai mục hiện hành ở `docs/brand/provenance.json`. Nguồn phục hồi A4F được giữ dưới `supersededA4f`; metadata mới ghi nguồn tự vẽ, ngày duyệt và WebP lossless không tái nén. Chạy lại không thay file Git. Kiểm trực tiếp **14/14 blob Git** của tem khớp ledger (`committed-stamp-ledger.json`).

Đã tìm `assetsizes`, service worker và release manifest: `tools/gen_assetsizes.mjs` chỉ tính GLB; `sw.js` chỉ cache GLB/HDR/bin/KTX2, không precache WebP. `tools/pages_manifest.json` vẫn liệt kê đúng hai URL cũ và trỏ hash sang CDE runtime ledger; không cần đổi danh sách release.

## Kiểm thử

- `node --test tests/stmp1_stamps.test.mjs`: **6 đạt, 0 lỗi/skip** (`logs/new-test-final.log`). Kiểm hash drop-in đã duyệt, khác base, decode WebP/alpha/128×128, resolver đủ 14 tem và DOM `createQuestBook` thật đủ 14 ảnh qua tab Hộ chiếu → Đã xong. Chỉ chồng test lên cây base: **4 đạt / 2 lỗi đúng hai kiểm tra thay ảnh** (`logs/new-test-base-final.log`).
- `node --test tests/stmp1_stamps.test.mjs tests/a4_cde_art.test.mjs`: **41 đạt, 0 lỗi/skip** (`logs/art-tests-final.log`). Không hạ ngưỡng A4: tương phản mực/giấy ga **6,873 / 5,211** ở 128/64 px; cầu **6,333 / 4,579**, cả nền ngày/đêm; motif ≥65%, nhãn và chi tiết vẫn qua gate.
- Lệnh bắt buộc `node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run`: kết quả cuối trên HEAD cố định **`TEST_SELECT pass=1073 fail=11 files=152 ms=599756 skip=17`** (`logs/test-select-final.log`). Năm tệp fail là `d5_brand`, `e10_hermetic_census`, `gfx_xb10a_bundle`, `g17b_cups_tab_dom` và `g9_phone`; bốn tệp nội dung đầu/cuối được đối chứng trên base, còn `gfx_xb10a_bundle` chỉ gặp `ENOSPC` do scratch `/tmp` của lượt selector và chạy lại riêng candidate/base đạt 12/12. I1e planner đạt trong selector và đối chứng riêng đạt **3/3** (`logs/planner-stable-head.log`).
- `node tools/check_assets.mjs`: bị chặn vì hộp thiếu Git object GLB `ASSETS_SHA=50c4ff4912ca9628497000cc06d615891e62acff`; tái hiện đúng cùng lỗi trên base (`logs/check-assets.log`, `logs/base-check-assets.log`). Lite checkout vẫn chạy game; đây không phải bằng chứng đầy đủ của kho asset nặng.
- `git diff --check`: đạt.

Các lỗi ngoài ảnh được giữ nguyên và đối chứng, không sửa gate để làm xanh:

| Tệp | Kết quả đối chứng |
|---|---|
| `tests/d5_brand.test.mjs` | Base cũng thiếu 24 khóa VI/EN của Fleet. |
| `tests/e10_hermetic_census.test.mjs` | Base cùng 11 external-input contracts chưa khai báo. |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | Base cùng bốn kiểm tra còn đòi class `pc-btn`, test cha thất bại, và timeout `.v2-cups-rewards`. |
| `tests/v2/g9_phone.test.mjs` | Base cùng lỗi heading Fleet và timeout browser. |
| `tests/net/nametags.test.mjs` | Gate cấp phát dao động ở lượt đầu; chạy riêng candidate **7/7**, base cũng đạt. Không dùng số đo CPU trong hộp làm kết luận hiệu năng. |
| `tests/gfx_xb10a_bundle.test.mjs` | Lượt selector sau gặp `ENOSPC` do bản sao base của tôi làm đầy tmpfs `/tmp` 1 GiB. Đã dọn đúng scratch của lượt; cùng test chạy lại **12/12** trên candidate và **12/12** trên base (`logs/bundle-clean-head.log`, `logs/base-bundle-clean.log`). |

Đối chứng base: `logs/base-root-failures-final.log`, `logs/base-v2-failures.log`; `d5_brand`, `e10_hermetic_census`, `g17b_cups_tab_dom` và `g9_phone` cùng fail trên base. Lỗi bundle do dung lượng scratch đã khắc phục và test chạy lại đạt. Không có hồi quy STMP1 được phát hiện. Lượt selector đầu giữ nguyên trong `logs/test-select-initial.log` (`pass=1071 fail=12 files=152 skip=17`): tôi commit khi I1e đang đo hai lần khiến hai kết quả HEAD khác nhau; lần cuối giữ HEAD cố định đã đạt I1e. Các lần thử harness lỗi ban đầu vẫn được giữ trong evidence và không tính là đạt.

Các skip của selector được ghi nguyên trong log (17 ở mỗi lượt), gồm thiếu Git object asset/audio, fixture/audit và điều kiện môi trường; không coi skip là đạt. Phạm vi STMP1 đã kiểm trực tiếp ảnh hiện tại, blob Git của cả 14 tem, DOM và Chromium, độc lập với các gate kho asset bị thiếu.

## Chromium và ảnh album

`node /work/evidence/stmp1/album-shot.mjs` dùng **Chromium 156 CPU**, viewport **960×540, DPR=1**, service worker bị chặn. Mở production `createQuestBook` với fixture 14 tem đã thu thập; click tab Hộ chiếu/Đã xong và chờ `img.decode()` của tất cả ảnh. Ghi **14/14 URL riêng biệt**, natural size 128×128, **0 pageerror / console error / request lỗi / HTTP lỗi** (`album-summary.json`).

Ảnh `album-production.png` giữ layout gốc. Để xem đồng thời đủ 14 tem ở cỡ nghiệm thu, chỉ trang QA dùng grid 7×2 và đặt ảnh đúng **64×64 / 128×128 CSS px**; không thay layout hay kích thước UI game. Bốn ảnh đã xem trực tiếp, đủ 14 tem không bị cắt, đĩa kem và nét khắc hiện rõ, mặt ga vàng và vòm cầu đỏ đúng drop-in:

- `album-64-day.png`, `album-64-night.png`.
- `album-128-day.png`, `album-128-night.png`.

Album 14 tem ở đây là Hộ chiếu `PASSPORT_IDS`, khác Sổ tem tour 7 tem. Fixture không chứng nhận hành trình chơi mở khóa. `album-shot.mjs` và HTML nguồn ở evidence giúp chạy lại phép chụp.

Smoke bổ sung bằng công cụ hộp:

```sh
node /opt/box/game-shot.mjs --root /work/repo --out /work/evidence/stmp1 \
  --name game-smoke --path '/index.html?quality=lite' --shots 1 \
  --w 640 --h 360 --settle-s 5 --timeout-s 900
```

`game-smoke/summary.json`: **pass=true**, đã chọn nhân vật và vào game, TIER1, ANGLE Vulkan SwiftShader/WebGL2, 0 lỗi JS/request/GLB; `game-smoke/01.png` đã xem. Không kết luận FPS/hiệu năng/GPU thật từ CPU Chromium. Không đổi thế giới nên không chạy diag/tour GPU.

STATUS: GO
