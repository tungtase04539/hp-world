// In-scene publicity stills at the master take's sample time and grade.
import * as T from 'three';
const assignments={'2':['vendor'],'4':['worker','caller'],'7b':['mother'],'8':['kidA','kidB'],'13':['elder']};
export function portraitSubjects(key){return assignments[key]??[];}
export function portraitCamera(actor,eye){
  const head=actor.head.getWorldPosition(new T.Vector3());
  const facing=actor.head.getObjectByName('headfront').getWorldPosition(new T.Vector3()).sub(head);
  facing.y=0;facing.normalize();
  const towardsLens=new T.Vector3().fromArray(eye).sub(head);towardsLens.y=0;towardsLens.normalize();
  // Stay on the performance side of the axis and include shoulders and working hands.
  const direction=towardsLens.lerp(facing,actor.id==='vendor' ? .04 : .70).normalize(),look=head.clone();
  look.y-=.13;
  const lens=look.clone().addScaledVector(direction,1.70);lens.y+=.20;
  return {eye:lens.toArray(),look:look.toArray(),fov:35};
}
