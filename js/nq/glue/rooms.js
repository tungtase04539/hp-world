import {CELL_IDS, validateCell} from '../contract.js';
import {measure} from '../kit.js';
import {createTeacherRoster} from '../teachers/roster.js';
import {mountWall} from '../wall/wall.js';

const loaders = Object.freeze({
  nq_hanh_lang: () => import('../rooms/hanh_lang.js'),
  nq_lop_hoc: () => import('../rooms/lop_hoc.js'),
  nq_truyen_thong: () => import('../rooms/truyen_thong.js'),
  nq_hoi_truong: () => import('../rooms/hoi_truong.js')
});
const teachersByCell = Object.freeze({nq_lop_hoc:'nq_t01',nq_truyen_thong:'nq_t02',nq_hoi_truong:'nq_t03'});

export function createRoomLoader({THREE, tier, tables, now, emit, makeHumanoid, messages, panels, welcome, lang}) {
  const live = new Map();
  const refresh = () => {
    for (const [id,row] of live) {
      const header = welcome();
      row.built.setMessages?.(messages(),header ? {header} : undefined);
      row.wall?.update(panels());
    }
  };
  async function loadRoom(id) {
    if (!Object.hasOwn(loaders,id)) throw new TypeError('nq_unknown_room');
    const module = await loaders[id](), original = module.cellData();
    const slot = original.rects.find(rect=>rect.id==='nq20_wall_slot');
    const cell = slot ? {...original,pointsOut:[...original.pointsOut,{id:'wall',act:'wall',x:slot.x+slot.w/2,z:.925,yaw:180,o:{label:tables.integration.wall}}]} : original;
    const verdict = validateCell(cell); if (!verdict.ok) throw new TypeError('nq_integration_cell');
    return {cellData:()=>cell,async buildCell() {
      const built = module.buildCell({tier,history:tables.history,plaques:tables.plaques,now,emit,lang:lang()});
      let roster, wall, dead = false;
      try {
        await built.ready;
        const teacherId=teachersByCell[id], point=cell.pointsOut.find(p=>p.id===(id===CELL_IDS.HOI_TRUONG?'mc_spot':'teacher'));
        if (teacherId && point) roster=createTeacherRoster({makeHumanoid,teachers:tables.teachers.teachers.filter(t=>t.id===teacherId),spots:{[teacherId]:{x:point.o?.npcSpot?.x??point.x,y:id===CELL_IDS.LOP_HOC ? .15 : 0,z:point.o?.npcSpot?.z??point.z,yaw:point.yaw*Math.PI/180}},parent:built.group});
        if (slot) {
          wall=mountWall({THREE,tier,at:{x:slot.x+slot.w/2,y:1.8,z:.16,yaw:0},panels:panels(),lang:lang()});
          wall.group.scale.setScalar(.48);built.group.add(wall.group);
        }
        const row={built,roster,wall,cell};live.set(id,row);refresh();
        return {...built,cell,stats:()=>measure(built.group),dispose(){
          if(dead)return;dead=true;if(live.get(id)===row)live.delete(id);
          roster?.dispose();wall?.dispose();built.dispose();
        }};
      } catch(error) {roster?.dispose();wall?.dispose();built.dispose();throw error;}
    }};
  }
  return {loadRoom,refresh,live,teacherId:cell=>teachersByCell[cell],dispose(){for(const row of live.values()){row.roster?.dispose();row.wall?.dispose();}live.clear();}};
}
