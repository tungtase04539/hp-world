# B1PRE — kiểm lại kinh tế nhóm 1–5 và trần ngày SOFT

## 1. Tóm tắt (5 dòng)

1. n=1 tái hiện ECONOMY_SIM.md và economy_sim_v2.json 06/11 hoàn toàn; mọi gate solo PASS; 5 hash nguồn khớp.
2. Tiền thưởng nhóm n=1/2/3/4/5 là +0/+10/+15/+20/+20%; thưởng +100% thuộc XP tài năng, không thuộc tiền hay jobXp.
3. 129/560 ca chạm trần; 0/100 ca chuẩn của 5 hồ sơ ngắn, tuổi tài khoản ≥72 giờ chạm trần; Chăm 4 giờ MAX-STACK cao nhất 3078000 đ.
4. Gate c theo n=1..5: PASS/PASS/FAIL/FAIL/FAIL; b và d đều PASS; a/a2/e là mục tiêu solo, chỉ tham khảo dưới nhóm.
5. Bốn đề xuất số được đo riêng trên clone; softCapFactor và decay cần sửa code mới có hiệu lực; không áp dụng tham số và không thay đổi tệp phát hành.

## 2. Nhịp tiến triển và gate theo số người thật

Đơn vị tiền: đồng trong game (đ); ngày là ngày thật. Mốc theo thứ tự outfit/basic/Khá/VIP/Đại gia; F/Q là ladder mặt tiền/chờ mặt tiền. A/P/L là active/passive/living trong 120 ngày. Các mốc độc lập chưa mua đồ, chưa có passive hay hạng chủ; ladder mua tích lũy có hạng chủ khi có cơ sở. Bảng dưới chỉ dùng quality=1, modifiers=0. Không nhân jobXp theo nhóm.

| n | Thưởng tiền | Mốc Vừa | Mốc Chăm | Kết thúc F/Q Vừa; Chăm | Vừa A/P/L F; Q (đ) | Chăm A/P/L F; Q (đ) | b/c/d |
|---|---|---|---|---|---|---|---|
| 1 | +0% | 2/1/4/7/20 | 1/1/2/4/10 | 199/152; 114/86 | 85159000/17410000/14613333.3333; 85159000/20210000/14613333.3333 | 176354200/28490000/30213333.3333; 176354200/28170000/30213333.3333 | PASS/PASS/PASS |
| 2 | +10% | 2/1/4/7/18 | 1/1/2/4/9 | 184/139; 104/78 | 93671000/19150000/14613333.3333; 93671000/21710000/14613333.3333 | 193981400/29700000/30213333.3333; 193981400/28940000/30213333.3333 | PASS/PASS/PASS |
| 3 | +15% | 2/1/3/6/17 | 1/1/2/3/9 | 177/134; 100/75 | 97932800/20085000/14613333.3333; 97932800/22245000/14613333.3333 | 202808000/30210000/30213333.3333; 202808000/29250000/30213333.3333 | PASS/FAIL/PASS |
| 4 | +20% | 2/1/3/6/17 | 1/1/2/3/9 | 170/129; 96/72 | 102183000/20910000/14613333.3333; 102183000/22870000/14613333.3333 | 211608600/30620000/30213333.3333; 211608600/29580000/30213333.3333 | PASS/FAIL/PASS |
| 5 | +20% | 2/1/3/6/17 | 1/1/2/3/9 | 170/129; 96/72 | 102183000/20910000/14613333.3333; 102183000/22870000/14613333.3333 | 211608600/30620000/30213333.3333; 211608600/29580000/30213333.3333 | PASS/FAIL/PASS |

Mọi gate a..h (gồm a2) giữ nguyên công thức, ngưỡng và số đo của runSim. Dữ liệu đầy đủ, gồm daily/purchased/queue, nằm trong `b1pre_sim.json`. Kết quả tổng hợp FAIL dưới nhóm không tự biến mục tiêu solo thành lỗi sản phẩm.

| n | a (solo target, advisory under group) | a2 (solo target, advisory under group) | b (thật) | c (thật) | d (thật) | e (solo target, advisory under group) | f | g | h |
|---|---|---|---|---|---|---|---|---|---|
| 1 | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 2 | FAIL | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 3 | FAIL | FAIL | PASS | FAIL | PASS | PASS | PASS | PASS | PASS |
| 4 | FAIL | FAIL | PASS | FAIL | PASS | PASS | PASS | PASS | PASS |
| 5 | FAIL | FAIL | PASS | FAIL | PASS | PASS | PASS | PASS | PASS |

