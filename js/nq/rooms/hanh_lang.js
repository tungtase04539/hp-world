import HANH_IMPORT from '../../../content/nq/rooms/hanh_lang.json' with {type:'json'};
import {contentTable} from '../../shared/ui_text.js';
import {assertCell} from '../contract.js';
import {makeCorridor} from './corridor.js';
const HANH=contentTable(HANH_IMPORT,'content/nq/rooms/hanh_lang.json');
export const {CELL_ID,cellData,buildCell}=makeCorridor({id:'nq_hanh_lang',cell:assertCell(HANH),copy:HANH});
