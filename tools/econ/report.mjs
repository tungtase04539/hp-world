import fs from 'node:fs';
import {buildReport} from './sim.mjs';
const r=buildReport(),money=n=>Math.round(n).toLocaleString('vi-VN');
const day=m=>m?.day??'>14';
const save=r.scenarios.filter(s=>s.mode==='mixed'&&!s.spend);
const spending=r.scenarios.filter(s=>s.mode==='mixed'&&s.spend);
const table=(header,rows)=>[header,'|'+header.split('|').slice(1,-1).map(()=>'---').join('|')+'|',...rows].join('\n');
const text=`# ECON-BAL — cân kinh tế demo 14 ngày

Ngày 25/10/2026; nhánh d-econ-bal. Căn cứ: DEMO_DECISIONS và phaseD/D1_economy.md của chủ dự án (nhịp Vừa, mốc D1 1/4/7/20). Chỉ Node/mã/dữ liệu, không trình duyệt/GPU, không push/phát hành/áp DB live.

## Kết quả và thay đổi áp dụng

Giữ giá D1: bộ mua thẳng 600.000; xe cộng dồn 400.000 / 1.300.000 / 2.800.000 / 8.900.000. Giữ lương, XP, bảo hiểm 50 lượt, giá quay 60.000 và lượt miễn phí. Hạ **QUAN_DAILY_CAP từ 30.000 xuống 18.000 đồng/ngày Việt Nam**, giữ cá 12.000: tổng trần tín dụng lặp cá + quán ≤30.000/ngày (≤420.000/14 ngày, trước chi phí). Không trần việc chơi; vẫn câu/nấu/chơi sau khi hết tiền bán. Quán đã nấu không mất khi bị từ chối bán.

Trần mới kiểm trước sổ cái, dùng cùng ngân sách quán cho NPC và người mua; khóa tài khoản/giao dịch/receipt hiện có vẫn giữ. Đổi món, đóng/mở, retry không đặt lại ngày. Không migration/ghi lại số dư/quyền sở hữu: người đã thu 30.000 hôm cũ vẫn giữ tiền; chỉ chặn bán mới trong ngày đã vượt trần. Receipt cũ vẫn trả kết quả cũ. Hằng số giá nguyên liệu 500 và nhịp NPC 30 giây được đưa ra shared, server và mô phỏng cùng đọc.

Lý do chọn mức này: lương ban đầu khoảng 174.000/giờ, nên trần phụ 30.000 tương đương tối đa khoảng 10,3 phút nghề, đủ tạo niềm vui mà không thay nghề chính. Với 110 phút nghề +10 phút cá/quán, tín dụng phụ đại diện 26.800/ngày, chi mồi/nguyên liệu 2.500; khoản này bù một phần thời gian nghỉ nghề. Trần là chính sách demo thận trọng, không phải tối ưu được suy ra từ dữ liệu người chơi thật.

## Mô hình tái lập

Chạy 'node tools/econ/sim.mjs' → [ECON_BAL_SIM.json](ECON_BAL_SIM.json); 'node tools/econ/report.mjs' sinh phần phân tích này. Ba hồ sơ 30 /120 /240 phút/ngày ×14 ngày, mỗi hồ sơ có đối chứng D1 và hỗn hợp, mỗi loại có nhánh tiết kiệm và ví chi thực (12 trường hợp). Dùng 'jobWage/jobLevel', balance Đợt3, catalog và 'drawPrize' thật. Hợp đồng giả định 10 phút; trừ 1.000 nghề trong lương ròng, không trừ hai lần; XP từ lương gộp. Ngân sách thời gian luôn đối soát nghề +phụ +phút dư =phút/ngày. Không cộng thu cả 120 phút nghề lẫn hoạt động phụ vào một buổi 120 phút.

Hỗn hợp dành 5 phút cá +5 phút quán; chuỗi cá luân phiên bốn loài, 30 giây/lượt gồm thao tác, không coi là xác suất đã kiểm định. Mồi 500 được 5 đơn vị; dự toán mua tròn gói mỗi buổi cho số cá bán, không tận dụng mồi thừa hay tính giá trị cá tồn kho. Đây là xấp xỉ chi phí, không mô phỏng toàn bộ túi đồ/cá giữ lại; trần tiền bán vẫn là chặn trên kể cả có kho cũ. Trần theo tổng tiền bán, có thể còn phần lẻ không đủ bán con/món tiếp theo. NPC quán trả price−cost; nguyên liệu còn bị trừ riêng 500/phần theo mã hiện tại; mô hình giữ đúng hành vi này. Quán đại diện dùng lẩu cua đồng, kiểm sức ép chạy cả tám món. Khoảng di chuyển gần là giả định lạc quan; bảng nhạy bên dưới dành thêm thời gian ngoài nghề. Cần có vị trí hợp lệ, lease và nguyên liệu; mô hình không giả định khách người chơi vô hạn.

150.000 khởi điểm chỉ một lần. Nhập môn cấp starter_jacket/helmet/bag/ticket là entitlement, không thêm tiền; lương tối thiểu hợp đồng nhập môn không bị cộng như quà riêng. Nhiệm vụ ngày lấy trung bình ${money(r.assumptions.questDailyMean)}, tuần ${money(r.assumptions.questWeeklyMean)} từ dữ liệu hiện tại (báo cáo D1 cũ giả định nhiệm vụ chỉ XP). Giả định nhiệm vụ trùng việc đang làm; không chứng minh thời gian hoàn tất. Không cộng thưởng một lần truyện/bộ sưu tập/sự kiện/admin vì không có lịch chơi xác định; đây là giới hạn so với tổng cung thực.

Quay dùng seed25, chủ đề Phượng, kho đồ mới, đúng 1 free/ngày; hoàn chỉ khi đã sở hữu món, không tự cộng 6.000 từ ngày đầu. Các seed1/25/891 có hồi quy. Kết quả là kịch bản xác định, không phải phân vị xác suất. Đồ mới từ quay không phải tiền, không bán lại. Bộ đầu bên dưới là **mua thẳng**; lượt free có thể cho bộ ngay ngày1.

## Mốc tiết kiệm: mỗi cột là lựa chọn độc lập

Không cộng bộ +xe +nội thất vào cùng khả năng mua. Ví tiết kiệm chỉ chi cần/mồi/nguyên liệu để tạo nguồn phụ. “Quán” là tiền 5 phần nguyên liệu (2.500), không có giá mua/mở quán; căn hộ tự tạo miễn phí. Ghế18.000 đã mua được ngay từ tiền khởi điểm, cả bộ nội thất234.000.

${table('| Hồ sơ | Bộ mua thẳng (ngày; phút nghề tích lũy) | Xe thường | Khá | VIP | Đại gia | Ghế / vốn quán | Bộ nội thất |',save.map(s=>`| ${s.name} ${s.minutes} phút | ${day(s.milestones.outfit)}; ${s.milestones.outfit?.jobMinutes??'—'} | ${[0,1,2,3].map(i=>day(s.milestones['vehicle'+i])).join(' | ')} | 1 / 1 | ${day(s.milestones.furnitureSet)} |`))}

Đối chứng D1 120 phút: mua thẳng sau160 phút nghề (2,67 giờ); xe 1/4/7, Đại gia >14. Hỗn hợp 120 phút mua thẳng sau150 phút nghề (2,5 giờ); xe 1/4/7, Đại gia >14. Không sửa nhịp D1. Người 4 giờ đạt nhanh hơn là do thời lượng, không ép họ chờ ngày tối thiểu.

## Một ví có chi tiêu thật

Mua cần12.000, ghế18.000 và một lô dự trữ nguyên liệu2.500; mua/nâng xe lần lượt. Nhẹ không quay trả phí, Vừa/Cày tối đa1 lượt trả phí/ngày sau mua xe nếu đủ60.000. Lô dự trữ được tính thêm ngoài chi phí phần ăn bán trong ngày, không giả vờ dùng hai lần. Không mua bộ600.000 trong cùng ví này; bộ từ free giữ trong kho.

${table('| Hồ sơ | Thường / Khá / VIP / Đại gia (ngày) | Nguồn gồm khởi điểm | Tiêu | Ví ngày14 | Tiêu / nguồn mới |',spending.map(s=>`| ${s.name} | ${[0,1,2,3].map(i=>day(s.milestones['bought_vehicle'+i])).join(' / ')} | ${money(s.totals.source)} | ${money(s.totals.sink)} | ${money(s.totals.wallet)} | ${(s.totals.sinkShare*100).toFixed(1)}% |`))}

Vừa có chi tiêu đạt VIP ngày8 (mốc khoảng một tuần); mở rộng đúng lịch sang21 ngày để kiểm mốc ngoài demo: Đại gia ngày${r.extension21.milestones.bought_vehicle3.day}, ví còn${money(r.extension21.totals.wallet)}. Không trình bày kết quả21 ngày như quan sát trong demo14 ngày. D1 cũ20 ngày dùng giả định khác (nhiệm vụ tiền/free refund); giữ script D1 cũ làm đối chứng, không ghi đè báo cáo lịch sử.

## Trước/sau và lạm phát

Cùng 120 phút, cùng lịch5+5, trước trần30k ví tiết kiệm ngày14 =${money(r.comparison[0].totals.wallet)}, sau18k =${money(r.comparison[1].totals.wallet)}: giảm${money(r.comparison[0].totals.wallet-r.comparison[1].totals.wallet)}; tín dụng phụ14 ngày giảm${money(r.comparison[0].totals.sideCredits-r.comparison[1].totals.sideCredits)}. Dùng trần 18k là trần tín dụng, không bảo đảm mọi món kiếm đúng18k.

Catalog cố định nên chỉ số giá trong mô hình=1, **không có bằng chứng lạm phát thị trường bằng0**. Nguồn−tiêu=ví từng ngày. Người tiết kiệm hỗn hợp còn ${save.map(s=>s.name+': '+money(s.totals.wallet)).join('; ')} ngày14. Đây là tích lũy sức mua lớn, nhất là sau tầng cuối; không tuyên bố nguồn/tiêu cân bằng. Không tăng giá đồng loạt hay bắt buộc quay để hút tiền. Theo dõi hằng ngày nguồn theo ledger source, tổng tạo/hủy tiền, số tài khoản chạm trần, p50/p90/p99 số dư và ngày mua mốc theo phút chơi; phân biệt chuyển người mua→quán (không tạo tiền toàn hệ thống) với NPC/cá (tạo tiền). D1 economy_daily chưa bao phủ mọi luồng D1 wallet; đối soát wallet_ledger theo source, không dùng một bảng aggregate thiếu nguồn làm tổng cung.

## Khai thác lặp và các nguồn mới

| Hệ thống | Bằng chứng mã / tác động |
|---|---|
| Cá bán chợ | Trần12.000 theo ngày VN, account lock, một reel/cast, inventory server. 4 giờ chuỗi đại diện thu${money(r.stress.fish.gross)}, chi mồi${money(r.stress.fish.cost)}; cần mua một lần. Không trần có thể thu${money(r.stress.uncappedFish.gross)} /4h theo giả định30s. Kho cá có thể tích để bán ngày sau nhưng không vượt trần từng ngày. |
| Quán/món Hải Phòng | Trần18.000 dùng chung NPC/P2P, nhịpNPC30s, lease60s; 4h mỗi món vẫn ≤18.000. Không trần lẩu có thể nhận${money(r.stress.uncappedQuan.gross)} trước chi phí /4h. Đổi món/mở lại không reset. P2P là chuyển tiền, hạn chế cùng ngân sách là chính sách hiện hành. |
| Cờ tướng/thành tựu | life_achievements chỉ tăng đếm; badges trang trí, không mint tiền. Không thêm thưởng thắng có thể farm với NPC/tài khoản phụ. |
| Nhập môn | Start150k theo khóa start:account, entitlement một lần, không bán lại; không tính bốn món thành bốn khoản tiền. |
| Hội | Merit/points/fund khác ví; cửa hàng merit không đổi lại tiền. Đóng góp là sink ví cá nhân/chuyển vào quỹ hội, chỉ dùng tiền nghề/quest đủ điều kiện; không tính quỹ là tiền người chơi có thể rút. Mô hình không ép đóng góp. |
| Nhà/nội thất | Nhà tạo miễn phí;6 món giá cố định, sở hữu không bán lại; mua optional, không thuê bắt buộc khiến người ít chơi kẹt. |
| TTTM/máy gắp/khu vui chơi | Chưa có API/cấu hình nguồn thu tương ứng trong cây này, nên **không mô phỏng như tính năng đã chạy**. Cần C2 chạy lại sau merge; đề xuất dùng tiền game, quà bound không bán, mỗi lượt tiền có EV âm, không refund cao hơn phí; không chèn giả định thu mới vào ví. |
| Vòng quay | Mỗi lượt trả phí luôn mất ròng42.000–60.000, không vòng sinh lời; free tối đa hoàn18.000/ngày nếu trùng hiếm (bound cực đại, không phải kỳ vọng). Seed thật dùng kho mới, bảo hiểm thật. |
| Cá làm nguyên liệu quán | consumeFish tồn tại nhưng QUAN chưa gọi trong nhánh; không cộng tiết kiệm nguyên liệu lẫn tiền bán cùng một con. Khi nối phải consume trong cùng transaction/receipt. |

Kiểm sức ép không mô tả tự động hóa/bot chạy24/7: kể cả lặp nhiều, server giới hạn tiền theo ngày. Nhiều tài khoản vẫn nhận tiền khởi điểm riêng; biện pháp đăng ký/D9 nằm ngoài cân hằng số này. Không có căn cứ tuyên bố chống toàn bộ Sybil.

## Độ nhạy: 1–2 giờ không có cùng tốc độ

${table('| Phút/ngày | Phút ngoài nghề/ngày | VIP tiết kiệm (ngày) | Ví14 |',r.sensitivity.map(s=>`| ${s.minutes} | ${s.sideMinutes} | ${day(s.milestones.vehicle2)} | ${money(s.totals.wallet)} |`))}

Tăng thời gian phụ cũng dự phòng đi lại, không tăng số tiền quá trần. Mốc một tuần chỉ ứng với đầu120 phút của khoảng1–2h; người60 phút đạtVIP gần ngày14, đi lại nhiều thì >14. Vẫn mua được ghế/quán ngày1, xe cơ bản sớm và có nghề miễn phí để kiếm tiếp, không cần quay/đóng hội/thuê xe. Không ép mọi hồ sơ đạt Đại gia trong14 ngày, vì như vậy phá D1. Khi cần giữ mốc cho người chỉ1h phải đổi quyết định sản phẩm, không lặng lẽ nhân đôi lương.

## Kiểm thử

Kết quả lệnh và giới hạn kiểm toàn bộ được ghi trong ECON_BAL_VALIDATION.md cùng thư mục. Hồi quy mới kiểm đối soát tiền/thời gian, tính xác định, mốc D1 và hỗn hợp, tám món/trần cả ngày, cực trị không trần, sink quay, receipt/đúng biên trần/đổi ngàyVN/đóng mở/giữ tiền lịch sử. Không dùng browser, GPU, không hạ ngưỡng kiểm hiệu năng.
`;
fs.writeFileSync(new URL('../../phaseD/more/ECON_BAL_REPORT.md',import.meta.url),text,'utf8');
console.log('Wrote phaseD/more/ECON_BAL_REPORT.md');