| n | Gate | Loại | Ngưỡng | Số đo | Kết quả |
|---|---|---|---|---|---|
| 1 | a | solo target, advisory under group | Vừa hours ±10%; outfit 2–3h; vehicle days 1 / 3–4 / 6–8 / 14–21 | {"outfit":{"day":2,"hours":2.8167},"basic":{"day":1,"hours":1.5667},"kha":{"day":4,"hours":6.75},"vip":{"day":7,"hours":13.9},"dai_gia":{"day":20,"hours":38.8833}} | PASS |
| 1 | a2 | solo target, advisory under group | Ít/Chăm/U18 days max(10%,1 day); U18 ranks 4/18h ±10% | {"it":{"days":[6,4,14,28,78],"ranks":{"tho":5.3333,"tho_ca":23.3333}},"cham":{"days":[1,1,2,4,10],"ranks":{"tho":5.3333,"tho_ca":23.3333}},"u18":{"days":[3,2,7,14,38],"ranks":{"tho":4.2333,"tho_ca":18.5833}},"u18_noboost":{"days":[3,2,7,14,39],"ranks":{"tho":5.3333,"tho_ca":23.3333}}} | PASS |
| 1 | b | real gate per group | 350k/full Chăm decay day and 120-day passive/active ≤30% | {"ownerGross":1348920,"fullCap":350000,"dayRatio":0.2595,"profiles":{"it":{"front":0.4078,"queued":0.4078},"vua":{"front":0.2044,"queued":0.2373},"cham":{"front":0.1615,"queued":0.1597},"cham_decay":{"front":0.1709,"queued":0.1727},"u18":{"front":0.213,"queued":0.213},"u18_noboost":{"front":0.2114,"queued":0.2114}}} | PASS |
| 1 | c | real gate per group | 120-day living/active gross 15–25% every profile and ladder | {"it":{"front":0.1736,"queued":0.1736},"vua":{"front":0.1716,"queued":0.1716},"cham":{"front":0.1713,"queued":0.1713},"cham_decay":{"front":0.1931,"queued":0.1931},"u18":{"front":0.172,"queued":0.172},"u18_noboost":{"front":0.1722,"queued":0.1722}} | PASS |
| 1 | d | real gate per group | No negative balance in either pass or ladder at any minute | {"it":275,"vua":35,"cham":58.6667,"cham_decay":277.3333,"u18":7.3333,"u18_noboost":373.6667} | PASS |
| 1 | e | solo target, advisory under group | Totals 165M/120M ±2%; Chăm 95–130/70–100d; Vừa 170–260/125–200d; day120 ≤20M/65M while items remain | {"costs":{"front":165100000,"queued":120100000},"finish":{"it":{"front":null,"queued":378,"front120":{"wallet":2879266.6667,"itemsLeft":24},"queued120":{"wallet":2879266.6667,"itemsLeft":22}},"vua":{"front":199,"queued":152,"front120":{"wallet":7005666.6667,"itemsLeft":14},"queued120":{"wallet":39805666.6667,"itemsLeft":13}},"cham":{"front":114,"queued":86,"front120":{"wallet":9680866.6667,"itemsLeft":0},"queued120":{"wallet":54360866.6667,"itemsLeft":0}},"cham_decay":{"front":129,"queued":97,"front120":{"wallet":64366.6667,"itemsLeft":6},"queued120":{"wallet":33344366.6667,"itemsLeft":0}},"u18":{"front":319,"queued":247,"front120":{"wallet":1999221.6667,"itemsLeft":17},"queued120":{"wallet":1999221.6667,"itemsLeft":15}},"u18_noboost":{"front":322,"queued":249,"front120":{"wallet":663066.6667,"itemsLeft":17},"queued120":{"wallet":663066.6667,"itemsLeft":15}}}} | PASS |
| 1 | f | runtime invariant | Customer flow never multiplies counter money; till ≤ passiveCap | {"customers":[0,4,8,16,32,160],"counter":[380000,380000,380000,380000,380000,380000],"expected":380000,"till":350000,"cap":350000} | PASS |
| 1 | g | runtime invariant | U18 same-rank money unchanged each minute; only XP boosted | {"compared":240,"xpBoost":750,"xpPlain":600} | PASS |
| 1 | h | runtime invariant | Queue invariants each day; wait statistics advisory | {"players":1000,"fronts":120,"days":400,"checks":400,"accepted":260,"expired":336,"declines":403,"overall":{"served":260,"mean":116.6808,"median":53,"p90":307},"zones":{"k1":{"served":29,"mean":113.8276,"median":7,"p90":337},"k2":{"served":36,"mean":129.6389,"median":89,"p90":304},"k3":{"served":32,"mean":121.625,"median":48,"p90":333},"k4":{"served":31,"mean":111.8065,"median":32,"p90":295},"k5":{"served":34,"mean":123.7941,"median":71,"p90":295},"k6":{"served":28,"mean":120.4286,"median":13,"p90":341},"k7":{"served":40,"mean":120.225,"median":87,"p90":297},"k8":{"served":30,"mean":87.3667,"median":17,"p90":235}},"unserved":740,"stillWaiting":740,"assumptions":{"mix":[0.3,0.45,0.25],"absenceProbability14Days":{"it":0.12,"vua":0.08,"cham":0.05},"acceptance":0.8,"responseDelayDays":[1,4],"rejoinAfterReclaim":false},"pass":true} | PASS |
| 2 | a | solo target, advisory under group | Vừa hours ±10%; outfit 2–3h; vehicle days 1 / 3–4 / 6–8 / 14–21 | {"outfit":{"day":2,"hours":2.5167},"basic":{"day":1,"hours":1.4},"kha":{"day":4,"hours":6.1667},"vip":{"day":7,"hours":12.5333},"dai_gia":{"day":18,"hours":35.3167}} | FAIL |
| 2 | a2 | solo target, advisory under group | Ít/Chăm/U18 days max(10%,1 day); U18 ranks 4/18h ±10% | {"it":{"days":[6,3,13,26,71],"ranks":{"tho":5.3333,"tho_ca":23.3333}},"cham":{"days":[1,1,2,4,9],"ranks":{"tho":5.3333,"tho_ca":23.3333}},"u18":{"days":[3,2,6,13,35],"ranks":{"tho":4.2333,"tho_ca":18.5833}},"u18_noboost":{"days":[3,2,7,13,36],"ranks":{"tho":5.3333,"tho_ca":23.3333}}} | PASS |
| 2 | b | real gate per group | 350k/full Chăm decay day and 120-day passive/active ≤30% | {"ownerGross":1483740,"fullCap":350000,"dayRatio":0.2359,"profiles":{"it":{"front":0.3707,"queued":0.3707},"vua":{"front":0.2044,"queued":0.2318},"cham":{"front":0.1531,"queued":0.1492},"cham_decay":{"front":0.1634,"queued":0.1622},"u18":{"front":0.2246,"queued":0.2246},"u18_noboost":{"front":0.222,"queued":0.222}}} | PASS |
| 2 | c | real gate per group | 120-day living/active gross 15–25% every profile and ladder | {"it":{"front":0.1578,"queued":0.1578},"vua":{"front":0.156,"queued":0.156},"cham":{"front":0.1558,"queued":0.1558},"cham_decay":{"front":0.1755,"queued":0.1755},"u18":{"front":0.1563,"queued":0.1563},"u18_noboost":{"front":0.1566,"queued":0.1566}} | PASS |
| 2 | d | real gate per group | No negative balance in either pass or ladder at any minute | {"it":208.3333,"vua":66.6667,"cham":424,"cham_decay":60,"u18":465.6667,"u18_noboost":456} | PASS |
| 2 | e | solo target, advisory under group | Totals 165M/120M ±2%; Chăm 95–130/70–100d; Vừa 170–260/125–200d; day120 ≤20M/65M while items remain | {"costs":{"front":165100000,"queued":120100000},"finish":{"it":{"front":null,"queued":358,"front120":{"wallet":4614866.6667,"itemsLeft":24},"queued120":{"wallet":4614866.6667,"itemsLeft":22}},"vua":{"front":184,"queued":139,"front120":{"wallet":2257666.6667,"itemsLeft":13},"queued120":{"wallet":817666.6667,"itemsLeft":10}},"cham":{"front":104,"queued":78,"front120":{"wallet":28518066.6667,"itemsLeft":0},"queued120":{"wallet":72758066.6667,"itemsLeft":0}},"cham_decay":{"front":117,"queued":88,"front120":{"wallet":5079166.6667,"itemsLeft":0},"queued120":{"wallet":49879166.6667,"itemsLeft":0}},"u18":{"front":298,"queued":230,"front120":{"wallet":3965001.6667,"itemsLeft":16},"queued120":{"wallet":3965001.6667,"itemsLeft":14}},"u18_noboost":{"front":301,"queued":232,"front120":{"wallet":2412466.6667,"itemsLeft":16},"queued120":{"wallet":2412466.6667,"itemsLeft":14}}}} | PASS |
| 2 | f | runtime invariant | Customer flow never multiplies counter money; till ≤ passiveCap | {"customers":[0,4,8,16,32,160],"counter":[418000,418000,418000,418000,418000,418000],"expected":418000,"till":350000,"cap":350000} | PASS |
| 2 | g | runtime invariant | U18 same-rank money unchanged each minute; only XP boosted | {"compared":240,"xpBoost":750,"xpPlain":600} | PASS |
| 2 | h | runtime invariant | Queue invariants each day; wait statistics advisory | {"players":1000,"fronts":120,"days":400,"checks":400,"accepted":260,"expired":336,"declines":403,"overall":{"served":260,"mean":116.6808,"median":53,"p90":307},"zones":{"k1":{"served":29,"mean":113.8276,"median":7,"p90":337},"k2":{"served":36,"mean":129.6389,"median":89,"p90":304},"k3":{"served":32,"mean":121.625,"median":48,"p90":333},"k4":{"served":31,"mean":111.8065,"median":32,"p90":295},"k5":{"served":34,"mean":123.7941,"median":71,"p90":295},"k6":{"served":28,"mean":120.4286,"median":13,"p90":341},"k7":{"served":40,"mean":120.225,"median":87,"p90":297},"k8":{"served":30,"mean":87.3667,"median":17,"p90":235}},"unserved":740,"stillWaiting":740,"assumptions":{"mix":[0.3,0.45,0.25],"absenceProbability14Days":{"it":0.12,"vua":0.08,"cham":0.05},"acceptance":0.8,"responseDelayDays":[1,4],"rejoinAfterReclaim":false},"pass":true} | PASS |
| 3 | a | solo target, advisory under group | Vừa hours ±10%; outfit 2–3h; vehicle days 1 / 3–4 / 6–8 / 14–21 | {"outfit":{"day":2,"hours":2.3833},"basic":{"day":1,"hours":1.3333},"kha":{"day":3,"hours":5.9167},"vip":{"day":6,"hours":11.95},"dai_gia":{"day":17,"hours":33.8}} | FAIL |
| 3 | a2 | solo target, advisory under group | Ít/Chăm/U18 days max(10%,1 day); U18 ranks 4/18h ±10% | {"it":{"days":[5,3,12,24,68],"ranks":{"tho":5.3333,"tho_ca":23.3333}},"cham":{"days":[1,1,2,3,9],"ranks":{"tho":5.3333,"tho_ca":23.3333}},"u18":{"days":[3,2,6,12,33],"ranks":{"tho":4.2333,"tho_ca":18.5833}},"u18_noboost":{"days":[3,2,6,12,34],"ranks":{"tho":5.3333,"tho_ca":23.3333}}} | FAIL |
| 3 | b | real gate per group | 350k/full Chăm decay day and 120-day passive/active ≤30% | {"ownerGross":1551270,"fullCap":350000,"dayRatio":0.2256,"profiles":{"it":{"front":0.3546,"queued":0.3546},"vua":{"front":0.2051,"queued":0.2271},"cham":{"front":0.149,"queued":0.1442},"cham_decay":{"front":0.1597,"queued":0.1574},"u18":{"front":0.2301,"queued":0.2301},"u18_noboost":{"front":0.226,"queued":0.226}}} | PASS |
| 3 | c | real gate per group | 120-day living/active gross 15–25% every profile and ladder | {"it":{"front":0.1509,"queued":0.1509},"vua":{"front":0.1492,"queued":0.1492},"cham":{"front":0.149,"queued":0.149},"cham_decay":{"front":0.1679,"queued":0.1679},"u18":{"front":0.1495,"queued":0.1495},"u18_noboost":{"front":0.1498,"queued":0.1498}} | FAIL |
| 3 | d | real gate per group | No negative balance in either pass or ladder at any minute | {"it":832.6667,"vua":11,"cham":10.6667,"cham_decay":88.3333,"u18":95,"u18_noboost":565} | PASS |
| 3 | e | solo target, advisory under group | Totals 165M/120M ±2%; Chăm 95–130/70–100d; Vừa 170–260/125–200d; day120 ≤20M/65M while items remain | {"costs":{"front":165100000,"queued":120100000},"finish":{"it":{"front":null,"queued":349,"front120":{"wallet":5483066.6667,"itemsLeft":24},"queued120":{"wallet":5483066.6667,"itemsLeft":22}},"vua":{"front":177,"queued":134,"front120":{"wallet":7454466.6667,"itemsLeft":13},"queued120":{"wallet":1614466.6667,"itemsLeft":8}},"cham":{"front":100,"queued":75,"front120":{"wallet":37854666.6667,"itemsLeft":0},"queued120":{"wallet":81894666.6667,"itemsLeft":0}},"cham_decay":{"front":112,"queued":84,"front120":{"wallet":13522566.6667,"itemsLeft":0},"queued120":{"wallet":58122566.6667,"itemsLeft":0}},"u18":{"front":288,"queued":222,"front120":{"wallet":6720376.6667,"itemsLeft":16},"queued120":{"wallet":6720376.6667,"itemsLeft":14}},"u18_noboost":{"front":291,"queued":225,"front120":{"wallet":5011866.6667,"itemsLeft":16},"queued120":{"wallet":5011866.6667,"itemsLeft":14}}}} | PASS |
| 3 | f | runtime invariant | Customer flow never multiplies counter money; till ≤ passiveCap | {"customers":[0,4,8,16,32,160],"counter":[436999,436999,436999,436999,436999,436999],"expected":436999,"till":350000,"cap":350000} | PASS |
| 3 | g | runtime invariant | U18 same-rank money unchanged each minute; only XP boosted | {"compared":240,"xpBoost":750,"xpPlain":600} | PASS |
| 3 | h | runtime invariant | Queue invariants each day; wait statistics advisory | {"players":1000,"fronts":120,"days":400,"checks":400,"accepted":260,"expired":336,"declines":403,"overall":{"served":260,"mean":116.6808,"median":53,"p90":307},"zones":{"k1":{"served":29,"mean":113.8276,"median":7,"p90":337},"k2":{"served":36,"mean":129.6389,"median":89,"p90":304},"k3":{"served":32,"mean":121.625,"median":48,"p90":333},"k4":{"served":31,"mean":111.8065,"median":32,"p90":295},"k5":{"served":34,"mean":123.7941,"median":71,"p90":295},"k6":{"served":28,"mean":120.4286,"median":13,"p90":341},"k7":{"served":40,"mean":120.225,"median":87,"p90":297},"k8":{"served":30,"mean":87.3667,"median":17,"p90":235}},"unserved":740,"stillWaiting":740,"assumptions":{"mix":[0.3,0.45,0.25],"absenceProbability14Days":{"it":0.12,"vua":0.08,"cham":0.05},"acceptance":0.8,"responseDelayDays":[1,4],"rejoinAfterReclaim":false},"pass":true} | PASS |
| 4 | a | solo target, advisory under group | Vừa hours ±10%; outfit 2–3h; vehicle days 1 / 3–4 / 6–8 / 14–21 | {"outfit":{"day":2,"hours":2.2667},"basic":{"day":1,"hours":1.2667},"kha":{"day":3,"hours":5.6833},"vip":{"day":6,"hours":11.4333},"dai_gia":{"day":17,"hours":32.4333}} | FAIL |
| 4 | a2 | solo target, advisory under group | Ít/Chăm/U18 days max(10%,1 day); U18 ranks 4/18h ±10% | {"it":{"days":[5,3,12,23,65],"ranks":{"tho":5.3333,"tho_ca":23.3333}},"cham":{"days":[1,1,2,3,9],"ranks":{"tho":5.3333,"tho_ca":23.3333}},"u18":{"days":[3,2,6,12,32],"ranks":{"tho":4.2333,"tho_ca":18.5833}},"u18_noboost":{"days":[3,2,6,12,33],"ranks":{"tho":5.3333,"tho_ca":23.3333}}} | FAIL |
| 4 | b | real gate per group | 350k/full Chăm decay day and 120-day passive/active ≤30% | {"ownerGross":1618560,"fullCap":350000,"dayRatio":0.2162,"profiles":{"it":{"front":0.3398,"queued":0.3398},"vua":{"front":0.2046,"queued":0.2238},"cham":{"front":0.1447,"queued":0.1398},"cham_decay":{"front":0.156,"queued":0.1528},"u18":{"front":0.2328,"queued":0.2377},"u18_noboost":{"front":0.2296,"queued":0.2296}}} | PASS |
| 4 | c | real gate per group | 120-day living/active gross 15–25% every profile and ladder | {"it":{"front":0.1446,"queued":0.1446},"vua":{"front":0.143,"queued":0.143},"cham":{"front":0.1428,"queued":0.1428},"cham_decay":{"front":0.1609,"queued":0.1609},"u18":{"front":0.1433,"queued":0.1433},"u18_noboost":{"front":0.1435,"queued":0.1435}} | FAIL |
| 4 | d | real gate per group | No negative balance in either pass or ladder at any minute | {"it":432.6667,"vua":56,"cham":18.3333,"cham_decay":124.3333,"u18":144.6667,"u18_noboost":13} | PASS |
| 4 | e | solo target, advisory under group | Totals 165M/120M ±2%; Chăm 95–130/70–100d; Vừa 170–260/125–200d; day120 ≤20M/65M while items remain | {"costs":{"front":165100000,"queued":120100000},"finish":{"it":{"front":null,"queued":340,"front120":{"wallet":6350466.6667,"itemsLeft":24},"queued120":{"wallet":6350466.6667,"itemsLeft":22}},"vua":{"front":170,"queued":129,"front120":{"wallet":12529666.6667,"itemsLeft":13},"queued120":{"wallet":489666.6667,"itemsLeft":5}},"cham":{"front":96,"queued":72,"front120":{"wallet":47065266.6667,"itemsLeft":0},"queued120":{"wallet":91025266.6667,"itemsLeft":0}},"cham_decay":{"front":108,"queued":81,"front120":{"wallet":21889466.6667,"itemsLeft":0},"queued120":{"wallet":66289466.6667,"itemsLeft":0}},"u18":{"front":280,"queued":215,"front120":{"wallet":2355781.6667,"itemsLeft":15},"queued120":{"wallet":2595781.6667,"itemsLeft":13}},"u18_noboost":{"front":282,"queued":218,"front120":{"wallet":606866.6667,"itemsLeft":15},"queued120":{"wallet":606866.6667,"itemsLeft":13}}}} | PASS |
| 4 | f | runtime invariant | Customer flow never multiplies counter money; till ≤ passiveCap | {"customers":[0,4,8,16,32,160],"counter":[456000,456000,456000,456000,456000,456000],"expected":456000,"till":350000,"cap":350000} | PASS |
| 4 | g | runtime invariant | U18 same-rank money unchanged each minute; only XP boosted | {"compared":240,"xpBoost":750,"xpPlain":600} | PASS |
| 4 | h | runtime invariant | Queue invariants each day; wait statistics advisory | {"players":1000,"fronts":120,"days":400,"checks":400,"accepted":260,"expired":336,"declines":403,"overall":{"served":260,"mean":116.6808,"median":53,"p90":307},"zones":{"k1":{"served":29,"mean":113.8276,"median":7,"p90":337},"k2":{"served":36,"mean":129.6389,"median":89,"p90":304},"k3":{"served":32,"mean":121.625,"median":48,"p90":333},"k4":{"served":31,"mean":111.8065,"median":32,"p90":295},"k5":{"served":34,"mean":123.7941,"median":71,"p90":295},"k6":{"served":28,"mean":120.4286,"median":13,"p90":341},"k7":{"served":40,"mean":120.225,"median":87,"p90":297},"k8":{"served":30,"mean":87.3667,"median":17,"p90":235}},"unserved":740,"stillWaiting":740,"assumptions":{"mix":[0.3,0.45,0.25],"absenceProbability14Days":{"it":0.12,"vua":0.08,"cham":0.05},"acceptance":0.8,"responseDelayDays":[1,4],"rejoinAfterReclaim":false},"pass":true} | PASS |
| 5 | a | solo target, advisory under group | Vừa hours ±10%; outfit 2–3h; vehicle days 1 / 3–4 / 6–8 / 14–21 | {"outfit":{"day":2,"hours":2.2667},"basic":{"day":1,"hours":1.2667},"kha":{"day":3,"hours":5.6833},"vip":{"day":6,"hours":11.4333},"dai_gia":{"day":17,"hours":32.4333}} | FAIL |
| 5 | a2 | solo target, advisory under group | Ít/Chăm/U18 days max(10%,1 day); U18 ranks 4/18h ±10% | {"it":{"days":[5,3,12,23,65],"ranks":{"tho":5.3333,"tho_ca":23.3333}},"cham":{"days":[1,1,2,3,9],"ranks":{"tho":5.3333,"tho_ca":23.3333}},"u18":{"days":[3,2,6,12,32],"ranks":{"tho":4.2333,"tho_ca":18.5833}},"u18_noboost":{"days":[3,2,6,12,33],"ranks":{"tho":5.3333,"tho_ca":23.3333}}} | FAIL |
| 5 | b | real gate per group | 350k/full Chăm decay day and 120-day passive/active ≤30% | {"ownerGross":1618560,"fullCap":350000,"dayRatio":0.2162,"profiles":{"it":{"front":0.3398,"queued":0.3398},"vua":{"front":0.2046,"queued":0.2238},"cham":{"front":0.1447,"queued":0.1398},"cham_decay":{"front":0.156,"queued":0.1528},"u18":{"front":0.2328,"queued":0.2377},"u18_noboost":{"front":0.2296,"queued":0.2296}}} | PASS |
| 5 | c | real gate per group | 120-day living/active gross 15–25% every profile and ladder | {"it":{"front":0.1446,"queued":0.1446},"vua":{"front":0.143,"queued":0.143},"cham":{"front":0.1428,"queued":0.1428},"cham_decay":{"front":0.1609,"queued":0.1609},"u18":{"front":0.1433,"queued":0.1433},"u18_noboost":{"front":0.1435,"queued":0.1435}} | FAIL |
| 5 | d | real gate per group | No negative balance in either pass or ladder at any minute | {"it":432.6667,"vua":56,"cham":18.3333,"cham_decay":124.3333,"u18":144.6667,"u18_noboost":13} | PASS |
| 5 | e | solo target, advisory under group | Totals 165M/120M ±2%; Chăm 95–130/70–100d; Vừa 170–260/125–200d; day120 ≤20M/65M while items remain | {"costs":{"front":165100000,"queued":120100000},"finish":{"it":{"front":null,"queued":340,"front120":{"wallet":6350466.6667,"itemsLeft":24},"queued120":{"wallet":6350466.6667,"itemsLeft":22}},"vua":{"front":170,"queued":129,"front120":{"wallet":12529666.6667,"itemsLeft":13},"queued120":{"wallet":489666.6667,"itemsLeft":5}},"cham":{"front":96,"queued":72,"front120":{"wallet":47065266.6667,"itemsLeft":0},"queued120":{"wallet":91025266.6667,"itemsLeft":0}},"cham_decay":{"front":108,"queued":81,"front120":{"wallet":21889466.6667,"itemsLeft":0},"queued120":{"wallet":66289466.6667,"itemsLeft":0}},"u18":{"front":280,"queued":215,"front120":{"wallet":2355781.6667,"itemsLeft":15},"queued120":{"wallet":2595781.6667,"itemsLeft":13}},"u18_noboost":{"front":282,"queued":218,"front120":{"wallet":606866.6667,"itemsLeft":15},"queued120":{"wallet":606866.6667,"itemsLeft":13}}}} | PASS |
| 5 | f | runtime invariant | Customer flow never multiplies counter money; till ≤ passiveCap | {"customers":[0,4,8,16,32,160],"counter":[456000,456000,456000,456000,456000,456000],"expected":456000,"till":350000,"cap":350000} | PASS |
| 5 | g | runtime invariant | U18 same-rank money unchanged each minute; only XP boosted | {"compared":240,"xpBoost":750,"xpPlain":600} | PASS |
| 5 | h | runtime invariant | Queue invariants each day; wait statistics advisory | {"players":1000,"fronts":120,"days":400,"checks":400,"accepted":260,"expired":336,"declines":403,"overall":{"served":260,"mean":116.6808,"median":53,"p90":307},"zones":{"k1":{"served":29,"mean":113.8276,"median":7,"p90":337},"k2":{"served":36,"mean":129.6389,"median":89,"p90":304},"k3":{"served":32,"mean":121.625,"median":48,"p90":333},"k4":{"served":31,"mean":111.8065,"median":32,"p90":295},"k5":{"served":34,"mean":123.7941,"median":71,"p90":295},"k6":{"served":28,"mean":120.4286,"median":13,"p90":341},"k7":{"served":40,"mean":120.225,"median":87,"p90":297},"k8":{"served":30,"mean":87.3667,"median":17,"p90":235}},"unserved":740,"stillWaiting":740,"assumptions":{"mix":[0.3,0.45,0.25],"absenceProbability14Days":{"it":0.12,"vua":0.08,"cham":0.05},"acceptance":0.8,"responseDelayDays":[1,4],"rejoinAfterReclaim":false},"pass":true} | PASS |

