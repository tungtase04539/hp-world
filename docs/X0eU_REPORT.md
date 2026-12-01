# X0eU — KTX2 tier split, kiểm chặn tích hợp (06/11/2026)

**NO-GO theo điều kiện cấm sửa `js/gfx/materials/library.js`.** Pool XB3 chốt format trước khi tải row và gộp ETC1S/UASTC vào cùng pool. Giữ target pool cũ khiến UASTC albedo không đạt RGBA45 trên ETC2/BC3; dùng target riêng cho UASTC lại bị pool từ chối. Không thể nghiệm thu đầy đủ TIER 2–3 chỉ qua hai hook được phép mà vẫn giữ các pool/material khác đúng hợp đồng.

Đã dừng theo nhánh NO-GO của task, **không sửa library.js, không xuất/publish asset hay đổi pin**. Commit chỉ gồm báo cáo, ghi chú pipeline và KNOWLEDGE. Mã thử nghiệm, allowlist đề xuất, kiểm thử bổ sung và KTX2 nằm ở `/work/evidence/x0eu/`, không được đưa vào mã sản xuất. Không cần chủ dự án duyệt lại; đây là báo cáo chặn theo phạm vi đã giao.

## Đầu vào và phạm vi allowlist

Primer được đọc đầu tiên. Base hộp: `9d67194` (archive, không có ancestor/pin assets-storage); chỉ có primer + X0e-in gồm 11 PNG mẫu/index/listing/encoder. Đã đọc các báo cáo X0e/X0eFFU/X0eFFUFU, code pipeline/runtime/TIER và kiến thức KTX2 liên quan. Không cài gói, dùng mạng, tạo tác tử con, đổi GLB hoặc sửa tệp bị cấm.

**Dữ liệu gốc có bảy phép đo lỗi trên hai UID, không phải bảy UID FULL.** Bảng lịch sử dưới đây lấy nguyên số đã công bố trong X0eFFUFU; UASTC LITE là thử nghiệm cũ, không phải biến thể điện thoại được đề xuất phát hành.

| UID | Profile | Variant/mip | ETC1S4 RGBA dB | UASTC2/no-RDO RGBA dB lịch sử |
|---|---|---|---:|---:|
| XD5/door_grille_folding_a | T3 | full/0 | 44.185 | 51.940 |
| XD5/door_grille_folding_a | T2 | full/0 | 44.185 | 51.940 |
| XD5/door_grille_folding_a | T2M | lite/0 | 44.646 | 51.181 |
| XD5/door_grille_folding_a | T1 | lite/1 | 44.302 | 50.055 |
| XD5/trim_civic | T1 | lite/1 | 43.796 | 52.123 |
| XD5/door_grille_folding_a | T0 | lite/1 | 44.302 | 50.055 |
| XD5/trim_civic | T0 | lite/2 | 42.152 | 51.576 |

Candidate dùng đúng hai UID trên trong trường `encoder.albedoUastc.uids` của **policy texture hiện có** `tools/gfx/tex_rules.json`, không tạo định dạng allowlist riêng. Level 2, RDO false; UASTC chỉ bổ sung ở FULL albedo, giữ nguyên ETC1S full/lite và NRAO. Parser/encoder/verifier từ chối UID khác, duplicate/malformed policy và UASTC albedo LITE. Allowlist chưa được commit vì chặn tích hợp bên dưới.

Trong phép đo mới ở các mip thực dùng trên BC7:

| UID | FULL mip/profile | ETC1S4 RGBA dB | UASTC2/no-RDO RGBA dB |
|---|---|---:|---:|
| XD5/door_grille_folding_a | 0 / T2,T3 | 44.184508 | 51.939563 |
| XD5/trim_civic | 0 / T3 | 54.762209 | 54.024568 |
| XD5/trim_civic | 1 / T2 | 46.412265 | 53.129381 |

`trim_civic` FULL vốn đạt BC7 ở hai mip T2/T3; lỗi lịch sử của trim nằm ở LITE. Vì vậy không nhận rằng đã tìm thấy bảy row FULL lỗi hay tự thêm UID ngoài dữ liệu. Candidate hai UID là phép thử theo nhóm grille/trim được chỉ định, chưa phải allowlist phát hành đã giải quyết mâu thuẫn dữ liệu này.

