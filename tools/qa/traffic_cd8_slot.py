"""Local equal-front slot priority follows an admission already granted.

No election/admission comparator changes. The physical body guard still checks
every attempted move. Keep every other corner reservation when removing a tie.
"""
import argparse
from traffic_cd8_run import OUT,manifest,dump,jobs_for
from traffic_cd8_variants import clone,read,write,once

def slots(root):
    code=read(root,'traffic.js')
    code=once(code,'      crossDone: undefined, crossing: undefined, curveStopAt: undefined, dir: undefined, drive01: undefined, e: undefined,',
        '      crossDone: undefined, crossing: undefined, curveStopAt: undefined, slotReservations: [], slotTies: false, dir: undefined, drive01: undefined, e: undefined,')
    old='  let honk = 0;'
    helper='''  function ownsCurrentAdmission(a){
    const ref=a.e*2+a.dir,c=junctionControl.controls.get(ref),m=a.movement;
    return !!(c&&m?.active&&m.approach===ref&&m.junction===c.j&&junctionControl.state.get(c.j).owners.has(a));
  }
  function applyGrantedSlotOrder(a){
    if(!a.slotTies||!ownsCurrentAdmission(a))return;
    let bound=Infinity,blocker=null;
    for(let i=0;i<a.slotReservations.length;i+=2){
      const b=a.slotReservations[i];
      // A freshly granted front must not wait behind an equal-s ungranted
      // neighbour which that very grant now excludes from the intersection.
      if(b.kill||b.e===a.e&&b.dir===a.dir&&b.s===a.s&&!ownsCurrentAdmission(b))continue;
      bound=Math.min(bound,a.slotReservations[i+1]);blocker=b;
    }
    a.curveStopAt=bound;a.slotBlocker=blocker;
  }
'''
    code=once(code,old,helper+old)
    code=once(code,'    a.curveStopAt=Infinity;','    a.curveStopAt=Infinity;a.slotReservations.length=0;a.slotTies=false;')
    old='          a.curveStopAt=Math.min(a.curveStopAt,edges[a.e].L-(uturn?2:1)*turnRadius-vehicleHalfLength(a)-2);a.slotBlocker=b;'
    new='''          const slotBound=edges[a.e].L-(uturn?2:1)*turnRadius-vehicleHalfLength(a)-2;
          a.curveStopAt=Math.min(a.curveStopAt,slotBound);a.slotBlocker=b;
          a.slotReservations.push(b,slotBound);
          if(b.e===a.e&&b.dir===a.dir&&b.s===a.s)a.slotTies=true;'''
    code=once(code,old,new)
    assert code.count('junctionControl.limit(a);')==3
    code=code.replace('junctionControl.limit(a);','junctionControl.limit(a);applyGrantedSlotOrder(a);')
    write(root,'traffic.js',code)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('parent');p.add_argument('label');a=p.parse_args()
    root=clone(a.label,OUT/a.parent);slots(root);manifest(root,parent=a.parent,piece='slot ties yield to an existing admission only')
    dump(OUT/(a.label+'-full-queue.json'),jobs_for(a.label))
