import { copy,elderLine } from './board-copy.js';
const paths={close:'M6 6l12 12M18 6L6 18',options:'M4 7h16M4 17h16M8 4v6M16 14v6',alert:'M12 8v5m0 3h.01M10.3 3.8 2.5 18a1.5 1.5 0 0 0 1.3 2.2h16.4a1.5 1.5 0 0 0 1.3-2.2L13.7 3.8a1.9 1.9 0 0 0-3.4 0',xiangqi:'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 6.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11zM12 9.5v5M9.5 12h5',chess:'M12 3v3M10.5 4.5h3M9 7h6l-1 4H10zM10 11l-1 6h6l-1-6M7 21h10M8 17.5h8l1 3.5H7z'};
function icon(name){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('width','20');s.setAttribute('height','20');s.setAttribute('fill','none');s.setAttribute('stroke','currentColor');s.setAttribute('stroke-width','1.75');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');s.setAttribute('aria-hidden','true');const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',paths[name]||paths.options);s.append(p);return s;}
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;if(['div','section','aside','nav','form'].includes(tag))n.dataset.hud='';return n;}
export function primaryState(game,snapshot,lang='vi',phase='choosing'){return {hidden:(game?.started??['playing','animating','result'].includes(phase))&&!snapshot?.result,label:copy(snapshot?.result?'newGame':game?.id==='xiangqi'&&snapshot?.moveNo?'join':'start',lang),coach:'life.chess.join'};}
export function createBoardHUD({lang='vi',isTouch,onLeave,onStart,onGame,onOption,onFallback,onResign,onTyped,onDraw,project}) {
  const tr=k=>copy(k,lang),root=node('section','board3d-hud');root.setAttribute('aria-label',tr('choose'));document.body.append(root);
  const top=node('div','b3-top'),bottom=node('div','b3-bottom'),far=node('div','b3-pill b3-far'),own=node('div','b3-pill b3-own'),choices=node('nav','b3-choice'),actions=node('div','b3-actions');
  const button=(parent,text,run,cls='',glyph)=>{const b=node('button','b3-button '+cls);b.type='button';if(glyph)b.append(icon(glyph));b.append(document.createTextNode(text));b.onclick=run;parent.append(b);return b;};
  const leave=button(top,tr('leave'),onLeave,'b3-leave','close');leave.setAttribute('aria-keyshortcuts','Escape');
  const sidePill=(container,side)=>{const dot=node('span','b3-side-dot');dot.dataset.side=side;const label=node('strong','b3-player'),clock=node('span','b3-clock');container.append(dot,label,clock);return {dot,label,clock};};
  const opponent=sidePill(far,'black'),self=sidePill(own,'red');top.append(far);
  const xq=button(choices,tr('xiangqi'),()=>onGame('xiangqi'),'','xiangqi'),chess=button(choices,tr('soon'),()=>onGame('chess'),'','chess');chess.disabled=true;choices.setAttribute('aria-label',tr('choose'));
  const primary=button(actions,tr('start'),onStart,'b3-primary');primary.dataset.coach='life.chess.join';
  const labels=button(actions,tr('labels'),()=>onOption('labels'),''),draw=button(actions,tr('draw'),onDraw);draw.hidden=true;
  const settings=button(actions,tr('options'),()=>{sheet.hidden=!sheet.hidden;settings.setAttribute('aria-expanded',String(!sheet.hidden));},'','options');settings.setAttribute('aria-expanded','false');
  const status=node('p','b3-status',tr('loading'));status.setAttribute('role','status');
  const typed=node('form','b3-typed'),input=node('input');input.type='text';input.placeholder=tr('typed');input.setAttribute('aria-label',tr('typed'));input.autocomplete='off';typed.append(input);typed.onsubmit=e=>{e.preventDefault();if(input.value.trim())onTyped(input.value.trim());};typed.hidden=true;
  bottom.append(own,choices,actions,status,typed);root.append(top,bottom);
  const sheet=node('section','b3-sheet b3-options');sheet.hidden=true;sheet.setAttribute('aria-label',tr('options'));const title=node('div','b3-sheet-heading');title.append(node('h2','',tr('options')));button(title,tr('close'),()=>{sheet.hidden=true;settings.setAttribute('aria-expanded','false');},'b3-icon','close');sheet.append(title);const fields=node('div','b3-fields');sheet.append(fields);const sheetActions=node('div','b3-sheet-actions');const resign=button(sheetActions,tr('resign'),()=>{sheet.hidden=true;onResign();}),fallback=button(sheetActions,tr('fallback'),()=>{sheet.hidden=true;onFallback();});sheet.append(sheetActions);root.append(sheet);
  const result=node('section','b3-sheet b3-result');result.hidden=true;result.setAttribute('aria-label',tr('records'));const resultTitle=node('h2'),reason=node('p','b3-reason'),elder=node('p','b3-elder'),resultActions=node('div','b3-actions');button(resultActions,tr('again'),()=>{result.hidden=true;onStart();},'b3-primary');button(resultActions,tr('leave'),onLeave);result.append(resultTitle,reason,elder,resultActions);root.append(result);
  const confirm=node('section','b3-sheet b3-confirm');confirm.hidden=true;confirm.setAttribute('role','alertdialog');confirm.setAttribute('aria-label',tr('confirmLeave'));confirm.append(node('h2','',tr('confirmLeave')));const confirmButtons=node('div','b3-actions');let confirmResolve=null,promotionResolve=null;
  function confirmEnd(value){confirm.hidden=true;const r=confirmResolve;confirmResolve=null;r?.(value);}
  button(confirmButtons,tr('stay'),()=>confirmEnd(false));button(confirmButtons,tr('confirm'),()=>confirmEnd(true),'b3-primary');confirm.append(confirmButtons);root.append(confirm);
  const promotion=node('section','b3-promotion');promotion.hidden=true;promotion.setAttribute('aria-label',tr('promotion'));root.append(promotion);
  function cancelPromotion(){promotion.hidden=true;const r=promotionResolve;promotionResolve=null;r?.(null);}
  const vignette=node('div','b3-vignette');vignette.setAttribute('aria-hidden','true');root.append(vignette);
  const word=node('div','b3-effect-word');word.hidden=true;word.setAttribute('role','status');const papers=node('div','b3-paper');papers.hidden=true;for(let i=0;i<14;i++){const p=node('i');p.style.setProperty('--i',i);p.style.setProperty('--y',(84+i*37%5*11)+'px');papers.append(p);}root.append(word,papers);
  const live=node('span','b3-sr');live.setAttribute('aria-live','polite');live.setAttribute('aria-atomic','true');root.append(live);
  let current=null,busy=false,thinking=false,statusText='',nearClock='',farClock='',turn='',snapshotRef=null,lastPhase='',nearSecond=-2,farSecond=-2,paperFreeze=null,chessAvailable=false,chessBlocked=false;
  function renderOptions(game){fields.replaceChildren();for(const option of game.options){const group=node('section','b3-option');group.append(node('h3','',option.label[lang]));const values=node('div','b3-segment');for(const [value,label]of option.values){const b=button(values,label[lang],()=>{onOption(option.key,value);for(const button of values.children)button.setAttribute('aria-pressed',String(button===b));});b.setAttribute('aria-pressed',String(option.value===value));}group.append(values);fields.append(group);}}
  function gameChanged(game,canChess=true){current=game;root.dataset.game=game.id;choices.hidden=false;xq.setAttribute('aria-pressed',String(game.id==='xiangqi'));chess.setAttribute('aria-pressed',String(game.id==='chess'));available(chessAvailable,!canChess);labels.hidden=game.id!=='xiangqi';draw.hidden=!game.offerDraw;fallback.hidden=game.id!=='xiangqi';typed.hidden=isTouch()||!game.parseTyped;opponent.label.textContent=game.labels.far[lang];self.dot.dataset.side=game.nearSide;opponent.dot.dataset.side=game.farSide;renderOptions(game);snapshotRef=null;}
  function available(value,blocked=false){chessAvailable=value;chessBlocked=blocked;const disabled=!value||blocked,text=tr(value?'chess':'soon'),title=blocked?tr('occupied'):'';if(chess.disabled!==disabled)chess.disabled=disabled;if(chess.lastChild.textContent!==text)chess.lastChild.textContent=text;if(chess.title!==title)chess.title=title;}
  function update(game,snapshot,phase){
    if(!game)return;
    if(game===current&&snapshotRef===snapshot&&lastPhase===phase){updateClocks(game);return;}lastPhase=phase;
    if(game!==current)gameChanged(game);
    const selecting=phase==='choosing'||phase==='loading',p=primaryState(game,snapshot,lang,phase);
    if(primary.hidden!==p.hidden)primary.hidden=p.hidden;
    if(primary.textContent!==p.label)primary.textContent=p.label;
    const chooseHidden=!selecting;if(choices.hidden!==chooseHidden)choices.hidden=chooseHidden;if(own.hidden===!selecting)own.hidden=selecting;
    if(labels.hidden!==(!p.hidden||game.id!=='xiangqi'))labels.hidden=!p.hidden||game.id!=='xiangqi';
    const resignDisabled=!(game.started??!selecting)||!!snapshot.result;if(resign.disabled!==resignDisabled)resign.disabled=resignDisabled;
    if(snapshotRef!==snapshot){snapshotRef=snapshot;if(self.dot.dataset.side!==game.nearSide)self.dot.dataset.side=game.nearSide;if(opponent.dot.dataset.side!==game.farSide)opponent.dot.dataset.side=game.farSide;const label=game.labels.far[lang];if(opponent.label.textContent!==label)opponent.label.textContent=label;const t=(snapshot.result?tr(snapshot.result.outcome==='draw'?'drawn':snapshot.result.outcome==='win'?'win':'lose'):snapshot.turn==='near'?tr('yourTurn'):tr('theirTurn'))+' · '+game.labels.near[lang];if(self.label.textContent!==t)self.label.textContent=t;own.classList.toggle('is-turn',snapshot.turn==='near'&&!snapshot.result);}
    if(primary.disabled!==busy)primary.disabled=busy;
    updateClocks(game);setStatus(statusText);
  }
  // @frame
  function updateClocks(game){const clocks=game.clocks(),n=clocks.near==null?-1:Math.ceil(clocks.near/1000),f=clocks.far==null?-1:Math.ceil(clocks.far/1000);if(n!==nearSecond){nearSecond=n;self.clock.textContent=formatClock(clocks.near);}if(f!==farSecond){farSecond=f;opponent.clock.textContent=formatClock(clocks.far);}}
  function formatClock(ms){if(ms==null)return '';const s=Math.ceil(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
  function setStatus(text){statusText=text||'';const s=thinking?tr('thinking'):statusText;if(status.textContent!==s)status.textContent=s;status.hidden=!s||(!own.hidden&&s===self.label.textContent);}
  function escape(){if(promotionResolve){cancelPromotion();return true;}if(confirmResolve){confirmEnd(false);return true;}if(!sheet.hidden){sheet.hidden=true;return true;}return false;}
  return {apiVersion:1,root,primary,status:setStatus,announce(text){if(live.textContent!==text)live.textContent=text;},thinking(on){thinking=!!on;setStatus(statusText);},busy(on){busy=on;primary.disabled=on;},gameChanged,available,update,
    hidden(on){root.classList.toggle('is-hidden',on);},showResult(r,withElder){sheet.hidden=true;bottom.hidden=true;result.hidden=false;resultTitle.textContent=tr(r.outcome==='win'?'wins':r.outcome==='lose'?'lose':'drawn')+(r.outcome==='win'?' · '+r.reasonText[lang]+', '+r.moves+' '+tr('moves'):'');reason.textContent=r.reasonText[lang];elder.hidden=!withElder;elder.textContent=withElder?elderLine(r.outcome,r.moves,lang):'';},clearResult(){result.hidden=true;bottom.hidden=false;},
    confirmLeave(){confirm.hidden=false;return new Promise(r=>{confirmResolve=r;confirmButtons.firstChild.focus();});},
    pickPromotion(cell,variants){cancelPromotion();promotion.replaceChildren();const p=project(cell);promotion.style.left=Math.max(8,Math.min(innerWidth-324,p.x-160))+'px';promotion.style.top=Math.max(8,Math.min(innerHeight-60,p.y-60))+'px';promotion.hidden=false;return new Promise(resolve=>{promotionResolve=resolve;for(const v of variants)button(promotion,v.label[lang],()=>{promotionResolve=null;promotion.hidden=true;resolve(v.kind);});promotion.firstChild?.focus();});},
    cancelPromotion,outside(target){if(promotionResolve&&!promotion.contains(target)){cancelPromotion();return true;}return false;},escape,
    effectWord(text,style,shown){word.hidden=!shown;if(!shown)return;word.className='b3-effect-word b3-word-'+style;word.replaceChildren(icon(style==='check'?'alert':'xiangqi'),document.createTextNode(text));},
    freezeEffects(ms){paperFreeze=ms;for(let i=0;i<papers.children.length;i++){const p=papers.children[i];p.style.animationPlayState=ms==null?'':'paused';p.style.animationDelay=ms==null?'':(-Math.max(0,Math.min(899,ms-800))+i*18)+'ms';}},
    paper(show,reduce){papers.hidden=!show;papers.classList.toggle('is-still',reduce);},vignette(on){vignette.classList.toggle('is-on',on);},
    dispose(){cancelPromotion();confirmEnd(false);root.remove();document.body.classList.remove('board3d-muted');},
  };
}
