import { icon } from './icon.js';

// Presentation only: polling, admission, age gates and leave stay in net.js.
export function queuePresentation(info, en = false) {
  const position = Number(info?.position);
  const valid = Number.isInteger(position) && position > 0;
  const seconds = Number(info?.etaS);
  return {
    position: valid ? String(position) : '…',
    ahead: valid ? String(position - 1) : '…',
    eta: Number.isFinite(seconds) && seconds > 0
      ? (en ? `about ${Math.max(1, Math.ceil(seconds / 60))} min` : `khoảng ${Math.max(1, Math.ceil(seconds / 60))} phút`)
      : (en ? 'Waiting for an estimate' : 'Đang ước tính thời gian'),
  };
}
export function queueView(box, status, leave, { explore, canExplore }) {
  const append = (node, ...children) => {
    if (typeof node.append === 'function') node.append(...children);
    else children.forEach(child => node.appendChild(child));
  };
  box.className = 'u3-out hidden';
  const content = document.createElement('div');content.className='out-queue-content';
  const view=document.createElement('div');view.className='out-queue-view';
  view.innerHTML='<header class="out-queue-top"><span class="out-mark"><img src="assets/brand/mark-128.webp" width="36" height="36" alt="">Phố Cảng</span><span class="out-chip out-queue-badge"></span></header><div class="out-queue-ring"><span class="out-queue-before"></span><strong></strong><span class="out-queue-eta"></span></div><h2></h2>';
  status.className='out-queue-status';
  const detail=document.createElement('div');detail.className='out-queue-view';
  detail.innerHTML='<div class="out-card"><span class="out-queue-ahead"></span></div><p class="out-queue-note"></p><section class="out-queue-tip"><div><b></b><p class="out-queue-tip-text"></p></div></section>';
  const next=document.createElement('button');next.type='button';next.className='u3-button u3-button-secondary u3-button-icon';append(next,icon('chevron-queue'));append(detail.querySelector('section'),next);
  const actions=document.createElement('div');actions.className='out-queue-actions';
  const walk=document.createElement('button');walk.type='button';walk.className='u3-button u3-button-secondary';const walkLabel=document.createElement('span');append(walk,icon('walk-queue'),walkLabel);
  walk.onclick=()=>{if(!canExplore())return;minimized=true;explore();box.classList.remove('out-queue-full');};
  leave.className='u3-button u3-button-quiet';append(actions,walk,leave);
  append(content,view,status,detail,actions);append(box,content);
  let minimized=false,tip=0,lastQueue=false,english=false;
  let fullScreen=false,previousFocus=null;
  box.addEventListener('keydown',event=>{
    if(!fullScreen||event.key!=='Tab')return;
    const buttons=[next,walk,leave].filter(button=>!button.hidden);
    const first=buttons[0],last=buttons[buttons.length-1];
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  });
  const tips=[
    ['Nhấn P để mở điện thoại: bản đồ, nhiệm vụ, tin nhắn đều ở đó.','Press P to open your phone for maps, quests and messages.'],
    ['Ghé 7 điểm trong Chuyến làm quen để đóng tem vào sổ.','Visit seven stops in the Welcome tour to collect stamps.'],
    ['Đừng chia sẻ địa chỉ nhà hay số điện thoại trong game nhé.','Keep your home address and phone number private.'],
    ['Trong Cài đặt, bạn có thể đổi giữa giao diện ngày và đêm.','Choose automatic, day or night appearance in Settings.'],
    ['Mở Cẩm nang để xem cách điều khiển và tìm đường.','Open the guide for controls and directions.'],
  ];
  function paintTip(){detail.querySelector('b').textContent=(english?'Tip ':'Mẹo ')+`${tip+1}/${tips.length}`;detail.querySelector('.out-queue-tip-text').textContent=tips[tip][english?1:0];}
  next.onclick=()=>{tip=(tip+1)%tips.length;paintTip();};
  return { render({ queued, info, en, started }) {
    english=en;
    if(!queued){minimized=false;lastQueue=false;}
    const full=queued&&!started&&!minimized;
    if(full&&!fullScreen)previousFocus=document.activeElement;
    if(!full&&fullScreen&&previousFocus?.isConnected)previousFocus.focus();
    fullScreen=full;
    box.setAttribute('role',full?'dialog':'region');box.setAttribute('aria-label',en?'City admission':'Vào phố');box.setAttribute('aria-modal',String(full));
    box.classList.toggle('out-queue-full',full);
    walk.hidden=!full;
    if(queued){
      const state=queuePresentation(info,en);
      view.querySelector('.out-queue-badge').textContent=(en?'Queue #':'Hàng chờ #')+state.position;
      view.querySelector('.out-queue-before').textContent=en?'Your position':'Bạn đứng thứ';
      view.querySelector('strong').textContent=state.position;
      view.querySelector('.out-queue-eta').textContent=state.eta;
      view.querySelector('h2').textContent=en?'The city is bustling!':'Phố đang đông vui!';
      detail.querySelector('.out-queue-ahead').textContent=en?`${state.ahead} people ahead of you`:`Trước bạn: ${state.ahead} người`;
      detail.querySelector('.out-queue-note').textContent=en?'Keep this page open. You will connect automatically.':'Giữ trang này mở, bạn sẽ vào phố tự động.';
      next.setAttribute('aria-label',en?'Next tip':'Mẹo tiếp theo');
      walkLabel.textContent=en?'Explore locally while waiting':'Chơi một mình trong lúc chờ';
      paintTip();
      if(full&&!lastQueue){leave.focus();}
    }
    lastQueue=queued;
    leave.textContent=queued?(en?'Leave queue':'Rời hàng chờ'):(en?'Stop waiting · explore locally':'Dừng chờ · khám phá cục bộ');
  }};
}
