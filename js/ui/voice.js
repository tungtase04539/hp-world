import { t, onLangChange } from '../i18n.js';
import {noticeCenter} from './notice-center.js'; // NQHUD2
export function createVoiceUI(voice, { friends, nameOf, blockPeer = () => {}, reportPeer = () => {} }) {
  const root = document.createElement('section'); root.id = 'voicePhone'; root.setAttribute('aria-label', t('voiceTitle'));
  const toggle = document.createElement('button'); toggle.id = 'voiceToggle'; toggle.textContent = '☎'; toggle.title = t('voiceTitle');
  const panel = document.createElement('div'); panel.className = 'voicePanel'; panel.hidden = true; root.append(toggle,panel); document.body.append(root);
  const heading = document.createElement('h3'), note = document.createElement('p'), status = document.createElement('p'); status.setAttribute('role','status');
  const mic = document.createElement('button'), ptt = document.createElement('button'), accept = document.createElement('button'), end = document.createElement('button');
  const check = key => { const label = document.createElement('label'), box = document.createElement('input'), text = document.createElement('span'); box.type = 'checkbox'; label.append(box,text); return {label,box,text,key}; };
  const prox = check('voiceProximity'), auto = check('voiceAuto'), dnd = check('voiceDnd');
  const friendList = document.createElement('div'), peerList = document.createElement('div');
  panel.append(heading,note,status,mic,prox.label,auto.label,dnd.label,ptt,accept,end,friendList,peerList);
  let snapshot = voice.snapshot(), friendRows = [], lastPeers = '', lastSpeaking=null;
  // NQHUD2: incoming calls and errors use the notice lane; the full panel stays on demand.
  let incomingNotice=null,lastError='';
  function queueStatus(buttons=[],ms=6000,interrupt=false){
    const node=document.createElement('aside');node.className='u3-toast';node.dataset.nqVoiceNotice='';node.append(status.cloneNode(true));
    const queued=noticeCenter().enqueueNode(node,{ms,priority:interrupt?'activity':'info',source:'voice',interrupt}); // HUDFIX3: finite, modal-visible ringing.
    for(const original of buttons){const button=original.cloneNode(true);button.hidden=false;button.onclick=()=>{queued.dismiss();original.click();};node.append(button);}
    return queued;
  }
  const run = fn => () => Promise.resolve(fn()).catch(() => {});
  toggle.onclick = run(async () => { panel.hidden = !panel.hidden; if (!panel.hidden) { const r = await friends(); friendRows = r?.ok ? r.friends || [] : []; renderFriends(); } });
  toggle.dataset.coach='social.voice';mic.dataset.coach='social.mic';
  mic.onclick = run(async () => {if(snapshot.microphone){voice.disable();return;}if(await voice.enable())document.dispatchEvent(new CustomEvent('hp:coach-event',{detail:{event:'social:mic'}}));});
  prox.box.onchange = run(async () => { if (prox.box.checked && !await voice.enable()) prox.box.checked = false; voice.proximity(prox.box.checked); });
  auto.box.onchange = () => voice.automatic(auto.box.checked); dnd.box.onchange = () => voice.dnd(dnd.box.checked);
  accept.onclick = run(() => voice.answer()); end.onclick = () => voice.hangup();
  ptt.addEventListener('pointerdown', e => { e.preventDefault(); ptt.setPointerCapture(e.pointerId); voice.hold(true); });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) ptt.addEventListener(event, () => voice.hold(false));
  const keydown = e => { if (e.code !== 'KeyV' || e.repeat || /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName) || e.target?.isContentEditable) return; if (snapshot.microphone) { e.preventDefault(); voice.hold(true); } };
  const keyup = e => { if (e.code === 'KeyV') voice.hold(false); };
  window.addEventListener('keydown',keydown); window.addEventListener('keyup',keyup); window.addEventListener('blur',() => voice.focus(false)); window.addEventListener('focus',() => voice.focus(true)); document.addEventListener('visibilitychange',() => voice.focus(!document.hidden));
  function renderFriends() { friendList.replaceChildren(); for (const f of friendRows.filter(f => f.online)) { const row = document.createElement('div'), button = document.createElement('button'); row.append(document.createTextNode(String(f.displayName || '#' + f.fno))); button.textContent = t('voiceDial'); button.disabled = !snapshot.policy.calls; button.onclick = run(() => voice.call(f.fno)); row.append(button); friendList.append(row); } }
  function relabel() { heading.textContent=t('voiceTitle'); note.textContent=t('voiceNotice'); mic.textContent=t('voiceEnable'); ptt.textContent=t('voicePtt'); accept.textContent=t('voiceAccept'); end.textContent=t('voiceEnd'); for (const x of [prox,auto,dnd]) x.text.textContent=t(x.key); renderFriends(); lastPeers=''; update(snapshot); }
  function update(s) {
    if(lastSpeaking!==s.speaking){lastSpeaking=s.speaking;document.dispatchEvent(new CustomEvent('hp:hud-mic',{detail:s.speaking===true}));}
    snapshot=s; root.dataset.speaking=String(s.speaking); toggle.textContent=s.speaking?'🎙':'☎';
    status.textContent = s.policy.available === false ? t('voiceComingSoon') : s.call ? `${t('voiceState_'+s.call.action)} · ${nameOf(s.call.peer) || '#'+s.call.peer}` : s.error ? t('voiceError')+' '+s.error : s.policy.enabled ? t('voiceReady') : t('voiceRestricted');
    mic.textContent=t(s.microphone?'voiceDisable':'voiceEnable'); mic.disabled=!s.policy.enabled; ptt.disabled=!s.microphone; prox.box.disabled=!s.policy.proximity; auto.box.disabled=!s.microphone; prox.box.checked=s.proximity; auto.box.checked=s.automatic; dnd.box.checked=s.dnd;
    accept.hidden=s.call?.action!=='incoming'; end.hidden=!s.call;
    // NQHUD2: expiry/answer explicitly withdraws only the matching invitation.
    const incoming=s.call?.action==='incoming'?s.call.callId:null;
    if(incomingNotice&&incomingNotice.id!==incoming){incomingNotice.queued.dismiss();incomingNotice=null;}
    if(incoming&&!incomingNotice)incomingNotice={id:incoming,queued:queueStatus([accept,end],20000,true)};
    if(s.error&&s.error!==lastError)queueStatus();lastError=s.error||'';
    const signature=JSON.stringify(s.peers); if (signature===lastPeers) return; lastPeers=signature; peerList.replaceChildren();
    for (const peer of s.peers) {
      const row=document.createElement('div'), label=document.createElement('span'), volume=document.createElement('input'), mute=document.createElement('button'), block=document.createElement('button'), report=document.createElement('button');
      label.textContent=(peer.talking?'🎙 ':'')+peer.name; volume.type='range'; volume.min='0'; volume.max='1'; volume.step='.05'; volume.value=String(peer.volume); volume.setAttribute('aria-label',t('voiceVolume')+' '+peer.name); volume.oninput=()=>voice.volume(peer.id,volume.value);
      mute.textContent=t('voiceMute'); mute.onclick=()=>voice.volume(peer.id,peer.volume?0:1); block.textContent=t('voiceBlock'); block.onclick=()=>{ voice.block(peer.id); blockPeer(peer.id); }; report.textContent=t('voiceReport'); report.onclick=()=>reportPeer(peer.id); row.append(label,volume,mute,block,report); peerList.append(row);
    }
  }
  onLangChange(relabel); relabel();
  return { update };
}
