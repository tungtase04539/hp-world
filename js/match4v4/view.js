import { contentText, setUiText, uiPlain, uiFormat, userText } from '../shared/ui_text.js';
import { checkBoardText } from '../shared/board_text.js';
import { content, language } from './content.js';
import { paintPictogram } from './pictograms.js';
import { focusText } from '../ui/soft_focus.js';
function setHud(node,key,vars){const text=contentText(content.hud,['strings',key],language());
  // A mode descriptor shares variables between clock, status and popup. Each
  // UiText format receives exactly its own placeholders (TXP1 is strict).
  const names=[...uiPlain(text).matchAll(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g)].map(m=>m[1]);
  setUiText(node,vars?uiFormat(text,Object.fromEntries(names.map(name=>[name,vars[name]]))):text);}
function setName(node,raw,fallback='m4.player'){const text=userText(checkBoardText(raw,{freeSay,schoolNames}));if(text)setUiText(node,text);else setUiText(node,contentText(content.hud,['strings',fallback],language()));}
const schoolNames=Object.freeze([]),freeSay=true;
function copy(key,vars){const value=contentText(content.hud,['strings',key],language());return vars?uiFormat(value,vars):value;}
const money=value=>Math.max(0,value|0).toLocaleString(language()==='en'?'en-GB':'vi-VN');
export function nameText(raw) {return userText(checkBoardText(raw,{freeSay,schoolNames}))||copy('m4.empty');}
export function createView(env) {
  const doc=env.document||document,root=doc.createElement('section');root.className='m4-root';root.dataset.hud='1';doc.body.append(root);
  const el=(tag,key,cls,vars)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(key)setHud(n,key,vars);return n;};
  const button=(parent,key,fn,vars)=>{const n=el('button',key,'m4-button',vars);n.type='button';n.addEventListener('click',fn);parent.append(n);return n;};
  const toast=el('div',null,'m4-toast');toast.setAttribute('role','status');root.append(toast);
  const hud=el('div',null,'m4-hud');hud.hidden=true;root.append(hud);
  const score=el('p'),round=el('p'),feedback=el('p'),roundDots=el('div',null,'m4-round-dots');feedback.setAttribute('role','status');
  const dots=[];for(let team=0;team<2;team++)for(let i=0;i<2;i++){const dot=el('span',null,'m4-round-dot '+(team?'m4-blue-dot':'m4-red-dot'));dot.setAttribute('aria-hidden','true');roundDots.append(dot);dots.push(dot);}
  const rhythm=el('div',null,'m4-rhythm'),rim=el('div',null,'m4-rim'),ring=el('div',null,'m4-ring');rhythm.append(rim,ring);
  const stamina=el('progress');stamina.max=100;stamina.value=100;stamina.setAttribute('aria-label',uiPlain(copy('tug.stamina')));
  const caller=el('p'),feed=el('div',null,'m4-feed');feed.setAttribute('role','log');feed.setAttribute('aria-label',uiPlain(copy('m4.team.feed')));
  hud.append(score,round,roundDots,rhythm,feedback,stamina,caller,feed);
  const controls=el('div',null,'m4-controls'),paces=el('div',null,'m4-paces');root.append(controls);
  const modeControls=el('div',null,'m4-mode-controls');let lastControls=null,tugControls=true;
  for(let p=0;p<3;p++)button(paces,'tug.pace.'+p,e=>env.action('pace',e,p));controls.append(paces);
  const brace=button(controls,'tug.brace.button',()=>{}),pull=button(controls,'tug.pull',e=>env.action('tap',e));pull.classList.add('m4-pull');
  pull.dataset.coach='match4v4.tug.beat';brace.dataset.coach='match4v4.tug.brace';
  for(const name of ['pointerdown','pointerup','pointercancel','lostpointercapture'])brace.addEventListener(name,e=>{e.preventDefault();if(name==='pointerdown')brace.setPointerCapture?.(e.pointerId);env.action('brace',e,name==='pointerdown');});
  const chat=button(controls,'m4.chat.button',()=>env.quick()),help=button(controls,'m4.help.button',()=>env.rules());chat.addEventListener('pointerdown',()=>env.quick());
  help.setAttribute('aria-label',uiPlain(copy('m4.guide')));
  const tutorial=el('aside',null,'m4-tutorial');tutorial.hidden=true;tutorial.setAttribute('role','region');tutorial.setAttribute('aria-label',uiPlain(copy('m4.practice')));root.append(tutorial);
  let modal=null,previous=null,tab='A',input=env.isTouch?'phone':'pc',toastUntil=0,lastPopup=null,modeHeading=null,tutorialKey=null;
  let statusNode=null,seatNodes=[],badgeNodes=[],ready=null,modeButtons=[],roomNode=null,friendTarget=null,modalKind=null,tutorialAnchor=null,queueCount=null,queueButton=null,callState=null;
  function close(){if(!modal)return;if(tutorial.parentNode!==root){root.append(tutorial);tutorial.classList.remove('m4-in-lobby');}modal.remove();modal=null;modalKind=null;tutorialAnchor=null;previous?.focus?.();previous=null;env.onClose?.();}
  function open(kind,title){close();previous=doc.activeElement;modalKind=kind;const layer=el('div',null,'m4-shade');modal=layer;const box=el('div',null,'m4-panel');box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',uiPlain(copy(title)));box.tabIndex=-1;
    const head=el('header',null,'m4-header');head.append(el('h2',title));button(head,'m4.close',close);box.append(head);layer.append(box);root.append(layer);
    layer.addEventListener('keydown',e=>{
      if(e.code==='Escape'){e.preventDefault();e.stopPropagation();close();return;}
      if(e.code!=='Tab')return;const rows=Array.from(box.querySelectorAll('button,input,[tabindex="0"]')).filter(n=>!n.disabled&&!n.hidden);if(!rows.length){e.preventDefault();box.focus();return;}
      const at=rows.indexOf(doc.activeElement),next=e.shiftKey?(at<=0?rows.length-1:at-1):(at+1)%rows.length;e.preventDefault();rows[next].focus();
    });box.focus();return box;
  }
  function picture(parent,code){const canvas=el('canvas');canvas.width=160;canvas.height=100;canvas.setAttribute('aria-hidden','true');const c=canvas.getContext?.('2d');if(c)paintPictogram(c,code);parent.append(canvas);}
  function card(parent,code){const row=el('article',null,'m4-card');row.dataset.card=code;picture(row,code);const body=el('div'),title=el('h3'),text=el('p');setUiText(title,contentText(content.cards,['rows',code,'title'],language()));setUiText(text,contentText(content.cards,['rows',code,'text'],language()));body.append(title,text);row.append(body);parent.append(row);}
  function guide(mode='A',compact=false){tab=mode;const box=open(compact?'rules':'guide','m4.guide'),tabs=el('div',null,'m4-tabs');tabs.setAttribute('role','tablist');box.append(tabs);
    for(const m of env.penalty?['A','B','C']:['A','B']){const b=button(tabs,'m4.tab.'+m,()=>guide(m,compact));b.setAttribute('role','tab');b.setAttribute('aria-selected',String(m===tab));b.tabIndex=m===tab?0:-1;b.addEventListener('keydown',e=>{if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();const list=env.penalty?['A','B','C']:['A','B'];guide(list[(list.indexOf(tab)+(e.code==='ArrowRight'?1:list.length-1))%list.length],compact);modal.querySelector('[aria-selected="true"]')?.focus();}});}
    const body=el('div',null,'m4-guide-body');body.setAttribute('role','tabpanel');box.append(body);
    if(compact){const s=env.score?.();if(s)body.append(el('p','m4.score',null,s));for(let n=1;n<=5;n++)card(body,tab+'-S'+n);return;}
    const device=el('div',null,'m4-tabs');for(const key of ['pc','phone']){const b=button(device,'m4.'+key,()=>{input=key;guide(tab);});b.setAttribute('aria-pressed',String(input===key));}body.append(device);
    for(const section of ['goal','play','rules','tips','faq']){
      const part=el('section',null,'m4-section');part.dataset.section=section;const heading=el('h3'),text=el('p');
      setUiText(heading,contentText(content.guide,['modes',tab,'sections',section,'title'],language()));
      setUiText(text,contentText(content.guide,['modes',tab,'sections',section,section==='play'?input:'text'],language()));part.append(heading,text);body.append(part);
    }
    for(let n=1;n<=5;n++)card(body,tab+'-S'+n);
  }
  function lobby(state){const box=open('lobby','m4.title');statusNode=el('p');statusNode.setAttribute('role','status');tutorialAnchor=el('div');queueCount=el('p');callState=el('p','m4.call.waiting');box.append(statusNode,queueCount,callState,tutorialAnchor);
    const teams=el('div',null,'m4-teams');seatNodes=[];badgeNodes=[];
    for(let team=0;team<2;team++){const list=el('section',null,'m4-team '+(team?'m4-blue':'m4-red'));list.append(el('h3',team?'m4.blue':'m4.red'));
      for(let n=0;n<4;n++){const index=team*4+n,row=el('div',null,'m4-seat'),name=el('span'),badges=el('small');seatNodes.push(name);badgeNodes.push(badges);row.append(name,badges);row.dataset.seat=index;row.addEventListener('click',()=>env.seat?.(index));list.append(row);}teams.append(list);}
    box.append(teams);const actions=el('div',null,'m4-actions');modeButtons=[];modeHeading=el('h3','m4.mode');actions.append(modeHeading);
    for(const mode of env.modes){const b=button(actions,'m4.tab.'+(mode.modeId===1?'B':'C'),()=>env.send('PICK_MODE',mode.modeId));modeButtons.push([b,mode.modeId]);}
    ready=button(actions,'m4.ready',()=>env.send('READY',state.lobby?.rows?.[state.seat]?.ready?0:1));ready.dataset.coach='match4v4.lobby.ready';
    button(actions,'m4.invite',async()=>{const r=await env.friends();if(modalKind!=='lobby')return;friendTarget=el('div',null,'m4-friends');actions.append(friendTarget);
      for(const f of r.friends||[]){const b=button(friendTarget,'m4.invite',()=>env.send('INVITE',f.fno));const label=el('span');setName(label,env.name(f.netId));b.prepend?.(label);}});
    button(actions,'m4.private',()=>env.send('ROOM',1));button(actions,'m4.public',()=>env.send('ROOM',0));roomNode=el('p');actions.append(roomNode);
    button(actions,'m4.call',()=>env.send('CALL',1));queueButton=button(actions,'m4.queue',()=>env.send('QUEUE',1));button(actions,'m4.history',history);button(actions,'m4.guide',()=>guide('A'));button(actions,'m4.lobby.stand',()=>env.send('STAND'));box.append(actions);updateLobby(state);
  }
  function updateLobby(state){if(modalKind!=='lobby')return;const l=state.lobby;if(!l)return;const self=l.rows[state.seat];
    const key=l.flags&2?'m4.lobby.busy':l.phase===2?'m4.lobby.go':self?.ready?'m4.lobby.readyok':'m4.lobby.wait';
    setHud(statusNode,key,key==='m4.lobby.go'?{s:Math.ceil(l.countdownMsLeft/1000)}:key==='m4.lobby.wait'?{n:l.rows.filter(s=>s.occupied).length}:undefined);
    for(let i=0;i<8;i++){const s=l.rows[i];s.occupied?setName(seatNodes[i],env.name(s.netId),s.netId===state.myId?'m4.you':'m4.player'):setHud(seatNodes[i],s.held?'m4.held':s.npc?'m4.neighbour':'m4.empty');
      badgeNodes[i].replaceChildren();for(const [bit,key]of [['ready','m4.ready'],['captain','m4.captain'],['host','m4.host'],['newcomer','m4.new'],['held','m4.held.badge'],['npc','m4.neighbour']])if(s[bit])badgeNodes[i].append(el('span',key,'m4-badge'));}
    for(const [b,id]of modeButtons){b.disabled=!self?.host;b.setAttribute('aria-pressed',String(l.mode===id));}
    queueCount.hidden=l.queueLen===0;if(!queueCount.hidden)setHud(queueCount,'m4.queue.count',{n:l.queueLen});callState.hidden=!(l.flags&4);queueButton.disabled=!!self;
    ready.disabled=!self;setHud(roomNode,l.roomCode?'m4.room.code':'m4.lobby.npc',l.roomCode?{code:l.roomCode}:undefined);
  }
  function codeEntry(seat){const box=open('code','m4.seat.locked'),label=el('label','m4.code'),field=el('input');field.type='text';field.inputMode='numeric';field.pattern='[0-9]{4}';field.maxLength=4;label.append(field);box.append(label);
    button(box,'m4.join',()=>{if(/^\d{4}$/.test(field.value))env.send('SEAT',seat,Number(field.value));});focusText(field);}
  async function history(){const box=open('history','m4.history'),body=el('div');body.append(el('p','m4.loading'));box.append(body);const result=await env.history();if(modalKind!=='history')return;body.replaceChildren();
    if(!result.ok){body.append(el('p','m4.unavailable'));return;}
    if(!result.matches?.length)body.append(el('p','m4.history.empty'));
    for(const item of result.matches||[]){const row=el('article',null,'m4-card');row.append(el('p',item.won?'m4.win':'m4.lose'),el('p','m4.reward',null,{amount:money(item.reward)}));body.append(row);}}
  function quick(mode){const box=open('quick','m4.team.feed'),rows=content.quick.phrases;
    rows.forEach((phrase,i)=>{if(!phrase.modes.includes('*')&&!phrase.modes.includes(mode))return;const b=el('button');b.type='button';b.className='m4-button';setUiText(b,contentText(content.quick,['phrases',i],language()));b.addEventListener('click',()=>{env.phrase(i);close();});box.append(b);});}
  function result(state,start){const r=state.result,box=open('result',r.won?'m4.win':'m4.lose');box.append(el('p',r.reward<0?'m4.reward.pending':'m4.reward',null,r.reward<0?undefined:{amount:money(r.reward)}),el('p','m4.today',null,{got:money(r.todayTotal)}));
    if(r.flagged||r.leftEarly||r.capped||r.reward===0)box.append(el('p',r.flagged?'m4.flagged':r.leftEarly?'m4.noreward':r.capped?'m4.capped':'m4.ineligible'));
    box.append(el('p','m4.praise',null,{n:r.praiseLeft}));
    for(let seat=0;seat<8;seat++){const id=start?.netIds[seat];if(!id||id===state.myId)continue;const row=el('article',null,'m4-result-row'),name=el('strong');setName(name,env.name(id));row.append(name);
      for(const p of content.quick.praise){const b=button(row,'m4.'+p.key,()=>env.praise(seat,p.kind));b.disabled=r.praiseLeft<=0||env.praised?.has(seat);}
      const report=button(row,'m4.report',()=>{const box=open('report','m4.report.choose');for(const [key,reason]of [['cheating','CHEATING'],['name','BAD_NAME'],['harass','HARASSMENT'],['other','OTHER']])button(box,'m4.reason.'+key,()=>env.report(id,reason));});report.disabled=!env.online(id);button(row,'m4.block',()=>env.block(id));box.append(row);}
    button(box,'m4.guide',()=>guide(start?.mode===2?'C':'B'));}
  function tutorialStep(key){tutorialKey=key;tutorial.replaceChildren();tutorial.hidden=!key;if(!key)return;if(modalKind==='lobby'&&key.startsWith('A-')){tutorialAnchor.append(tutorial);tutorial.classList.add('m4-in-lobby');}picture(tutorial,key);const title=el('h3'),body=el('p');setUiText(title,contentText(content.cards,['rows',key,'title'],language()));setUiText(body,contentText(content.cards,['rows',key,env.isTouch?'phone':'pc'],language()));tutorial.append(el('small','m4.practice'),title,body);
    button(tutorial,'m4.skip',()=>env.tutorial.skip());button(tutorial,'m4.understood',()=>env.tutorial.advance());}
  return {
    root,guide,lobby,updateLobby,codeEntry,history,quick,result,close,tutorialStep,
    setTouch(value){env.isTouch=!!value;input=value?'phone':'pc';if(tutorialKey)tutorialStep(tutorialKey);},
    get modalKind(){return modalKind;},get tutorialKey(){return tutorialKey;},
    notice(key,vars,ms=4000){setHud(toast,key,vars);toast.hidden=false;toastUntil=performance.now()+ms;},
    toastAction(key,vars,actionKey,fn){setHud(toast,key,vars);button(toast,actionKey,fn);toast.hidden=false;toastUntil=performance.now()+15000;},
    teamLine(index){const n=el('p');setUiText(n,contentText(content.quick,['phrases',index],language()));feed.append(n);if(feed.children.length>4)feed.firstChild.remove();},
    clearTeam(){feed.replaceChildren();},
    showHud(descriptor,spectator=false){hud.hidden=!descriptor;hud.classList.toggle('m4-spectator',spectator);controls.hidden=!descriptor||spectator;controls.classList.toggle('m4-touch',!!env.isTouch);if(!descriptor)return;
      const tug=!descriptor.mode||descriptor.mode==='tug';
      if(!tug){
        if(lastControls!==descriptor.controls){lastControls=descriptor.controls;modeControls.replaceChildren();for(const control of descriptor.controls||[]){
          const node=button(modeControls,control.key,control.hold?()=>{}:e=>env.action(control.action,e,control.value));
          if(control.hold)for(const name of ['pointerdown','pointerup','pointercancel','lostpointercapture'])node.addEventListener(name,e=>{e.preventDefault();if(name==='pointerdown')node.setPointerCapture?.(e.pointerId);env.action(control.action,e,name==='pointerdown');});
        }}
        if(tugControls){controls.replaceChildren(modeControls,chat,help);tugControls=false;}rhythm.hidden=stamina.hidden=roundDots.hidden=true;feed.hidden=spectator;
        setHud(score,'m4.score',{r:descriptor.r,b:descriptor.b});round.hidden=!descriptor.timeKey;if(descriptor.timeKey)setHud(round,descriptor.timeKey,{s:descriptor.remaining,...descriptor.vars});
        caller.hidden=!spectator&&!descriptor.statusKey;if(!caller.hidden)setHud(caller,spectator?'m4.spectate.touch':descriptor.statusKey,descriptor.vars);
        feedback.hidden=spectator||!descriptor.popup;if(!feedback.hidden)setHud(feedback,descriptor.popup,descriptor.vars);lastPopup=null;return;
      }
      if(!tugControls){controls.replaceChildren(paces,brace,pull,chat,help);tugControls=true;}round.hidden=roundDots.hidden=caller.hidden=false;
      rhythm.hidden=stamina.hidden=feed.hidden=spectator;
      setHud(score,'m4.score',{r:descriptor.r,b:descriptor.b});setHud(round,descriptor.rest?'tug.rest':'tug.time',{s:descriptor.remaining});
      roundDots.setAttribute('aria-label',uiPlain(copy('tug.rounds',{r:descriptor.r,b:descriptor.b})));for(let i=0;i<dots.length;i++)dots[i].classList.toggle('m4-dot-won',i%2<(i<2?descriptor.r:descriptor.b));
      ring.style.transform='scale('+(1+((1-descriptor.phase)%1)*.9)+')';stamina.value=descriptor.stamina;setHud(caller,descriptor.calibrating?'tug.calib':spectator?'m4.spectate.touch':descriptor.caller?'tug.caller.you':'tug.caller.mate');paces.hidden=!descriptor.caller;
      const k=descriptor.popup;feedback.hidden=spectator||!k;if(k!==lastPopup){lastPopup=k;if(k)setHud(feedback,k,k==='tug.round'||k==='tug.round.win'?{n:descriptor.round}:k==='tug.rest'?{s:descriptor.remaining}:undefined);}
      brace.setAttribute('aria-pressed',String(descriptor.brace));},
    leave(){const box=open('leave','m4.leave');box.append(el('p','m4.leave.ask'));button(box,'m4.confirm',()=>{env.send('LEAVE_MATCH');close();});},
    frame(){if(performance.now()>toastUntil)toast.hidden=true;},
    dispose(){close();root.remove();}
  };
}
