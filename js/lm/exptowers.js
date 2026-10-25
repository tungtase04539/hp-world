// Hai tháp nổi bật dọc Lê Hồng Phong. Footprint Overture/OSM; OSM num_floors = 39 và 45.
// Chiều cao = tầng × 3,3 m (ước tính, nguồn chưa ghi height). Màu/vật liệu không mang nhận diện kinh doanh.
import { EXP_TOWER_39, EXP_TOWER_45 } from './exp_data.js';

export default {
  build(k) {
    k.frame(2875, 1350, 0);
    const B = k.builder();
    const specs = [[EXP_TOWER_39, 39, 0xb8c5c5], [EXP_TOWER_45, 45, 0xaebbbf]];
    for (const [worldP, floors, color] of specs) {
      const P = worldP.map(([x,z]) => k.toLocal(x,z));
      const H = floors * 3.3;
      B.mat('stucco').color(color).prism(P, 0, H);
      B.mat('stone').color(0x767e82).prism(P, 0, 5.6, { top: false });
      B.mat('flat').color(0x5d696e).prism(P, H, H + 1.2, { top: false });
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i+1)%P.length];
        const L = Math.hypot(b[0]-a[0],b[1]-a[1]);
        if (L < 4) continue;
        B.push(); B.onWall(a,b);
        const step = k.hi ? 1 : 3;
        for (let f = 2; f < floors-1; f += step) {
          const y0 = f * 3.3 + 0.55, y1 = Math.min((f+step)*3.3-0.45, H-0.65);
          B.mat('glass').color(f % 4 === 0 ? 0x91abb5 : 0x819ca8);
          const bays = Math.max(1, Math.floor(L/(k.hi ? 4 : 8)));
          for (let j=0;j<bays;j++) {
            const x0=j*L/bays+0.28,x1=(j+1)*L/bays-0.28;
            if (x1>x0) B.quad([x0,y0,0.1],[x1,y0,0.1],[x1,y1,0.1],[x0,y1,0.1],[[0,0],[0.49,0],[0.49,1],[0,1]]);
          }
        }
        B.pop();
      }
      k.solid(P, H+1.2);
    }
    return { source: 'Overture/OSM', floors: [39,45], heightEstimate: true };
  },
};
