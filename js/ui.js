import { t, tx, lang, setLang } from './i18n.js';
import * as audio from './audio.js';
import { emit } from './gamehooks.js';
import { cdeImage } from './ui/cde_art.js';
import { everydayTalk } from './npc_talk_runtime.js';
import {icon} from './ui3/icon.js';

// Legacy producers may still supply emoji. Chrome UI always uses the sprite.
export const hudText=value=>String(value??'').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'').trim();

const noticeQueues=new Map();
function enqueueNotice(id,msg,ms,priority,presentation={}){
  let queue=noticeQueues.get(id);
  const el=document.getElementById(id);if(!el)return;
  if(!queue){
    queue={items:[],timer:null,began:0};noticeQueues.set(id,queue);
    const resume=()=>{
      clearTimeout(queue.timer);queue.timer=null;
      const item=queue.items[0];if(!item)return;
      if(queue.began){item.remaining=Math.max(1,item.remaining-(performance.now()-queue.began));queue.began=0;}
      if(el.classList.contains('hud-hint-muted'))return;
      queue.began=performance.now();queue.timer=setTimeout(()=>{queue.items.shift();queue.began=0;paint();},item.remaining);
    };
    const paint=()=>{
      const item=queue.items[0];if(!item){el.classList.add('hidden');return;}
      const badge=document.createElement('span');badge.className='u3-notice-icon';badge.append(icon(item.priority===100?'warning':item.presentation.icon||'check-circle',{size:20}));
      const copy=document.createElement('span');copy.className='u3-notice-copy';const title=document.createElement('strong');title.textContent=hudText(item.presentation.title||item.msg);copy.append(title);
      if(item.presentation.detail){const detail=document.createElement('span');detail.textContent=' · '+hudText(item.presentation.detail);copy.append(detail);}
      el.setAttribute('role',item.priority===100?'alert':'status');el.replaceChildren(badge,copy);
      if(item.presentation.reward){const reward=document.createElement('span');reward.className='u3-notice-reward';reward.textContent=hudText(item.presentation.reward);el.append(reward);}
      el.dataset.hudPriority=String(item.priority);el.classList.remove('hidden');resume();
    };
    queue.paint=paint;queue.resume=resume;
    new MutationObserver(resume).observe(el,{attributes:true,attributeFilter:['class']});
  }
  const item={msg,remaining:ms,priority,presentation};
  // Bounded FIFO within a priority; a safety notice preempts and preserves the
  // remaining display time of an ordinary notice.
  if(queue.items[0]?.priority<priority){
    if(queue.began)queue.items[0].remaining=Math.max(1,queue.items[0].remaining-(performance.now()-queue.began));
    queue.began=0;clearTimeout(queue.timer);queue.items.unshift(item);queue.paint();
  }else {if(queue.items.length>=8)queue.items.splice(1,1);queue.items.push(item);if(queue.items.length===1)queue.paint();}
}

export function toast(msg, ms = 2600, {priority,...presentation} = {}) {
  document.dispatchEvent(new Event('hp:hud-wake'));
  const safety=priority==='safety'||/⚠|🚧|khôi phục|ranh giới|interrupted|edge of the map|cập bến|reach a pier/i.test(msg);
  enqueueNotice('toast',msg,ms,safety?100:20,presentation);
}

export function banner(msg, ms = 3400) { return notice(msg, ms); }

export function notice(msg, ms = 3400) {
  document.dispatchEvent(new Event('hp:hud-wake'));
  enqueueNotice('banner',msg,ms,20);
}

export function setPrompt(html) {
  const el = document.getElementById('prompt');
  if (!html) { el.classList.add('hidden'); return; }
  const clean=hudText(html);if(el.innerHTML!==clean)el.innerHTML = clean;
  el.classList.remove('hidden');
}

// ---------- Hội thoại ----------
const dlg = {
  npc: null, idx: 0, onEnd: null, lines: [],
  get open() { return !document.getElementById('dialogue').classList.contains('hidden'); },
};
export function isDialogueOpen() { return dlg.open; }

