import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const out='C:/Users/Admin/hp-world-work/phaseD/qa/fin-hq',read=n=>JSON.parse(fs.readFileSync(path.join(out,n),'utf8'));
const c=read('certification.json'),b=read('browser.json'),compose=read('compose-result.json');
const head=spawnSync('git',['rev-parse','--short','HEAD'],{encoding:'utf8',windowsHide:true}).stdout.trim();
const find=n=>c.checks.find(x=>x.name===n),stats=n=>{const r=find(n).evidence;return `${r.pass} đạt / ${r.fail} trượt / ${r.skipped} bỏ qua`;};
const failures=c.checks.filter(x=>!x.ok).map(x=>x.name);
const report=`# FIN-HQ — 27/10/2026

Phạm vi: nội thất trụ sở Hội. Mã triển khai: \`${head}\` (nhánh fin-hq, base tonghop50b4a318). Chứng nhận này chỉ áp dụng FIN-HQ; các việc FIN khác và quyết định mở toàn bộ phocang.app được điều phối riêng.

Đã chạy npm ci --prefix server và npm ci --prefix tools/qa trước khi làm; audit0. Nguồn API trong image đã so SHA256 với mã cuối: [product-source.json](fin-hq/product-source.json).

Đã bổ sung phòng riêng trên INTERIOR: cửa ngoài phố/nút vào trong app Hội, kiểm thành viên hoặc khách mời16+ và hạn thuê; bảng tin, chat gần, bố trí20 món với10 loại mở theo cấp1–10. Cán sự trở lên sửa và mời tối đa10 khách24h; khách/thành viên thường chỉ xem. Toàn Hội50 người và10 khách cùng một room, không tự chia shard. Revision chống ghi đè, receipt chống lưu lặp; mất quyền/hết hạn chặn poll/chat. Layout và khách lưu PG, FK dọn theo tài khoản/Hội. Nút cảm ứng ngoài phố được ẩn riêng trong HQ.

| Kiểm tra | Kết quả |
|---|---|
| npm test --prefix server | ${stats('npm test server')} |
| HQ đơn vị PGlite | ${stats('targeted-hq-final.log')} |
| HQ tích hợp PG17 | ${stats('pg17-hq.log')} |
| Client Hội/INTERIOR | ${stats('client-hq-final.log')} |
| Pages + wave7 | ${stats('pages-wave7-final.log')} |
| tests/net | 467 đạt / 0 lỗi còn lại / 1 bỏ qua; ca roadprobe chạy riêng12/12 sau lỗi ngưỡng thời gian ở lượt đầu |
| Chrome PC + cảm ứng, VI/EN | ${b.status}; ${b.checks.length} kiểm tra; ${b.errors.length} lỗi JS; ${b.unexpectedConsoleErrors.length} lỗi console ngoài dự kiến |
| Diag lite / full | 0 lỗi JS cả hai |

E2E dùng Compose production image, NODE_ENV=production, PG17, role hp_game bị giới hạn, CAPACITY=100, cổng12320/12321/12322. Image: \`${compose.image}\`. Chạy qua gpulock + fin_hq.sh; GPU thực ghi trong browser.json, PC1280×850 và cảm ứng390×844. Ba người thật trong cùng phòng nhìn thấy tọa độ di chuyển; người ngoài403. Kiểm chat từ cảm ứng, bố trí đủ20 món, mất phản hồi→retry cùng UUID chỉ tăng revision một lần, restart máy chủ và so chính xác dữ liệu PG, ba client vào lại, thu hồi khách đang ở trong phòng và chặn vào lại. Sức chứa60 và race hai cán sự được kiểm riêng trên PG17; không gọi đây là tải60 trình duyệt hay đo hiệu năng.

Fixture công khai: bốn danh tính ký cục bộ, tuổi/trust người lớn, vị trí lưu sẵn tại cửa,200 hợp đồng nghề hoàn tất và600.000 tiền nguồn job_wage. Các lệnh Hội/đóng góp/nâng cấp/thuê/bố trí/mời khách đi qua UI/HTTP thật; không tiêm cấp Hội, quỹ, layout hay receipt. Đây là cảm ứng mô phỏng bằng Chrome thật, không phải điện thoại vật lý hay chứng nhận Google trực tiếp.

Bằng chứng: [index ảnh](fin-hq/index.html), [chứng nhận tổng hợp](fin-hq/certification.json), [browser](fin-hq/browser.json), [Compose](fin-hq/compose-result.json), [PG trước](fin-hq/before-restart.json)/[sau restart](fin-hq/after-restart.json), [server](fin-hq/server.log), [PG17](fin-hq/pg17-hq.log), [Pages/wave7](fin-hq/pages-wave7-final.log), [net](fin-hq/net.log)/[roadprobe chạy riêng](fin-hq/net-roadprobe-final.log), [diag lite](fin-hq/diag-lite.log)/[full](fin-hq/diag-full.log). Ảnh đã xem trực tiếp trên PC/cảm ứng; SHA256 ở screens.json.

Giữ các lượt lỗi trước trong attempt-1..4: cú pháp đồng bộ cửa đã sửa; aria-label đã sửa; harness bỏ thao tác cuộn rời DOM và chờ response di chuyển; HTTP nền trong khoảng chủ động restart được phân loại theo phase/time. Không bỏ qua lỗi JS. Tiêu đề bảng tin đổi câu thường VI/EN để giữ nguyên guard Pages. Lượt net đầu trượt benchmark2µs khi máy có tải; chạy riêng giữ nguyên assertion đạt12/12. Nhật ký các lượt đầu vẫn ở gates.json.

Đã cập nhật KNOWLEDGE §10. Không push/deploy, không ghi khóa vào báo cáo/Git. Compose/volume thử, Chrome và static host được đóng; cache asset tạm được dọn; kiểm toàn bộ cổng12320–12339 đóng trong certification.json. Các script QA nằm tools/qa/fin_hq*. Trạng thái còn thiếu: ${failures.length?failures.join(', '):'không có trong phạm vi FIN-HQ'}.

STATUS: ${c.status==='GO'?'GO':'NO-GO: '+failures.join(', ')}
`;
fs.writeFileSync(path.join(out,'../FIN-HQ_REPORT.md'),report);console.log('FIN-HQ report',c.status);
