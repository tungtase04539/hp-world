import LOP_IMPORT from '../../../content/nq/rooms/lop_hoc.json' with {type:'json'};
import NAMES_IMPORT from '../../../content/nq/namesakes.json' with {type:'json'};
import {contentTable} from '../../shared/ui_text.js';
import {assertCell} from '../contract.js';
import {makeClassroom} from './classroom.js';

const LOP=contentTable(LOP_IMPORT,'content/nq/rooms/lop_hoc.json');
const NAMES=contentTable(NAMES_IMPORT,'content/nq/namesakes.json'),cache=new Map();
function freeze(value){if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}
// Glass, wood and matte already exist in the classroom's static material batches.
const box=(p,s,m='wood',c='#a77947')=>({t:'box',p,s,m,c});
const keepsakes=freeze([
  box([.55,.08,.18],[1.1,.12,.36]),box([.55,1.39,.18],[1.1,.08,.36]),
  box([.035,.74,.18],[.07,1.26,.36]),box([1.065,.74,.18],[.07,1.26,.36]),
  box([.55,.49,.18],[1.03,.035,.34]),box([.55,.96,.18],[1.03,.035,.34]),
  box([.55,.74,.015],[.96,1.22,.02],'glass','#d5e3df'),
  box([.28,.54,.19],[.32,.06,.21],'matte','#6d7665'),box([.29,.60,.18],[.30,.05,.20],'matte','#9e7757'),
  box([.72,.53,.18],[.30,.025,.18],'matte','#f3e6c7'),
  {t:'cyl',p:[.28,1.13,.20],s:[.21,.025,.21],m:'matte',c:'#ab9877',rx:90},
  box([.77,1.15,.20],[.25,.31,.025]),box([.77,1.15,.181],[.20,.26,.01],'matte','#f3e6c7')
]);
export function namedClassroom(id) {
  if(cache.has(id))return cache.get(id);
  const namesake=NAMES.namesakes.find(p=>p.room.cellId===id&&p.card);
  if(!namesake)throw new TypeError('nq_unknown_named_classroom');
  const cell=freeze(assertCell({...LOP,id,label:namesake.room.label,namesakeId:namesake.id,
    parts:{...LOP.parts,namesake_memory:keepsakes},rects:[...LOP.rects,{id:'namesake_memory',prop:'namesake_memory',x:6.12,z:7.2,w:1.1,d:.36,o:{kind:'decor'}}],
    pointsOut:LOP.pointsOut.filter(p=>!['teacher','duty_board'].includes(p.id)).map(p=>p.id==='to_hanh_lang'?{...p,o:{...p.o,to:'nq_hanh_lang_a2'}}:p)}));
  const room=makeClassroom({id,cell,memoryKey:'hp3d.nq.'+id+'.memory.v1',namesake,card:{node:namesake.card,decor:namesake.motif},number:namesake.room.number,stencil:null});
  cache.set(id,room);return room;
}