## Chặn tại pool và bằng chứng chất lượng

`library.js:35` tạo pool bằng `predictFormat(pair.sourceKind,caps)`; `library.js:46` nhóm theo map kind/kích thước, không theo encoding; `pool.js:41` từ chối source khác format. Ví dụ GPU có ASTC+ETC2: ETC1S albedoA chọn ETC2, UASTC chọn ASTC. Hai format không cùng một array. Đổi `predictFormat` toàn cục sẽ đổi pool/target của các row ETC1S khác và cần đánh giá lại residency; không dùng cách đó để né ranh giới ownership.

Candidate thử giữ target pool cũ bằng decoder UASTC giới hạn capability. Chức năng tải/upload/array hoạt động, nhưng **gate chất lượng trượt thật**:

| UID FULL L0 | BC7 RGBA dB | ETC2 RGBA dB | BC3 RGBA dB | ASTC 4×4 RGBA dB |
|---|---:|---:|---:|---:|
| XD5/door_grille_folding_a | 51.939563 | 38.367864 | 41.009628 | 61.909413 |
| XD5/trim_civic | 54.024568 | 39.267165 | 41.880566 | 57.044868 |

Đây là raw GPU RGBA8 so với direct RGBA32 của **cùng file UASTC**, đủ bốn kênh, không so nguồn PNG để thay gate. ETC2/BC3 còn trượt ở L1/L2: grille ETC2 min34.220015 / BC3 min38.735573 dB; trim ETC2 min38.074227 / BC3 min40.126843 dB. RGBA32 roundtrip giống byte. ASTC L0 đạt nhưng dùng nó trong pool ETC2 hiện tại bị từ chối; BC3-only cần target khác hoặc chính sách được chốt, không chỉ đổi encoder.

Một Chromium/SwiftShader mỗi lúc, WebGL2, không blending/dither hoặc premultiply, không suy luận FPS/hiệu năng GPU. Target ETC2/BC3/ASTC được chọn rõ cho phép kiểm chức năng trên extension phần mềm; không nhận là nghiệm thu thiết bị thật. `target-readbacks.json` + `targets/*.gz` giữ GPU/RGBA32, SHA nguồn/buffer và số đo L0; `target-audit.json` giữ cả L0/L1/L2. `verification.json` + 36 cặp readback gzip kiểm BC7 cho 12 file mẫu. Bộ đọc lại hash/số đo được lưu ở `audit-readbacks.json`.

Gate nguồn vẫn tách biệt: UASTC FULL mới đạt luma/coverage nguồn L0/L1/L2, RGBA BC7 min50.006735 dB ở grille /52.111098 dB ở trim. Không thử RDO vì cấu hình owner yêu cầu đã đủ ngân sách. ETC1S effort5 và normal research cũ không được chạy lại.

## Diff library.js tối thiểu cần cho lượt tiếp

Không áp dụng diff này. Đây là **các hook tối thiểu cần thay trong tệp đang khóa**, không phải bản vá phát hành độc lập. Helper `texturePoolPlan` và tùy chọn `load(...,{target})` là API đề xuất để thực hiện trong các hook texture được phép sau khi owner XB3 tích hợp:

