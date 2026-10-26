import {tourPhotos} from './tour-photos.js';

export function caption(template, name, n) {
  return template.replace(/\{(name|n)\}/g, (_, key) => key === 'name' ? String(name).slice(0,60) : String(Math.max(0,Math.floor(Number(n)||0))));
}

export function installPostcard(getName = () => '', getGame = () => null) {
  let total = 0, dialog;
  window.addEventListener('hp3d:stamp-added', e => { if (Number.isFinite(e.detail?.total)) total = Math.max(0, e.detail.total); });
  window.addEventListener('hp3d:postcard-open', async () => {
    if (dialog?.open) return;
    const en = document.documentElement.lang === 'en', tr = (vi, english) => en ? english : vi;
    const previous = document.activeElement;
    const current = document.createElement('dialog'); dialog = current;
    // Keep every asynchronous continuation attached to this particular opening.
    await open(current);
    async function open(dialog) {
    dialog.className = 'pc-kit pc-dialog';
    dialog.style.cssText = 'position:fixed;inset:0;margin:auto;width:min(760px,calc(100vw - 32px));max-height:90dvh;overflow:auto;box-sizing:border-box';
    const heading = document.createElement('h2'); heading.id = 'tour-postcard-title'; heading.textContent = tr('Bưu thiếp Phố Cảng','Phố Cảng postcard');
    dialog.setAttribute('aria-labelledby',heading.id); dialog.append(heading);
    const add = (tag, text) => { const e = document.createElement(tag); e.textContent = text; dialog.append(e); return e; };
    const close = add('button',tr('Đóng','Close')); close.className = 'pc-btn'; close.onclick = () => dialog.close();
    const status = add('p',tr('Ảnh ở trên máy bạn. Chỉ gửi khi bạn chọn Chia sẻ.','Photos stay on your device. Only Share sends a photo.')); status.setAttribute('role','status');
    add('p',tr('Giữ tối đa 8 ảnh trong phiên này. Tải lại trang sẽ xoá ảnh trong bộ nhớ.','Up to 8 photos are kept for this session. Reloading clears the photo memory.'));
    dialog.addEventListener('close', () => { dialog.remove(); previous?.focus(); }, {once:true});
    document.body.append(dialog); dialog.showModal();
    const photos = tourPhotos();
    if (!photos.length) { add('p',tr('Chụp một ảnh với mục “Ảnh chuyến làm quen” trong máy ảnh, rồi quay lại nhé.','Take a photo with “Tour photo” selected in the camera, then come back.')); return; }
    try {
      const response = await fetch('content/tour/postcard.json'); if (!response.ok) throw Error('catalog');
      const catalog = await response.json(); if (!dialog.open) return;
      const game=getGame();
      if(game?.net?.online && game.net.tourStamps){const r=await game.net.tourStamps(undefined,game.net.hudIdentity?.().playerId);if(r?.ok && Array.isArray(r.data?.stamps))total=new Set(r.data.stamps).size;}
      else if(game && !game.net?.online){try{const ids=JSON.parse(localStorage.getItem('hp3d.tour.stamps.solo.v1')||'null');if(Array.isArray(ids))total=new Set(ids.filter(x=>typeof x==='string')).size;}catch{}}
      if(!dialog.open)return;
      const label = add('label',tr('Chọn ảnh chuyến đi','Choose a tour photo')); label.className = 'pc-field';
      const select = document.createElement('select'); select.className = 'pc-input'; label.append(select);
      photos.forEach((p,i) => { const o = document.createElement('option'); o.value = i; o.textContent = tr('Ảnh ','Photo ')+(i+1); select.append(o); });
      const nameLabel = add('label',tr('Tên trên bưu thiếp','Name on postcard')); nameLabel.className='pc-field';
      const nameInput=document.createElement('input');nameInput.className='pc-input';nameInput.maxLength=60;nameInput.value=getName();nameLabel.append(nameInput);
      const canvas = add('canvas',''); canvas.width = 1200; canvas.height = 900; canvas.style.cssText='display:block;width:min(100%,48dvh);height:auto;margin:16px auto'; canvas.setAttribute('aria-label',tr('Xem trước bưu thiếp','Postcard preview'));
      let blob, revision = 0;
      const save = add('button',tr('Lưu ảnh','Save image')); save.className = 'pc-btn primary'; save.disabled = true;
      const share = add('button',tr('Chia sẻ','Share')); share.className = 'pc-btn'; share.disabled = true;
      const draw = async () => {
        const rev = ++revision; save.disabled = share.disabled = true; blob = null;
        try {
          const image = await createImageBitmap(photos[Number(select.value)].blob);
          if (!dialog.open || rev !== revision) { image.close(); return; }
          const g = canvas.getContext('2d'); g.fillStyle='#fff3db'; g.fillRect(0,0,1200,900);
          const scale=Math.max(1104/image.width,620/image.height); g.save(); g.beginPath(); g.rect(48,48,1104,620); g.clip(); g.drawImage(image,48+(1104-image.width*scale)/2,48+(620-image.height*scale)/2,image.width*scale,image.height*scale); g.restore(); image.close();
          g.strokeStyle='#16484c'; g.lineWidth=5; g.strokeRect(24,24,1152,852);
          g.fillStyle='#092a2e'; g.font='600 38px "Be Vietnam Pro",sans-serif'; g.fillText(catalog.title[en?'en':'vi'],48,740,1104);
          g.font='28px "Be Vietnam Pro",sans-serif'; g.fillText(caption(catalog.caption[en?'en':'vi'],nameInput.value || tr('Người bạn Phố Cảng','Phố Cảng friend'),total),48,800,1000);
          g.strokeStyle='#b83138'; g.lineWidth=3; g.setLineDash([8,6]); g.strokeRect(1054,764,80,80); g.setLineDash([]); g.font='bold 28px sans-serif'; g.fillText(String(total),1070,814,52);
          const next = await new Promise(resolve => canvas.toBlob(resolve,'image/png'));
          if (rev !== revision || !dialog.open) return;
          if (!next) throw Error('blob'); blob = next; save.disabled=false;
          const file = new File([blob],'Pho-Cang-postcard.png',{type:'image/png'});
          share.disabled = !(navigator.share && navigator.canShare?.({files:[file]}));
        } catch { status.textContent=tr('Không ghép được ảnh. Hãy chọn lại.','Could not compose the photo. Select again.'); }
      };
      select.onchange=draw;
      nameInput.oninput=draw;
      save.onclick=() => { if(!blob)return; const url=URL.createObjectURL(blob),a=document.createElement('a'); a.href=url; a.download='Pho-Cang-postcard.png'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000); };
      share.onclick=async () => { if(!blob)return; try { await navigator.share({files:[new File([blob],'Pho-Cang-postcard.png',{type:'image/png'})]}); } catch(e) { if(e.name!=='AbortError')status.textContent=tr('Chưa chia sẻ được. Bạn có thể lưu ảnh.','Sharing failed. You can save the image.'); } };
      await draw();
    } catch { status.textContent=tr('Chưa mở được bưu thiếp. Hãy đóng và thử lại.','Could not open the postcard. Close and try again.'); }
    }
  });
}
