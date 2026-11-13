// Pure capture checker. Coordinates/heights in hit and state dictionaries are mm.
// Band and shadow buckets are render implementation details, not surface identities.
export function canonicalMeshKey(hit) {
  return (hit?.meshKey || hit?.mesh || '').replace(/^(lmp_.+?)_(?:near|far|core)$/, '$1')
    .replace(/^mrgm[01]_/, 'mrgm_').replace(/^mrg[01]([012])_/, 'mrg$1_');
}

export function checkGround(capture, {base} = {}) {
  const fails=[],counts=Object.fromEntries(Array.from({length:8},(_,i)=>['C'+(i+1),0]));
  const add=(rule,x,z,detail)=>{counts[rule]++;fails.push({rule,x,z,detail});};
  const [mx,mz,w,h]=capture.grid,land=(capture.landH??2)*1000;
  const read=(c,x,z)=>{
    if(!c)return null;const [a,b,n,k]=c.grid;
    if(x<a||z<b||x>=a+n||z>=b+k)return null;
    const s=c.states[c.cells[(z-b)*n+x-a]];
    return {flags:s[0],surface:s[1],foot:s[2],top:c.hits[s[3]],second:c.hits[s[4]]};
  };
  const inside=(P,x,z)=>{let value=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])value=!value;}return value;};
  const same=(a,b)=>!!a&&!!b&&canonicalMeshKey(a)===canonicalMeshKey(b)&&a.material===b.material;
  const sameLevel=(a,b)=>same(a,b)&&Math.abs(a.y-b.y)<=2;
  const plaza=p=>!!p&&/^opera_plaza_(stone|border)$/.test(p.top?.material||'');
  const qh=p=>!!p&&(p.flags&16)!==0&&/^(?:lm|lmp)_quanhoa_qh_pave$/.test(canonicalMeshKey(p.top))&&p.top?.material==='qh_pave';
  const legacy=(t,x,z)=>t&&(/^(?:lm_opera_square_paving|opera_sq_stone|ground_local)$/.test(canonicalMeshKey(t))||(/^mrgm/.test(t.mesh)&&((t.y===land+45&&base?.region?.quad&&inside(base.region.quad,x,z))||(t.y===land+60&&base?.region?.disc&&Math.hypot(x-base.region.disc[0],z-base.region.disc[1])<=55))));
  // C5 protects existing steps, planting beds, park/lake paving and low props.
  // Their presence cannot simultaneously count as missing plaza in C1/C8.
  // Exact identity AND height must survive; unchanged local dirt is never exempt.
  const preserved=(p,x,z)=>{const t=read(base,x,z)?.top;return !!t&&!legacy(t,x,z)&&!qh(p)&&sameLevel(p?.top,t);};
  const open=(p,x,z)=>!!p&&p.surface===0&&!(p.flags&12)&&!preserved(p,x,z);
  const contextOpen=p=>!!p&&p.surface===0&&!(p.flags&12);
  let openSamples=0,plazaSamples=0,qhSamples=0,preservedSamples=0,inheritedPairs=0;
  for(let z=mz;z<mz+h;z++)for(let x=mx;x<mx+w;x++){
    const p=read(capture,x,z),a=p.top,b=p.second,old=read(base,x,z);
    if(preserved(p,x,z))preservedSamples++;
    if(open(p,x,z)&&(p.flags&3)){openSamples++;if(!plaza(p)&&!qh(p))add('C1',x,z,'OPEN region/ring lacks granite or Quán Hoa inset');}
    if(plaza(p))plazaSamples++;if(qh(p))qhSamples++;
    if(contextOpen(p)&&(plaza(p)||qh(p))){
      for(const [dx,dz] of [[1,0],[0,1]]){
        const n=read(capture,x+dx,z+dz);if(!contextOpen(n)||!(plaza(n)||qh(n)))continue;
        const limit=qh(p)||qh(n)?30:5;
        if(Math.abs(a.y-n.top.y)>limit)add('C2',x,z,`adjacent height ${a.y}/${n.top.y}`);
      }
      if(plaza(p)&&(Math.abs(a.y-land-45)>2||Math.abs(p.foot-a.y)>5))add('C4',x,z,`granite/feet ${a.y}/${p.foot}`);
      if(qh(p)&&(p.foot>a.y+5||a.y-p.foot>25))add('C4',x,z,`Quán Hoa feet ${p.foot} vs ${a.y}`);
    }
    if(a&&b&&(canonicalMeshKey(a)!==canonicalMeshKey(b)||a.group!==b.group||a.material!==b.material)){
      const dy=a.y-b.y;
      // Do not charge unchanged road/ground overlaps to this plaza change.
      // Keep their count visible; any newly introduced pair still fails.
      if(sameLevel(a,old?.top)&&sameLevel(b,old?.second)){if(dy<15||(plaza(p)&&dy<30))inheritedPairs++;}
      else if(!(p.flags&8)){
        if(dy<15)add('C3',x,z,`near coplanar ${a.mesh}/${b.mesh}: ${dy} mm`);
        else if(plaza(p)&&dy<30)add('C3',x,z,`under granite ${b.mesh}: ${dy} mm`);
      }
    }
    const t=old?.top;
    if(t&&!legacy(t,x,z)&&(!same(a,t)||(!qh(p)&&Math.abs(a.y-t.y)>2)))add('C5',x,z,`${canonicalMeshKey(t)}/${t.material}@${t.y} replaced by ${canonicalMeshKey(a)}/${a?.material}@${a?.y}`);
    if(plaza(p)&&open(p,x,z))for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const n=read(capture,x+dx,z+dz);
      if(n&&!plaza(n)&&!qh(n)&&open(n,x+dx,z+dz))add('C8',x,z,`free edge toward ${x+dx},${z+dz}`);
    }
    const r=Math.hypot(x-17,z-115);
    if(r>=5.5&&r<=8&&!plaza(p))add('C7',x,z,'fountain apron is not granite');
  }
  if(capture.tier===3)for(const p of capture.paving||[])if(p.castShadow)add('C6',null,null,p.mesh+' casts shadow');
  const f=capture.fountain;
  if(!f||!Number.isFinite(f.waterTop)||!Number.isFinite(f.copingTop)||!(f.waterTop<f.copingTop)||!f.down?.length)add('C7',17,115,'water must be below coping');
  for(const ray of f?.down||[]) {
    const centralStone=ray.opaque===true&&Math.hypot(ray.x-17,ray.z-115)<=1&&ray.y>f.waterTop;
    if(!/^opera_fountain_(water|jet)$/.test(ray.mesh)&&!centralStone)add('C7',ray.x,ray.z,'basin down-ray hit '+ray.mesh);
  }
  // Rim dimensions are world metres; waterTop/copingTop and down-ray heights are mm.
  const rim=f?.rim;
  if(!rim||!['waterR','innerR','waterBottom','wallBottom'].every(k=>Number.isFinite(rim[k])))add('C7',17,115,'missing fountain rim measurements');
  else {
    if(rim.waterR>rim.innerR-.02+1e-6)add('C7',17,115,'water radius must be at least 20 mm inside the inner wall');
    if(rim.waterBottom<rim.wallBottom+.03-1e-6)add('C7',17,115,'water bottom must be at least 30 mm above wall bottom');
  }
  return {ok:fails.length===0,fails,stats:{samples:w*h,openSamples,plazaSamples,qhSamples,preservedSamples,inheritedPairs,counts}};
}
