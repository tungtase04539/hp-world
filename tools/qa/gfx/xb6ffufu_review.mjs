// Cases for xb6f_review.mjs --mode review --followup --base-root DIR.
// Default: 640x360 software QA. --hardware requests 1280x720 and rejects software.
import fs from 'node:fs';
import path from 'node:path';

// The accepted road sightline from the exact-instance pixel review. Retain the
// known camera instead of repeatedly picking an occluded crown in a tree row.
// The normal render and hide-target pixel check below still gate every rerun.
export function roadSightlines(T,scene,world,roads,groundHeight){
 const tree=world.trees.recs.find(r=>r.sp===2&&Math.hypot(r.x-1015.2555478776267,r.z-643.7888351433867)<.01);
 if(!tree)throw Error('Known Ho An Bien phuong is absent');
 const x=1065.5867517005286,z=348.04102040634166;
 let road=null;
 for(const rd of roads)for(let j=1;j<rd.pts.length;j++){
  const [ax,az]=rd.pts[j-1],[bx,bz]=rd.pts[j],dx=bx-ax,dz=bz-az;
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
  if(Math.hypot(x-ax-t*dx,z-az-t*dz)<.02)road=rd.name||rd.c;
 }
 if(!road)throw Error('Accepted camera no longer lies on a road centre line');
 const position=[x,groundHeight(x,z)+(world.roadNet?.surfaceAt(x,z)||0)+7,z],target=[tree.x,tree.y+tree.H*.7,tree.z];
 const distance=Math.hypot(...position.map((v,i)=>v-target[i]));
 if(Math.abs(distance-300)>.02)throw Error('Accepted phuong is no longer 300 m away');
 return {tested:1,source:'accepted exact-target pixel review on merged noibo',clear:[{tree,road,position,target,cameraHeight:7,distance}]};
}