## 3. Trần ngày, đối chứng HARD/không trần và độ dài ca

Lưới đủ 560 ca = 7 hồ sơ × 2 stack × 2 tuổi tài khoản × 4 hạng × 5 nhóm. Hồ sơ: Ít 30 phút; Vừa 120; Chăm 240 xoay nghề; Chăm_decay 240 một nghề; U18 tối đa 60; long6h 360 một nghề; long8h 480 xoay nghề, người lớn. u18_noboost không thêm một hàng tiền trùng vì hạng cố định cho cùng tiền với u18. Hạng cố định là phép dò khả năng chạm trần, không giả định tài khoản mới đã lên hạng chủ.

S=quality 1, modifiers []; M=MAX-STACK quality 1.25, modifiers [0.35]. Trần tuổi tài khoản N (<72 giờ, lấy age=0) là 1500000 đ; L (≥72 giờ, lấy đúng 72 giờ) là 3500000 đ. earnedToday bắt đầu 0, không gồm tiền thụ động. SOFT gọi shiftPay thật mỗi phút, giữ decay; ca bắt đầu dưới trần trả đủ dù vượt trần, ca sau ×0.5. HARD là giả định kẹp mỗi khoản vào phần trần còn lại; không trần vẫn giữ decay và floor.

Phút chạm tính từ 1, là phút cuối khoảng trả tiền lần đầu đạt/vượt trần. “Sau chạm” chỉ cộng các khoảng bắt đầu tại/trên trần, không gồm phần vượt của khoảng chạm; JSON ghi riêng crossingOverrun và aboveCap. Với ca 6 phút, earnedToday và decay đều kiểm đầu ca như runtime. Δ% = (SOFT 6 phút − SOFT 1 phút) / SOFT 1 phút. Δ bao gồm floor: JSON còn ghi noCapDeltaDong và capSpecificDeltaDong để tách hiệu ứng này.

