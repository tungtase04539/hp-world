// Youth palace and public precinct, PHOTOREF_1411. All geometry is original.
// One merged draw owns the entire new monument square, including its palms.
import { part,rectangle,circle,pane,stairFlight,signAtlas,signQuad,PALETTE,finishMeshes }  from './viettiep.js';

// A concave public-parcel outline, following the youth site, narrow public walk,
// square and avenue verge. It neither claims a bounding box nor the hospital.
export { CVHKHU_SITE } from './cvhkhu_site.js';
const C={beige:0xe4e0cd,glass:0x6bb5ae,mullion:0x779e99,gold:0xdac174,
  pink:0xcd91b2,blue:0x6196be,red:0xc32935,brown:0xa17b50,green:0x326646};

function arch(B,cx,y,z,r,thickness,depth,n,{inner=true,outer=true}={}) {
  for(let i=0;i<n;i++) {
    const a=i*Math.PI/n,b=(i+1)*Math.PI/n;
    const p=(r,t,d)=>[cx+r*Math.cos(t),y+r*Math.sin(t),z+d];
    B.quad(p(r,a,0),p(r,b,0),p(r+thickness,b,0),p(r+thickness,a,0));
    B.quad(p(r+thickness,a,-depth),p(r+thickness,b,-depth),p(r,b,-depth),p(r,a,-depth));
    if(inner)B.quad(p(r,a,-depth),p(r,b,-depth),p(r,b,0),p(r,a,0));
    if(outer)B.quad(p(r+thickness,a,0),p(r+thickness,b,0),p(r+thickness,b,-depth),p(r+thickness,a,-depth));
  }
}
function leaf(B,x,y,z,w,h,tilt=0) {
  B.push().translate(x,y,z).rotateZ(tilt);
  const p=[[0,-h/2],[w*.48,-h*.18],[w*.42,h*.18],[0,h/2],[-w*.42,h*.18],[-w*.48,-h*.18]];
  B.flatPolyZ(p,.22);
  B.push().rotateY(Math.PI).flatPolyZ(p,.22).pop();
  for(let i=0;i<p.length;i++) {
    const a=p[i],b=p[(i+1)%p.length];
    B.quad([a[0],a[1],-.22],[b[0],b[1],-.22],[b[0],b[1],.22],[a[0],a[1],.22]);
  }
  B.pop();
}
function flower(B,x,y,z,color) {
  B.color(color);
  for(let i=0;i<5;i++) {
    const a=i*Math.PI*2/5;
    leaf(B,x+Math.sin(a)*.64,y+Math.cos(a)*.64,z,.86,1.58,-a);
  }
  B.color(0xf2d17b).push().translate(x,y,z+.24).rotateX(Math.PI/2);
  B.lathe(0,0,[[.38,0],[.38,.13]],6,{cap:true,capBottom:true});B.pop();
}
function taperedPier(B,x) {
  const ring=(w,d,y)=>[[-w/2+.16,-d/2],[w/2-.16,-d/2],[w/2,-d/2+.16],[w/2,d/2-.16],
    [w/2-.16,d/2],[-w/2+.16,d/2],[-w/2,d/2-.16],[-w/2,-d/2+.16]].map(([u,v])=>[x+u,y,v]);
  const bottom=ring(1.5,1.4,0),top=ring(.92,1.12,7.2);
  for(let i=0;i<8;i++){const j=(i+1)%8;B.quad(bottom[j],bottom[i],top[i],top[j]);}
  B.poly(top.slice().reverse());
}
function facadeQuad(B,atlas,points,tile) {
  const [u0,v0,u1,v1]=tile==='tower'?[0,.52,.60,.98]:[.64,.52,1,.98];
  B.use('cvh_signs',atlas.material).color(0xffffff);
  const ao=B.ao;B.ao=false;
  B.quad(...points,[[u0,1-v1],[u1,1-v1],[u1,1-v0],[u0,1-v0]]);
  B.ao=ao;B.mat('stucco');
}
function palm(B,x,z,high,n) {
  B.color(0x9c947b).cyl(x,z,.12,high,.22,.16,6,{cap:true});
  const leaves=n?10:7;
  for(let i=0;i<leaves;i++) {
    const a=i*Math.PI*2/leaves,dx=Math.cos(a),dz=Math.sin(a),wx=-dz*.25,wz=dx*.25;
    const p0=[x,high,z],p1=[x+dx*1.6,high+.45,z+dz*1.6],p2=[x+dx*3.5,high-1.1,z+dz*3.5];
    B.color(i%2?0x526a3a:0x435e35);
    B.quad(p0,[p1[0]+wx,p1[1],p1[2]+wz],p2,[p1[0]-wx,p1[1],p1[2]-wz]);
    B.quad(p0,[p1[0]-wx,p1[1]-.04,p1[2]-wz],p2,[p1[0]+wx,p1[1]-.04,p1[2]+wz]);
  }
}

