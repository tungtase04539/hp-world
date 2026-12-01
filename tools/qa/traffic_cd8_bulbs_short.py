"""Reserve the origin bulb only when the two bulbs leave no full-body corridor."""
import argparse
from traffic_cd8_run import OUT,manifest,dump,jobs_for
from traffic_cd8_variants import clone,read,write,once
from traffic_cd8_small import bulbs

def narrow(root):
    code=read(root,'traffic_control.js')
    old='export function createJunctionControl(graph, roadNet = {}) {'
    code=once(code,old,old+"\n  const returnBodyHalf=vehicleHalfLength({type:'car',kind:'van'});")
    old='''      if(a.s<2*radius+half+3)return false;'''
    new='''      // A long isolated road retains its ordinary spawn space. Reserve
      // both ends only when their swept buffers leave less than one long
      // vehicle and the existing capacity gap in the intervening straight.
      const largestHalf=Math.max(half,returnBodyHalf),straight=e.L-2*(2*radius+largestHalf+3);
      if(straight<2*largestHalf+1.5&&a.s<2*radius+half+3)return false;'''
    write(root,'traffic_control.js',once(code,old,new))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('parent');parser.add_argument('label');args=parser.parse_args()
    root=clone(args.label,OUT/args.parent);bulbs(root);narrow(root)
    manifest(root,parent=args.parent,piece='origin return bulb only where the straight cannot store a complete long vehicle')
    dump(OUT/(args.label+'-full-queue.json'),jobs_for(args.label))
