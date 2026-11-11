# GBFXbFU — chèn opaque GLSL đúng một lần trên T1

Baseline hộp: `77708edf87be8daf83dff7a3ea5e1feb3a196993` (`base`, noibo sau GBFXb). Primer đã đọc trước khi khảo sát. Bằng chứng của lượt sửa gốc: `/work/evidence/GBFXbFU/`. Kết quả nghiệm thu tiếp và bằng chứng mới được ghi tại [GBFXbFUFU_REPORT.md](GBFXbFUFU_REPORT.md); các số bên dưới giữ lịch sử của lượt GBFXbFU.

Lệnh tái hiện: `NODE_OPTIONS=--max-old-space-size=1536 timeout 1800s node tools/qa/gfx/gbfxb_shader_scan.mjs --tree . --profiles T1 --scenes C1 --flags gfx2=1 --out /work/evidence/GBFXbFU/before`. Exit 1, đủ 4 hàng: boot có 3 quan sát lỗi và 1 program runnable:false; cả 4 hàng giữ program lỗi. Lỗi thật: `ERROR: 0:78: gfx4h_opaque : redefinition`. Fragment có khai báo ở dòng 67/78 và alpha injection ở 1983/1985; dòng 68 chứa vCityxXZ/uCityxCell. Xem before/summary.json, before/failing-glsl.json.gz, before-source-lines.txt.

Nguyên nhân: main.js cài XB4 trước khi dựng CITYX. createCityxMaterials bắt facade.onBeforeCompile rồi gọi facadeCompile.call(facade,...). cityx.js tạo material riêng cho ô bằng cloneCityxMaterial(materials.facade) và patchCityxDetail. Hook bị mượn vẫn gọi wrapper với receiver facade, bên trong wrapper của material ô; bộ đếm depth theo từng material nên cả hai đều đạt 1 trên cùng shader. Probe dùng đúng các hàm sản phẩm ở trace-cityx-chain.mjs cho name=fabric_mat, compiledWrappers=2, declarations=2, injections=2 (cityx-base-trace.json).

Ba test mới trong tests/gfx_gbfxbfu_opaque_once.test.mjs đều đỏ trên runtime gốc: 2 !== 1. Chúng kiểm wrapper gọi hai lần, hook CITYX gọi qua hai receiver và shader mới giữ nguồn đã chèn; đồng thời kiểm opaque=false, getter theo receiver ngoài cùng, alphaToCoverage/blend và chia sẻ cache key. Các test cũ nhắc xb4_install: 57 pass, 0 fail, 0 skip/TODO (focused-base.log).

Đối chứng OFF trước sửa: PASS 16/16 hàng, 0 shader errors/runnable:false/pageerror (base-off/). Diag gốc đã vào game ở SwiftShader tier 1, bất biến giao thông sạch, không lỗi JS; exit 1 chỉ vì audit/herokit_keep_v1.json thiếu ngay trên base (diag-base.log). Adapter Playwright ngoài repo thêm --no-sandbox, viewport 640×360, serviceWorkers:block và seed314159; cùng adapter dùng cho candidate, không sửa tools/diag.mjs.

Bản sửa runtime gồm 2 dòng thêm/1 dòng xóa: giữ nguyên opaque=false và getter, guard riêng fragmentShader.includes(uniform declaration). Probe CITYX thật sau sửa: 2 wrapper nhưng chỉ 1 khai báo/1 injection, getter vẫn theo material ô. Focused cuối đạt 60/60, 0 fail/skip/TODO, gồm 57 assertion cũ và 3 regression mới. Lần thử fixture đầu có 1 assertion sai vì cloneCityxMaterial sao chép NoBlending; fixture mới đặt rõ NormalBlending trước khi kiểm transparent→opaque (focused-final-attempt1.log giữ nguyên). Ba test hiện tại đều đỏ với nội dung runtime gốc qua loader ngoài repo (test-red-base-current.log), không tráo runtime trên cây đang quét.

Các bước chưa hoàn tất khi lượt GBFXbFU dừng: scanner ON 88 hàng, OFF parity, selector 87 tệp, diag candidate và acceptance. Kết quả cuối xem [GBFXbFUFU_REPORT.md](GBFXbFUFU_REPORT.md).

STATUS: PARTIAL: lịch sử lượt GBFXbFU; xem kết quả nghiệm thu tiếp tại docs/GBFXbFUFU_REPORT.md