```diff
--- a/js/gfx/materials/library.js
+++ b/js/gfx/materials/library.js
@@ -1,7 +1,8 @@
 import { BufferAttribute,InstancedBufferAttribute,BoxGeometry,Mesh,InstancedMesh,BatchedMesh,Scene,Group,Matrix4 } from 'three';
 import { BUDGET,budgetFor } from '../budget.js';
 import { createTextureSystem } from '../textures.js';
-import { pickVariant,predictFormat } from '../tex_formats.js';
+import { pickVariant,predictFormat,texturePoolPlan } from '../tex_formats.js';
+import { TIER } from '../../device.js';
 import { createTokens,rowVariant,poolPlan } from './tokens.js';
 import { createPool } from './pool.js';
 import { createChunks } from './chunks.js';
@@ -32,7 +33,7 @@
   const capacity=capacityFor(pair);if(!capacity)throw Error('Texture pool overflow (no capacity reserved): '+pair.key);
   const fallback=pair.fallback,flatSlots=['albedo','albedoA'].includes(pair.mapKind)?2:0;
   const aniso=Math.min(policy.runtime.anisotropy[profile],renderer?.capabilities?.getMaxAnisotropy?.()??policy.runtime.anisotropy[profile]);
-  pair.color=createPool({key:pair.key,capacity,profile,renderer,w:pair.w,h:pair.h,levels:pair.levels,target:predictFormat(pair.sourceKind,caps),mapKind:pair.mapKind,fallback,flatSlots,withTable:pair.mapKind!=='mask',anisotropy:aniso,releaseCpuAfterUpload:true});
+  pair.color=createPool({key:pair.key,capacity,profile,renderer,w:pair.w,h:pair.h,levels:pair.levels,target:pair.target??predictFormat(pair.sourceKind,caps),mapKind:pair.mapKind,fallback,flatSlots,withTable:pair.mapKind!=='mask',anisotropy:aniso,releaseCpuAfterUpload:true});
   if(pair.nrao)pair.normal=createPool({key:pair.nraoKey,capacity,profile,renderer,w:pair.w,h:pair.h,levels:pair.levels,target:predictFormat('nrao',caps),mapKind:'nrao',fallback,withTable:false,anisotropy:aniso,releaseCpuAfterUpload:true});
   if(flatSlots)for(const [i,row]of Object.values(flatRows).entries())pair.color.setParams(capacity+i,tokens.layerParams(row,profile));
   renderer?.initTexture?.(pair.color.texture);if(pair.normal)renderer?.initTexture?.(pair.normal.texture);
@@ -43,7 +44,7 @@
   if(texManifest?.rows?.length&&!textureSystem){if(!renderer)throw Error('Renderer required for KTX2');textureSystem=createTextureSystem({renderer,profile,budget:{profiles:BUDGET,rules:policy},manifest:texManifest});ownsTextures=true;}
   if(textureSystem){await textureSystem.ready;caps=textureSystem.info().caps??{};}open();
   const extraMipSkip=residencySet()?.extraMipSkip??0;
-  for(const row of all){const plan=poolPlan(row,profile,catalog,extraMipSkip);let pair=pairs.get(plan.key);if(!pair){pair={...plan,rows:[],resident:[],loading:new Map(),color:null,normal:null};pairs.set(plan.key,pair);}pair.rows.push(row);rowPairs.set(row.uid,pair);}
+  for(const row of all){const plan=texturePoolPlan(poolPlan(row,profile,catalog,extraMipSkip),manifestRows.get(row.uid),{tier:TIER,caps});let pair=pairs.get(plan.key);if(!pair){pair={...plan,rows:[],resident:[],loading:new Map(),color:null,normal:null};pairs.set(plan.key,pair);}pair.rows.push(row);rowPairs.set(row.uid,pair);}
   if(![...pairs.values()].some(p=>p.mapKind==='albedo'||p.mapKind==='albedoA'))pairs.set('albedo:4x4',{key:'albedo:4x4',mapKind:'albedo',sourceKind:'albedo',w:4,h:4,levels:1,file:'lite',nrao:profile!=='T0',nraoKey:'nrao:albedo:4x4',rows:[],resident:[],loading:new Map()});
   for(const pair of pairs.values()){
    pair.fallback=!texManifest||pair.rows.some(r=>{const m=manifestRows.get(r.uid);return !m||[pair.mapKind==='mask'?'mask':'albedo',...(pair.nrao&&r.kind!=='card'?['nrao']:[])].some(k=>!m.maps?.[k]?.[pair.file]||!published.has(m.maps[k][pair.file]));});
@@ -76,7 +77,7 @@
       const params=tokens.layerParams(row,profile);if(pair.color.table)pair.color.setParams(e.layer,params);
       if(pair.fallback){const t=tokens.token(row.tok),rgba=row.kind==='mask'?[0,0,0,255]:[...t.albedo_srgb.typ.map(c=>Math.round(c*255)),row.alphaMeaning==='metalMask'?Math.round(params.metal*255):255];pair.color.fill(e.layer,rgba);if(pair.normal)pair.normal.fill(e.layer,[128,128,Math.round(params.roughTyp*255),255]);}
       else{
-       const manifestRow=pair.manifestRows.get(e.uid),src=await textureSystem.load(manifestRow,row.kind==='mask'?'mask':'albedo');let nrao;
+       const manifestRow=pair.manifestRows.get(e.uid),src=await textureSystem.load(manifestRow,row.kind==='mask'?'mask':'albedo',{target:pair.color.target});let nrao;
        try{if(pair.nrao&&row.kind!=='card')nrao=await textureSystem.load(manifestRow,'nrao');open();selectMips(src,pair);if(nrao)selectMips(nrao,pair);pair.color.enqueue(e.layer,src);if(nrao)pair.normal.enqueue(e.layer,nrao);uploads.push({pair,normal:!!nrao});}catch(error){src.dispose();nrao?.dispose();throw error;}
       }
       pair.resident[e.layer]=e.uid;

```

