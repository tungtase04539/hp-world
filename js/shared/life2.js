// Stable IDs for LD-QUAN/C2: fish inventory is keyed by these values.
export const FISH = Object.freeze([
  {id:'fish_ca_doi',vi:'Cá đối',description:'Hay theo con nước lợ vào cửa sông, thân bạc và bơi thành đàn.',price:1800},
  {id:'fish_ca_ro_phi',vi:'Cá rô phi',description:'Loài cá nước ngọt quen thuộc, sống được ở đoạn sông nước pha.',price:1400},
  {id:'fish_ca_chep',vi:'Cá chép',description:'Cá sông khỏe, thích tìm thức ăn ở vùng nước lặng ven bờ.',price:2200},
  {id:'fish_ca_bong',vi:'Cá bống',description:'Con cá nhỏ thường bám đáy, hay gặp ở đoạn nước lợ.',price:1600},
]);
export const GEAR = Object.freeze({rod:{id:'life2_rod',price:12000},bait:{id:'life2_bait',price:500},kites:[
  {id:'life2_kite_phuong',vi:'Diều cánh phượng',color:'#e45b3e',price:7000},
  {id:'life2_kite_song',vi:'Diều sóng xanh',color:'#42aab2',price:7000},
  {id:'life2_kite_sao',vi:'Diều sao cảng',color:'#f3bc55',price:8500},
]});
export const FISH_DAILY_CAP = 12000; // nhịp Vừa, gồm tổng tiền bán cá/ngày VN
export const MARKET = Object.freeze({id:'tam_bac_market',vi:'Chợ Tam Bạc',x:-1056,z:210});
export const FISHING_SPOTS = Object.freeze([
  {id:'tam_bac_ke_1',vi:'Kè sông Tam Bạc',river:'Sông Tam Bạc',x:-450,z:-52,waterDz:-1},
  {id:'tam_bac_ke_2',vi:'Bến Tam Bạc',river:'Sông Tam Bạc',x:-600,z:-13,waterDz:-1},
  {id:'tam_bac_ke_3',vi:'Kè Tam Bạc phía chợ',river:'Sông Tam Bạc',x:-900,z:-47,waterDz:1},
  {id:'cam_ben_1',vi:'Bến sông Cấm',river:'Sông Cấm',x:300,z:-1312,waterDz:1},
  {id:'cam_ben_2',vi:'Kè sông Cấm',river:'Sông Cấm',x:600,z:-1422,waterDz:1},
  {id:'lach_tray_ke_1',vi:'Kè sông Lạch Tray',river:'Sông Lạch Tray',x:-3000,z:3555,waterDz:-1},
]);
export const KITE_FIELDS = Object.freeze([
  {id:'square',vi:'Quảng trường Nhà hát lớn',x:60,z:80},
  {id:'river',vi:'Bãi ven sông Cấm',x:300,z:-1320},
  {id:'lechan',vi:'Quảng trường Lê Chân',x:-205,z:190},
]);
export const CHECKINS = Object.freeze([
  {id:'opera',vi:'Nhà hát lớn',x:40,z:45,frame:'Lấy cả mặt tiền và hàng cây vào khung.'},
  {id:'phuong',vi:'Hoa phượng vườn hoa',x:50,z:130,frame:'Ngước máy một chút để hoa phượng phủ góc ảnh.'},
  {id:'hvt',vi:'Cầu Hoàng Văn Thụ',x:-36,z:-915,frame:'Đứng chếch bờ, lấy nhịp cầu nối qua sông.'},
  {id:'tam_bac_night',vi:'Tam Bạc về đêm',x:-450,z:-52,night:true,frame:'Giữ ánh đèn ven sông chạy dọc khung hình.'},
  {id:'river_port',vi:'Bến sông Cấm',x:300,z:-1320,frame:'Lấy đường chân trời trên sông làm nền.'},
  {id:'lechan',vi:'Tượng Lê Chân',x:-214,z:186,frame:'Đặt tượng ở một phần ba khung ảnh.'},
  {id:'market',vi:'Chợ ven sông',x:-1056,z:210,frame:'Chụp dãy sạp và dòng người đi chợ.'},
  {id:'postoffice',vi:'Bưu điện thành phố',x:-10,z:-680,frame:'Lấy cả mặt tiền vào ảnh.'},
  {id:'museum',vi:'Bảo tàng Hải Phòng',x:90,z:-450,frame:'Chụp chính diện dưới tán cây.'},
  {id:'binh_bridge',vi:'Cầu Bính',x:-1300,z:-1200,frame:'Lấy dây văng và mép nước cùng lúc.'},
]);
export const near = (a,b,r) => !!a&&!!b&&Math.hypot(a.x-b.x,a.z-b.z)<=r;
