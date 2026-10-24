import { on } from './gamehooks.js';
import { lang } from './i18n.js';
import { wireVoiceEvidence } from './demo_voice_evidence.js';
import { cleanDiagnostic,diagnosticState,recordDiagnostic } from './demo_diagnostics.js';

const copy = (vi, en) => lang === 'en' ? en : vi;
const DAY = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0,10);
export function redactDiagnostic(v) {
  return cleanDiagnostic(v);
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

export function initDemoFeedback(ctx) {
  const releaseKeys=ctx.releaseKeys ?? (()=>{});
  const net = ctx.net, queue = createEventQueue(), logs = diagnosticState.logs;
  const sessionId = crypto.randomUUID();
  let busy = false, ready = false, surveyShown = false, consentEpoch=0;
  let version = 'dot3q-D2-local';
  const call = (path, method, body) => net?.demo?.(path,method,body) ?? Promise.resolve({ ok: false, error: 'offline' });
  const record = recordDiagnostic;
  // Keep diagnostic codes only: never copy player chat or arbitrary console objects.
  record('demo_ui_ready');
  const el = (tag, text, parent) => { const n = document.createElement(tag); if (text) n.textContent = text; parent?.appendChild(n); return n; };
  const button = (parent,text,fn) => { const n = el('button',text,parent); n.type = 'button'; n.onclick = fn; return n; };
  const launcher = button(document.getElementById('topRight') || document.body,copy('Góp ý / Báo lỗi','Feedback / Report bug'),() => open());
  launcher.id = 'demoFeedbackButton';
  const panel = el('dialog',null,document.body); panel.id = 'demoFeedbackDialog';
  const voiceNotice=el('div'); wireVoiceEvidence(ctx,voiceNotice);
  const status = () => el('p','',panel);
  const input = (title, tag = 'input') => {
    const label = el('label',title,panel), n = el(tag,null,label);
    if (tag === 'textarea') n.maxLength = 2000;
    return n;
  };
  function open() {
    releaseKeys();
    if (panel.open) panel.close(); panel.replaceChildren();
    el('h2',copy('Góp ý Phố Cảng','Pho Cang feedback'),panel);
    button(panel,copy('Đóng','Close'),() => panel.close());
    const kind = input(copy('Loại','Category'),'select');
    for (const [value,vi,en] of [['bug','Lỗi','Bug'],['idea','Ý tưởng','Idea'],['other','Khác','Other']]) { const o=el('option',copy(vi,en),kind); o.value=value; }
    const description = input(copy('Mô tả','Description'),'textarea');
    el('p',copy('Gửi kèm ảnh game nén, vị trí/hướng nhìn, phiên bản, TIER/GPU, tối đa 50 mã nhật ký và lỗi JS gần nhất. Không gửi nội dung chat/giọng. Giữ 30 ngày.','Includes compressed game image, pose, version, TIER/GPU, up to 50 diagnostic entries and latest JS error. No chat/voice. Kept 30 days.'),panel);
    const note = status();
    const send = button(panel,copy('Gửi góp ý','Send feedback'),async () => {
      if (!description.value.trim() || busy) return;
      busy = true; send.disabled = true;
      try {
        const screenshot = await capture();
        const p = ctx.pState.pos;
        const r = await call('feedback','POST',{ kind:kind.value,description:description.value,screenshot,
          diagnostics:{ version,tier:ctx.tier,gpu:window.__hp?.gpu ?? '',logs,lastError:diagnosticState.lastError,position:{x:p.x,y:p.y,z:p.z,yaw:ctx.cam.yaw} } });
        note.textContent = r.ok ? copy('Đã gửi. Cảm ơn bạn!','Sent. Thank you!') : copy('Chưa gửi được. Vui lòng thử lại sau.','Could not send. Please retry later.');
        if (r.ok) description.value = '';
      } finally { busy = false; send.disabled = false; }
    });
    button(panel,copy('Cài đặt dữ liệu / Xoá dữ liệu','Data settings / Delete data'),settings);
    button(panel,copy('Khảo sát cuối buổi','End-session survey'),survey);
    const links = el('div','',panel);
    call('config').then(r => { for (const key of ['zalo','discord']) if (r[key]) {
      try { const u=new URL(r[key]); if(u.protocol!=='https:') continue;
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
  function settings() {
    releaseKeys();
    panel.replaceChildren();
    el('h2',copy('Dữ liệu chi tiết: bạn quyết định','Detailed data: your choice'),panel);
    el('p',copy('Khi đồng ý: lấy vị trí mỗi 15 giây và sự kiện nghề, nhiệm vụ, mua bán, kẹt để xem lại phiên. Giữ 30 ngày; không ghi chat/giọng. Tắt sẽ xoá phiên đã ghi và dừng ngay. Không đồng ý: chỉ số tổng hợp tối thiểu. Có thể đổi bất cứ lúc nào tại nút Góp ý → Cài đặt dữ liệu.','Opt in to position every 15 seconds and job, quest, trade and stuck events for session replay. Kept 30 days; no chat/voice. Disabling deletes recorded sessions and stops collection. Without consent: minimal aggregates only. Change anytime via Feedback → Data settings.'),panel);
    const note=status();
    note.textContent=queue.enabled?copy('Hiện đang bật số liệu chi tiết.','Detailed data is currently enabled.'):copy('Hiện đang tắt số liệu chi tiết.','Detailed data is currently disabled.');
    panel.append(voiceNotice);
    let changing=false;const controls=[];
    const set = async enabled => {
      if(changing)return;changing=true;for(const b of controls)b.disabled=true;
      consentEpoch++;queue.set(false);
      try {
        const r=await call('consent','POST',{enabled});
        if(r.ok) { queue.set(r.enabled); note.textContent=copy('Đã lưu lựa chọn.','Choice saved.'); }
        else note.textContent=copy('Chưa lưu được. Chưa bật thu thập.','Could not save. Collection remains disabled.');
      }finally{changing=false;for(const b of controls)b.disabled=false;}
    };
    controls.push(button(panel,copy('Đồng ý bật','I agree: enable'),() => set(true)));
    controls.push(button(panel,copy('Không đồng ý / Tắt','Decline / Disable'),() => set(false)));
    controls.push(button(panel,copy('Xoá dữ liệu D2 của tôi','Delete my D2 data'),async () => {
      if(changing)return;changing=true;for(const b of controls)b.disabled=true;consentEpoch++;queue.set(false);
      try{const r=await call('data','DELETE');note.textContent=r.ok?copy('Đã xoá.','Deleted.'):copy('Chưa xoá được, thử lại sau.','Could not delete. Retry later.');}
      finally{changing=false;for(const b of controls)b.disabled=false;}
    }));
    button(panel,copy('Đóng','Close'),() => panel.close());
    if(!panel.open) panel.showModal();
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
    if(elapsed>1200 && !surveyShown && !panel.open) survey();
    if(sample>=15) {
      sample=0;const p=ctx.pState.pos;queue.push({type:'position',x:p.x,y:p.y,z:p.z,yaw:ctx.cam.yaw});
      if(!panel.open && Math.abs(ctx.input?.forward||0)+Math.abs(ctx.input?.right||0)>0.2 && p.distanceTo(previous)<1)stuckTime+=15;else stuckTime=0;
      if(stuckTime>=45){queue.push({type:'stuck',action:'movement_blocked'});record('movement_blocked');stuckTime=0;}
      previous.copy(p);
    }
    if(flush>=15) {
      flush=0;const events=queue.take();if(events.length) call('events','POST',{sessionId,events}).then(r=>{if(r.error==='consent_required')queue.set(false);});
    }
    if(!ready && net?.online && elapsed>=nextConsent) { ready=true;nextConsent=elapsed+30;const epoch=consentEpoch;call('consent').then(r => { if(epoch!==consentEpoch)return;if(r.ok) {queue.set(r.enabled);if(!r.enabled) settings();} else ready=false; }); }
  });
  for(const type of ['job','quest','trade','stuck']) on('demo:'+type,e => {record(type+': '+(e.action||''));queue.push({type,id:e.id,action:e.action});});
  on('mount',v => queue.push({type:'mount',action:v?'enter':'exit'}));
  // Same-origin build identity; development has no version.json and performs no request.
  if(!['localhost','127.0.0.1','[::1]'].includes(location.hostname)) fetch('version.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(v=>{if(v?.sha) {version=String(v.sha).slice(0,80);diagnosticState.version=version;}}).catch(()=>{});
  return { open,settings,survey,queue };
}