| n | Số ca chạm /112 | <72 giờ | ≥72 giờ |
|---|---|---|---|
| 1 | 21 | 19 | 2 |
| 2 | 24 | 21 | 3 |
| 3 | 26 | 23 | 3 |
| 4 | 29 | 25 | 4 |
| 5 | 29 | 25 | 4 |

Bảng dưới có 222 hàng: đủ 140 tổ hợp hạng chu và mọi hàng chạm trần ở hạng khác. “—” là không chạm/không cần tính lại; mọi hàng còn lại có trong JSON.

| n | Hồ sơ | Stack | Tuổi | Hạng | Trần đ | Chạm? | Phút | SOFT đ | Sau chạm đ | HARD đ | Không trần đ | Ca 6p: phút/tiền/sau chạm đ | Δ đ | Δ% |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | it | S | N | chu | 1500000 | không | — | 189990 | 0 | 189990 | 189990 | — | — | — |
| 1 | it | S | L | chu | 3500000 | không | — | 189990 | 0 | 189990 | 189990 | — | — | — |
| 1 | it | M | N | chu | 1500000 | không | — | 320610 | 0 | 320610 | 320610 | — | — | — |
| 1 | it | M | L | chu | 3500000 | không | — | 320610 | 0 | 320610 | 320610 | — | — | — |
| 1 | vua | S | N | chu | 1500000 | không | — | 759960 | 0 | 759960 | 759960 | — | — | — |
| 1 | vua | S | L | chu | 3500000 | không | — | 759960 | 0 | 759960 | 759960 | — | — | — |
| 1 | vua | M | N | chu | 1500000 | không | — | 1282440 | 0 | 1282440 | 1282440 | — | — | — |
| 1 | vua | M | L | chu | 3500000 | không | — | 1282440 | 0 | 1282440 | 1282440 | — | — | — |
| 1 | cham | S | N | chu | 1500000 | có | 237 | 1510419 | 9498 | 1500000 | 1519920 | 240/1520000/0 | 9581 | 0.634327% |
| 1 | cham | S | L | chu | 3500000 | không | — | 1519920 | 0 | 1519920 | 1519920 | — | — | — |
| 1 | cham | M | N | tho | 1500000 | có | 210 | 1613460 | 107550 | 1500000 | 1721040 | 210/1613660/107575 | 200 | 0.012396% |
| 1 | cham | M | N | tho_ca | 1500000 | có | 167 | 1831500 | 328500 | 1500000 | 2160000 | 168/1836000/324000 | 4500 | 0.2457% |
| 1 | cham | M | N | chu | 1500000 | có | 141 | 2035824 | 528957 | 1500000 | 2564880 | 144/2051992/512992 | 16168 | 0.794175% |
| 1 | cham | M | L | chu | 3500000 | không | — | 2564880 | 0 | 2564880 | 2564880 | — | — | — |
| 1 | cham_decay | S | N | chu | 1500000 | không | — | 1348920 | 0 | 1348920 | 1348920 | — | — | — |
| 1 | cham_decay | S | L | chu | 3500000 | không | — | 1348920 | 0 | 1348920 | 1348920 | — | — | — |
| 1 | cham_decay | M | N | tho | 1500000 | có | 235 | 1514900 | 12550 | 1500000 | 1527450 | 240/1527590/0 | 12690 | 0.837679% |
| 1 | cham_decay | M | N | tho_ca | 1500000 | có | 174 | 1709100 | 207900 | 1500000 | 1917000 | 174/1709100/207900 | 0 | 0% |
| 1 | cham_decay | M | N | chu | 1500000 | có | 141 | 1891554 | 384687 | 1500000 | 2276340 | 144/1907707/368707 | 16153 | 0.853954% |
| 1 | cham_decay | M | L | chu | 3500000 | không | — | 2276340 | 0 | 2276340 | 2276340 | — | — | — |
| 1 | u18 | S | N | chu | 1500000 | không | — | 379980 | 0 | 379980 | 379980 | — | — | — |
| 1 | u18 | S | L | chu | 3500000 | không | — | 379980 | 0 | 379980 | 379980 | — | — | — |
| 1 | u18 | M | N | chu | 1500000 | không | — | 641220 | 0 | 641220 | 641220 | — | — | — |
| 1 | u18 | M | L | chu | 3500000 | không | — | 641220 | 0 | 641220 | 641220 | — | — | — |
| 1 | long6h | S | N | chu | 1500000 | có | 300 | 1576860 | 75960 | 1500000 | 1652880 | 300/1577000/76000 | 140 | 0.008878% |
| 1 | long6h | S | L | chu | 3500000 | không | — | 1652880 | 0 | 1652880 | 1652880 | — | — | — |
| 1 | long6h | M | N | tho | 1500000 | có | 235 | 1686980 | 184630 | 1500000 | 1871610 | 240/1699710/172120 | 12730 | 0.754603% |
| 1 | long6h | M | N | tho_ca | 1500000 | có | 174 | 1925100 | 423900 | 1500000 | 2349000 | 174/1925100/423900 | 0 | 0% |
| 1 | long6h | M | N | chu | 1500000 | có | 141 | 2147994 | 641127 | 1500000 | 2789340 | 144/2164207/625207 | 16213 | 0.754797% |
| 1 | long6h | M | L | chu | 3500000 | không | — | 2789340 | 0 | 2789340 | 2789340 | — | — | — |
| 1 | long8h | S | N | hoc_viec | 1500000 | có | 462 | 1530750 | 29250 | 1500000 | 1560000 | 462/1530750/29250 | 0 | 0% |
| 1 | long8h | S | N | tho | 1500000 | có | 353 | 1770125 | 269875 | 1500000 | 2040000 | 354/1772250/267750 | 2125 | 0.120048% |
| 1 | long8h | S | N | tho_ca | 1500000 | có | 282 | 2031774 | 527868 | 1500000 | 2559840 | 282/2032000/528000 | 226 | 0.011123% |
| 1 | long8h | S | N | chu | 1500000 | có | 237 | 2270259 | 769338 | 1500000 | 3039840 | 240/2280000/760000 | 9741 | 0.42907% |
| 1 | long8h | S | L | chu | 3500000 | không | — | 3039840 | 0 | 3039840 | 3039840 | — | — | — |
| 1 | long8h | M | N | hoc_viec | 1500000 | có | 274 | 2067468 | 564852 | 1500000 | 2632320 | 276/2073078/559402 | 5610 | 0.271346% |
| 1 | long8h | M | N | tho | 1500000 | có | 210 | 2473860 | 967950 | 1500000 | 3442080 | 210/2474260/968175 | 400 | 0.016169% |
| 1 | long8h | M | N | tho_ca | 1500000 | có | 167 | 2911500 | 1408500 | 1500000 | 4320000 | 168/2916000/1404000 | 4500 | 0.15456% |
| 1 | long8h | M | N | chu | 1500000 | có | 141 | 3318144 | 1811277 | 1500000 | 5129760 | 144/3334472/1795472 | 16328 | 0.492082% |
| 1 | long8h | M | L | tho_ca | 3500000 | có | 389 | 3910500 | 409500 | 3500000 | 4320000 | 390/3915000/405000 | 4500 | 0.115075% |
| 1 | long8h | M | L | chu | 3500000 | có | 328 | 4317472 | 812136 | 3500000 | 5129760 | 330/4328425/801550 | 10953 | 0.25369% |
| 2 | it | S | N | chu | 1500000 | không | — | 208980 | 0 | 208980 | 208980 | — | — | — |
| 2 | it | S | L | chu | 3500000 | không | — | 208980 | 0 | 208980 | 208980 | — | — | — |
| 2 | it | M | N | chu | 1500000 | không | — | 352680 | 0 | 352680 | 352680 | — | — | — |
| 2 | it | M | L | chu | 3500000 | không | — | 352680 | 0 | 352680 | 352680 | — | — | — |
| 2 | vua | S | N | chu | 1500000 | không | — | 835920 | 0 | 835920 | 835920 | — | — | — |
| 2 | vua | S | L | chu | 3500000 | không | — | 835920 | 0 | 835920 | 835920 | — | — | — |
| 2 | vua | M | N | chu | 1500000 | không | — | 1410720 | 0 | 1410720 | 1410720 | — | — | — |
| 2 | vua | M | L | chu | 3500000 | không | — | 1410720 | 0 | 1410720 | 1410720 | — | — | — |
| 2 | cham | S | N | chu | 1500000 | có | 216 | 1588248 | 83592 | 1500000 | 1671840 | 216/1588400/83600 | 152 | 0.00957% |
| 2 | cham | S | L | chu | 3500000 | không | — | 1671840 | 0 | 1671840 | 1671840 | — | — | — |
| 2 | cham | M | N | tho | 1500000 | có | 191 | 1700055 | 193256 | 1500000 | 1893360 | 192/1704024/189336 | 3969 | 0.233463% |
| 2 | cham | M | N | tho_ca | 1500000 | có | 152 | 1940400 | 435600 | 1500000 | 2376000 | 156/1960200/415800 | 19800 | 1.020408% |
| 2 | cham | M | N | chu | 1500000 | có | 128 | 2163104 | 658336 | 1500000 | 2821440 | 132/2186638/634824 | 23534 | 1.087974% |
| 2 | cham | M | L | chu | 3500000 | không | — | 2821440 | 0 | 2821440 | 2821440 | — | — | — |
| 2 | cham_decay | S | N | chu | 1500000 | không | — | 1483740 | 0 | 1483740 | 1483740 | — | — | — |
| 2 | cham_decay | S | L | chu | 3500000 | không | — | 1483740 | 0 | 1483740 | 1483740 | — | — | — |
| 2 | cham_decay | M | N | tho | 1500000 | có | 208 | 1591978 | 88352 | 1500000 | 1680330 | 210/1597525/82835 | 5547 | 0.348434% |
| 2 | cham_decay | M | N | tho_ca | 1500000 | có | 153 | 1807245 | 301455 | 1500000 | 2108700 | 156/1817640/291060 | 10395 | 0.575185% |
| 2 | cham_decay | M | N | chu | 1500000 | có | 128 | 2004344 | 499576 | 1500000 | 2504010 | 132/2027938/476124 | 23594 | 1.177143% |
| 2 | cham_decay | M | L | chu | 3500000 | không | — | 2504010 | 0 | 2504010 | 2504010 | — | — | — |
| 2 | u18 | S | N | chu | 1500000 | không | — | 417960 | 0 | 417960 | 417960 | — | — | — |
| 2 | u18 | S | L | chu | 3500000 | không | — | 417960 | 0 | 417960 | 417960 | — | — | — |
| 2 | u18 | M | N | chu | 1500000 | không | — | 705360 | 0 | 705360 | 705360 | — | — | — |
| 2 | u18 | M | L | chu | 3500000 | không | — | 705360 | 0 | 705360 | 705360 | — | — | — |
| 2 | long6h | S | N | tho_ca | 1500000 | có | 347 | 1515711 | 15249 | 1500000 | 1530960 | 348/1517120/14080 | 1409 | 0.09296% |
| 2 | long6h | S | N | chu | 1500000 | có | 246 | 1659258 | 158802 | 1500000 | 1818060 | 246/1659445/158840 | 187 | 0.01127% |
| 2 | long6h | S | L | chu | 3500000 | không | — | 1818060 | 0 | 1818060 | 1818060 | — | — | — |
| 2 | long6h | M | N | hoc_viec | 1500000 | có | 330 | 1538130 | 36180 | 1500000 | 1574340 | 330/1538320/36195 | 190 | 0.012353% |
| 2 | long6h | M | N | tho | 1500000 | có | 208 | 1781218 | 277592 | 1500000 | 2058930 | 210/1786845/272155 | 5627 | 0.315907% |
| 2 | long6h | M | N | tho_ca | 1500000 | có | 153 | 2044845 | 539055 | 1500000 | 2583900 | 156/2055240/528660 | 10395 | 0.508351% |
| 2 | long6h | M | N | chu | 1500000 | có | 128 | 2286464 | 781696 | 1500000 | 3068250 | 132/2310078/758264 | 23614 | 1.032774% |
| 2 | long6h | M | L | chu | 3500000 | không | — | 3068250 | 0 | 3068250 | 3068250 | — | — | — |
| 2 | long8h | S | N | hoc_viec | 1500000 | có | 420 | 1608720 | 107220 | 1500000 | 1716000 | 420/1608750/107250 | 30 | 0.001865% |
| 2 | long8h | S | N | tho | 1500000 | có | 321 | 1872258 | 371583 | 1500000 | 2244000 | 324/1879350/364650 | 7092 | 0.378794% |
| 2 | long8h | S | N | tho_ca | 1500000 | có | 256 | 2158688 | 656992 | 1500000 | 2815680 | 258/2164800/651200 | 6112 | 0.283135% |
| 2 | long8h | S | N | chu | 1500000 | có | 216 | 2424168 | 919512 | 1500000 | 3343680 | 216/2424400/919600 | 232 | 0.00957% |
| 2 | long8h | S | L | chu | 3500000 | không | — | 3343680 | 0 | 3343680 | 3343680 | — | — | — |
| 2 | long8h | M | N | hoc_viec | 1500000 | có | 249 | 2198664 | 696696 | 1500000 | 2895360 | 252/2207956/687724 | 9292 | 0.42262% |
| 2 | long8h | M | N | tho | 1500000 | có | 191 | 2646615 | 1139816 | 1500000 | 3786720 | 192/2650704/1136016 | 4089 | 0.154499% |
| 2 | long8h | M | N | tho_ca | 1500000 | có | 152 | 3128400 | 1623600 | 1500000 | 4752000 | 156/3148200/1603800 | 19800 | 0.632911% |
| 2 | long8h | M | N | chu | 1500000 | có | 128 | 3573824 | 2069056 | 1500000 | 5642880 | 132/3597358/2045544 | 23534 | 0.65851% |
| 2 | long8h | M | L | tho | 3500000 | có | 444 | 3644700 | 141984 | 3500000 | 3786720 | 444/3644718/142002 | 18 | 0.000494% |
| 2 | long8h | M | L | tho_ca | 3500000 | có | 354 | 4128300 | 623700 | 3500000 | 4752000 | 354/4128300/623700 | 0 | 0% |
| 2 | long8h | M | L | chu | 3500000 | có | 298 | 4573084 | 1069796 | 3500000 | 5642880 | 300/4584890/1058040 | 11806 | 0.258163% |
| 3 | it | S | N | chu | 1500000 | không | — | 218490 | 0 | 218490 | 218490 | — | — | — |
| 3 | it | S | L | chu | 3500000 | không | — | 218490 | 0 | 218490 | 218490 | — | — | — |
| 3 | it | M | N | chu | 1500000 | không | — | 368700 | 0 | 368700 | 368700 | — | — | — |
| 3 | it | M | L | chu | 3500000 | không | — | 368700 | 0 | 368700 | 368700 | — | — | — |
| 3 | vua | S | N | chu | 1500000 | không | — | 873960 | 0 | 873960 | 873960 | — | — | — |
| 3 | vua | S | L | chu | 3500000 | không | — | 873960 | 0 | 873960 | 873960 | — | — | — |
| 3 | vua | M | N | chu | 1500000 | không | — | 1474800 | 0 | 1474800 | 1474800 | — | — | — |
| 3 | vua | M | L | chu | 3500000 | không | — | 1474800 | 0 | 1474800 | 1474800 | — | — | — |
| 3 | cham | S | N | chu | 1500000 | có | 206 | 1624092 | 123794 | 1500000 | 1747920 | 210/1638750/109250 | 14658 | 0.902535% |
| 3 | cham | S | L | chu | 3500000 | không | — | 1747920 | 0 | 1747920 | 1747920 | — | — | — |
| 3 | cham | M | N | hoc_viec | 1500000 | có | 238 | 1507372 | 6306 | 1500000 | 1513680 | 240/1513680/0 | 6308 | 0.418477% |
| 3 | cham | M | N | tho | 1500000 | có | 182 | 1740088 | 239134 | 1500000 | 1979280 | 186/1756713/222678 | 16625 | 0.955411% |
| 3 | cham | M | N | tho_ca | 1500000 | có | 145 | 1992375 | 491625 | 1500000 | 2484000 | 150/2018210/465735 | 25835 | 1.296694% |
| 3 | cham | M | N | chu | 1500000 | có | 123 | 2230635 | 718965 | 1500000 | 2949600 | 126/2249152/700549 | 18517 | 0.830122% |
| 3 | cham | M | L | chu | 3500000 | không | — | 2949600 | 0 | 2949600 | 2949600 | — | — | — |
| 3 | cham_decay | S | N | chu | 1500000 | có | 230 | 1525780 | 25490 | 1500000 | 1551270 | 234/1536040/15294 | 10260 | 0.672443% |
| 3 | cham_decay | S | L | chu | 3500000 | không | — | 1551270 | 0 | 1551270 | 1551270 | — | — | — |
| 3 | cham_decay | M | N | tho | 1500000 | có | 196 | 1629592 | 126984 | 1500000 | 1756620 | 198/1635485/121240 | 5893 | 0.361624% |
| 3 | cham_decay | M | N | tho_ca | 1500000 | có | 145 | 1852605 | 351855 | 1500000 | 2204460 | 150/1878485/326010 | 25880 | 1.396952% |
| 3 | cham_decay | M | N | chu | 1500000 | có | 123 | 2064675 | 553005 | 1500000 | 2617770 | 126/2083237/534634 | 18562 | 0.899028% |
| 3 | cham_decay | M | L | chu | 3500000 | không | — | 2617770 | 0 | 2617770 | 2617770 | — | — | — |
| 3 | u18 | S | N | chu | 1500000 | không | — | 436980 | 0 | 436980 | 436980 | — | — | — |
| 3 | u18 | S | L | chu | 3500000 | không | — | 436980 | 0 | 436980 | 436980 | — | — | — |
| 3 | u18 | M | N | chu | 1500000 | không | — | 737400 | 0 | 737400 | 737400 | — | — | — |
| 3 | u18 | M | L | chu | 3500000 | không | — | 737400 | 0 | 737400 | 737400 | — | — | — |
| 3 | long6h | S | N | tho_ca | 1500000 | có | 319 | 1550373 | 50266 | 1500000 | 1600680 | 324/1556640/44160 | 6267 | 0.404225% |
| 3 | long6h | S | N | chu | 1500000 | có | 230 | 1700500 | 200210 | 1500000 | 1900830 | 234/1710840/190094 | 10340 | 0.608056% |
| 3 | long6h | S | L | chu | 3500000 | không | — | 1900830 | 0 | 1900830 | 1900830 | — | — | — |
| 3 | long6h | M | N | hoc_viec | 1500000 | có | 303 | 1574073 | 71877 | 1500000 | 1645950 | 306/1577993/68112 | 3920 | 0.249035% |
| 3 | long6h | M | N | tho | 1500000 | có | 196 | 1827472 | 324864 | 1500000 | 2152500 | 198/1833425/319180 | 5953 | 0.325751% |
| 3 | long6h | M | N | tho_ca | 1500000 | có | 145 | 2101005 | 600255 | 1500000 | 2701260 | 150/2126885/574410 | 25880 | 1.231791% |
| 3 | long6h | M | N | chu | 1500000 | có | 123 | 2359635 | 847965 | 1500000 | 3207690 | 126/2378197/829594 | 18562 | 0.786647% |
| 3 | long6h | M | L | chu | 3500000 | không | — | 3207690 | 0 | 3207690 | 3207690 | — | — | — |
| 3 | long8h | S | N | hoc_viec | 1500000 | có | 402 | 1647978 | 145704 | 1500000 | 1793760 | 402/1648231/145756 | 253 | 0.015352% |
| 3 | long8h | S | N | tho | 1500000 | có | 307 | 1922948 | 422639 | 1500000 | 2345760 | 312/1935384/410536 | 12436 | 0.646715% |
| 3 | long8h | S | N | tho_ca | 1500000 | có | 245 | 2223095 | 720510 | 1500000 | 2943840 | 246/2226400/717600 | 3305 | 0.148667% |
| 3 | long8h | S | N | chu | 1500000 | có | 206 | 2497932 | 997634 | 1500000 | 3495840 | 210/2512750/983250 | 14818 | 0.593211% |
| 3 | long8h | S | L | chu | 3500000 | không | — | 3495840 | 0 | 3495840 | 3495840 | — | — | — |
| 3 | long8h | M | N | hoc_viec | 1500000 | có | 238 | 2264092 | 763026 | 1500000 | 3027360 | 240/2270520/756840 | 6428 | 0.283911% |
| 3 | long8h | M | N | tho | 1500000 | có | 182 | 2729608 | 1228654 | 1500000 | 3958560 | 186/2746393/1212358 | 16785 | 0.614923% |
| 3 | long8h | M | N | tho_ca | 1500000 | có | 145 | 3234375 | 1733625 | 1500000 | 4968000 | 150/3260170/1707695 | 25795 | 0.797527% |
| 3 | long8h | M | N | chu | 1500000 | có | 123 | 3705435 | 2193765 | 1500000 | 5899200 | 126/3723992/2175389 | 18557 | 0.500805% |
| 3 | long8h | M | L | tho | 3500000 | có | 425 | 3731740 | 226765 | 3500000 | 3958560 | 426/3736113/222678 | 4373 | 0.117184% |
| 3 | long8h | M | L | tho_ca | 3500000 | có | 339 | 4238325 | 729675 | 3500000 | 4968000 | 342/4253770/714127 | 15445 | 0.364413% |
| 3 | long8h | M | L | chu | 3500000 | có | 285 | 4700925 | 1198275 | 3500000 | 5899200 | 288/4719536/1179872 | 18611 | 0.395901% |
| 4 | it | S | N | chu | 1500000 | không | — | 227970 | 0 | 227970 | 227970 | — | — | — |
| 4 | it | S | L | chu | 3500000 | không | — | 227970 | 0 | 227970 | 227970 | — | — | — |
| 4 | it | M | N | chu | 1500000 | không | — | 384750 | 0 | 384750 | 384750 | — | — | — |
| 4 | it | M | L | chu | 3500000 | không | — | 384750 | 0 | 384750 | 384750 | — | — | — |
| 4 | vua | S | N | chu | 1500000 | không | — | 911880 | 0 | 911880 | 911880 | — | — | — |
| 4 | vua | S | L | chu | 3500000 | không | — | 911880 | 0 | 911880 | 911880 | — | — | — |
| 4 | vua | M | N | chu | 1500000 | có | 117 | 1519761 | 19236 | 1500000 | 1539000 | 120/1539000/0 | 19239 | 1.265923% |
| 4 | vua | M | L | chu | 3500000 | không | — | 1539000 | 0 | 1539000 | 1539000 | — | — | — |
| 4 | cham | S | N | tho_ca | 1500000 | có | 235 | 1519760 | 15995 | 1500000 | 1535760 | 240/1536000/0 | 16240 | 1.06859% |
| 4 | cham | S | N | chu | 1500000 | có | 198 | 1664160 | 159558 | 1500000 | 1823760 | 198/1664400/159600 | 240 | 0.014422% |
| 4 | cham | S | L | chu | 3500000 | không | — | 1823760 | 0 | 1823760 | 1823760 | — | — | — |
| 4 | cham | M | N | hoc_viec | 1500000 | có | 228 | 1539948 | 39480 | 1500000 | 1579440 | 228/1539992/39486 | 44 | 0.002857% |
| 4 | cham | M | N | tho | 1500000 | có | 175 | 1785745 | 279695 | 1500000 | 2065440 | 180/1807290/258180 | 21545 | 1.206499% |
| 4 | cham | M | N | tho_ca | 1500000 | có | 139 | 2046600 | 545400 | 1500000 | 2592000 | 144/2073600/518400 | 27000 | 1.319261% |
| 4 | cham | M | N | chu | 1500000 | có | 117 | 2289201 | 788676 | 1500000 | 3078000 | 120/2308500/769500 | 19299 | 0.843045% |
| 4 | cham | M | L | chu | 3500000 | không | — | 3078000 | 0 | 3078000 | 3078000 | — | — | — |
| 4 | cham_decay | S | N | chu | 1500000 | có | 218 | 1560040 | 58498 | 1500000 | 1618560 | 222/1570905/47877 | 10865 | 0.696457% |
| 4 | cham_decay | S | L | chu | 3500000 | không | — | 1618560 | 0 | 1618560 | 1618560 | — | — | — |
| 4 | cham_decay | M | N | tho | 1500000 | có | 185 | 1667400 | 165660 | 1500000 | 1833060 | 186/1670458/162657 | 3058 | 0.183399% |
| 4 | cham_decay | M | N | tho_ca | 1500000 | có | 139 | 1900710 | 399510 | 1500000 | 2300310 | 144/1927800/372600 | 27090 | 1.425257% |
| 4 | cham_decay | M | N | chu | 1500000 | có | 117 | 2116041 | 615516 | 1500000 | 2731680 | 120/2135355/596355 | 19314 | 0.912742% |
| 4 | cham_decay | M | L | chu | 3500000 | không | — | 2731680 | 0 | 2731680 | 2731680 | — | — | — |
| 4 | u18 | S | N | chu | 1500000 | không | — | 455940 | 0 | 455940 | 455940 | — | — | — |
| 4 | u18 | S | L | chu | 3500000 | không | — | 455940 | 0 | 455940 | 455940 | — | — | — |
| 4 | u18 | M | N | chu | 1500000 | không | — | 769500 | 0 | 769500 | 769500 | — | — | — |
| 4 | u18 | M | L | chu | 3500000 | không | — | 769500 | 0 | 769500 | 769500 | — | — | — |
| 4 | long6h | S | N | tho_ca | 1500000 | có | 294 | 1585680 | 84480 | 1500000 | 1670160 | 294/1585920/84480 | 240 | 0.015135% |
| 4 | long6h | S | N | chu | 1500000 | có | 218 | 1742440 | 240898 | 1500000 | 1983360 | 222/1753305/230277 | 10865 | 0.623551% |
| 4 | long6h | S | L | chu | 3500000 | không | — | 1983360 | 0 | 1983360 | 1983360 | — | — | — |
| 4 | long6h | M | N | hoc_viec | 1500000 | có | 278 | 1609618 | 107912 | 1500000 | 1717530 | 282/1615016/102661 | 5398 | 0.335359% |
| 4 | long6h | M | N | tho | 1500000 | có | 185 | 1873920 | 372180 | 1500000 | 2246100 | 186/1876998/369197 | 3078 | 0.164255% |
| 4 | long6h | M | N | tho_ca | 1500000 | có | 139 | 2159910 | 658710 | 1500000 | 2818710 | 144/2187000/631800 | 27090 | 1.254219% |
| 4 | long6h | M | N | chu | 1500000 | có | 117 | 2423841 | 923316 | 1500000 | 3347280 | 120/2443155/904155 | 19314 | 0.796834% |
| 4 | long6h | M | L | chu | 3500000 | không | — | 3347280 | 0 | 3347280 | 3347280 | — | — | — |
| 4 | long8h | S | N | hoc_viec | 1500000 | có | 385 | 1686750 | 185250 | 1500000 | 1872000 | 390/1696500/175500 | 9750 | 0.578035% |
| 4 | long8h | S | N | tho | 1500000 | có | 295 | 1976250 | 471750 | 1500000 | 2448000 | 300/1989000/459000 | 12750 | 0.645161% |
| 4 | long8h | S | N | tho_ca | 1500000 | có | 235 | 2287520 | 783755 | 1500000 | 3071520 | 240/2304000/768000 | 16480 | 0.720431% |
| 4 | long8h | S | N | chu | 1500000 | có | 198 | 2575920 | 1071318 | 1500000 | 3647520 | 198/2576400/1071600 | 480 | 0.018634% |
| 4 | long8h | S | L | chu | 3500000 | có | 461 | 3575320 | 72181 | 3500000 | 3647520 | 462/3579600/68400 | 4280 | 0.11971% |
| 4 | long8h | M | N | hoc_viec | 1500000 | có | 228 | 2329548 | 829080 | 1500000 | 3158880 | 228/2329712/829206 | 164 | 0.00704% |
| 4 | long8h | M | N | tho | 1500000 | có | 175 | 2818465 | 1312415 | 1500000 | 4130880 | 180/2840010/1290900 | 21545 | 0.764423% |
| 4 | long8h | M | N | tho_ca | 1500000 | có | 139 | 3342600 | 1841400 | 1500000 | 5184000 | 144/3369600/1814400 | 27000 | 0.807754% |
| 4 | long8h | M | N | chu | 1500000 | có | 117 | 3828081 | 2327556 | 1500000 | 6156000 | 120/3847500/2308500 | 19419 | 0.507278% |
| 4 | long8h | M | L | tho | 3500000 | có | 407 | 3816761 | 314119 | 3500000 | 4130880 | 408/3821132/309816 | 4371 | 0.114521% |
| 4 | long8h | M | L | tho_ca | 3500000 | có | 325 | 4347000 | 837000 | 3500000 | 5184000 | 330/4374000/810000 | 27000 | 0.621118% |
| 4 | long8h | M | L | chu | 3500000 | có | 273 | 4828509 | 1327284 | 3500000 | 6156000 | 276/4847850/1308150 | 19341 | 0.400558% |
| 5 | it | S | N | chu | 1500000 | không | — | 227970 | 0 | 227970 | 227970 | — | — | — |
| 5 | it | S | L | chu | 3500000 | không | — | 227970 | 0 | 227970 | 227970 | — | — | — |
| 5 | it | M | N | chu | 1500000 | không | — | 384750 | 0 | 384750 | 384750 | — | — | — |
| 5 | it | M | L | chu | 3500000 | không | — | 384750 | 0 | 384750 | 384750 | — | — | — |
| 5 | vua | S | N | chu | 1500000 | không | — | 911880 | 0 | 911880 | 911880 | — | — | — |
| 5 | vua | S | L | chu | 3500000 | không | — | 911880 | 0 | 911880 | 911880 | — | — | — |
| 5 | vua | M | N | chu | 1500000 | có | 117 | 1519761 | 19236 | 1500000 | 1539000 | 120/1539000/0 | 19239 | 1.265923% |
| 5 | vua | M | L | chu | 3500000 | không | — | 1539000 | 0 | 1539000 | 1539000 | — | — | — |
| 5 | cham | S | N | tho_ca | 1500000 | có | 235 | 1519760 | 15995 | 1500000 | 1535760 | 240/1536000/0 | 16240 | 1.06859% |
| 5 | cham | S | N | chu | 1500000 | có | 198 | 1664160 | 159558 | 1500000 | 1823760 | 198/1664400/159600 | 240 | 0.014422% |
| 5 | cham | S | L | chu | 3500000 | không | — | 1823760 | 0 | 1823760 | 1823760 | — | — | — |
| 5 | cham | M | N | hoc_viec | 1500000 | có | 228 | 1539948 | 39480 | 1500000 | 1579440 | 228/1539992/39486 | 44 | 0.002857% |
| 5 | cham | M | N | tho | 1500000 | có | 175 | 1785745 | 279695 | 1500000 | 2065440 | 180/1807290/258180 | 21545 | 1.206499% |
| 5 | cham | M | N | tho_ca | 1500000 | có | 139 | 2046600 | 545400 | 1500000 | 2592000 | 144/2073600/518400 | 27000 | 1.319261% |
| 5 | cham | M | N | chu | 1500000 | có | 117 | 2289201 | 788676 | 1500000 | 3078000 | 120/2308500/769500 | 19299 | 0.843045% |
| 5 | cham | M | L | chu | 3500000 | không | — | 3078000 | 0 | 3078000 | 3078000 | — | — | — |
| 5 | cham_decay | S | N | chu | 1500000 | có | 218 | 1560040 | 58498 | 1500000 | 1618560 | 222/1570905/47877 | 10865 | 0.696457% |
| 5 | cham_decay | S | L | chu | 3500000 | không | — | 1618560 | 0 | 1618560 | 1618560 | — | — | — |
| 5 | cham_decay | M | N | tho | 1500000 | có | 185 | 1667400 | 165660 | 1500000 | 1833060 | 186/1670458/162657 | 3058 | 0.183399% |
| 5 | cham_decay | M | N | tho_ca | 1500000 | có | 139 | 1900710 | 399510 | 1500000 | 2300310 | 144/1927800/372600 | 27090 | 1.425257% |
| 5 | cham_decay | M | N | chu | 1500000 | có | 117 | 2116041 | 615516 | 1500000 | 2731680 | 120/2135355/596355 | 19314 | 0.912742% |
| 5 | cham_decay | M | L | chu | 3500000 | không | — | 2731680 | 0 | 2731680 | 2731680 | — | — | — |
| 5 | u18 | S | N | chu | 1500000 | không | — | 455940 | 0 | 455940 | 455940 | — | — | — |
| 5 | u18 | S | L | chu | 3500000 | không | — | 455940 | 0 | 455940 | 455940 | — | — | — |
| 5 | u18 | M | N | chu | 1500000 | không | — | 769500 | 0 | 769500 | 769500 | — | — | — |
| 5 | u18 | M | L | chu | 3500000 | không | — | 769500 | 0 | 769500 | 769500 | — | — | — |
| 5 | long6h | S | N | tho_ca | 1500000 | có | 294 | 1585680 | 84480 | 1500000 | 1670160 | 294/1585920/84480 | 240 | 0.015135% |
| 5 | long6h | S | N | chu | 1500000 | có | 218 | 1742440 | 240898 | 1500000 | 1983360 | 222/1753305/230277 | 10865 | 0.623551% |
| 5 | long6h | S | L | chu | 3500000 | không | — | 1983360 | 0 | 1983360 | 1983360 | — | — | — |
| 5 | long6h | M | N | hoc_viec | 1500000 | có | 278 | 1609618 | 107912 | 1500000 | 1717530 | 282/1615016/102661 | 5398 | 0.335359% |
| 5 | long6h | M | N | tho | 1500000 | có | 185 | 1873920 | 372180 | 1500000 | 2246100 | 186/1876998/369197 | 3078 | 0.164255% |
| 5 | long6h | M | N | tho_ca | 1500000 | có | 139 | 2159910 | 658710 | 1500000 | 2818710 | 144/2187000/631800 | 27090 | 1.254219% |
| 5 | long6h | M | N | chu | 1500000 | có | 117 | 2423841 | 923316 | 1500000 | 3347280 | 120/2443155/904155 | 19314 | 0.796834% |
| 5 | long6h | M | L | chu | 3500000 | không | — | 3347280 | 0 | 3347280 | 3347280 | — | — | — |
| 5 | long8h | S | N | hoc_viec | 1500000 | có | 385 | 1686750 | 185250 | 1500000 | 1872000 | 390/1696500/175500 | 9750 | 0.578035% |
| 5 | long8h | S | N | tho | 1500000 | có | 295 | 1976250 | 471750 | 1500000 | 2448000 | 300/1989000/459000 | 12750 | 0.645161% |
| 5 | long8h | S | N | tho_ca | 1500000 | có | 235 | 2287520 | 783755 | 1500000 | 3071520 | 240/2304000/768000 | 16480 | 0.720431% |
| 5 | long8h | S | N | chu | 1500000 | có | 198 | 2575920 | 1071318 | 1500000 | 3647520 | 198/2576400/1071600 | 480 | 0.018634% |
| 5 | long8h | S | L | chu | 3500000 | có | 461 | 3575320 | 72181 | 3500000 | 3647520 | 462/3579600/68400 | 4280 | 0.11971% |
| 5 | long8h | M | N | hoc_viec | 1500000 | có | 228 | 2329548 | 829080 | 1500000 | 3158880 | 228/2329712/829206 | 164 | 0.00704% |
| 5 | long8h | M | N | tho | 1500000 | có | 175 | 2818465 | 1312415 | 1500000 | 4130880 | 180/2840010/1290900 | 21545 | 0.764423% |
| 5 | long8h | M | N | tho_ca | 1500000 | có | 139 | 3342600 | 1841400 | 1500000 | 5184000 | 144/3369600/1814400 | 27000 | 0.807754% |
| 5 | long8h | M | N | chu | 1500000 | có | 117 | 3828081 | 2327556 | 1500000 | 6156000 | 120/3847500/2308500 | 19419 | 0.507278% |
| 5 | long8h | M | L | tho | 3500000 | có | 407 | 3816761 | 314119 | 3500000 | 4130880 | 408/3821132/309816 | 4371 | 0.114521% |
| 5 | long8h | M | L | tho_ca | 3500000 | có | 325 | 4347000 | 837000 | 3500000 | 5184000 | 330/4374000/810000 | 27000 | 0.621118% |
| 5 | long8h | M | L | chu | 3500000 | có | 273 | 4828509 | 1327284 | 3500000 | 6156000 | 276/4847850/1308150 | 19341 | 0.400558% |

