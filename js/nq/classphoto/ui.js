import copyJson from '../../../content/nq/classphoto.json' with {type:'json'};
import {contentTable,contentText,uiFormat,uiPlain,setUiText} from '../../shared/ui_text.js';
import {createClassPhotoSession} from './session.js';
import {createClassPhotoStage} from './stage.js';
import {classPhotoSlots} from './slots.js';

const COPY=contentTable(copyJson,'content/nq/classphoto.json');
export function createClassPhoto({game,hooks,win,doc,lang=()=> 'vi',tier=0,search='',now=Date.now,emit,identity,anchors,site,colliders=()=>[],getPhase=()=>null,makeHumanoid}) {
  let dead=false,open=false,previewOpen=false,pose='wave',lastKey='',lastSecond=null,lastCountdownLang='',session,notice=null,moment=false;
  let body=null,awaySince=null,awayLeaving=false;
  const stage=createClassPhotoStage({game,hooks,doc,win,site,tier,makeHumanoid,identity,lang,emit,canCapture:()=>!locked(),onPreviewChange:value=>{previewOpen=value;if(!value)keptMoment();render();}});
  // NQA34: the class photo is the visit's one photo action. Its preview covers the
  // toast line, so the kept-moment toast follows once the preview is closed.
  function keptMoment(){if(dead||!moment)return;moment=false;game.ui?.toast?.(uiPlain(contentText(COPY,'labels.moment',lang())));}
  const locked=()=>['gather','flag'].includes(getPhase())||!!(game.pState.mounted||game.pState.ride||game.interior?.active||game.photoMode&&!stage.ownsPhoto());
  const style=doc.createElement('style');style.textContent=`
    .nq-classphoto-panel,.nq-classphoto-preview{position:fixed;z-index:1300;right:20px;top:72px;width:min(370px,calc(100vw - 24px));box-sizing:border-box;max-height:calc(100dvh - 96px);overflow:auto;padding:20px;border:1px solid #bca577;border-radius:18px;background:#123543f5;color:#fff3d7;font:16px/1.5 "Be Vietnam Pro",sans-serif;box-shadow:0 12px 42px #0006}
    .nq-classphoto-panel[hidden],.nq-classphoto-countdown-dock[hidden],.nq-classphoto-countdown[hidden]{display:none}
    .nq-classphoto-panel h2{font-size:21px;margin:0 0 12px}.nq-classphoto-panel p{margin:10px 0}.nq-classphoto-panel button,.nq-classphoto-preview button,.nq-classphoto-preview a{min-height:48px;box-sizing:border-box;border-radius:10px;border:1px solid #92b8b6;background:#ebd29d;color:#123543;font:inherit;padding:10px 12px;cursor:pointer}
    .nq-classphoto-panel button:disabled{opacity:.5;cursor:default}.nq-classphoto-panel button[aria-pressed=true]{outline:3px solid #7ddfc3;outline-offset:2px}.nq-classphoto-actions{display:flex;flex-wrap:wrap;gap:10px;margin:14px 0}.nq-classphoto-privacy{font-size:14px;color:#d1e8e4}
    .nq-classphoto-countdown-dock{position:fixed;z-index:1400;left:50%;bottom:max(12px,env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;align-items:center;gap:12px;width:max-content;max-width:calc(100vw - 24px);box-sizing:border-box;padding:8px 12px;border:1px solid #FFB347;border-radius:18px;background:#13263Af5;color:#FFF6E6;font:14px/1.4 "Be Vietnam Pro",sans-serif;box-shadow:0 4px 20px #0006}
    .nq-classphoto-countdown{flex:0 0 48px;text-align:center;font:700 40px/48px "Be Vietnam Pro",sans-serif;color:#FFB347}.nq-classphoto-countdown-dock button{min-height:48px;padding:8px 12px;border:1px solid #FFB347;border-radius:10px;background:#13263A;color:#FFF6E6;font:inherit;cursor:pointer}
    .nq-classphoto-preview{z-index:1500;background:#123543;left:50%;right:auto;transform:translateX(-50%);width:min(840px,calc(100vw - 24px));top:24px;max-height:calc(100dvh - 48px);display:flex;flex-wrap:wrap;align-items:center;gap:12px}.nq-classphoto-preview p,.nq-classphoto-preview img{flex:0 0 100%;min-width:0;margin:0}.nq-classphoto-preview img{width:100%;max-height:65dvh;object-fit:contain;display:block}
    @media(max-height:480px){.nq-classphoto-preview img{max-height:50dvh}}
    @media(max-width:600px){.nq-classphoto-panel{right:12px;top:60px;padding:16px}.nq-classphoto-panel button{flex:1 1 auto}.nq-classphoto-panel h2{font-size:20px}.nq-classphoto-countdown-dock{width:calc(100vw - 24px)}.nq-classphoto-countdown-dock span{flex:1;min-width:0}}
  `;doc.head.append(style);
  const panel=doc.createElement('section');panel.className='nq-classphoto-panel';panel.dataset.nqClassphoto='panel';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label',uiPlain(contentText(COPY,'labels.start',lang())));
  const dock=doc.createElement('div');dock.className='nq-classphoto-countdown-dock';dock.dataset.nqClassphoto='countdown-dock';dock.hidden=true;
  const countdown=doc.createElement('div');countdown.className='nq-classphoto-countdown';countdown.dataset.nqClassphoto='countdown';countdown.setAttribute('aria-live','assertive');countdown.setAttribute('aria-atomic','true');countdown.hidden=true;
  const onCancel=()=>void action('leave');
  const joined=doc.createElement('span'),cancel=doc.createElement('button');cancel.type='button';cancel.addEventListener('click',onCancel);dock.append(countdown,joined,cancel);
  doc.body.append(panel,dock);
  const text=(key,vars)=>vars?uiFormat(contentText(COPY,key,lang()),vars):contentText(COPY,key,lang());
  function node(tag,key,vars,parent=body??panel){const n=doc.createElement(tag);if(key)setUiText(n,vars?uiFormat(contentText(COPY,key,lang()),vars):contentText(COPY,key,lang()));parent.append(n);return n;}
  function button(key,run,parent=body??panel,vars){const b=node('button',key,vars,parent);b.type='button';b.addEventListener('click',run);return b;}
  async function action(op,extra={}) {
    if(dead)return false;
    if(op!=='leave'&&locked()){notice='labels.locked';render(true);return false;}
    notice=null;const ok=await session.act(op,{pose,...extra});
    if(!ok&&!(op==='start'&&session.snapshot().startWaitSeconds>0)){const refused=session.snapshot().refusal;notice=refused?.op===op?`labels.${refused.error}`:'labels.unavailable';}render(true);return ok;
  }
  function render(force=false) {
    if(dead||!session)return;
    const snap=session.snapshot(),s=snap.session;
    countdown.hidden=snap.state!=='countdown';
    dock.hidden=countdown.hidden;
    if(countdown.hidden)lastSecond=null;
    else if(lastSecond!==snap.seconds||lastCountdownLang!==lang()){lastSecond=snap.seconds;lastCountdownLang=lang();setUiText(countdown,uiFormat(contentText(COPY,'labels.countdown',lastCountdownLang),{s:Math.min(5,lastSecond)}));}
    panel.hidden=!open||previewOpen||['countdown','capture'].includes(snap.state);
    const key=JSON.stringify([snap.state,s?.id,s?.participants,s?.shootAt,snap.nearby,snap.busy,snap.enabled,snap.startWaitSeconds,snap.hostLeft,pose,notice,locked(),lang()]);
    if(!force&&key===lastKey)return;lastKey=key;
    if(snap.state==='countdown'){
      setUiText(joined,uiFormat(contentText(COPY,'labels.joined',lang()),{n:s.participants.length}));
      setUiText(cancel,contentText(COPY,s.self.slot===0?'labels.cancel':'labels.leave',lang()));cancel.disabled=snap.busy;
      if(panel.contains?.(doc.activeElement))cancel.focus?.();return;
    }
    if(!open)return;
    const focused=doc.activeElement?.dataset?.classphotoControl;
    panel.replaceChildren();node('h2','labels.start',undefined,panel);
    body=node('div',undefined,undefined,panel);body.className='nq-classphoto-body';
    const privacy=node('p','labels.privacy');privacy.className='nq-classphoto-privacy';node('p','labels.hostConsent').className='nq-classphoto-privacy';
    if(notice)node('p',notice).setAttribute('role','status');
    else if(snap.state==='idle'&&snap.startWaitSeconds>0)node('p','labels.startWait',{n:snap.startWaitSeconds}).setAttribute('role','status');
    if(snap.hostLeft)node('p','labels.hostLeft').setAttribute('role','status');
    if(locked())node('p','labels.locked');
    if(snap.solo)node('p','labels.offline');
    if(snap.state==='done')node('p','labels.saved').setAttribute('role','status'); // NQBOARD3: saved note above the footer.
    if(s)node('p',s.shootAt===null?'labels.waiting':'labels.joined',{n:s.participants.length}).setAttribute('aria-live','polite');
    if(['idle','hosting','joined','done'].includes(snap.state)){
      node('p','labels.pose');const choices=node('div');choices.className='nq-classphoto-actions';
      for(const value of ['wave','clap']){
        const b=button('poses.'+value,()=>{pose=value;if(s)void action('join',{id:s.id});else render(true);},choices);
        b.dataset.classphotoControl=value;b.setAttribute('aria-pressed',String(pose===value));b.disabled=snap.busy||locked()||s?.shootAt!=null;
      }
    }
    const actions=node('div',undefined,undefined,panel);actions.className='nq-classphoto-actions nq-classphoto-footer';
    if(!s){
      if(snap.nearby.length&&snap.enabled){
        for(const nearby of snap.nearby){const b=button('labels.join',()=>void action('join',{id:nearby.id}),actions);b.dataset.classphotoControl='join';b.disabled=snap.busy||locked();}
      }
      if(!snap.nearby.length||!snap.enabled||snap.state==='done'){const b=button(snap.state==='done'?'labels.retake':'labels.start',()=>void action('start'),actions);b.dataset.classphotoControl='start';b.disabled=snap.busy||locked()||snap.startWaitSeconds>0;} // NQBOARD3: reuse session's one-shot Leave recovery.
    }
    if(s&&['hosting','joined','countdown'].includes(snap.state)){
      if(s.self.slot===0&&s.shootAt===null){const b=button('labels.shootNow',()=>void action('shoot'),actions);b.disabled=snap.busy||locked();}
      button(s.self.slot===0?'labels.cancel':'labels.leave',()=>void action('leave'),actions).disabled=snap.busy;
      if(s.self.slot===0&&s.shootAt===null)for(const p of s.participants)if(p.slot!==0){const b=button('labels.remove',()=>void action('kick',{netId:p.netId}),body,{n:p.slot+1});b.disabled=snap.busy;}
    }
    button('labels.close',()=>{open=false;panel.hidden=true;game.releaseKeys?.();},actions).dataset.classphotoControl='close';
    if(focused)panel.querySelector?.('[data-classphoto-control="'+focused+'"]')?.focus?.();
  }
  session=createClassPhotoSession({net:game.net,search,now,getPosition:()=>game.pState.pos,site,locked,
    onChange(snap){
      if(snap.state==='countdown'&&snap.session){
        try{stage.begin(snap.session);if(snap.session.shootAt-snap.now<=800)stage.warm(snap.session);}catch{notice='labels.failed';stage.clear();void session.act('leave');}
      }else if(['idle','done'].includes(snap.state))stage.clear();
      render();
    },
    async onCapture(snap){const ok=await stage.capture(snap.session).catch(()=>false);if(!ok)notice='labels.failed';else{moment=true;if(!previewOpen)keptMoment();}return ok;}
  });
  const layout=classPhotoSlots(site),anchor=anchors.photo??site.photo,rotation=layout[0].yaw;
  const offer={x:anchor.x+Math.cos(rotation)*2.8+Math.sin(rotation)*1.8,z:anchor.z-Math.sin(rotation)*2.8+Math.cos(rotation)*1.8};
  function show(){if(dead)return false;open=true;awaySince=null;notice=locked()?'labels.locked':null;void session.poll();render(true);panel.querySelector?.('button')?.focus?.();return true;}
  const offInteraction=hooks.addInteraction(pos=>{
    if(dead||game.interior?.active||Math.hypot(pos.x-anchor.x,pos.z-anchor.z)>4)return [];
    const d=Math.hypot(pos.x-offer.x,pos.z-offer.z);if(d>4)return [];
    return [{kind:session.snapshot().nearby.length?'nq:class_photo_join':'nq:class_photo',label:uiPlain(text('labels.open')),short:uiPlain(text('labels.openShort')),d,run:show}];
  });
  function checkDistance(){
    const snap=session.snapshot(),pos=game.pState.pos;
    if((!open&&!snap.session)||previewOpen||['countdown','capture'].includes(snap.state)||Math.hypot(pos.x-anchor.x,pos.z-anchor.z)<=8){awaySince=null;return;}
    awaySince??=now();if(now()-awaySince<2000)return;
    if(open){open=false;panel.hidden=true;game.releaseKeys?.();}
    if(snap.session&&!snap.busy&&!awayLeaving){
      awayLeaving=true;awaySince=now();
      void session.act('leave').finally(()=>{awayLeaving=false;});
    }
  }
  const offFrame=hooks.on('frame',()=>{checkDistance();session.tick();render();});
  const key=e=>{if(open&&e.key==='Escape'){e.preventDefault?.();open=false;panel.hidden=true;game.releaseKeys?.();}};
  doc.addEventListener('keydown',key);
  // NQQA1: Esc for the host glue — closes the saved-photo preview first, then the panel.
  function closeTop(){
    if(dead)return false;
    const previewClose=doc.querySelector?.('.nq-classphoto-preview button');
    if(previewClose){previewClose.click?.();return true;}
    if(open&&!panel.hidden){open=false;panel.hidden=true;game.releaseKeys?.();return true;}
    return false;
  }
  return {show,session,stage,action,closeTop,
    dispose(){if(dead)return;dead=true;offInteraction();offFrame();doc.removeEventListener('keydown',key);cancel.removeEventListener('click',onCancel);session.dispose();stage.dispose();panel.remove();dock.remove();style.remove();}};
}
