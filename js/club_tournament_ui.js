import {CLUB_BRACKETS,CLUB_DISCIPLINES,tournamentStandings} from './shared/club_tournament.js';
import {GLYPHS,side,legalMove} from './shared/xiangqi.js';
export function renderClubTournaments({state,ctx,en,make,card,field,select,btn,act,status}) {
 const tr=(vi,eng)=>en?eng:vi,now=state.serverAt,role=state.member.role;
 if(role!=='member'){
  const r=card(tr('Tổ chức giải Hội','Create club tournament')),name=field(r,tr('Tên giải','Tournament name'));
  name.maxLength=64;
  const discipline=select(r,tr('Môn thi','Discipline'),CLUB_DISCIPLINES.map(([id,vi,eng])=>[id,tr(vi,eng)]));
  const format=select(r,tr('Thể thức','Format'),[['knockout',tr('Loại trực tiếp','Knockout')],['round_robin',tr('Vòng tròn','Round robin')]]);
  const at=field(r,tr('Đóng đăng ký','Registration closes'),'datetime-local');at.step='1';
  btn(r,tr('Tạo giải','Create tournament'),()=>{if(!name.value.trim()||!Number.isFinite(Date.parse(at.value))){status(tr('Điền tên và giờ đóng đăng ký.','Enter a name and closing time.'));return;}act('tournament_create',{name:name.value,discipline:discipline.value,format:format.value,startsAt:new Date(at.value).toISOString()});});
 }
 make('p',tr('Mỗi Hội cử một người đại diện. Bảng theo Thiên phú, giữ sàn mùa; thay đổi thiên phú lên bảng cao hơn cần đăng ký giải mới. Thưởng vô địch: danh hiệu gắn tài khoản, tối đa 20 công trạng/5 điểm Hội, trần chung 24/12 mỗi ngày và 10 lượt thưởng hoạt động mỗi tuần. Không có tiền thưởng.','Each club enters one representative. Talent brackets keep the season floor; effects and brackets freeze at registration; talent changes apply after this tournament. Champions receive a bound title and up to 20 merit/5 club points, within shared daily limits of 24/12 and 10 activity awards per week. No cash prize.'));
 for(const t of state.tournaments||[]){
  const r=card(t.name),discipline=CLUB_DISCIPLINES.find(x=>x[0]===t.discipline),own=t.entries.find(e=>e.account_id===state.accountId);
  make('p',`${discipline?.[en?2:1]} · ${t.format==='knockout'?tr('Loại trực tiếp','Knockout'):tr('Vòng tròn','Round robin')} · ${new Date(t.starts_at).toLocaleString(en?'en':'vi')}`,r);
  make('p',({registration:tr('Đăng ký','Registration'),active:tr('Đang thi đấu','In progress'),completed:tr('Đã kết thúc','Completed')})[t.state],r);
  if(t.state==='registration'){
   btn(r,own?tr('Đã đăng ký','Registered'):tr('Đăng ký đại diện Hội','Register for my club'),()=>act('tournament_register',{tournamentId:t.id}),!!own||now>=Date.parse(t.starts_at));
   if(t.club_id===state.member.club_id&&role!=='member')btn(r,tr('Chia bảng và xếp nhánh','Draw fixtures'),()=>act('tournament_draw',{tournamentId:t.id}),now<Date.parse(t.starts_at));
  }
  for(const [bracket,vi,eng] of CLUB_BRACKETS){
   const entries=t.entries.filter(e=>e.bracket===bracket);if(!entries.length)continue;
   const section=make('section','',r);section.className='club-bracket';make('h4',tr(vi,eng),section);
   const name=id=>entries.find(e=>e.id===id)?.name||tr('Hội đã rời','Departed club');
   if(entries.length===1)make('p',`${entries[0].name||tr('Hội đã rời','Departed club')} · ${tr('Chưa đủ Hội cùng bảng; không mở trận và không trao thưởng.','Not enough clubs in this bracket; no match or reward.')}`,section);
   const ms=t.matches.filter(m=>m.bracket===bracket);
   for(const m of ms){
    const row=make('article','',section);row.className='pc-card';row.dataset.match=m.id;
    make('p',`${tr('Vòng','Round')} ${m.round} · ${new Date(m.starts_at).toLocaleString(en?'en':'vi')} · ${name(m.a)} — ${m.b?name(m.b):tr('Miễn vòng','Bye')}`,row);
    make('p',m.state==='scheduled'?tr('Chưa có kết quả','Awaiting result'):m.winner?`${tr('Thắng','Winner')}: ${name(m.winner)}${m.state==='bye'?' ('+tr('miễn vòng','bye')+')':''}`:tr('Hòa','Draw'),row);
    if(m.score_a!==null)make('p',`${m.score_a} : ${m.score_b}`,row);
    if(m.state==='scheduled'&&t.state==='active'){
     const playing=own&&[m.a,m.b].includes(own.id);
     if(playing&&t.discipline!=='relay'){
      btn(row,tr('Chơi trận này tại sân Nhà hát','Play this match at Nhà hát lớn'),()=>openMatch(m,t.discipline,row,t.id),now<Date.parse(m.starts_at));
      if(ctx.openApp)btn(row,tr('Chỉ đường tới sân','Directions to court'),()=>ctx.openApp('maps',{destination:t.discipline==='chess'?{x:-23.49,z:107.5}:{x:-9,z:102}}));
     }
     if(playing&&m.event_id)make('p',tr('Mở Đi chơi cùng, tham gia lịch Tiếp sức của trận này.','Open Activities and join this match’s Relay event.'),row);
     btn(row,tr('Cập nhật kết quả thật / tiến nhánh','Update verified result / advance'),()=>{row.querySelector('.club-match')?.remove();act('tournament_result',{matchId:m.id});});
    }
   }
   if(t.format==='round_robin')for(const [i,e]of tournamentStandings(entries,ms).entries())make('p',`${i+1}. ${e.name||tr('Hội đã rời','Departed club')} · ${e.points} ${tr('điểm','points')} · ${e.played} ${tr('trận','matches')}`,section);
  }
  if(own&&t.state==='completed')btn(r,own.claimed?tr('Đã nhận thưởng','Reward claimed'):tr('Nhận thưởng vô địch','Claim champion reward'),()=>act('tournament_claim',{tournamentId:t.id}),own.claimed);
 }
 async function openMatch(match,discipline,parent,tournamentId){
  const panel=make('section','',parent);panel.className='club-match';panel.dataset.tournament=tournamentId;let response=null,selected=null,busy=false;
  const poll=()=>setTimeout(async()=>{if(!panel.isConnected)return;if(!response?.game?.winner&&!response?.tournamentWinner)await send('poll');if(panel.isConnected&&!response?.game?.winner&&!response?.tournamentWinner)poll();},discipline==='chess'?3000:600);
  async function send(action,extra={}){
   if(busy)return;busy=true;
   try{const r=await ctx.net.life({action,point:discipline==='chess'?'chess-opera':'shuttle-opera',requestId:crypto.randomUUID(),matchId:match.id,...extra});
    if(!panel.isConnected)return;if(!r.ok){status(tr('Chưa thực hiện được. Đến đúng sân, chờ đối thủ hoặc cập nhật nhánh khi ván đã kết thúc.','Unable to act. Reach the court, wait for your opponent, or update the bracket after the game ends.'));return;}response=r;paint();
   }catch{status(tr('Mất mạng, bấm làm mới để đọc lại trận.','Connection lost. Refresh to read the match.'));}finally{busy=false;}
  }
  function paint(){
   panel.replaceChildren();make('p',tr('Đồng hồ và kết quả do máy chủ quyết định. Bấm Làm mới để cập nhật lượt đối thủ.','The server controls clocks and results. Refresh to read your opponent’s turn.'),panel);
   btn(panel,tr('Đóng bàn, giữ trận','Close board, keep match'),()=>panel.remove());
   btn(panel,tr('Làm mới trận','Refresh match'),()=>send('poll'));
   const g=response?.game;
   if(discipline==='chess'&&g){
    make('p',g.winner?tr('Ván đã kết thúc. Cập nhật nhánh để ghi nhận.','Game over. Update the bracket to record it.'):`${tr('Lượt','Turn')}: ${g.turn==='red'?tr('Đỏ','Red'):tr('Đen','Black')} · ${g.clock?.map(n=>Math.ceil(n/1000)).join(' / ')}s`,panel);
    const grid=make('div','',panel);grid.className='club-chess';grid.setAttribute('aria-label',tr('Bàn cờ giải Hội','Club tournament board'));
    g.board.forEach((piece,index)=>{const b=btn(grid,piece?GLYPHS[piece]:'·',()=>{
     const ownSide=response.seat===0?'red':'black';if(g.winner)return;
     if(side(piece)===ownSide){selected=index;paint();return;}
     if(selected!==null&&legalMove(g.board,selected,index,ownSide)){const from=selected;selected=null;send('move',{from,to:index});}
    });b.setAttribute('aria-label',`${Math.floor(index/9)+1},${index%9+1} ${piece||tr('trống','empty')}`);b.setAttribute('aria-pressed',selected===index?'true':'false');});
    btn(panel,tr('Xin thua','Resign'),()=>send('resign'),!!g.winner);
   }else if(discipline==='shuttle'){
    make('p',response?.tournamentWinner?tr('Trận đã kết thúc. Cập nhật nhánh nhé.','Match ended. Update the bracket.'):tr('Chuyền cầu sau 1,6 giây kể từ lượt trước. Hụt nhịp thì thua lượt.','Kick 1.6 seconds after the previous flight. Missing the timing loses the match.'),panel);
    make('p',`${tr('Lượt nhận','Receiver')}: ${(response?.flight?.to??0)+1} · ${tr('Bạn','You')}: ${(response?.you??0)+1} · ${tr('Số lần chuyền','Hits')}: ${response?.hits??0}`,panel);
    btn(panel,tr('Đá cầu','Kick'),()=>send('kick'),!!response?.tournamentWinner);
   }
  }
  await send('join');poll();
 }
}