export function closeDialogue(completed = false) {
  const npc = dlg.npc, end = dlg.onEnd;
  document.getElementById('dialogue').classList.add('hidden');
  document.body.classList.remove('u3-dialogue-open');
  audio.setDucking(false, 'dialogue');
  audio.stopSpeech();
  dlg.npc = null; dlg.onEnd = null; dlg.lines = []; dlg.idx = 0;
  dlg.focus?.focus?.();dlg.focus=null;
  if (completed && npc && end) end(npc);
}

export function startDialogue(npc, onEnd) {
  dlg.focus=document.activeElement;
  audio.setDucking(true,'dialogue');
  dlg.npc = npc; dlg.idx = 0; dlg.onEnd = onEnd || null;
  dlg.lines = [everydayTalk(npc.data.talkRole ?? npc.data.id, npc.data.id, { sameCohort:npc.data.sameCohort === true }), ...npc.data.lines];
  showLine();
  document.getElementById('dialogue').classList.remove('hidden');
  document.body.classList.add('u3-dialogue-open');
  document.getElementById('dlgContinue')?.focus({preventScroll:true});
  audio.sfx('talk');
}
function showLine() {
  document.querySelector('#dialogue > .cde-art')?.remove();
  document.querySelector('#dialogue > .u3-dialogue-avatar')?.remove();
  const portrait = cdeImage('portrait', dlg.npc.data.id);
  if (portrait) document.getElementById('dialogue').prepend(portrait);
  else {const initial=document.createElement('span');initial.className='u3-dialogue-avatar';initial.setAttribute('aria-hidden','true');initial.textContent=tx(dlg.npc.data.name).trim().slice(0,1);document.getElementById('dialogue').prepend(initial);}
  document.getElementById('dlgName').textContent = tx(dlg.npc.data.name);
  document.getElementById('dlgText').textContent = hudText(tx(dlg.lines[dlg.idx]));
  const count=document.getElementById('dlgProgress');if(count)count.textContent=`${dlg.idx+1}/${dlg.lines.length}`;
  if(count){const dots=document.createElement('span');dots.className='dlg-progress-dots';dots.setAttribute('aria-hidden','true');for(let i=0;i<dlg.lines.length;i++){const dot=document.createElement('i');dot.className=i===dlg.idx?'is-current':i<dlg.idx?'is-done':'';dots.append(dot);}count.append(dots);}
  const caption=document.getElementById('dlgCaptionText');if(caption)caption.textContent=lang==='en'?'Subtitled dialogue · ':'Lời thoại có phụ đề · ';
  const last=dlg.idx===dlg.lines.length-1;
  const next=document.getElementById('dlgContinueLabel');if(next)next.textContent=lang==='en'?(last?'Finish conversation':'Continue'):(last?'Cảm ơn ạ':'Tiếp câu chuyện');
  const leave=document.getElementById('dlgLeaveLabel');if(leave)leave.textContent=lang==='en'?'See you later':'Hẹn gặp lại';
  const hint=document.getElementById('dlgHint');if(hint)hint.innerHTML=lang==='en'?'<span><kbd>1–2</kbd> Choose</span><span><kbd>Esc</kbd> Leave</span><span class="u3-dialogue-next"><kbd>Space</kbd> Continue</span>':'<span><kbd>1–2</kbd> Chọn</span><span><kbd>Esc</kbd> Bỏ qua</span><span class="u3-dialogue-next"><kbd>Space</kbd> Tiếp</span>';
  if(count)count.setAttribute('aria-label',(lang==='en'?'Subtitled dialogue · ':'Lời thoại có phụ đề · ')+count.textContent);
  const line = dlg.lines[dlg.idx];
  if (line.clip) {
    const detail = { clip: line.clip, text: { vi: line.vi, en: line.en }, situation: 'dialogue', priority: 3, npcId: dlg.npc.data.id, ambient: false, line: dlg.idx - 1, position: { x: dlg.npc.data.x, y: dlg.npc.rig.group.position.y + 1.5, z: dlg.npc.data.z } };
    emit('npcVoice', detail); window.dispatchEvent(new CustomEvent('hp:npc4-speech', { detail }));
  }
}
export function advanceDialogue() {
  if (!dlg.open) return;
  dlg.idx++;
  if (dlg.idx >= dlg.lines.length) {
    closeDialogue(true);
  } else {
    showLine();
    audio.sfx('talk');
  }
}

