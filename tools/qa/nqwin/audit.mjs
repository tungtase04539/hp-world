import crypto from 'node:crypto';
import {triangles} from '../nqcampus/probe.mjs';
// INTEG2: STAIRCAM1's terrace.stairCameras is tier-dependent camera payload built from render faces; every solid, terrace, camera band and collider stays in the hash.
export const collisionHash=b=>crypto.createHash('sha256').update(JSON.stringify({solids:b.pend.solids,colliders:b.pend.colliders,terraces:b.pend.terraces.map(({stairCameras,...t})=>t)})).digest('hex');
export function openingAudit(b,{omitBacking=false,omitGlass=false}={}){
  const T=b.T,failures=[],rows=[],features=b.info.campus.features;
  const tris=(id,key)=>{const f0=features.find(f=>f.id===id),f=f0&&{...f0,ranges:f0.ranges.filter(r=>!key||r.key===key)};return f?.ranges?.length?triangles(b,f).map(t=>t.map(p=>new T.Vector3(...p))):[];};
  const cast=(origin,target,faces)=>{const ray=new T.Ray(new T.Vector3(...origin),new T.Vector3(...target).sub(new T.Vector3(...origin)).normalize());return faces.some(t=>ray.intersectTriangle(...t,false,new T.Vector3()));};
  for(const o of b.info.campus.openings||[]){
    const world=(x,y,z)=>[o.frame.a[0]+o.frame.u[0]*x+o.frame.n[0]*z,y+b.k.F.y0,o.frame.a[1]+o.frame.u[1]*x+o.frame.n[1]*z];
    const mid=(o.u0+o.u1)/2,y=(o.v0+o.v1-o.rise)/2,back=omitBacking?[]:tris(o.id+'_backing'),glass=omitGlass?[]:tris(o.id+'_glass','nq_opening_glass|core');
    let outside=0,inside=0;
    // NQWIN2: an opaque, double-sided atlas seals the aperture. The room is
    // drawn in that material; probe the actual emitted plane, including four
    // separated panes, rather than a now-removed box behind it.
    if(o.interior==='opaque-atlas'){
      const material=b.pend.builders[0].custom.get('nq_opening_frames')?.m;
      const sealed=material?.userData?.nqwin2?.interior==='opaque-atlas'&&!material.transparent&&material.depthWrite&&material.side===T.DoubleSide;
      const faces=tris(o.id+'_glass');
      for(const side of ['outside','inside'])for(let i=0;i<(side==='outside'?8:4);i++){
        const x=o.u0+(o.u1-o.u0)*[.15,.38,.62,.85][i%4],yy=o.v0+(o.v1-o.v0)*((i<4)?.35:.78),target=world(x,yy,o.planeZ),eye=world(x+(i%2?.12:-.12),yy, o.planeZ+(side==='outside'?1.8:-1.1));
        const omitted=side==='outside'?omitBacking:omitGlass;
        if(!omitted&&sealed&&cast(eye,target,faces)){if(side==='outside')outside++;else inside++;}else failures.push({id:o.id,side,eye,target});
      }
      rows.push({id:o.id,outside,inside,interior:'opaque-atlas'});continue;
    }
    for(const dx of [-.6,-.2,.2,.6])for(const dy of [-.25,.25]){
      const eye=world(mid+dx,y+dy,1.8),target=world(mid,y,-o.depth);
      if(cast(eye,target,back))outside++;else failures.push({id:o.id,side:'outside',eye,target});
    }
    // Sample actual leaf panes from the room side, including hinged leaves;
    // using emitted geometry avoids treating an open leaf as a closed card.
    for(let i=0;i<4;i++){
      const l=o.leaves[i%o.leaves.length],a=l.turn*l.side*Math.PI/180,x=(l.x0+l.x1)/2-l.pivot,yy=l.y0+(l.y1-l.y0)*.45;
      const target=world(l.pivot+x*Math.cos(a)-.008*Math.sin(a),yy,-o.depth-x*Math.sin(a)-.008*Math.cos(a)),normal=[o.frame.u[0]*Math.sin(a)+o.frame.n[0]*Math.cos(a),0,o.frame.u[1]*Math.sin(a)+o.frame.n[1]*Math.cos(a)],eye=target.map((v,j)=>v-normal[j]*1.1);
      if(cast(eye,target,glass))inside++;else failures.push({id:o.id,side:'inside',eye,target});
    }
    rows.push({id:o.id,outside,inside});
  }
  return {tier:b.k.tier,openings:rows.length,rays:rows.length*12,failures,rows};
}
