"""Independent CD8 controller scouts, composed only from trusted product code."""
import argparse
from traffic_cd8_run import OUT,manifest,dump,jobs_for
from traffic_cd8_variants import clone,read,write,once

def adjacent(root):
    code=read(root,'traffic_control.js')
    marker="    if(s.forced&&(s.forced.kill||!exitRoom(s.forced).ok||signalPhase(controls.get(s.forced.e*2+s.forced.dir),seconds).vehicle!==2))s.forced=null;"
    guard='''    // Neighbouring roundabout controllers cannot independently own the
    // same downstream swept merge. Preserve the prior controller's grant.
    const lastRef=m=>m.chain?.at(-1)?.ref??m.next;
    const isRing=m=>graph.edges[m.approach>>1]?.traffic?.roundabout||
      m.chain?.some(link=>graph.edges[link.ref>>1]?.traffic?.roundabout);
    if(!blocked&&!s.owners.has(a))for(const [junction,other]of state){
      if(junction===c.j)continue;
      for(const b of other.owners){
        const bm=other.movements.get(b);
        if(b===a||b.kill||!bm?.active||lastRef(bm)!==lastRef(candidate)||!isRing(bm)&&!isRing(candidate))continue;
        const hit=conflicts.conflict(bm,candidate),pos=movementPosition(b,bm);
        if(hit&&(hit.following?conflicts.followBound(bm,candidate,pos)<movementPosition(a,candidate)+.5:
          pos<hit.pA+(hit.body?.5:vehicleHalfLength(b)+1))){blocked=true;a.holdReason='conflict';a.conflictBlocker=b;break;}
      }
      if(blocked)break;
    }
'''
    write(root,'traffic_control.js',once(code,marker,guard+marker))

def roundabout(root):
    code=read(root,'traffic_control.js')
    code=once(code,'    const seen=new Set([a.e]),chain=[];let ref=first,lane=entryLane;',
        '    const seen=new Set([a.e*2+a.dir]),chain=[];let ref=first,lane=entryLane;')
    code=once(code,'chain.push({ref,lane});seen.add(ref>>1);','chain.push({ref,lane});seen.add(ref);')
    code=once(code,'        if(seen.has(nr>>1)||!directionAllowed(ne,nd))continue;',
        '''        // A ring may legally return to the incoming road in its opposite
        // direction. Directed references still reject revisiting a ring leg.
        if(seen.has(nr)||nr===(ref^1)||!directionAllowed(ne,nd))continue;''')
    old='    const end=graph.nodes?.[a.dir?e.a:e.b];'
    code=once(code,old,'''    // Ring interiors require a committed approach route; a random spawn has
    // no such owner and can otherwise circulate without a legal final exit.
    if(e.traffic?.roundabout&&internal(ref))return false;
'''+old)
    write(root,'traffic_control.js',code)

def pedestrian(root):
    code=read(root,'traffic_control.js')
    old="  function safeToCross(c,agents) {\n    return !agents.some(a=>a.type!=='walk' && Math.hypot(a.x-c.j.x,a.z-c.j.z)<c.j.rad+8+a.v*4);\n  }"
    new='''  function safeToCross(c,agents,path=null) {
    return !agents.some(a=>{
      if(a.type==='walk'||a.kill||Math.hypot(a.x-c.j.x,a.z-c.j.z)>=c.j.rad+8+a.v*4)return false;
      // A stopped, ungranted vehicle has no moving envelope. It can yield to
      // a walker only when the COMPLETE sampled walking corridor is clear.
      if(a.v>.05||a.movement?.active||!path||path.length<2)return true;
      const tx=Math.sin(a.h),tz=Math.cos(a.h),half=vehicleHalfLength(a)+.7,width=(a.type==='car'?1:.48)+.7;
      for(let i=1;i<path.length;i++){
        const p=path[i-1],q=path[i],dx=q.x-p.x,dz=q.z-p.z;
        // Conservative segment/AABB slab intersection in the body's frame.
        const x=(p.x-a.x)*tx+(p.z-a.z)*tz,z=-(p.x-a.x)*tz+(p.z-a.z)*tx;
        const vx=dx*tx+dz*tz,vz=-dx*tz+dz*tx;let lo=0,hi=1;
        for(const [origin,delta,extent]of [[x,vx,half],[z,vz,width]]){
          if(Math.abs(delta)<1e-9){if(Math.abs(origin)>extent){lo=2;break;}}
          else {const u=(-extent-origin)/delta,v=(extent-origin)/delta;lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));}
        }
        if(lo<=hi)return true;
      }
      return false;
    });
  }'''
    write(root,'traffic_control.js',once(code,old,new))
    code=read(root,'traffic.js')
    marker='  function stepCrossing(a,dt) {'
    helper='''  function walkingCorridor(a,margin,across=false){
    const e=edges[a.e],path=[],point={};
    if(across){
      offsetPoint(e,a.dir,a.s,a.latCur,point);path.push({x:point.x,z:point.z});
      offsetPoint(e,a.dir,a.s,-a.latCur,point);path.push({x:point.x,z:point.z});
    }else{
      const en=edges[a.next.e],radius=Math.max(.5,a.rb),lat=latFor(a,en,0,a.next.dir);
      const start=Math.max(a.s,e.L-margin),end=Math.min(en.L,margin),length=e.L-start+end;
      for(let d=0;d<=length+.5;d+=.5){
        const s=Math.min(length,d)+start,u=s-e.L;
        if(u>=-radius&&u<=radius)laneTurnPoint(e,a.dir,en,a.next.dir,u,radius,a.latCur,lat,point);
        else if(u<0)offsetPoint(e,a.dir,s,a.latCur,point);
        else offsetPoint(en,a.next.dir,u,lat,point);
        path.push({x:point.x,z:point.z});
      }
    }
    return path;
  }
'''
    code=once(code,marker,helper+marker)
    old='junctionControl.safeToCross(c,agents);'
    assert code.count(old)==2
    code=code.replace(old,'junctionControl.safeToCross(c,agents,walkingCorridor(a,margin));',1)
    code=code.replace(old,'junctionControl.safeToCross(c,agents,walkingCorridor(a,0,true));',1)
    write(root,'traffic.js',code)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('fix',choices=['adjacent','roundabout','roundabout-ped']);p.add_argument('parent');p.add_argument('label');a=p.parse_args()
    root=clone(a.label,OUT/a.parent)
    if a.fix=='adjacent':adjacent(root)
    else:
        roundabout(root)
        if a.fix=='roundabout-ped':pedestrian(root)
    manifest(root,parent=a.parent,piece=a.fix)
    dump(OUT/(a.label+'-full-queue.json'),jobs_for(a.label))