Chênh lệch ca 6 phút lớn nhất trong các ca chạm: 27090 đ (1.425257%) tại 4/cham_decay/max_stack/first72h/tho_ca. Đây là kiểm chức năng theo quy tắc trả tiền, không phải số đo hiệu năng.

## 4. XP tài năng và ngưỡng cộng tối đa 100%

Số đo dùng groupBonusPct thật và talentXpMul thật. Club yêu cầu hai người đã cùng câu lạc bộ trước startedAt; bộ vai đầy đủ chỉ có tại đúng n=4 với bốn vai hợp lệ khác nhau. U18-active cộng thêm 50 điểm % trong 30 phút đầu; sau đó dùng cột người lớn. Không mô hình hóa tiến triển tài năng. Job XP không có tham số nhóm.

| n | Bối cảnh | % nhóm thô → groupBonusPct | Nhóm bị cắt điểm % | Người lớn: tổng % / hệ số / cắt | U18-active: tổng % / hệ số / cắt |
|---|---|---|---|---|---|
| 1 | thường | 0→0 | 0 | 0% / ×1 / 0 | 50% / ×1.5 / 0 |
| 1 | +club | 0→0 | 0 | 0% / ×1 / 0 | 50% / ×1.5 / 0 |
| 2 | thường | 20→20 | 0 | 20% / ×1.2 / 0 | 70% / ×1.7 / 0 |
| 2 | +club | 45→45 | 0 | 45% / ×1.45 / 0 | 95% / ×1.95 / 0 |
| 3 | thường | 35→35 | 0 | 35% / ×1.35 / 0 | 85% / ×1.85 / 0 |
| 3 | +club | 60→60 | 0 | 60% / ×1.6 / 0 | 110% / ×2 / 10 |
| 4 | thường | 50→50 | 0 | 50% / ×1.5 / 0 | 100% / ×2 / 0 |
| 4 | +club | 75→75 | 0 | 75% / ×1.75 / 0 | 125% / ×2 / 25 |
| 4 | +club +4 vai đầy đủ | 100→100 | 0 | 100% / ×2 / 0 | 150% / ×2 / 50 |
| 5 | thường | 50→50 | 0 | 50% / ×1.5 / 0 | 100% / ×2 / 0 |
| 5 | +club | 75→75 | 0 | 75% / ×1.75 / 0 | 125% / ×2 / 25 |

