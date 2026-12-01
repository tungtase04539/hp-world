// QUÁN HOA: five open flower kiosks. Original canvas flowers and roof kit,
// frozen metre proxies from the owner survey; no commercial inscriptions.
import * as THREE from 'three';
import { rng, vnRoof, HI, lod, material } from './kit.js';

const _textures = new Map();
function doubleMaterial(key) {
  const id = 'qh_' + key;
  if (!_textures.has(id)) { const m = material(key).clone(); m.side = THREE.DoubleSide; m.name = id; _textures.set(id, m); }
  return _textures.get(id);
}
function painted(key, w, h, paint, cutout = false) {
  if (_textures.has(key)) return _textures.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = HI ? 8 : 4;
  if (!cutout) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const m = new THREE.MeshLambertMaterial({ map: t, alphaTest: cutout ? .4 : 0, side: cutout ? THREE.DoubleSide : THREE.FrontSide });
  m.name = key; _textures.set(key, m); return m;
}
function paving() {
  return painted('qh_pave', 128, 128, (g, w, h) => {
    for(let y=0;y<2;y++)for(let x=0;x<2;x++) {
      g.fillStyle=(x+y)%2?'#a65e4b':'#a8a69d';g.fillRect(x*w/2,y*h/2,w/2,h/2);
      g.strokeStyle='#74746c';g.lineWidth=1;g.strokeRect(x*w/2+.5,y*h/2+.5,w/2-1,h/2-1);
    }
  });
}
function flowers() {
  return painted('qh_flowers', HI ? 1024 : 512, HI ? 1024 : 512, (g, w, h) => {
    const cw = w / 10, ch = h / 3, R = rng(0xa110), css = v => '#' + v.toString(16).padStart(6, '0');
    for (let row = 0; row < 3; row++) for (let i = 0; i < 10; i++) {
      g.save(); g.translate(i * cw, row * ch); g.scale(cw, ch);
      g.lineWidth = .025; g.strokeStyle = '#3d602b';
      for (let j = 0; j < 24; j++) {
        const a = R() * Math.PI * 2, rr = Math.sqrt(R()) * .4;
        const x = .5 + Math.cos(a) * rr, y = row === 1 ? .12 + R() * .65 : .48 + Math.sin(a) * rr * .65;
        g.beginPath(); g.moveTo(.5, .96); g.quadraticCurveTo(x, .7, x, y); g.stroke();
        g.fillStyle = j % 2 ? '#4f7a32' : '#294d24'; g.beginPath(); g.ellipse(x, y + .09, .11, .035, -.4, 0, Math.PI * 2); g.fill();
      }
      const n = row === 2 ? 54 : 28;
      for (let j = 0; j < n; j++) {
        const a = R() * Math.PI * 2, r = row === 2 ? .25 + R() * .14 : Math.sqrt(R()) * .31;
        const x = .5 + Math.cos(a) * r, y = row === 1 ? .09 + R() * .64 : .44 + Math.sin(a) * r;
        const gr = g.createRadialGradient(x - .018, y - .025, .005, x, y, .075);
        gr.addColorStop(0, j % 5 ? css(FLOWER[i]) : '#fff2c9'); gr.addColorStop(.65, css(FLOWER[i])); gr.addColorStop(1, '#633c35');
        g.fillStyle = gr;
        for (let p = 0; p < 5; p++) { const a = p * Math.PI * 2 / 5; g.beginPath(); g.ellipse(x + .028 * Math.cos(a), y + .028 * Math.sin(a), .032, .026, a, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = '#e8c36b'; g.beginPath(); g.ellipse(x, y, .012, .012, 0, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    }
  }, true);
}
function flowerCard(B, x, z, y, w, h, col, row = 0, cross = true) {
  const keep = B.mk, color = B.c, u0 = col / 10 + .001, u1 = (col + 1) / 10 - .001, v0 = 1 - (row + 1) / 3 + .001, v1 = 1 - row / 3 - .001;
  B.use('qh_flowers', flowers());
  const uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  B.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], uv);
  if (cross) B.quad([x, y, z + w / 2], [x, y, z - w / 2], [x, y + h, z - w / 2], [x, y + h, z + w / 2], uv);
  B.mat(keep); B.c = color;
}

// màu (sRGB) — chỉnh theo ảnh pano_407 h270 (mái đỏ nâu bạc màu, cột nâu sẫm, ô dù đỏ son bạc nắng)
const TILE = 0x94503e, TILE_RIDGE = 0x6c362a, POST = 0x5c3224, BEAM = 0x4c2a1e, UNDER = 0x4a2e22, RACK = 0x6e4c34;
const PAVE_RED = 0xa8746a, PAVE_GREY = 0xaaa49c;   // ảnh: đỏ hồng bạc + ô xám, tương phản THẤP
const FLOWER = [0xc8202a, 0xe0507a, 0xf2c830, 0xf0ece0, 0x8a4aa8, 0xf07a28, 0xd83a3a, 0xf4a0b8, 0xffffff, 0xe8d24a];
const LEAF = [0x3d6a2a, 0x4f7a32, 0x2f5a26];
// ô dù bạc nắng (ảnh pano_407 h315: sọc màu nhạt, xanh-trắng, hồng) — không dùng màu cơ bản bão hoà
const UMB_RED = [0xb0343a], UMB_PINK = [0xc8646c], UMB_STRIPE = [0xc0484c, 0x5a9a6a, 0x5a7ab8, 0xd8c070], UMB_BW = [0x6a94c4, 0xe8e8e2];

// bố cục dọc trục dài (x local, NAM → BẮC sau khi lật dấu), D = sâu ki-ốt (theo +Z)
const KIOSKS = [
  { x: -19.6, L: 8.4, D: 4.9, kind: 'flowers' },
  { x: -8.9, L: 5.4, D: 4.8, kind: 'flowers' },
  { x: 1.0, L: 5.4, D: 4.8, kind: 'flowers' },
  { x: 10.9, L: 6.4, D: 4.8, kind: 'flowers' },
  { x: 20.4, L: 5.2, D: 4.6, kind: 'flowers' },
];
const KZ = -0.55;          // tâm ki-ốt lùi về phía tây (mặt trước còn ≈ 1,6 m cho ô dù/vòng hoa)
const EAVE = 2.45, RISE = 1.95, OVER = 0.78;

export default {
  build(k) {
    k.frameOBB();
    const B = k.builder();
    B.use('qh_flat', doubleMaterial('flat'), { raw: false });
    B.use('qh_wood', doubleMaterial('wood'), { tile: 1.5, raw: false });
    const mat = B.mat, box = B.box;
    B.mat = function(key) { return mat.call(this, key === 'flat' || key === 'wood' ? 'qh_' + key : key); };
    // Nan/que chân sạp và mặt kệ mỏng ≤6 cm: thẻ hai mặt, giữ kích thước và
    // pháp tuyến bắt sáng. Cột chính/giằng/mái/quầy dày vẫn là khối có thể tích.
    B.box = function(x, y, z, w, h, d, opt = {}) {
      if (opt.ry || Math.min(w, h, d) > .06) return box.call(this, x, y, z, w, h, d, opt);
      const X = w/2, Y = h/2, Z = d/2;
      if (h <= .06) this.quad([x-X,y+Y,z+Z],[x+X,y+Y,z+Z],[x+X,y+Y,z-Z],[x-X,y+Y,z-Z]);
      else {
        this.quad([x-X,y-Y,z],[x+X,y-Y,z],[x+X,y+Y,z],[x-X,y+Y,z]);
        this.quad([x,y-Y,z+Z],[x,y-Y,z-Z],[x,y+Y,z-Z],[x,y+Y,z+Z]);
      }
      return this;
    };
    const o = k.obb, hu = o.hu, hv = o.hv;
    // dấu trục: ki-ốt 0 phải nằm ở đầu NAM (z thế giới lớn hơn)
    const S = k.toWorld(10, 0)[1] > k.toWorld(-10, 0)[1] ? -1 : 1;
    const R = rng(0x9a11);
    let nk = 0;

    // ---------- NỀN LÁT: gạch đỏ + ô xám (ảnh: đỏ hồng, lưới ô xám) ----------
    const px0 = -hu - 0.3, px1 = hu + 0.3, pz0 = -hv - 0.3, pz1 = hv + 0.3, PY = 0.065;
    B.ao = false; B.lodTier('core').color(0xffffff);
    {
      const P = .9, w = px1 - px0, h = pz1 - pz0;
      B.use('qh_pave', paving());
      B.quad([px0, PY, pz1], [px1, PY, pz1], [px1, PY, pz0], [px0, PY, pz0], [[-.2/P, (h-.2)/P], [(w-.2)/P, (h-.2)/P], [(w-.2)/P, -.2/P], [-.2/P, -.2/P]]);
    }
    B.lodTier('core'); B.ao = true;

    // ---------- 5 KI-ỐT ----------
    for (const K of KIOSKS) {
      const cx = K.x * S;
      B.push().translate(cx, 0, KZ);
      kiosk(B, K, R, nk++);
      B.pop();
      const ex = K.L / 2 + 0.05, ez = K.D / 2 + 0.05;
      // Collide with the rear rack and slim posts, leaving the open kiosk usable.
      k.solid([[cx-ex+.25,KZ-ez+.10],[cx+ex-.25,KZ-ez+.10],[cx+ex-.25,KZ-ez+.90],[cx-ex+.25,KZ-ez+.90]],1.25);
      for(const dx of [-K.L/2+.12,K.L/2-.12])for(const dz of [-K.D/2+.12,K.D/2-.12])k.collider(cx+dx,KZ+dz,.12);
    }

    // All five roofs remain readable. Public circulation uses the gaps; no
    // umbrellas, awnings, commercial boards or unrelated market goods.
    const UMBS = [];
    // ---------- CÂY BÓNG MÁT trùm dãy ki-ốt (FIXER v1 — ảnh pano_407 h270/h315: ki-ốt nằm dưới tán cây cao, thân cây giữa các sạp;
    // bản đầu dãy trơ nắng). Thân ở khe SAU giữa các ki-ốt (sau ô dù) + 2 cây mép trước + 1 cây đầu nam; xếp hàng hệ cây instanced
    // (k.plant → trees.js, collider 0,55 tự thêm; cây lọt lòng đường bị trees.js dời/bỏ).
    const TREES = [[-19.6, -4.6, 16], [-8.9, -4.6, 15], [1.0, -4.6, 16.5], [10.9, -4.6, 15], [-25.6, -1.2, 14.5], [-13.5, 4.9, 15.5], [5.75, 4.9, 14]];
    for (const [x, z, h] of TREES) k.plant('xacu', x * S, z, { h, r: 7.4, exact: 1, big: 1, wash: 1, full: 1 });
    // Only 230/250 triangles of thin racks: share the structural wood call.
    // Keep every vertex; these small supports can remain with the kiosk at distance.
    const wood=B.bufs.get('qh_wood|core'),racks=B.bufs.get('qh_wood|near');
    if(wood&&racks){const offset=wood.p.length/3;for(const field of ['p','n','c','u'])wood[field].push(...racks[field]);for(const i of racks.i)wood.i.push(i+offset);B.bufs.delete('qh_wood|near');}
    B.clean(1e-6);
    // Curved roof tips can leave unused zero-normal seam vertices. Compact the
    // actual indexed mesh after cleaning; do not exempt them from the audit.
    for(const b of B.bufs.values()) {
      const used=[...new Set(b.i)],map=new Map(used.map((v,i)=>[v,i]));
      for(const [field,size]of [['p',3],['n',3],['c',3],['u',2]])b[field]=used.flatMap(i=>b[field].slice(i*size,i*size+size));
      b.i=b.i.map(i=>map.get(i));
    }
    return { entrance: { point: k.toWorld(0, KZ + KIOSKS[2].D / 2), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }, /* LMSIGN1: central kiosk frontage */ kiosks: KIOSKS.length, umbrellas: UMBS.length, goods: 0, fans: 0, south: S, trees: TREES.length, flowerKiosks: KIOSKS.map(K=>({x:K.x*S,z:KZ,L:K.L,D:K.D,kind:K.kind,buckets:HI?12:9})), eave:EAVE, rise:RISE, pitch:.45 };
  },
};

// ---------- MỘT KI-ỐT (toạ độ ki-ốt: x dọc dải, +z = mặt trước) ----------
function kiosk(B, K, R, idx) {
  const { L, D, kind } = K, px = L / 2 - 0.12, pz = D / 2 - 0.12;
  // cột gỗ vuông mảnh + chân đá
  const posts = [[-px, -pz], [px, -pz], [px, pz], [-px, pz]];
  if (L > 6) posts.push([0, -pz], [0, pz]);
  for (const [x, z] of posts) {
    B.mat('wood').color(POST); B.box(x, EAVE / 2, z, 0.14, EAVE, 0.14, { skip: ['bottom'] });
    B.mat('flat').color(0x8f8a80); B.box(x, 0.09, z, 0.24, 0.18, 0.24, { skip: ['bottom'] });
  }
  // giằng đầu cột 4 phía (xà) + xà giữa đỡ nóc
  B.mat('wood').color(BEAM);
  B.box(0, EAVE - 0.1, -pz, 2 * px + 0.2, 0.2, 0.12); B.box(0, EAVE - 0.1, pz, 2 * px + 0.2, 0.2, 0.12);
  B.box(-px, EAVE - 0.1, 0, 0.12, 0.2, 2 * pz); B.box(px, EAVE - 0.1, 0, 0.12, 0.2, 2 * pz);
  if (HI) B.box(0, EAVE + 0.02, 0, 0.1, 0.12, 2 * pz);
  // mái chảy 4 dốc, đao cong nhẹ (ảnh: góc mái hơi vểnh, không đao cao như đình)
  const roof = vnRoof(B, -px - 0.07, -pz - 0.07, px + 0.07, pz + 0.07, EAVE, {
    rise: RISE, over: OVER, lift: 0.26, flare: 0.16, sag: 0.1, ridgeK: L > 6 ? 0.42 : 0.24,
    color: TILE, under: UNDER, thick: 0.1, ns: HI ? 4 : 2, nt: HI ? 2 : 1,
  });
  ridge(B, roof);
  // Three open stepped racks and at least six buckets per kiosk in every
  // tier. The atlas keeps red, pink, yellow, cream and purple flower heads.
  B.lodTier('near').mat('wood').color(RACK);
  const rw=2*px-.5;
  for(let t=0;t<3;t++)B.box(0,.38+t*.32,-pz+.28+t*.38,rw,.05,.34);
  for(const sx of [-1,1])B.box(sx*rw/2,.50,-pz+.65,.05,1,.90);
  B.mat('flat');
  const nb=HI?3:2;
  for(let t=0;t<3;t++)for(let i=0;i<nb;i++)bucket(B,-rw/2+(i+.5)*rw/nb,-pz+.28+t*.38,.35+t*.32,R);
  B.mat('wood').color(RACK);B.box(0,.42,pz-.5,2*px-.8,.06,.55);
  for(const sx of [-1,1])B.box(sx*(px-.6),.21,pz-.5,.05,.42,.5);
  B.mat('flat');for(let i=0;i<3;i++)bucket(B,-px+.65+i*(2*px-1.3)/2,pz-.5,.45,R);
  B.lodTier('core');
}

// BỜ NÓC (ngói, sẫm hơn mặt mái) + 4 bờ dải theo đường hông + 2 đầu nóc hất nhẹ (ảnh: đầu nóc vểnh ngắn)
function ridge(B, roof, w = 0.22) {
  B.mat('tileVN').color(TILE_RIDGE);
  const { R0, R1, yr } = roof;
  let dx = R1[0] - R0[0], dz = R1[2] - R0[2]; const L = Math.hypot(dx, dz);
  if (L < 1e-3) { dx = 1; dz = 0; } else { dx /= L; dz /= L; }
  const ry = Math.atan2(-dz, dx);
  B.box((R0[0] + R1[0]) / 2, yr + 0.07, (R0[2] + R1[2]) / 2, L + w, 0.24, w, { ry });
  const n = HI ? 4 : 1;
  const strap = pts => { for (let j = 0; j < pts.length - 1; j++) {
    const a=pts[j],b=pts[j+1],dx=b[0]-a[0],dz=b[2]-a[2],L=Math.hypot(dx,dz)||1,ox=-dz/L*w*.36,oz=dx/L*w*.36;
    B.quad([a[0]-ox,a[1],a[2]-oz],[b[0]-ox,b[1],b[2]-oz],[b[0]+ox,b[1],b[2]+oz],[a[0]+ox,a[1],a[2]+oz]);
  } };
  // Dải ngói phủ hông mái có mặt trên, cạnh đã nằm trong mặt ngói bên dưới.
  for (let i=0;i<4;i++){const pts=[];for(let j=0;j<=n;j++)pts.push(roof.surf(i,0,j/n,.05));strap(pts);}
  for (const [P,sg] of [[R0,-1],[R1,1]]) {
    const c=[];for(let j=0;j<=3;j++){const t=j/3;c.push([P[0]+dx*sg*(.05+.32*t),yr+.1+.32*t*t,P[2]+dz*sg*(.05+.32*t)]);}
    B.tube(c,t=>w*(.5-.22*t),HI ? 4 : 3);
  }
}

// Ô DÙ CHỢ: trụ + tán 8 múi (mặt trên + mặt dưới) + diềm rủ; cols lặp theo múi
function umbrella(B, x, z, r, h, cols) {
  B.mat('flat').color(0xd0d0c8); B.cyl(x, z, 0, h + 0.12, 0.025, 0.025, 4);
  B.color(0x6a6a66); B.box(x, .06, z, .44, .12, .44, { skip: ['bottom'] });   // đế
  const n = 8, hr = h - 0.55;
  for (let s = 0; s < n; s++) {
    const a0 = s / n * Math.PI * 2, a1 = (s + 1) / n * Math.PI * 2;
    B.color(cols[s % cols.length]);
    B.poly([[x + r * Math.cos(a0), hr, z + r * Math.sin(a0)], [x, h, z], [x + r * Math.cos(a1), hr, z + r * Math.sin(a1)]]);
    B.lathe(x, z, [[r * 1.002, hr - 0.2], [r * 1.002, hr]], 1, { a0, a1, facets: true });
  }
}
// xô hoa: xô nhựa/tôn + bó hoa (vòm thấp nhiều màu) + viền lá
function bucket(B, x, z, y, R) {
  const sc = .8 + R() * .5, tall = R() < .3;
  B.color([0x6a8aa0, 0x8a8a86, 0x3a5a8a, 0xb0b0a8][Math.floor(R() * 4)]); B.cyl(x, z, y, y + .26, .12, .15, HI ? 4 : 3);
  R(); // giữ chuỗi bố trí/xác suất màu của base
  flowerCard(B, x, z, y + .24, .42 * sc, (tall ? .9 : .56) * sc - .2, Math.floor(R() * FLOWER.length), tall ? 1 : 0);
}
// vòng hoa (đĩa hoa tròn trên giá 3 chân) — mặt quay ra +z
function wreath(B, x, z, r, R) {
  const WR = [0xc8202a, 0xd83a3a, 0xf0ece0, 0xf2c830, 0xe0507a, 0x3a6ab0], yc = 0.75 + r, c1 = WR[Math.floor(R() * WR.length)], c2 = R() < 0.6 ? 0xf4f0e6 : WR[Math.floor(R() * WR.length)];
  B.color(0x4f7a32);
  B.push().translate(x, 0, z);
  B.push().rotateZ(0.12); B.box(-0.2, 0.62, 0, 0.03, 1.25, 0.03); B.pop();
  B.push().rotateZ(-0.12); B.box(0.2, 0.62, 0, 0.03, 1.25, 0.03); B.pop();
  B.push().rotateX(0.25); B.box(0, 0.6, -0.15, 0.03, 1.2, 0.03); B.pop();
  flowerCard(B, 0, 0, yc - r, r * 2, r * 2, Math.max(0, FLOWER.indexOf(c1)), 2, false);
  B.pop();
}
function potPlant(B, x, z, R) {
  B.color(0x8a5a3a); B.cyl(x, z, 0, 0.35, 0.18, 0.24, lod(5, 4));
  const h = 0.6 + R() * 0.7;
  B.color(LEAF[Math.floor(R() * LEAF.length)]); B.lathe(x, z, [[0.001, 0.3], [0.32, 0.3 + h * 0.35], [0.26, 0.3 + h * 0.8], [0.001, 0.3 + h]], lod(6, 4));
  if (R() < 0.5) { B.color(FLOWER[Math.floor(R() * 3)]); B.lathe(x, z, [[0.22, 0.35 + h * 0.5], [0.27, 0.3 + h * 0.62], [0.001, 0.32 + h * 0.85]], lod(6, 4)); }
}
function disc(B, x, y, z, r, col) {
  B.color(col); const n=lod(10,8), P=[];
  for(let i=0;i<n;i++){const a=i/n*Math.PI*2;P.push([x+Math.cos(a)*r,y+Math.sin(a)*r,z+.015]);}
  B.poly(P); // quạt nan là một mặt mỏng hai phía, không phải ba vòng tiện đặc
}
function lantern(B, x, y, z, col) {
  B.color(0x302a24); B.box(x, y + 0.42, z, 0.015, 0.25, 0.015);
  B.color(col); B.lathe(x, z, [[0.001, y], [0.12, y + 0.04], [0.16, y + 0.15], [0.12, y + 0.27], [0.001, y + 0.3]], lod(5, 4));
}
function basket(B, x, z, y, R) {
  B.color([0xb08a52, 0x9a7444, 0xc8a464][Math.floor(R() * 3)]);
  B.lathe(x, z, [[0.12, y], [0.24, y + 0.16], [0.26, y + 0.2]], lod(6, 4), { cap: false });
  B.lathe(x, z, [[0.25, y + 0.19], [0.23, y + 0.15], [0.11, y + 0.01]], lod(6, 4));
}
// chồng ghế nhựa (khối thấp xếp chồng)
function stools(B, x, z, col, n) {
  B.color(col);
  B.box(x, 0.22 + (n - 1) * 0.04, z, 0.32, 0.44 + (n - 1) * 0.08, 0.32, { skip: ['bottom'] });
}
// sao vàng 5 cánh phẳng (mặt +z; back = mặt −z)
function star(B, x, y, z, r, back = false) {
  const st = [];
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.4 : r; st.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
  for (let i = 0; i < 10; i++) { const a = st[i], b = st[(i + 1) % 10], T = [[x, y, z], [a[0], a[1], z], [b[0], b[1], z]]; B.poly(back ? [T[0], T[2], T[1]] : T); }
}
