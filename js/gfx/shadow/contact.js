import { InstancedMesh, InstancedBufferAttribute, DynamicDrawUsage, Matrix4, Box3 } from 'three';
import { contactShadowGeometry, kitShadowMaterial } from '../../models_kit.js';
import { subsystemOf } from '../subsys.js';
import { cascadeLayout } from './csm.js';

function isContactDrawable(o){
  const m=o.material;
  return !!(o.userData?.contactShadow||o.userData?.hasContactShadow||o.geometry?.getAttribute('aSA')||
    m?.customProgramCacheKey?.()==='hp-kit-shadow'||
    (o.geometry?.type==='CircleGeometry'&&m?.transparent&&m?.depthWrite===false&&m?.color?.getHex()===0));
}
function hasContact(root){
  if(root.userData?.contactShadow||root.userData?.hasContactShadow)return true;
  let found=false;
  root.traverse?.(o=>{
    if(isContactDrawable(o))found=true;
  });
  return found;
}

/** Audit only. No global lookup: XB4H passes window.__hpProps.lists explicitly.
 * Sources retain caller list/object identities; collect again at a streaming
 * boundary. Existing procedural NPC and ridden-vehicle disks are recognized. */
export function collectContactCasters({scene,propsLists={},world}={}) {
  const audit=[
    {name:'traffic',covered:true,source:'traffic_shadow / js/traffic.js'},
    {name:'remote_avatars',covered:true,source:'mp_shadow / js/net/remote_avatars.js'},
    {name:'player',covered:true,source:'player.blob / js/main.js'},
    {name:'ridden_vehicles',covered:true,source:'blobShadow / js/vehicles.js'},
  ],sources=[],records=[];
  // PROVISIONAL (XB10/XH1): footprint radii/alpha for lists without kit metadata.
  const groups={cars:[.95,2.2,.32],bikes:[.4,1,.28],bikesCov:[.5,1.2,.28],walkI:[.32,.42,.23],standI:[.32,.42,.23],sitI:[.38,.4,.23],stoolI:[.25,.25,.2],cartI:[.7,1,.25],coaches:[1.3,4.5,.32],covered:[1,2.4,.3]};
  for(const [name,footprint]of Object.entries(groups)){
    const list=propsLists[name]??[];audit.push({name,covered:false,count:list.length,source:'propsLists.'+name});sources.push({name,list});
    for(const row of list)records.push({row,object:null,instance:-1,rx:row.hw??footprint[0],rz:row.len?row.len/2:footprint[1],alpha:footprint[2],minY:0,world});
  }
  const seen=new Set(),bounds=new Box3();
  function addObject(object,name,root){
    if(seen.has(object))return;seen.add(object);
    // PROVISIONAL (XB10/XH1): minimum unannotated mesh/group footprint radii.
    let geometry=object.geometry,minY=0,rx=.32,rz=.42,alpha=.23;
    if(geometry){
      if(!geometry.boundingBox)geometry.computeBoundingBox();const b=geometry.boundingBox;
      minY=b.min.y;rx=Math.max(.15,(b.max.x-b.min.x)/2);rz=Math.max(.15,(b.max.z-b.min.z)/2);
      const sh=geometry.userData?.shadow;if(sh){rx=sh[0];rz=sh[1];alpha=sh[2];}
    }else{bounds.setFromObject(object);rx=Math.max(.25,(bounds.max.x-bounds.min.x)/2);rz=Math.max(.3,(bounds.max.z-bounds.min.z)/2);}
    const count=object.isInstancedMesh?object.count:1;
    for(let i=0;i<count;i++)records.push({row:null,object,instance:object.isInstancedMesh?i:-1,rx,rz,alpha,minY,world});
    sources.push({name,object:root??object,caster:object,count});
  }
  if(scene)scene.traverse(root=>{
    const sys=subsystemOf(root);
    if(!['npc','actors'].includes(sys)||subsystemOf(root.parent)===sys)return;
    // Direct sibling disks belong to this actor/root; nested disks belong only
    // to their individual branches. Remote instance batches share mp_shadow.
    if(/^mp_/.test(root.name)||isContactDrawable(root)||root.children.some(isContactDrawable)){
      audit.push({name:root.name||sys,covered:true,source:'existing root/shared contact shadow'});return;
    }
    // Props fallback meshes use exactly the list sources above, not a second disk.
    if(/^props_people/.test(root.name)&&propsLists.walkI){audit.push({name:root.name,covered:false,source:'propsLists people (deduplicated)'});return;}
    const branches=root.isMesh?[root]:root.children.filter(o=>!o.isBone);
    let missing=0,covered=0;
    for(const branch of branches){
      if(hasContact(branch)){covered++;continue;}
      if(!branch.isMesh&&!branch.children.length)continue;
      addObject(branch,root.name||sys,root);missing++;
    }
    audit.push({name:root.name||sys,covered:missing===0,existingBranches:covered,uncoveredBranches:missing,source:'scene '+sys});
  });
  return {audit,sources,records};
}