## 5. Phát hiện và giới hạn

- groupMoney dùng min(4,n): người thứ 5 không tăng tiền so với người thứ 4. 15 điểm kiểm tra clone (3 mỗi n) bằng direct shiftPay; loaded tables deep-equal trước/sau toàn bộ phép chạy.
- jobWage hardcode softCapFactor=0.5 và decay ở 150/240 phút thành 0.7/0.4; không đọc economy.softCapFactor hay economy.decay. Sửa riêng JSON ở hai trường này có hiệu ứng bằng 0 trong runSim và runtime hiện tại.
- Gate c kiểm living/active 15–25% ở tất cả 6 profile và cả hai ladder. Tiền nhóm tăng mà living không tăng làm tỷ lệ giảm; đây là lệch ngưỡng thật cần chủ dự án quyết định. Gate b vẫn chỉ kiểm Chăm/Chăm_decay và tỷ lệ trần passive/thu ngày chủ; tỷ lệ Ít có thể >30% được công khai, không đổi phạm vi gate.
- MAX-STACK Chăm 4 giờ xoay nghề, n=4/5, chu, tuổi ≥72 giờ: 3078000 đ <3500000 đ. Trần SOFT vẫn ảnh hưởng ngày dài và tài khoản mới; không kết luận “không ai chạm trần” từ cấu hình solo quality 1.
- Milestones không có hạng chu vì không mua cơ sở. Cap grid giữ từng hạng cố định; không ghép kết quả MAX-STACK vào lịch lên hạng quality 1 của runSim.
- runSim vẫn ghi assumptions.group=0 trong kết quả gốc; wrapper ghi n và moneyBonus riêng. Nó hardcode quality=1, modifiers=0; MAX-STACK chỉ thuộc capProbe. Mô hình 120 ngày không phải bằng chứng cân bằng live hay phê duyệt phát hành.
- Queue stats chỉ gồm người đã được phục vụ, còn right censoring; finish F/Q là ngày mua hết danh mục, không phải ngày chắc chắn có mặt tiền. Không có browser/GPU/network, không đo perf.

