import {freezeData} from './v2/econ.js';
export const STAR_DONG=500,DAILY_DONG=1500,DUO_RALLY_DONG=500,NET_WIN_DONG=600,NET_LOSS_DONG=300,NET_REWARDED_GAMES=3,NET_SAME_PAIR=2,REPEAT_CAP_DONG=4000;
export const CLEAR_BONUS_SECONDS=freezeData({early:180,late:300,daily:120});
export const SHUTTLE_ACHIEVEMENTS=freezeData({shuttle_l2:{vi:'Chân cầu mới',en:'New shuttle feet'},shuttle_s2:{vi:'Chân khéo',en:'Skillful feet'},shuttle_s3:{vi:'Người giữ vòng',en:'Circle keeper'},shuttle_l10:{vi:'Tay lưới vườn hoa',en:'Garden net master'},shuttle_30:{vi:'Ba mươi sao',en:'Thirty stars'}});
export function achievementsFor(levels,total) {const cleared=i=>!!(levels.find(l=>l.level===i)?.bits&1);return [cleared(2)&&'shuttle_l2',[3,4,5].every(cleared)&&'shuttle_s2',[6,7,8].every(cleared)&&'shuttle_s3',cleared(10)&&'shuttle_l10',total===30&&'shuttle_30'].filter(Boolean);}
