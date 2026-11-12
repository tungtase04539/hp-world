import * as THREE from 'three';
import {streetModelParts,streetProfile} from './world_meshes.js';
import {gameHourFloat,GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../shared/v2/clock.js';

export const CANDLE_DECOR_VERSION=1;
const hash=text=>{let n=2166136261;for(const c of text)n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;return n;};
const order=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;

/** Join presentations to authored stalls, never to the event's road marker. */
export function candleSites(tables, active){
  const enabled=new Set((tables?.events?.rows??[]).filter(row=>row.effects?.candleDecor===true).map(row=>row.id));
  const stalls=(tables?.transit_geo?.objects??[]).filter(row=>row.kind==='tea_stall');
  const sites=new Map();
  for(const event of Array.isArray(active)?active:[]){
    if(!event||typeof event.id!=='string'||!enabled.has(event.type))continue;
    for(const stall of stalls){
      const pose=stall.render?.pose;
      if(stall.zone!==event.zone||!pose||![pose.x,pose.z,pose.yaw].every(Number.isFinite))continue;
      const id=`${event.id}:${stall.id}`;
      sites.set(id,Object.freeze({id,eventId:event.id,zone:event.zone,stallId:stall.id,
        x:pose.x,z:pose.z,yaw:pose.yaw,sellerOnly:stall.render.existingGeometry===true}));
    }
  }
  return Object.freeze([...sites.values()].sort(order));
}

/** Local metre recipes. The cabinet top is separate from the public tea table.
 * The entire recipe fits its 4cm inset, including the decorative halo plane. */
export function candleParts(tables, site, tier){
  const stall=tables.transit_geo.objects.find(row=>row.id===site.stallId);
  const placement={id:stall.id,modelId:stall.render.modelId,pose:stall.render.pose,sellerOnly:site.sellerOnly};
  const frame=streetModelParts(tables,placement,tier).find(part=>part.id==='tea_box_frame');
  const [x,y,z]=[frame.p[0],frame.p[1]+frame.s[1]/2,frame.p[2]],low=streetProfile(tier)==='T1';
  const parts=[];
  const add=(id,t,p,s,cls,color,extra={})=>parts.push(Object.freeze({id,t,p:Object.freeze(p),s:Object.freeze(s),class:cls,color,...extra}));
  add('tray','b',[x,y+.009,z],[.60,.018,.32],'body','#806343');
  const offsets=low?[[-.14,0,.17],[.14,0,.22]]:[[-.22,-.09,.16],[-.09,-.09,.20],[.04,-.09,.14],[-.16,.07,.13],[-.02,.07,.18]];
  const flame=(id,px,base,pz)=>{
    for(const ry of [0,90])add(`${id}.flame.${ry}`,'p',[px,base+.04,pz],[.046,.08],'flame','#fff1b5',{ry});
  };
  for(const [i,[dx,dz,height]]of offsets.entries()){
    add(`candle.${i}`,'c',[x+dx,y+.018+height/2,z+dz],[.025,.028,height],'body','#eee0bc',{seg:low?5:8});
    flame(`candle.${i}`,x+dx,y+.018+height,z+dz);
  }
  if(!low){
    const jx=x+.21,jz=z+.035;
    add('lantern.base','c',[jx,y+.028,jz],[.06,.06,.02],'body','#76502b',{seg:8});
    // Open jar ribs keep the flame visible without a fourth glass material.
    for(const dx of [-.042,.042])for(const dz of [-.042,.042])
      add(`lantern.jar.${dx}.${dz}`,'b',[jx+dx,y+.115,jz+dz],[.008,.154,.008],'body','#b77f38');
    add('lantern.lid','c',[jx,y+.199,jz],[.06,.06,.014],'body','#76502b',{seg:8});
    for(const dx of [-.04,.04])add(`lantern.handle.${dx}`,'b',[jx+dx,y+.234,jz],[.008,.056,.008],'body','#76502b');
    add('lantern.handle.top','b',[jx,y+.266,jz],[.088,.008,.008],'body','#76502b');
    flame('lantern',jx,y+.10,jz);
    add('halo','p',[x,y+.21,z+.005],[.62,.36],'halo','#ffb75a');
  }
  return Object.freeze(parts);
}

const geometryBytes=g=>Object.values(g.attributes).reduce((sum,a)=>sum+a.array.byteLength,0);
function primitive(part){
  let g=part.t==='b'?new THREE.BoxGeometry(...part.s):part.t==='c'
    ?new THREE.CylinderGeometry(...part.s,part.seg,1,part.open===true):new THREE.PlaneGeometry(...part.s);
  if(part.class==='flame'){
    const position=g.attributes.position;
    for(let i=0;i<position.count;i++)if(position.getY(i)>0)position.setX(i,position.getX(i)*.08);
  }
  if(g.index){const indexed=g;g=g.toNonIndexed();indexed.dispose();}
  return g;
}

// Merge by class across every visible site, including UVs for the one halo map.
function mergedGeometry(entries){
  const positions=[],normals=[],colors=[],uvs=[];
  const v=new THREE.Vector3(),n=new THREE.Vector3();
  for(const {part,world}of entries){
    const g=primitive(part);
    try{
      const local=new THREE.Matrix4().compose(new THREE.Vector3(...part.p),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0,(part.ry??0)*Math.PI/180,0)),new THREE.Vector3(1,1,1));
      const matrix=world.clone().multiply(local),normal=new THREE.Matrix3().getNormalMatrix(matrix),color=new THREE.Color(part.color);
      const a=g.attributes;
      for(let i=0;i<a.position.count;i++){
        v.fromBufferAttribute(a.position,i).applyMatrix4(matrix);positions.push(v.x,v.y,v.z);
        n.fromBufferAttribute(a.normal,i).applyMatrix3(normal).normalize();normals.push(n.x,n.y,n.z);
        colors.push(color.r,color.g,color.b);uvs.push(a.uv.getX(i),a.uv.getY(i));
      }
    }finally{g.dispose();}
  }
  const g=new THREE.BufferGeometry();
  for(const [key,values,size]of [['position',positions,3],['normal',normals,3],['color',colors,3],['uv',uvs,2]])g.setAttribute(key,new THREE.Float32BufferAttribute(values,size));
  g.computeBoundingBox();g.computeBoundingSphere();return g;
}

