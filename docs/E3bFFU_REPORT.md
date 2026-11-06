# E3bFFU — Trần Phú hotel block / OSM 737465374 (2026-11-06)

Sửa trong đĩa (690, −245), r=110 m. Hotel hero chỉ còn ở thân 6 tầng; điểm
tiêu bám footprint của chính nhà. Thu riêng đế kính của cell kế cận để hiện
14/14 lô và bỏ tường kính sát camera pano_231 h180.

Base thực tế của hộp: `5526872` (snapshot được giao, E3bF đã có trong cây).
Candidate là commit chứa báo cáo này. Không suy diễn lịch sử host vắng mặt.
Bằng chứng và script tái lập: `/work/evidence/e3bffu/`; ảnh và runtime:
`/work/evidence/shots/e3bffu-*/`. Không cài phụ thuộc, không gọi tác tử con.

## Hero, focus và hợp đồng giữ

`tools/gen_herokit.mjs` đối sánh thân bằng khóa
`RB_HERO_CARRY_OSM['737465374:hotel'].to`, không dùng chỉ số RB làm danh tính.
Trong đĩa, chỉ thân này nhận chương trình hotel ở cả ba luồng ảnh/carry/keep.
Bỏ dòng hotel `[6583,-2567,6,…]` trên lô 3 tầng (RB 10458 của snapshot này).
Không chuyển thành store khi thiếu quan sát cửa hàng thích hợp; lô vẫn dựng
bằng vân tay nhà phố. Tổng HERO 722→721; tám hero còn lại trong đĩa có bảy
focus được sửa, giữ nguyên chương trình/màu/cờ/mặt nạ của chúng.

Focus được chiếu lên đoạn biên gần nhất của chính footprint rồi làm tròn dm.
Sai số lớn nhất cuối cùng **0,036871 m**, dưới assertion 1 m. Hotel giữ đổi
(659,5;−249,9) → (659,6;−249,8). Đo từ geometry Float32 hiện tại: điểm cũ
cách tâm thân khoảng 40 m nhưng chỉ cách biên **0,103698 m**; không coi
khoảng cách đến tâm là khoảng hở đến footprint. Các focus khác gồm store
(661,7;−261,4) cũng được chiếu lên biên của chính lô.

Hai test mới trong `tests/e3b_buildings.test.mjs` kiểm hotel chỉ ở thân và
mọi focus trong đĩa cách biên ≤1 m; hotel carry còn chịu trần sai số lượng
tử √2×0,05 m. Cả hai đỏ khi chạy trên output base, xanh sau sinh lại.

`keepGone=2`, `keepRetired=2`, `keepUnexplained=0`; `check_herokit` **721/721**.
429 keep: 293 kept, 102 replaced by photo, 12 duplicate building, 20 carried,
2 retired. 713 hero ngoài đĩa giữ nguyên toàn bộ tuple và thứ tự.

## Cell, claim và hình ảnh

Sửa duy nhất block cb9 trong `js/world.js`. Đế kính rộng 60→28 m được thu
về chân tháp tại local (12;−2); tấm kính 56→26 m, góc cong bán kính 10→4 m.
Collider và FEATURED_CLEAR đi cùng hình mới. Tháp 24 tầng được giữ.
Không thêm ngoại lệ hay đổi thuật toán trong `js/cellsink.js` / `js/claims.js`:
claim tự sinh từ geometry đã thu.

| Đo ở runtime | Base | Candidate |
| --- | --- | --- |
| Diện tích hộp claim cell | 2186,045 m² | 877,829 m² |
| Tâm hộp claim | (704,365872;−287,613889) | (714,917197;−287,181529) |
| Nửa cạnh hx / hz | 32,922986 / 16,599689 m | 16,342025 / 13,429008 m |
| Lô 14: phần claim phủ | 95,652174% | 0% |
| Lô 15: phần claim phủ | 100% | 0% |
| Số lô của dãy còn sống | 12/14 | **14/14** |

635 claim khác và 248 cell giữ khác khớp toàn bộ thuộc tính với base (bỏ
trường số thứ tự claim khi đối chiếu). Việc thu claim còn làm sống lại bốn
footprint lân cận trong đĩa, ngoài hai lô cuối. Số đo từng footprint và phép
đối chiếu nằm trong bằng chứng runtime; không thay dữ liệu RB của chúng.

Chụp qua `/opt/box/game-shot.mjs`; wrapper trong evidence chỉ thêm camera
QA chính xác, ẩn UI và đọc geometry/claim. Chromium 156, SwiftShader, TIER 1,
asset lite, 800×450, 10:00; một Chrome mỗi lúc. Pano_231: mắt nhìn
**(685,4;4,2;−323,9), h180, FOV 60°**; top-down: tâm (682;−249), half=62 m.
Không dùng teleport bị collision đẩy lệch làm vị trí camera cuối.

