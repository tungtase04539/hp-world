// Original bilingual copy, Phố Cảng. No quoted sayings or borrowed dialogue.
export const COPY = {
  loseSlip:['Thua','Lost'],
  loading:['Đang bày bàn…','Setting the table…'], leave:['Rời bàn','Leave table'], start:['Bắt đầu','Start'], again:['Ván nữa','Another game'], newGame:['Ván mới','New game'], join:['Ngồi chơi','Play'],
  xiangqi:['Cờ tướng','Xiangqi'], chess:['Cờ vua','Chess'], soon:['Cờ vua · sắp có','Chess · coming soon'], occupied:['Bàn đang có ván cờ tướng','A xiangqi game is in progress'],
  options:['Tuỳ chọn','Options'], labels:['Hán · Việt','Han · Việt'], draw:['Xin hoà','Offer draw'], resign:['Xin thua','Resign'], fallback:['Xem bàn 2D','View 2D board'],
  confirmLeave:['Rời ván? Ván dở tính là thua.','Leave the game? An unfinished game counts as a loss.'], stay:['Ở lại','Stay'], confirm:['Rời ván','Leave game'],
  thinking:['Ông cụ đang nghĩ…','The elder is thinking…'], yourTurn:['Lượt bạn','Your turn'], theirTurn:['Chờ bạn cờ','Opponent’s turn'], you:['Bạn','You'], waiting:['Mời một ván cờ','Ready for a game'],
  illegal:['Nước này chưa đúng luật.','That move is not legal.'], rollback:['Chưa nhận nước đi, quân đã về.','Move not received; the piece has returned.'], typed:['Gõ nước đi','Type a move'], promotion:['Chọn quân phong cấp','Choose a promotion'],
  win:['Thắng!','You win!'], lose:['Thua ván này','This game is lost'], drawn:['Hoà','Draw'], check:['Chiếu!','Check!'], near:['Gần bạn nhất','Nearest to you'], route:['Chỉ đường','Directions'], sit:['Ngồi vào bàn','Sit at the table'],
  elderWaiting:['Ông cụ đang chờ','The elder is waiting'], gameOn:['Đang có ván','Game in progress'], records:['Thành tích','Records'], local:['Lưu trên máy này','Saved on this device'],
  wins:['Thắng','Wins'], losses:['Thua','Losses'], draws:['Hoà','Draws'], moves:['nước','moves'], choose:['Chọn trò chơi','Choose a game'], unavailable:['Chưa có trò này tại bàn.','This game is not available yet.'],
  player:['Người chơi','Player'], elder:['Ông cụ NPC','NPC elder'], opponent:['Bạn cờ','Opponent'], level:['Mức NPC','Elder’s level'], clock:['Đồng hồ','Clock'],
  beginner:['Làm quen','Beginner'], intermediate:['Vừa sức','Intermediate'], advanced:['Chắc tay','Advanced'], untimed:['Không đồng hồ','Untimed'], min3:['3 phút','3 minutes'], min5:['5 phút','5 minutes'],
  offline:['Mạng chậm, thử lại nhé.','Connection is slow; please retry.'], close:['Đóng','Close'], help:['Chạm quân, rồi chạm nơi muốn đi.','Tap a piece, then its destination.'],
  npc:['Bạn cờ','Opponent'], drawDeclined:['Ông cụ muốn chơi tiếp.','The elder would like to play on.'],
};
export const XQ_EN={k:'general',a:'advisor',e:'elephant',r:'chariot',c:'cannon',h:'horse',p:'soldier'};
export function englishXqMove(piece,from,to,captured){const cell=c=>'abcdefghi'[c%9]+(10-Math.floor(c/9));return (piece===piece.toUpperCase()?'Red ':'Black ')+XQ_EN[piece.toLowerCase()]+' '+cell(from)+' to '+cell(to)+(captured?', captures '+XQ_EN[captured.toLowerCase()]:'')+'.';}
export function copy(key,lang='vi'){return COPY[key]?.[lang==='en'?1:0]||key;}
export const REASONS = {
 timeout:['Hết giờ','Time out'],checkmate:['Chiếu bí','Checkmate'],stalemate:['Hết nước','No legal moves'],perpetual_check:['Chiếu dai','Perpetual check'],repetition:['Lặp thế','Repetition'],quiet:['120 nước không ăn quân','120 moves, no capture'],resign:['Xin thua','Resigned'],left:['Rời bàn','Left the table'],abandoned:['Người chơi đã rời','Player left'],
};
export const ELDER_LINES = {
 lose:[
  ['Một nước chậm lại, mình sẽ thấy thêm một đường.','Take a little more time; another path may appear.'],
  ['Bàn đá vẫn đây, ta thử ván nữa nhé.','The stone table is still here. Shall we try again?'],
  ['Giữ được bình tĩnh là đã học thêm một nước rồi.','Keeping your calm is a move learned in itself.'],
  ['Quân mất rồi, nhưng thế cờ thì mình đã hiểu hơn.','A piece is gone, but the position makes more sense now.'],
  ['Lần tới thử nhìn cả hai cánh bàn cờ nhé.','Next time, try watching both wings of the board.'],
  ['Gió hồ còn mát, cứ thong thả học cùng nhau.','The lake breeze is still cool. We have time to learn.'],
 ],
 win:[
  ['Nước ấy kín thật, ông không kịp xoay trở.','That was a careful move. I had no time to turn it around.'],
  ['Cháu giữ quân chắc tay đấy. Một ván hay.','You held your pieces well. A fine game.'],
  ['Bàn cờ hôm nay có thêm một bạn khéo.','This table has met another thoughtful player today.'],
  ['Ông còn đang nhìn cánh trái, cháu đã sang cánh phải.','I was watching the left wing while you crossed to the right.'],
  ['Nước cuối gọn ghẽ. Ta xếp lại quân nhé.','A neat final move. Let us set the pieces again.'],
  ['Thắng rồi, nhớ giữ cái đầu thong thả ấy nhé.','You won. Keep that patient head for the next game.'],
 ],
 draw:[
  ['Mỗi người giữ một nửa bàn, thế là vừa.','Each of us held half the board. A fair ending.'],
  ['Ván này chưa ai chịu nhường đường.','Neither of us left a path through this time.'],
  ['Hoà cũng vui, lại có chuyện để ngẫm.','A draw is good company too, and something to think about.'],
 ],
};
export function elderLine(outcome,moveNo=0,lang='vi'){const rows=ELDER_LINES[outcome]||ELDER_LINES.draw;return rows[Math.abs(moveNo)%rows.length][lang==='en'?1:0];}
