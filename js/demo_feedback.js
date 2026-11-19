import { on } from './gamehooks.js';
import { lang } from './i18n.js';
import { wireVoiceEvidence } from './demo_voice_evidence.js';
import { cleanDiagnostic,diagnosticState,recordDiagnostic } from './demo_diagnostics.js';
import { nqEnabled } from './nq/flag.js';
import { playDataDecision, playDataState, readPlayData, writePlayData } from './play_data.js';

// Activity roots only: the campus controls, clock and flower counters persist
// while idle. Several dialogs are removed on close; photo roots use hidden.
const NQ_ACTIVITY_UI = '[data-nq-classphoto], .nq-classphoto-preview, .nqBoardOverlay, .nqDialogClose, '
  + '[data-nq-teacher-id], .nqDrum, [data-nq-timeline], [aria-labelledby="nq-role-title"], '
  + '[data-nq-reader], [data-nq-keepsake], [data-nq-classroom], .nq-id-overlay, '
  + '[data-nq-vase="flying"], [data-nq-vase="toast"], [data-nq-vase="caption"], [data-nq-vase="confetti"]';
function nqActivityOpen() {
  return [...document.querySelectorAll(NQ_ACTIVITY_UI)].some(node=>{
    for(let parent=node;parent;parent=parent.parentElement)if(parent.hidden||parent.style?.display==='none')return false;
    return true;
  });
}

const copy = (vi, en) => lang === 'en' ? en : vi;
const DAY = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0,10);
export function redactDiagnostic(v) {
  return cleanDiagnostic(v);
}
export function safeFeedbackDiagnostics(logs, lastError) {
  const sensitive=/(?:chat|voice|mic|\bdm\b|recovery|token|password|secret|bearer)/i;
  return {logs:logs.filter(v=>!sensitive.test(v)).slice(-50).map(redactDiagnostic),
    lastError:sensitive.test(lastError)?'':redactDiagnostic(lastError)};
}
export function createEventQueue() {
  let enabled = false, events = []; const start=performance.now();
  return {
    set(on) { enabled = on === true; if (!enabled) events = []; },
    push(e) { if (enabled) { events.push({...e,t:(performance.now()-start)/1000}); if (events.length > 120) events.shift(); } },
    take() { return enabled ? events.splice(0,30) : []; },
    get enabled() { return enabled; },
  };
}

// The feedback endpoint has no idempotency key. Keep one request in flight and
// require an explicit choice before repeating a request with an unknown outcome.
export function createFeedbackSubmit({ request, capture, online }) {
  let sending = false, uncertain = false;
  return {
    get sending() { return sending; },
    get uncertain() { return uncertain; },
    async submit(draft, allowRepeat = false) {
      if (sending) return { state: 'busy' };
      if (uncertain && !allowRepeat) return { state: 'uncertain' };
      if (!online()) return { state: 'offline' };
      const description = draft.description.trim();
      const steps = draft.steps.trim();
      if (!description || !['bug', 'idea', 'other'].includes(draft.kind)) return { state: 'invalid' };
      const combined = steps ? `${description}\n\n${lang === 'en' ? 'Steps to reproduce' : 'Bước tái hiện'}:\n${steps}` : description;
      if (combined.length > 2000) return { state: 'too_long' };
      sending = true;
      try {
        let screenshot = null;
        if (draft.withImage) {
          try { screenshot = await capture(); } catch { return { state: 'image_failed' }; }
          if (!screenshot) return { state: 'image_failed' };
        }
        if (!online()) return { state: 'offline' };
        let result;
        try { result = await request({kind:draft.kind,description:combined,screenshot,diagnostics:draft.diagnostics()}); }
        catch { uncertain = true; return { state: 'uncertain' }; }
        if (result?.ok && result.id != null) { uncertain = false; return { state: 'sent', id:result.id }; }
        const error = String(result?.error || 'network');
        if (result?.ok || !['bad_request','unauthorized','account_inactive','rate_limited','image_too_large','image_invalid','image_type','consent_required'].includes(error)) {
          uncertain = true;
          return { state:'uncertain', error };
        }
        uncertain = false;
        return { state:'rejected', error };
      } finally { sending = false; }
    },
  };
}

