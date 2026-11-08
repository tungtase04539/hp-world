# NPC5 — hợp đồng nguồn D4 (NK1a)

D4 được nhập nguyên byte vào `content/v2/npc_looks.json`, `content/v2/look_kit.json`, `content/v2/player_outfits.json`, `docs/v2/design/D4/SPEC.md` và đúng 19 SVG dưới `assets/v2/D4/`. `content/v2/npc5/source_contract.json` ghim SHA-256 của 27 tệp nguồn, 23 tệp nhập và bốn điểm tham chiếu của BASE. Generator D4 chỉ sinh JSON/SVG/SPEC; các hash đối chiếu văn bản chuẩn hóa CRLF thành LF, còn tệp nhập giữ byte của bản được duyệt.

Catalog có 32 mặt, 26 tóc, 19 áo quần, 26 overlay, 9 giày dép, 16 mũ, 5 phụ kiện mặt và **69 đạo cụ**, đúng thứ tự `kit.props`. Theo quyết định điều phối 08/11, số tổng trong văn xuôi D4 là lỗi đánh máy; không tạo thêm thiết kế. `worldProps` và các vật phẩm gốc có owner riêng không thêm vào catalog đạo cụ này.

`bindings` nối `looks.npcs[].n` với `npc_index.rows[].row`, rồi kiểm ID `npc.nNN_*`, sex/gender và zone. Tên hiển thị không tham gia join. D4 `extra.alias`, `legacyIds` và `legacyRefs` được giữ riêng. Hàng 1 nối `guide` với `npc.n01_linh`, hai alias `linh_sang`/`linh_toi`; hàng 40 nối `florist` với `npc.n40_ba_nam`, alias `39` có loại `voice_role`, không biến số 39 thành hàng NPC.

G13a ghi `lookKitId = bindings[].d4Id`; ID canonical của NPC vẫn là `bindings[].canonicalId`. NK1a không sửa `npc_index.json`, profile G13a hoặc converter đang trả `lookKitId:null`.

G2 nhận 20 bộ đồ trong `player_outfits.json`, gồm biến thể Thợ cả đổi trim và thêu `craft_mark`. Bộ đồ dùng mặt/tóc/da do người chơi chọn. `cosmetic_only:true`, `gameplay_modifiers:{}` bắt buộc; không sao chép identity NPC. Các khoảng lookId 64..83 và 96..115 là **đề xuất**, chưa cấp phát wire ID. Giá, mở khóa, cấp nghề và kho đồ thuộc G0/G2; tài liệu này không cấp vật phẩm hay lợi thế gameplay.

| G18 origin | Cosmetic D4 | SVG | Owner tích hợp |
|---|---|---|---|
| Sinh viên | `camera_classic` bản `old`, S_CHEST/S_RH | `origin_camera_old.svg` | G18, actor/prop owner |
| Dân chài | `fishing_rod`, màu và kích thước §13; hộp mồi thuộc thiết kế riêng | `origin_bamboo_rod.svg` | G18/D5; giữ tách hold câu cá/diều |
| Dân văn phòng | xe đạp thế giới D7 | `origin_bicycle.svg` | G18/D7 |
| Thợ cảng | O12 kem + W04 ngà, mặc trên bộ đồ của người chơi | `origin_hardhat_gloves.svg` | G18/wardrobe |
| Người bếp quê | cuộn dao; chỉ mở tại bếp, không rút ngoài đường | `origin_knife_roll.svg` | G18/kitchen prop |
| Tài xế | thẻ khóa/voucher; ba dấu ngày là HTML/CSS | `origin_rental_key.svg` | G18/D7/wallet |

Sáu dòng là handoff mỹ thuật, không phân bổ ID mới, số lượng inventory hoặc điều kiện kinh tế. Activities, Board host API v1 và hold câu cá/diều giữ nguyên.

Shader dùng 16 slot 0..15. Mảng `npc_looks.slots` chỉ có 13 nhãn mô tả; `slotHex` còn thiếu slot 12..15 và có null. Consumer dùng `palette.slots`/`palette.looks`, không lấy mảng mô tả làm layout shader. Slot 12 là màu pattern theo công thức D4; null không dùng có fallback ngà. Slot 13..15 lấy **triplet vật liệu của từng prop**; prop thứ hai có triplet riêng, không mượn màu của prop thứ nhất. Producer phải bind palette theo prop khi vẽ; `expandPalette(look,kit,propId)` trả 16 slot cho draw đó, không thể dùng triplet của prop1 cho cả hai. Hex ở nguồn là sRGB, đổi sang linear đúng một lần trước uniform. GarmentTint cần mask RGBA và luma; PartTint chứa luma ở alpha. Mọi mask, luma, pattern, mip và impostor đều là allocation texture phải tính.

