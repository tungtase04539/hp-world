import TIMELINE from '../../../content/nq/timeline.json' with {type:'json'};
import {contentTable, contentText, uiFormat, setUiText} from '../../shared/ui_text.js';
import {vnDay} from '../../shared/v2/clock.js';
import {timelinePool, dealRound, checkOrder, panelFor, seededRng} from './game.js';

const table = contentTable(TIMELINE, 'content/nq/timeline.json');
const CELL = 'nq_truyen_thong', KEY = 'hp3d.nq.timeline.v1';
let serial = 0;

export function createNqTimeline({doc, win, lang = () => 'vi', emit = () => {}, now = Date.now, storage,
  history, plaques, getPhase = () => null, getCell = () => CELL, cellData, openPanel, teacherRig = () => null}) {
  // No injected callback is pulled during installation: rooms/controller are declared later.
  const prefix = 'nq-timeline-' + ++serial, pool = timelinePool(history, table), bindings = [];
  let root = null, previousFocus = null, disposed = false, interval = null, pointing = null;
  let round = 0, attempt = 0, cards = [], order = [], stage = 'play', selected = null, wrong = [];
  let deadline = 0, seconds = -1, best = 0, loaded = false, drag = null;
  let suspended = false, reader = null, panelEpoch = 0;
  let list, status, review, timer, actions, progress, bestLine;
  const language = () => (typeof lang === 'function' ? lang() : lang) === 'en' ? 'en' : 'vi';
  const locked = () => ['gather','flag'].includes(getPhase());
  function listen(target, type, fn, options) {
    target.addEventListener(type, fn, options); bindings.push({target,type,fn,options});
  }
  function unlisten(target) {
    for (let i = bindings.length - 1; i >= 0; i--) {
      const row = bindings[i];
      if (target && target !== row.target) continue;
      row.target.removeEventListener(row.type, row.fn, row.options); bindings.splice(i,1);
    }
  }
  function element(tag, host) {
    const node = doc.createElement(tag);
    host.append(node); return node;
  }
  function textElement(tag, host, value) {
    const node = element(tag, host); setUiText(node,value); return node;
  }
  function clear(host) {
    for (const node of [...host.children]) {
      for (const child of [node, ...Array.from(node.querySelectorAll?.('*') ?? node.children ?? [])]) unlisten(child);
      node.remove();
    }
  }
  // The visible span uses UiText. The overlaid INPUT is the sole focus target, so
  // the room's window-capture keyboard handler leaves all dialog keys alone.
  function control(host, value, type, id) {
    const wrap = element('label', host), copy = textElement('span', wrap, value), input = element('input', wrap);
    copy.id = prefix + '-' + id;
    input.type = type; input.setAttribute('aria-labelledby', copy.id);
    input.className = 'u3-button';
    Object.assign(wrap.style, {position:'relative',display:'flex',alignItems:'center',justifyContent:'center',
      boxSizing:'border-box',minHeight:'54px',padding:'10px 14px',borderRadius:'10px',border:'1px solid #91aaa7',
      background:'#24433f',color:'#fff8e9',cursor:'pointer',minWidth:'54px',maxWidth:'100%',overflowWrap:'anywhere'});
    Object.assign(input.style, {position:'absolute',inset:'0',width:'100%',height:'100%',minWidth:'48px',minHeight:'48px',margin:'0',opacity:'0',cursor:'pointer'});
    listen(input,'focus',()=>{wrap.style.outline='3px solid #f4cf7a';wrap.style.outlineOffset='2px';});
    listen(input,'blur',()=>{wrap.style.outline='';});
    return {wrap,input};
  }
  function action(key, value, run) {
    const {input} = control(actions,value,'button',key);
    input.dataset.timelineAction = key; listen(input,'click',run); return input;
  }
  function saveBest() {
    best = Math.max(best,round + 1);
    try {storage?.setItem(KEY,JSON.stringify({v:1,best}));} catch { /* Device storage is optional. */ }
    setUiText(bestLine,uiFormat(contentText(table,'labels.best',language()),{n:best}));
  }
  function readBest() {
    if (loaded) return; loaded = true;
    try {
      const saved = JSON.parse(storage?.getItem(KEY) ?? 'null');
      if (saved?.v === 1 && Number.isInteger(saved.best) && saved.best >= 0 && saved.best <= 3) best = saved.best;
    } catch { /* Malformed or denied storage never blocks play. */ }
  }
  function stopInterval() {
    if (interval !== null) (win.clearInterval ?? globalThis.clearInterval)(interval);
    interval = null;
  }
  function restoreTeacher() {
    if (!pointing) return;
    pointing.group.rotation.y = pointing.yaw; pointing = null;
  }
  function close() {
    panelEpoch++; suspended = false; reader = null;
    unlisten(); stopInterval(); restoreTeacher();
    root?.remove(); root = null; drag = null; selected = null;
    const focus = previousFocus; previousFocus = null;
    if (focus?.isConnected !== false) focus?.focus?.();
  }
  function tick() {
    if (getCell() !== CELL || locked()) {close();return;}
    if (pointing && now() >= pointing.until) {
      const id = pointing.viewId; restoreTeacher(); openReader(id); return;
    }
    if (suspended) {if (reader && !reader.parentNode) resume();return;}
    if (!root || stage !== 'play') return;
    const left = Math.max(0,Math.ceil((deadline - now()) / 1000));
    if (left !== seconds) {seconds = left;setUiText(timer,uiFormat(contentText(table,'labels.timer',language()),{s:left}));}
    if (left === 0) fail(true);
  }
  function startInterval() {
    stopInterval(); interval = (win.setInterval ?? globalThis.setInterval)(tick,100); interval?.unref?.();
  }
  function paintCards(focusIndex) {
    clear(list);
    order.forEach((id,index) => {
      const {wrap,input} = control(list,contentText(table,['cards',id],language()),'radio','card-' + index);
      wrap.dataset.timelineSlot = String(index); input.dataset.timelineCard = id;
      input.name = prefix + '-cards'; input.checked = selected === index;
      input.setAttribute('aria-describedby',prefix + '-slot-' + index);
      input.disabled = stage !== 'play'; input.style.touchAction = 'none';
      Object.assign(wrap.style,{justifyContent:'flex-start',gap:'10px',textAlign:'left',padding:'10px 12px',
        border:wrong.includes(index)?'3px solid #ffb5a7':selected===index?'3px solid #f4cf7a':'1px solid #91aaa7',
        background:wrong.includes(index)?'#57382f':selected===index?'#48503a':'#24433f'});
      const slot = textElement('small',wrap,uiFormat(contentText(table,'labels.slot',language()),{n:index + 1})); slot.id = prefix + '-slot-' + index;
      // "Vị trí n" sits on its own row above the text so the text column keeps the full card width.
      Object.assign(slot.style,{order:'-1',flex:'0 0 100%',fontSize:'12px',opacity:'1',color:'#e6dcc4'});
      Object.assign(wrap.style,{flexWrap:'wrap',rowGap:'2px',minHeight:'54px',padding:'8px 12px'});
      if (wrap.children[0]) Object.assign(wrap.children[0].style,{flex:'1 1 0',minWidth:'0'});
      if (stage === 'passed') {
        const year = cards.find(card=>card.id===id).year;
        const result = textElement('strong',wrap,uiFormat(contentText(table,'labels.result',language()),{year}));
        Object.assign(result.style,{whiteSpace:'nowrap',flexShrink:'0'});
      }
      listen(input,'click',()=>{
        if (stage !== 'play') return;
        if (selected === null) {selected = index;paintCards(index);}
        else {const from = selected;selected = null;swap(from,index);}
      });
      listen(input,'pointerdown',event=>{
        if (stage !== 'play' || event.button > 0) return;
        input.focus(); drag = {index,x:event.clientX,y:event.clientY,moved:false,pointerId:event.pointerId};
      });
    });
    if (focusIndex !== undefined) Array.from(list.children[focusIndex]?.children ?? []).find(node=>node.tagName==='INPUT')?.focus();
  }
  function swap(from,to) {
    if (stage !== 'play' || to < 0 || to >= order.length) return;
    [order[from],order[to]] = [order[to],order[from]]; paintCards(to);
  }
  function viewPoint() {
    const id = order[wrong[0] ?? 0], panel = panelFor(id,history,plaques.labels,language());
    const key = 'panel_' + String(panel).padStart(2,'0');
    return cellData()?.pointsOut?.find(point=>point.act==='view_exhibit' && point.o?.panel===key);
  }
  function showPanel() {
    const point = viewPoint(); if (!point) return;
    // Keep the failed round and its DOM while the existing reader owns focus.
    suspended = true; reader = null; drag = null; root.remove();
    const group = teacherRig()?.group;
    if (!group?.rotation || !group.position) {openReader(point.id);return;}
    pointing = {group,yaw:group.rotation.y,until:now() + 4000,viewId:point.id};
    group.rotation.y = Math.atan2(point.x - group.position.x,point.z - group.position.z);
    startInterval();
  }
  function resume() {
    if (disposed || getCell() !== CELL || locked()) {close();return;}
    suspended = false; reader = null; doc.body.append(root); startInterval();
    actions.children[0]?.querySelector('input')?.focus();
  }
  function openReader(id) {
    stopInterval(); const epoch = ++panelEpoch;
    if (disposed || getCell() !== CELL || locked()) {close();return;}
    let pending;
    try {pending = openPanel(id);} catch {resume();return;}
    Promise.resolve(pending).then(() => {
      if (disposed || epoch !== panelEpoch) return;
      reader = doc.querySelector?.('[data-nq-reader]');
      if (!reader) resume(); else startInterval();
    }, () => {if (!disposed && epoch === panelEpoch) resume();});
  }
  function paintActions() {
    clear(actions);
    if (stage === 'play') action('done',contentText(table,'labels.done',language()),submit);
    else if (stage === 'failed') {
      action('viewPanel',contentText(table,'labels.viewPanel',language()),showPanel);
      action('retry',contentText(table,'labels.retry',language()),deal);
    }
    else if (round + 1 < table.rounds.length) action('next',contentText(table,'labels.next',language()),()=>{round++;deal();});
    else action('retry',contentText(table,'labels.retry',language()),()=>{round = 0;deal();});
    action('close',contentText(table,'labels.close',language()),close);
  }
  function fail(timedOut) {
    if (stage !== 'play') return;
    const result = checkOrder(cards,order);
    wrong = result.wrong.length ? result.wrong : order.map((_,i)=>i);
    stage = 'failed'; selected = null; drag = null;
    setUiText(status,contentText(table,timedOut?'labels.timeout':'labels.wrong',language()));
    setUiText(review,contentText(table,'labels.review',language()));
    paintCards();paintActions();actions.children[0]?.querySelector('input')?.focus();
  }
  function submit() {
    if (stage !== 'play') return;
    if (now() >= deadline) {fail(true);return;}
    if (!checkOrder(cards,order).ok) {fail(false);return;}
    stage = 'passed'; selected = null; saveBest();
    setUiText(status,contentText(table,round + 1 === table.rounds.length?'labels.allDone':'labels.correct',language()));
    for (const card of cards) emit('exhibit_view',{id:card.id,cell:CELL});
    paintCards();paintActions();actions.children[0]?.querySelector('input')?.focus();
  }
  function deal() {
    cards = dealRound(pool,table.rounds[round],seededRng(vnDay(now()) + ':' + attempt++));
    order = cards.map(card=>card.id); stage = 'play';wrong = [];selected = null;drag = null;
    deadline = now() + table.seconds * 1000; seconds = -1;
    status.replaceChildren();review.replaceChildren();
    setUiText(progress,uiFormat(contentText(table,'labels.round',language()),{n:round + 1}));
    paintCards(0);paintActions();tick();
  }
  function keydown(event) {
    if (!root || suspended) return;
    if (event.key === 'Escape') {event.preventDefault();event.stopPropagation();close();return;}
    if (event.key === 'Tab') {
      const inputs = [...Array.from(list.children).flatMap(row=>Array.from(row.children)),...Array.from(actions.children).flatMap(row=>Array.from(row.children))]
        .filter(node=>node.tagName==='INPUT' && !node.disabled);
      const index = inputs.indexOf(doc.activeElement), next = (index + (event.shiftKey?-1:1) + inputs.length) % inputs.length;
      event.preventDefault();inputs[next]?.focus();return;
    }
    const id = doc.activeElement?.dataset?.timelineCard, index = order.indexOf(id);
    if (index >= 0 && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)) {
      event.preventDefault();event.stopPropagation();selected = null;
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') swap(index,index + (event.key==='ArrowUp'?-1:1));
    }
  }
  function open() {
    if (disposed || locked() || getCell() !== CELL) return false;
    close();readBest();previousFocus = doc.activeElement;round = 0;
    root = doc.createElement('section');root.className = 'u3-card';root.dataset.nqTimeline = '';
    root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby',prefix + '-title');
    Object.assign(root.style,{position:'fixed',zIndex:'1450',left:'50%',top:'50%',transform:'translate(-50%, -50%)',
      width:'min(600px, calc(100vw - 32px))',maxHeight:'calc(100dvh - 32px)',overflow:'hidden',display:'flex',flexDirection:'column',
      boxSizing:'border-box',padding:'18px',borderRadius:'18px',border:'1px solid #839e96',background:'#172e2b',color:'#fff8e9',font:'15px/1.4 var(--font-ui, sans-serif)',boxShadow:'0 16px 70px #0008'});
    const title = textElement('h2',root,contentText(table,'labels.title',language()));title.id = prefix + '-title';title.style.margin = '0 0 8px';title.style.fontSize = '22px';
    title.style.flexShrink = '0';
    const header = element('div',root);Object.assign(header.style,{display:'flex',justifyContent:'space-between',gap:'8px',fontWeight:'600',flexShrink:'0'});
    progress = element('span',header);timer = element('span',header);timer.setAttribute('aria-live','polite');timer.setAttribute('aria-atomic','true');
    const body = element('div',root);body.dataset.nqTimelineBody = '';
    Object.assign(body.style,{minHeight:'0',overflowY:'auto',overscrollBehavior:'contain',padding:'0 3px',marginTop:'8px'});
    const intro = textElement('p',body,contentText(table,'labels.intro',language()));intro.style.margin = '0 0 8px';
    const how = textElement('p',body,contentText(table,'labels.howTo',language()));how.id = prefix + '-how';Object.assign(how.style,{fontSize:'13px',margin:'0 0 10px',color:'#d5decf'});
    list = element('div',body);list.setAttribute('role','radiogroup');list.setAttribute('aria-labelledby',how.id);
    Object.assign(list.style,{display:'grid',gap:'8px',margin:'12px 0'});
    status = element('p',body);status.setAttribute('aria-live','polite');status.style.margin = '8px 0';
    review = element('p',body);review.style.margin = '8px 0';
    bestLine = textElement('small',body,uiFormat(contentText(table,'labels.best',language()),{n:best}));
    actions = element('div',root);actions.dataset.nqTimelineActions = '';
    Object.assign(actions.style,{display:'flex',flexWrap:'wrap',gap:'8px',paddingTop:'12px',position:'sticky',bottom:'0',flexShrink:'0',background:'#172e2b'});
    doc.body.append(root);
    listen(root,'pointerdown',event=>{
      if (event.target?.tagName === 'INPUT' && !event.target.disabled) return;
      event.preventDefault();
      const controls = [...root.querySelectorAll('input')].filter(node=>!node.disabled);
      if (!controls.includes(doc.activeElement)) controls[0]?.focus();
    });
    listen(doc,'keydown',keydown,true);
    listen(win,'pointermove',event=>{
      if (!drag || event.pointerId !== drag.pointerId) return;
      if (Math.hypot(event.clientX-drag.x,event.clientY-drag.y)>8) {drag.moved = true;event.preventDefault();}
    },{passive:false});
    listen(win,'pointerup',event=>{
      if (!drag || event.pointerId !== drag.pointerId) return;
      const moved = drag;drag = null;
      if (!moved.moved) return;
      // Repainting removes the source input and its click listener. A later tap
      // must remain available even when the drag generated no synthetic click.
      selected = null;
      const slot = doc.elementFromPoint?.(event.clientX,event.clientY)?.closest?.('[data-timeline-slot]');
      if (slot) swap(moved.index,Number(slot.dataset.timelineSlot));
    });
    listen(win,'pointercancel',()=>{drag = null;});
    deal();startInterval();return true;
  }
  function actionsFor({teacherId}) {
    if (disposed || teacherId !== 'nq_t02') return [];
    const disabled = locked();
    // talk.js deliberately consumes the raw vi/en pair through its existing L().
    return [{label:disabled?table.labels.locked:table.labels.button,disabled,run:open}];
  }
  function dispose() {if (disposed) return;disposed = true;close();}
  return Object.freeze({actionsFor,open,dispose});
}