// ---------- Bảng thông tin địa danh ----------
let infoFocus;
function closeInfo(){document.getElementById('infoPanel').classList.add('hidden');infoFocus?.focus?.();infoFocus=null;}
export function showInfo(lm) {
  infoFocus=document.activeElement;
  document.getElementById('infoTitle').textContent = tx(lm.name);
  document.getElementById('infoText').textContent = tx(lm.text);
  document.getElementById('infoFact').textContent = hudText(tx(lm.fact));
  document.getElementById('infoPanel').classList.remove('hidden');
  document.getElementById('infoClose').focus({preventScroll:true});
  audio.sfx('click');
}
export function isInfoOpen() { return !document.getElementById('infoPanel').classList.contains('hidden'); }

export function isHelpOpen() { return !document.getElementById('helpModal').classList.contains('hidden'); }

// MP-2 C1: bảng đăng ký thêm (menu người chơi trong chat, hộp báo cáo, thông báo máy chủ…).
// m = { isOpen() → bool, close() → void, blocking: bool }. blocking = khoá điều khiển nhân vật như các bảng cũ;
// không blocking (ô chat) thì chỉ được Esc đóng. Đăng ký sau = nằm trên (đóng trước).
const _extra = [];
export function registerModal(m) { _extra.push(m); return () => { const i = _extra.indexOf(m); if (i >= 0) _extra.splice(i, 1); }; }

export function isAnyModalOpen() {
  return dlg.open || isInfoOpen()
    || !document.getElementById('minigame').classList.contains('hidden')
    || isHelpOpen()
    || _extra.some((m) => m.blocking && m.isOpen());
}

// Esc (và E với bảng Hướng dẫn/thông tin): đóng bảng trên cùng. Trả true nếu đã đóng thứ gì.
// Thứ tự = thứ tự chồng z-index trong CSS: bảng MP-2 đăng ký (45) > Hướng dẫn / thông tin / trò nấu ăn (40) > hội thoại (25).
export function closeTopModal() {
  for (let i = _extra.length - 1; i >= 0; i--) { const m = _extra[i]; if (m.isOpen()) { m.close(); return true; } }
  if (isHelpOpen()) { document.getElementById('helpModal').classList.add('hidden'); return true; }
  if (isInfoOpen()) { closeInfo(); return true; }
  if (!document.getElementById('minigame').classList.contains('hidden')) { document.getElementById('mgClose').click(); return true; }
  if (dlg.open) {   // Esc = bỏ qua phần còn lại của hội thoại (KHÔNG chạy onEnd — không tự mở trò nấu ăn)
    closeDialogue();
    return true;
  }
  return false;
}

export function setClock(str) {
  const clock=document.getElementById('clock');
  const value=document.body.dataset.hudLayout ? str.replace(/^[^0-9]*/, '') : str;
  if(clock.textContent!==value)clock.textContent=value;
}