export function initDemoFeedback(ctx) {
  if (ctx.solo || !ctx.net) return null;
  const releaseKeys=ctx.releaseKeys ?? (()=>{});
  const net = ctx.net, queue = createEventQueue(), logs = diagnosticState.logs;
  const search=location.search;
  const nqOn=nqEnabled(search);
  let nqClock=null,nqInSite=null,nqLoading=nqOn;
  const nqReady=nqOn?Promise.all([
    import('./nq/site.js'),import('./nq/shared/ceremony.js'),import('../content/nq/ceremony.json',{with:{type:'json'}})
  ]).then(([site,ceremony,{default:table}])=>{
    nqInSite=site.inSite;
    nqClock=ceremony.createCeremonyClock({table:ceremony.parseCeremonyTable(table),overrides:ceremony.parseCeremonyOverrides(search,{flagOn:true})});
  }).catch(()=>{}).finally(()=>{nqLoading=false;}):Promise.resolve();
  const sessionId = crypto.randomUUID();
  let ready = false, surveyShown = false, consentEpoch=0;
  // PLAYDATA1: the player's last choice in the data dialog during this session (true / false), null before any.
  let playChoice=null;
  let version = 'dot3q-D2-local';
  const call = (path, method, body) => net?.demo?.(path,method,body) ?? Promise.resolve({ ok: false, error: 'offline' });
  const draft = {kind:'bug',description:'',steps:'',withImage:true};
  const submitter = createFeedbackSubmit({request:body=>call('feedback','POST',body),capture,online:()=>net?.online===true});
  let feedbackMessage='';
  const record = recordDiagnostic;
  // Keep diagnostic codes only: never copy player chat or arbitrary console objects.
  record('demo_ui_ready');
  const el = (tag, text, parent) => { const n = document.createElement(tag); if (text) n.textContent = text; parent?.appendChild(n); return n; };
  const button = (parent,text,fn) => { const n = el('button',text,parent); n.type = 'button'; n.classList.add('pc-btn'); n.onclick = fn; return n; };
  const launcher = button(document.getElementById('topRight') || document.body,copy('Góp ý / Báo lỗi','Feedback / Report bug'),() => open());
  launcher.id = 'demoFeedbackButton';
  const panel = el('dialog',null,document.body); panel.id = 'demoFeedbackDialog';panel.classList.add('pc-dialog','pc-kit');
  const voiceNotice=el('div'); wireVoiceEvidence(ctx,voiceNotice);
  const status = () => { const n=el('p','',panel); n.setAttribute('role','status'); n.setAttribute('aria-live','polite'); return n; };
  const input = (title, tag = 'input') => {
    const label = el('label',title,panel), n = el(tag,null,label);
    label.classList.add('pc-field');n.classList.add('pc-input');
    if (tag === 'textarea') n.maxLength = 2000;
    return n;
  };
  function open() {
    ctx.resident?.signal('feedback:open');
    releaseKeys();
    if (panel.open) panel.close(); panel.replaceChildren();
    const title=el('h2',copy('Góp ý Phố Cảng','Phố Cảng feedback'),panel);
    title.id='demoFeedbackTitle';panel.setAttribute('aria-labelledby',title.id);
    button(panel,copy('Đóng','Close'),() => panel.close());
    const kind = input(copy('Loại','Category'),'select');
    for (const [value,vi,en] of [['bug','Lỗi','Bug'],['idea','Ý tưởng','Idea'],['other','Khác','Other']]) { const o=el('option',copy(vi,en),kind); o.value=value; }
    kind.value=draft.kind;kind.onchange=()=>{draft.kind=kind.value;};
    const description = input(copy('Mô tả','Description'),'textarea');
    description.id='feedbackDescription';
    description.value=draft.description;description.oninput=()=>{draft.description=description.value;};
    const steps = input(copy('Bước tái hiện (nếu có)','Steps to reproduce (if any)'),'textarea');
    steps.id='feedbackSteps';
    steps.value=draft.steps;steps.oninput=()=>{draft.steps=steps.value;};
    const imageLabel=el('label','',panel), imageCheck=el('input',null,imageLabel);
    imageLabel.classList.add('pc-switch');
    imageCheck.type='checkbox';imageCheck.checked=draft.withImage;
    imageLabel.append(document.createTextNode(copy(' Kèm ảnh màn hình game',' Include game screenshot')));
    imageCheck.onchange=()=>{draft.withImage=imageCheck.checked;};
    el('p',copy('Khi gửi: kèm vị trí/hướng nhìn, phiên bản, TIER/GPU, tối đa 50 mã chẩn đoán và lỗi JS gần nhất; ảnh chỉ khi chọn. Không nhập chat, mật khẩu, mã khôi phục hay thông tin nhạy cảm. Giữ 30 ngày.','On send: includes pose, version, TIER/GPU, up to 50 diagnostic codes and latest JS error; image only if selected. Do not enter chat, passwords, recovery codes or sensitive details. Kept 30 days.'),panel);
    const note = status();note.id='feedbackSendStatus';
    note.textContent=feedbackMessage || (submitter.uncertain?copy('Kết quả lần gửi trước chưa rõ. Gửi lại có thể tạo bản trùng.','Previous result is unknown. Sending again may create a duplicate.'):'');
    const send = button(panel,submitter.uncertain?copy('Gửi lại (có thể trùng)','Send again (may duplicate)'):copy('Gửi góp ý','Send feedback'),async () => {
      if (submitter.sending) return;
      const allowRepeat=submitter.uncertain;
      draft.kind=kind.value;draft.description=description.value;draft.steps=steps.value;draft.withImage=imageCheck.checked;
      const submittedText=draft.description, submittedSteps=draft.steps;
      send.disabled = true;
      feedbackMessage=copy('Đang gửi…','Sending…');note.textContent=feedbackMessage;
      try {
        const r=await submitter.submit({...draft,diagnostics:()=>{
          const p=ctx.pState.pos;
          return {version,tier:ctx.tier,gpu:redactDiagnostic(window.__hp?.gpu ?? ''),
            ...safeFeedbackDiagnostics(logs,diagnosticState.lastError),position:{x:p.x,y:p.y,z:p.z,yaw:ctx.cam.yaw}};
        }},allowRepeat);
        const messages={
          sent:copy('Đã gửi. Cảm ơn bạn!','Sent. Thank you!'),
          busy:copy('Đang gửi, vui lòng chờ.','Sending, please wait.'),
          offline:copy('Chưa kết nối. Bản nháp còn trong phiên này; hãy bấm Gửi khi online.','Offline. Draft stays in this session; press Send when online.'),
          invalid:copy('Vui lòng nhập mô tả.','Please enter a description.'),
          too_long:copy('Mô tả và bước tái hiện tối đa 2.000 ký tự.','Description and steps must fit within 2,000 characters.'),
          image_failed:copy('Không chụp được ảnh. Thử lại hoặc bỏ chọn ảnh rồi bấm Gửi; nội dung vẫn còn.','Could not capture the image. Retry or uncheck image and send; your text is kept.'),
          uncertain:copy('Kết quả chưa rõ. Máy chủ có thể đã nhận. Chỉ bấm Gửi lại nếu bạn chấp nhận có thể trùng.','Result unknown. The server may have received it. Send again only if you accept a possible duplicate.'),
        };
        const errors={bad_request:copy('Nội dung không hợp lệ; kiểm tra độ dài và ảnh.','Invalid content; check length and image.'),unauthorized:copy('Phiên đăng nhập đã hết hạn. Đăng nhập lại rồi gửi.','Session expired. Sign in again before sending.'),account_inactive:copy('Tài khoản không hoạt động.','Account is inactive.'),rate_limited:copy('Gửi quá nhanh. Đợi một lúc rồi thử lại.','Too many requests. Wait and retry.'),image_too_large:copy('Ảnh quá lớn. Bỏ chọn ảnh hoặc thử lại.','Image too large. Uncheck image or retry.'),image_invalid:copy('Ảnh không hợp lệ. Bỏ chọn ảnh hoặc thử lại.','Image invalid. Uncheck image or retry.'),image_type:copy('Định dạng ảnh không được hỗ trợ.','Unsupported image format.')};
        feedbackMessage=r.state==='rejected'?(errors[r.error]||copy('Chưa gửi được. Thử lại sau.','Could not send. Retry later.')):(messages[r.state]||messages.uncertain);
        const liveNote=document.getElementById('feedbackSendStatus');if(liveNote)liveNote.textContent=feedbackMessage;
        send.textContent=submitter.uncertain?copy('Gửi lại (có thể trùng)','Send again (may duplicate)'):copy('Gửi góp ý','Send feedback');
        if(r.state==='sent'){
          if(draft.description===submittedText){
            draft.description='';
            const active=document.getElementById('feedbackDescription');if(active?.value===submittedText)active.value='';
          }
          if(draft.steps===submittedSteps){
            draft.steps='';
            const active=document.getElementById('feedbackSteps');if(active?.value===submittedSteps)active.value='';
          }
        }
      } finally {
        const liveSend=document.getElementById('feedbackSendButton');
        if(liveSend){liveSend.disabled=false;liveSend.textContent=submitter.uncertain?copy('Gửi lại (có thể trùng)','Send again (may duplicate)'):copy('Gửi góp ý','Send feedback');}
      }
    });
    send.id='feedbackSendButton';send.disabled=submitter.sending;
    button(panel,copy('Cài đặt dữ liệu / Xoá dữ liệu','Data settings / Delete data'),settings);
    button(panel,copy('Khảo sát cuối buổi','End-session survey'),survey);
    const links = el('div','',panel);
    if(net?.online) call('config').then(r => { for (const key of ['zalo','discord']) if (r?.[key]) {
      try { const u=new URL(r[key]); if(u.protocol!=='https:' || u.username || u.password) continue;
        const a=el('a',key==='zalo'?'Zalo':'Discord',links); a.href=u.href; a.target='_blank'; a.rel='noopener noreferrer'; } catch {}
    } });
    panel.showModal();
  }
  function capture() {
    return new Promise(resolve => {
      let done = false;
      const finish = v => { if (done) return; done=true; off(); clearTimeout(timer); resolve(v); };
      const off = on('rendered',() => {
        try {
          const src=ctx.renderer.domElement,c=document.createElement('canvas');
          const scale=Math.min(1,640/Math.max(src.width,src.height)); c.width=Math.max(1,Math.round(src.width*scale)); c.height=Math.max(1,Math.round(src.height*scale));
          c.getContext('2d').drawImage(src,0,0,c.width,c.height);
          let jpeg=c.toDataURL('image/jpeg',0.55);
          if(jpeg.length>140000)jpeg=c.toDataURL('image/jpeg',0.3);
          finish(jpeg.length <= 140000 ? jpeg : null);
        } catch { finish(null); }
      });
      const timer=setTimeout(() => finish(null),1500);
    });
  }
  // PLAYDATA1: this dialog opens only from a button the player presses (Feedback, or Demo settings).
  function settings() {
    releaseKeys();
    panel.replaceChildren();
    el('h2',copy('Dữ liệu chơi: bạn quyết định','Play data: your choice'),panel);
    el('p',copy('Phố Cảng ghi vị trí nhân vật mỗi 15 giây và các sự kiện nghề, nhiệm vụ, mua bán, kẹt đường để phát triển và cải thiện ứng dụng. Giữ 30 ngày; không ghi chat hay giọng nói. Tắt sẽ xoá phiên đã ghi và dừng ngay; bạn vẫn chơi bình thường. Đổi lại bất cứ lúc nào tại Góp ý → Cài đặt dữ liệu.','Phố Cảng records your character’s position every 15 seconds and job, quest, trade and stuck events to develop and improve the app. Kept 30 days; no chat or voice. Turning it off deletes recorded sessions and stops at once; you can keep playing. Change it anytime in Feedback → Data settings.'),panel);
    const note=status();
    const current=()=>queue.enabled?copy('Hiện đang bật.','Currently on.'):copy('Hiện đang tắt.','Currently off.');
    note.textContent=current();
    panel.append(voiceNotice);
    let changing=false;const controls=[];
    const set = async enabled => {
      if(changing)return;changing=true;for(const b of controls)b.disabled=true;
      consentEpoch++;queue.set(false);playChoice=enabled;
      // "Off" is remembered before the request: it must never be switched back on automatically.
      if(!enabled)writePlayData('off');
      try {
        const r=await call('consent','POST',{enabled});
        if(r.ok) { queue.set(r.enabled);if(r.enabled===true)writePlayData('on'); note.textContent=copy('Đã lưu lựa chọn.','Choice saved.')+' '+current(); }
        else note.textContent=copy('Chưa lưu được trên máy chủ. Thu thập đã dừng ở máy này; hãy thử lại khi online.','Server choice was not saved. Collection stopped on this device; retry when online.');
      }finally{changing=false;for(const b of controls)b.disabled=false;}
    };
    controls.push(button(panel,copy('Bật','Turn on'),() => set(true)));
    controls.push(button(panel,copy('Tắt','Turn off'),() => set(false)));
    controls.push(button(panel,copy('Xoá dữ liệu đã ghi của tôi','Delete my recorded data'),async () => {
      if(changing)return;changing=true;for(const b of controls)b.disabled=true;consentEpoch++;queue.set(false);playChoice=false;
      // The server switches recording off together with the deletion.
      try{const r=await call('data','DELETE');if(r.ok)writePlayData('off');note.textContent=r.ok?copy('Đã xoá.','Deleted.')+' '+current():copy('Chưa xoá được, thử lại sau.','Could not delete. Retry later.');}
      finally{changing=false;for(const b of controls)b.disabled=false;}
    }));
    button(panel,copy('Đóng','Close'),() => panel.close());
    if(!panel.open) panel.showModal();
  }
  // PLAYDATA1: the first answer of a session decides silently (js/play_data.js); nothing is shown.
  // Resolves false only when the answer could not be read, so the frame loop asks again later.
  async function syncPlayData() {
    const epoch=consentEpoch;
    const r=await call('consent');
    if(epoch!==consentEpoch)return true;
    if(!r.ok)return false;
    const decision=playDataDecision({key:playDataState(readPlayData(),net.economyAccountId?.()),enabled:r.enabled===true});
    queue.set(decision.collect);
    if(decision.store)writePlayData(decision.store);
    if(!decision.enable)return true;
    const saved=await call('consent','POST',{enabled:true});
    // A choice made in the dialog while this request was in flight wins. The two requests may reach the server
    // in either order, so an "off" is said once more after the silent one has landed.
    if(epoch!==consentEpoch){if(saved.ok&&playChoice===false)call('consent','POST',{enabled:false});return true;}
    if(saved.ok&&saved.enabled===true){queue.set(true);writePlayData('on');}
    return true;
  }
  function survey() {
    releaseKeys();
    let today=false; try { today=localStorage.getItem('hp.demo.survey')===DAY(); } catch {}
    if(today) return;
    try { localStorage.setItem('hp.demo.survey',DAY()); } catch {}
    surveyShown=true; panel.replaceChildren();
    el('h2',copy('Trước khi kết thúc buổi chơi','Before ending your session'),panel);
    const score=input(copy('Hài lòng (1–5)','Satisfaction (1–5)'),'select');
    for(let i=1;i<=5;i++){const o=el('option',String(i),score);o.value=String(i);} score.value='3';
    const favorite=input(copy('Thích nhất','Favorite part'),'textarea'),annoyance=input(copy('Khó chịu nhất','Most annoying part'),'textarea');
    const returning=input(copy('Bạn sẽ quay lại?','Will you return?'),'select');
    for(const [v,label] of [['yes',copy('Có','Yes')],['no',copy('Không','No')]]) {const o=el('option',label,returning);o.value=v;}
    const note=status();
    const b=button(panel,copy('Gửi khảo sát','Send survey'),async () => {
      b.disabled=true; const r=await call('survey','POST',{score:Number(score.value),favorite:favorite.value,annoyance:annoyance.value,returning:returning.value==='yes'});
      note.textContent=r.ok?copy('Đã ghi nhận.','Recorded.'):copy('Chưa gửi được.','Could not send.'); b.disabled=r.ok;
    });
    button(panel,copy('Bỏ qua','Skip'),() => panel.close());
    if(!panel.open) panel.showModal();
  }
  let sample=0,flush=0,elapsed=0,nextConsent=0,stuckTime=0;
  const previous=ctx.pState.pos.clone();
  on('frame',dt => {
    elapsed+=dt; sample+=dt; flush+=dt;
    if(elapsed>1200 && !surveyShown && !panel.open) {
      const busy=ctx.ui?.isAnyModalOpen?.() || ctx.interior?.active || ctx.home?.active
        || document.querySelector('#story3-panel:not([hidden]), [data-tutorial-ride]')
        || ctx.photoMode
        // The DOM countdown hides while fonts/the capture frame are pending.
        || (nqOn && (nqLoading || nqActivityOpen() || ctx.scene?.children?.some(node=>node.name==='nq_classphoto_students')
          || (nqClock && nqInSite(ctx.pState.pos.x,ctx.pState.pos.z) && nqClock.state().phase)));
      if(!busy) survey();
    }
    if(sample>=15) {
      sample=0;const p=ctx.pState.pos;queue.push({type:'position',x:p.x,y:p.y,z:p.z,yaw:ctx.cam.yaw});
      if(!panel.open && Math.abs(ctx.input?.forward||0)+Math.abs(ctx.input?.right||0)>0.2 && p.distanceTo(previous)<1)stuckTime+=15;else stuckTime=0;
      if(stuckTime>=45){queue.push({type:'stuck',action:'movement_blocked'});record('movement_blocked');stuckTime=0;}
      previous.copy(p);
    }
    if(flush>=15) {
      flush=0;const events=queue.take();if(events.length && net?.online) call('events','POST',{sessionId,events}).then(r=>{if(r.error==='consent_required')queue.set(false);});
    }
    if(!ready && net?.online && elapsed>=nextConsent) { ready=true;nextConsent=elapsed+30;syncPlayData().then(ok => { if(!ok) ready=false; }); }
  });
  for(const type of ['job','quest','trade','stuck']) on('demo:'+type,e => {record(type+': '+(e.action||''));queue.push({type,id:e.id,action:e.action});});
  on('mount',v => queue.push({type:'mount',action:v?'enter':'exit'}));
  // The Demo settings dialog (js/demo.js) has a button that leads here.
  document.addEventListener?.('hp:play-data-settings',() => settings());
  // Same-origin build identity; development has no version.json and performs no request.
  if(!['localhost','127.0.0.1','[::1]'].includes(location.hostname)) fetch('version.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(v=>{if(v?.sha) {version=String(v.sha).slice(0,80);diagnosticState.version=version;}}).catch(()=>{});
  return { open,settings,survey,queue,nqReady };
}
