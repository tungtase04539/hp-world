import { GENERAL_SITES, siteRing } from '../general_sites.js';

const freeze = v => { if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
const plans=new Map();
// Authored generic boxes, identical at every quality level. No source facade,
// emblem, flag, booth, ornamental pillar, interior, door or interaction target.
export function sitePlan(id) {
  if(plans.has(id)) return plans.get(id);
  const site=GENERAL_SITES.find(s=>s.id===id);
  if(!site) throw new Error('Unknown scenery site '+id);
  const parts=[];
  if(!site.blocked) for(const [index,b] of [site,...(site.annexes||[])].entries()) {
    const part=(kind,size,at,color,text) => parts.push({kind,size,at,color,...(text?{text}:{}),envelope:index});
    const W=b.w,D=b.d,H=b.h,gate=Math.min(4,W/4),th=.3,wh=2.1;
    part('wall',[W,wh,th],[0,wh/2,-D/2],0xc5c1b6);
    for(const sx of [-1,1]) {
      part('wall',[th,wh,D],[sx*W/2,wh/2,0],0xc5c1b6);
      part('wall',[(W-gate)/2,wh,th],[sx*(W+gate)/4,wh/2,D/2],0xc5c1b6);
    }
    part('gate',[gate,1.9,.16],[0,.95,D/2],0x747d80);
    // One plain mass; its size/placement is synthetic and has no traversable space.
    const mw=W*.62, md=D*.45, mz=-D*.1;
    part('mass',[mw,H,md],[0,H/2,mz],0xdad6ca);
    part('roof',[mw+.4,.25,md+.4],[0,H+.125,mz],0x929797);
    for(let f=1;f<Math.floor(H/3);f++) for(let col=-1;col<=1;col++)
      part('window',[Math.min(2,mw/6),1.2,.08],[col*mw*.28,f*3+.5,mz+md/2+.04],0x657a80);
    const text=site.kind==='guesthouse'?'NHÀ KHÁCH':site.kind==='office'?'TRỤ SỞ CƠ QUAN':site.kind==='petrol'?'CÂY XĂNG':null;
    if(text) part('sign',[Math.min(mw-1,10),.9,.12],[0,2.3,mz+md/2+.12],0x52666e,text);
    if(site.kind==='petrol') {
      part('canopy',[7,.25,4],[0,3.1,D*.25],0xb7bfc1);
      for(const x of [-1.5,1.5]) part('pump',[.7,1.5,.7],[x,.75,D*.25],0x687b82);
    }
  }
  const plan=freeze({id,blocked:!!site.blocked,parts}); plans.set(id,plan); return plan;
}

export function buildGeneralSite(id,{THREE,groundHeight,signMaterial}={}) {
  const site=GENERAL_SITES.find(s=>s.id===id), plan=sitePlan(id);
  const root=new THREE.Group();root.name='general_'+id;root.userData.generalSite=id;
  const mats=new Map();
  for(const p of plan.parts) {
    const b=[site,...(site.annexes||[])][p.envelope];
    const c=Math.cos(b.yaw),s=Math.sin(b.yaw),[u,y,v]=p.at;
    let material;
    if(p.text&&signMaterial) material=signMaterial(p.text);
    else { if(!mats.has(p.color)) mats.set(p.color,new THREE.MeshLambertMaterial({color:p.color})); material=mats.get(p.color); }
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(...p.size),material);
    mesh.name='general_'+id+'_'+p.envelope+'_'+p.kind;
    mesh.position.set(b.x+u*c+v*s,groundHeight(b.x,b.z)+y,b.z-u*s+v*c);
    mesh.rotation.y=b.yaw;mesh.castShadow=true;mesh.receiveShadow=true;
    root.add(mesh);
  }
  return root;
}

export function buildGeneralSites(scene,{THREE,groundHeight,addCollider,claimPoly,signMaterial}) {
  const built=[];
  for(const site of GENERAL_SITES) {
    if(site.blocked) continue;
    const g=buildGeneralSite(site.id,{THREE,groundHeight,signMaterial});scene.add(g);built.push(g);
    for(const b of [site,...(site.annexes||[])]) {
      const ring=siteRing(b);
      claimPoly(ring,'clear','general_'+site.id);
      // Closed ordinary gates and walls: no walk-through entrance or interaction.
      for(let i=0;i<4;i++) {
        const a=ring[i],d=ring[(i+1)%4],n=Math.ceil(Math.hypot(d[0]-a[0],d[1]-a[1])/1.5);
        for(let k=0;k<=n;k++) addCollider(a[0]+(d[0]-a[0])*k/n,a[1]+(d[1]-a[1])*k/n,1);
      }
    }
  }
  return built;
}
