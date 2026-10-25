import {roleTitles} from '../../../../../js/shared/talent/text.js';
// Catalog only: never infer entitlement from a displayed title.
const rows = [
  ['trade','Chủ hai quán','Two-counter owner',['Đăng ký hai điểm','Soạn đơn','Bàn giao'],['Register two sites','Pack orders','Hand over']],
  ['drive','Đầu tổ xe','Ride coordinator',['Chia phiếu chuyến','Đón khách','Giao khách'],['Assign rides','Pick up','Drop off']],
  ['craft','Chủ bếp phố','Neighborhood cook',['Sơ chế','Nấu','Bày món','Dọn bàn'],['Prepare','Cook','Plate','Set the table']],
  ['social','Người đứng ra','Community host',['Đón khách','Chia chỗ','Giải quyết yêu cầu'],['Welcome','Seat guests','Resolve requests']],
  ['river','Chủ chuyến đò','Ferry host',['Rời bến','Qua khúc sông','Cập bến'],['Depart','Follow the river','Dock']],
  ['heritage','Người dẫn phố','Neighborhood guide',['Gặp đoàn','Qua phố','Dừng ngắm'],['Meet the group','Walk together','Look around']],
  ['sport','Người giữ sân','Court host',['Bốc lịch','Bán kết','Chung kết','Trao huy hiệu'],['Draw fixtures','Semifinals','Final','Award badges']],
  ['arts','Chủ sân khấu nhỏ','Street stage host',['Thử nhịp','Vào tiết mục','Kết buổi'],['Sound check','Perform','Close the set']],
];
export const roleDefinitions = Object.freeze(rows.map(([id,vi,en,steps,english]) => Object.freeze({
  id, roleId:id, branchId:id, nodeId:`${id}.t5`, effectKey:`role.${id}`,
  catalogVersion:'talent-1', title:roleTitles[id]||{vi,en}, bound:true, maxMembers:4,
  wage:['drive','river','heritage'].includes(id), durationMs:600000,
  minDurationMs:['drive','river','heritage','social','arts'].includes(id)?600000:0,
  maxDurationMs:['social','arts'].includes(id)?900000:null,
  mode:({drive:'road',river:'water',heritage:'walk'})[id] ?? null,
  steps:steps.map((vi,n)=>({id:`role.${id}.step.${n+1}`,name:{vi,en:english[n]}})),
})));
export const actionIds = Object.freeze(['prepare','assign','ready','perform','checkpoint','finish']);