// ---------- Khởi tạo nút bấm ----------
export function initUI() {
  const footer=document.querySelector('#dialogue footer');
  if(footer){const caption=document.createElement('span');caption.className='u3-dialogue-caption';const label=document.createElement('span');label.id='dlgCaptionText';caption.append(icon('speaker',{size:16}),label,document.getElementById('dlgProgress'));footer.prepend(caption);}
  const info=document.getElementById('infoPanel');info.setAttribute('role','dialog');info.setAttribute('aria-labelledby','infoTitle');
  document.getElementById('dlgName').setAttribute('role','heading');document.getElementById('dlgName').setAttribute('aria-level','2');
  const infoClose=document.getElementById('infoClose');infoClose.replaceChildren(icon('close'));infoClose.ariaLabel=lang==='en'?'Close landmark information':'Đóng thông tin địa danh';
  document.getElementById('btnSound').setAttribute('aria-pressed',String(audio.isMuted()));
  document.getElementById('infoClose').addEventListener('click', closeInfo);
  document.getElementById('helpClose').addEventListener('click', () =>
    document.getElementById('helpModal').classList.add('hidden'));
  document.getElementById('btnHelp').addEventListener('click', (e) => {
    e.currentTarget.blur();   // giữ focus khỏi nút: phím E/Enter/Space sau đó không "bấm lại" nút Hướng dẫn
    if (isHelpOpen()) { document.getElementById('helpModal').classList.add('hidden'); return; }
    document.getElementById('helpBody').innerHTML = t('helpBody');
    document.getElementById('helpModal').classList.remove('hidden');
    audio.sfx('click');
  });
  document.getElementById('btnSound').addEventListener('click', (e) => {
    const m = !audio.isMuted();
    audio.setMuted(m);
    e.currentTarget.replaceChildren(icon(m?'mic-off':'speaker'));
    e.currentTarget.setAttribute('aria-pressed',String(m));
  });
  document.getElementById('btnLang').addEventListener('click', (e) => {
    const next = lang === 'vi' ? 'en' : 'vi';
    setLang(next);
    e.currentTarget.replaceChildren(icon('theme-auto'));e.currentTarget.ariaLabel=next==='vi'?'Ngôn ngữ: Tiếng Việt':'Language: English';
    audio.sfx('click');
  });
  // Only the subtitle itself advances; footer and portrait never submit a choice.
  document.getElementById('dlgText').addEventListener('click', advanceDialogue);
  document.getElementById('dlgContinue')?.addEventListener('click',e=>{e.stopPropagation();advanceDialogue();});
  document.getElementById('dlgLeave')?.addEventListener('click',e=>{e.stopPropagation();closeDialogue();});
  document.addEventListener('keydown',e=>{
    if(!dlg.open||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('input,textarea,select,[contenteditable=true]')||document.querySelector('dialog[open]'))return;
    // Space on a focused choice retains the native button action (including Leave).
    if((e.code==='Space'||e.code==='Enter')&&e.target.closest?.('#dialogue button')){e.stopPropagation();return;}
    if(['Space','Digit1','Digit2'].includes(e.code)){e.preventDefault();e.stopImmediatePropagation();if(e.code==='Digit2')closeDialogue();else advanceDialogue();}
  },true);
  // chọn ngôn ngữ ở màn hình chờ
  document.querySelectorAll('.langPick').forEach((b) => {
    b.addEventListener('click', () => {
      setLang(b.dataset.lang);
      document.getElementById('btnLang').replaceChildren(icon('theme-auto'));
      document.querySelectorAll('.langPick').forEach((x) => x.classList.toggle('active', x === b));
    });
  });
  document.querySelector('.langPick[data-lang="vi"]').classList.add('active');

  // Gợi ý xoay ngang trên điện thoại (màn hình dọc)
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  let rotateDismissed = false;
  function checkOrientation() {
    const el = document.getElementById('rotateHint');
    const portrait = window.innerHeight > window.innerWidth;
    if (isTouch && portrait && !rotateDismissed) el.classList.remove('hidden');
    else el.classList.add('hidden');
  }
  document.getElementById('rotateDismiss').addEventListener('click', () => {
    rotateDismissed = true;
    document.getElementById('rotateHint').classList.add('hidden');
  });
  window.addEventListener('resize', checkOrientation);
  window.addEventListener('orientationchange', checkOrientation);
  checkOrientation();
}