12 socket có tên/bone/offset chính xác trong `sockets`; offset là mét trong bone space của nam 1,70 m, scale theo actor. S_RH/S_LH dùng `setHold`, grip 23 mm; prop BH phải có node `grip_L` để IK tay trái. `propBindings` dịch mô tả socket D4 thành các tên này. Không coi offset là tọa độ thế giới hoặc tự đổi tên bone. N1 hiện hành có 24 joints cho mỗi giới tính, không dùng prototype 55 joints.

11 morph mặt có khoảng −0,8..0,8, riêng `eyeH`/`sag` 0..0,8; ba build morph 0..0,7. `morphs.faceSculptLimitMm` giữ giới hạn D4. Full/lite của mỗi part phải là một cặp tương hỗ. Các primitive skinned dùng cùng joint/bind của profile theo sex, trọng số mỗi đỉnh tổng 1. Kiểm tra nguồn và buffer không thay chứng nhận fit/skin poke-through khi animation.

L0 ≤8.000, L1 ≤2.000 tam giác cho **mỗi** look/trạng thái, cộng body+head, áo nền, class B, tóc, mọi overlay, giày, mũ+phụ kiện mặt và cả hai props. Cả trần category §8 và trần thấp hơn của từng hàng kit đều áp dụng. Giày tiêu category garment; phụ kiện mặt tiêu headwearFace; prop2 tiêu props. `cap:null` nghĩa D4 không có số riêng và phải tiêu tổng category/tổng assembled; không phải quota mới. Class B L1 dùng trần hàng và tổng assembled, không tự gán một trần category. G09 tied chỉ có số 300 ở mô tả hero; không suy thêm quota L0/L1.

T0/1/2/3 lần lượt ≤16/32/64/96 MiB texture resident; payload NPC đầu ≤2.097.152 byte ở T≤1, ≤4.194.304 ở T≥2. Hero ≤0/1/2/4, cache reserve 0/4/8/24 MiB. Texture dùng chung được đếm một lần theo `allocationId`; hai allocation khác nhau chứa cùng bytes vẫn tính hai lần. Chuyển trạng thái tính hợp old/new texture và reserve hero LRU. Atlas phải có mip đầy đủ, các tile cộng gutter không chồng ở mọi mip sampler sử dụng; sampler clamp trước khi gutter sụp, nhưng bộ nhớ tail mip vẫn cộng đủ.

CLI từ gốc repo:

```sh
node tools/npc5/check_kit.mjs --mode source --input content/v2/npc5/source_contract.json --out <receipt.json>
node tools/npc5/check_kit.mjs --mode family --input <manifest.json> --out <receipt.json>
```

Mọi mode nhận `--input`/`--out`, trả exit 1 nếu có violation, receipt `{ok,errors,metrics,attestation}`. `source` chỉ xác nhận nhập nguồn; `family` kiểm phần khai báo, `pilot` còn đòi sáu NPC đã chỉ định; `world` là evidence cảnh riêng. **Chỉ `bundle` được trả `full-bundle`**, sau khi đòi đủ 80 NPC, catalog mọi sex/LOD/full/lite và 69 prop không thiếu/lạ/trùng. Full bundle hợp lệ bằng fixture tổng hợp chỉ chứng minh validator, không chứng minh art thật hoặc bundle được sản xuất.

Library exports thuần: `validateKit(contract,{kit,looks,outfits,index,files})`, `validateBundle(manifest,{contract,kit,looks,outfits,index,files,mode})`, `residentBytes(textures)`. `files` là Map/object path→Uint8Array; không fetch, đọc đĩa hay chạy tool trong các hàm. Import module không có IO. `residentBytes` trả số byte hoặc ném lỗi khi allocation/mip không hợp lệ. Các validator trả lỗi có code và path; đầu vào sai cấu trúc không được coi là thành công.

Manifest `npc5-bundle/1` ghim `sourceContractSha256 = sha256(JSON.stringify(parsedContract))`; chứa `propIds`, `parts`, `textures`, `atlases`, `looks`, `profiles`. Mỗi part khai báo `id,kind,designId,sex,lod,variant,triangles,twinId,sockets,textureIds,morphNames,morphs,file`; `file={path,bytes,sha256}`. Part skinned còn có `skin={jointNames,inverseBindSha256}`. Validator đọc lại GLB nguyên bản (triangle primitives, accessor bounded, không external URI/compressed required extension), đếm tam giác và kiểm skin/morph. Packed producer phải cung cấp bản GLB đo được hoặc adapter owner ở lượt sau; không tự coi metadata là phép đo.

