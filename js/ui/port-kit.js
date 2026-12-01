/** Standalone D12a primitives. No game state, network or account mutations. */
import {icon as ui3Icon} from '../ui3/icon.js';
import {noticeCenter} from './notice-center.js'; // NQHUD2
export function icon(name, label) {
  const svg = ui3Icon(name, {label});
  svg.classList.add('pc-icon'); return svg;
}
export function toast(root, message, {error = false, duration = 6000} = {}) {
  const item = document.createElement('div'); item.className = 'pc-toast';
  item.setAttribute('role', error ? 'alert' : 'status');
  item.append(icon(error ? 'warning' : 'check'));
  const text = document.createElement('span'); text.textContent = message; item.append(text);
  const close = document.createElement('button'); close.className = 'pc-btn icon'; close.setAttribute('aria-label', 'Đóng thông báo'); close.append(icon('close')); item.append(close);
  // HUDFIX3: the local error stays dismissible; its shared copy cannot hold safety up.
  let local=null,shared=item;
  const containedDialog=root.querySelector('dialog[open]'),localRoot=containedDialog||root; // HUDFIX3: platform passes the wrapper containing its modal.
  const localOwner=containedDialog||root.closest?.('dialog[open],#phone:not([hidden]),[role="dialog"],[aria-modal="true"]'); // HUDFIX3: feedback stays with its open owner.
  if(error||localOwner){
    local=localRoot.querySelector('.pc-toasts');
    if(!local){local=document.createElement('div');local.className='pc-toasts';localRoot.append(local);}
    local.append(item);
    if(!error){
      let remaining=duration,started=performance.now(),timer=null;
      const dismiss=()=>{clearTimeout(timer);timer=null;item.remove();};
      const resume=()=>{if(timer===null&&remaining>0&&Number.isFinite(remaining)){started=performance.now();timer=setTimeout(dismiss,remaining);}};
      const pause=()=>{if(timer!==null){clearTimeout(timer);timer=null;remaining=Math.max(1,remaining-(performance.now()-started));}};
      close.onclick=dismiss;item.onmouseenter=item.onfocusin=pause;item.onmouseleave=item.onfocusout=resume;resume();return dismiss;
    }
    shared=item.cloneNode(true);
  }
  const queued=noticeCenter().enqueueNode(shared,{ms:error?9000:duration<=0?Infinity:duration,priority:error?'activity':'info',source:'port-kit'});
  const dismiss=()=>{queued.dismiss();if(local)item.remove();};
  close.onclick=dismiss;if(shared!==item)shared.querySelector('button').onclick=dismiss;
  if(!error){item.onmouseenter=item.onfocusin=()=>queued.pause(true);item.onmouseleave=item.onfocusout=()=>queued.pause(false);}
  return dismiss;
}
export function openDialog(dialog, trigger = document.activeElement) {
  if (dialog.open) return;
  dialog.addEventListener('close', () => trigger?.isConnected && trigger.focus(), {once:true});
  dialog.showModal();
}
export function setLargeText(enabled, root = document.documentElement) {
  root.dataset.pcText = enabled ? 'large' : 'normal';
  // D11 adapter calls this function with its own persisted setting; kit does not own that storage.
}
export function setupTabs(root) {
  const tabs = [...root.querySelectorAll('[role=tab]')];
  const select = (tab, focus = false) => tabs.forEach(t => {
    const active = t === tab; t.setAttribute('aria-selected', String(active)); t.tabIndex = active ? 0 : -1;
    const panel = root.ownerDocument.getElementById(t.getAttribute('aria-controls')); if (panel) panel.hidden = !active;
    if (active && focus) t.focus();
  });
  const handlers = tabs.map((tab, i) => {
    const click = () => select(tab);
    const key = e => { const next = {ArrowRight:(i+1)%tabs.length, ArrowLeft:(i+tabs.length-1)%tabs.length, Home:0, End:tabs.length-1}[e.key]; if (next !== undefined) {e.preventDefault(); select(tabs[next],true);} };
    tab.addEventListener('click',click); tab.addEventListener('keydown',key); return () => {tab.removeEventListener('click',click);tab.removeEventListener('keydown',key);};
  });
  if (tabs.length) select(tabs.find(t=>t.getAttribute('aria-selected')==='true') || tabs[0]);
  return () => handlers.forEach(off=>off());
}
export function setupRadial(root, onSelect) {
  const buttons = [...root.querySelectorAll('button')];
  const handlers = buttons.map((b,i) => {
    const angle = -Math.PI/2 + i*2*Math.PI/buttons.length;
    b.style.setProperty('--x',Math.round(Math.cos(angle)*100)); b.style.setProperty('--y',Math.round(Math.sin(angle)*100));
    const click = () => onSelect(b.dataset.value);
    const key = e => { if (['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','Home','End'].includes(e.key)) {e.preventDefault(); const n=e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(['ArrowLeft','ArrowUp'].includes(e.key)?buttons.length-1:1))%buttons.length; buttons[n].focus();} };
    b.addEventListener('click',click); b.addEventListener('keydown',key); return ()=>{b.removeEventListener('click',click);b.removeEventListener('keydown',key);};
  }); return ()=>handlers.forEach(off=>off());
}
