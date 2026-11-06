# E3bF — vòng cuối, chỉ C Trần Phú (2026-11-06)

**GO cho C theo các hợp đồng được giao:** test C thật đạt, hero/gate được giữ,
phạm vi và tính tất định đạt. Dữ liệu có 14 lô; runtime hiện 12/14 lô và thân
6 tầng. **Khối kính cận cảnh pano_231 vẫn còn:** đó là một cell tower riêng,
che hai lô đầu dãy. Không coi kết quả này là đã xoá toàn bộ khối kính trong ảnh.

Base thực tế: `7fd3c5f`, snapshot E3b được giao; commit phần sửa: `162aea0`.
Hộp không có `evidence/pieces/` hay lịch sử `350f4ef`. Dùng lại hình học trong
`tools/qa/e3b/tranphu_carve.mjs` còn giữ ở base; không tuyên bố đã áp lại patch
vắng mặt. Đầu vào `/work/attach/osm/` được chép vào các tệp tools gitignored.
Chuỗi base năm bước tái tạo đúng cả bốn hash E3b. Bằng chứng: `/work/evidence/e3bf/`.

## C — hình học và ảnh nguồn

Nhận diện **Trần Phú hotel block / OSM 737465374** bằng tâm diện tích và diện
tích geometry OSM, không dùng/copy thẻ name/brand. Carve sau splitRows, giữ
luật miễn trừ hero cho các khối khác. Trục là Phố Trần Phú, way 620759667.

| Đại lượng | Kết quả |
| --- | --- |
| Độ sâu sau facadeLine | 15 m |
| Chiều dài kế hoạch | 93,117933 m |
| Chia dải | 16 dải, khoảng 5,819871 m/dải |
| Lô giữ | 14; dải 6 và 7 không có tia nhà ống phù hợp, để trống |
| Tầng theo thứ tự lô giữ | 4, 4, 3, 3, 3, 4, 3, 3, 3, 4, 5, 4, 4, 5 |
| Thân sau carve | 7.866,47 m²; 6 tầng; fingerprint hotel_tower (7) → RS.HOTEL |
| Tâm thân | (693,697188; −228,179482) m |

Bề rộng lấy từ near/mid của pano_230/231 trong helper cũ. Ánh xạ lại riêng
các quan sát tube/tube_old/colonial 2–5 tầng trên từng lô bằng cửa sổ độ sâu
và trọng số chuẩn. 12 lô có near/mid; lô 11 và 12 chỉ có far (oi 14643 và
14642/14643), là giới hạn bằng chứng cần giữ rõ. Số tầng cuối khác bảng thử
cũ trong E3b_REPORT; không sao chép số 3–4 tầng cũ thay cho phiếu hiện tại.
Tia hotel_tower được nhìn qua riêng dải thấp mới để xét thân; các footprint
lân cận vẫn chắn. Thân có phiếu đủ cho 6 tầng và không thấp hơn nguồn OSM 5.
Chi tiết mỗi lô/oi/depth/floorsSure: `measurements.json`, `final1_dump_tranphu.json`.

## Hai hợp đồng được sửa

**Hero:** xuất `RB_HERO_CARRY_OSM['737465374:hotel']` với
`from=[6895,-2306]`, `to=[6937,-2282]` (dm). Gen_herokit chỉ dùng ngoại lệ này
khi chương trình là hotel và tâm keep cũ khớp from. Đích vẫn phải khớp tâm
footprint trong 0,6 m; generator kiểm thân chứa điểm keep gốc. Không dùng RB
index làm danh tính, không đổi carry store hay danh sách retired, không sửa
`audit/herokit_keep_v1.json`.

`keepGone=2`, `keepRetired=2`, `keepUnexplained=0`; check_herokit **722/722**.
Kiểm kê 429 dòng: 293 kept, 102 replaced by photo, 12 duplicate building,
20 carried, 2 retired. Hero ngoài đĩa và toàn bộ carry store giống base.

**Cổng/tường:** lỗi ở bước **13b**, do nhóm bằng chứng theo building index
sau chia lô. Trace cuối: pano_230 h090 trúng **lô 12**, h180 trúng **thân**;
mỗi nhóm riêng chỉ có một view nên không sinh tường. Cổng loại 1 vốn là
cổng mặc định của tường, `ev=0`, mất theo tường. Không phải lô đè tâm cổng:
mép lô gần nhất cách tâm cổng **4,900212 m** sau lượng tử.

Gộp hai view dưới cùng khu đất OSM 737465374, dùng span footprint cha cho
tường; phép thử buildingAt vẫn xét hình học lô/thân mới. Vì không có lô đè
ô cổng, không cần cắt ngắn dãy hay ghim output cổng bằng tay. Kết quả nguyên tuple:

```text
gate: [651.26,-263.68,-0.9648,4.58,1,0,0,1]
wall: [1,1,642.58,-251.15,659.95,-276.22]
```

**Toàn bộ** 212 cổng (173 kind-1) và 473 dãy tường bằng base, kể cả trong đĩa.
Test mới kiểm tuple gate/wall và quét ô cổng cộng 0,5 m mỗi đầu không bị nhà phủ.

## Phạm vi và tính tất định

44.042 → **44.056 RB**: thay một footprint cha bằng một thân và 14 lô.
So theo tâm/đỉnh/thuộc tính: added 15, removed 1, changed 0 nhà còn lại.
Mọi đỉnh của các footprint thay đổi nằm trong đĩa (690,−245), r=110.
Các phần #8 bệnh viện, B, D và quy tắc hero khác giữ như base.