Texture khai báo `id,allocationId,role,width,height,format,layers,faces,mips,contentSha256,file,encoding`; mỗi mip là `{width,height,bytes}`. Encoding hỗ trợ `raw-mips` cho buffer kiểm thử/CPU, PNG 8 bit không interlace + `mipGeneration:"complete-gpu-chain"`, hoặc KTX2 có đủ level index và byte length chính xác, không supercompression. Basis/transcoded KTX2 cần decoder adapter của owner; validator hiện từ chối thay vì đoán allocation. `raw-mips` không phải chứng cứ asset sản xuất. Atlas khai báo `id,textureId,maxMip,tiles:[{id,mips:[{x,y,width,height,gutter}]}]` và texture có `samplerMaxLevel` bằng maxMip. `looks` dùng `{id:<canonical>,d4Id,states:[{key,parts:{full:{l0:[partId],l1:[partId]},lite:{l0:[partId],l1:[partId]}}}]}`. Các khóa trạng thái là `authoredStates` trong source contract, gồm tích hợp lạnh/mưa/riding/ceremony/night; part thay bằng painting có record zero-triangle rõ ràng với `integratedInto` trỏ đến body/garment cùng sex/LOD/variant có hình học thật và hiện diện trong cùng state. Hàng có cap bằng0 dùng `representation:"dropped"`; zero-triangle placeholder khác bị từ chối trong bundle.

Profile khai báo `id,tier,partIds,textureIds,heroTextureIds,transitionTextureIds,heroCount,heroInstances,heroLruReserveBytes,payloadFiles`. `partIds` là tập projected resident và gồm mọi part của state ở tier đó trong full bundle. `initialLookId` chọn payload đầu; `payloadFiles` phải bao các part WORK đầu và mọi texture nền. Hero/transition riêng cũng tính resident. `heroInstances` khai báo từng instance `{id,lookId,stateKey,partIds}` và phải khớp heroCount; partIds dùng LOD hero và đúng state. Full bundle còn khai báo `pages` A/B/C/impostor theo tier, có kích thước chính xác trong contract. Không cộng mọi GLB của 80 NPC thành payload đầu, và không dùng payload đầu thay projected residency toàn bộ.

Các rule nhận diện §10 được kiểm dữ liệu: uniqueness theo vùng và toàn bộ, có silhouette+colour tại30m/390px, tính lại luminance đêm hoặc cue authored hợp lệ, outfit không có identity. Dòng `visualStatus` chỉ là thiết kế: NK1o kiểm nhận diện trong game ngày/đêm/mưa; NK1p kiểm resident/payload/regression trên GPU thật. NK1a không đổi renderer/world/player/npc4, không phát hành GLB/PNG/KTX và không thay asset pin. Hai build D4 không cung cấp chứng cứ binary assets, A4 phần đó còn dành host asset lane.

Meshy: 0 credits of 1,878 (resets 24/11). Reason: kit parts must share the N1 24-joint skin, the A12 garment topology/UVs and the PackedTint masks; Meshy returns unrigged meshes with arbitrary topology and baked colour, unusable for class A/B, hair or overlays; hats/props are simple D4-dimensioned solids built procedurally. Any later Meshy use needs a new approach with a per-part credit estimate.

## Family manifest minimum

NK1c/NK1b/NK1e..j dùng `schema:"npc5-bundle/1"`, ghim `sourceContractSha256` như trên và khai báo ít nhất một trong hai mảng `textures`/`parts` khác rỗng. Giữ đủ các mảng `parts`, `textures`, `atlases`, `propIds`, `looks`; mảng không dùng để `[]`. NK1c chỉ có texture được để `parts:[]`; family có part vẫn khai báo mọi texture mà part tham chiếu, cùng full/lite twin và metadata kiểm tra tương ứng.

Chỉ `--mode family` cho phép `profiles:[]` hoặc bỏ trường `profiles`. Khi đó vẫn kiểm từng part/texture/atlas và tính toàn bộ texture theo `allocationId`, đủ mip, tối đa96 MiB (T3); bỏ vòng resident/payload theo tier và trả metrics gồm `profiles:0,declaredTextureBytes` (cùng `looks`). Có profile thì giữ nguyên mọi kiểm tra theo tier. Receipt vẫn là `{ok,errors,metrics,attestation}`, thành công chỉ nhận `family-subset`. `bundle` vẫn đòi80 look, đủ catalogue/69 prop và profile T0..3; `pilot` vẫn đòi sáu look, `world` vẫn cần profile và evidence cảnh.
