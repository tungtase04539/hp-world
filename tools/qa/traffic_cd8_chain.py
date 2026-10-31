"""Narrow the reviewed merge-chain repair to an actual stopped projection."""
import argparse
from traffic_cd8_run import OUT,manifest,dump,jobs_for
from traffic_cd8_variants import clone,read,write,once

def stopped(root):
    code=read(root,'traffic.js')
    old='''          if(junctionControl.separatePaths(a,b))continue;
          const gap = ahead - len;
          if(b.e===a.e && b.dir===a.dir && b.s>a.s && (!a.leader || b.s<a.leader.s))a.leader=b;
          lim = Math.min(lim, gap <= 0 ? 0 : followingSpeed(a.v, a.vmax, b.v, gap));'''
    new='''          const gap = ahead - len;
          const following=gap<=0?0:followingSpeed(a.v,a.vmax,b.v,gap);
          // Resolve only a stopped projection which reverses an established
          // merge chain. Ordinary following keeps its exact former bound.
          if(following===0&&b.v===0&&junctionControl.separatePaths(a,b))continue;
          if(b.e===a.e && b.dir===a.dir && b.s>a.s && (!a.leader || b.s<a.leader.s))a.leader=b;
          lim = Math.min(lim, following);'''
    write(root,'traffic.js',once(code,old,new))

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('parent');p.add_argument('label');a=p.parse_args()
    root=clone(a.label,OUT/a.parent);stopped(root);manifest(root,parent=a.parent,piece='merge inversion only for a zero-speed projected following bound')
    dump(OUT/(a.label+'-full-queue.json'),jobs_for(a.label))
