import * as THREE from 'three';

export const FOOD_PROFILES = Object.freeze(['T3','T2','T2M','T1','T0']);
export const foodSegments = profile => ({ T3:16,T2:16,T2M:12,T1:8,T0:6 })[profile] || 6;
const tau = Math.PI*2;
const finite = n => Number.isFinite(n);
export const foodError = code => Object.freeze({ ok:false,code });

// Temporary primitives are consumed and disposed immediately. Final batches have
// one geometry, one material and no groups or texture allocation.
export function foodBatch() {
  const positions=[], normals=[], colours=[];
  function add(geometry, colour, position=[0,0,0], scale=[1,1,1], rotation=[0,0,0]) {
    const g=geometry.index ? geometry.toNonIndexed() : geometry;
    if(g!==geometry)geometry.dispose();
    const matrix=new THREE.Matrix4().compose(new THREE.Vector3(...position),new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),new THREE.Vector3(...scale));
    g.applyMatrix4(matrix);
    if(!g.attributes.normal)g.computeVertexNormals();
    const c=new THREE.Color(colour),p=g.attributes.position.array,n=g.attributes.normal.array;
    for(let i=0;i<p.length;i++)positions.push(p[i]);
    for(let i=0;i<n.length;i++)normals.push(n[i]);
    for(let i=0;i<p.length/3;i++)colours.push(c.r,c.g,c.b);
    g.dispose();
  }
  return {
    add,
    get count(){return positions.length/3;},
    box(size,position,colour,rotation) { add(new THREE.BoxGeometry(...size),colour,position,[1,1,1],rotation); },
    blob(size,position,colour,segments=8) { add(new THREE.SphereGeometry(1,segments,Math.max(3,Math.floor(segments/2))),colour,position,size); },
    disc(radius,y,colour,segments=12,x=0,z=0) { add(new THREE.CircleGeometry(radius,segments),colour,[x,y,z],[1,1,1],[-Math.PI/2,0,0]); },
    finish() {
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
      g.computeBoundingBox();g.computeBoundingSphere();return g;
    }
  };
}

export function ownFoodObject(object, resources, extra={}) {
  let disposed=false;
  const stats={calls:0,triangles:0,textureBytes:0,particles:0,lights:0};
  object.traverse(o=>{if(o.isMesh||o.isPoints){stats.calls++;if(o.isMesh)stats.triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}});
  for(const texture of resources.textures || [])stats.textureBytes+=(texture.image?.width||0)*(texture.image?.height||0)*4;
  const result={ok:true,object,resources,stats:{...stats,...extra.stats},...extra,dispose(){
    if(disposed)return;disposed=true;object.removeFromParent();
    for(const r of new Set(Object.values(resources).flat()))r.dispose();
    object.clear();
  }};
  return result;
}