`texturePoolPlan` là helper mới cần được triển khai ở `tex_formats.js`; nó phải trả plan có key/target (và nraoKey tương ứng) theo biến thể, giữ nguyên plan mặc định và chỉ tách key/target cho albedo FULL allowlisted khi TIER≥2; TIER0/1 và T2M/LITE giữ ETC1S. Nếu cần fallback file ETC1S vào cùng pool, một phương án bảo toàn chất lượng target là BC7 khi hỗ trợ, RGBA32 khi không có BC7; dùng ASTC riêng cần cơ chế chuyển pool khi thiếu UASTC vì ETC1S không chuyển ASTC được. Runtime phải nhận target của pool để cả tải UASTC lẫn fallback ETC1S khớp allocation. **Không được chỉ thêm đối số encoding ở dòng tạo pool mà tiếp tục gộp các row khác encoding.**

Các key mới cần capacity/residency tương ứng; RAM/VRAM và upload phải kiểm lại, đặc biệt target RGBA32. Diff chỉ nêu phần library bắt buộc cần phối hợp, không khẳng định các chỉnh sửa đó một mình khép mọi gate. Đây là lý do tuân thủ yêu cầu “nếu cần sửa library.js thì dừng”, thay vì commit decoder ép ETC2/BC3 đã biết trượt.

## Byte trước/sau theo tier

Số chính xác cho **albedo của hai UID có nguồn đính kèm**, gồm toàn mip. Không có manifest/asset đầy đủ để bịa tổng tuyệt đối toàn thư viện; mọi byte texture khác giữ nguyên nên delta toàn catalog bằng delta của bảng này.

| UID | ETC1S FULL | ETC1S LITE | UASTC FULL bổ sung |
|---|---:|---:|---:|
| XD5/door_grille_folding_a | 259394 | 101244 | 1200061 |
| XD5/trim_civic | 575593 | 208027 | 4466897 |
| Tổng byte | 834987 | 309271 | 5666958 |

| TIER/profile | Trước | Candidate tải sau | Tăng | Sau commit NO-GO |
|---|---:|---:|---:|---:|
| 0 | 309271 | 309271 | 0 | 309271 |
| 1 | 309271 | 309271 | 0 | 309271 |
| 2 / FULL | 834987 | 5666958 | 4831971 | 834987 |
| 3 / FULL | 834987 | 5666958 | 4831971 | 834987 |
| T2M / mọi LITE | 309271 | 309271 | 0 | 309271 |

T2 bỏ mip sau tải nên byte download bằng T3. Candidate tăng download **4.831.971 <6.500.000 byte**, thêm storage **5.666.958 <6.500.000 byte** vì giữ cả ETC1S dự phòng. Tổng storage albedo FULL+LITE của hai UID:1.144.258→6.811.216 byte. Tập mẫu thực đo thêm NRAO và mask control: TIER0/1 1.259.894→1.259.894, TIER2/3 4.111.672→8.943.643 byte (`out/ktx2_tiers.json`). Không đưa KTX2/PNG vào patch.

Candidate kiểm SHA trước/sau **10/10 base file**, gồm mọi LITE và control ngoài allowlist; không ghi đè base path. Hai control thật giữ nguyên SHA-256:

