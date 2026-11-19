# Phim 30 giây "Tri ân 20/11" — lời bình đạo diễn

Tệp cảnh: `tools/promo/film_tri_an_30s.json` (14 cảnh, **1800 khung @ 60 fps = 30,000 s**). Bản chính **3:4, 2160×2880**; 16:9 chỉ là phương án phụ. Quay bằng `capture.mjs --shots tools/promo/film_tri_an_30s.json --aspect 3x4`, ghép bằng `compose_tri_an_30s.mjs`. Mọi số trong bảng dưới đây lấy từ tệp JSON; sửa JSON thì sửa bảng.

Ý phim trong một câu: **bước qua cổng trường ngày 20/11, sống lại một ngày ở trường từ sáng tới lúc lên đèn, rồi khung hình vươn lên — sân trường nhỏ lại, cả thành phố sáng đèn mở ra.**

## 1. Cung ánh sáng: ngày → hoàng hôn → đêm

Giờ của từng cảnh ghi bằng `timeRel` = **số giờ so với lúc chạng vạng của chính game** (thời điểm `__hp.dayNight.night` = 0,5), không ghi giờ tuyệt đối. Lý do: hệ số đêm của game là `1 − smoothstep(−5°, 4°, độ cao mặt trời)` (`js/daynight.js:443`), liên tục, không có ngưỡng bật/tắt; đèn đường, quầng đèn, viền đèn địa danh, dây đèn sân trường đều nhân theo hệ số này (`js/lm/night_glow.js`: lưới bóng đèn hiện khi `night > 0`). Công cụ tìm mốc chạng vạng bằng chia đôi lúc chuẩn bị cảnh, nên phim đúng ánh sáng dù game đặt hoàng hôn lúc mấy giờ. `time` trong JSON chỉ là giờ danh nghĩa (giả định chạng vạng 17,6 giờ).

Mỗi nhát cắt nhảy giờ muộn hơn một chút: bước nhảy nằm trong nhát cắt nên không lộ. Chỉ **một** cảnh tua giờ trong cảnh: cú vươn lên (20–22 s), đường cong `inOut` để đèn lan nhanh nhất ở giữa cú máy.

Mỗi cảnh có `expect.night` (khoảng cho phép ở khung đầu và khung cuối). `capture.mjs` đọc `__hp.dayNight.night` ở hai khung đó và **bỏ cảnh** nếu lệch (lỗi `lighting`), trừ khi thêm `--ignore-lighting`.

| Đoạn | Cảnh | timeRel (giờ) | Hệ số đêm đầu → cuối | Đèn đường | Viền đèn địa danh | Dây đèn sân | Phướn/phông phát sáng |
|---|---|---|---|---|---|---|---|
| 0–7,0 s | f01 | −7,0 → −6,9 | 0 → 0 | tắt | tắt | tắt | tắt |
| 7,0–14,3 s | f02, f03, f04 | −4,6 · −3,2 · −2,0 | 0 | tắt | tắt | tắt | tắt |
| 14,3–16,8 s | f05 | −1,0 (giờ vàng) | 0 | tắt | tắt | tắt | tắt |
| 16,8–20,0 s | f06 | −0,5 → −0,14 | ≤ 0,03 → 0,05–0,5 | bật dần | bật dần | bắt đầu sáng ở giây cuối | bắt đầu |
| 20,0–22,0 s | f07 | −0,14 → +0,5 (`inOut`) | 0,05–0,5 → ≥ 0,9 | lan dần khắp phố | bật | bật | bật |
| 22,0–24,8 s | p08a/b/c | +0,5 → +0,55 (giờ xanh) | ≥ 0,9 | bật | bật | — | bật (THCS) |
| 24,8–27,6 s | p09a/b/c | +1,7 → +1,75 (đêm) | ≥ 0,99 | bật | bật | — | — |
| 27,6–30,0 s | f10 | +2,1 → +2,15 | ≥ 0,99 | bật | bật | — | — |