export function foodColour(value, table) {
  if(typeof value!=='string')return '#D9B47A';
  const token=value.match(/fd\.[a-z_]+/);if(token)return table.tokens[token[0]] || '#D9B47A';
  if(value.includes('GRILL'))return table.tokens['fd.bm_vang'];
  if(value.includes('phin_set'))return table.materials.colours['m.alu'];
  return table.tokens[value] || table.materials.colours[value] || (value.match(/#[0-9A-Fa-f]{6}/)||[])[0] || '#D9B47A';
}

function bowl(batch,r,h,segments,colour,x=0,z=0,rim=true) {
  const points=[[0,0.006],[r*0.48,0.006],[r*0.98,h],[r,h],[r*0.92,h-0.004],[r*0.42,0.014],[0,0.014]].map(p=>new THREE.Vector2(...p));
  batch.add(new THREE.LatheGeometry(points,segments),colour,[x,0,z]);
  if(rim)batch.add(new THREE.TorusGeometry(r*0.96,0.0013,3,segments), '#2E68B0',[x,h,z],[1,1,1],[Math.PI/2,0,0]);
}

function vessel(batch,id,table,segments,intactGlass=false) {
  const v=table.vessels[id],d=v.dims||{},r=(d.dia||d.w||0.24)/2,h=d.h||0.012;
  const ceramic='#F1EDE4';
  if(id==='vs.set_bun_cha'){
    bowl(batch,0.06,0.06,segments,ceramic,-0.10,0.025,false);
    bowl(batch,0.12,0.018,segments,ceramic,0.065,0.02,false);
    bowl(batch,0.08,0.025,segments,'#D2B072',0,-0.13,false);
    batch.disc(0.071,0.026,table.tokens['fd.rau_song'],segments,0,-0.13);
    return {r:0.12,h:0.06,w:0.38,d:0.32};
  }
  if(id.startsWith('vs.ly_')){
    // Layered drinks expose their ingredients without a transparent pass.
    // A phin rests on a complete cup; its cut-away belongs only to the HUD.
    const points=[[r*0.72,0],[r,h],[r*0.93,h],[r*0.65,0.006]].map(p=>new THREE.Vector2(...p));
    batch.add(new THREE.LatheGeometry(points,segments,intactGlass?0:Math.PI/2,intactGlass?tau:Math.PI), '#B8D0D0');
    batch.add(new THREE.TorusGeometry(r,0.0018,3,segments),'#DCE6DF',[0,h,0],[1,1,1],[Math.PI/2,0,0]);
    batch.disc(r*0.74,0.004,'#B8D0D0',segments);return {r,h,w:r*2,d:r*2,glass:true};
  }
  if(id==='vs.khay_inox'){
    batch.box([d.w,0.008,d.d],[0,0.008,0],'#C9CED1');
    for(const x of [-d.w/2,d.w/2])batch.box([0.006,h,d.d],[x,h/2,0],'#C9CED1');
    for(const z of [-d.d/2,d.d/2])batch.box([d.w,h,0.006],[0,h/2,z],'#C9CED1');
    batch.box([0.004,h,d.d],[0.015,h/2,0],'#BFC4C6');batch.box([d.w/2,h,0.004],[d.w/4,h/2,0],'#BFC4C6');
  }else if(id==='vs.giay_kraft'||id==='vs.la_chuoi'){
    batch.box([d.w,0.004,d.d],[0,0.002,0],id==='vs.la_chuoi'?'#4E8A3A':'#C9A46A');
    if(id==='vs.giay_kraft')for(const z of [-d.d/2,d.d/2])batch.box([d.w,0.012,0.004],[0,0.006,z],'#C9A46A');
    else batch.box([0.002,0.001,d.d],[0,0.005,0],'#7AAE4E');
  }else if(id==='vs.dia_oval'){
    const temp=foodBatch();bowl(temp,0.1,h,segments,ceramic,0,0,false);batch.add(temp.finish(),ceramic,[0,0,0],[1.5,1,1]);
    batch.add(new THREE.TorusGeometry(0.096,0.0015,3,segments),'#1B7A80',[0,h,0],[1.5,1,1],[Math.PI/2,0,0]);
  }else{
    bowl(batch,r,h,segments,id==='vs.met'?'#D2B072':ceramic,0,0,id==='vs.to'||id==='vs.to_lon');
    if(id==='vs.met')batch.disc(r*0.91,h-0.003,'#4E8A3A',segments);
  }
  return {r,h,w:d.w||r*2,d:d.d||r*2};
}

function ribbon(batch,colour,x,y,z,length,width,phase,steps) {
  const positions=[];
  for(let i=0;i<steps;i++){
    const a=i/steps,b=(i+1)/steps,px=t=>x+(t-.5)*length,pz=t=>z+Math.sin(t*tau+phase)*width*2;
    positions.push(px(a),y,pz(a)-width/2,px(b),y,pz(b)-width/2,px(b),y,pz(b)+width/2,px(a),y,pz(a)-width/2,px(b),y,pz(b)+width/2,px(a),y,pz(a)+width/2);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.computeVertexNormals();batch.add(g,colour);
}

export function buildFoodServing(input) {
  const {foodId,look,lookTable,profile}=input||{};
  if(!FOOD_PROFILES.includes(profile)||!Array.isArray(lookTable?.foods)||!lookTable.vessels||!lookTable.tokens||!lookTable.materials?.colours||!Array.isArray(lookTable.states?.order)||!Object.hasOwn(lookTable.looks||{},look))return foodError('invalid_serving');
  const food=lookTable.foods.find(f=>f?.id===foodId);if(!food||!lookTable.vessels[food.vessel])return foodError('unknown_food');
  if(!Array.isArray(food.parts)||!food.parts.length||food.parts.length>32||food.parts.some(p=>!p||typeof p.token!=='string'||!lookTable.partShapes?.includes(p.shape)||!Number.isFinite(p.n)||p.n<0))return foodError('invalid_parts');
  const dims=lookTable.vessels[food.vessel].dims;
  if(dims&&Object.values(dims).some(v=>!Number.isFinite(v)||v<=0))return foodError('invalid_vessel');
  const batch=foodBatch(),segments=foodSegments(profile),level=Object.keys(lookTable.looks).indexOf(look),v=vessel(batch,food.vessel,lookTable,segments,food.parts.some(p=>p.shape==='phin')),vesselEnd=batch.count,ranges=[];
  const low=profile==='T0',detail=low?4:profile==='T1'?6:8,baseY=v.h*(v.glass?0:0.80)+0.004;
  let layerY=0.006;
  for(const [pi,part] of food.parts.entries()){
    if(part.shape==='sprinkle'&&level===0)continue;
    const start=batch.count;
    const colour=foodColour(part.token,lookTable),n=Math.max(1,Math.min(16,Math.round(part.n))),spread=v.r*0.62;
    const offset=level===0?v.r*0.12:0;
    if(part.shape==='layer'){
      const height=v.h*part.n,rr=v.r*(0.76+layerY/v.h*0.15);
      batch.add(new THREE.CylinderGeometry(rr,rr*0.97,height,segments,1,false),colour,[offset,layerY+height/2,0]);layerY+=height;
    }else if(part.shape==='liquid'){
      const sx=food.vessel==='vs.set_bun_cha'?-0.10:0,rr=food.vessel==='vs.set_bun_cha'?0.052:v.r*0.87;
      batch.disc(rr,baseY,colour,segments,sx,food.vessel==='vs.set_bun_cha'?0.025:0);
    }else if(part.shape==='nest'){
      for(let j=0;j<(low?5:8);j++)ribbon(batch,colour,offset+(food.vessel==='vs.set_bun_cha'?0.065:0),baseY+0.003+j*0.0005,(j-3.5)*v.r*0.095,v.r*1.1,0.002+((part.token.includes('banh_da')||part.token.includes('banh_pho'))?0.002:0),j,low?4:7);
    }else if(part.shape==='side'){
      if(part.token.includes('vs.bat_con')){
        const x=v.w*0.46,z=v.d*0.39;bowl(batch,0.033,0.025,Math.min(segments,8),'#F1EDE4',x,z,false);batch.disc(0.028,0.023,colour,Math.min(segments,8),x,z);
        if(level>=2)batch.disc(0.004,0.024,lookTable.tokens['fd.ot'],6,x+0.01,z);
      }else for(let j=0;j<2;j++)batch.box([0.065,0.014,0.014],[v.r*0.8,baseY+0.014,(j-.5)*0.022],colour,[0,Math.PI/3,0]);
    }else if(part.shape==='sprinkle'){
      const count=low?4:profile==='T1'?7:12;
      for(let j=0;j<count;j++){
        const a=j*2.399+pi,r=Math.sqrt((j+0.5)/count)*v.r*0.72;
        batch.box([0.004,0.002,0.002],[Math.cos(a)*r+offset,baseY+0.018,Math.sin(a)*r],colour,[0,a,0]);
      }
    }else if(part.shape==='phin'){
      // The cut-away itself belongs to the DOM; this is only the intact set.
      const r=0.0425,y=v.h;
      batch.add(new THREE.CylinderGeometry(r*1.3,r*1.3,0.004,segments),'#C9CED1',[0,y+0.002,0]);
      const points=[[0,0],[r*0.92,0],[r,0.07],[r*0.91,0.07],[r*0.83,0.006],[0,0.006]].map(p=>new THREE.Vector2(...p));
      batch.add(new THREE.LatheGeometry(points,segments),'#BFC4C6',[0,y+0.004,0]);
      batch.disc(r*0.88,y+0.072,lookTable.tokens['fd.cf_bot'],segments);
    }else if(part.shape==='stick'){
      batch.add(new THREE.CylinderGeometry(0.0125,0.0125,0.2,Math.min(segments,10),1,false),colour,[offset,0.021,0],[1,1,1],[0,0,Math.PI/2]);
      for(let j=0;j<3;j++)batch.box([0.008,0.001,0.015],[(j-1)*0.047,0.034,0],'#E8D2A2',[0,0.35,0]);
    }else if(part.shape==='line'||part.shape==='drizzle'){
      ribbon(batch,colour,offset,food.id==='banh_mi_que'?0.035:baseY+0.022,(pi-1.5)*0.006,v.r*1.35,0.003,pi,low?4:8);
    }else if(part.shape==='rings'){
      for(let j=0;j<n;j++)batch.add(new THREE.TorusGeometry(0.012,0.0016,3,Math.min(segments,10)),colour,[(j-1.5)*0.025+offset,baseY+0.007,0.018],[1,1,1],[Math.PI/2,0,0]);
    }else{
      const count=part.shape==='pile'?1:n;
      for(let j=0;j<count;j++){
        const a=pi*2.1+j*2.399,rr=count===1?spread*0.55:spread*(0.45+0.45*(j%3)/2);
        let x=Math.cos(a)*rr+offset,z=Math.sin(a)*rr,y=baseY+0.012;
        if(v.glass){x=(j%2-.5)*v.r;z=Math.floor(j/2)*v.r*0.3;y=layerY+0.008;}
        const fan=level>=2?(j-(count-1)/2)*0.20:0;
        if(['cubes','blocks','squares','ice'].includes(part.shape)){
          const size=part.shape==='ice'?0.018:part.shape==='blocks'?0.036:part.shape==='squares'?0.035:0.024;
          batch.box([size,size*0.62,size],[x,y,z],colour,[0,fan,0]);
          if(part.shape==='squares')batch.box([size*0.7,size*0.45,0.001],[x,y,z+size/2+0.001],lookTable.tokens['fd.cua_be']);
          if(part.token.includes('banh_duc'))batch.box([0.007,0.002,0.004],[x,y+size*0.32,z],lookTable.tokens['fd.lac']);
        }else if(part.shape==='rolls'){
          batch.add(new THREE.CylinderGeometry(0.009,0.009,0.045,detail,1,false),colour,[x,y,z],[1,1,1],[0,fan,Math.PI/2]);
        }else if(part.shape==='strips'){
          for(let k=0;k<(count===1?4:1);k++)batch.box([0.04,0.004,0.005],[x,y+k*0.002,z+k*0.008],colour,[0,fan+a*0.2,0]);
        }else if(part.shape==='pillows'){
          batch.add(new THREE.SphereGeometry(1,detail,3,0,Math.PI),colour,[x,y,z],[0.028,0.012,0.022],[Math.PI/2,0,fan]);
          batch.box([0.052,0.002,0.004],[x,y,z], '#E6C58A',[0,fan,0]);
        }else{
          const size=part.shape==='pile'?[v.r*0.42,0.023,v.r*0.35]:part.shape==='rafts'?[0.023,0.010,0.017]:part.shape==='slices'?[0.022,0.005,0.012]:part.shape==='balls'?[0.016,0.016,0.016]:[0.020,0.006,0.020];
          batch.blob(size,[x,y,z],colour,detail);
          if(part.token==='fd.trung')batch.blob([0.011,0.003,0.011],[x,y+0.006,z],lookTable.tokens['fd.trung_trang'],detail);
          if(part.token==='fd.banh_ran'&&j===0)batch.disc(0.009,y+0.016,lookTable.tokens['fd.do_xanh'],detail,x,z);
        }
      }
    }
    ranges.push({start,end:batch.count,shape:part.shape});
  }
  const garnishStart=batch.count;
  if(level===0){
    for(let i=0;i<2;i++)batch.blob([0.007,0.0015,0.012],[(i?-.7:.65)*v.r,v.h+0.001,v.r*0.6],foodColour(food.parts[0].token,lookTable),6);
  }
  if(level>=2){
    const garnish=food.parts.find(p=>p.shape==='sprinkle')||food.parts.find(p=>['rings','drizzle','line'].includes(p.shape))||food.parts.at(-1);
    const colour=foodColour(garnish.token,lookTable);
    for(let i=0;i<(level===3?4:2);i++){
      const a=i*tau/(level===3?4:3);batch.blob([0.012,0.002,0.004],[Math.cos(a)*v.r*0.55,(v.glass?layerY:baseY)+0.026,Math.sin(a)*v.r*0.55],colour,6);
    }
  }
  if(level===3)ribbon(batch,'#F4F4F2',v.r*0.1,(v.glass?layerY:baseY)+0.028,-v.r*0.3,v.r*0.5,0.0015,0,5);
  const chopsticksStart=batch.count;
  if(!v.glass)for(const x of [-0.009,0.009])batch.box([0.004,0.004,Math.max(0.16,v.w*1.1)],[x,v.h+0.008,0],'#C99A66',[0,Math.PI/4,0]);
  const geometry=batch.finish(),material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(geometry,material);mesh.name=`food:${food.id}:${look}`;mesh.userData={foodId:food.id,look,profile,parts:food.parts.map(p=>p.shape),state:'plated'};
  const object=new THREE.Group();object.add(mesh);
  const originalPositions=geometry.attributes.position.array.slice(),originalColours=geometry.attributes.color.array.slice(),originalNormals=geometry.attributes.normal.array.slice();
  let dead=false;
  function setState(model={}){
    if(dead||!model||typeof model!=='object'||!lookTable.states.order.includes(model.state))return foodError('invalid_food_state');
    const state=model.state,p=geometry.attributes.position.array,c=geometry.attributes.color.array,n=geometry.attributes.normal.array;
    p.set(originalPositions);c.set(originalColours);n.set(originalNormals);
    const scaleX=state==='raw'?0.90:state==='eaten'?0.80:1,scaleY=state==='raw'||state==='overdone'?0.85:state==='cooking'?0.94:state==='eaten'?0.20:1,scaleZ=state==='eaten'?0.80:1;
    const colour=typeof model.colour==='string'&&/^#[\da-f]{6}$/i.test(model.colour)?new THREE.Color(model.colour):null;
    const sides=Array.isArray(model.sideColours)&&model.sideColours.length===2&&model.sideColours.every(v=>typeof v==='string'&&/^#[\da-f]{6}$/i.test(v))?model.sideColours.map(v=>new THREE.Color(v)):null;
    for(const range of ranges)for(let i=range.start;i<range.end;i++){
      const at=i*3,solid=!['liquid','layer','side'].includes(range.shape),collapsed=state==='eaten'&&solid&&Math.floor((i-range.start)/3)%5!==0;
      if(state==='raw'){p[at]*=0.90;p[at+1]*=0.85;if(solid){c[at]=Math.min(1,c[at]*1.2);c[at+1]=Math.min(1,c[at+1]*1.2);c[at+2]=Math.min(1,c[at+2]*1.2);}}
      if(state==='prepped')p[at]+=(Math.floor(i/3)%2?1:-1)*0.003;
      if(state==='cooking')p[at+1]=baseY+(p[at+1]-baseY)*0.94;
      if(state==='overdone')p[at+1]=baseY+(p[at+1]-baseY)*0.85;
      if(state==='eaten'){
        if(collapsed){p[at]=0;p[at+1]=0.014;p[at+2]=0;}
        else {p[at]*=0.80;p[at+1]=0.014+(p[at+1]-0.014)*0.20;p[at+2]*=0.80;}
      }
      // Inverse-transpose of the current positive diagonal scale preserves the
      // authored smooth normals; rebuilding faces would flatten this batch.
      if(!collapsed&&(scaleX!==1||scaleY!==1||scaleZ!==1)){
        const nx=originalNormals[at]/scaleX,ny=originalNormals[at+1]/scaleY,nz=originalNormals[at+2]/scaleZ,length=Math.hypot(nx,ny,nz);
        if(length>=1e-12){n[at]=nx/length;n[at+1]=ny/length;n[at+2]=nz/length;}
      }
      if(solid&&(colour||sides)){
        const tint=sides?sides[originalNormals[at+1]>=0?0:1]:colour;c[at]=tint.r;c[at+1]=tint.g;c[at+2]=tint.b;
      }
    }
    for(let i=garnishStart;i<chopsticksStart;i++)if(!['done','plated','served'].includes(state)){p[i*3]=0;p[i*3+1]=0.014;p[i*3+2]=0;}
    for(let i=chopsticksStart;i<p.length/3;i++)if(state!=='eaten'){p[i*3]=0;p[i*3+1]=0;p[i*3+2]=0;}
    geometry.attributes.position.needsUpdate=true;geometry.attributes.color.needsUpdate=true;geometry.attributes.normal.needsUpdate=true;geometry.computeBoundingBox();geometry.computeBoundingSphere();mesh.userData.state=state;
    return Object.freeze({ok:true,state,vesselVertices:vesselEnd});
  }
  setState({state:'plated'});
  const owned=ownFoodObject(object,{geometries:[geometry],materials:[material],textures:[]},{foodId:food.id,look,profile,hot:food.hot}),dispose=owned.dispose;
  return {...owned,setState,dispose(){if(dead)return;dead=true;dispose();}};
}
