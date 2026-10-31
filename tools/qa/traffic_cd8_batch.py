"""Batch proven no-op sample cells while retaining every work-budget unit.

This builds on the conservative disc reject. Candidate indices and order stay
unchanged. Only whole cells whose samples would all fail that same reject are
batched; zero axes keep the original path. Resumption inside a no-op run consumes
exactly the same prefix of the deterministic work budget as scalar iteration.
"""
import argparse
from traffic_cd8_run import OUT,manifest
from traffic_cd8_variants import clone,read,write,once

def batch(root):
    code=read(root,'traffic_movements.js')
    code=once(code,'pending:{hit:{pA:Infinity,pB:Infinity,reason:\'geometry pending\'},pending:true,front}};',
        'pending:{hit:{pA:Infinity,pB:Infinity,reason:\'geometry pending\'},pending:true,front},skipRuns:[],skipIndex:0};')
    old='''        job.count=0;job.j=0;
        for(let bz=z0;bz<=z1;bz++)for(let bx=x0;bx<=x1;bx++)for(let k=g.heads[bx+bz*g.cols];k>=0;k=g.links[k])job.candidates[job.count++]=k;'''
    new='''        job.count=0;job.j=0;job.skipRuns.length=0;job.skipIndex=0;
        for(let bz=z0;bz<=z1;bz++)for(let bx=x0;bx<=x1;bx++){
          const head=g.heads[bx+bz*g.cols];if(head<0)continue;
          const left=g.minX+bx*g.cell,top=g.minZ+bz*g.cell;
          // Expand cell bounds for floating-point binning at a boundary.
          const pad=(Math.abs(left)+Math.abs(top)+g.cell+1)*Number.EPSILON*32;
          const dx=Math.max(left-pad-x,0,x-left-g.cell-pad),dz=Math.max(top-pad-z,0,z-top-g.cell-pad);
          let noOp=!!(ad[ia+4]||ad[ia+5])&&dx*dx+dz*dz>bodyRadius2;
          const start=job.count;
          for(let k=head;k>=0;k=g.links[k]){
            job.candidates[job.count++]=k;
            if(noOp&&!(bd[k*6+4]||bd[k*6+5]))noOp=false;
          }
          if(noOp)job.skipRuns.push(start,job.count);
        }'''
    code=once(code,old,new)
    old='''      const j=job.candidates[job.j],jb=j*6,dx=bd[jb]-ad[ia],dz=bd[jb+1]-ad[ia+1];'''
    new='''      // A proven empty cell still consumes its original work units. Stop
      // at the identical candidate if this frame ends inside the skipped run.
      if(job.skipIndex<job.skipRuns.length&&job.j>=job.skipRuns[job.skipIndex]){
        const end=job.skipRuns[job.skipIndex+1],used=Math.min(workLeft,end-job.j);
        job.j+=used;workLeft-=used;
        if(job.j===end)job.skipIndex+=2;
        if(job.j>=job.count){job.count=-1;job.i++;}
        continue;
      }
'''+old
    code=once(code,old,new);write(root,'traffic_movements.js',code)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('parent');parser.add_argument('label');args=parser.parse_args()
    root=clone(args.label,OUT/args.parent);batch(root)
    manifest(root,parent=args.parent,piece='batch proven disc-rejected cells with exact work accounting')