Lưu ý hướng nắng: cổng chính quay mặt **đông** nên cảnh mở dùng nắng cuối buổi sáng (bóng sắc trên trụ, phướn chàm no màu). Phông sân khấu cũng quay mặt đông, tới cảnh ảnh lớp (hoàng hôn) phông đã vào bóng: đèn hắt + chữ phát sáng nhẹ (emissive 0,45 ban đêm theo RECIPE) giữ chữ đọc được.

## 2. Bảng nhịp từng giây

Nhạc: vào êm 0,0 s · lộ cảnh 5,0 s (khung 300) · dâng lớn 20,0 s (khung 1200) · thẻ kết 28,0 s (khung 1680). Lời bình: câu 1 từ 3,0–9,5 s · câu 2 từ 10,5–18,5 s · câu 3 (lời mời) 21,0–27,5 s. Không nhịp hình nào đặt tiếng động mạnh đè lên giữa câu; tiếng trống (9,8–11,2 s) rơi vào khoảng nghỉ 9,5–10,5 s và đầu câu 2 — hạ trống −8 dB dưới lời.

| Giây | Khung | Cảnh | Trong khung (3:4) | Máy · ống kính · tốc độ | Âm thanh |
|---|---|---|---|---|---|
| 0,0–5,0 | 0–300 | f01 | Phố Mê Linh. Cổng chính: biển tên trường + băng rôn ngang "Chào mừng 20/11" ở 1/3 trên, lòng vòm ở giữa, mặt đường dẫn mắt ở dưới; hai phướn trụ hai bên | **Một cú máy liền**: bám thấp 0,9 m từ cách cổng 22 m, 50 mm (cổng đầy khung dọc). 2,3 m/s trong 2,6 s đầu rồi tăng lên 6,7 m/s; lọt giữa hai phướn, dưới băng rôn, cắt mặt phẳng cổng **đúng khung 300** | Nhạc vào êm (dây + piano), tiếng phố xa. Lời bình câu 1 vào ở 3,0 s |
| 5,0–7,0 | 300–420 | f01 | Sân trường mở ra: 56 người, trang phục khác nhau, thẻ tên + niên khoá trên đầu; phông "Tri ân thầy cô" cuối trục | Tiếp cùng cú máy: nâng 1,55 → 2,0 m, mở 34 → 24 mm, 7 m/s giảm dần; hành lang giữa đám đông để trống cho máy | **Điểm lộ cảnh 5,0 s**: nhạc bung, tiếng sân trường ùa vào |
| 7,0–9,5 | 420–570 | f02 | Chào cờ: lưng hàng học sinh, cột cờ dọc khung, nhân vật chính giơ tay chào (giây 0,3 của cảnh) | Cần trục 1,4 → 3,2 m, ngẩng theo cột cờ; 28 mm; 1,8 m/s | Nhạc lắng nửa nhịp, tiếng cờ bay. Hết câu 1 ở 9,5 s |
| 9,5–11,8 | 570–708 | f03 | Trống trường: dùi hạ 3 tiếng (0,25 / 0,95 / 1,65 s của cảnh) | Vòng cung sát 34°, bán kính 3,2 → 2,7 m; 28 mm. **Cắt khớp**: lá cờ bay → dùi trống vung | Ba tiếng trống đúng phách. Câu 2 vào ở 10,5 s |
| 11,8–14,3 | 708–858 | f04 | Bảng tri ân: một học sinh trước bảng phấn, chữ trên bảng 3D (không HUD) | Đẩy thẳng 10 → 4,5 m; 35 → 60 mm. **Cắt khớp**: mặt trống tròn → khung bảng cùng tâm | Tiếng phấn nhẹ, nhạc ấm dần |
| 14,3–16,8 | 858–1008 | f05 | Tặng hoa: học sinh đối diện giáo viên, quầy hoa phía sau, nắng vàng | Vòng cung 50° ngang vai, bán kính 3,6 → 3,0 m; 40 mm | Nhạc mở giai điệu chính |
| 16,8–20,0 | 1008–1200 | f06 | Ảnh lớp trên sân khấu: 12 người 2 hàng, chữ "Tri ân thầy cô" ở 1/3 trên (không bị đầu che), cả lớp vẫy tay ở giây 1,2; dây đèn sân bắt đầu sáng | Đẩy chậm trên trục sân khấu 8,5 → 6,8 m, cao 2,5 m; 32 → 40 mm | Tiếng cười, tiếng màn trập ở 19,6 s. Hết câu 2 ở 18,5 s. Nhạc dồn lên |
| 20,0–22,0 | 1200–1320 | f07 | **Khung hình mở rộng**: từ ngang tầm đám đông vươn lên, sân trường nhỏ lại, đèn lan khắp phố, trời chuyển giờ xanh | Cần trục + lùi **không cắt** 1,8 → 165 m, tăng tốc dần (đỉnh ≈ 170 m/s ở đoạn trên cao); 28 → 24 mm; tua giờ trong cảnh | **Đỉnh nhạc 20,0 s**. Câu 3 vào ở 21,0 s |
| 22,0–24,8 | 1320–1488 | p08a · p08b · p08c | Ba dải ngang: THCS Ngô Quyền · Nhà hát lớn · tượng đài Nữ tướng Lê Chân, giờ xanh, đèn đã lên | Mỗi dải một cú máy, cùng chiều trái → phải: trượt + nâng 5 → 9 m (35 mm) · trượt + nâng 10 → 16 m (40 mm) · vòng cung 28° (50 mm) | Mỗi dải trượt vào kèm một tiếng "whoosh" nhỏ, lệch nhau 0,1 s |
| 24,8–27,6 | 1488–1656 | p09a · p09b · p09c | Ba dải: dải công viên trung tâm · cầu Hoàng Văn Thụ · dải hồ Tam Bạc, đêm rực rỡ, đèn soi mặt nước | Lướt tới 34 → 30 m (28 mm) · vòng cung 14° trên sông, cao 30 → 36 m (35 mm) · trượt chéo hạ 24 → 20 m (28 mm) | Hết câu 3 ở 27,5 s |
| 27,6–28,0 | 1656–1680 | f10 | Hai khe chàm trượt ra hai phía: ba dải hoà thành một toàn cảnh đêm | Cần trục lùi chậm 30 → 44 m; 35 → 28 mm | Nhạc giữ nốt |
| 28,0–30,0 | 1680–1800 | f10 | Nhà hát lớn sáng đèn ở 1/3 dưới, trời đêm phía trên cho thẻ kết | Tiếp cùng cú máy | **Điểm nhạc 28,0 s**: hợp âm kết, thẻ kết hiện |

