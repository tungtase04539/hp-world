import * as THREE from 'three';
import {Builder} from './kit.js';
import {fishStallAtlas,paintUV} from './fish_stall_paint.js';
import {BASIN,COOLER,STOOL,TABLE} from './fish_stall_site.js';

const TAU=Math.PI*2, cream=0xdacdad;
const rectangle=(x0,y0,x1,y1)=>[[x0,y1],[x1,y1],[x1,y0],[x0,y0]].map(([x,y])=>paintUV(x,y));
const rimProfile=(r,y,h)=>[[r*.77,y],[r*.83,y+.013],[r,y+h-.014],[r+.007,y+h],[r,y+h+.005],[r-.014,y+h],[r*.80,y+.026]];

function fish(b,materials,x,z,y,length,angle,red,low){
  // Cross sections of a fish lying on its flank. The upper surface carries the
  // painting, the fork, dorsal and pelvic fins project past the body silhouette.
  const width=length*(red?.43:.31),thickness=length*.105;
  const rings=[[0,.14],[.13,.43],[.34,.87],[.57,1],[.76,.90],[.89,.68],[1,.13]];
  const rows=low?[-1,0,1]:[-1,-.55,0,.55,1];
  const base=red?161:1;
  function point(u,w,v){
    return [(u-.42)*length*.82,thickness*(.12+.88*Math.sqrt(Math.max(0,1-v*v))*w),v*w*width*.5];
  }
  b.push().translate(x,y,z).rotateY(angle);
  b.use('flanks',materials.flanks).color(0xffffff);
  for(let i=1;i<rings.length;i++)for(let j=1;j<rows.length;j++){
    const corners=[[i-1,j],[i,j],[i,j-1],[i-1,j-1]];
    b.poly(corners.map(([r,c])=>point(...rings[r],rows[c])),
      corners.map(([r,c])=>paintUV(2+rings[r][0]*508,base+(rows[c]+1)*78)));
  }
  // Close the flanks down to the tray. The dark belly edge gives each fish
  // weight at shallow player-eye angles.
  b.use('wet',materials.wet).color(red?0xb97462:0x839a9d);
  for(let i=1;i<rings.length;i++)for(const edge of [-1,1]){
    const l=point(...rings[i-1],edge),r=point(...rings[i],edge);
    b.poly([l,r,[r[0],-.005,r[2]*.85],[l[0],-.005,l[2]*.85]]);
  }
  const fin=red?0xb85c46:0x667f82;
  b.use('wet',materials.wet).color(fin);
  const blade=(points)=>b.poly(points.map(([u,v,h])=>[(u-.42)*length*.82,h*thickness,v*width]));
  blade([[.035,.05,.26],[-.23,.53,.20],[-.154,.03,.40],[-.23,-.48,.21],[.035,-.05,.26]]);
  blade([[.34,-.39,.20],[.49,-.70,.26],[.62,-.42,.22]]);
  blade([[.42,.42,.19],[.27,.66,.21],[.57,.43,.26]]);
  b.pop();
}

function shrimp(b,x,z,y,a,low) {
  b.push().translate(x,y,z).rotateY(a);
  const meat=0xe88e69,shell=0xd87853;
  const arc=[[-.072,.018,.021],[-.068,.024,-.012],[-.048,.027,-.04],[-.013,.029,-.055],[.022,.027,-.054],[.050,.023,-.041],[.069,.022,-.022]];
  b.color(meat).tube(arc,t=>.009+.014*Math.sin(t*Math.PI*.85),low?4:7);
  if(!low)for(let i=1;i<arc.length-2;i++) {
    const [u,h,v]=arc[i];b.color(shell).tube([[u-.008,h+.014,v-.009],[u+.006,h+.019,v+.007]],.003,4);
  }
  b.color(shell).poly([[-.08,.018,.055],[-.059,.021,.044],[-.066,.023,.017],[-.094,.018,.038]]);
  b.color(0xb35a45).tube([[.065,.025,-.025],[.083,.03,-.006],[.14,.022,.021]],.0026,4);
  b.color(0x263f39).cyl(.07,-.033,.029,.037,.006,.006,6,{cap:true});b.pop();
}

