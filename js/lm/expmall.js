// Trung tâm thương mại vùng mở rộng. Footprint Overture/OSM: 338 × 226 m bao ngoài, 31 đỉnh.
// Mặt đứng là thiết kế thủ tục trung tính: không sao chép nhận diện kinh doanh.
export default {
  build(k) {
    k.frame(0, 2830, 0);
    const P = k.polyLocal();
    const B = k.builder();
    const HI = k.hi;
    // Khối chính theo đa giác thật; chiều cao ước tính ba tầng vì nguồn footprint không có height.
    B.mat('stucco').color(0xd6d9d5).prism(P, 0, 15.6);
    B.mat('stone').color(0x989c98).prism(P, 0, 0.7, { top: false });
    // Mái thấp và gờ viền: giữ đường bao thật, không tăng footprint đáng kể.
    B.mat('flat').color(0x79858b).prism(P, 15.6, 16.3, { top: false });
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 5) continue;
      const n = Math.max(1, Math.floor(L / (HI ? 5.2 : 10)));
      // Ba dải kính chạy theo từng cạnh footprint; đố dọc thưa ở TIER thấp.
      B.push(); B.onWall(a, b);
      for (const [y0, y1] of [[1.2, 4.4], [5.5, 9.1], [10.2, 13.8]]) {
        B.mat('glass').color(0x8ea4a9);
        for (let j = 0; j < n; j++) {
          const x0 = j * L / n + 0.22, x1 = (j + 1) * L / n - 0.22;
          if (x1 <= x0) continue;
          B.quad([x0,y0,0.08],[x1,y0,0.08],[x1,y1,0.08],[x0,y1,0.08],[[0,0],[0.49,0],[0.49,1],[0,1]]);
        }
        B.mat('flat').color(0xb7c0c1).box(L/2,y1+0.12,0.13,L,0.13,0.22);
      }
      B.pop();
    }
    // Sảnh chung tại cánh nam; chữ chung loại hình công trình, canvas do kit tự vẽ.
    const a = P[30], b = P[0];
    B.push(); B.onWall(a, b);
    B.mat('stone').color(0xbfc3bf).box(52,4.5,1.1,55,0.5,2.2);
    // Recessed glazing and sliding-door frame, all within the neutral canopy.
    B.mat('glass').color(0x78999f).box(52,1.7,0.18,5.6,3.4,0.18);
    B.mat('flat').color(0xb7c0c1);
    for(const x of [49.2,52,54.8])B.box(x,1.7,0.32,0.12,3.4,0.14);
    B.box(52,3.45,0.32,5.8,0.14,0.14);
    B.use('expmall_sign', k.sign('TRUNG TÂM THƯƠNG MẠI', { w: 1024, h: 128, bg: '#48575c', fg: '#f1f2ec', serif: false, border: '#a7b3b5' }));
    B.quad([38,5.1,1.25],[66,5.1,1.25],[66,7.2,1.25],[38,7.2,1.25],[[0,0],[1,0],[1,1],[0,1]]);
    B.pop();
    k.solid(P, 16.3);
    return { source: 'Overture/OSM', footprint: '338 × 226 m', heightEstimate: true };
  },
};
