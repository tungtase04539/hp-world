// Đảo giữa vòng xuyến Ngô Quyền, theo chuỗi way OSM của đường Lê Hồng Phong/Đà Nẵng.
// Bán kính đảo 14 m: nhỏ hơn bán kính tim đường ~38 m, không dựng mặt đường trùng roadNet.
export default {
  build(k) {
    k.frame(1444,-441,0);
    const B=k.builder();
    const n=k.hi ? 32 : 16;
    const ring=Array.from({length:n},(_,i)=>{const a=i*2*Math.PI/n;return [14*Math.cos(a),14*Math.sin(a)];});
    B.mat('stone').color(0xa6a49d).prism(ring,0,0.38);
    B.mat('flat').color(0x568064).lathe(0,0,[[11.9,0.38],[11.5,0.7],[0.1,0.85]],n);
    // Tác phẩm trừu tượng tự thiết kế, không mô phỏng biển hiệu hay tượng người thật.
    B.mat('stone').color(0x999f9c).box(0,1.6,0,5.6,1.5,5.6);
    B.mat('flat').color(0x748c91).lathe(0,0,[[2,2.3],[1.3,5.8],[0.3,7.4]],k.seg(16));
    if(k.hi) for(let i=0;i<8;i++) {
      const a=i*Math.PI/4,x=Math.cos(a)*9,z=Math.sin(a)*9;
      B.mat('flat').color(i%2?0xe1d7b0:0xc6d0b2).lathe(x,z,[[0.8,0.7],[0.9,1.05],[0.5,1.25]],k.seg(8));
    }
    k.solid(ring,1.3);
    return { source:'osm road geometry', center:[1444,-441], radius:14 };
  },
};