function crab(b,x,z,y,angle,low) {
  b.push().translate(x,y,z).rotateY(angle);
  b.color(0xa65d39);
  const carapace=[[-.076,.019,-.02],[-.048,.025,-.051],[.042,.025,-.052],[.077,.019,-.018],[.060,.025,.033],[.035,.025,.045],[-.043,.025,.044],[-.071,.02,.02]];
  for(let i=0;i<carapace.length;i++)b.poly([[0,.048,-.003],carapace[(i+1)%carapace.length],carapace[i]]);
  for(const side of [-1,1]){
    for(let i=0;i<(low?2:3);i++){
      const v=i*.025-.044;b.color(0xa66244).tube([[side*.05,.017,v],[side*.103,.024,v-.015],[side*.119,.004,v-.038]],.005,4);
    }
    b.color(0xbc5940).tube([[side*.054,.018,.016],[side*.104,.027,.043],[side*.1,.036,.069]],.012,6);
    b.color(0xde8463).tube([[side*.1,.036,.06],[side*.112,.036,.082],[side*.103,.037,.096]],.006,4);
    b.tube([[side*.1,.036,.06],[side*.091,.041,.079]],.006,4);
  }
  b.pop();
}

function basket(b,m,x,z,y,r,low){
  const n=low?12:24;
  b.use('matte',m.matte).color(0xbc8b50).lathe(x,z,rimProfile(r,y,.062),n);
  const points=[],uv=[];
  for(let i=0;i<n;i++){
    const a=-i*TAU/n,c=Math.cos(a),s=Math.sin(a);
    points.push([x+c*(r-.012),y+.041,z+s*(r-.012)]);uv.push(paintUV(126+117*c,415+86*s));
  }
  b.use('flanks',m.flanks).color(0xffffff).poly(points,uv);
  b.use('matte',m.matte).color(0xe0b873).lathe(x,z,[[r-.003,y+.052],[r+.008,y+.06],[r-.004,y+.071]],n);
}

function shade(b,site,low){
  const px=-.60,pz=-.38,n=low?8:12,r=.98;
  b.color(0x736957).cyl(px,pz,0,2.40,.022,.018,8);
  // The pole sits at the back corner. A cantilever keeps the centre of the
  // canopy over the display and leaves unobstructed room for the vendor.
  b.tube([[px,2.03,pz],[px,2.22,pz],[-.08,2.39,-.11]],.018,6);
  const pt=(i,radius,h)=>[-.08+radius*Math.cos(i*TAU/n),h,-.11+radius*Math.sin(i*TAU/n)];
  for(let i=0;i<n;i++){
    const a=i+.5;
    b.color(i%3===0?cream:site.shade);
    b.poly([pt(i,.28,2.34),pt(a,r*1.025,2.105),pt(i,r,2.14)]);
    b.poly([pt(i,.28,2.34),pt(i+1,.28,2.34),pt(i+1,r,2.14),pt(a,r*1.025,2.105)]);
    b.poly([[-.08,2.40,-.11],pt(i+1,.28,2.34),pt(i,.28,2.34)]);
    b.poly([pt(i,r,2.14),pt(a,r*1.025,2.105),pt(a,r*1.025,2.055),pt(i,r,2.093)]);
    b.poly([pt(a,r*1.025,2.105),pt(i+1,r,2.14),pt(i+1,r,2.093),pt(a,r*1.025,2.055)]);
    if(!low)b.color(0x79765f).tube([[-.08,2.37,-.11],pt(i,.49,2.276),pt(i,r,2.133)],.006,4);
  }
  b.color(0x584e42).cyl(-.08,-.11,2.399,2.432,.026,.018,8,{cap:true});
}