export async function runFollowup({pg,shot,render,out,report,save,only}){
 const runs=k=>only==='all'||only.split(',').includes(k);
 const tree=await pg.evaluate(()=>__hp.world.trees.recs.filter(r=>r.sp===2&&r.hero<0).sort((a,b)=>Math.hypot(a.x+234,a.z-166)-Math.hypot(b.x+234,b.z-166))[0]);
 report.phuong=tree;report.followup={};save();
 async function pair(id,before,after){
  const imgs=[before,after].map(n=>fs.readFileSync(path.join(out,n+'.png')).toString('base64'));
  const png=await pg.evaluate(async imgs=>{
   const a=await Promise.all(imgs.map(async b=>{const i=new Image();i.src='data:image/png;base64,'+b;await i.decode();return i;}));
   const c=document.createElement('canvas');c.width=a[0].width*2;c.height=a[0].height+24;const g=c.getContext('2d');
   g.fillStyle='#101820';g.fillRect(0,0,c.width,c.height);g.fillStyle='#fff';g.font='14px sans-serif';
   a.forEach((i,n)=>{g.drawImage(i,n*i.width,24);g.fillText(n?'XB6FFUFU after':'merged noibo before',n*i.width+8,17);});return c.toDataURL('image/png').split(',')[1];
  },imgs);fs.writeFileSync(path.join(out,id+'_side_by_side.png'),Buffer.from(png,'base64'));
 }
 function pixels(r){return Buffer.from(r.rgba,'base64');}
 const w=report.viewport.width,h=report.viewport.height;
 function region(a,roi){let sum=0,n=0,black=0;for(let y=roi[1];y<roi[1]+roi[3];y++)for(let x=roi[0];x<roi[0]+roi[2];x++){
  const i=((h-1-y)*w+x)*4,Y=.2126*a[i]+.7152*a[i+1]+.0722*a[i+2];sum+=Y;n++;black+=+(Y<12);
 }return {meanLuma:sum/n,nearBlack: black,pixels:n};}
 async function targetPixels(r,tree,id){
  // Hide exactly the known tree instance, leaving all other trees/occluders in
  // place. Pixel differences identify the visible target rather than nearby red.
  const mask=await pg.evaluate(tree=>{
   const hp=__hp,T=hp.THREE,moved=[];
   hp.scene.traverse(o=>{if(!o.isInstancedMesh||!o.name.startsWith('trees_'))return;
    const a=o.instanceMatrix.array;for(let k=0;k<o.count;k++)if(Math.abs(a[k*16+12]-tree.x)<.01&&Math.abs(a[k*16+14]-tree.z)<.01){
     moved.push([o,k,a[k*16+13]]);a[k*16+13]-=10000;o.instanceMatrix.needsUpdate=true;
    }
   });
   const auto=hp.renderer.shadowMap.autoUpdate;hp.renderer.shadowMap.autoUpdate=false;hp.renderer.shadowMap.needsUpdate=false;
   if(hp.post.composer)hp.post.composer.render(0);else hp.renderer.render(hp.scene,hp.camera);
   const gl=hp.renderer.getContext(),a=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,a);
   for(const [o,k,y] of moved){o.instanceMatrix.array[k*16+13]=y;o.instanceMatrix.needsUpdate=true;}hp.renderer.shadowMap.autoUpdate=auto;
   const kit=hp.world.trees.kits[tree.kit],radius=kit.radMax*tree.sxz*tree.cs;
   const low=tree.y+(kit.base+tree.lift)*tree.sy,high=tree.y+(kit.top+tree.lift)*tree.sy;
   const corners=[];for(const x of [-radius,radius])for(const y of [low,high])for(const z of [-radius,radius]){
    const p=new T.Vector3(tree.x+x,y,tree.z+z).project(hp.camera);corners.push([(p.x+1)*gl.drawingBufferWidth/2,(1-p.y)*gl.drawingBufferHeight/2]);
   }
   let b='';for(let i=0;i<a.length;i+=8192)b+=String.fromCharCode(...a.subarray(i,i+8192));
   return {without:btoa(b),instances:moved.length,crown:{lift:tree.lift,cs:tree.cs,sy:tree.sy,low,high,radius},rect:[Math.min(...corners.map(p=>p[0])),Math.min(...corners.map(p=>p[1])),Math.max(...corners.map(p=>p[0])),Math.max(...corners.map(p=>p[1]))]};
  },tree);
  const a=pixels(r),b=Buffer.from(mask.without,'base64');
  if(id){const {gzipSync}=await import('node:zlib');fs.writeFileSync(path.join(out,id+'.without.rgba.gz'),gzipSync(b));}
  let changed=0,red=0,green=0;const rect=mask.rect;
  for(let y=Math.max(0,Math.floor(rect[1]));y<Math.min(h,Math.ceil(rect[3]));y++)for(let x=Math.max(0,Math.floor(rect[0]));x<Math.min(w,Math.ceil(rect[2]));x++){
   const i=((h-1-y)*w+x)*4;if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])<18)continue;
   changed++;red+=+(a[i]>a[i+1]*1.3&&a[i]>a[i+2]*1.4&&a[i+1]-a[i+2]<(a[i]-a[i+2])*.42&&a[i]>35);green+=+(a[i+1]>a[i]*1.05&&a[i+1]>a[i+2]*1.15&&a[i+1]>25);
  }
  const colour=red+green;return {instances:mask.instances,crown:mask.crown,rect,changed,red,green,redFraction:colour?red/colour:0,greenFraction:colour?green/colour:0,inFrame:rect[0]>=0&&rect[1]>=0&&rect[2]<=w&&rect[3]<=h};
 }
 if(runs('wet')){
  await pg.evaluate(async()=>{(await import('/js/gfx/surfaces/wet_input.js')).wetInput().update(480,{rain:1,wetness:1});});
  const v={x:220.7,z:-456.5,yaw:Math.PI/2,pitch:.03,dist:.01,time:20.5,weather:'showers',fov:60};
  await pg.evaluate(async()=>{
   const {applyRoadSurfaces}=await import('/js/gfx/surfaces/xb6f_base_road.js'),hp=__hp,mats=new Set();
   hp.scene.traverse(o=>{for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[])if(m.customProgramCacheKey().startsWith('roadnet-'))mats.add(m);});
   window.__xbRoadRestore=[];for(const m of mats){__xbRoadRestore.push([m,m.onBeforeCompile,m.customProgramCacheKey]);const old=m.clone();old.onBeforeCompile=m.__xb6Base.compile;old.customProgramCacheKey=()=>m.__xb6Base.key;delete old.userData.xb6Surfaces;applyRoadSurfaces(old,{THREE:hp.THREE,profile:'T3'});m.dispose();m.onBeforeCompile=old.onBeforeCompile;m.customProgramCacheKey=()=>old.customProgramCacheKey()+'|before-ffufu';m.needsUpdate=true;}
  });
  const before=await shot({id:'C5_showers_2030_before',...v});
  await pg.evaluate(()=>{for(const [m,compile,key] of __xbRoadRestore){m.dispose();m.onBeforeCompile=compile;m.customProgramCacheKey=key;m.needsUpdate=true;}delete window.__xbRoadRestore;});
  const after=await shot({id:'C5_showers_2030_after',...v});await pair('C5_showers_2030','C5_showers_2030_before','C5_showers_2030_after');
  const roi=[Math.round(w*.15),Math.round(h*.8),Math.round(w*.7),Math.round(h*.17)],b=region(pixels(before),roi),a=region(pixels(after),roi);
  report.followup.wet={roi,before:b,after:a,delta:a.meanLuma-b.meanLuma,state:await pg.evaluate(()=>__hp.gfx.surfaces.state())};save();
  // Show the actual pool coverage independently of night lighting/albedo.
  await pg.evaluate(()=>{
   const mats=new Set();__hp.scene.traverse(o=>{for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[])if(m.customProgramCacheKey().startsWith('roadnet-'))mats.add(m);});
   window.__xbMaskRestore=[];for(const m of mats){const prev=m.onBeforeCompile,key=m.customProgramCacheKey;__xbMaskRestore.push([m,prev,key]);m.onBeforeCompile=(s,r)=>{prev.call(m,s,r);s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight=vec3(xbAsphaltPool);\n#include <opaque_fragment>');};m.customProgramCacheKey=()=>key()+'|pool-diagnostic';m.needsUpdate=true;}
  });
  await shot({id:'C5_pool_mask',...v});
  await pg.evaluate(()=>{for(const [m,compile,key] of __xbMaskRestore){m.dispose();m.onBeforeCompile=compile;m.customProgramCacheKey=key;m.needsUpdate=true;}delete window.__xbMaskRestore;});
 }
 if(runs('grass')){
  const y=await pg.evaluate(async()=>{const {groundHeightNoDeck}=await import('/js/terrain.js');return groundHeightNoDeck(-180,140);});
  const v={x:-180,z:140,position:[-180,y+.7,142.1],target:[-180,y+.15,140],preview:'06-10',time:10,weather:'clear',fov:30};
  await render(v);
  await pg.evaluate(async()=>{
   const hp=__hp,{createGrass}=await import('/js/gfx/veg/xb6f_base_grass.js');let current;hp.scene.traverse(o=>{if(o.name==='gfx2_grass')current=o;});
   const base=createGrass({profile:'T3',season:hp.gfx.veg.season});base.mesh.instanceMatrix=current.instanceMatrix;base.mesh.count=current.count;base.mesh.boundingSphere=current.boundingSphere.clone();base.mesh.matrixWorld.copy(current.matrixWorld);hp.scene.add(base.mesh);current.visible=false;window.__xbGrass={current,base};
  });
  const before=await shot({id:'C7_lawn_2m_before',...v});
  await pg.evaluate(()=>{const {current,base}=__xbGrass;__hp.scene.remove(base.mesh);base.dispose();current.visible=true;delete window.__xbGrass;});
  const after=await shot({id:'C7_lawn_2m_after',...v});await pair('C7_lawn_2m','C7_lawn_2m_before','C7_lawn_2m_after');
  const roi=[Math.round(w*.2),Math.round(h*.2),Math.round(w*.6),Math.round(h*.6)];report.followup.grass={roi,before:region(pixels(before),roi),after:region(pixels(after),roi)};save();
 }
 if(runs('canopy')){
  const k=await pg.evaluate(t=>{const k=__hp.world.trees.kits[t.kit];return {base:k.base,top:k.top};},tree);
  const y=tree.y+((k.base+k.top)/2+tree.lift)*tree.sy;
  for(const [date,angle] of [['06-10','west'],['06-10','north'],['12-01','west'],['01-12','west'],['05-10','west']]){
   const id='phuong_close_'+date+'_'+angle,v={id,x:tree.x,z:tree.z,position:angle==='north'?[tree.x,y+1,tree.z-24]:[tree.x-24,y+1,tree.z],target:[tree.x,y,tree.z],preview:date,time:10,weather:'clear',fov:50};
   const r=await shot(v),mask=await targetPixels(r,tree,id);
   const attribute=await pg.evaluate(t=>{const s=__hp.world.trees,i=s.recs.indexOf(s.recs.find(r=>r.x===t.x&&r.z===t.z));return Array.from(s.gfx2.state.values.slice(i*4,i*4+4));},tree);
   (report.followup.canopy||=[]).push({date,angle,attribute,mask});save();
  }
 }
 if(runs('far')){
  const lines=await pg.evaluate(()=>window.__xbSightlines);report.followup.sightlines=lines;save();
  // Retain the earlier high-angle pose of the original known tree separately.
  await shot({id:'phuong_300m_high_ha',x:tree.x,z:tree.z,position:[tree.x-Math.sqrt(300*300-70*70),tree.y+tree.H*.7+70,tree.z],target:[tree.x,tree.y+tree.H*.7,tree.z],preview:'06-10',time:10,weather:'clear',fov:60});
  for(const [index,c] of lines.clear.entries()){
   const v={id:'phuong_300m_trial_'+index,x:c.tree.x,z:c.tree.z,position:c.position,target:c.target,preview:'06-10',time:10,weather:'clear',fov:60};
   const r=await shot(v),mask=await targetPixels(r,c.tree,v.id);(report.followup.farTrials||=[]).push({index,mask});save();
   if(mask.inFrame&&mask.red>=3&&mask.changed>=6){
    const far=path.resolve(out,'far');fs.mkdirSync(far,{recursive:true});fs.copyFileSync(path.join(out,v.id+'.png'),path.join(far,'phuong_300m_ha.png'));
    report.followup.far={...c,mask};
    const t=c.tree;await shot({id:'phuong_300m_selected_high_ha',x:t.x,z:t.z,position:[t.x-Math.sqrt(300*300-70*70),t.y+t.H*.7+70,t.z],target:c.target,preview:'06-10',time:10,weather:'clear',fov:60});
    fs.copyFileSync(path.join(out,'phuong_300m_high_ha.png'),path.join(far,'phuong_300m_high_ha.png'));
    fs.writeFileSync(path.join(far,'review.json'),JSON.stringify({renderer:report.actual,hardwareProof:report.hardwareProof,viewport:report.viewport,...report.followup.far},null,2));save();break;
   }
   if(index===7)break;
  }
  if(!report.followup.far)report.errors.push('No road sightline passed target crown pixel verification');
 }
 if(runs('petals')){
  const v={x:tree.x,z:tree.z,position:[tree.x-2,tree.y+3,tree.z-3],target:[tree.x,tree.y+4,tree.z],preview:'06-10',time:10,weather:'clear',fov:50};
  for(const [label,url] of [['before','/js/xb6f_base_petals.js'],['after','/js/petals.js']]){
   report.followup['petals_'+label]=await pg.evaluate(async({url,tree})=>{
    const hp=__hp,{createPetals}=await import(url),prior=new Set(hp.scene.children),s=createPetals(hp.scene),mesh=hp.scene.children.find(o=>!prior.has(o));
    s.update(1,10,{x:tree.x,z:tree.z},1,()=>tree.y,()=>({x:tree.x,z:tree.z,d:0,h:tree.H,y:tree.y,s:1}));window.__xbPetalMesh=mesh;
    return {geometry:mesh.geometry.parameters,texture:mesh.material.map?[mesh.material.map.image.width,mesh.material.map.image.height]:null,instances:mesh.count};
   },{url,tree});
   await shot({id:'phuong_petals_'+label,...v});await pg.evaluate(()=>{__hp.scene.remove(__xbPetalMesh);__xbPetalMesh.geometry.dispose();__xbPetalMesh.material.map?.dispose();__xbPetalMesh.material.dispose();delete window.__xbPetalMesh;});save();
  }
  await pair('phuong_petals','phuong_petals_before','phuong_petals_after');
 }
}
