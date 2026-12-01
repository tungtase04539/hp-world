// Generate only I1h's section; preserve every earlier session byte for byte.
// node --import ./tests/net/register.mjs tools/qa/i1h_docs.mjs [--check]
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {I1_MATERIAL_COVERAGE} from '../../js/v2/integration/materials.js';

export function i1hClientSection(){
  const rows=I1_MATERIAL_COVERAGE,converted=rows.filter(row=>row.status==='converted').length;
  const gaps=rows.filter(row=>row.status==='gap').length,existing=rows.filter(row=>row.status==='existing-actor-route').length;
  const cell=value=>String(value??'').replaceAll('|','\\|').replaceAll('\n',' ');
  return `## I1h

STATUS: PARTIAL. ${converted} converted, ${gaps} gaps, ${existing} on the XB7 kitMaterial route (${rows.length} constructor).
Danh mục gốc bỏ sót constructor dùng chung của G23 là \`createKit\`; dòng riêng bên dưới tính nó là khe chưa hỗ trợ thứ mười hai. Không có gap nào là thay material đã hoàn tất.

Bảng sinh từ \`I1_MATERIAL_COVERAGE\` bằng \`node --import ./tests/net/register.mjs tools/qa/i1h_docs.mjs\`; \`--check\` kiểm bảng còn mới. Nội dung ô là dữ liệu định danh nên giữ tiếng Anh.

| Constructor / source | Status / material or unsupported seam | Owner | Next step |
| --- | --- | --- | --- |
${rows.map(row=>`| \`${row.constructor}\` — \`${row.path}\` | ${cell(row.status)}${row.material?' — '+cell(row.material):''}; ${cell(row.gap)} | ${cell(row.owner)} | ${cell(row.next)} |`).join('\n')}

\`installI1Materials(game,{signal,warn})\` dùng hàm \`isI1V2Enabled\` do boot xuất, gắn một handle và trả cùng một promise đang chờ cho các lần cài đồng thời thành công. Dispose hoặc reject chỉ xoá đúng mục cache đang chờ đó; cài lại sau dispose/abort tạo handle mới. Khi thư viện hoặc actor-look lỗi, hệ thống cảnh báo tuỳ chọn đúng một lần, gắn handle rỗng với \`availability:'unavailable'\` và cho job, NPC, thế giới, nơi đặc biệt tiếp tục chạy. Abort của phiên vẫn được ném tiếp. Lần cài tuỳ chọn thất bại có thể thử lại; promise đầu vào bị reject của XB9 vẫn do phiên trang của XB9 chịu trách nhiệm.

Tham chiếu \`sharedMaterialLibrary\` còn giữ có chi phí texture-pool dùng chung với các bên dùng GFX2 khác. Bản thân I1 không bao giờ đọc hay trả nó: không lấy dòng/lease nào, không tạo material, không warm-up. Chỉ QA đọc chẩn đoán thư viện và so sánh danh tính đối tượng. Dispose I1 không bao giờ được trả lease của bên khác hay huỷ thư viện phiên. Giữ khoản mượn này không phải bằng chứng đã tích hợp constructor hay chi phí bằng không.

\`tools/qa/i1h_materials.mjs\` dùng chủ game-shot đã cài và bộ chuyển CDP của I1c cho diag/tour không đổi, ghi coverage/danh tính sống và số đếm renderer, rồi đánh giá cổng COMMON budget, trùng lặp và warm-up hiện có ở qaTier 0–3. Quan sát thiếu giữ null/PARTIAL. Thời gian CPU ghi rõ **not a GPU certificate**. Ticket thượng nguồn và kết quả thật nằm trong \`docs/I1h_REPORT.md\`; H1 vẫn cần duyệt GPU thật và các khe producer chưa hỗ trợ.
`;
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  const file=new URL('../../docs/v2/I1_CLIENT.md',import.meta.url),before=fs.readFileSync(file,'utf8');
  const at=before.indexOf('## I1h\n'),prefix=at<0?before+(before.endsWith('\n\n')?'':'\n'):before.slice(0,at);
  const after=prefix+i1hClientSection();
  if(process.argv.includes('--check')){if(before!==after)throw Error('I1h client section is stale');console.log('PASS I1h coverage-generated client section');}
  else fs.writeFileSync(file,after);
}
