import { appBody, node, action, group } from './apps4-ui.js';
import { icon } from '../ui3/icon.js';

export function mountGuide(target, ctx, params) {
  const host = appBody(target, 'guide'), tr = (vi, en) => ctx.lang === 'en' ? en : vi;
  node(host, 'div', null, 'a4-guide-icon').append(icon('guide'));
  node(host, 'h2', tr('Cẩm nang cư dân mới', 'New resident guide'));
  node(host, 'p', tr('Đọc về điều khiển, bản đồ, hoạt động và an toàn trong phố.', 'Explore controls, maps, activities and safety around town.'));
  action(host, tr('Tập từng bước cùng Linh', 'Practice with Linh'), () => ctx.openApp('resident-guide', { step: params?.step }), 'play', true).dataset.coach = 'guide.practice';
  const sections = group(host, tr('Khám phá cẩm nang', 'Explore the guide'));
  for (const [section, vi, en, glyph] of [['controls','Điều khiển','Controls','keyboard'],['map','Bản đồ & địa danh','Map & landmarks','map'],['life','Hoạt động trong phố','City activities','activities'],['safety','Chơi vui, chơi an toàn','Play safely','shield']]) {
    const link = node(sections, 'a', null, 'u3-button u3-button-quiet');
    link.append(icon(glyph, { size: 20 }), document.createTextNode(tr(vi, en)));
    link.href = 'cam-nang/' + (ctx.lang === 'en' ? '?lang=en' : '') + '#' + section; link.target = '_blank'; link.rel = 'noopener';
  }
  const section = /^[a-z-]+$/.test(params?.section || '') ? params.section : 'welcome';
  const link = node(host, 'a', tr('Đọc cẩm nang đầy đủ', 'Read the full guide'), 'u3-button u3-button-secondary');
  link.href = 'cam-nang/' + (ctx.lang === 'en' ? '?lang=en' : '') + '#' + section; link.target = '_blank'; link.rel = 'noopener';
  node(host, 'p', tr('Đừng chia sẻ địa chỉ nhà, tên trường hay số điện thoại trong game nhé.', 'Keep your home address, school and phone number private in the game.'), 'a4-note');
}
export function createCameraLauncher() {
  let photo = null, loading = false;
  return (target, ctx, params) => {
    const host = appBody(target, 'camera'), tr = (vi, en) => ctx.lang === 'en' ? en : vi;
    const card = node(host, 'div', null, 'a4-camera-card'); card.append(icon('camera'));
    node(card, 'h2', tr('Giữ một góc phố', 'Keep a city memory'));
    node(card, 'p', tr('Chọn góc nhìn, bộ lọc và khung ảnh của bạn.', 'Choose your angle, filter and photo frame.'));
    const status = node(host, 'p'); status.setAttribute('role', 'status');
    const open = action(host, tr('Mở máy ảnh', 'Open camera'), async () => {
      if (loading) return; loading = true; open.disabled = true;
      try {
        // Reuse the game's camera so owned frames/titles and tour/GROUP metadata
        // come from the same authority as every existing camera entry point.
        if (ctx.game?.openPhoto) { await ctx.game.openPhoto(params ?? ctx.game.tourPhoto); ctx.close(); document.querySelector('.u3-photo4:not([hidden]) button')?.focus(); return; }
        if (!photo) { const { createPhotoMode } = await import('../ui/photo4.js'); photo = createPhotoMode({ ctx: ctx.game, entitlements: () => [], lang: () => document.documentElement.lang }); }
        if (!host.isConnected) return;
        ctx.close(); photo.show(params ?? ctx.game.tourPhoto);
      } catch { status.textContent = tr('Chưa mở được máy ảnh. Thử lại nhé.', 'Camera unavailable. Try again.'); }
      finally { loading = false; open.disabled = false; }
    }, 'camera', true); open.dataset.coach = 'photo.open';
    node(host, 'p', tr('Ảnh lưu trên máy của bạn, không tải lên đâu. Ảnh nhiệm vụ nhóm chỉ gửi khi có lượt chụp của nhóm.', 'Photos save on your device. Group task photos are shared only with a group capture ticket.'), 'a4-note');
    queueMicrotask(()=>{if(host.isConnected)open.click();});
  };
}
