import { GLYPHS, PIECES, side, legalMove, inCheck, notation } from '../shared/xiangqi.js';
import { createChessPrediction, readLabels, saveLabels } from './chess-state.js';
import { icon } from './icon.js';

const W=944,H=1044,X=f=>72+f*100,Y=r=>72+r*100;
// The displayed board always has red at the bottom, matching its foot labels.
const file=pos=>9-pos%9,rank=pos=>Math.floor(pos/9)+1;
const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
const at=(element,pos)=>{element.dataset.square=String(pos);element.style.setProperty('--x',X(pos%9));element.style.setProperty('--y',Y(Math.floor(pos/9)));};
const svg=(tag,attrs={})=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
const reasons={timeout:'Hết giờ',checkmate:'Chiếu bí',stalemate:'Hết nước',perpetual_check:'Chiếu dai',repetition:'Lặp thế',quiet:'120 nước không ăn quân',resign:'Xin thua',left:'Rời bàn',abandoned:'Người chơi đã rời'};
const reasonsEn={timeout:'Time out',checkmate:'Checkmate',stalemate:'No legal moves',perpetual_check:'Perpetual check',repetition:'Repetition',quiet:'120 moves, no capture',resign:'Resigned',left:'Left the table',abandoned:'Player left'};

export function mountChess(host,{phone,point,options,online,act,now,audio}) {
  const en=phone.lang==='en',tr=(vi,eng)=>en?eng:vi;
  const root=node('section','xq-layout');host.append(root);host.closest('.act-overlay')?.classList.add('act-chess');
  phone.overlay?.setTitle(tr('Cờ tướng','Xiangqi'),(en?point.en:point.vi).split(' · ').slice(1).join(' · ')+' · '+tr('Không cược tiền','No betting'),'token');
  phone.overlay?.setHelp?.([tr('Chạm quân rồi chạm chấm để đi.','Tap a piece, then a dot.'),tr('Vòng nét đứt: nước vừa đi.','Dashed ring: last move.'),tr('Vòng đậm quanh quân: ăn được.','Solid ring: can capture.')]);
  const prediction=createChessPrediction();let state=null,selected=null,labels=readLabels(),pieces=[],nextId=0,displayBoard=null,displayPly=-1,dead=false,signature='',audioContext=null,hadGame=false;
  let resultKey='',reviewDismissed=false;
  const timers=new Set(),animations=new Set();
  const later=(fn,delay)=>{const timer=setTimeout(()=>{timers.delete(timer);if(!dead)fn();},delay);timers.add(timer);return timer;};
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.pcMotion==='reduce'||phone.game?.cam?.reduceMotion===true;
  const animate=(element,frames,opts)=>{
    if(!element.animate)return;
    const a=element.animate(frames,opts);animations.add(a);a.finished.catch(()=>{}).finally(()=>animations.delete(a));return a;
  };
  const button=(parent,text,fn,primary=false)=>{const b=node('button',primary?'xq-primary':'',text);b.type='button';b.onclick=fn;parent.append(b);return b;};
  const left=node('div','xq-opponent'),center=node('div','xq-center'),right=node('div','xq-self'),sidePanel=node('aside','xq-side');root.append(left,center,right,sidePanel);
  function player(parent,name,colour) {
    const card=node('section','xq-card xq-player'),avatar=node('span','xq-avatar');avatar.setAttribute('aria-hidden','true');
    const words=node('div','xq-player-words'),title=node('strong','xq-name',name),meta=node('small','xq-meta',colour),chip=node('span','xq-turn');
    words.append(title);const line=node('div','xq-player-line');line.append(avatar,words,chip);
    const time=node('span','xq-clock'),clock=node('div','xq-clock-line');clock.append(node('span','act-sr',tr('Đồng hồ ','Clock ')),time);
    const captures=node('span','xq-captures'),detail=node('div','xq-player-detail');detail.append(meta,captures);words.append(detail);card.append(line,clock);parent.append(card);return {card,title,meta,chip,time,captures,avatar};
  }
  const opponent=player(left,tr('Bạn cờ','Opponent'),tr('Đen','Black')),self=player(right,tr('Bạn','You'),tr('Đỏ','Red'));
  const panels=node('div','xq-panels');panels.id='xq-options';panels.hidden=true;sidePanel.append(panels);
  const settings=node('section','xq-card xq-settings');settings.append(node('h2','act-sr',tr('Tuỳ chọn','Options')));panels.append(settings);
  const select=(label,values,key)=>{const field=node('label','',label),input=node('select');for(const [value,text] of values){const o=node('option','',text);o.value=value;input.append(o);}input.value=String(options[key]);input.onchange=()=>{options[key]=key==='npc'?input.value==='true':Number(input.value);};field.append(input);settings.append(field);};
  if(online())select(tr('Bạn cờ','Opponent'),[['false',tr('Người chơi','Player')],['true',tr('Ông cụ NPC','NPC elder')]],'npc');
  select(tr('Mức NPC','NPC level'),[[1,tr('Làm quen','Beginner')],[2,tr('Vừa sức','Intermediate')],[3,tr('Chắc tay','Advanced')]],'level');
  select(tr('Đồng hồ','Clock'),[[0,tr('Không đồng hồ','Untimed')],[180000,tr('3 phút','3 minutes')],[300000,tr('5 phút','5 minutes')]],'clock');
  const leave=button(settings,tr('Bỏ ván, rời bàn','End game, leave'),async()=>{const r=await act('leave');if(r?.ok)phone.close();});
  const logCard=node('section','xq-card xq-log-card');
  const logToggle=button(logCard,tr('Nước đi','Moves'),()=>{const expanded=logCard.dataset.expanded!=='true';logCard.dataset.expanded=String(expanded);logToggle.setAttribute('aria-expanded',String(expanded));});logToggle.className='xq-log-toggle';logToggle.setAttribute('aria-expanded','false');logToggle.setAttribute('aria-controls','xq-moves');
  const logNotice=node('p','xq-meta',tr('Chỉ hiện nước từ lúc cập nhật.','Moves since the update only.'));logNotice.hidden=true;const log=node('ol','xq-log');log.id='xq-moves';logCard.append(logNotice,log);sidePanel.append(logCard);
  const actions=node('div','xq-actions');sidePanel.append(actions);
  const join=button(actions,tr('Ngồi chơi','Play'),()=>act('join'),true);join.dataset.coach='life.chess.join';
  const resign=button(actions,tr('Xin thua','Resign'),()=>act('resign'));
  const showResult=button(logCard,tr('Xem kết quả','Show result'),()=>{reviewDismissed=false;toggleOptions(false);result.hidden=false;showResult.hidden=true;result.scrollIntoView({block:'nearest'});});showResult.hidden=true;
  const optionsToggle=button(actions,tr('Tuỳ chọn','Options'),()=>toggleOptions(panels.hidden));optionsToggle.setAttribute('aria-controls','xq-options');optionsToggle.setAttribute('aria-expanded','false');
  const labelGroup=node('div','xq-labels');labelGroup.setAttribute('role','group');labelGroup.setAttribute('aria-label',tr('Kiểu chữ trên quân','Piece labels'));actions.append(labelGroup);
  const han=button(labelGroup,tr('Hán','Hanzi'),()=>setLabels('han')),viet=button(labelGroup,tr('Việt','Viet'),()=>setLabels('viet'));
  const compact=matchMedia('(max-width:700px),(max-height:500px),(orientation:portrait)');
  const labelsRow=node('div','xq-row'),labelsName=node('span','',tr('Chữ trên quân','Piece labels'));labelsRow.append(labelsName,labelGroup);settings.append(labelsRow);
  function toggleOptions(open){panels.hidden=!open;optionsToggle.setAttribute('aria-expanded',String(open));}
  const shortPc=matchMedia('(min-width:701px) and (max-height:799px) and (min-height:501px),(max-height:500px)');
  const mediaChange=()=>{toggleOptions(false);placeStrips();};compact.addEventListener('change',mediaChange);shortPc.addEventListener('change',mediaChange);
  root.addEventListener?.('keydown',event=>{if(event.key==='Escape'&&!panels.hidden){event.preventDefault();event.stopPropagation();toggleOptions(false);optionsToggle.focus({preventScroll:true});}});
  const confirmation=node('section','xq-confirm');confirmation.hidden=true;confirmation.setAttribute('aria-label',tr('Rời ván?','Leave game?'));confirmation.append(node('strong','',tr('Rời ván?','Leave game?')),node('p','',tr('Ván dở tính là thua.','Leaving counts as a loss.')));button(confirmation,tr('Ở lại','Stay'),()=>{confirmation.hidden=true;});button(confirmation,tr('Rời ván','Leave game'),()=>leave.onclick());sidePanel.append(confirmation);
  phone.overlay?.setExit?.(()=>{if(state?.you>=0&&prediction.game&&!prediction.game.winner)confirmation.hidden=!confirmation.hidden;else if(state?.you>=0)void leave.onclick();else phone.close();});
  root.addEventListener?.('keydown',event=>{if(event.key==='Escape'&&!confirmation.hidden){event.preventDefault();event.stopPropagation();confirmation.hidden=true;}});
  function setLabels(value){labels=saveLabels(undefined,value);han.setAttribute('aria-pressed',String(labels==='han'));viet.setAttribute('aria-pressed',String(labels==='viet'));for(const p of pieces){p.disc.dataset.labels=labels;p.glyph.textContent=labels==='han'?GLYPHS[p.type]:PIECES[p.type.toLowerCase()];}}
  const board=node('div','xq-board');board.setAttribute('role','group');board.setAttribute('aria-label',tr('Bàn cờ tướng 9 cột 10 hàng','Xiangqi board, 9 files, 10 ranks'));center.append(board);
  const grid=svg('svg',{viewBox:`0 0 ${W} ${H}`,'aria-hidden':'true',class:'xq-grid'});board.append(grid);
  let lines='',palace='',marks='';
  for(let r=0;r<10;r++)lines+=`M${X(0)} ${Y(r)}H${X(8)}`;
  for(let f=0;f<9;f++)lines+=f===0||f===8?`M${X(f)} ${Y(0)}V${Y(9)}`:`M${X(f)} ${Y(0)}V${Y(4)}M${X(f)} ${Y(5)}V${Y(9)}`;
  for(const r of [0,7])palace+=`M${X(3)} ${Y(r)}L${X(5)} ${Y(r+2)}M${X(5)} ${Y(r)}L${X(3)} ${Y(r+2)}`;
  for(const [f,r] of [[1,2],[7,2],[1,7],[7,7],[0,3],[2,3],[4,3],[6,3],[8,3],[0,6],[2,6],[4,6],[6,6],[8,6]])for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
    if(f===0&&sx<0||f===8&&sx>0)continue;const x=X(f)+sx*7,y=Y(r)+sy*7;marks+=`M${x+sx*16} ${y}H${x}V${y+sy*16}`;
  }
  grid.append(svg('rect',{x:66,y:66,width:812,height:912,fill:'none','stroke-width':3}),svg('path',{d:lines,fill:'none','stroke-width':1.4}),svg('path',{d:palace,fill:'none','stroke-width':1.2}),svg('path',{d:marks,fill:'none','stroke-width':1.4}));
  const arrow=svg('g',{class:'xq-arrow'}),arrowLine=svg('line',{'stroke-width':4,'stroke-linecap':'round'}),arrowHead=svg('polygon');arrow.append(arrowLine,arrowHead);grid.append(arrow);
  for(const [f,text] of [[2,'Sở hà'],[6,'Hán giới']]){const river=node('span','xq-river',text);river.style.left=X(f)/W*100+'%';board.append(river);}
  for(let f=0;f<9;f++)for(const [rank,text] of [[.28,f+1],[10.16,9-f]]){const n=node('span','xq-number',String(text));n.style.left=X(f)/W*100+'%';n.style.top=rank*100/H*100+'%';board.append(n);}
  const origin=node('span','xq-origin');origin.hidden=true;origin.setAttribute('aria-hidden','true');board.append(origin);
  const spots=[];
  // Empty destinations are persistent too; selecting never recreates the board.
  for(let pos=0;pos<90;pos++){
    const spot=node('button','xq-spot');spot.type='button';spot.hidden=true;spot.setAttribute('aria-label',tr('Đi tới cột ','Move to file ')+file(pos)+tr(', hàng ',', rank ')+rank(pos));at(spot,pos);spot.append(node('span'));
    wire(spot,()=>pick(pos));board.append(spot);spots.push(spot);
  }
  const check=node('span','xq-check-label',tr('Chiếu tướng','Check'));check.hidden=true;board.append(check);
  const result=node('section','xq-result');result.hidden=true;result.setAttribute('role','status');const resultText=node('h2'),resultActions=node('div');result.append(resultText,resultActions);
  button(resultActions,tr('Ván mới','New game'),()=>act('join'),true);button(resultActions,tr('Xem nước đi','View moves'),()=>{reviewDismissed=true;result.hidden=true;showResult.hidden=false;logCard.dataset.expanded='true';logToggle.setAttribute('aria-expanded','true');toggleOptions(compact.matches);});board.append(result);
  const footer=node('p','xq-last-text');footer.setAttribute('role','status');sidePanel.append(footer);
  const status=node('p','xq-status');status.setAttribute('role','status');sidePanel.append(status);
  const rotate=node('p','xq-rotate',tr('Xoay dọc máy để bàn cờ to hơn.','Go portrait for a bigger board.'));sidePanel.append(rotate);
  const notice=host.parentElement?.querySelector(':scope>.life-notice');if(notice){const retry=notice.nextElementSibling;sidePanel.append(notice);if(retry?.tagName==='BUTTON')sidePanel.append(retry);}
  function placeStrips(){
    if(shortPc.matches){sidePanel.append(left,right);}
    else center.append(left,board,right);
    if(compact.matches)panels.append(logCard);else sidePanel.append(logCard);
  }
  placeStrips();
  function wire(element,fn){
    let touchId=null,startX=0,startY=0,moved=false;
    const activate=event=>{event.preventDefault();element.focus({preventScroll:true});fn();};
    const track=event=>{if(event.pointerId===touchId&&Math.hypot(event.clientX-startX,event.clientY-startY)>=8)moved=true;};
    element.onpointerdown=event=>{
      if(event.button!==0||event.isPrimary===false)return;
      if(event.pointerType==='touch'){touchId=event.pointerId;startX=event.clientX;startY=event.clientY;moved=false;return;}
      activate(event);
    };
    element.onpointermove=track;
    element.onpointerup=event=>{if(event.pointerId!==touchId)return;track(event);touchId=null;if(!moved)activate(event);};
    element.onpointercancel=()=>{touchId=null;};
    element.onclick=event=>{if(event.detail===0)fn();};
  }
  function makePiece(type,pos){
    const element=node('button','xq-piece');element.type='button';element.dataset.pieceId=String(nextId++);
    const disc=node('span','xq-disc'),glyph=node('span','xq-glyph');disc.append(node('span','xq-inner-ring'),glyph);element.append(disc);disc.dataset.side=side(type);disc.dataset.labels=labels;glyph.textContent=labels==='han'?GLYPHS[type]:PIECES[type.toLowerCase()];
    const p={id:element.dataset.pieceId,type,pos,element,disc,glyph,alive:true};wire(element,()=>pick(p.pos));at(element,pos);board.append(element);return p;
  }
  function reset(game){for(const p of pieces)p.element.remove();pieces=[];for(let pos=0;pos<90;pos++)if(game.board[pos])pieces.push(makePiece(game.board[pos],pos));displayBoard=game.board.slice();displayPly=game.ply;}
  function clack(capture){
    const settings=audio?.audioSettings?.();if(!settings||settings.muted||settings.master<=0||settings.sfx<=0)return;
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;audioContext||=new Audio();void audioContext.resume();const ctx=audioContext,t=ctx.currentTime;
      const length=Math.floor(ctx.sampleRate*(capture?.09:.05)),buffer=ctx.createBuffer(1,length,ctx.sampleRate),data=buffer.getChannelData(0);
      for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/length,capture?3:5);
      const source=ctx.createBufferSource(),bp=ctx.createBiquadFilter(),gain=ctx.createGain();source.buffer=buffer;bp.type='bandpass';bp.frequency.value=capture?1300:2100;bp.Q.value=4;gain.gain.value=(capture?.5:.25)*settings.master*settings.sfx;source.connect(bp).connect(gain).connect(ctx.destination);source.start(t);
      if(capture){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(55,t+.16);g.gain.setValueAtTime(.3*settings.master*settings.sfx,t);g.gain.exponentialRampToValueAtTime(.001,t+.18);o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.2);}
    }catch{}
  }
  function captureFX(mover,victim,to){
    const reduce=reduced();victim.alive=false;victim.element.disabled=true;victim.element.dataset.dying='true';
    if(reduce){animate(victim.disc,[{opacity:1},{opacity:0}],{duration:150,fill:'forwards'});later(()=>victim.element.remove(),150);return;}
    animate(victim.disc,[{transform:'translate(0,0) scale(1) rotate(0)',opacity:1},{transform:'translate(0,-28%) scale(1.12) rotate(-14deg)',opacity:1,offset:.25},{transform:`translate(${Number(victim.id)%2?90:-90}%,40%) scale(.35) rotate(200deg)`,opacity:0}],{duration:560,easing:'cubic-bezier(.3,.7,.4,1)',fill:'forwards'});
    animate(mover.disc,[{transform:'scale(1.16)'},{transform:'scale(.92)',offset:.55},{transform:'scale(1)'}],{duration:300,delay:190,easing:'cubic-bezier(.2,.9,.3,1.2)'});
    animate(board,[{transform:'translate(0,0)'},{transform:'translate(-4px,2px)'},{transform:'translate(4px,-2px)'},{transform:'translate(-3px,1px)'},{transform:'translate(2px,0)'},{transform:'translate(0,0)'}],{duration:260,delay:220});
    for(let i=0;i<12;i++){
      const fx=node('span',i<2?'xq-fx xq-wave':'xq-fx xq-chip');at(fx,to);fx.setAttribute('aria-hidden','true');board.append(fx);
      const a=i/10*Math.PI*2,dist=60+(i%3)*22;
      animate(fx,i<2?[{opacity:.95,transform:position(to)+' scale(.35)'},{opacity:0,transform:position(to)+' scale(2.3)'}]:[{opacity:1,transform:position(to)+' translate(0,0) rotate(0)'},{opacity:0,transform:position(to)+` translate(${Math.cos(a)*dist}px,${Math.sin(a)*dist}px) rotate(${180+i*20}deg)`}],{duration:i<2?480:520,delay:200,fill:'both',easing:'cubic-bezier(.15,.7,.3,1)'});
      later(()=>fx.remove(),750);
    }
    later(()=>victim.element.remove(),570);
  }
  function position(pos){return `translate(calc(${X(pos%9)} * 100cqw / 944 - 50%),calc(${Y(Math.floor(pos/9))} * 100cqw / 944 - 50%))`;}
  function movePiece(from,to,effects=true){
    const mover=pieces.find(p=>p.alive&&p.pos===from);if(!mover)return false;
    const victim=pieces.find(p=>p.alive&&p.pos===to);
    if(victim){if(effects)captureFX(mover,victim,to);else{victim.alive=false;victim.element.remove();}}
    mover.pos=to;at(mover.element,to);
    if(effects){if(!victim&&!reduced())animate(mover.disc,[{transform:'scale(1.05)'},{transform:'scale(1)'}],{duration:160,delay:190});later(()=>clack(!!victim),190);}
    displayBoard[to]=displayBoard[from];displayBoard[from]=null;return true;
  }
  function reconcile(game,effects=true){
    if(!displayBoard){reset(game);return;}
    if(game.ply===0&&displayPly>1){reset(game);return;}
    if(displayBoard.every((p,i)=>p===game.board[i])){displayPly=game.ply;return;}
    const changes=(game.moveLog||[]).filter(m=>m.ply>displayPly);
    if(changes.length&&changes[0].ply===displayPly+1&&changes.every(m=>displayBoard[m.from]||game.board[m.to])){
      for(const m of changes){if(!movePiece(m.from,m.to,effects)){reset(game);return;}}displayPly=game.ply;
      if(displayBoard.some((p,i)=>p!==game.board[i]))reset(game);
    }else if(game.last&&game.ply===displayPly+1&&movePiece(game.last.from,game.last.to,effects)){
      displayPly=game.ply;if(displayBoard.some((p,i)=>p!==game.board[i]))reset(game);
    }else{
      // Rollback preserves the mover node (and its inverse transition) whenever
      // the authoritative board differs by a single rejected prediction.
      const live=pieces.filter(p=>p.alive),used=new Set();
      for(const p of live)if(game.board[p.pos]===p.type)used.add(p.pos);
      for(const p of live)if(game.board[p.pos]!==p.type){const target=game.board.findIndex((t,i)=>t===p.type&&!used.has(i));if(target>=0){p.pos=target;used.add(target);at(p.element,target);}else{p.alive=false;p.element.remove();}}
      for(let i=0;i<90;i++)if(game.board[i]&&!used.has(i))pieces.push(makePiece(game.board[i],i));
      displayBoard=game.board.slice();displayPly=game.ply;
    }
  }
  function paint(game){
    if(!game)return;const checked=inCheck(game.board,game.turn),king=game.board.indexOf(game.turn==='red'?'K':'k');
    const legal=selected===null?[]:Array.from({length:90},(_,i)=>i).filter(i=>legalMove(game.board,selected,i,game.turn));
    for(const p of pieces)if(p.alive){
      p.disc.classList.toggle('is-selected',selected===p.pos);p.disc.classList.toggle('is-last',game.last?.to===p.pos);p.disc.classList.toggle('is-capture',legal.includes(p.pos));p.disc.classList.toggle('is-check',checked&&p.pos===king);
      p.element.setAttribute('aria-pressed',String(selected===p.pos));p.element.setAttribute('aria-label',(side(p.type)==='red'?tr('Đỏ ','Red '):tr('Đen ','Black '))+PIECES[p.type.toLowerCase()]+tr(', cột ',', file ')+file(p.pos)+tr(', hàng ',', rank ')+rank(p.pos)+(game.last?.to===p.pos?tr(', vừa đi',', last move'):'')+(legal.includes(p.pos)?tr(', có thể ăn',', capturable'):''));
    }
    for(let i=0;i<90;i++)spots[i].hidden=!!game.board[i]||!legal.includes(i);
    const last=game.last;origin.hidden=!last;arrow.style.display=last?'':'none';
    if(last){
      at(origin,last.from);const x1=X(last.from%9),y1=Y(Math.floor(last.from/9)),x2=X(last.to%9),y2=Y(Math.floor(last.to/9)),len=Math.hypot(x2-x1,y2-y1)||1,ux=(x2-x1)/len,uy=(y2-y1)/len;
      const ex=x2-ux*56,ey=y2-uy*56,bx=ex-ux*26,by=ey-uy*26;
      for(const [key,value] of Object.entries({x1:x1+ux*26,y1:y1+uy*26,x2:bx,y2:by}))arrowLine.setAttribute(key,value);arrowHead.setAttribute('points',`${ex},${ey} ${bx-uy*16},${by+ux*16} ${bx+uy*16},${by-ux*16}`);
    }
    check.hidden=!checked||king<0;footer.dataset.check=String(checked);if(!check.hidden){at(check,king);check.style.setProperty('--check-offset',king>44?'-85%':'85%');}
    const latest=(game.moveLog||[]).at(-1),who=last&&side(game.board[last.to]);
    footer.textContent=(last?(who==='red'?tr('Đỏ vừa đi: ','Red played: '):tr('Đen vừa đi: ','Black played: '))+(latest?.ply===game.ply?latest.text:notation(game.board[last.to]||'P',who,last.from,last.to)):tr('Ván mới','New game'))+(checked?tr(' · Chiếu tướng',' · Check'):'');
    const mine=state?.seat===1?'black':'red',playing=state?.you>=0&&state?.seat>=0,history=prediction.pending&&state?.game?state.game:game,partialLog=(history.moveLog?.length||0)<history.ply;
    logNotice.hidden=!partialLog;
    for(const [card,s] of [[self,mine],[opponent,mine==='red'?'black':'red']]){
      const active=game.turn===s&&!game.winner;card.card.classList.toggle('is-active',active);if(card.chip.hidden!==!active)card.chip.hidden=!active;
      const turnText=card===self&&playing?tr('Lượt bạn','Your turn'):tr('Đang đi','To move');if(card.chip.textContent!==turnText)card.chip.textContent=turnText;
      const colour=s==='red'?tr('Đỏ','Red'):tr('Đen','Black');if(card.meta.textContent!==colour)card.meta.textContent=colour;card.avatar.dataset.side=s;
      card.captures.hidden=partialLog;const taken=(game.moveLog||[]).filter(m=>m.side===s&&m.capture).map(m=>PIECES[m.capture.toLowerCase()]);
      const captureText=taken.length?tr('Ăn ','Captured ')+taken.length+tr(' quân',''):tr('Chưa ăn quân','No captures');
      const captureKey=captureText+'|'+taken.join(', ');if(card.captureKey!==captureKey){card.captureKey=captureKey;card.captures.textContent=captureText;card.captures.append(node('span','act-sr',taken.length?': '+taken.join(', '):''));}
    }
    opponent.title.textContent=state?.npc||!online()?tr('Ông cụ NPC','NPC elder'):tr('Bạn cờ','Opponent');self.title.textContent=playing?tr('Bạn','You'):tr('Người xem','Spectator');
    resign.disabled=!playing||!!game.winner;resign.hidden=!playing||!!game.winner;leave.disabled=!playing;join.hidden=playing&&!game.winner;join.textContent=game.winner?tr('Ván mới','New game'):tr('Ngồi chơi','Play');
    const nextResultKey=game.winner?game.winner+':'+game.ply:'';if(nextResultKey!==resultKey){resultKey=nextResultKey;reviewDismissed=false;}
    result.hidden=!game.winner||reviewDismissed;showResult.hidden=!game.winner||!reviewDismissed;if(game.winner)resultText.textContent=(game.winner==='draw'?tr('Hoà','Draw'):game.winner==='red'?tr('Đỏ thắng','Red wins'):tr('Đen thắng','Black wins'))+' · '+((en?reasonsEn:reasons)[game.reason]||game.reason);
    const movesTitle=tr('Nước đi','Moves')+' ('+(game.moveLog?.length||0)+')';if(logToggle.textContent!==movesTitle)logToggle.textContent=movesTitle;
    const key=JSON.stringify([game.ply,game.moveLog]);if(signature!==key){signature=key;log.replaceChildren();for(const m of game.moveLog||[]){const li=node('li',m.side==='red'?'xq-log-red':'xq-log-black');li.append(node('span','xq-log-no',String(m.ply)),node('span','',tr(m.side==='red'?'Đỏ':'Đen',m.side==='red'?'Red':'Black')+' · '+m.text+(m.capture?tr(' · ăn ',' · takes ')+PIECES[m.capture.toLowerCase()]:'')));log.append(li);}if(!log.children.length)log.append(node('li','xq-meta',tr('Chưa có nước đi','No moves yet')));}
  }
  function wiggle(){const p=pieces.find(p=>p.alive&&p.pos===selected);if(!p)return;animate(p.disc,reduced()?[{opacity:.5},{opacity:1}]:[{transform:'translateY(-4px) scale(1.06) rotate(0)'},{transform:'translateY(-4px) scale(1.06) rotate(-7deg)'},{transform:'translateY(-4px) scale(1.06) rotate(7deg)'},{transform:'translateY(-4px) scale(1.06) rotate(0)'}],{duration:reduced()?150:260});}
  async function pick(pos){
    const game=prediction.game,mine=state?.seat===1?'black':'red';if(!game||state?.you<0||state?.seat<0||game.winner||prediction.pending)return;
    if(side(game.board[pos])===mine){if(game.turn!==mine){status.textContent=tr('Chờ đến lượt nhé.','Wait for your turn.');return;}selected=selected===pos?null:pos;paint(game);return;}
    if(selected===null)return;
    const from=selected,next=prediction.begin(from,pos,mine,now());if(!next){wiggle();status.textContent=tr('Nước này chưa đúng luật.','Illegal move.');return;}
    selected=null;movePiece(from,pos);displayPly=next.ply;paint(next);status.textContent=tr('Đang gửi nước đi…','Sending move…');
    const started=performance.now(),response=await act('move',{from,to:pos});
    if(dead)return;
    const finish=()=>{const accepted=prediction.settle(response);reconcile(accepted,!!response?.ok);paint(accepted);if(!response?.ok){selected=from;paint(accepted);wiggle();status.textContent=tr('Chưa nhận nước đi, quân đã về.','Move rejected; piece returned.');}else status.textContent='';};
    if(response?.ok&&performance.now()-started<230)later(finish,230-(performance.now()-started));else finish();
  }
  setLabels(labels);
  return {
    update(next){if(dead)return;state=next;const game=next?.game;if(!game){board.dataset.empty='true';resign.hidden=true;leave.disabled=true;join.hidden=false;footer.textContent=tr('Ngồi vào bàn để bắt đầu.','Join the table to begin.');if(!hadGame){toggleOptions(!compact.matches);hadGame=true;}return;}delete board.dataset.empty;if(hadGame&&!displayBoard)toggleOptions(false);hadGame=true;
      const shown=prediction.sync(game);if(!prediction.pending){reconcile(shown);paint(shown);}this.tick();},
    tick(){const game=prediction.game;if(!game)return;const ready=!online()||state?.npc||state?.players>=2;for(const [card,s] of [[self,state?.seat===1?'black':'red'],[opponent,state?.seat===1?'red':'black']]){const i=s==='red'?0:1,n=game.clock?.[i]||0;const seconds=Math.max(0,Math.ceil((n-(!game.winner&&ready&&game.turn===s?Math.max(0,now()-game.at):0))/1000));const text=game.clock?.some(Boolean)?String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0'):'—';if(card.time.textContent!==text)card.time.textContent=text;}},
    destroy(){dead=true;compact.removeEventListener('change',mediaChange);shortPc.removeEventListener('change',mediaChange);for(const t of timers)clearTimeout(t);for(const a of animations)a.cancel();void audioContext?.close();root.remove();},
  };
}