function furniture(b,m,site,i,low){
  const wood=i===1?0x8c5b37:0x936f4c;
  b.use('matte',m.matte).color(wood);
  for(const x of [-.55,.55])for(const z of [-.31,.31])b.box(x,.29,z,.064,.58,.064);
  for(const z of [-.32,.32])b.color(0x74553d).box(0,.49,z,1.23,.10,.045);
  for(let j=0;j<4;j++)b.color(j%2?wood:0xa17c56).box(0,TABLE.top-.027,(j-1.5)*TABLE.depth/4,TABLE.width,.054,TABLE.depth/4-.004);
  b.use('flanks',m.flanks);
  for(let j=0;j<4;j++){
    const v=(j-2)*TABLE.depth/4+.003,d=TABLE.depth/4-.006,w=TABLE.width/2;
    b.color(j%2?0xe0d1bc:0xf0e2cd).quad([-w,TABLE.top+.0006,v+d],[w,TABLE.top+.0006,v+d],
      [w,TABLE.top+.0006,v],[-w,TABLE.top+.0006,v],
      [[476,323],[476,509],[510,509],[510,323]].map(([x,y])=>paintUV(x,y)));
  }
  b.use('matte',m.matte);
  const s=STOOL;
  b.color(i===1?0x3768a3:0xb74539).box(s.x,s.top-.026,s.z,.32,.052,.32);
  for(const dx of [-.107,.107])for(const dz of [-.107,.107]){
    b.tube([[s.x+dx*1.22,.018,s.z+dz*1.22],[s.x+dx,s.top-.032,s.z+dz]],.026,4);
  }
  b.color(0xe1ddd0);
  const c=COOLER,w=c.width,d=c.depth;
  b.box(c.x,.064,c.z,w,.10,d);
  for(const v of [-1,1])b.box(c.x,.21,c.z+v*(d-.036)/2,w,.25,.036);
  for(const u of [-1,1])b.box(c.x+u*(w-.036)/2,.21,c.z,.036,.25,d-.07);
  b.color(0xbcc6bd).box(c.x,.276,c.z,w-.066,.04,d-.062);
  // Moulded lip, faded packing bands and irregular broken ice in the open box.
  for(const v of [-1,1])b.color(0xf1ecdd).box(c.x,.32,c.z+v*(d-.02)/2,w+.015,.038,.038);
  for(const u of [-.16,.16])b.color(0xa6b2a5).box(c.x+u,.145,c.z+d/2+.001,.023,.25,.003);
  b.use('wet',m.wet);
  for(let j=0;j<(low?5:12);j++){
    const u=(j%4-1.5)*.099,v=(Math.floor(j/4)-1)*.11;
    b.push().translate(c.x+u,.309+.014*(j%3),c.z+v).rotateY(j*.89);
    const shard=[[-.047,-.022,.035],[.04,-.019,.025],[.057,-.016,-.029],[-.024,-.02,-.042]];
    for(let k=0;k<4;k++)b.color([0xcbdedf,0xe4eeee,0xafc6cd,0xf3f3e9][(j+k)%4]).poly([shard[k],shard[(k+1)%4],[.012,.036,.006]]);
    b.pop();
  }
  b.use('matte',m.matte);
  shade(b,site,low);
  // Compact dial scale on the back corner with a stainless weighing pan.
  const sx=.44,sz=-.235;
  b.color(0x38766a).box(sx,TABLE.top+.06,sz,.225,.12,.195);
  b.box(sx,TABLE.top+.126,sz,.164,.15,.14);
  b.use('flanks',m.flanks).color(0xffffff);
  b.quad([sx-.082,.653,sz+.099],[sx+.082,.653,sz+.099],[sx+.082,.817,sz+.099],[sx-.082,.817,sz+.099],rectangle(299,331,469,501));
  b.use('wet',m.wet).color(0xb5c1be).lathe(sx,sz,[[.025,.817],[.028,.831],[.112,.85],[.124,.861],[.117,.866],[.028,.839]],low?10:18,{cap:true});
}

