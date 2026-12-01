// CITYX-only offline geometry. OSM and Overture coordinates remain in metres.
// Surface categories address one shared procedural atlas; no per-cell textures.
import {Grid,bbox,centroid,segDist,pointInPoly,absArea} from './bgeom.mjs';
import {hash32} from '../js/gfx/kits/variant.js';
import {STREET_RULES} from '../js/gfx/street/street_data.js';
export const SURFACE={concrete:0,brick:1,grass:2,soil:3,asphalt:4,pavers:5,curb:6,paint:7};
export const GFX2_RELIEF=Object.freeze({broadAmplitude:3,maxRise:4.8,clearance:24,fade:60,grid:15,edge:22,channel:18/255});
export const GFX2_STRIDES=Object.freeze({'4,2':4,'5,5':8});
const ruleValue=(rules,section,key,fallback=0)=>rules?.[section]?.[key]??rules?.ground?.[key]??fallback;
export function gfx2Awning(record,front,use={},streetRules=STREET_RULES){
  const family=record?.type?.family||record?.family||'',kit=record?.type?.kit||record?.kit||'';
  if(!(/^tube(?:_|$)/.test(family)||/^tube_/.test(kit)||family==='fr_shop'||family==='french_shophouse'))return false;
  const distance=Number(front?.distance??front?.frontDistance);if(!Number.isFinite(distance)||distance>12)return false;
  const cls=String(record.streetClass||record.class||'T').toUpperCase(),classRule=streetRules?.classes?.[cls]||streetRules?.classes?.T||{};
  const ground=use.groundUse||use.use||use.ground||'retail',groundRule=streetRules?.ground_uses?.[ground]||streetRules?.ground?.[ground]||{};
  const familyKey=kit==='tube_old'?'tube_house_g1':kit==='tube_new'?'tube_house_g3':family==='fr_shop'?'french_shop':'tube_house_g2';
  const mult=streetRules?.families?.[familyKey]?.mult?.awnings??1;
  const density=Math.max(0,Math.min(1,Number(classRule.awnings??1)*Number(groundRule.awning??0)*Number(mult)));
  if(!(density>0))return false;
  // The rank is stable across workers and input order. Callers apply the same
  // predicate when allocating the finite awning/sign budget.
  const rank=(hash32(String(record.id||record.sourceId||'gfx2'))>>>0)/4294967296;
  return rank<density;
}
// Seeded value noise; the three wavelengths are 240, 120 and 60 metres.
export function gfx2Noise(x,z,seed=2){
  const ease=t=>t*t*(3-2*t),X=Math.floor(x),Z=Math.floor(z),u=ease(x-X),v=ease(z-Z);
  const h=(a,b)=>hash32(`${seed}:${a},${b}`)/4294967295*2-1,lerp=(a,b,t)=>a+(b-a)*t;
  return lerp(lerp(h(X,Z),h(X+1,Z),u),lerp(h(X,Z+1),h(X+1,Z+1),u),v);
}
export function gfx2DetailContext(base,options={}){
  const ctx=base.segments?{...base}:detailContext(base),bounds=options.bounds||{minX:-2250,maxX:4050,minZ:-900,maxZ:3150},baseHeight=options.baseHeight||base.height||(()=>0),waterSD=options.waterSD||(()=>Infinity);
  const relief={...GFX2_RELIEF,...options.relief},ease=v=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);},cache=new Map();
  const roadGrid=new Grid(30),tops=options.roadTriangles||[],avenue={limitMeters:.1,vertices:0,lowered:0,impossible:[],maxLowering:0};
  tops.forEach((p,i)=>roadGrid.insert(i,bbox(p.map(v=>[v[0],v[2]]))));
  const roadAt=(x,z)=>{let y=Infinity;roadGrid.query([x,z,x,z],i=>{const [a,b,c]=tops[i],d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(d)<1e-10)return;const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d;if(u>=-1e-7&&v>=-1e-7&&u+v<=1+1e-7)y=Math.min(y,a[1]*u+b[1]*v+c[1]*(1-u-v));});return y;};
  const height=(x,z)=>{
    const key=x+','+z;if(cache.has(key))return cache.get(key);
    const original=baseHeight(x,z),r=Math.hypot(x,z),reach=relief.clearance+relief.fade;
    let rise=0;
    if(r>=1849&&original>=.5&&waterSD(x,z)>=0){
      let wall=reach,street=reach;
      ctx.bg.query([x-reach,z-reach,x+reach,z+reach],i=>{const P=ctx.buildings[i][0];if(pointInPoly(P,x,z))wall=0;else for(let j=0;j<P.length;j++)wall=Math.min(wall,segDist(x,z,...P[j],...P[(j+1)%P.length]));});
      for(const s of ctx.query([x,z,x,z],reach)){const sw=s.alley?1:(s.r.sw??({p:3.64,s:3.5,t:3,r:2}[s.r.c]||0));street=Math.min(street,segDist(x,z,...s.a,...s.b)-ctx.width(s.r)-sw);}
      const edge=Math.min(x-bounds.minX,bounds.maxX-x,z-bounds.minZ,bounds.maxZ-z);
      const mask=ease((Math.min(wall,street)-relief.clearance)/relief.fade)*ease(edge/relief.fade)*ease((r-1849)/relief.fade)*ease((waterSD(x,z)-18)/30);
      const n=.15*gfx2Noise(x/240,z/240,2)+.25*gfx2Noise(x/120,z/120,3)+.6*gfx2Noise(x/60,z/60,4);
      rise=mask*Math.max(0,Math.min(relief.maxRise,2.4+2*relief.broadAmplitude*n));
    }
    const road=roadAt(x,z);
    let value=original+(Number.isFinite(road)?0:rise);
    // Every regular terrain triangle uses corners up to sqrt(2)*15 m from
    // its road intersection. Fit those supporting land vertices to the
    // nearby carriageway plane, so the 0.5 m oracle sees the same gap.
    let support=Infinity,rejected=null;
    const land=original>=.5&&!ctx.isWater(x,z);
    roadGrid.query([x-22,z-22,x+22,z+22],i=>{
      const P=tops[i],near=P.some((a,j)=>segDist(x,z,a[0],a[2],P[(j+1)%3][0],P[(j+1)%3][2])<=22)||pointInPoly(P.map(v=>[v[0],v[2]]),x,z);
      if(!near)return;const [a,b,c]=P,d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(d)<1e-8)return;
      const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d,y=a[1]*u+b[1]*v+c[1]*(1-u-v);
      const target=y-.036,change=original-target;
      if(land&&Math.abs(change)<=avenue.limitMeters+1e-8)support=Math.min(support,target);
      else if(land&&change>0&&(!rejected||change<rejected.lower))rejected={x,z,lower:change,road:y,before:original,reason:'lowering-limit'};
    });
    if(Number.isFinite(support))value=support;

    // The visible ground has a 15 mm lift. Lower only a vertex which would
    // otherwise approach the carriageway closer than 25 mm; never clamp an
    // impossible correction into a silently passing value.
    const target=Number.isFinite(support)?support:Number.isFinite(road)&&land?road-.021-.015:Infinity,lower=(Number.isFinite(road)||Number.isFinite(support)?original:original+rise)-target;
    // A rejected support fit used to disappear from the audit entirely. Each
    // cached dry-land vertex records its nearest rejected lowering plane.
    // Raising fits and water-bank masks are not impossible lowerings.
    if(!Number.isFinite(support)&&rejected)avenue.impossible.push(rejected);
    if(Number.isFinite(target)&&lower>0){avenue.vertices++;if(lower>avenue.limitMeters+1e-8){value=original+rise;if(!rejected)avenue.impossible.push({x,z,lower,road:Number.isFinite(road)?road:target+.036,before:value,reason:'lowering-limit'});}else{value=target;avenue.lowered++;avenue.maxLowering=Math.max(avenue.maxLowering,lower);}}
    cache.set(key,value);return value;
  };
  const groundAt=(x,z)=>{const s=relief.grid,x0=Math.floor(x/s)*s,z0=Math.floor(z/s)*s,u=(x-x0)/s,v=(z-z0)/s,a=height(x0,z0),b=height(x0,z0+s),c=height(x0+s,z0+s),d=height(x0+s,z0);return v>=u?a*(1-v)+b*(v-u)+c*u:a*(1-u)+c*v+d*(u-v);};
  const contour=(x,z)=>{const h=height(x,z),land=!ctx.isWater(x,z)&&h>=.5,blend=ease((h-.5)/4.8);return {kind:land?SURFACE.grass:SURFACE.soil,blend:Math.round(255*blend),color:[Math.round(240+8*blend),Math.round(246+7*blend),Math.round(228+12*blend)]};};
  return {...ctx,gfx2:true,relief,strides:GFX2_STRIDES,height,groundAt,waterSD,roadAt,avenue,contour};
}
export function detailContext({roads=[],alleys=[],areas=[],buildings=[],height,isWater,nearJunction,triangulate,roadTriangles=[],gfx2=false}){
  const segments=[],grid=new Grid(60),bg=new Grid(40);
  buildings.forEach((b,i)=>bg.insert(i,bbox(b[0])));
  for(const [list,isAlley]of [[roads,false],[alleys,true]])for(const r of list){let start=0;
    for(let i=1;i<r.pts.length;i++){
      const a=r.pts[i-1],b=r.pts[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<.05)continue;
      const s={a,b,r,alley:isAlley,start,length,dx:(b[0]-a[0])/length,dz:(b[1]-a[1])/length};start+=length;
      const id=segments.length;segments.push(s);grid.insert(id,bbox([a,b]));
    }
  }
  const query=(bb,pad=0)=>{const ids=[];grid.query([bb[0]-pad,bb[1]-pad,bb[2]+pad,bb[3]+pad],i=>ids.push(i));return ids.map(i=>segments[i]);};
  // Roadnet widens/joins carriageways beyond the source OSM centre lines. Use
  // its actual horizontal top triangles for prop and detail ownership so a
  // parallel/foreign road, junction flare, or widened continuation cannot
  // receive a tree, lamp, furniture, or kerb from a neighbouring segment.
  const roadGrid=new Grid(16),roadTop=[];
  for(const v of roadTriangles){
    if(!Array.isArray(v)||v.length!==3)continue;
    const [a,b,c]=v,ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],wx=c[0]-a[0],wy=c[1]-a[1],wz=c[2]-a[2];
    const ny=uz*wx-ux*wz,len=Math.hypot(uy*wz-uz*wy,ny,ux*wy-uy*wx);if(!len||Math.abs(ny)/len<.95)continue;
    const id=roadTop.length;roadTop.push(v);roadGrid.insert(id,bbox(v.map(p=>[p[0],p[2]])));
  }
  const triInside=(v,x,z,pad=0)=>{
    const [a,b,c]=v,d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(d)<1e-9)return false;
    const l1=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d,l2=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d;
    if(l1>=0&&l2>=0&&l1+l2<=1)return true;if(pad<=0)return false;
    return segDist(x,z,a[0],a[2],b[0],b[2])<=pad||segDist(x,z,b[0],b[2],c[0],c[2])<=pad||segDist(x,z,c[0],c[2],a[0],a[2])<=pad;
  };
  function onCarriageway(x,z,pad=0){if(!roadTop.length)return false;let hit=false;roadGrid.query([x-pad,z-pad,x+pad,z+pad],i=>{if(!hit&&triInside(roadTop[i],x,z,pad))hit=true;});return hit;}
  function carriagewayCrosses(a,b,pad=0){
    let hit=false;
    const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    roadGrid.query([Math.min(a[0],b[0])-pad,Math.min(a[1],b[1])-pad,Math.max(a[0],b[0])+pad,Math.max(a[1],b[1])+pad],i=>{
      if(hit)return;const v=roadTop[i];
      if(triInside(v,...a,pad)||triInside(v,...b,pad)){hit=true;return;}
      const P=v.map(p=>[p[0],p[2]]);
      for(let j=0;j<3;j++){
        const c=P[j],d=P[(j+1)%3];
        if(segDist(...c,...a,...b)<=pad||orient(a,b,c)*orient(a,b,d)<0&&orient(c,d,a)*orient(c,d,b)<0){hit=true;break;}
      }
    });return hit;
  }
  const width=r=>r.w>0?r.w/2:({p:6.5,s:5,t:4,r:2.75,w:1.75,h:1.5}[r.c]||2.75);
  function front(P){
    let best={edge:0,distance:Infinity,score:Infinity,rc:1,source:0,alley:false};
    const [cx,cz]=centroid(P);
    for(const s of query(bbox(P),45))for(let i=0;i<P.length;i++){
      if(absArea(P)>20000&&s.alley)continue;
      const a=P[i],b=P[(i+1)%P.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1)continue;
      const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l;
      const t=Math.max(0,Math.min(1,((x-s.a[0])*s.dx+(z-s.a[1])*s.dz)/s.length));
      const qx=s.a[0]+t*s.length*s.dx,qz=s.a[1]+t*s.length*s.dz,dist=Math.hypot(qx-x,qz-z);
      // A front faces its street; a shared party wall must not become the shop.
      if((qx-x)*nx+(qz-z)*nz<dist*.45||(qx-cx)*(x-cx)+(qz-cz)*(z-cz)<0)continue;
      const score=dist+(s.alley?0:1.5)-(absArea(P)>20000?Math.min(l,35)*.12:0);
      if(score<best.score)best={edge:i,distance:dist,score,rc:s.alley?2:'ps'.includes(s.r.c)?0:1,source:s.r.id||0,alley:s.alley};
    }return best;
  }
  function blocked(x,z,pad=0){let hit=onCarriageway(x,z,pad);bg.query([x-pad,z-pad,x+pad,z+pad],i=>{
    const P=buildings[i][0];if(pointInPoly(P,x,z)||pad>0&&P.some((a,j)=>segDist(x,z,...a,...P[(j+1)%P.length])<pad))hit=true;
  });return hit;}
  const blends=new Map();
  function groundBlend(x,z){
    const key=x+','+z;if(blends.has(key))return blends.get(key);
    let wall=45;bg.query([x-45,z-45,x+45,z+45],i=>{const P=buildings[i][0];if(pointInPoly(P,x,z))wall=0;else for(let j=0;j<P.length;j++)wall=Math.min(wall,segDist(x,z,...P[j],...P[(j+1)%P.length]));});
    let street=45;for(const s of query([x,z,x,z],45))street=Math.min(street,segDist(x,z,...s.a,...s.b)-width(s.r)-(s.alley?1:3));
    const d=Math.min(wall,street),t=Math.max(0,Math.min(1,(d-4)/13)),blend=Math.round(t*t*(3-2*t)*255);blends.set(key,blend);return blend;
  }
  return {segments,query,width,front,blocked,onCarriageway,carriagewayCrosses,bg,buildings,areas,height,isWater,nearJunction,triangulate,groundBlend,gfx2};
}
export function detailBuffer(){return {position:[],normal:[],uv:[],color:[],aFac:[],aFp:[],index:[]};}
function quad(g,P,kind,color=[255,255,255],uv=null){
  const a=P[0],b=P[1],c=P[2],u=b.map((v,i)=>v-a[i]),v=c.map((q,i)=>q-a[i]);
  let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);n=n.map(q=>q/(l||1));
  const start=g.position.length/3;
  for(let i=0;i<4;i++){g.position.push(...P[i]);g.normal.push(...n);g.uv.push(...(uv?.[i]||[P[i][0]/4,P[i][2]/4]));g.color.push(...color);g.aFac.push(0,0,kind,0);g.aFp.push(0,0,0,0);}
  g.index.push(start,start+1,start+2,start,start+2,start+3);
}
export function surfaceStrip(g,a,b,half,kind,height,lift=.045){
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.05)return;
  const nx=-dz/l*half,nz=dx/l*half;
  quad(g,[[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]].map(([x,z])=>[x,height(x,z)+lift,z]),kind);
}
function rect(g,cx,cz,w,d,kind,height,lift=.045,angle=0){
  const co=Math.cos(angle),si=Math.sin(angle);
  quad(g,[[-w/2,-d/2],[-w/2,d/2],[w/2,d/2],[w/2,-d/2]].map(([x,z])=>{const X=cx+x*co-z*si,Z=cz+x*si+z*co;return [X,height(X,Z)+lift,Z];}),kind);
}
export function tileSurfaces(t,ctx,T=450){
  const g=detailBuffer(),{height,isWater,width}=ctx,x0=t.x*T,z0=t.z*T,bb=[x0,z0,x0+T,z0+T];
  const local=ctx.query(bb,32),areas=ctx.areas.filter(a=>{const b=bbox(a.pts);return b[0]<bb[2]&&b[2]>bb[0]&&b[1]<bb[3]&&b[3]>bb[1];}),at=(s,d,off=0)=>[s.a[0]+s.dx*d-s.dz*off,s.a[1]+s.dz*d+s.dx*off];
  for(let x=x0;x<x0+T;x+=15)for(let z=z0;z<z0+T;z+=15){
    const P=[[x,z],[x,z+15],[x+15,z+15],[x+15,z]],kind=ctx.gfx2?SURFACE.grass:height(x+7.5,z+7.5)<1?SURFACE.soil:SURFACE.grass,fac=g.aFac.length;
    quad(g,P.map(([px,pz])=>[px,height(px,pz)+.015,pz]),kind);
    // Paved alleys/forecourts are separate authored surfaces. The underlying
    // field stays grass even where it fades flat beside streets/buildings.
    if(ctx.gfx2)P.forEach(([px,pz],i)=>{const c=ctx.contour(px,pz);g.aFac[fac+i*4]=c.blend;g.aFac[fac+i*4+2]=c.kind;g.color.splice((fac/4+i)*3,3,...c.color);});
    else if(kind===SURFACE.grass)P.forEach(([px,pz],i)=>g.aFac[fac+i*4]=ctx.groundBlend(px,pz));
  }
  for(const area of areas)for(const indices of ctx.triangulate?.(area.pts)||[]){
    const P=indices.map(i=>area.pts[i]);if(P.some(p=>Math.hypot(...p)<1760))continue;
    const start=g.position.length/3;
    for(const [x,z]of P){g.position.push(x,height(x,z)+.038,z);g.normal.push(0,1,0);g.uv.push(x/4,z/4);g.color.push(255,255,255);g.aFac.push(0,0,area.kind,0);g.aFp.push(0,0,0,0);}
    const cross=(P[1][0]-P[0][0])*(P[2][1]-P[0][1])-(P[1][1]-P[0][1])*(P[2][0]-P[0][0]);
    g.index.push(start,start+(cross<0?1:2),start+(cross<0?2:1));
  }
  t.alleys=[];t.nav=[];
  for(const s of local){
    const mid=at(s,s.length/2);if(Math.hypot(...mid)<1849||isWater(...mid))continue;
    if(s.alley){
      if(ctx.blocked(...mid,.1))continue;
      surfaceStrip(g,s.a,s.b,s.r.w/2,SURFACE.concrete,height,.065);
      if(mid[0]>=x0&&mid[0]<x0+T&&mid[1]>=z0&&mid[1]<z0+T){t.alleys.push({id:s.r.id,kind:s.r.kind,w:s.r.w,a:s.a,b:s.b});t.nav.push([...s.a,...s.b,s.r.w,1]);}
      continue;
    }
    const hw=width(s.r),sw=s.r.sw??({p:3.64,s:3.5,t:3,r:2,w:0}[s.r.c]||0);
    if(!'pstr'.includes(s.r.c))continue;
    for(let d=0;d<s.length;d+=6){
      const end=Math.min(d+6,s.length),m=at(s,(d+end)/2);if(ctx.nearJunction(...m,10))continue;
      for(const side of [-1,1])if(sw>=1.2){
        // Keep the horizontal kerb cap outside the carriageway footprint.
        // roadnet owns the asphalt; CITYX only adds the raised outer edge.
        const curbOff=hw+.48,ca=at(s,d,side*curbOff),cb=at(s,end,side*curbOff);
        if(ctx.carriagewayCrosses(ca,cb,.14))continue;
        surfaceStrip(g,ca,cb,.13,SURFACE.curb,height,.21);
        // Vertical kerb face, shared with the same atlas and draw call.
        const A=[ca[0],height(...ca)+.04,ca[1]],B=[cb[0],height(...cb)+.04,cb[1]];
        quad(g,[A,B,[B[0],B[1]+.17,B[2]],[A[0],A[1]+.17,A[2]]],SURFACE.curb);
        const n=at(s,(d+end)/2,side*(hw+sw-.4));
        if(Math.round((s.start+d)/6)%5===0&&!ctx.blocked(...n,.8))rect(g,...n,.8,3,SURFACE.grass,height,.09,Math.atan2(s.dz,s.dx)-Math.PI/2);
        if(Math.round((s.start+d)/6)%5===1){const m=at(s,(d+end)/2,side*(hw+sw/2));if(!ctx.blocked(...m,.4))t.nav.push([...at(s,d,side*(hw+sw/2)),...at(s,end,side*(hw+sw/2)),sw-.5,0]);}
      }
    }
    // Roadnet already owns the centre/lane/crossing/stop geometry in this
    // extension. Emitting another coplanar paint layer caused z-fighting and
    // left roughly 110k triangles hidden below the road surface, so CITYX
    // deliberately emits no duplicate road paint.
  }
  for(let i=0;i<t.buildings.length;i++){
    const b=t.buildings[i],front=t.fronts[i];if(b[2]>1||front[3]<0||front[3]>12)continue;
    const a=b[0][front[0]],q=b[0][(front[0]+1)%b[0].length],l=Math.hypot(q[0]-a[0],q[1]-a[1]);if(l<1||l>16)continue;
    const nx=-(q[1]-a[1])/l,nz=(q[0]-a[0])/l;
    quad(g,[[a[0],a[1]],[a[0]+nx*1.2,a[1]+nz*1.2],[q[0]+nx*1.2,q[1]+nz*1.2],[q[0],q[1]]].map(([x,z])=>[x,height(x,z)+.075,z]),b[5]%2?SURFACE.brick:SURFACE.pavers);
  }
  // Forecourts and parking sit outside the real retail footprint. No raster imagery.
  const malls=ctx.buildings.filter(b=>b[2]===7&&bbox(b[0])[0]<bb[2]+80&&bbox(b[0])[2]>bb[0]-80&&bbox(b[0])[1]<bb[3]+80&&bbox(b[0])[3]>bb[1]-80);
  for(const b of malls){
    const P=b[0],box=bbox(P);
    for(let x=Math.max(x0,Math.floor((box[0]-28)/6)*6);x<Math.min(x0+T,box[2]+34);x+=6)for(let z=Math.max(z0,Math.floor((box[1]-30)/6)*6);z<Math.min(z0+T,box[3]+40);z+=6){
      if(ctx.blocked(x+3,z+3,2.5)||isWater(x+3,z+3))continue;
      if(local.some(s=>!s.alley&&segDist(x+3,z+3,...s.a,...s.b)<width(s.r)+1))continue;
      const east=x>box[2]-1,kind=east||z>box[3]-1?SURFACE.asphalt:SURFACE.pavers;
      rect(g,x+3,z+3,6,6,kind,height,.055);
      if(kind===SURFACE.asphalt&&((Math.round(x/6)+Math.round(z/6))%7!==0)){
        rect(g,x+3,z+.4,5.3,.12,SURFACE.paint,height,.10);rect(g,x+.4,z+3,.12,5.3,SURFACE.paint,height,.10);
      }
    }
  }
  t.meshes.ground=g;return g;
}

