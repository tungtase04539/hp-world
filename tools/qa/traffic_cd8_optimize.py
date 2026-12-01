"""A conservative geometric reject with unchanged deterministic pair work."""
import argparse
from traffic_cd8_run import OUT,manifest,dump,jobs_for
from traffic_cd8_variants import clone,read,write,once

def radial(root):
    code=read(root,'traffic_movements.js')
    old='      job={key,signature,A,B,al,bl,aw,bw,front,'
    code=once(code,old,'''      // Circumscribed body discs cannot intersect outside this radius. Cache
      // it once per job; resumed work retains the exact candidate/work order.
      // Enlarge for finite-precision normalization, retaining the original SAT
      // for zero axes below. The reject never completes deterministic work early.
      const bodyRadius=(Math.hypot(al,aw)+Math.hypot(bl,bw))*1.0001+.0001;
      job={key,signature,A,B,al,bl,aw,bw,bodyRadius2:bodyRadius*bodyRadius,front,''')
    old='{A,B,al,bl,aw,bw,front}=job'
    code=once(code,old,'{A,B,al,bl,aw,bw,front,bodyRadius2}=job')
    old='      if(Math.abs(dx)<=broad&&Math.abs(dz)<=broad){'
    code=once(code,old,'''      if(Math.abs(dx)<=broad&&Math.abs(dz)<=broad&&(dx*dx+dz*dz<=bodyRadius2||
        !(ad[ia+4]||ad[ia+5])||!(bd[jb+4]||bd[jb+5]))){''')
    write(root,'traffic_movements.js',code)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('parent');p.add_argument('label');a=p.parse_args()
    root=clone(a.label,OUT/a.parent);radial(root);manifest(root,parent=a.parent,piece='conservative disc reject; unchanged work sequence')
    dump(OUT/(a.label+'-full-queue.json'),jobs_for(a.label))