function goods(b,m,site,i,low){
  const {x,z,radius:r,rim}=BASIN, n=low?16:36;
  b.use('wet',m.wet).color(0xb6c5cb).lathe(x,z,rimProfile(r,TABLE.top,.105),n,{smooth:true});
  b.color(0x779da0).cyl(x,z,rim-.039,rim-.034,r*.923,r*.928,n,{cap:true});
  // Broken ripples (painted with geometry) leave the catch visible between reflections.
  for(let j=0;j<(low?2:4);j++){
    const rad=r*(.65+j*.069),a=j*1.63;
    b.color(j%2?0xa9c7c5:0x92b3b4).lathe(x,z,[[rad,rim-.032],[rad+.003,rim-.031]],
      low?6:12,{a0:a,a1:a+1.02});
  }
  // Rolled aluminium lip picks up a narrow continuous band of light.
  b.color(0xdeebed).lathe(x,z,[[r-.013,rim-.005],[r+.003,rim],[r-.006,rim+.009],[r-.017,rim+.001]],n);
  const tray={x:.385,z:.142};
  basket(b,m,tray.x,tray.z,TABLE.top,.242,low);
  if(site.catch==='shrimp'){
    b.use('wet',m.wet);
    for(let j=0;j<(low?13:21);j++){
      const a=j*2.40,d=.060*Math.sqrt(j);
      shrimp(b,x+Math.cos(a)*d,z+Math.sin(a)*d,rim-.030+(j%3)*.005,a+.4,low);
    }
    crab(b.use('wet',m.wet),tray.x+.027,tray.z-.051,.695,.46,low);
    crab(b,tray.x-.035,tray.z+.073,.694,-1.8,low);
  }else{
    const red=site.catch==='snapper';
    for(const [j,[dx,dz,len,angle]] of [[.012,-.17,.37,-.12],[-.016,-.038,.46,.08],[.055,.089,.406,3.09],[-.024,.203,.32,-.32]].entries())
      fish(b,m,x+dx,z+dz,rim-.027+.002*j,len*(red?.92:1),angle,red,low);
    if(red){
      fish(b,m,tray.x-.01,tray.z-.03,.689,.316,.56,false,low);
      fish(b,m,tray.x+.015,tray.z+.060,.693,.285,-2.65,false,low);
    }else{
      fish(b,m,tray.x-.02,tray.z-.012,.69,.33,-.60,true,low);
      fish(b,m,tray.x+.056,tray.z+.060,.696,.258,2.55,true,low);
    }
  }
  if(i===1){
    b.use('matte',m.matte).color(0x517e80).lathe(-.83,.03,[[.115,.012],[.145,.272],[.155,.279],[.146,.287],[.136,.272],[.111,.04]],n);
    if(!low)b.use('wet',m.wet).color(0xa1aeb0).tube([[-.97,.21,.03],[-.947,.36,.03],[-.83,.405,.03],[-.714,.36,.03],[-.69,.21,.03]],.006,5);
  }
}

export function buildFishStallMeshes(sites,tier){
  const low=tier<=1;
  const m={
    matte:new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),
    wet:new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,specular:0x90a7a9,shininess:46}),
    flanks:new THREE.MeshPhongMaterial({vertexColors:true,map:fishStallAtlas(low),specular:0x718e94,shininess:30}),
  };
  // One set of buffers for the entire row. Keeping the vertices relative to
  // the first table also keeps the 3 mm rim and gill detail well conditioned.
  const b=new Builder(),anchor=sites[0];
  for(const [i,site] of sites.entries()){
    b.push().translate(site.x-anchor.x,0,site.z-anchor.z).rotateY(site.yaw);
    furniture(b,m,site,i,low);goods(b,m,site,i,low);b.pop();
  }
  return b.flush(new THREE.Group(),'chosat_fish').meshes;
}