// Front-facing additions share the facade mesh, atlas and disposal ownership.
export function facadeDetails(g,b,front,vertex,linear,MOD){
  const [P,h,style,wall,,seed]=b;if((front.distance>22&&style!==7)||style===5)return;
  const a=P[front.edge],q=P[(front.edge+1)%P.length],L=Math.hypot(q[0]-a[0],q[1]-a[1]);
  const dx=(q[0]-a[0])/L,dz=(q[1]-a[1])/L,nx=-dz,nz=dx,top=2+h;
  const F=(u,out,y)=>[a[0]+dx*u+nx*out,y,a[1]+dz*u+nz*out];
  const face=(points,mod,color)=>{
    const start=g.position.length/3,u=points[1].map((v,i)=>v-points[0][i]),v=points[2].map((q,i)=>q-points[0][i]);let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);n=n.map(v=>v/(l||1));
    points.forEach((p,i)=>vertex(g,p,n,[[0,0],[1,0],[1,1],[0,1]][i],linear(color),[seed&255,5,mod,seed&255]));g.index.push(start,start+1,start+2,start,start+2,start+3);
  };
  if(style===7){
    for(let i=0;i<P.length;i++){
      const a=P[i],b=P[(i+1)%P.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.1)continue;
      const nx=-(b[1]-a[1])/l*.55,nz=(b[0]-a[0])/l*.55;
      face([[a[0]+nx,top-.9,a[1]+nz],[b[0]+nx,top-.9,b[1]+nz],[b[0]+nx,top+.25,b[1]+nz],[a[0]+nx,top+.25,a[1]+nz]],MOD.D_PLAIN,0xc9c7ba);
      face([[a[0],top+.25,a[1]],[a[0]+nx,top+.25,a[1]+nz],[b[0]+nx,top+.25,b[1]+nz],[b[0],top+.25,b[1]]],MOD.R_TON,0xb3bcbb);
    }
    // Entrance canopy, fascia and columns follow the selected footprint edge.
    const w=Math.min(32,L*.7),u=(L-w)/2,v=u+w;
    face([F(u,0,6.5),F(u,8,6.5),F(v,8,6.5),F(v,0,6.5)],MOD.R_TON,0x9ba6a8);
    face([F(u,0,6),F(v,0,6),F(v,8,6),F(u,8,6)],MOD.D_PLAIN,0xb6b8ad);
    face([F(u,8,6),F(v,8,6),F(v,8,6.5),F(u,8,6.5)],MOD.D_PLAIN,0xc7c3b6);
    face([F(u,0,6),F(u,8,6),F(u,8,6.5),F(u,0,6.5)],MOD.D_PLAIN,0xc7c3b6);
    face([F(v,8,6),F(v,0,6),F(v,0,6.5),F(v,8,6.5)],MOD.D_PLAIN,0xc7c3b6);
    for(const t of [u+1,v-1]){
      face([F(t-.25,7.5,2),F(t+.25,7.5,2),F(t+.25,7.5,6.4),F(t-.25,7.5,6.4)],MOD.D_PLAIN,0xd7d5cb);
      face([F(t-.25,7,2),F(t-.25,7.5,2),F(t-.25,7.5,6.4),F(t-.25,7,6.4)],MOD.D_PLAIN,0xb8b8ad);
      face([F(t+.25,7.5,2),F(t+.25,7,2),F(t+.25,7,6.4),F(t+.25,7.5,6.4)],MOD.D_PLAIN,0xb8b8ad);
    }
    // Three glazed entrance bays, with mullions/transoms and two steps on
    // the OUTSIDE of the footprint. No sign lettering is drawn here.
    const du=(L-Math.min(13,w*.65))/2,dv=L-du;
    face([F(du,.8,2.12),F(dv,.8,2.12),F(dv,1.8,2.12),F(du,1.8,2.12)],MOD.R_CONC,0x858a88);
    face([F(du,1.8,2),F(dv,1.8,2),F(dv,1.8,2.12),F(du,1.8,2.12)],MOD.D_PLAIN,0x6d7472);
    face([F(du,.08,2.24),F(dv,.08,2.24),F(dv,.8,2.24),F(du,.8,2.24)],MOD.R_CONC,0x9b9e98);
    face([F(du,.8,2.12),F(dv,.8,2.12),F(dv,.8,2.24),F(du,.8,2.24)],MOD.D_PLAIN,0x6d7472);
    face([F(du,.06,2.24),F(dv,.06,2.24),F(dv,.06,5.45),F(du,.06,5.45)],MOD.D_PLAIN,0x20363c);
    for(let j=0;j<=6;j++){
      const t=du+(dv-du)*j/6;
      face([F(t-.045,.09,2.24),F(t+.045,.09,2.24),F(t+.045,.09,5.45),F(t-.045,.09,5.45)],MOD.D_PLAIN,0x7b8584);
    }
    face([F(du,.10,5.25),F(dv,.10,5.25),F(dv,.10,5.45),F(du,.10,5.45)],MOD.D_PLAIN,0x7b8584);
    // A small, quiet rooftop equipment cluster (two plant housings and a
    // service rail) gives the large roof a believable maintenance zone.
    const roofBox=(a,b,o0,o1,y0,y1,col)=>{
      face([F(a,o0,y0),F(b,o0,y0),F(b,o0,y1),F(a,o0,y1)],MOD.D_PLAIN,col);
      face([F(b,o0,y0),F(b,o1,y0),F(b,o1,y1),F(b,o0,y1)],MOD.D_PLAIN,col);
      face([F(a,o1,y0),F(b,o1,y0),F(b,o1,y1),F(a,o1,y1)],MOD.D_PLAIN,col);
      face([F(a,o0,y0),F(a,o1,y0),F(a,o1,y1),F(a,o0,y1)],MOD.D_PLAIN,col);
      face([F(a,o0,y1),F(a,o1,y1),F(b,o1,y1),F(b,o0,y1)],MOD.R_TON,col);
    };
    roofBox(Math.max(1,u),Math.min(L-1,u+3),-3,-1,top,top+1.2,0x707a7b);
    roofBox(Math.max(1,v-3),Math.min(L-1,v),-3,-1,top,top+1.2,0x7b8584);
    face([F(u-1,-3,top+.1),F(v+1,-3,top+.1),F(v+1,-3,top+1.05),F(u-1,-3,top+1.05)],MOD.D_RAIL,0x596263);
    return;
  }
  if(L<2.5||L>15||h>23||seed%3===0)return;
  const u=.22,v=L-.22,depth=front.alley?.48:.85;
  for(let level=1;level<=Math.min(3,Math.floor((h-2)/3.3));level++){
    const y=2+3.9+(level-1)*3.3;
    face([F(u,0,y),F(u,depth,y),F(v,depth,y),F(v,0,y)],MOD.R_CONC,wall);
    face([F(u,depth,y),F(v,depth,y),F(v,depth,y+.8),F(u,depth,y+.8)],seed%2?MOD.D_RAIL:MOD.D_BALW,wall);
    face([F(u,0,y),F(u,0,y+.8),F(u,depth,y+.8),F(u,depth,y)],MOD.D_BALW,wall);
    face([F(v,depth,y),F(v,depth,y+.8),F(v,0,y+.8),F(v,0,y)],MOD.D_BALW,wall);
  }
  // A small rooftop stair room or a sloping sheet-metal awning, deterministically.
  if(seed%2){
    face([F(u,-1,top+.06),F(v,-1,top+.06),F(v,-3,top+.7),F(u,-3,top+.7)],MOD.R_TON,0x7c9194);
  }else{
    face([F(u,-1,top),F(v*.65,-1,top),F(v*.65,-1,top+1.8),F(u,-1,top+1.8)],MOD.D_DOOR,wall);
    face([F(u,-1,top+1.8),F(v*.65,-1,top+1.8),F(v*.65,-3,top+1.8),F(u,-3,top+1.8)],MOD.R_TERR,0xb17e67);
  }
}