Cú vươn lên chỉ có 2 giây nên máy rất nhanh ở nửa sau (cảnh báo `speed` của lint là có chủ ý). Nếu xem bản nháp thấy gắt: lấy 0,5 s của f06 (đổi `frames` hai cảnh, tổng vẫn 1800) hoặc hạ điểm cuối xuống 120 m.

## 3. Khung chia trong khung 3:4

Phương án A — ba dải ngang xếp chồng (**chọn**):

```
┌──────────────────┐  2160
│   THCS Ngô Quyền │  936
├──────────────────┤  khe 36 (chàm #1C2557)
│   Nhà hát lớn    │  936
├──────────────────┤  khe 36
│   Lê Chân        │  936
└──────────────────┘  = 2880
```

Phương án B — một ô cao + hai ô chồng:

```
┌─────────┬────────┐
│         │  ô 2   │
│  ô 1    ├────────┤
│  (cao)  │  ô 3   │
└─────────┴────────┘
```

Chọn A vì: (1) sáu địa điểm đều là chủ thể ngang (hai cổng trường, mặt tiền nhà hát, vòm cầu, dải vườn hoa, mặt hồ) — dải 2,3:1 hợp hơn ô đứng; (2) ba ô bằng nhau nên không địa điểm nào bị coi là phụ; (3) cả hai bộ ba dùng chung một bố cục, nhát chuyển giữa hai bộ đọc được ngay. B chỉ hợp khi có một chủ thể đứng rõ rệt (tượng Lê Chân), và làm lệch nhịp ba đều của nhạc.

