// Local canvas lettering using the game's vendored Vietnamese font subsets.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { startStaticServer } from './server.mjs';

export async function renderOverlays({ build, out, width, height, panelHeight, captions = false }) {
  fs.mkdirSync(out, { recursive: true });
  const { PW_URL } = await import('../qa/pw.mjs');
  const { chromium } = await import(PW_URL);
  const server = await startStaticServer({ root: path.resolve(build) });
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'], timeout: 60000 });
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await page.route('**/promo-lettering', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/css/ui3/fonts.css"><canvas></canvas>' }));
    await page.goto(server.origin + '/promo-lettering');
    const labels = captions ? {
      p08a_thcs: 'Trường THCS Ngô Quyền', p08b_nha_hat: 'Nhà hát lớn',
      p08c_le_chan: 'Tượng đài Nữ tướng Lê Chân', p09a_cong_vien: 'Dải công viên trung tâm',
      p09b_cau_hvt: 'Cầu Hoàng Văn Thụ', p09c_ho_tam_bac: 'Hồ Tam Bạc',
      p07a_cau_ca: 'Câu cá bên hồ', p07b_tha_dieu: 'Thả diều', p07c_co_tuong: 'Cờ tướng', p10c_nha_ken: 'Nhà Kèn',
    } : {};
    const result = await page.evaluate(async ({ width: W, height: H, panelHeight, labels }) => {
      await Promise.all([document.fonts.load('800 100px "Baloo 2"', 'Phố Cảng'), document.fonts.load('600 40px "Be Vietnam Pro"', 'Từ 16 tuổi Trường THCS Ngô Quyền')]);
      await document.fonts.ready;
      if (!document.fonts.check('800 100px "Baloo 2"', 'Phố Cảng') || !document.fonts.check('600 40px "Be Vietnam Pro"', 'Từ 16 tuổi')) throw new Error('Vietnamese fonts unavailable');
      const c = document.querySelector('canvas'), images = {}, metrics = {};
      const init = (h = H) => { c.width = W; c.height = h; return c.getContext('2d'); };
      const save = (id) => { images[id] = c.toDataURL('image/png').split(',')[1]; };
      let ctx = init();
      const wash = ctx.createLinearGradient(0, H * .39, 0, H * .91);
      wash.addColorStop(0, '#0b102600'); wash.addColorStop(.45, '#0b1026a6'); wash.addColorStop(1, '#0b102600');
      ctx.fillStyle = wash; ctx.fillRect(0, H * .39, W, H * .52); save('endcard_wash');
      const lines = [
        ['Phố Cảng', 'Baloo 2', 800, .112, .50, '#f9e5ad'],
        ['Chơi ngay trên web · điện thoại và máy tính', 'Be Vietnam Pro', 600, .041, .61, '#f5eddd'],
        ['phocang.app', 'Be Vietnam Pro', 700, .054, .71, '#f9e5ad'],
        ['Không cần cài đặt', 'Be Vietnam Pro', 600, .030, .774, '#e2e7fa'],
        ['Từ 16 tuổi', 'Be Vietnam Pro', 600, .026, .82, '#d6dbed'],
      ];
      for (let i = 0; i < lines.length; i++) {
        const [text, family, weight, scale, y, color] = lines[i];
        await document.fonts.load(`${weight} ${W * scale}px "${family}"`, text);
        ctx = init(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = color; ctx.font = `${weight} ${W * scale}px "${family}"`;
        ctx.shadowColor = '#050b22'; ctx.shadowBlur = W * .008;
        if (i === 1) {
          // Keep the web/device message legible after the 1080-pixel delivery downscale.
          let px = W * scale;
          const cap = () => { ctx.textBaseline = 'alphabetic'; const h = ctx.measureText('H').actualBoundingBoxAscent; ctx.textBaseline = 'middle'; return h; };
          while (cap() * 1080 / W < 30.1) { px += W / 2160; ctx.font = `${weight} ${px}px "${family}"`; }
          metrics.keyLineCapAt1080 = cap() * 1080 / W;
          metrics.keyLineWidthFraction = ctx.measureText(text).width / W;
          if (metrics.keyLineWidthFraction > .8) {
            metrics.keyLineWrapped = true;
            ctx.fillText('Chơi ngay trên web', W / 2, H * (y - .022));
            ctx.fillText('điện thoại và máy tính', W / 2, H * (y + .022));
          } else ctx.fillText(text, W / 2, H * y);
        } else ctx.fillText(text, W / 2, H * y);
        save(`endcard_line${i}`);
      }
      ctx = init();
      for (const id of ['endcard_wash', ...lines.map((_, i) => `endcard_line${i}`)]) {
        const img = new Image(); img.src = 'data:image/png;base64,' + images[id]; await img.decode(); ctx.drawImage(img, 0, 0);
      }
      save('endcard');
      ctx = init();
      const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#253668'); bg.addColorStop(1, '#101630');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center'; ctx.fillStyle = '#f9e5ad'; ctx.font = `800 ${W * .085}px "Baloo 2"`;
      ctx.fillText('Tri ân thầy cô', W / 2, H * .43);
      ctx.fillStyle = '#e2e7fa'; ctx.font = `600 ${W * .029}px "Be Vietnam Pro"`;
      ctx.fillText('Đoạn trường học đang được ghép', W / 2, H * .50);
      ctx.fillStyle = '#aab8dc'; ctx.font = `600 ${W * .023}px "Be Vietnam Pro"`;
      ctx.fillText('Bản duyệt hình • 00:00–00:20', W / 2, H * .55);
      save('placeholder');
      for (const [id, text] of Object.entries(labels)) {
        ctx = init(panelHeight); const k = W / 2160;
        ctx.font = `600 ${42 * k}px "Be Vietnam Pro"`; ctx.textBaseline = 'middle';
        const x = W * .04, y = panelHeight * .86, padding = 20 * k;
        ctx.fillStyle = '#121b3bd9'; ctx.fillRect(x - padding, y - 35 * k, ctx.measureText(text).width + 2 * padding, 70 * k);
        ctx.fillStyle = '#f9e5ad'; ctx.fillText(text, x, y); save(id);
      }
      return { images, metrics };
    }, { width, height, panelHeight, labels });
    for (const [id, png] of Object.entries(result.images)) fs.writeFileSync(path.join(out, id + '.png'), Buffer.from(png, 'base64'));
    fs.writeFileSync(path.join(out, 'metrics.json'), JSON.stringify(result.metrics, null, 2) + '\n');
    return { endcard: path.join(out, 'endcard.png'), endcardLayers: ['endcard_wash', ...Array.from({ length: 5 }, (_, i) => `endcard_line${i}`)].map((id) => path.join(out, id + '.png')), placeholder: path.join(out, 'placeholder.png'), captions: Object.fromEntries(Object.keys(labels).map((id) => [id, path.join(out, id + '.png')])) };
  } finally { if (browser) await browser.close(); await server.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2), get = (k, d) => a.includes(k) ? a[a.indexOf(k) + 1] : d;
  const [width, height] = get('--size', '810x1080').split('x').map(Number);
  await renderOverlays({ build: get('--build', 'E/dist'), out: get('--out', 'E/overlays'), width, height, panelHeight: Math.round(height * 936 / 2880), captions: a.includes('--captions') });
}
