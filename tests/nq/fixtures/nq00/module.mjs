// Exercises the public module CLI without importing the game or a server.
import {buildCellGroup} from '../../../../js/nq/kit.js';
export async function buildCell({tier,marker}) {
  const cell=await fetch('/tests/nq/fixtures/nq00/demo_cell.json').then(r=>r.json());
  const built=buildCellGroup(cell,{tier});
  built.info={marker,after:null};
  built.setMarker=function(value){this.info.after=value;this.group.position.y=.05;};
  built.blank=function(){this.group.visible=false;};
  built.consoleFailure=function(){console.error('nq_expected_console_failure');};
  return built;
}
