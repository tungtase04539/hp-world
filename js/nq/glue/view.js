import {contentText, setUiText, uiFormat, uiPlain} from '../../shared/ui_text.js';
import {badgeCanvas} from '../visit/badge.js';

export function createNqView({doc, win = globalThis.window, content, interior, captions, lang, onRole, onUniform, onTasks, visit = null}) {
  const bindings = [];
  let overlay = null, subtitle = null, controls = null, duty = null;
  let wantControls = false, inside = false, menuOpen = false, captionKey = null;
  let visitCount = null, visitChip = null, visitDirty = false, clockNode = null, clockSpan = null;
  const listen = (node,type,fn) => { node.addEventListener(type,fn); bindings.push(()=>node.removeEventListener(type,fn)); };
  function node(tag, parent) { const result=doc.createElement(tag); parent?.append(result); return result; }
  function label(tag, parent, text) { const result=node(tag,parent); setUiText(result,text); return result; }
  function layoutChanged() { if (win?.CustomEvent) win.dispatchEvent(new win.CustomEvent('nq-layout', {detail:{}})); }
  function close() { overlay?.remove(); overlay=null; showControls(wantControls, inside); }
  function dialog(title) {
    close(); overlay=node('section',doc.body); overlay.className='u3-card'; overlay.dataset.nqReader='1';
    overlay.setAttribute('role','dialog'); overlay.setAttribute('aria-modal','true');
    Object.assign(overlay.style,{position:'fixed',zIndex:'1450',left:'50%',top:'15%',transform:'translateX(-50%)',width:'min(600px, calc(100vw - 32px))',maxHeight:'70vh',overflow:'auto',padding:'20px',background:'var(--glass-solid, #17242d)',color:'var(--ink, #f4f0e8)',borderRadius:'16px'});
    label('h2',overlay,title);
    const button=label('button',overlay,contentText(content,'close',lang())); button.type='button'; button.className='u3-button nqDialogClose';
    button.onclick=close;
    showControls(wantControls, inside);
    return overlay;
  }
  function reader(entries) {
    const root=dialog(contentText(content,'visit',lang()));
    for (const text of entries.flatMap(entry=>[entry.text,entry.sourceLine]).filter(Boolean)) { const item=node('p',root);setUiText(item,text); }
  }
  function badge(year) {
    const root=dialog(contentText(content,'badge',lang()));
    root.append(badgeCanvas({document:doc,year,lang:lang()}));
  }
  function update(state, audible) {
    const rows=captions.ceremony[state.phase];
    if (!audible || !rows?.length) { if(subtitle){subtitle.remove();subtitle=null;captionKey=null;layoutChanged();}return; }
    if (!subtitle) {
      subtitle=node('p',doc.body);subtitle.dataset.nqCaption='1';subtitle.setAttribute('aria-live','polite');
      // NQQA1: below #toast (z-index 920). On a phone both sit in the same band and the ceremony line used to cover every toast.
      Object.assign(subtitle.style,{position:'fixed',zIndex:'910',bottom:'100px',left:'max(10%,168px)',right:'10%',textAlign:'center',padding:'12px',background:'#17242de8',color:'#fffdf5',borderRadius:'12px',pointerEvents:'none'});
    }
    const index=Math.min(rows.length-1,Math.floor(state.tPhase*rows.length));
    const key=state.phase+'/'+index+'/'+lang();
    if(key!==captionKey){setUiText(subtitle,contentText(captions,['ceremony',state.phase,index],lang()));captionKey=key;layoutChanged();}
  }
  function modalVisible() {
    const nodes=doc.querySelectorAll?.('[aria-modal="true"]') ?? [doc.querySelector?.('[aria-modal="true"]')];
    return [...nodes].some(el=>el&&!el.hidden&&(!el.getClientRects||el.getClientRects().length>0)&&win?.getComputedStyle?.(el)?.visibility!=='hidden');
  }
  // NQQA1: the portrait "rotate your phone" sheet (z-index 60) must cover the school chips (z-index 900) too.
  function rotateHintVisible() {
    const el=doc.getElementById?.('rotateHint');
    return !!el&&!el.hidden&&!el.classList?.contains('hidden')&&(!el.getClientRects||el.getClientRects().length>0);
  }
  function showControls(on, active = false) {
    wantControls=on;inside=active;
    if (!on || active || modalVisible() || rotateHintVisible()) { controls?.remove();controls=null;visitChip=null;menuOpen=false;return; }
    // NQQA1: the chips were painted once, so they stayed Vietnamese after switching the game to English.
    // The visit chip is rebuilt with them; the clock line moves over below and keeps the host's text.
    if (controls && controls.dataset.lang !== lang()) { controls.remove();controls=null;visitChip=null; }
    if (!controls) {
      controls=node('div',doc.body);controls.dataset.nqControls='1';controls.dataset.lang=lang();
      Object.assign(controls.style,{position:'fixed',top:'calc(80px + env(safe-area-inset-top, 0px))',right:'calc(12px + env(safe-area-inset-right, 0px))',display:'flex',gap:'8px',zIndex:'900'});
      if(interior){
        const menu=label('button',controls,contentText(interior,'moreShort',lang()));menu.type='button';menu.className='nq-chip nqControlsMenu';
        menu.setAttribute('aria-label',uiPlain(contentText(interior,'more',lang())));
        menu.onclick=()=>{menuOpen=!menuOpen;showControls(wantControls,inside);};
      }
      for (const [key,fn] of [['role',onRole],['tasks',onTasks],['uniform',onUniform]]) {
        const button=label('button',controls,contentText(content,key,lang()));button.type='button';button.className='nq-chip';button.dataset.nqControl=key;
        button.onclick=()=>{menuOpen=false;fn();showControls(wantControls,inside);};
      }
    }
    // NQA12: the visit passport chip appears once the host has reported progress; it opens the activities panel.
    if(visit&&visitCount&&(visitDirty||!visitChip)){
      if(!visitChip){
        visitChip=node('button',controls);visitChip.type='button';visitChip.className='nq-chip';visitChip.dataset.nqControl='visit';
        visitChip.onclick=()=>{menuOpen=false;onTasks();showControls(wantControls,inside);};
      }
      setUiText(visitChip,uiFormat(contentText(visit,'ui.progress',lang()),{count:visitCount.count,total:visitCount.total}));visitDirty=false;
    }
    // NQA12: the read-only ceremony clock line keeps its text across rebuilt controls.
    if(clockNode&&clockNode.parentNode!==controls)controls.append(clockNode);
    const width=win?.innerWidth,height=win?.innerHeight,touch=(win?.navigator?.maxTouchPoints??0)>0||win?.matchMedia?.('(any-pointer: coarse)')?.matches;
    const compact=Number.isFinite(width)&&width>0&&(width<=600||height>width||touch&&width<=1000);
    controls.dataset.compact=compact?'1':'0';
    controls.dataset.menuOpen=menuOpen?'1':'0';
    controls.dataset.touch=touch?'1':'0';
    for(const child of controls.children){
      if(child===clockNode)continue;
      const menu=child.className.split(/\s+/).includes('nqControlsMenu');
      child.hidden=menu?!compact:compact&&!menuOpen;
      if(menu)child.setAttribute('aria-expanded',String(menuOpen));
    }
  }
  function setVisit(count, total) { visitCount={count,total};visitDirty=true;if(controls)showControls(wantControls,inside); }
  // NQA12: a line under the chips (never hidden by the phone menu); null removes it.
  function setClock(text) {
    if(!text){clockNode?.remove();clockNode=clockSpan=null;return;}
    if(!clockNode){clockNode=node('p');clockNode.dataset.nqClock='1';clockSpan=node('span',clockNode);}
    setUiText(clockSpan,text);
    if(controls&&clockNode.parentNode!==controls)showControls(wantControls,inside);
  }
  // NQQA1: the seat is described by where it is in the room (bench row counted
  // from the blackboard, window or door side), never by its internal id.
  function seatPlace(classroom, seatId) {
    const seat=classroom?.seats?.find(row=>row.id===seatId);
    if(!seat||!Number.isFinite(seat.z))return null;
    const rows=[...new Set(classroom.seats.map(row=>row.z).filter(Number.isFinite))].sort((a,b)=>a-b);
    return {row:rows.indexOf(seat.z)+1,side:(seat.approach?.x??seat.x)<classroom.W/2?'window':'door'};
  }
  function activities(roles, ids, progress, classroom, journey, namePending = false) {
    const root=dialog(contentText(content,'tasks',lang()));root.dataset.nqPanel='tasks';
    // FB-NQID: the player's own name is held for review; one quiet line, nothing else changes.
    if(namePending){const line=label('p',root,contentText(roles,'picker.pending',lang()));line.dataset.nqPending='1';line.style.margin='0 0 10px';}
    const place=seatPlace(classroom,progress.assignedSeat);
    const seatLine=()=>{const line=label('p',root,uiFormat(contentText(content,'seat',lang()),{row:place.row,side:contentText(content,'seatSide.'+place.side,lang())}));line.dataset.nqSeat=place.row+':'+place.side;line.style.margin='0 0 2px';};
    if (visit && journey) {
      // NQA12 visit passport: the seven journey steps, above the role tasks.
      label('h3',root,uiFormat(contentText(visit,'ui.progress',lang()),{count:journey.count,total:journey.total}));
      if (journey.badge) label('p',root,contentText(visit,'ui.earned',lang()));
      const list=node('ol',root);list.className='nqPassport';
      for (const step of journey.steps) {
        const index=visit.steps.findIndex(row=>row.id===step.id);
        if (index<0) continue;
        const row=node('li',list);row.dataset.nqStep=step.id;row.dataset.done=step.done?'1':'0';
        label('strong',row,contentText(visit,['steps',index,'label'],lang()));
        if (step.done) label('small',row,contentText(visit,'ui.done',lang()));
        label('p',row,contentText(visit,['steps',index,'hint'],lang()));
      }
      if (ids.length) node('hr',root).className='nqPassportRule';
    }
    for (const id of ids) {
      label('h3',root,contentText(roles,['activities',id,'title'],lang())).style.margin='14px 0 2px';
      label('p',root,contentText(roles,['activities',id,'hint'],lang())).style.margin='0 0 2px';
      // NQQA1: today's seat stands right under the activity it belongs to.
      if (id==='seat'&&place) seatLine();
      if (progress.done.includes(id)) { const done=label('small',root,contentText(content,'done',lang()));done.dataset.nqTaskDone=id;done.style.fontWeight='600'; }
    }
    if(place&&!ids.includes('seat')) seatLine();
  }
  function dutyProgress(seconds) {
    if (seconds === null) { duty?.remove();duty=null;return; }
    if (!duty) { duty=node('p',doc.body);duty.dataset.nqDuty='1';Object.assign(duty.style,{position:'fixed',zIndex:'1300',bottom:'160px',left:'10%',background:'#17242d',color:'#fffdf5',padding:'12px'}); }
    setUiText(duty,uiFormat(contentText(content,'duty',lang()),{seconds:Math.min(3,Math.floor(seconds))}));
  }
  // NQMISC2: repaint the open activities card with fresh progress and locale.
  function refreshLocale() {
    if(overlay?.dataset.nqPanel!=='tasks')return;
    const scroll=overlay.scrollTop,closeFocused=doc.activeElement?.className?.includes('nqDialogClose');
    onTasks();if(overlay){overlay.scrollTop=scroll;if(closeFocused)overlay.querySelector?.('.nqDialogClose')?.focus?.();}
  }
  // NQQA1: stop a handled Escape: the host must not also read it as "leave the room" or "open the street menu".
  listen(doc,'keydown',event=>{if(event.key==='Escape'&&overlay){event.preventDefault?.();event.stopPropagation?.();close();}});
  if(win?.addEventListener)listen(win,'resize',()=>showControls(wantControls,inside));
  // NQHUD1: the hub uses the same passport/task owner as the former chip.
  return {openTasks:onTasks,refreshLocale,reader,badge,activities,setVisit,setClock,update,showControls,dutyProgress,close,isOpen:()=>overlay!==null,dispose(){wantControls=false;close();subtitle?.remove();controls?.remove();duty?.remove();for(const off of bindings.splice(0))off();}};
}