export default {
  finishMeshes,
  build(k) {
    const parts={},atlas=signAtlas(k),exclusions=[];
    k.frame(901.25,761.5,Math.atan2(20,21));
    const Y=k.builder();Y.cvhIndex=0;
    // Photo94: the official fascia and side stairs are visible above paving.
    // world applies these exclusions only inside the active public parcel;
    // the four original whitewashed avenue trunks remain explicitly retained.
    exclusions.push(rectangle(-43,-12,65,100).map(p=>k.toWorld(...p)));
    const [gx,gz]=k.toLocal(972,775);exclusions.push(rectangle(gx-5,gz-12,gx+5,gz+12).map(p=>k.toWorld(...p)));
    part(Y,parts,'youth-forecourt',()=>Y.mat('stucco').color(0xc6c6ba).prism(rectangle(-38,25.5,23,50),.025,.065));
    part(Y,parts,'tower',()=>{
      Y.mat('stucco').color(C.beige).box(0,17.1,0,34,34.2,25,{skip:['bottom']});
      // Opaque curtain walls, with real recessed grids on two visible faces.
      pane(Y,-15.5,3.6,15.5,30.8,12.68,C.glass);
      Y.push().translate(-17.18,0,-12.0).rotateY(-Math.PI/2);
      pane(Y,0,3.6,24.5,30.8,0,C.glass);Y.pop();
      Y.color(C.mullion);
      for(let r=0;r<=10;r++) {
        const y=3.6+r*2.72;
        Y.box(0,y,12.73,31.2,.075,.08,{skip:['bottom']});
        Y.box(-17.23,y,.25,.08,.075,24.5,{skip:['bottom']});
      }
      for(let c=0;c<=13;c++)Y.box(-15.5+c*31/13,17.2,12.73,.055,27.2,.08,{skip:['bottom']});
      for(let c=0;c<=10;c++)Y.box(-17.23,17.2,-12+c*2.45,.08,27.2,.055,{skip:['bottom']});
      Y.lodTier('core').color(0xf0eee1);
      for(let i=0;i<13;i++) {
        const x=-14.3+i*2.35;
        Y.box(x,32.2,12.75,1.30,.75,.12,{skip:['bottom']});
        pane(Y,x-.53,31.94,x+.53,32.46,12.83,0x5fa9a0);
      }
      // Rounded stair/service core belongs to this tower, behind the frontage.
      Y.color(C.beige).cyl(-14,-11,0,33.9,2.0,2.0,k.hi?20:12,{cap:true});
    });
    exclusions.push(rectangle(-17.5,-13,17.5,13).map(p=>k.toWorld(...p)));
    part(Y,parts,'lower-wing',()=>{
      Y.color(C.beige).box(-10,7.6,18.4,47,15.2,13,{skip:['bottom']});
      pane(Y,-32.4,1.0,12.4,13.9,25.02,C.glass);
      for(let i=0;i<=18;i++)Y.color(C.mullion).box(-32.4+i*44.8/18,7.45,25.08,.065,12.9,.10,{skip:['bottom']});
      for(let i=1;i<6;i++)Y.box(-10,1+i*2.15,25.08,44.8,.065,.10,{skip:['bottom']});
      Y.color(C.beige).box(-10,14.6,25.18,47,1.4,.5,{skip:['bottom']});
    });
    part(Y,parts,'side-facades',()=>{
      facadeQuad(Y,atlas,[[17.04,.3,12.5],[17.04,.3,-12.5],[17.04,33.9,-12.5],[17.04,33.9,12.5]],'tower');
      facadeQuad(Y,atlas,[[17,.3,-12.54],[-17,.3,-12.54],[-17,33.9,-12.54],[17,33.9,-12.54]],'tower');
      part(Y,parts,'podium-facades',()=>{
        facadeQuad(Y,atlas,[[13.54,.3,24.9],[13.54,.3,12],[13.54,14.4,12],[13.54,14.4,24.9]],'podium');
        facadeQuad(Y,atlas,[[-33.54,.3,12],[-33.54,.3,24.9],[-33.54,14.4,24.9],[-33.54,14.4,12]],'podium');
        // The tower hides the inner rear wall; only this exposed shoulder
        // needs a panel. Its normal faces out and it clears the solid box.
        facadeQuad(Y,atlas,[[-17.05,.3,11.86],[-33.5,.3,11.86],[-33.5,14.4,11.86],[-17.05,14.4,11.86]],'podium');
      });
    });
    exclusions.push(rectangle(-33.5,12,13.5,25).map(p=>k.toWorld(...p)));
    part(Y,parts,'youth-name',()=>signQuad(Y,atlas,'youth',-10,14.6,25.46,45.8,1.3));
    part(Y,parts,'sun-relief',()=>{
      const R=10.5,z=28.0,cy=.85,cx=-10,n=k.hi?48:28;
      const outline=[[cx-R,cy],[cx+R,cy],...Array.from({length:n+1},(_,i)=>[cx+R*Math.cos(i*Math.PI/n),cy+R*Math.sin(i*Math.PI/n)])];
      Y.color(C.gold).flatPolyZ(outline,z);
      for(let i=1;i<outline.length;i++) {
        const a=outline[i-1],b=outline[i];
        Y.quad([a[0],a[1],z-.55],[a[0],a[1],z],[b[0],b[1],z],[b[0],b[1],z-.55]);
      }
      // Original abstract sun and leaves, not a tracing of figurative relief.
      Y.color(0xe3ca76);
      for(let i=0;i<11;i++) {
        const a=(i+.5)*Math.PI/11;
        Y.tube([[cx+3*Math.cos(a),cy+3*Math.sin(a),z+.04],[cx+8.8*Math.cos(a),cy+8.8*Math.sin(a),z+.04]],k.hi?.10:.08,4);
      }
      for(const [x,y] of [[-15,3],[-5,3],[-10,5]])leaf(Y,x,y,z+.12,1.0,2.0,x< -10?-.5:.5);
    });
    part(Y,parts,'rainbow',()=>{
      const n=k.hi?48:24;
      [C.pink,C.blue,0xdfc363].forEach((c,i)=>{Y.mat('stucco').color(c);arch(Y,-10,.65,30.5,11.1+i*.43,.43,1.1,n,{inner:false,outer:i===2});});
      Y.color(PALETTE.white);arch(Y,-10,.65,30.55,10.75,.35,1.15,n,{outer:false});
    });
    part(Y,parts,'entrance-night-strip',()=>{
      Y.use('cvh_signs',atlas.material).color(0xffffff);
      Y.quad([-28,2.35,25.3],[8,2.35,25.3],[8,2.55,25.3],[-28,2.55,25.3],[[0,.72],[.03,.72],[.03,.73],[0,.73]]);
      Y.mat('stucco');
    });
    // Side approaches pass around the distinct gold screen to the upper doors.
    for(const [i,x] of [[0,-25.0],[1,5.0]])stairFlight(k,Y,parts,'youth-side-stair-'+i,{x,z:31,w:4.3,n:14,rise:.15,tread:.36});
    stairFlight(k,Y,parts,'youth-front-steps',{x:-10,z:35.2,w:38,n:5});
    k.solid(rectangle(-20.6,27.45,.6,28.05),11.4);
    k.solid(rectangle(-33.5,12,13.5,24.5),15.2);
    k.solid(rectangle(-17,-12.5,17,12),34.2);

    // Separate, round hall to the west. Only walls and slender entry columns
    // collide; the roof and red canopy leave the passage below them open.
    const [hx,hz]=k.toLocal(947,803),R=23,n=k.hi?64:32;
    part(Y,parts,'round-hall',()=>{
      Y.mat('stucco').color(C.brown).lathe(hx,hz,[[R,4.6],[R,7.5]],n);
      Y.color(C.green).lathe(hx,hz,[[R,7.5],[R,9.5]],n);
      Y.color(0xc49a5f).lathe(hx,hz,[[R,9.5],[R+.45,10.0],[R+.2,10.15],[R+.2,11.5]],n,{cap:true});
      Y.color(C.red).lathe(hx,hz,[[R+.10,3.25],[R+.10,4.6]],n);
      Y.color(0x8bada4);
      for(let i=0;i<n;i++) {
        const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n;
        if(Math.sin((a+b)/2)>.98)continue;
        const p=(r,t,y)=>[hx+r*Math.cos(t),y,hz+r*Math.sin(t)];
        Y.quad(p(R,a,.05),p(R,b,.05),p(R,b,3.25),p(R,a,3.25));

      }
      // Visible vertical green louvres and the white intermediate window ribbon.
      Y.color(0xd2cbb8);
      for(let i=0;i<n;i++) {
        const a=i*Math.PI*2/n,x=hx+(R+.23)*Math.cos(a),z=hz+(R+.23)*Math.sin(a);
        Y.box(x,6.9,z,.09,.8,.09,{skip:['bottom']});
      }
      Y.lodTier('core').color(C.beige).box(hx,1.5,hz+R,8,3.0,.35,{skip:['bottom','pz']});
      Y.color(C.red).box(hx,4.0,hz+R+.7,12,1.5,2.2,{skip:['bottom']});
      for(const x of [hx-4.0,hx+4.0]) {
        Y.color(C.beige).box(x,1.5,hz+R+1,.22,3,.22,{skip:['bottom']});
        k.solid(rectangle(x-.11,hz+R+.89,x+.11,hz+R+1.11),3);
      }
    });
    // Fixed collision census, independent of the visual tier's tessellation.
    for(let i=0;i<64;i++) {
      const a=i*Math.PI*2/64,b=(i+1)*Math.PI*2/64;
      if(Math.sin((a+b)/2)>.98)continue;
      const q=(r,t)=>[hx+r*Math.cos(t),hz+r*Math.sin(t)];
      k.solid([q(R,a),q(R,b),q(R-.35,b),q(R-.35,a)],11.5);
    }
    part(Y,parts,'hall-apron',()=>Y.mat('stucco').color(0xc3c3b7).lathe(hx,hz,[[26,.025],[26,.065]],24,{cap:true}));
    exclusions.push(circle(hx,hz,26,40).map(p=>k.toWorld(...p)));
    part(Y,parts,'sculpted-column',()=>{
      const [x,z]=k.toLocal(924,788),m=k.hi?24:10;
      Y.mat('stucco').color(0x98553d).lathe(x,z,[[2.5,.05],[2.5,.3],[2.2,.3],[2.2,.6]],m,{cap:true});
      Y.color(0xe3dfcb).cyl(x,z,.6,10.9,.65,.65,m,{cap:true});
      for(let i=0;i<8;i++) {
        const a=i*Math.PI/2;
        Y.push().translate(x,1.5+i*1.1,z).rotateY(a).rotateX(Math.PI/2);
        Y.lathe(0,0,[[.66,0],[.78,.24],[.60,.48]],k.hi?16:6,{cap:true,capBottom:true});Y.pop();
      }
      k.solid(circle(x,z,.85,12),11);
    });
    part(Y,parts,'flower-gateway',()=>{
      // The photo-only anchor has 12 m uncertainty. The east shoulder keeps
      // the mapped diagonal walk and the photographed tower frontage open.
      const [cx,z]=k.toLocal(972,775);
      // Photo91 sees the gateway across the east approach, with the tower
      // behind its right shoulder. Its frontage is perpendicular to the tower.
      Y.push().translate(cx,0,z).rotateY(Math.PI/2);
      for(const s of [-1,1]) {
        part(Y,parts,'gateway-pillars',()=>{Y.color(0xe5ad64);taperedPier(Y,s*8.0);});
        k.solid(rectangle(cx-.70,z-s*8.0-.75,cx+.70,z-s*8.0+.75),7.2);
        Y.color(0x77a458);leaf(Y,s*8.0,4.0,.25,2.7,4.7,s*.4);
        part(Y,parts,'gateway-flowers',()=>flower(Y,s*8.0,7.6,.3,s<0?0xdc926a:0xd48ba4));
      }
      Y.color(0xe7bc67);arch(Y,0,5.9,.15,6.2,1.1,1.15,k.hi?24:16);Y.pop();
      // The passage is 14.5 m; no ground-solid arch or mascot.
    });
    part(Y,parts,'night-plinth',()=>{
      // Photo89 is a low freestanding display NE of the tower, distinct from
      // the gateway. The unknown subtitle is replaced by original gold blocks.
      const [sx,sz]=k.toLocal(962,758);Y.push().translate(sx,0,sz).rotateY(Math.PI/2);
      Y.mat('stucco').color(0xa8794e).box(0,.42,0,12,.84,1.6,{skip:['bottom']});
      Y.color(0xc49a60).box(0,.96,-.12,11.4,.24,1.1,{skip:['bottom']});
      for(const x of [-4,-1,2,4.5])Y.color(C.gold).box(x,1.8,-.1,1.6,1.5,.22,{skip:['bottom']});
      // Use the existing plinth's width and keep the complete sign below
      // 4.5 m. More of the atlas row and a taller board double glyph height.
      Y.color(0xf6e5c8).box(0,2.65,0,11.8,3.6,.18,{skip:['bottom']});
      signQuad(Y,atlas,'night',0,2.65,.12,11.7,3.55);
      Y.color(C.gold);
      for(const [x,y,w,h] of [[0,4.445,11.8,.10],[0,.855,11.8,.10],[-5.85,2.65,.10,3.6],[5.85,2.65,.10,3.6]])Y.box(x,y,.04,w,h,.26,{skip:['bottom']});
      Y.use('cvh_signs',atlas.material).color(0xffffff);
      Y.quad([-5.8,.72,.83],[5.8,.72,.83],[5.8,.88,.83],[-5.8,.88,.83],[[0,.72],[.03,.72],[.03,.73],[0,.73]]);
      Y.mat('stucco');
      k.solid(rectangle(sx-.8,sz-6,sx+.8,sz+6),.84);Y.pop();
    });

    Y.lodTier('far');
    part(Y,parts,'far-silhouette',()=>{
      Y.mat('stucco').color(C.beige).box(0,17.1,0,34,34.2,25,{skip:['bottom']});
      pane(Y,-15.5,3.6,15.5,30.8,12.68,C.glass);
      Y.color(C.beige).box(-10,7.6,18.4,47,15.2,13,{skip:['bottom']});
      pane(Y,-32.4,1,12.4,13.9,25.02,C.glass);
      Y.color(C.brown).lathe(hx,hz,[[23,0],[23,11.5]],16,{cap:true});
      Y.color(C.red).lathe(hx,hz,[[23.1,3.25],[23.1,4.6]],16);
      Y.color(C.gold);arch(Y,-10,.65,30.5,11.1,1.2,.8,12);
    });Y.lodTier('core');

    // The new square is its own builder/material bucket. Palms, poles, globes,
    // plinth, relief and paving are included in this single actual draw.
    k.frame(893,1059,Math.atan2(.925,-.38));
    const S=k.builder();S.cvhIndex=1;
    // Photo86's axial monument approach must not inherit a dense park canopy.
    exclusions.push(rectangle(-24,-17,24,28).map(p=>k.toWorld(...p)));
    // Clip the north edge below the fifth retained avenue trunk (918.35,
    // 1043.46); this keeps the established world retention rule unchanged.
    exclusions.push([[884,1054],[900,1070],[980,1042],[972,1030]]);
    part(S,parts,'square-paving',()=>S.mat('stucco').color(0xa5a398).prism(rectangle(-24,-17,24,26),.03,.13));
    part(S,parts,'palace-forecourt',()=>{
      const [x,z]=k.toLocal(1022.2,1042.65);
      S.push().translate(x,0,z).rotateY(Math.atan2(-.915,.402)-k.F.th);
      S.mat('stucco').color(0xbcb9ad).prism(rectangle(-34,3.5,29,74),.025,.055);S.pop();
    });
    part(S,parts,'obelisk-plinth',()=>{
      S.color(0xad7656);
      for(let i=0;i<3;i++)S.box(0,.17+i*.18,-3,9-i*1.15,.18,8-i*.9,{skip:['bottom']});
      k.solid(rectangle(-3.3,-5.7,3.3,-.3),.71);
    });
    part(S,parts,'twin-uprights',()=>{
      // Keep the mapped monument anchor/plinth, reduce only its over-wide
      // stucco uprights. Height and the separate approach stay unchanged.
      const left=[[-3.2,.7],[-2.1,2.0],[-1.4,4.0],[-1.4,22.2],[-.65,21.8],[-.46,20.9],[-.46,4.0],[-1.0,2.1]];
      for(const s of [-1,1]) {
        const p=left.map(([x,y])=>[x*s*.60,y]);
        S.color(0xc9c5af).flatPolyZ(p,-2.15);
        S.push().translate(0,0,-3.7).rotateY(Math.PI).flatPolyZ(p.map(([x,y])=>[-x,y]),0).pop();
        for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];S.quad([a[0],a[1],-2.15],[a[0],a[1],-3.7],[b[0],b[1],-3.7],[b[0],b[1],-2.15]);}
        k.solid(rectangle((s<0?-1.4:.46)*.60,-3.7,(s<0?-.46:1.4)*.60,-2.15),22.2);
      }
      S.color(C.gold).box(0,15.3,-2.04,.99,1.75,.18);
      S.color(0x936949);leaf(S,0,3.0,-2.0,1.38,2.9);
    });
    part(S,parts,'square-palms',()=>{
      for(const [x,z] of [[-17,-8],[-11,-12],[-6,-14],[6,-14],[11,-12],[17,-8]]) {
        palm(S,x,z,8.6+(Math.abs(x)%3)*.35,k.hi);k.collider(x,z,.24);
      }
    });
    part(S,parts,'square-flags',()=>{
      for(const side of [-1,1])for(let i=0;i<4;i++) {
        const x=side*(15+i*2.4),z=12+i*1.5;
        S.color(0xe7e5d8).box(x,.15,z,.65,.25,.65,{skip:['bottom']});
        S.color(0xa4aba8).cyl(x,z,.28,15,.055,.035,5,{cap:true});k.collider(x,z,.09);
      }
    });
    part(S,parts,'square-globes',()=>{
      for(const side of [-1,1])for(let i=0;i<4;i++) {
        const x=side*9,z=1+i*4.4;
        S.color(0x51594f).cyl(x,z,.13,3.8,.09,.06,6,{cap:true});
        for(const dx of [-.40,0,.40]) {
          S.color(0xe8e8dd).lathe(x+dx,z,[[.04,3.8],[.22,3.98],[.27,4.13],[.18,4.32],[.04,4.38]],k.hi?6:5,{cap:true});
        }
        k.collider(x,z,.14);
      }
    });
    // A 3 m supported approach, charged to the same square draw.
    stairFlight(k,S,parts,'square-approach',{x:0,z:6,w:3,n:4,rise:.15,tread:.38});

    // Surveyed gaps on the avenue. Four existing whitewashed trunks had no
    // wells (BASE recs pit=0); leave every tree and its original producer intact.
    k.frame(957,1080,0,2);
    const A=k.builder({nearR:220});A.cvhIndex=2;A.lodTier('near').push().translate(-957,0,-1080);
    part(A,parts,'tree-wells',()=>{
      for(const [x,z] of [[945.35755,1052.50288],[943.05309,1062.37164],[955.30669,1064.14684],[956.70670,1071.94689]]) {
        A.mat('stucco').color(0xaba79b);
        for(const s of [-1,1]) {
          A.box(x+s*.82,.10,z,.16,.20,1.8,{skip:['bottom']});
          A.box(x,.10,z+s*.82,1.48,.20,.16,{skip:['bottom']});
        }
      }
    });
    part(A,parts,'low-planters',()=>{
      for(const [x,z] of [[966.5,1082],[970.5,1092]]) {
        A.color(0xa9a69b).box(x,.25,z,5.5,.5,1.1,{skip:['bottom']});
        A.color(0x4d6941).box(x,.54,z,5.1,.24,.8,{skip:['bottom']});
        k.solid(rectangle(x-2.75,z-.55,x+2.75,z+.55),.66,{local:false});
      }
    });
    part(A,parts,'blue-frontage',()=>{
      A.color(0x6e91a6).box(973,3.45,1098,10.5,.18,4.0,{skip:['bottom']});
      // Thin raised seams catch the light along the existing blue frontage;
      // retain its surveyed anchor and the original trees until re-surveyed.
      for(let i=0;i<12;i++)A.color(0x9bb2bd).box(968.1+i*.88,3.55,1098,.035,.025,4,{skip:['bottom','px','nx','pz','nz']});
      for(let i=0;i<=6;i++) {
        const x=967.8+i*1.7;
        A.color(0xc3c6b8).box(x,.95,1095.9,.10,1.9,.10,{skip:['bottom']});
        if(i<6)for(const y of [.25,1.65])A.box(x+.85,y,1095.9,1.7,.08,.08,{skip:['bottom']});
      }
      // The frontage is open: roof is overhead, posts alone block a capsule.
      for(const x of [968.1,977.8]) {
        A.color(0x878f89).box(x,1.7,1098,.11,3.4,.11,{skip:['bottom']});
        k.solid(rectangle(x-.055,1097.945,x+.055,1098.055),3.4,{local:false});
      }
    });
    A.pop();

    k.frame(957,1057,Math.atan2(-.915,.402));
    const H=k.builder();H.cvhIndex=3;
    part(H,parts,'shelter',()=>{
      H.mat('stucco').color(0x9aaeb6).box(0,2.8,0,6.4,.17,1.7,{skip:['bottom']});
      for(const x of [-2.75,2.75])for(const z of [-.58,.58]) {
        H.color(0x8b9496).box(x,1.35,z,.10,2.7,.10,{skip:['bottom']});
        k.solid(rectangle(x-.05,z-.05,x+.05,z+.05),2.7);
      }
      H.color(0xa9b6b6).box(0,1.60,-.61,5.6,2.15,.06,{skip:['bottom']});
      H.color(0x2875a1).box(0,1.60,-.56,5.4,2.05,.08,{skip:['bottom']});
      H.color(0xc2c1b4).box(0,.50,.08,5.8,.12,.52,{skip:['bottom']});
      for(const x of [-2,0,2])H.box(x,.24,.08,.14,.48,.45,{skip:['bottom']});
    });
    part(H,parts,'shelter-sidewalk',()=>H.mat('stucco').color(0xb8aa96).prism(rectangle(-6,-1.4,6,2.0),.015,.045));
    for(const B of [Y,S,A,H])B.clean();
    return {parts,plantExclusions:exclusions,signs:atlas.inventory.filter(s=>s.key!=='palace'),
      square:{draws:1,palms:6,flagpoles:8,globePosts:8,retainedVegetation:'separate installed-tree ledger'},
      reuse:{queuedPlants:0,whitewashedTrunks:4,newWellsOnlyOnBasePitZero:true,shelterOwner:'cvhkhu'},
      entrances:[[923,788],[962,773],[964,820]],hallCentre:[947,803],towerFrame:Y.f,lod:{tier:k.tier,exclusive:true,nearRadius:220,far:'tower, arches, hall, gateways and shelter silhouette',extraFrameJS:0},
      claim:'concave public parcels; preserve neighbouring fabric and sidewalks'};
  },
};