Ảnh cuối: `/work/evidence/shots/e3bffu-review/01.png` (pano_231 h180),
`02.png` (top-down), `summary.json`, `runtime.json.gz`, `sources.json`.
Base replay phục vụ nguyên module world/herokit_data từ snapshot đã lưu:
`/work/evidence/shots/e3bffu-base-clean/`; camera/tier/giờ/asset giống candidate.
`runtime-contracts.json` đối chiếu mọi claim, cell giữ và toàn bộ 44.056 cờ dead.

Art review xem trực tiếp pano h180 và top-down: mảng kính tiền cảnh đã nhường
chỗ cho nhà phố; biển ở các dải tầng trệt/tầng một, không còn hotel hero trên
lô 3 tầng. Dãy giữ các mặt kem/trắng/xám và nhịp cao thấp 3–5 tầng, thân 6
tầng phía sau; top-down xác nhận hai lô cuối có mái và không bị đế kính phủ.
Màu và độ cao từng lô giữ theo dữ liệu ảnh E3bF. Không có ảnh gốc kèm theo
lượt này để chấm độ giống ảnh tuyệt đối; dùng mô tả pano đã cam kết làm
đối chiếu nội bộ. Optional low không thêm đổi màu theo suy đoán.

## Tính tất định, phạm vi và kiểm thử

Hai lượt đầy đủ năm bước trùng **4 output và 13 dump**. `js/buildings_real.js`
giống byte với base: toàn bộ footprint, tầng, fingerprint, nội thất, carry,
212 cổng và 473 dãy tường giữ nguyên, kể cả tuple cổng kind-1
`[651.26,-263.68,-0.9648,4.58,1,0,0,1]`. Phần world ngoài cb9 giống byte.

Ba tệp cấm sửa giữ nguyên SHA-256. `js/view_evidence.js` là đường dẫn thực tế
của view_evidence trong repo này.

| Output / input bảo vệ | SHA-256 cuối |
| --- | --- |
| audit/herokit_keep_v1.json | 78fe351ebdfa5b3d352dae511a422c599453e6442fea06788706669abe37ffc8 |
| audit/facade_fp.json | 58ddc3f9ea321d51af1c114dc04db129432394ce8a3266c16a698e4d04dd2314 |
| js/buildings_real.js | 6bdec7763c879fa7ff9d95eae67e98a3558b2ffc2ea5e7d8d9f89f556a89eaec |
| js/herokit_data.js | 39c0916d4fd4a9e291d9b3e61068f264d9f89b222996f559ece03e999dce1f72 |
| js/view_evidence.js | 723ba8aae2b2ee2ef7f8c84a6f01b4764b8c798e9e83fe2f28963d7bdc69fa04 |

| Kiểm tra | Kết quả |
| --- | --- |
| E3b + wave7_data | **18/18**, không skip/TODO |
| wave7_herokit, wave7_rest, discover, discover_review | **15/15** |
| check_herokit ở cả hai chuỗi | **721/721** |
| keep_fates | 429 có số phận, 0 unexplained |
| waterbfs | **5/5** |
| Static contracts, phạm vi và so hash | PASS |
| Runtime: 635 claim / 248 cell khác, cờ dead ngoài đĩa | Giống base |
| Game-shot pano/top-down | PASS, 0 pageerror/console error/JS/GLB lỗi cuối |

Lệnh chính:

```sh
bash tools/qa/e3b/chain.sh --dump /work/evidence/e3bffu/final1_dump.json
bash tools/qa/e3b/chain.sh --dump /work/evidence/e3bffu/final2_dump.json
node --test tests/e3b_buildings.test.mjs tests/wave7_data.test.mjs
node --import ./tests/net/register.mjs --test tests/wave7_herokit.test.mjs tests/wave7_rest.test.mjs tests/discover.test.mjs tests/discover_review.test.mjs
node /work/evidence/e3bffu/verify.mjs
node /work/evidence/e3bffu/verify-runtime.mjs
node tools/qa/e3b/keep_fates.mjs . /work/evidence/e3bffu/keep-fates.json
node tools/waterbfs.mjs
node /work/evidence/e3bffu/shoot.mjs --name e3bffu-review --path '/index.html?quality=lite&assetsrc=pages&aq=0&labels=0' --time 10 --teleport '685.4,-323.9,-3.141592653589793,0,0.1' --shots 2 --every-s 15 --w 800 --h 450 --hud off --settle-s 20 --frames 0
```

JSON lớn được gzip trong evidence; hash dump đối chiếu trên byte JSON gốc.
Các verifier trong evidence đọc cả bản JSON thường và `.json.gz`.

Giới hạn: ảnh CPU chỉ kiểm chức năng/hình ảnh, không đo GPU/perf; không chạy
tour GPU Windows trong hộp. Lỗi launch đầu tiên của wrapper (import từ data
URL) và lượt test đọc output trước khi generator xong được giữ trong log;
đã sửa harness/thứ tự và chạy lại thành công. Không sửa runtime để giấu lỗi.

STATUS: GO — E3bFFU trong đĩa Trần Phú; kiểm GPU/perf ngoài phạm vi lượt này.