export function startCandleDecor(ctx, game, {active, hooks, alive=()=>true, realNow=()=>performance.now(), reducedMotion}){
  const root=new THREE.Group();root.name='sevc-candles';root.userData.sites=[];
  const tier=ctx.tier,profile=streetProfile(tier),low=profile==='T1',mats={};
  const radius=ctx.tables.transit_geo.kit.models.tea_stall.budget.visibleM[low?'T1/T0':'T3/T2'];
  let dead=false,off=()=>{},texture=null,canvas=null,signature='',sites=[],perSite=[],builds=0;
  let lastSecond=null,lastX=Infinity,lastZ=Infinity;
  const reduced=()=>low||(typeof reducedMotion==='function'?reducedMotion():reducedMotion??globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true);
  function materials(halo){
    if(!mats.body){
      mats.body=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,metalness:0,emissive:0x332211,emissiveIntensity:.18});
      mats.flame=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.96,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
      mats.flame.forceSinglePass=true;
      for(const [key,m]of Object.entries(mats))m.name=`sevc-candles:${key}`;
    }
    if(halo&&!mats.halo){
      canvas=(ctx.document??globalThis.document).createElement('canvas');
      canvas.width=canvas.height=tier>=3?64:32;
      const o=canvas.getContext('2d'),size=canvas.width;
      const gradient=o.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);
      gradient.addColorStop(0,'rgba(255,235,180,0.8)');gradient.addColorStop(.3,'rgba(255,179,76,0.3)');gradient.addColorStop(1,'rgba(255,138,32,0)');
      o.fillStyle=gradient;o.fillRect(0,0,size,size);
      texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;
      mats.halo=new THREE.MeshBasicMaterial({map:texture,vertexColors:true,transparent:true,opacity:.32,
        blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
      mats.halo.forceSinglePass=true;mats.halo.name='sevc-candles:halo';
    }
  }
  function clear(){
    root.removeFromParent();
    for(const mesh of [...root.children]){root.remove(mesh);mesh.geometry.dispose();}
    root.userData.sites=[];sites=[];perSite=[];signature='';
  }
  function rebuild(selected,halo,key){
    const groups=new Map(),staged=[],counts=[];
    try{
      materials(halo);
      for(const site of selected){
        const ground=game.surfaceY(site.x,site.z,game.pState.pos.y);
        const world=new THREE.Matrix4().compose(new THREE.Vector3(site.x,ground,site.z),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0,site.yaw,0)),new THREE.Vector3(1,1,1));
        let triangles=0;
        for(const part of candleParts(ctx.tables,site,tier)){
          if(part.class==='halo'&&!halo)continue;
          if(!groups.has(part.class))groups.set(part.class,[]);
          groups.get(part.class).push({part,world});
          triangles+=part.t==='b'?12:part.t==='c'?(part.open?2:4)*part.seg:2;
        }
        counts.push({id:site.id,triangles});
      }
      for(const [cls,entries]of groups){
        const mesh=new THREE.Mesh(mergedGeometry(entries),mats[cls]);
        mesh.name=`sevc-candles:${cls}`;mesh.userData={gfxSys:'street',class:cls};mesh.castShadow=false;
        staged.push(mesh);
      }
    }catch(error){for(const mesh of staged)mesh.geometry.dispose();throw error;}
    clear();
    root.add(...staged);sites=selected;perSite=counts;signature=key;
    root.userData.sites=selected.map(site=>site.id);ctx.scene.add(root);builds++;
  }
  function flicker(){
    if(!sites.length)return;
    const phase=realNow()*.006;
    mats.flame.opacity=reduced()?.96:.93+.06*sites.reduce((sum,site)=>sum+Math.sin(phase+hash(site.id)/0x100000000*Math.PI*2),0)/sites.length;
  }
  function update(force=false){
    if(dead)return;
    if(!alive()){dispose();return;}
    const now=ctx.nowMs(),second=Math.floor((now-V2_CLOCK_EPOCH_MS)*86400/(GAME_DAY_S*1000)),p=ctx.player.pos();
    if(force||second!==lastSecond||Math.hypot(p.x-lastX,p.z-lastZ)>=2){
      const selected=candleSites(ctx.tables,active()).filter(site=>Math.hypot(site.x-p.x,site.z-p.z)<=radius);
      const hour=gameHourFloat(now),halo=!low&&(hour>=18||hour<6);
      const key=JSON.stringify([selected.map(site=>site.id),halo]);
      if(!selected.length){if(sites.length)clear();}
      else if(key!==signature)rebuild(selected,halo,key);
      lastSecond=second;lastX=p.x;lastZ=p.z;
    }
    flicker();
  }
  function stats(){
    return {version:CANDLE_DECOR_VERSION,tier,profile,sites:[...root.userData.sites],calls:root.children.length,
      triangles:root.children.reduce((sum,mesh)=>sum+mesh.geometry.attributes.position.count/3,0),perSite:perSite.map(row=>({...row})),
      geometryBytes:root.children.reduce((sum,mesh)=>sum+geometryBytes(mesh.geometry),0),
      materials:Object.keys(mats).length,textures:texture?1:0,textureBytes:texture?canvas.width*canvas.height*4:0,
      halo:root.children.some(mesh=>mesh.userData.class==='halo'),lights:0,builds,flicker:mats.flame?.opacity??0,disposed:dead};
  }
  function dispose(){
    if(dead)return;dead=true;off();clear();
    for(const [key,m]of Object.entries(mats)){m.dispose();delete mats[key];}
    texture?.dispose();texture=null;if(canvas)canvas.width=canvas.height=1;
  }
  try{off=hooks.on('frame',()=>update());update(true);}catch(error){dispose();throw error;}
  return {root,update,stats,dispose};
}
