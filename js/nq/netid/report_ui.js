import {lang} from '../../i18n.js';
import {userText,setUiText,isUiText,uiPlain} from '../../shared/ui_text.js';
import {checkBoardText} from '../../shared/board_text.js';

const WORDS={
  nearby:{vi:'Tên quanh đây',en:'Nearby names'},report:{vi:'Báo cáo tên',en:'Report name'},
  close:{vi:'Đóng',en:'Close'},confirm:{vi:'Xác nhận',en:'Confirm'},cancel:{vi:'Hủy',en:'Cancel'},
  prompt:{vi:'Ẩn tên này với bạn và gửi để kiểm tra?',en:'Hide this name for you and send it for review?'},
  sent:{vi:'Đã ẩn tên này với bạn và gửi để kiểm tra.',en:'This name is hidden for you and has been sent for review.'},
  failed:{vi:'Đã ẩn tên này với bạn. Chưa gửi được, bạn có thể thử lại sau.',en:'This name is hidden for you. The report could not be sent; please try again later.'}
};
function text(key){return WORDS[key][lang==='en'?'en':'vi'];}

export function createNqIdReportUI({game,sync,installation,doc=globalThis.document,setTimer=setTimeout,clearTimer=clearTimeout}={}){
  let dead=false,timer=null,overlay=null,dialog=null,pending=null,buttons=[],previous=null;
  if(!doc?.createElement||!doc?.body)return {update(){},dispose(){}};
  const root=doc.createElement('div');root.className='nq-id-menu';
  function button(key,fn){const el=doc.createElement('button');el.type='button';el.style.minWidth='44px';el.style.minHeight='44px';el.textContent=text(key);el.addEventListener('click',fn);return el;}
  function close(){
    if(!overlay)return;doc.removeEventListener('keydown',keydown,true);overlay.remove();overlay=null;dialog=null;buttons=[];pending=null;
    try{previous?.focus?.();}catch{}previous=null;
  }
  function keydown(event){
    event.stopPropagation?.();
    if(event.key==='Escape'){event.preventDefault();close();return;}
    if(event.key!=='Tab')return;
    const active=buttons.filter(b=>!b.hidden&&!b.disabled),first=active[0],last=active.at(-1);if(!first)return;
    if(event.shiftKey&&(doc.activeElement===first||!dialog.contains(doc.activeElement))){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&(doc.activeElement===last||!dialog.contains(doc.activeElement))){event.preventDefault();first.focus();}
  }
  function nearby(){
    try{return (game.net?.ra?.()?.nqIdLines?.(12,game.pState?.pos)??[]).filter(r=>Number.isInteger(r.netId)&&r.netId>0&&Number.isFinite(r.distance)&&r.distance<=12&&r.distance>=0&&isUiText(r.text)).sort((a,b)=>a.distance-b.distance||a.netId-b.netId).slice(0,8);}catch{return [];}
  }
  function open(){
    if(dead||overlay||game.photoMode)return;const rows=nearby();if(!rows.length)return;
    game.releaseKeys?.();previous=doc.activeElement;overlay=doc.createElement('div');overlay.className='nq-id-overlay';dialog=doc.createElement('section');dialog.className='nq-id-dialog';
    dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','nq-id-title');dialog.style.width='min(420px, calc(100vw - 24px))';
    const title=doc.createElement('h2');title.id='nq-id-title';title.textContent=text('nearby');dialog.append(title);
    const status=doc.createElement('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const confirmation=doc.createElement('div');confirmation.className='nq-id-confirm';confirmation.hidden=true;
    const prompt=doc.createElement('p');prompt.textContent=text('prompt');confirmation.append(prompt);
    let sending=false;
    const confirm=button('confirm',async()=>{
      if(sending||pending===null)return;sending=true;confirm.disabled=true;
      let ok=false;try{ok=await sync.report(pending);}catch{}
      if(!dead&&overlay){status.textContent=text(ok?'sent':'failed');confirmation.hidden=true;confirm.hidden=true;cancel.hidden=true;closeButton.focus();}
      sending=false;confirm.disabled=false;pending=null;
    });
    const cancel=button('cancel',()=>{pending=null;confirmation.hidden=true;confirm.hidden=true;cancel.hidden=true;closeButton.focus();});confirm.hidden=true;cancel.hidden=true;confirmation.append(confirm,cancel);
    for(const row of rows){const line=doc.createElement('div');line.className='nq-id-row';const label=doc.createElement('p');setUiText(label,userText(checkBoardText(uiPlain(row.text),{freeSay:true})));
      const report=button('report',()=>{pending=row.netId;confirmation.hidden=false;confirm.hidden=false;cancel.hidden=false;confirm.focus();});buttons.push(report);line.append(label,report);dialog.append(line);}
    const closeButton=button('close',close);buttons.push(confirm,cancel,closeButton);dialog.append(confirmation,status,closeButton);overlay.append(dialog);doc.body.append(overlay);
    doc.addEventListener('keydown',keydown,true);closeButton.focus();
  }
  const opener=button('nearby',open);opener.hidden=true;root.append(opener);doc.body.append(root);
  function update(){
    if(dead)return;
    try{if(installation?.state?.()?.disposed){dispose();return;}opener.hidden=!!game.photoMode||nearby().length===0;if(game.photoMode)close();}catch{opener.hidden=true;}
  }
  function schedule(){if(dead)return;timer=setTimer(()=>{timer=null;update();schedule();},1000);timer?.unref?.();}
  function dispose(){if(dead)return;dead=true;if(timer!==null){clearTimer(timer);timer=null;}close();root.remove();}
  update();schedule();return Object.freeze({update,dispose});
}
