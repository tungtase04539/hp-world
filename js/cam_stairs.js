// STAIRCAM1: constrained third-person orbit in explicitly enclosed stair halls.
// No renderer, scene mutations, visibility override or school coordinates.
export const STAIR_MIN_BOOM = 1.1;
const cache = new WeakMap();
const campusBounds = new WeakMap(); // NQEND1 C: reject the city before visiting any hall.
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// CAMKEYS1: keep a held direction stable while the visibility search moves the eye.
const movement = new WeakMap();
const supports = new WeakMap(); // CAMKEYS2: interpolate support over the authored treads, never alter their geometry.
const INPUT_TURN = Math.PI / 15;
function stairFloor(terraces,x,z,ref,floor) {
  let support=supports.get(terraces);
  if(!support||support.count!==terraces.length){support={count:terraces.length,flights:terraces.filter(t=>t.frame&&t.rows?.length>1&&t.rows.every((r,i)=>!i||r.y>=t.rows[i-1].y&&r.y-t.rows[i-1].y<.3))};supports.set(terraces,support);}
  for(const t of support.flights){
    const c=Math.cos(t.frame.th),s=Math.sin(t.frame.th),dx=x-t.frame.ox,dz=z-t.frame.oz,u=dx*c-dz*s,d=dx*s+dz*c;
    if(u<t.u0||u>t.u1)continue;
    const first=t.rows[0],width=first.d1-first.d0;
    for(let i=-1;i<t.rows.length;i++){
      const row=i<0?{d0:first.d0-width,d1:first.d0,y:first.y-(t.rows[1].y-first.y)}:t.rows[i],next=t.rows[i+1]||row;
      if(d<row.d0||d>=row.d1||Math.abs(row.y-floor)>.22||Math.abs(row.y-ref)>.4)continue;
      floor=Math.max(floor,row.y+(next.y-row.y)*(d-row.d0)/(row.d1-row.d0));
    }
  }
  return floor;
}
function screenDelta(view,a,b) {
  const sx=p=>(view.rx*(p.x-view.x)+view.rz*(p.z-view.z)),sy=p=>view.ux*(p.x-view.x)+view.uy*(p.y-view.y)+view.uz*(p.z-view.z),depth=p=>view.fx*(p.x-view.x)+view.fy*(p.y-view.y)+view.fz*(p.z-view.z);
  const za=depth(a),zb=depth(b);
  return {x:sx(b)/zb-sx(a)/za,y:sy(b)/zb-sy(a)/za};
}
function screenView(eye,target) {
  const length=eye.distanceTo(target),fx=(target.x-eye.x)/length,fy=(target.y-eye.y)/length,fz=(target.z-eye.z)/length,h=Math.hypot(fx,fz);
  if(!(h>1e-8))return null;
  return {x:eye.x,y:eye.y,z:eye.z,fx,fy,fz,rx:-fz/h,rz:fx/h,ux:-fx*fy/h,uy:h,uz:-fz*fy/h};
}
export function stairMovementYaw(cam,forward,right,feet,dt=1/60) {
  let state=movement.get(cam);
  if(!cam.stair&&!state?.held)return cam.yaw;
  if(!state){state={held:false,look:0};movement.set(cam,state);}
  if(Math.hypot(forward,right)<=.05){
    state.held=false;state.look=0;
    if(!cam.stair){movement.delete(cam);delete cam.stairMove;}
    return cam.stair?.yaw??cam.yaw;
  }
  const angle=Math.atan2(right,forward);
  const turned=state.held&&Math.abs(wrap(angle-state.angle))>INPUT_TURN;
  if(!cam.stair&&turned){movement.delete(cam);delete cam.stairMove;return cam.yaw;}
  if(!state.held||turned){
    state.yaw=cam.stair?.yaw??cam.yaw;state.angle=angle;state.look=0;state.held=true;state.projectYaw=undefined;
  }
  if(feet&&state.view&&state.floor){
    state.start={x:feet.x,y:feet.y,z:feet.z};state.forward=forward;state.right=right;state.dt=dt;
    // CAMKEYS2: invert the displayed projection on the local tread support.
    // A thumb diagonal is a screen vector, not an uncorrected horizontal yaw.
    const h=.02,base=state.floor(feet.x,feet.z,feet.y),dx=state.floor(feet.x+h,feet.z,feet.y)-base,dz=state.floor(feet.x,feet.z+h,feet.y)-base;
    const a=screenDelta(state.view,feet,{x:feet.x+h,y:feet.y+(Math.abs(dx)<h?dx:0),z:feet.z}),b=screenDelta(state.view,feet,{x:feet.x,y:feet.y+(Math.abs(dz)<h?dz:0),z:feet.z+h});
    const det=a.x*b.y-a.y*b.x;
    if(Math.abs(det)>1e-10){
      const x=(b.y*right-b.x*forward)/det,z=(a.x*forward-a.y*right)/det,yaw=Math.atan2(-x,-z)+angle;
      state.projectYaw??=yaw;
      // A held episode may bend with the view, but cannot reverse in world space.
      return state.projectYaw+Math.max(-Math.PI*4/9,Math.min(Math.PI*4/9,wrap(yaw-state.projectYaw)));
    }
  }
  // CAMKEYS2: retain the orbit guide, but never steer against the displayed view.
  if(state.outside)return state.yaw;
  const delta=wrap((cam.stair?.yaw??cam.yaw)-state.yaw),slack=Math.PI/9;
  return state.yaw+delta-Math.max(-slack,Math.min(slack,delta));
}
export function enclosedStairCamera(terraces,cam,dt,snap,feet,target,eye,view,floorAt) {
  const old=cam.stair,state=movement.get(cam);
  if(snap&&state){state.held=false;state.look=0;}
  if(!snap&&old&&state&&cam.lastDrag!==state.lastDrag){
    const drag=wrap(cam.yaw-(state.inputYaw??cam.yaw));
    state.look+=drag;
  }
  const active=constrainedCamera(terraces,cam,dt,snap,feet,target,eye,view,floorAt);
  if(!active&&cam.stair)cam.stair=null; // CAMKEYS1: a failed search must not publish an old displayed pose.
  if(active){
    // Transitions translate the eye too: measure its displayed yaw, never a stale search yaw.
    const yaw=Math.atan2(eye.x-target.x,eye.z-target.z);
    cam.stair.yaw=yaw;
    // Keep a fixed destination during the exit blend; feeding its intermediate
    // yaw back into the destination makes a sideways walk orbit around itself.
    if(!cam.stair.transition)cam.yaw=yaw;
    const next=movement.get(cam)||{held:false,look:0};next.inputYaw=cam.yaw;next.lastDrag=cam.lastDrag;next.lastHall=cam.stair.id;next.outside=false;movement.set(cam,next);
    if(next.hall?.id!==cam.stair.id)next.hall=terraces.flatMap(t=>t.stairCameras||[]).find(h=>h.id===cam.stair.id);
    cam.stairMove??=((f,r,p,step)=>stairMovementYaw(cam,f,r,p,step));
    // CAMKEYS2: a blocked diagonal may stop, but may not slide sideways against input.
    cam.stairMove.slide=(dir,x,z)=>!cam.stair||(dir.x*x+dir.z*z)>=Math.hypot(x,z)*Math.cos(Math.PI/7);
    cam.stairMove.floor=(x,z,y,floor)=>cam.stair?stairFloor(terraces,x,z,y,floor):floor;
    cam.stairMove.grounded=(player,floor)=>!!cam.stair&&player.onGround&&Math.abs(player.pos.y-floor)<.25;
    cam.stairMove.drop=()=>cam.stair?.25:1.2;
    next.view=screenView(eye,target);
    next.floor=(x,z,y)=>cam.stair?stairFloor(terraces,x,z,y,floorAt?.(x,z,y)??y):floorAt?.(x,z,y)??y;
    cam.stairMove.finish=player=>{
      if(!next.held||!next.start||!next.view||!player.onGround)return;
      const d=screenDelta(next.view,next.start,player.pos),len=Math.hypot(d.x,d.y),dot=d.x*next.right+d.y*next.forward;
      const stop=()=>{player.pos.set(next.start.x,next.start.y,next.start.z);player.vy=0;};
      if(len>1e-8&&dot<len*Math.hypot(next.forward,next.right)*Math.cos(Math.PI/6)){
        stop();return;
      }
      const hall=next.hall;
      if(!next.outside&&hall&&inside(hall.allowed,player.pos.x,player.pos.z)){
        const faces=geometry(hall,cam.stairScene),dx=player.pos.x-next.start.x,dy=player.pos.y-next.start.y,dz=player.pos.z-next.start.z,length=Math.hypot(dx,dy,dz);
        if(!faces||length<1e-7)return;
        // Do not walk through an opaque shell whose player collider is absent.
        if([1.2,1.7].some(h=>ray(faces,next.start.x,next.start.y+h,next.start.z,dx/length,dy/length,dz/length,length+.01,.001)<length+.01)){stop();return;}
        const aim=target.clone().add({x:dx,y:dy,z:dz}),safeEye=eye.clone().add({x:dx,y:dy,z:dz});
        if(!clear(faces,safeEye,player.pos,view,aim.y,aim.x,aim.z)){
          // Validate the next walking pose before losing the last clear eye.
          const probe={...cam,stair:cam.stair?{...cam.stair}:null};movement.set(probe,{...next});
          if(!constrainedCamera(terraces,probe,next.dt,false,player.pos,aim,safeEye,view,floorAt))stop();
          movement.delete(probe);
        }
      }
    };
  }else if(state?.held){
    const sites=campusBounds.get(terraces)?.sites;
    state.outside=!!sites?.length&&!sites.some(r=>inside(r,feet.x,feet.z));
    state.view=state.outside?null:screenView(eye,target);
  }else if(old){movement.delete(cam);delete cam.stairMove;}
  return active;
}
function inside(ring,x,z) {
  let yes=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const a=ring[i],b=ring[j];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;
  }
  return yes;
}
function geometry(hall,scene) {
  // CAMKEYS2: the worker metadata pass emits no triangles. Its hall face lists
  // are empty even after the real campus meshes have been published.
  if(!hall.faces.length&&scene){
    let out=cache.get(scene);if(out)return out;
    const faces=[];
    scene.traverse(mesh=>{
      if(!mesh.isMesh||!mesh.name.startsWith('lmp_thptnq_'))return;
      const p=mesh.geometry?.attributes?.position,index=mesh.geometry?.index,m=mesh.matrixWorld?.elements;if(!p||!m)return;
      for(let i=0;i<(index?.count??p.count);i+=3){
        const face=[];
        for(let j=0;j<3;j++){const n=index?index.getX(i+j):i+j,x=p.getX(n),y=p.getY(n),z=p.getZ(n);face.push(m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]);}
        faces.push(face);
      }
    });
    if(!faces.length)return null;
    out=geometry({faces});cache.set(scene,out);return out;
  }
  let out=cache.get(hall);if(out)return out;
  out=hall.faces.map(p=>({p,e:[p[3]-p[0],p[4]-p[1],p[5]-p[2]],f:[p[6]-p[0],p[7]-p[1],p[8]-p[2]],
    x0:Math.min(p[0],p[3],p[6]),x1:Math.max(p[0],p[3],p[6]),y0:Math.min(p[1],p[4],p[7]),y1:Math.max(p[1],p[4],p[7]),z0:Math.min(p[2],p[5],p[8]),z1:Math.max(p[2],p[5],p[8])}));
  const tree=rows=>{
    const node={x0:Infinity,y0:Infinity,z0:Infinity,x1:-Infinity,y1:-Infinity,z1:-Infinity};
    for(const r of rows)for(const a of ['x','y','z']){node[a+'0']=Math.min(node[a+'0'],r[a+'0']);node[a+'1']=Math.max(node[a+'1'],r[a+'1']);}
    if(rows.length<=8)node.rows=rows;
    else {const a=['x','y','z'].sort((a,b)=>(node[b+'1']-node[b+'0'])-(node[a+'1']-node[a+'0']))[0];rows.sort((u,v)=>u[a+'0']+u[a+'1']-v[a+'0']-v[a+'1']);const m=rows.length>>1;node.left=tree(rows.slice(0,m));node.right=tree(rows.slice(m));}
    return node;
  };
  out=tree(out);cache.set(hall,out);return out;
}
// Two-sided intersections: a backface cannot certify a camera inside masonry.
function ray(faces,x,y,z,dx,dy,dz,length,near=.01) {
  const ex=x+dx*length,ey=y+dy*length,ez=z+dz*length;
  let hit=length;
  const stack=[faces];
  while(stack.length){
    const node=stack.pop();
    const ix=1/(Math.abs(dx)<1e-15?1e-30:dx),iy=1/(Math.abs(dy)<1e-15?1e-30:dy),iz=1/(Math.abs(dz)<1e-15?1e-30:dz);
    const xa=(node.x0-x)*ix,xb=(node.x1-x)*ix,ya=(node.y0-y)*iy,yb=(node.y1-y)*iy,za=(node.z0-z)*iz,zb=(node.z1-z)*iz;
    const lo=Math.max(0,Math.min(xa,xb),Math.min(ya,yb),Math.min(za,zb)),hi=Math.min(hit,Math.max(xa,xb),Math.max(ya,yb),Math.max(za,zb));
    if(lo>hi)continue;
    if(!node.rows){stack.push(node.left,node.right);continue;}
    for(const t of node.rows) {
    if(t.x1<Math.min(x,ex)||t.x0>Math.max(x,ex)||t.y1<Math.min(y,ey)||t.y0>Math.max(y,ey)||t.z1<Math.min(z,ez)||t.z0>Math.max(z,ez))continue;
    const [a,b,c]=t.e,[d,e,f]=t.f,px=dy*f-dz*e,py=dz*d-dx*f,pz=dx*e-dy*d,det=a*px+b*py+c*pz;
    if(Math.abs(det)<1e-10)continue;
    const vx=x-t.p[0],vy=y-t.p[1],vz=z-t.p[2],u=(vx*px+vy*py+vz*pz)/det;
    if(u<0||u>1)continue;
    const qx=vy*c-vz*b,qy=vz*a-vx*c,qz=vx*b-vy*a,v=(dx*qx+dy*qy+dz*qz)/det;
    if(v<0||u+v>1)continue;
    const s=(d*qx+e*qy+f*qz)/det;
    if(s>near&&s<hit)hit=s;
  }
  }
  return hit;
}
function clear(faces,eye,feet,view={near:.3,fov:60,aspect:2.2},aimY=feet.y+1.45,aimX=feet.x,aimZ=feet.z) {
  for(const height of [1.2,1.7]) {
    const dx=feet.x-eye.x,dy=feet.y+height-eye.y,dz=feet.z-eye.z,len=Math.hypot(dx,dy,dz);
    if(ray(faces,eye.x,eye.y,eye.z,dx/len,dy/len,dz/len,len-.15,.05)<len-.15)return false;
  }
  for(const [x,y,z] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])if(ray(faces,eye.x,eye.y,eye.z,x,y,z,.32)<.32)return false;
  const ax=aimX-eye.x,ay=aimY-eye.y,az=aimZ-eye.z,len=Math.hypot(ax,ay,az),h=Math.hypot(ax,az),near=view.near,half=near*Math.tan(view.fov*Math.PI/360),wide=half*view.aspect;
  for(const right of [-wide,wide])for(const up of [-half,half]){
    const dx=ax/len*near+(h?az/h:1)*right-(h?ax*ay/h/len:0)*up,dy=ay/len*near+h/len*up,dz=az/len*near-(h?ax/h:0)*right-(h?az*ay/h/len:0)*up,d=Math.hypot(dx,dy,dz);
    if(ray(faces,eye.x,eye.y,eye.z,dx/d,dy/d,dz/d,d+.02,.001)<d+.02)return false;
  }
  return true;
}
function constrainedCamera(terraces,cam,dt,snap,feet,target,eye,view,floorAt) {
  // NQEND1 C: installed plans are immutable; rebuild only when a terrace is added.
  // The existing outside-campus path now skips the entire terrace/hall scan.
  if(terraces){
    let b=campusBounds.get(terraces);
    if(!b||b.count!==terraces.length){
      b={count:terraces.length,sites:[],x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity};
      for(const t of terraces){const halls=t.stairCameras||[];if(halls.length&&t.ring)b.sites.push(t.ring);for(const h of halls)for(const p of [...h.ring,...(h.transition||[]),...(h.allowed||[])]){
        b.x0=Math.min(b.x0,p[0]);b.x1=Math.max(b.x1,p[0]);b.z0=Math.min(b.z0,p[1]);b.z1=Math.max(b.z1,p[1]);
      }}
      campusBounds.set(terraces,b);
    }
    if(feet.x<b.x0||feet.x>b.x1||feet.z<b.z0||feet.z>b.z1){if(cam.stair)cam.stair=null;return false;}
  }
  // CAMKEYS2: finish the current volume's authored transition before selecting
  // an overlapping corridor. List order must not cut the camera at a border.
  const halls=(terraces||[]).flatMap(t=>t.stairCameras||[]).filter(h=>feet.y>=h.y0-.2&&feet.y<h.y1-1);
  const prior=!snap&&halls.find(h=>h.id===(cam.stair?.id??movement.get(cam)?.lastHall));
  let retain=prior&&(inside(prior.ring,feet.x,feet.z)||inside(prior.transition,feet.x,feet.z));
  const sites=campusBounds.get(terraces)?.sites;
  if(prior&&!retain&&(!sites?.length||sites.some(r=>inside(r,feet.x,feet.z)))&&inside(prior.allowed,feet.x,feet.z)){
    const faces=geometry(prior,cam.stairScene);
    retain=faces&&(eye.distanceTo(target)<STAIR_MIN_BOOM||!clear(faces,eye,feet,view,target.y,target.x,target.z));
  }
  let hall=(retain&&prior)||halls.find(h=>inside(h.ring,feet.x,feet.z));
  // CAMKEYS2: an unsafe incoming view needs the authored transition too, before
  // the walker reaches the core ring and the ordinary camera hides the avatar.
  if(!hall&&(!sites?.length||sites.some(r=>inside(r,feet.x,feet.z))))hall=halls.find(h=>{
    if(!inside(h.transition,feet.x,feet.z))return false;
    const faces=geometry(h,cam.stairScene);
    return faces&&(eye.distanceTo(target)<STAIR_MIN_BOOM||!clear(faces,eye,feet,view,target.y,target.x,target.z));
  });
  if(!hall){if(cam.stair)cam.stair=null;return false;}
  // CAMKEYS1: entering while already holding a direction must not start a new
  // basis after the camera turns. Outside movement only records this snapshot.
  const held=cam.stairInput;
  if(!snap&&!movement.has(cam)&&held&&Math.hypot(held.forward,held.right)>.05)
    movement.set(cam,{held:true,look:0,yaw:held.yaw,projectYaw:held.yaw,angle:Math.atan2(held.right,held.forward)}); // CAMKEYS2: inherit the heading bound at a held-input entry.
  const faces=geometry(hall,cam.stairScene),prev=!snap&&cam.stair?.id===hall.id?cam.stair:null;
  if(!faces)return false;
  // Preserve an explicitly refreshed compact interaction view while stationary.
  // Ordinary walking still anticipates the next flight before a wall is reached.
  if(cam.dist<4&&(!prev&&snap&&dt===0||prev?.normal&&Math.hypot(feet.x-prev.px,feet.z-prev.pz)<.001)&&cam.cur>=2&&eye.y<hall.y1-.35&&inside(hall.allowed,eye.x,eye.z)&&clear(faces,eye,feet,view,target.y,target.x,target.z)){
    const dist=eye.distanceTo(target);cam.stair={id:hall.id,normal:true,x:eye.x,y:eye.y,z:eye.z,px:feet.x,pz:feet.z,ty:target.y,dist,yaw:Math.atan2(eye.x-target.x,eye.z-target.z),pitch:Math.asin((eye.y-target.y)/dist)};return true;
  }
  if(prev&&!inside(hall.ring,feet.x,feet.z)){
    // Exit only inside the explicitly authored veranda transition volume.
    const delta={x:eye.x-prev.x,y:eye.y-prev.y,z:eye.z-prev.z},length=Math.hypot(delta.x,delta.y,delta.z),f=Math.min(1,Math.max(0,dt)*8/(length||1));
    const q={x:prev.x+delta.x*f,y:prev.y+Math.max(-4*dt,Math.min(4*dt,delta.y*f)),z:prev.z+delta.z*f};
    const ty=prev.ty+Math.max(-4*dt,Math.min(4*dt,target.y-prev.ty));
    // NQEND1 C: at a corridor bend the walker can catch the previous eye.
    // A transition must keep the same minimum boom as the constrained orbit.
    const held=movement.get(cam),yaw=Math.atan2(q.x-feet.x,q.z-feet.z);
    if((!held?.held||Math.abs(wrap(yaw-held.yaw-held.look))<Math.PI/6)&&(!hall.corridor||Math.hypot(q.x-feet.x,q.y-ty,q.z-feet.z)>=STAIR_MIN_BOOM)&&clear(faces,q,feet,view,ty,target.x,target.z)){
      target.y=ty;eye.set(q.x,q.y,q.z);cam.cur=eye.distanceTo(target);cam.stair={...prev,...q,px:feet.x,pz:feet.z,ty,transition:true};return true; // CAMKEYS1: fixed exit destination.
    }
  }
  const input=movement.get(cam),priorY=prev?.ty??target.y;
  const aim={x:feet.x,y:snap?feet.y+1.45:priorY+Math.max(-4*dt,Math.min(4*dt,feet.y+1.45-priorY)),z:feet.z},want=Math.max(.3,Math.min(.65,cam.pitch)),max=Math.min(1.8,cam.dist,prev?prev.dist+.06:3);
  const vx=prev?feet.x-prev.px:0,vz=prev?feet.z-prev.pz:0,speed=Math.hypot(vx,vz),ahead=[];
  if(speed>.001){let y=feet.y;for(let i=1;i<=6;i++){const x=vx/speed*.15*i,z=vz/speed*.15*i,next=floorAt?.(feet.x+x,feet.z+z,y);if(Number.isFinite(next)&&Math.abs(next-y)<.4)y=next;ahead.push({x,y:y-feet.y,z});}}
  // CAMKEYS1: strafing/backing up must not turn the camera behind that velocity.
  // Pointer orbit biases the visible search; it cannot accumulate a hidden exit yaw.
  const open=Math.atan2(hall.ring[3][0]-hall.ring[0][0],hall.ring[3][1]-hall.ring[0][1]),guide=input?.held?input.yaw+input.look:(speed>.001?Math.atan2(-vx,-vz):prev?.guide??open)+(input?.look||0);
  let best=null,score=Infinity,preview=!input?.held; // CAMKEYS2: do not orbit away from a held input to preview an unreachable point beyond a wall.
  const probe=(yaw,pitch)=>{
    if(pitch<-.1||pitch>Math.PI/2-.02)return; // CAMKEYS2: crossing the vertical pole reverses the displayed yaw by 180 degrees.
    const lower=Math.abs(wrap(yaw-guide))*(input?.held?12:input?.look?3:1.2)+Math.abs(wrap(yaw-cam.yaw))*.04+Math.abs(pitch-want)*.4+(prev?Math.abs(wrap(yaw-prev.yaw))*1.5+Math.abs(pitch-prev.pitch)*.5:0); // CAMKEYS1: held basis and deliberate orbit win the soft continuity preference.
    if(lower>=score)return;
    const cp=Math.cos(pitch),dx=Math.sin(yaw)*cp,dy=Math.sin(pitch),dz=Math.cos(yaw)*cp;
    const limit=Math.min(max,ray(faces,aim.x,aim.y,aim.z,dx,dy,dz,max+.4)-.4);
    for(const dist of [limit,...(prev?[Math.min(limit,prev.dist)]:[]),...Array.from({length:Math.max(0,Math.ceil((limit-STAIR_MIN_BOOM)/.1))},(_,i)=>limit-(i+1)*.1),STAIR_MIN_BOOM]) {
      if(dist<STAIR_MIN_BOOM||dist>limit+.001)continue;
      const cost=lower+(1.8-dist)*.3+(prev?Math.abs(dist-prev.dist)*2:0);
      if(cost>=score)continue;
      const q={x:aim.x+dx*dist,y:aim.y+dy*dist,z:aim.z+dz*dist};
      if(q.y>hall.y1-.35||!inside(hall.allowed,q.x,q.z)||!clear(faces,q,feet,view,aim.y))continue;
      if(preview&&ahead.some(a=>!clear(faces,{x:q.x+a.x,y:q.y+a.y,z:q.z+a.z},{x:feet.x+a.x,y:feet.y+a.y,z:feet.z+a.z},view,aim.y+a.y)))continue;
      if(cost<score){score=cost;best={...q,yaw,pitch,dist};}
    }
  };
  if(prev) {
    probe(prev.yaw,prev.pitch);
    for(const d of [-.04,.04,-.08,.08,-.12,.12]){probe(prev.yaw+d,prev.pitch);probe(prev.yaw,prev.pitch+d);}
  }
  const pitches=input?.held?[want,.3,.65,1.05,1.25,1.4,1.5,1.55,-.1]:[want,.3,.65,1.05,-.1]; // CAMKEYS2: near-overhead clearance can preserve the held guide beside a wall.
  for(let i=0;i<32;i++)for(const pitch of pitches)probe(guide+(i%2?-1:1)*Math.ceil(i/2)*Math.PI/16,pitch);
  if(!best){preview=false;for(let i=0;i<32;i++)for(const pitch of pitches)probe(guide+i*Math.PI/16,pitch);}
  if(!best)return false;
  if(prev){
    const f=1-Math.exp(-8*Math.max(0,dt)),yaw=prev.yaw+wrap(best.yaw-prev.yaw)*f,pitch=prev.pitch+(best.pitch-prev.pitch)*f;
    // An interpolated orbit must independently pass the same visibility gate.
    const chosen=best;preview=false;score=Infinity;best=null;probe(yaw,pitch);if(!best)best=chosen;
  }
  if(prev){
    const dx=best.x-prev.x,dy=best.y-prev.y,dz=best.z-prev.z,f=Math.min(1,10*Math.max(0,dt)/(Math.hypot(dx,dy,dz)||1));
    const q={x:prev.x+dx*f,y:prev.y+Math.max(-4*dt,Math.min(4*dt,dy*f)),z:prev.z+dz*f},dist=Math.hypot(q.x-aim.x,q.y-aim.y,q.z-aim.z);
    const yaw=Math.atan2(q.x-aim.x,q.z-aim.z);
    if((!input?.held||Math.abs(wrap(yaw-best.yaw))<Math.PI/18)&&dist>=STAIR_MIN_BOOM&&inside(hall.allowed,q.x,q.z)&&clear(faces,q,feet,view,aim.y))best={...q,dist,yaw,pitch:Math.asin((q.y-aim.y)/dist)}; // CAMKEYS2: translation must not carry the eye across the walker and reverse its yaw.
  }
  eye.set(best.x,best.y,best.z);target.set(aim.x,aim.y,aim.z);cam.cur=best.dist;
  cam.stair={id:hall.id,yaw:best.yaw,pitch:best.pitch,dist:best.dist,guide,px:feet.x,pz:feet.z,x:best.x,y:best.y,z:best.z,ty:aim.y};
  return true;
}
