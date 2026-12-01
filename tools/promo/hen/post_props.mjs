// Mặt đồng hồ phủ lên hai kim tĩnh 10 giờ 08, bên trong vòng gạch của mô hình thật.
import * as T from 'three';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const basic=c=>new T.MeshBasicMaterial({color:c});
const finish=(c,metalness=0)=>new T.MeshStandardMaterial({color:c,metalness,roughness:.62});
const add=(g,geom,mat,x=0,y=0,z=0)=>{const o=new T.Mesh(geom,mat);o.position.set(x,y,z);g.add(o);return o;};
const box=(g,x,y,z,sx,sy,sz,m)=>add(g,new T.BoxGeometry(sx,sy,sz),m,x,y,z);
const ball=(g,x,y,z,r,m)=>add(g,new T.SphereGeometry(r,20,14),m,x,y,z);
function canvasTexture(w,h,paint){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  paint(cv.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex;
}
export function tower(){
  const arch=__hp.scene.getObjectByName('lmp_buudien_bd_arcsign');
  if(!arch)throw Error('Chưa dựng vòm Bưu điện');
  const bounds=new T.Box3().setFromObject(arch),normal=V().fromBufferAttribute(arch.geometry.attributes.normal,0).transformDirection(arch.matrixWorld);
  const centre=bounds.getCenter(V()).addScaledVector(normal,.755);centre.y=bounds.max.y+2.60;
  return {centre,normal,yaw:Math.atan2(normal.x,normal.z)};
}
export function dial(site){
  const g=new T.Group(),r=.973;g.position.copy(site.centre);g.rotation.y=site.yaw;
  const texture=canvasTexture(1024,1024,(c,w)=>{
    c.translate(w/2,w/2);const shade=c.createRadialGradient(-105,-170,2,0,0,510);
    shade.addColorStop(0,'#fffcf1');shade.addColorStop(.85,'#f5f0dd');shade.addColorStop(1,'#d7ccaa');
    c.fillStyle=shade;c.fillRect(-512,-512,1024,1024);
    for(const [rad,col,weight] of [[479,'#6a6050',4],[449,'#a69873',2],[315,'#b8a67b',2],[308,'#d1c6a3',2]]){
      c.beginPath();c.arc(0,0,rad,0,2*Math.PI);c.strokeStyle=col;c.lineWidth=weight;c.stroke();
    }
    c.fillStyle='#201e1b';
    for(let i=0;i<60;i++){c.save();c.rotate(i*Math.PI/30);c.fillRect(i%5?-1:-3,-469,i%5?2:6,i%5?13:20);c.restore();}
    const nums=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
    c.font='bold 82px Georgia, serif';c.textAlign='center';c.textBaseline='middle';
    nums.forEach((n,i)=>{const a=i*Math.PI/6;c.fillText(n,Math.sin(a)*384,-Math.cos(a)*384+4);});
  });
  const dialFace=add(g,new T.CircleGeometry(r,120),new T.MeshBasicMaterial({map:texture,toneMapped:false}));
  for(const [radius,tube,col,z] of [[r,.037,0x493c2d,-.01],[r-.024,.012,0xc4a76a,.013]]){
    add(g,new T.TorusGeometry(radius,tube,10,100),finish(col,.45),0,0,z);
  }
  function hand(length,width,z,mat,second=false){
    const shape=new T.Shape();shape.moveTo(-width*.40,-length*.17);shape.lineTo(-width*.55,length*.16);
    shape.lineTo(-width,length*.36);shape.lineTo(-width*.32,length*.78);shape.lineTo(0,length);
    shape.lineTo(width*.32,length*.78);shape.lineTo(width,length*.36);shape.lineTo(width*.55,length*.16);
    shape.lineTo(width*.40,-length*.17);shape.closePath();
    const pivot=new T.Group();pivot.position.z=z;g.add(pivot);add(pivot,new T.ShapeGeometry(shape),mat);
    if(second)add(pivot,new T.RingGeometry(.029,.045,24),mat,0,-.106,0);
    return pivot;
  }
  const hour=hand(.526,.049,.025,basic(0x1e2021)),minute=hand(.757,.032,.039,basic(0x15191a));
  const second=hand(.863,.009,.058,basic(0x8a4a19),true);
  const ghosts=[.14,.07].map((opacity,i)=>hand(.756,.031,.017+i*.002,new T.MeshBasicMaterial({color:0x463f36,transparent:true,opacity,depthWrite:false})));
  add(g,new T.CircleGeometry(.059,32),finish(0xca9f53,.5),0,0,.065);
  add(g,new T.CircleGeometry(.027,28),basic(0x25272b),0,0,.068);
  return {group:g,floodlit(night){dialFace.material.color.set(night?0xdfc69e:0xffffff);},update(d){
    const rad=Math.PI/180;[hour,minute,second].forEach((h,i)=>h.rotation.z=-d.angles[i]*rad);
    ghosts.forEach((h,i)=>{h.visible=['spin','brake'].includes(d.mode)&&d.rate>.05;h.rotation.z=minute.rotation.z+(i+1)*d.rate*2*Math.PI/150;});
    return [hour,minute,second].map(h=>((-h.rotation.z/rad%360)+360)%360);
  }};
}
export function baguette(){
  const group=new T.Group(),shells=[];
  const crust=finish(0xc98638),crumb=finish(0xf1d49a),edge=finish(0xffce7b),toast=finish(0x986031);
  for(const cut of [0,1]){
    const piece=new T.Group();group.add(piece);shells.push(piece);
    const rings=30,sides=24,p=[],idx=[],colour=[];
    const ring=(i,j)=>{
      const u=i/rings,a=j/sides*Math.PI*2;
      const radius=.060*Math.pow(Math.max(.004,Math.sin(Math.PI*(.01+(.88-cut*.09)*u))),.45);
      const h=-.17+(.364-.043*cut)*u+(i===rings?.009*Math.sin(a*3+1)+.006*Math.cos(a*5):0);
      return [Math.cos(a)*radius+.014*u*u,h,Math.sin(a)*radius*.84];
    };
    for(let i=0;i<=rings;i++)for(let j=0;j<=sides;j++){
      p.push(...ring(i,j));const q=.86+.12*Math.cos(j/sides*Math.PI*2)+.025*Math.sin(i*2+j*1.4);
      colour.push(q,q*.95,q*.87);
      if(i<rings&&j<sides){const a=i*(sides+1)+j,b=a+sides+1;idx.push(a,a+1,b,b,a+1,b+1);}
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(colour,3));geo.setIndex(idx);geo.computeVertexNormals();
    const material=crust.clone();material.vertexColors=true;material.side=T.DoubleSide;add(piece,geo,material);
    const cap=[];for(let j=0;j<sides;j++)cap.push(.014,ring(rings,0)[1]-.002,0,...ring(rings,j),...ring(rings,j+1));
    const face=new T.BufferGeometry();face.setAttribute('position',new T.Float32BufferAttribute(cap,3));face.computeVertexNormals();crumb.side=T.DoubleSide;add(piece,face,crumb);
    for(let k=0;k<3;k++){
      const y=-.095+k*.081;
      const slash=ball(piece,.007,y,.045,.041,toast);slash.scale.set(1,.28,.17);slash.rotation.z=.53;
      const lip=ball(piece,.006,y+.005,.046,.039,edge);lip.scale.set(1,.19,.17);lip.rotation.z=.53;
    }
  }
  return {group,bitten(v){shells[0].visible=!v;shells[1].visible=v;}};
}
export function television(){
  const g=new T.Group(),cab=finish(0x4a3932),trim=finish(0x242b2b),metal=finish(0x9b9c89,.45);
  const w=1.04;
  box(g,0,.5,0,1.19,.10,.53,finish(0x795537));
  for(const x of [-.48,.48])for(const z of [-.16,.16])box(g,x,.24,z,.080,.48,.080,finish(0x8e7759));
  box(g,0,.94,0,1.15,.79,.50,cab);box(g,-.07,.96,.253,.93,.64,.024,trim);
  for(let j=0;j<11;j++)box(g,.47,.77+j*.025,.259,.095,.008,.016,trim);
  for(const y of [1.13,1.21]){const knob=ball(g,.47,y,.266,.035,metal);knob.scale.z=.5;}
  const tex=canvasTexture(384,252,()=>{}),screen=add(g,new T.PlaneGeometry(w*.82,.552),new T.MeshBasicMaterial({map:tex,toneMapped:false}),-.07,.96,.273);
  function draw(goal){
    const c=tex.image.getContext('2d'),w=384,h=252;
    c.fillStyle='#528451';c.fillRect(0,0,w,h);
    for(let i=0;i<8;i++){c.fillStyle=i%2?'#558a53':'#609256';c.fillRect(i*48,0,48,h);}
    c.strokeStyle='#b8cfa4';c.lineWidth=2;c.strokeRect(243,42,200,164);c.strokeRect(328,90,122,72);
    const x=180+goal*155,y=145-goal*36;
    c.fillStyle='#fff8db';c.beginPath();c.arc(x,y,7,0,Math.PI*2);c.fill();
    c.fillStyle='#384944';c.beginPath();c.arc(x+1,y,2.4,0,Math.PI*2);c.fill();tex.needsUpdate=true;
  }
  draw(0);return {group:g,screen,draw};
}
// A narrow striped canvas awning, rolling shutter and produce crates sit against
// the existing shop. The adjoining pavement, kerb and carriageway are the city.
export function shopfront(){
  const group=new T.Group(),timber=finish(0x564330),frame=finish(0x52574c),shutter=finish(0x667b74);
  box(group,0,1.62,0,4.54,3.26,.18,finish(0xb39d72));
  box(group,-.72,1.37,.116,2.55,2.75,.12,shutter);
  for(let i=0;i<26;i++)box(group,-.72,.12+i*.101,.19,2.54,.015,.027,frame);
  box(group,1.45,1.35,.135,1.13,2.7,.13,timber);
  box(group,1.45,1.88,.215,.88,1.17,.02,finish(0x333f41));
  for(const x of [-1.99,.6,2.06])box(group,x,1.47,.19,.10,2.94,.13,timber);
  for(let i=0;i<17;i++){
    const cloth=finish(i%2?0xbaab83:0x496a69),x=(i-8)*.28;
    const top=box(group,x,3.02,.66,.281,.05,1.51,cloth);top.rotation.x=.16;
    box(group,x,2.81,1.39,.28,.22,.045,cloth);
  }
  for(const [i,x] of [[0,-1.80],[1,-1.10]]){
    box(group,x,.22,.53,.61,.42,.48,timber);
    for(let j=0;j<3;j++)box(group,x,.10+j*.13,.79,.63,.078,.043,finish(0xa88458));
    for(let j=0;j<8;j++)ball(group,x+((j%4)-1.5)*.13,.45+(j%3)*.016,.46+Math.floor(j/4)*.15,.083,finish(i?0xca8e37:0x728447));
  }
  const lamp=add(group,new T.BoxGeometry(.45,.06,.10),basic(0xffdc9a),-.82,2.78,.56);
  const spill=new T.PointLight(0xffcf91,12,7);spill.position.copy(lamp.position);group.add(spill);
  // The real sidewalk runs east-west. These set pavers and its kerb catch
  // light from the shop, including in the empty lower caption area.
  const stone=[0x606875,0x66707a,0x596270,0x6c7179].map(finishStone=>finish(finishStone));
  const grain=canvasTexture(64,64,(ctx,w,h)=>{
    const image=ctx.createImageData(w,h);let seed=3203;
    for(let i=0;i<w*h;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const v=201+(seed>>>27);image.data.set([v,v,v,255],4*i);}
    ctx.putImageData(image,0,0);
  });
  for(const mat of stone)mat.map=grain;
  for(let row=0;row<7;row++)for(let col=0;col<49;col++){
    const tile=stone[(col*7+row+Math.floor(col/4))%stone.length];
    box(group,-12+col*.59+.295*(row%2),.018,.52+row*.46,.581,.046,.451,tile);
  }
  for(let col=0;col<36;col++)box(group,-12.0+col*.80,.012,3.65,.792,.115,.20,stone[col%4]);
  return group;
}
export function festivalSet(){
  const group=new T.Group(),bulbs=[],metal=finish(0x455050,.40),cable=basic(0x3c3531);
  const runs=[[-16,35,16,35],[-20,45,22,45],[-20,56,22,56],[-20,35,-20,68],[22,35,22,68]];
  for(const [x,z,xx,zz] of runs){
    for(const [a,b] of [[x,z],[xx,zz]])add(group,new T.CylinderGeometry(.062,.104,6,12),metal,a,5.0,b);
    const pts=[];
    for(let i=0;i<=40;i++){const u=i/40,point=V(x+(xx-x)*u,8.1-.9*4*u*(1-u),z+(zz-z)*u);pts.push(point);
      if(i%2===1)bulbs.push(point.clone().add(V(0,-.075,0)));}
    const geo=new T.BufferGeometry().setFromPoints(pts);group.add(new T.Line(geo,new T.LineBasicMaterial({color:0x39362d})));
  }
  const trees=__hp.world.trees.recs.filter(p=>Math.abs(p.x)<56&&p.z>20&&p.z<98);
  for(const tree of trees){
    const y=tree.y??2,trunk=tree.x*.27;
    for(let i=0;i<30;i++){
      const u=i/29,a=trunk+u*Math.PI*6.4,r=.31+1.38*u*u;
      bulbs.push(V(tree.x+Math.cos(a)*r,y+.65+u*4.8,tree.z+Math.sin(a)*r));
    }
  }
  const light=new T.InstancedMesh(new T.SphereGeometry(.045,10,8),new T.MeshBasicMaterial({color:0xffe3a0,toneMapped:false}),bulbs.length);
  bulbs.forEach((p,i)=>light.setMatrixAt(i,new T.Matrix4().makeTranslation(...p.toArray())));group.add(light);
  const tex=canvasTexture(64,64,c=>{const g=c.createRadialGradient(32,32,1,32,32,31);
    g.addColorStop(0,'rgba(255,236,177,.91)');g.addColorStop(.16,'rgba(255,215,137,.48)');g.addColorStop(.48,'rgba(255,185,96,.15)');g.addColorStop(1,'rgba(255,173,81,0)');c.fillStyle=g;c.fillRect(0,0,64,64);});
  const coords=new T.BufferGeometry().setFromPoints(bulbs),halos=new T.Points(coords,new T.PointsMaterial({size:.26,map:tex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  group.add(halos);
  return group;
}
export function organiserProps(){
  const mast=new T.Group(),caseMat=finish(0x817c68,.42),iron=finish(0x384147,.45);
  add(mast,new T.CylinderGeometry(.079,.10,4.4,16),iron,0,2.2,0);
  const horn=new T.Group();horn.position.set(0,3.95,0);horn.rotation.x=Math.PI*.47;mast.add(horn);
  const profile=[[.074,-.35],[.11,-.37],[.14,-.06],[.20,.07],[.30,.19],[.39,.29],[.40,.32],[.36,.32],[.25,.21],[.12,.04],[.066,-.04]];
  add(horn,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48),caseMat);
  add(horn,new T.CylinderGeometry(.068,.086,.21,24),iron,0,.10,0);
  const mic=new T.Group();add(mic,new T.CylinderGeometry(.017,.021,.115,14),iron);ball(mic,0,.077,0,.037,finish(0x646565,.6));
  const watch=new T.Group();const strap=add(watch,new T.TorusGeometry(.036,.009,8,24),finish(0x47382f));strap.rotation.x=Math.PI/2;
  const face=add(watch,new T.CylinderGeometry(.026,.027,.012,28),finish(0xe9c790,.6),0,.005,.036);face.rotation.x=Math.PI/2;
  const glass=add(watch,new T.CircleGeometry(.021,28),basic(0xf2ecd6),0,.005,.043);
  box(glass,0,.008,.001,.0016,.016,.001,basic(0x1b2325));box(glass,.006,.001,.001,.012,.002,.001,basic(0x1b2325));
  return {mast,mic,watch};
}
// Centres and radii are in city metres. The first shell opens on the first
// frame of the wide. Later shells overlap at different heights and depths.
const shells=[
  [0,    -8,35,32,12.0,0xffbd36,'willow'],
  [.42,   9,31,34, 8.2,0xff447c,'peony'],
  [.91, 1.4,39,25,11.5,0x30cce1,'peony'],
  [1.33, -9,30,35, 8.0,0xff9b55,'ring'],
  [1.79, 10,36,26,10.4,0x9867ff,'willow'],
  [2.21,  0,31,38, 8.5,0xffcc75,'peony'],
  [2.72,-10,37,23,10.0,0xff7095,'peony'],
  [3.10,  9,32,34, 8.9,0x63dfef,'ring'],
  [3.62, -1,38,27,12.7,0xffcc68,'willow'],
  [3.98,-10,31,31, 7.0,0xff9b81,'peony'],
];
export function fireworks(city,stage){
  const group=new T.Group(),rays=126,tail=13,life=2.12;
  const maxActive=Math.max(...shells.map(([t])=>shells.filter(([start])=>start<=t&&t-start<=life).length));
  const capacity=maxActive*rays,stars=new Float32Array(capacity*3),starColors=new Float32Array(stars.length);
  const pos=new Float32Array(capacity*tail*2*3),colors=new Float32Array(pos.length);
  const embers=new Float32Array(capacity*tail*3),emberColors=new Float32Array(embers.length);
  function particles(positions,tints){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('color',new T.BufferAttribute(tints,3).setUsage(T.DynamicDrawUsage));
    return g;
  }
  const lines=particles(pos,colors),heads=particles(stars,starColors),trail=particles(embers,emberColors);
  const additive={vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false};
  const streak=new T.LineSegments(lines,new T.LineBasicMaterial(additive));
  const flare=canvasTexture(64,64,c=>{
    const glow=c.createRadialGradient(32,32,0,32,32,32);
    for(const [r,a] of [[0,1],[.10,.99],[.20,.66],[.39,.23],[.66,.055],[1,0]])glow.addColorStop(r,'rgba(255,255,255,'+a+')');
    c.fillStyle=glow;c.fillRect(0,0,64,64);
  });
  const points=(g,size)=>new T.Points(g,new T.PointsMaterial({...additive,size,map:flare}));
  for(const obj of [streak,points(trail,.30),points(heads,.62)]){obj.frustumCulled=false;group.add(obj);}
  const lamps=Array.from({length:maxActive},()=>{
    const world=new T.PointLight(0xffffff,0,115),cast=world.clone();
    city.add(world);stage.add(cast);return [world,cast];
  });
  const blooms=shells.map(s=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:flare,color:s[5],transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
    sprite.position.set(s[1],s[2],s[3]);group.add(sprite);return sprite;
  });
  const tip=V(),previous=V(),rgb=new T.Color(),ivory=new T.Color(0xffedbd);
  function illuminate(time){
    let i=0;
    for(const pair of lamps)for(const lamp of pair)lamp.visible=time>=0;
    for(const [start,x,y,z,,color] of shells){
      const age=time-start;
      if(age<0||age>life)continue;
      const envelope=(.76*Math.exp(-age*4.8)+.68*Math.exp(-age*.78))*(1-age/life);
      for(const lamp of lamps[i]){
        lamp.position.set(x,y,z);lamp.color.set(color);lamp.intensity=420*envelope;
      }
      i++;
    }
    for(;i<lamps.length;i++)for(const lamp of lamps[i])lamp.intensity=0;
  }
  function update(time){
    let n=0,edges=0,ash=0;
    for(const [j,[start,x,y,z,radius,color,style]] of shells.entries()){
      const age=time-start,glow=blooms[j];glow.visible=age>=0&&age<.55;
      if(glow.visible){glow.scale.setScalar(2.8+age*4);glow.material.opacity=.62*(1-age/.55)**2;}
      if(age<0||age>life)continue;
      for(let i=0;i<rays;i++){
        const h=style==='ring'&&i<80?0:1-2*(i+.5)/rays;
        const a=style==='ring'&&i<80?i*Math.PI/40:2.399963*i+j,radial=Math.sqrt(1-h*h);
        const dx=radial*Math.cos(a),dy=style==='ring'&&i<80?.84*Math.sin(a):h;
        const dz=style==='ring'&&i<80?.54*Math.sin(a):radial*Math.sin(a);
        const speed=radius*(.80+.20*Math.sin(i*17+j)**2)*(i%6===0?.60:1),drop=style==='willow'?2.50:1.08;
        const at=(t,v)=>{
          const d=speed*(1-Math.exp(-2.25*t));
          return v.set(x+dx*d+.48*t*t,y+dy*d-drop*t*t,z+dz*d);
        };
        const energy=(1-age/life)**.66*(.82+.18*Math.cos(age*22+i));
        rgb.set(color).lerp(ivory,i%6===0?.65:.09);
        at(age,tip).toArray(stars,n*3);
        starColors.set([rgb.r*energy*1.9,rgb.g*energy*1.9,rgb.b*energy*1.9],n++*3);
        for(let t=0;t<tail;t++){
          const dt=style==='willow'?.070:.042;
          at(Math.max(0,age-(t+1)*dt),previous);
          tip.toArray(pos,edges*3);previous.toArray(pos,(edges+1)*3);
          const light=energy*(1-t/tail)**1.22;
          for(const k of [1,.85])colors.set([rgb.r*light*k,rgb.g*light*k,rgb.b*light*k],edges++*3);
          tip.toArray(embers,ash*3);emberColors.set([rgb.r*light*.67,rgb.g*light*.67,rgb.b*light*.67],ash++*3);
          tip.copy(previous);
        }
      }
    }
    group.visible=n>0;lines.setDrawRange(0,edges);heads.setDrawRange(0,n);trail.setDrawRange(0,ash);
    for(const g of [lines,heads,trail])for(const key of ['position','color'])g.attributes[key].needsUpdate=true;
    return n;
  }
  return {group,update,illuminate,lamps:lamps.map(([world])=>world)};
}