## 6. De xuat chinh (cho chu du an duyet)

Mỗi phương án được thử độc lập trên structuredClone, gọi lại runSim với seed 20261105. Giá trị hiện tại/đề xuất chỉ là số; không áp dụng vào content/v2/economy.json. Phạm vi n được đo ghi trong từng ô. Với trường runtime chưa đọc, clone xác nhận kết quả nguyên vẹn; hiệu ứng thay factor nằm trong capProbe mô hình riêng, không nhận là hiệu ứng runtime.

| Tham số | Hiện tại | Đề xuất | Hiệu ứng đo trên clone | Rủi ro |
|---|---|---|---|---|
| livingPerHour [hoc_viec,tho,tho_ca,chu] | [35000,45000,55000,65000] | [40250,51750,63250,74750] | n=1: c PASS→PASS, living/active 17.13%–19.31%→19.7%–22.2%; Vừa F/Q 199/152→204/155, Chăm 114/86→117/88; Δ active/living Chăm F=0/4532000 đ; b/d=PASS/PASS; a/a2/e=PASS/PASS/PASS<br>n=5: c FAIL→PASS, living/active 14.28%–16.09%→16.42%–18.5%; Vừa F/Q 170/129→174/132, Chăm 96/72→98/73; Δ active/living Chăm F=0/4532000 đ; b/d=PASS/PASS; a/a2/e=FAIL/FAIL/PASS | Tăng chi phí cả solo; kiểm a/a2/e trước khi chọn, không ghép mặc định với giảm thưởng nhóm. |
| groupMoney [0,1,2,3,4] | [0,0,0.1,0.15,0.2] | [0,0,0.08,0.1,0.12] | n=2: c PASS→PASS, living/active 15.58%–17.55%→15.86%–17.88%; Vừa F/Q 184/139→187/142, Chăm 104/78→106/80; Δ active/living Chăm F=-3509000/0 đ; b/d=PASS/PASS; a/a2/e=FAIL/PASS/PASS<br>n=3: c FAIL→PASS, living/active 14.9%–16.79%→15.58%–17.55%; Vừa F/Q 177/134→184/139, Chăm 100/75→104/78; Δ active/living Chăm F=-8826600/0 đ; b/d=PASS/PASS; a/a2/e=FAIL/PASS/PASS<br>n=5: c FAIL→PASS, living/active 14.28%–16.09%→15.3%–17.24%; Vừa F/Q 170/129→181/137, Chăm 96/72→102/77; Δ active/living Chăm F=-14090800/0 đ; b/d=PASS/PASS; a/a2/e=FAIL/FAIL/PASS | Giảm động lực lập nhóm; n=4 có cùng hệ số n=5, n=1 giữ nguyên; đây là phương án thay thế tăng living. |
| softCapFactor | 0.5 | 0.4 | n=5: c FAIL→FAIL, living/active 14.28%–16.09%→14.28%–16.09%; Vừa F/Q 170/129→170/129, Chăm 96/72→96/72; Δ active/living Chăm F=0/0 đ; b/d=PASS/PASS; a/a2/e=FAIL/FAIL/PASS; toàn bộ result byte-equivalent<br>capProbe runtime trên clone: 4828509→4828509 đ (Δ=0); needs code change; model 5/long8h/max_stack/later/chu: SOFT 4828509→4563135 đ, Δ=-265374 đ; không trần 6156000→6156000 đ | needs code change; giảm thu nhập sau trần ở ngày dài/tài khoản mới; không cải thiện gate c khi chưa chạm trần. |
| decay[1].factor (từ phút 240) | 0.4 | 0.3 | n=5: c FAIL→FAIL, living/active 14.28%–16.09%→14.28%–16.09%; Vừa F/Q 170/129→170/129, Chăm 96/72→96/72; Δ active/living Chăm F=0/0 đ; b/d=PASS/PASS; a/a2/e=FAIL/FAIL/PASS; toàn bộ result byte-equivalent<br>capProbe runtime trên clone: 3347280→3347280 đ (Δ=0); needs code change; model 5/long6h/max_stack/later/chu: SOFT 3347280→3193320 đ, Δ=-153960 đ; không trần 3347280→3193320 đ | needs code change; chỉ tác động một nghề sau phút 240, tạo thêm chênh lệch với xoay nghề. |