| File | Byte | SHA-256 trước = sau |
|---|---:|---|
| mask_puddle_round FULL | 16948 | `61ae1e36d2ddfadee942dc67031ee26475ab995a2072c0e6993b3ccbb9f1c372` |
| mask_puddle_round LITE | 5009 | `579a4de8e7638017b96b3b7e367fab877c49abde980238d762953a85a64f38ba` |

Bốn fixture encoder trước/sau task khóa byte cho albedo, albedoA, NRAO, mask tại `non-allowlisted-base.json` và test candidate. Tất cả runtime/tool/policy/test sau khi dừng được so SHA với HEAD ở `final-scope.json`: giữ nguyên. Không nhận đã đo hash cho toàn thư viện nguồn không được đính kèm.

## Kiểm thử và giới hạn nghiệm thu

| Cấu hình | Lệnh/bằng chứng | Đạt | Lỗi | Skip |
|---|---|---:|---:|---:|
| Baseline KTX2 | `node --test tests/gfx_ktx2*.test.mjs`, tests-base.tap | 18 | 0 | 0 |
| Candidate KTX2, chưa ship | cùng lệnh, tests-ktx2.tap | 23 | 0 | 0 |
| Candidate gfx, chưa ship | `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_*.test.mjs`, tests-gfx.tap | 361 | 2 | 3 |
| Final gfx, mã phục hồi | tests-gfx-final.tap | 356 | 2 | 3 |
| Final KTX2 | tests-final.tap | 18 | 0 | 0 |

Hai lỗi gfx có sẵn trên mã HEAD đã phục hồi, trùng tên trước/sau candidate: `X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures` và `X0a all static shader targets exist`. Không sửa kiểm thử/renderer khác phạm vi để làm suite xanh. Tổng gfx candidate366 test so với final361 khác đúng5 test bổ sung ngoài repo; không có lỗi mới.

Candidate test phủ parser exact allowlist; verifier nhận UASTC đúng UID/FULL, từ chối UID khác/LITE/thiếu readback; giữ cổng45 khi alpha/readback sai; tier/lite selection, 404 fallback; target compatibility toàn32 capability subsets; byte identity; manifest/twin/hash và chỉ công bố khi gate đạt; mỗi biến thể fixture thực sự được đọc GPU. **23 test xanh không chứng minh các PNG thật hay mọi target xanh**: phép kiểm asset thật báo lỗi như bảng trên, nên candidate không ship.

Runtime riêng đạt8/8 ca, touch bật, TIER thật qua override QA: T0/1 ETC1S, T2/3 UASTC, T2M ETC1S dù tier3, thiếu UASTC quay ETC1S và log debug đúng một lần khi tải lại; 0 pageerror/requestfailed, có HTTP404 cố ý cho ca missing. Nhánh target ETC2 upload không lỗi GL nhưng trượt RGBA45 ở phép kiểm độc lập. Probe đầu nhầm gộp wrap U/V với U-only, runtime từ chối đúng hợp đồng; harness cuối kiểm việc từ chối rồi dùng wrap đồng nhất cho array QA. Ghi chú thử đầu lưu riêng, không đổi production array contract.

Giữ nguyên năm ca lite trong bảng lịch sử còn <45 dB vì owner yêu cầu ETC1S/byte điện thoại không đổi. Kiểm thêm L0/L1/L2 của tất cả12 file còn phát hiện mip không được chọn của trim FULL và mask control LITE dưới45; không giấu lỗi hay gọi “mọi shipped variant đạt45”. Không hạ gate hoặc miễn alpha/cutout.

`node tools/check_assets.mjs` đã chạy: exit1 vì Git object `ASSETS_SHA=6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae` không có trong archive, giống giới hạn đã ghi ở X0e. Không thay pin hay tải asset. Candidate storage checker được kiểm bằng temp Git chứa ETC1S twins + FULL-only UASTC, nhưng pin thật chưa được chứng minh.

Mã production và manifest/policy được phục hồi; các test bổ sung chỉ ở candidate ngoài repo. Không merge/push/publish. Cần owner XB3 phối hợp phần library/pool/residency, rồi chạy lại gate mọi target và giải quyết hợp đồng gate lite; candidate không phải thay thế bản vá đã nghiệm thu.

STATUS: NO-GO: cần sửa library.js
