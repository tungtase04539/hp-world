"""Independent CD8 implementations of the two described small repairs."""
import argparse
from traffic_cd8_run import OUT, manifest, dump, jobs_for
from traffic_cd8_variants import clone,read,write,once

def bulbs(root):
    code=read(root,'traffic_control.js')
    old='    if(start&&a.s<Math.max(start.rad,8)+half+2)return false;'
    new='''    // An isolated two-ended road has a return sweep at either end. A new
    // outward body must not appear inside the opposite stream's return bulb.
    const origin=graph.nodes?.[a.dir?e.b:e.a];
    if(!e.oneway&&origin?.out.length===1&&end?.out.length===1){
      const radius=Math.max(1.5,Math.min(Math.max(6,Math.abs(a.latCur||0)+4),e.L*.4));
      if(a.s<2*radius+half+3)return false;
    }
'''+old
    write(root,'traffic_control.js',once(code,old,new))

def tring(root):
    code=read(root,'roadgraph.js')
    old='  markDualCarriageways(edges);'
    # Record only suppressed T projections, not arbitrary nearby graph nodes.
    marker='  // --- 2. ngã ba chữ T ---'
    code=once(code,marker,'  const omittedT=[];\n'+marker)
    oldt='        addIns(best.lj, best.k, best.t, best.px, best.pz, best.y);'
    code=once(code,oldt,oldt+'''
        if(best.t>1e-9&&best.t<1-1e-9&&(best.t<=.02||best.t>=.98))
          omittedT.push({x:best.px,z:best.pz,y:best.y,road:lines[best.lj].ri});''')
    repair='''  // A near-end T can be snapped geometrically while the percentage filter
  // omits its host split. Keep the host ID, append the downstream piece, and
  // preserve all authored directions. One-way outward hosts cannot provide a
  // legal return and are deliberately excluded from this repair.
  const reshape=(edge,points)=>{
    edge.xs=Float32Array.from(points,p=>p[0]);edge.zs=Float32Array.from(points,p=>p[1]);
    edge.cum=new Float32Array(points.length);
    if(edge.ys)edge.ys=Float32Array.from(points,p=>p[2]);
    for(let i=1;i<points.length;i++)edge.cum[i]=edge.cum[i-1]+Math.hypot(edge.xs[i]-edge.xs[i-1],edge.zs[i]-edge.zs[i-1]);
    edge.L=edge.cum.at(-1);edge.mx=(edge.xs[0]+edge.xs.at(-1))/2;edge.mz=(edge.zs[0]+edge.zs.at(-1))/2;
  };
  for(const join of omittedT){
    const id=nodeOf.get(qk(join.x,join.z))?.find(id=>Math.abs(nodes[id].y-join.y)<=LV_TOL);
    if(id==null||!nodes[id].out.length)continue;
    const node=nodes[id];
    for(let ei=0,limit=edges.length;ei<limit;ei++){
      const edge=edges[ei];
      if(edge.ri!==join.road||edge.a===id||edge.b===id||edge.traffic?.oneway)continue;
      let at=-1;
      for(let k=0;k<edge.xs.length-1;k++){
        const dx=edge.xs[k+1]-edge.xs[k],dz=edge.zs[k+1]-edge.zs[k],length2=dx*dx+dz*dz;
        if(length2<1e-9)continue;
        const u=((node.x-edge.xs[k])*dx+(node.z-edge.zs[k])*dz)/length2;
        if(u>0&&u<1&&Math.hypot(node.x-edge.xs[k]-u*dx,node.z-edge.zs[k]-u*dz)<.01){at=k;break;}
      }
      if(at<0)continue;
      const points=Array.from(edge.xs,(x,i)=>[x,edge.zs[i],edge.ys?.[i]]),point=[node.x,node.z,node.y];
      const oldEnd=edge.b,tailId=edges.length,tail={...edge,a:id,b:oldEnd};
      edge.b=id;reshape(edge,[...points.slice(0,at+1),point]);reshape(tail,[point,...points.slice(at+1)]);
      edges.push(tail);
      const refs=nodes[oldEnd].out,position=refs.indexOf(ei*2+1);if(position<0)throw Error('Missing host reverse reference');
      refs[position]=tailId*2+1;node.out.push(ei*2+1,tailId*2);break;
    }
  }
'''
    write(root,'roadgraph.js',once(code,old,repair+old))
    code=read(root,'traffic_control.js')
    old='    if(s.forced&&(s.forced.kill||!exitRoom(s.forced).ok||signalPhase(controls.get(s.forced.e*2+s.forced.dir),seconds).vehicle!==2))s.forced=null;'
    guard='''    // Separate roundabout controllers can feed the same final exit. Honour
    // the existing grant until its swept body has cleared that shared path.
    const finalRef=candidate.chain?.at(-1)?.ref??candidate.next;
    const ringPath=m=>graph.edges[m.approach>>1]?.traffic?.roundabout||
      (m.chain||[]).some(link=>graph.edges[link.ref>>1]?.traffic?.roundabout);
    if(!blocked&&!s.owners.has(a))for(const [junction,other]of state){
      if(junction===c.j)continue;
      for(const owner of other.owners){
        const movement=other.movements.get(owner);
        if(owner===a||owner.kill||!movement?.active||
          (movement.chain?.at(-1)?.ref??movement.next)!==finalRef||!ringPath(candidate)&&!ringPath(movement))continue;
        const hit=conflicts.conflict(movement,candidate),position=movementPosition(owner,movement);
        if(hit&&(hit.following?conflicts.followBound(movement,candidate,position)<movementPosition(a,candidate)+.5:
          position<hit.pA+(hit.body?.5:vehicleHalfLength(owner)+1))){blocked=true;a.holdReason='conflict';a.conflictBlocker=owner;break;}
      }
      if(blocked)break;
    }
'''
    write(root,'traffic_control.js',once(code,old,guard+old))

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('fix',choices=['bulbs','tring']);p.add_argument('parent');p.add_argument('label');a=p.parse_args()
    root=clone(a.label,OUT/a.parent);globals()[a.fix](root);manifest(root,parent=a.parent,piece=a.fix)
    dump(OUT/(a.label+'-full-queue.json'),jobs_for(a.label))