Mỗi dải quay riêng ở **2160×960** (vùng an toàn 2160×936 ở giữa; `compose` cắt đều trên dưới 12 px). Chuyển động ô (số trong `film.panelAnim`): mỗi dải trượt vào theo chiều ngang trong 18 khung, giảm tốc bậc ba, lệch nhau 6 khung từ trên xuống; bộ ba 1 vào từ phải, bộ ba 2 vào từ trái (đè lên nền chàm, đúng phách 24,8 s). Ở 27,6 s cắt sang toàn cảnh, hai khe chàm trượt ra hai phía trong 24 khung. Khe màu chàm của bộ trang trí tri ân; phương án khe kem mảnh: đổi `film.panels.3x4.color` thành `#FFEFCB` và `gutter` 12 (khi đó ô cao 952).

Chú thích tên địa điểm trong từng dải: **mặc định tắt**. Muốn bật: xuất mỗi chú thích thành PNG nền trong suốt đúng cỡ ô, đặt tên `<id cảnh>.png`, đưa `--captions <thư mục>` cho `compose`. Chữ phải dựng bằng HTML/canvas với phông của game (Be Vietnam Pro, có tập con `vietnamese` + `latin-ext`), **không dùng chữ SVG**.

## 4. Đám đông và thẻ tên

Cơ chế (không cần máy chủ): công cụ nạp chính mô-đun người chơi khác của game `js/net/remote_avatars.js` trong trang (`createRemoteAvatars`), đưa từng người vào bằng `ra.enter`, gán thẻ bằng `ra.names` + `ra.nqIds` (hàng `{netId, kind: 's'|'a', khoa, given | name}` — đúng định dạng thẻ niên khoá của sự kiện trường), đồng phục bằng `ra.nqLooks`, cử chỉ bằng `ra.emote`. Trần vẽ của mô-đun: 96 người ở TIER 2–3; phim dùng 56 + 4 người đi lại + nhóm NPC lễ của game.

- **Danh sách** `film.rosters.yard`: 30 học sinh (thẻ chỉ có tên gọi + niên khoá 2024–2027 / 2025–2028 / 2026–2029, tức lớp 12 / 11 / 10), 18 cựu học sinh (họ tên đầy đủ, niên khoá rải từ 1968–1971 tới 2021–2024), 8 khách (không thẻ niên khoá). Nam nữ xen kẽ. Tên là tên **tự đặt**, ghép từ họ/đệm/tên thông dụng, không lấy từ người thật; kiểm thử chạy từng tên qua `js/shared/person_name.js` + `content/nq/name_policy.json` (phải `ok` và không ở trạng thái chờ duyệt).
- **Trang phục** (rút ngẫu nhiên có hạt giống): đồng phục `hs`, đồng phục có nơ `hs_bow` (chỉ nữ), áo khoác mùa đông `hsw`, áo cử nhân `cn`, lễ phục/áo dài `le`, và đồ thường (không khoác gì — áo quần theo 8 byte ngoại hình).
- **Vị trí**: rải trong đa giác sân, cách nhau ≥ 1,5 m, chừa hành lang 2,4 m dọc trục cổng → sân khấu (lối máy đi ở f01 và f07), chừa cột cờ và bục. Bốn người đi qua lại trên bốn đoạn thẳng (1,1–1,3 m/s). f02: 44 người quay mặt về cột cờ. f06: 12 người đứng 2 hàng × 6 trên bục (`lift` 0,8 m).
- **Cử chỉ theo nhịp**: f02 nhân vật chính chào (`nq.qa.yardAct`); f06 cả lớp vẫy tay (cử chỉ 1) ở giây 1,2. Vỗ tay (cử chỉ 3) để dành nếu cần thêm ở f07.
- **Thẻ đọc được**: thẻ là lưới không chịu ánh sáng (đọc được cả lúc hoàng hôn), xếp chỗ trong không gian màn hình, mờ dần từ 17 m và có trần số thẻ hiện cùng lúc. Vì thẻ tính theo px CSS, phim quay ở viewport 1080×1440 với DPR 2 (canvas vẫn đúng 2160×2880 điểm ảnh gốc): thẻ giữ cỡ thiết kế, lên bản 1080×1440 không bị nhỏ đi một nửa. Các cảnh có thẻ giữ người gần máy trong 2–10 m. Ngưỡng 22 px chiều cao chữ hoa ở bản 1080×1440 **phải đo trên khung thật** của bản nháp (xem mục 7).

