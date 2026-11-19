import {basis,uv,at,centre} from '../../../js/lm/thptnq_geometry.js';

// Test the rendered triangles with front-face culling, not collision boxes or
// the enclosure's own metadata. Endpoints lie beyond each masonry boundary.
export function auditStairEnclosures(built,plan){
  const T=built.T,results=[];
  for(const q of Object.values(plan.elements).filter(q=>q.kind==='stair')){
    const host=plan.elements[q.id==='S9'?'D8':'D7'];
    let f=basis(...host.yard_face);if(uv(f,centre(host.poly))[1]>0)f=basis(...host.yard_face.slice().reverse());
    const p=q.poly.map(p=>uv(f,p)),u0=Math.min(...p.map(p=>p[0])),u1=Math.max(...p.map(p=>p[0])),v0=Math.min(...p.map(p=>p[1])),v1=Math.max(...p.map(p=>p[1])),ceiling=host.eave-.22,Y=plan.Y0;
    const world=(u,y,v)=>{const p=at(f,u,v);return new T.Vector3(p[0],y+Y,p[1]);};
    const tris=[];
    for(const [key,b]of built.buffers){
      if(!/^(stucco|sign_thptnq|nq_louvres)\|/.test(key))continue;
      for(let i=0;i<b.i.length;i+=3){
        const t=b.i.slice(i,i+3).map(j=>new T.Vector3(...b.p.slice(j*3,j*3+3))),r=t.map(p=>uv(f,[p.x,p.z]));
        if(Math.max(...r.map(p=>p[0]))<u0-.3||Math.min(...r.map(p=>p[0]))>u1+.3||Math.max(...r.map(p=>p[1]))<v0-.3||Math.min(...r.map(p=>p[1]))>v1+2.5)continue;
        tris.push({t,cull:!key.startsWith('sign_thptnq|')});
      }
    }
    const eyes=[],targets=[];
    for(const u of [u0+.3,(u0+u1)/2,u1-.3])for(const v of [v1+.8,v1+2])for(const y of [1.7,host.upperFloor+1.7])eyes.push({kind:y<3?'yard':'veranda',p:world(u,y,v)});
    for(const s of built.pend.terraces.filter(s=>s.id===q.id+'_lower'||s.id===q.id+'_upper'||s.id===q.id+'_landing')){
      const {ox,oz,th}=s.frame,co=Math.cos(th),si=Math.sin(th);
      for(const row of s.rows){const u=(s.u0+s.u1)/2,d=(row.d0+row.d1)/2;
        eyes.push({kind:s.id,p:new T.Vector3(ox+co*u+si*d,row.y+1.6,oz-si*u+co*d)});
      }
    }
    for(const a of [.08,.25,.5,.75,.92])for(const y of [.2,1,2.7,3.9,4.7,6.2,ceiling-.02]){
      const u=u0+(u1-u0)*a,v=v0+(v1-v0)*a;
      if(!(q.id==='S2'&&u>(u0+u1)/2-.08&&u<u1-.12&&y<2.3))targets.push({face:y<.42?'back-plinth':'back',p:world(u,y,v0-.2)});
      targets.push({face:y<.42?'left-plinth':'left',p:world(u0-.18,y,v)},{face:y<.42?'right-plinth':'right',p:world(u1+.18,y,v)});
      targets.push({face:'ceiling',p:world(u,ceiling+.02,v)});
    }
    const bay=host.yard_face?f.L/host.bays:0,doorMid=bay*(q.id==='S9'?.5:q.id==='S2'?2.5:12.5),doorHalf=bay/2-.18;
    for(const u of [u0+.06,u0+.3,(u0+u1)/2,u1-.3,u1-.06])for(const y of [.2,1.5,3.5,host.upperFloor+.2,6.99,ceiling-.04]){
      if(u<0||u>f.L)continue;
      if(u>doorMid-doorHalf&&u<doorMid+doorHalf&&(y<3||y>=host.upperFloor&&y<host.upperFloor+2.8))continue;
      targets.push({face:'front-return',p:world(u,y,-host.verandaDepth+.03)});
    }
    const ray=new T.Ray(),hit=new T.Vector3(),misses=[],counts={};let rays=0,doorExits=0;
    for(const eye of eyes)for(const target of targets){
      if(eye.p.y>=ceiling+Y-.01)continue;
      if(target.face==='front-return'&&uv(f,[eye.p.x,eye.p.z])[1]>=-host.verandaDepth-.2)continue;
      if(target.face==='front-return'){
        // Classify the actual facade crossing, not the endpoint 3 cm beyond
        // it: a steep ray can leave through the door then rise above its lintel.
        const a=uv(f,[eye.p.x,eye.p.z]),z=uv(f,[target.p.x,target.p.z]),t=(-host.verandaDepth-a[1])/(z[1]-a[1]);
        const u=a[0]+(z[0]-a[0])*t,y=eye.p.y-Y+(target.p.y-eye.p.y)*t;
        if(u>doorMid-doorHalf&&u<doorMid+doorHalf&&(y>=0&&y<3||y>=host.upperFloor&&y<host.upperFloor+2.8)){doorExits++;continue;}
      }
      ray.origin.copy(eye.p);ray.direction.subVectors(target.p,eye.p).normalize();const distance=eye.p.distanceTo(target.p);rays++;
      const blocked=tris.some(({t,cull})=>ray.intersectTriangle(...t,cull,hit)&&hit.distanceTo(eye.p)>.001&&hit.distanceTo(eye.p)<=distance+.001);
      const c=counts[target.face]??={rays:0,misses:0};c.rays++;
      if(!blocked){c.misses++;misses.push({eye:eye.kind,face:target.face,from:eye.p.toArray(),to:target.p.toArray()});}
    }
    for(const s of built.info.campus.stairs.filter(s=>s.id.startsWith(q.id+'_'))){
      const sf=basis(s.poly[0],s.poly[1]),sp=s.poly.map(p=>uv(sf,p)),min=Math.min(...sp.map(p=>p[1])),max=Math.max(...sp.map(p=>p[1]));
      for(let i=1;i<s.steps;i++){
        const t=(i+.5)/s.steps,point=at(sf,sf.L/2,min+(max-min)*t),y=Y+s.y0+(s.y1-s.y0)*t-.16;
        if(y<Y+.2)continue;
        ray.origin.set(point[0],y-.1,point[1]);ray.direction.set(0,1,0);rays++;
        const c=counts.soffit??={rays:0,misses:0};c.rays++;
        if(!tris.some(({t,cull})=>ray.intersectTriangle(...t,cull,hit)&&hit.distanceTo(ray.origin)<=.11)){
          c.misses++;misses.push({eye:s.id+'_under',face:'soffit',from:ray.origin.toArray(),to:[point[0],y+.01,point[1]]});
        }
      }
    }
    results.push({id:q.id,rays,eyes:eyes.length,doorExits,counts,misses});
  }
  return {tier:built.k.tier,rays:results.reduce((n,r)=>n+r.rays,0),misses:results.reduce((n,r)=>n+r.misses.length,0),results};
}
