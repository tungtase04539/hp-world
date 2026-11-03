import {AO} from '../post.js';

// The city AO radius is large next to a 75 mm chess square. Limit its strength
// during this camera lease, and restore the exact prior value on every exit.
export function createBoardAO(tier){
  let saved=null,applied=null;
  function restore(){if(saved!==null){if(AO.persp.strength===applied)AO.persp.strength=saved;saved=applied=null;}}
  return {
    gameChanged(id){
      if(tier<2||id!=='chess'){restore();return;}
      if(saved===null){saved=AO.persp.strength;applied=saved*.45;AO.persp.strength=applied;}
    },
    dispose:restore,
  };
}