Phương án có người thật/bot qua máy chủ (nếu chủ dự án muốn thẻ đi qua đúng đường mạng): máy chủ cục bộ ở chế độ sản phẩm với `NQ_ID_ENABLED`, `NQ_LOOK_ENABLED`, cộng kịch bản đặt vị trí kiểu `tools/qa/nq/nqod4_remote.mjs` (bot của `server/bots` không tự vào sân trường). Chưa dựng trong công cụ này.

## 5. Trạng thái các hoạt động (không lộ giao diện gỡ lỗi)

Cả phim là hình thế giới: quay bằng đọc canvas nên HUD, hộp thoại, bảng trống, bảng nhập đều không vào hình.

| Nhịp | Cách đưa trường vào trạng thái | Nếu móc thiếu |
|---|---|---|
| Pha lễ (cờ, văn nghệ, hoa, pháo giấy) | tham số `nq2011ceremony=<pha>` của từng cảnh | sân vẫn có trang trí, thiếu nhóm NPC lễ |
| Chào cờ | `__hp.nq.qa.yardAct()` ở giây 0,3 | bỏ động tác của nhân vật chính |
| Trống | `__hp.nq.qa.drum.open/choose/strike`, pha `show` để trống không khoá | nhân vật đứng cạnh trống, rút cảnh còn 1,5 s |
| Bảng tri ân | không cần móc: bảng 3D trong sân | — |
| Tặng hoa | không có móc trao hoa (là hộp thoại DOM): dựng hình học sinh đối diện giáo viên NPC cạnh quầy hoa | đổi sang quầy hoa |
| Ảnh lớp | đám đông cục bộ đứng trên bục trước phông | quay phông trống rồi cắt sớm |
| Lớp học, hành lang | **không dùng** trong phim: cảnh trong nhà do bộ điều khiển riêng vẽ, máy quay của công cụ không lái được | — |

## 6. Chất lượng quay

TIER 3 (`quality=full&qaTier=3`), `aq=0` + `dynres=off`, trời quang, tầm nhìn xa + mật độ người cao (sự kiện `hp-graphics-change`), khử răng cưa MSAA của chuỗi hậu kỳ. Sidecar mỗi cảnh ghi `tier`, `gpu`, cỡ canvas, `quality.msaa`, `quality.shadowMap`, `quality.maxAnisotropy`, giới hạn GPU. Công cụ bỏ cảnh nếu: canvas vượt `MAX_RENDERBUFFER_SIZE`, MSAA không bật, hoặc cỡ canvas/pixel ratio đổi giữa chừng (lỗi `dynres`). Nếu Mac không dựng nổi 2160×2880: thêm `--size 1620x2160` (mọi cỡ co 0,75, không phóng to).

Game không có cờ chọn cỡ bản đồ bóng hay lọc bất đẳng hướng riêng: cả hai đi theo TIER; sidecar ghi giá trị thật để đối chiếu.

## 7. Phương án phụ 16:9 và những gì chưa kiểm

16:9 (1920×1080): cùng đường máy, ống kính tính lại theo khung ngang; khung chia thành ba cột đứng 632×1080 (quay 720×1080), f06 có đường máy riêng (`alt`). Chưa dàn lại bố cục cho từng nhịp như bản 3:4.

Chưa kiểm được ở đây (không được mở trình duyệt GPU trên laptop), phải xem ở bản nháp đầu tiên trên Mac:

1. Hai cánh cổng lớn có mở không; khe hở thật khi máy lọt cổng.
2. Thẻ tên + niên khoá có hiện với avatar gieo cục bộ không, và cao bao nhiêu px ở bản 1080×1440.
3. 12 người có đứng đúng mặt bục không (`lift` 0,8 m).
4. Đèn có lan mượt khi tua giờ ở f07 không; nếu thấy bật giật: quay f07 hai lần (giữ `timeRel` ở −0,14 và ở +0,5) rồi hoà chồng hai bản — đường máy tất định nên hai bản khớp từng khung.
5. Ban đêm có vùng nào cháy trắng không (thẻ tên, phướn, viền đèn).
6. Bản dựng có lớp trang trí "Chàm phượng" (8 cảnh `needs: tribute-dressing`).