## 7. Tái lập và đối chiếu

Lệnh sinh đúng hai tệp này (không chạy CLI gốc vì nó ghi đè tài liệu đóng băng):

```sh
node tools/v2/b1pre_sim.mjs --write
node --test tests/v2/b1pre_sim.test.mjs
```

Import không đọc/ghi tệp và không chạy mô phỏng; API đọc bảng qua loadSimTables khi được gọi. CLI chỉ ghi docs/v2/B1PRE_REPORT.md và docs/v2/b1pre_sim.json khi có --write. JSON có thứ tự khóa ổn định, thụt 2 dấu cách, newline cuối, không clock hay RNG toàn cục. runSim dùng seed cố định cho mô hình hàng chờ.

| Tệp đóng băng | SHA-256 | Khớp pin BASE |
|---|---|---|
| content/v2/economy.json | d4f3c8c9ce69bf292e46f18a461e8c18c77c33375c574d9be92f5ab3757bab4a | có |
| docs/v2/ECONOMY_SIM.md | bd89bbd7a6d10d34a650ddaf684baaeb9301c0b561f0b9b7578b6b515310c086 | có |
| docs/v2/economy_sim_v2.json | 1c918e744253c270a1995463cd97a8f189b418c1331426bf2578705699bdb656 | có |
| tools/economy_sim_v2.mjs | 08d2ebe4e3bef5d089c2fe716621c56b3458aac7893b0648e290f09ddd16a4d8 | có |
| js/shared/jobs3.js | c75f839bd54a6026011c409b1893b480e3670a5f30e2bbc4e176cf27e2f00f1c | có |

Bằng chứng test BASE/final, hai lần sinh cùng hash, phạm vi tệp và thời gian nằm tại docs/B1PRE_REPORT.md và bản sao /work/evidence/B1PRE_REPORT.md. GO dưới đây xác nhận gói phân tích đã hoàn tất; gate cân bằng FAIL vẫn được giữ nguyên để chủ dự án xem xét.

STATUS: GO