Thêm đa giác làm dịch ID vì RB01 ghi đa giác trước chữ nhật. Đưa lô mới ra
đuôi mục đa giác, chuyển đúng 14 chữ nhật **trong đĩa Trần Phú** xuống đuôi
mục chữ nhật để bù. Không thay thuật toán D; 71 mục nội thất giữ nguyên cả
ID và dữ liệu. Chuỗi **4.807 footprint r>1600** (gồm cả 22 ngoài r1750) giữ
nguyên thứ tự, geometry, cạnh, thuộc tính và fingerprint; payload CITYX không sửa.

`verify_fix.mjs` so toàn bộ các hợp đồng với snapshot base, ghi `contracts.json`
và `diff.json.gz`. `audit/facade_fp.json`, `js/view_evidence.js`, tệp keep đều
byte-identical. Hai lượt chuỗi cuối giống byte ở **4 output và 13 dump**:

| Output | SHA-256 cả hai lượt cuối |
| --- | --- |
| audit/facade_fp.json | 58ddc3f9ea321d51af1c114dc04db129432394ce8a3266c16a698e4d04dd2314 |
| js/buildings_real.js | 6bdec7763c879fa7ff9d95eae67e98a3558b2ffc2ea5e7d8d9f89f556a89eaec |
| js/herokit_data.js | 10bf08d9c0c527a0097e79a323f6d9f9e280eeac2e13386daa6755294c1ec7de |
| js/view_evidence.js | 723ba8aae2b2ee2ef7f8c84a6f01b4764b8c798e9e83fe2f28963d7bdc69fa04 |

## Kiểm thử và ảnh

| Kiểm tra | Kết quả |
| --- | --- |
| E3b: C thật, bốn test cũ, test cổng mới | 6/6, không TODO |
| E3b + wave7_data | 16/16; keepGone vẫn pinned ==2; wave7_data không sửa |
| wave7_herokit, wave7_rest, discover, discover_review | 15/15 |
| check_herokit | 722/722 cả hai lượt |
| waterbfs | 5/5 |
| game-shot, góc chính xác | PASS; 0 pageerror, 0 console error, 0 JS/GLB lỗi cuối |

Lệnh chính (không cài phụ thuộc):

```sh
bash tools/qa/e3b/chain.sh --dump /work/evidence/e3bf/final1_dump.json
bash tools/qa/e3b/chain.sh --dump /work/evidence/e3bf/final2_dump.json
node --test tests/e3b_buildings.test.mjs tests/wave7_data.test.mjs
node --import ./tests/net/register.mjs --test tests/wave7_herokit.test.mjs tests/wave7_rest.test.mjs tests/discover.test.mjs tests/discover_review.test.mjs
node tools/qa/e3b/verify_fix.mjs /work/evidence/e3bf
```

Ảnh được chụp bằng `/opt/box/game-shot.mjs`, Chromium 156, TIER 1,
SwiftShader, asset lite, 800×450, 10:00. Một Chrome mỗi lần. Dùng hook camera
QA hiện có để cố định mắt nhìn và ẩn UI; không sửa renderer hay nguồn runtime.

- `shots-exact/01.png`: pano_231 **(685,4; −323,9), h180**, Y=4,2, FOV=60°.
- `shots-exact/02.png`: trực giao từ trên, tâm (682;−249), nửa chiều dọc 62 m.
- `shots-exact/summary.json`: lỗi JS/request/GLB và kết quả chính thức.
- `runtime_exact.json`: thân sống 6 tầng, 12/14 lô sống; `diag=[]`.

Lô 14/15 có tâm trong claim box loại cell ở (704,365872;−287,613889),
hx=32,922986, hz=16,599689, rot=−0,463648; phần phủ 95,652174% và 100%.
Cell tower giữ trong world có tâm (704,8;−290,1). Ray của phần kính cận cảnh
chạm mesh ngoài fabric RB (`fabricAt=-1`). Vì vậy ảnh vẫn còn khối kính và
chỉ hiện 12 lô, vẫn vượt ngưỡng ≥5 của C. World/cellsink/renderer giữ nguyên
theo phạm vi giao. Không tuyên bố 14/14 lô hiện hay khối kính đã được xoá.

Đối chiếu runtime base bằng cách phục vụ đúng hai module buildings_real và
herokit_data từ snapshot, giữ mọi module/asset khác: `shots-base/01.png`,
`runtime_base.json`, `cell_parity.json`. **Cell hull, claim box và hai phần
phủ đều bằng candidate**, camera cùng (685,4;4,2;−323,9)/h180; base cũng
0 lỗi JS/request/GLB cuối. Đây là khối kính có sẵn được giữ theo phạm vi,
không phải một khối mới phát sinh khi carve.

Lượt đầu `shots/` được giữ nguyên: camera bị va chạm đẩy lệch 2,44 m và
`runtime.json.pass=false` vì phép kiểm bổ sung yêu cầu 14/14 sống. Ảnh cuối
`shots-exact/` sửa đúng camera, không giấu tình trạng hai lô. Không dùng
thời gian khung CPU để kết luận hiệu năng; không tuyên bố toàn suite/GPU đạt.

Optional S bỏ qua: dữ liệu STYLE/ROOF/FLAG không có cờ podium hai tầng với
palette sáng riêng; không mở phạm vi renderer hoặc thay bệnh viện.

STATUS: GO — C theo hợp đồng E3bF; giới hạn cell tower/12 trên 14 lô được ghi rõ.
