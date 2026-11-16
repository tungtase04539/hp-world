import LOP_IMPORT from '../../../content/nq/rooms/lop_hoc.json' with {type:'json'};
import NAMES_IMPORT from '../../../content/nq/namesakes.json' with {type:'json'};
import {contentTable} from '../../shared/ui_text.js';
import {assertCell} from '../contract.js';
import {makeClassroom} from './classroom.js';
const LOP=contentTable(LOP_IMPORT,'content/nq/rooms/lop_hoc.json');
const NAMES=contentTable(NAMES_IMPORT,'content/nq/namesakes.json');
const room=makeClassroom({id:'nq_lop_hoc',cell:assertCell(LOP),memoryKey:'hp3d.nq.classroom11.memory.v1',namesake:NAMES.namesakes[0],card:{node:LOP.strings.namesake,decor:'star_ribbon'},number:LOP.strings.room_number,stencil:LOP.strings.stencil});
export const {CELL_ID,CLASSROOM_ACTIONS,cellData,buildCell}=room;
