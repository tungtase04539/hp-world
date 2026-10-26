// Original neighborhood stories. Private progress lives inside LIFE's erased account state.
export const NEIGHBORS = Object.freeze({
  'opera-tea': {vi:'Cô Mai',en:'Aunt Mai',likes:'tea',clue:['Cô thích trà đá, ngồi nghe chuông chiều.','She likes iced tea and listening to the evening bells.'],
    scenes:[['Cháu muốn nghe chuyện ghế nhựa hay chuông chiều?','Would you like to hear about the plastic chairs or evening bells?'],['Cô đã để dành một chiếc ghế cho cháu. Mình nhớ chuyện nào?','I saved you a chair. Which story shall we remember?'],['Chiều nay cô nhờ cháu chọn câu chuyện để kể cho cả bàn.','This evening, choose a story for everyone at the table.']],
    choices:[['chairs','Ghế nhựa đầu ngõ','The chairs at the alley'],['bells','Chuông chiều','Evening bells']]},
  'tambac-tea': {vi:'Chú Bình',en:'Uncle Binh',likes:'lemon',clue:['Chú thích nước chanh, hay kể chuyện bờ Tam Bạc.','He likes lemonade and stories of the Tam Bạc waterfront.'],
    scenes:[['Cháu thích nghe chuyện bờ hồ hay chợ Sắt?','Would you like a story about the lake or Chợ Sắt?'],['Chú vẫn nhớ buổi mình ngồi đây. Cháu chọn chuyện tiếp nhé.','I remember our last visit. Choose our next story.'],['Bàn nước hôm nay đông vui. Cháu mở đầu câu chuyện nhé.','The table is lively today. Choose a story to start us off.']],
    choices:[['lake','Bờ Tam Bạc','Tam Bạc waterfront'],['market','Chợ Sắt','Chợ Sắt market']]}
});
export const neighborDay=t=>Math.floor((t+7*3600000)/86400000);
export const NEIGHBOR_MEMORIES={
 chairs:['Hồi đầu ngõ chưa có bàn, mỗi nhà mang ra một ghế nhựa. Khách lạ ngồi xuống rồi cũng thành người quen. Cô vẫn chừa một ghế trống như thế.','Before the alley had a table, each household brought a plastic chair. Strangers sat down and became neighbours. She still keeps a chair free.'],
 bells:['Nghe chuông chiều, cô thường ngừng tay rót trà để nghe cho trọn. Hôm nay cô đẩy cốc sang bên, để cháu cùng nghe một lát.','At the evening bells, she pauses pouring tea to listen. Today she sets the cup aside so you can listen together.'],
 lake:['Chú từng hẹn bạn ở bờ Tam Bạc mà quên nói bờ nào. Hai người đi ngược nhau cả buổi, cuối cùng gặp lại đúng quán nước ban đầu.','He once arranged to meet a friend at Tam Bạc without naming a bank. They walked opposite ways and finally met back at the original tea stall.'],
 market:['Chú kể lần đi chợ Sắt chỉ định mua một chiếc rổ, rồi đứng chuyện trò đến quên cả mua. Về nhà, chú mới thấy tay vẫn không.','He went to Chợ Sắt for a basket, talked so long he forgot to buy it, and only noticed his empty hands when he got home.']
};
export const neighborState=(progress,id)=>progress.neighbors?.[id]||{version:1,xp:0,days:0,scene:0,choices:[]};
export function neighborAction(progress,id,action,value,t){
  const npc=NEIGHBORS[id];if(!npc)throw Error('wrong_activity');
  const n=structuredClone(neighborState(progress,id)),day=neighborDay(t);
  if(action==='neighborTalk'){
    if(n.day===day)throw Error('neighbor_today');
    n.day=day;n.days++;n.xp=Math.min(6,n.xp+1);
  }else if(action==='neighborGift'){
    if(n.day!==day)throw Error('neighbor_talk_first');
    if(n.giftDay===day)throw Error('neighbor_gift_today');
    if(!['brown','milk','tea','lemon'].includes(value))throw Error('bad_drink');
    n.giftDay=day;n.lastGift=value;n.liked=value===npc.likes;if(n.liked)n.xp=Math.min(6,n.xp+1);
  }else if(action==='neighborChoice'){
    if(n.scene>=3||n.days<n.scene+1||n.xp<(n.scene+1)*2)throw Error('neighbor_locked');
    if(!npc.choices.some(c=>c[0]===value))throw Error('neighbor_bad_choice');
    n.choices.push(value);n.scene++;
  }else throw Error('bad_request');
  progress.neighbors={...progress.neighbors,[id]:n};return n;
}
