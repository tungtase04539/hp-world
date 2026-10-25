// D10 public catalog. Prices and scoring are enforced independently on the server.
// Monday 19 October 2026, 00:00 Vietnam time. Keep this epoch stable after launch.
export const CLUB_EPOCH = Date.UTC(2026, 9, 18, 17);
export const WEEK = 7 * 86400000;
export const seasonAt = t => Math.floor((t - CLUB_EPOCH) / (2 * WEEK));
export const weekAt = t => Math.floor((t - CLUB_EPOCH) / WEEK);
export const capacity = level => 20 + Math.floor((level - 1) * 30 / 9);
export const BADGE_COLORS = ['#168b88','#c74848','#e2aa46','#456eae','#8758a3','#eee3cc'];
export const BADGE_PARTS = ['flower','anchor','wave','motorbike','camera','music'];
export const CLUB_ITEMS = [
 ['uniform',1,30,'Áo hội','Club uniform','shirt'], ['decal',1,15,'Decal hội','Club decal','flag'],
 ['flag',2,30,'Cờ hội','Club flag','flag'], ['paint',3,60,'Sơn xe hội','Club vehicle paint','flag'],
 ['salute',2,40,'Chào hội','Club salute','title'], ['frame',3,50,'Khung ảnh hội','Club photo frame','frame'],
 ['title',4,80,'Người bạn đất Cảng','Port companion','title'], ['furniture',5,100,'Ghế tụ họp','Gathering bench','headquarters'],
 ['season',8,180,'Cờ mùa đất Cảng','Port season pennant','flag'],
].map(([id,level,cost,vi,en,art])=>({id,level,cost,vi,en,art,bound:true,tradable:false}));
export const CLUB_ACTIVITIES = [
 ['parade','Đoàn xe diễu phố','Street convoy'],['music','Đêm nhạc hội','Music night'],
 ['photo','Buổi chụp ảnh hội','Photo gathering'],['ward_day','Ngày hội phường','Ward day'],
 ['race','Cúp đua xe đất Cảng','Port racing cup'],['relay','Tiếp sức giao hàng','Delivery relay'],
 ['treasure','Săn kho báu đất Cảng','Port treasure hunt'],['contest','Thi ảnh đẹp','Photo contest'],
 ['quiz','Đố vui Hải Phòng','Hai Phong quiz'],['reputation','Uy tín phường','Ward reputation'],
 ['friendly','Giao hữu hẹn lịch','Scheduled friendly'],
].map(([id,vi,en])=>({id,vi,en}));
// Original clues; no political/current-event trivia. Answers follow the named landmarks.
export const CLUB_CLUES = [
 {vi:'Nơi tàu đến phố mình.',en:'Where trains arrive in town.',point:'station'},
 {vi:'Gặp nhau trước Nhà hát nhé.',en:'Meet outside the Opera House.',point:'opera'},
 {vi:'Tìm góc hoa bên dải trung tâm.',en:'Find the flower pavilion downtown.',point:'quanhoa'},
];