/** One hp-kit-shadow mesh; selection scans at most 32 candidates per call after
 * >5 m of camera movement or one second since the last completed sweep.
 * Selected transforms follow every frame; update() uses retained storage. */
export function createContactShadows({profile,casters={records:[],audit:[],sources:[]},maxInstances}={}) {
  const layout=cascadeLayout(profile),id=layout.profile;
  // PROVISIONAL (XB10/XH1): owner-proposed radius/caps. Scan work is capped at
  // 32 candidates per call; the retained heap/scan order is unchanged.
  const limits={T3:[60,256],T2:[50,192],T2M:[35,128],T1:[25,96],T0:[0,0]},[radius,cap]=limits[id];
  const capacity=Math.min(cap,maxInstances??cap);
  if(!Number.isInteger(capacity)||capacity<0)throw new RangeError('xb4b: maxInstances');
  const records=Array.isArray(casters)?casters:casters.records??[];
  let mesh=null,geometry=null,material=null;
  if(layout.contact&&capacity){
    geometry=contactShadowGeometry(1,1,1);geometry.setAttribute('aShA',new InstancedBufferAttribute(new Float32Array(capacity),1).setUsage(DynamicDrawUsage));
    material=kitShadowMaterial();mesh=new InstancedMesh(geometry,material,capacity);mesh.name='gfx4b_contact';mesh.count=0;mesh.castShadow=false;mesh.receiveShadow=false;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(DynamicDrawUsage);mesh.userData.gfxSys='actors';mesh.userData.contactShadow=true;
  }
  // The last two origin slots retain elapsed time and its summation correction.
  const workBuffers={front:new Int32Array(capacity),back:new Int32Array(capacity),distance:new Float64Array(capacity),sample:new Float64Array(8),origin:new Float64Array(4)},matrix=new Matrix4(),instance=new Matrix4();
  const sample=workBuffers.sample,origin=workBuffers.origin;
  let front=workBuffers.front,back=workBuffers.back,active=0,selected=0,cursor=0,busy=false,initialized=false,refreshes=0,visited=0,disposed=false;
  function read(rec){
    // Local numbers stay unboxed. Captured floating scratch variables would
    // allocate HeapNumbers on each read even without an explicit `new`.
    let x,y,z,cos=1,sin=0,rx=rec.rx,rz=rec.rz,alpha=rec.alpha;
    if(rec.row){
      // PROVISIONAL (XB10/XH1): flat ground only when neither y nor a surface
      // query is supplied. XB4H must pass world for terrain/bridge placement.
      const p=rec.row;x=p.x;y=p.y??0;z=p.z;const heading=p.heading??0;cos=Math.cos(heading);sin=Math.sin(heading);
    }else{
      const o=rec.object;
      let e=o.matrixWorld.elements;
      if(rec.instance>=0){instance.fromArray(o.instanceMatrix.array,rec.instance*16);matrix.multiplyMatrices(o.matrixWorld,instance);e=matrix.elements;}
      x=e[12];z=e[14];y=e[13]+(rec.minY?rec.minY*Math.sqrt(e[4]*e[4]+e[5]*e[5]+e[6]*e[6]):0);
      // The world basis already contains yaw. Avoid atan2 -> sin/cos and a
      // 16-element copy for every selected actor on every frame.
      const planar=Math.sqrt(e[8]*e[8]+e[10]*e[10])||1;cos=e[10]/planar;sin=e[8]/planar;
      rx*=Math.sqrt(e[0]*e[0]+e[1]*e[1]+e[2]*e[2]);rz*=Math.sqrt(e[8]*e[8]+e[9]*e[9]+e[10]*e[10]);
      for(let a=o;a;a=a.parent)if(a.visible===false){alpha=0;break;}
    }
    if(rec.world?.surfaceY)y=rec.world.surfaceY(x,z,y);
    sample[0]=x;sample[1]=y;sample[2]=z;sample[3]=cos;sample[4]=sin;sample[5]=rx;sample[6]=rz;sample[7]=alpha;
  }
  function update(frame={}){
    if(disposed||!mesh)return;
    const c=frame.camera?.position??frame.playerPos;if(!c)return;
    const dt=frame.realDt??frame.dt;
    if(Number.isFinite(dt)&&dt>0){
      const delta=dt-origin[3],elapsed=origin[2]+delta;
      origin[3]=(elapsed-origin[2])-delta;origin[2]=Math.min(1,elapsed);
    }
    if(!busy&&(!initialized||origin[2]>=1||(c.x-origin[0])**2+(c.z-origin[1])**2>25)){
      initialized=true;busy=true;cursor=0;selected=0;origin[0]=c.x;origin[1]=c.z;refreshes++;
    }
    if(busy){
      const end=Math.min(records.length,cursor+32);
      for(;cursor<end;cursor++){
        read(records[cursor]);visited++;const x=sample[0],z=sample[2],alpha=sample[7],d=(x-origin[0])**2+(z-origin[1])**2;
        if(d>radius*radius||alpha===0)continue;
        // Retained max heap: bounded O(log(capacity)) replacement, no sort/allocation.
        const distances=workBuffers.distance;
        if(selected<capacity){
          let at=selected++;
          while(at>0){const parent=(at-1)>>1;if(distances[parent]>=d)break;distances[at]=distances[parent];back[at]=back[parent];at=parent;}
          distances[at]=d;back[at]=cursor;
        }else if(d<distances[0]){
          let at=0;
          while(at*2+1<selected){let child=at*2+1;if(child+1<selected&&distances[child+1]>distances[child])child++;if(distances[child]<=d)break;distances[at]=distances[child];back[at]=back[child];at=child;}
          distances[at]=d;back[at]=cursor;
        }
      }
      if(cursor===records.length){const swap=front;front=back;back=swap;active=selected;busy=false;origin[2]=0;origin[3]=0;}
    }
    const a=mesh.instanceMatrix.array,sh=geometry.getAttribute('aShA').array;
    for(let i=0;i<active;i++){
      read(records[front[i]]);const x=sample[0],y=sample[1],z=sample[2],cos=sample[3],sin=sample[4],rx=sample[5],rz=sample[6],alpha=sample[7],k=i*16;
      a[k]=cos*rx;a[k+1]=0;a[k+2]=-sin*rx;a[k+3]=0;a[k+4]=0;a[k+5]=1;a[k+6]=0;a[k+7]=0;
      a[k+8]=sin*rz;a[k+9]=0;a[k+10]=cos*rz;a[k+11]=0;a[k+12]=x;a[k+13]=y;a[k+14]=z;a[k+15]=1;
      sh[i]=(x-c.x)**2+(z-c.z)**2<=radius*radius?alpha:0;
    }
    mesh.count=active;mesh.instanceMatrix.needsUpdate=true;geometry.getAttribute('aShA').needsUpdate=true;
  }
  return {mesh,update,info:()=>({profile:id,radius,capacity,program:'hp-kit-shadow',workBuffers,audit:casters.audit??[],sources:(casters.sources??[]).map(s=>({name:s.name,count:s.list?.length??s.count??0}))}),
    stats:()=>({instances:active,refreshes,pending:busy,cursor,visited}),dispose(){if(disposed)return;disposed=true;mesh?.removeFromParent();mesh?.dispose();geometry?.dispose();material?.dispose();}};
}
