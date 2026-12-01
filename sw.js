// Service Worker — file NẶNG & BẤT BIẾN (GLB, HDR, bin): tải nhanh + không tải lại,
// nhưng TỰ CẬP NHẬT khi asset đổi (stale-while-revalidate) để không kẹt bản cũ.
// Mục tiêu: lần đầu tải xong lưu trong máy → lần sau hiện đủ NGAY; nếu asset trên CDN
// đã đổi thì lần tải kế tiếp tự lấy bản mới ngầm. KHÔNG cache HTML/JS/CSS.
const CACHE = 'hpworld-heavy-v3';           // ĐỔI version này mỗi khi muốn xoá sạch cache cũ
// GLB quá khổ trên Cloudflare tải theo phần `x.glb.part<i>?v=<SHA>&p=<cỡ phần>` (js/glbparts.js) — cũng là tệp nặng bất biến.
const HEAVY = /\.(glb|hdr|bin|ktx2)(\.part\d+)?(\?|$)/i;

// Wait for existing tabs to close before activation deletes their cache.
self.addEventListener('install', () => {});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE && k.startsWith('hpworld-')) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !HEAVY.test(req.url)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    // URL jsDelivr ghim COMMIT SHA là BẤT BIẾN → cache-first tuyệt đối, KHÔNG revalidate (trước đây mỗi lần vào
    // game lại tải ngầm toàn bộ ~240MB GLB dù nội dung không thể đổi — kiểm toán 2026-09-05).
    if (hit && /cdn\.jsdelivr\.net\/gh\/[^/]+\/[^/@]+@[0-9a-f]{7,40}\//.test(req.url)) return hit;
    // Cloudflare Pages (js/assets.js ASSET_SRC 'pages'): GLB cùng origin kèm ?v=<ASSETS_SHA> — cũng bất biến theo SHA; phần GLB
    // bất biến theo SHA × cỡ phần (&p=<byte>, js/glbparts.js) — đổi GLB_PART_BYTES là URL mới, không bao giờ trả part0 cỡ cũ.
    if (hit && new URL(req.url).origin === self.location.origin && /\.glb(\?v=[0-9a-f]{7,40}|\.part\d+\?v=[0-9a-f]{7,40}&p=\d+)$/i.test(req.url)) return hit;
    // URL theo nhánh (raw.githubusercontent) có thể đổi → stale-while-revalidate như cũ
    const fetching = fetch(req).then((res) => {
      if (res && (res.ok || res.type === 'opaque')) e.waitUntil(cache.put(req, res.clone()).catch(() => {}));
      return res;
    }).catch(() => null);
    // có cache thì trả ngay (nhanh); đồng thời cập nhật ngầm cho lần sau
    if (hit) { e.waitUntil(fetching); return hit; }
    const res = await fetching;
    return res || Response.error();
  })());
});

self.addEventListener('push', e => {
  let message={};try{message=e.data?.json()||{};}catch{}
  const allowed=['event','guild_race','gift'];
  if(!allowed.includes(message.kind)) return;
  e.waitUntil(self.registration.showNotification(String(message.title||'Phố Cảng').slice(0,100),{
    body:String(message.body||'').slice(0,300),icon:'./assets/brand/icon-192.png',badge:'./assets/brand/icon-192.png',tag:'phocang-'+message.kind,data:{url:'./'},
  }));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async clients=>{
    const existing=clients.find(c=>new URL(c.url).origin===self.location.origin);
    if(existing) return existing.focus();
    return self.clients.openWindow(e.notification.data?.url||'./');
  }));
});
