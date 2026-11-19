// NQENTER1: imported only by the E-key loader. Every room keeps an existing cell id.
import ENTRIES_IMPORT from '../../../content/nq/entries.json' with {type:'json'};
import CLASS_IMPORT from '../../../content/nq/rooms/lop_hoc.json' with {type:'json'};
import {contentTable,contentText} from '../../shared/ui_text.js';
import {assertCell} from '../contract.js';
import {makeClassroom} from './classroom.js';
import {ordinaryCell,roomVariation} from './variation.js';
import {genericAtlas,genericChalk} from './campus_ink.js';
import {buildCellGroup,createTracker,measure} from '../kit.js';
import {atlasFaces,CLASSROOM_ATLAS_KEYS,CLASSROOM_ATLAS_REGIONS} from '../tex/classroom_atlas.js';
const COPY=contentTable(ENTRIES_IMPORT,'content/nq/entries.json'),BASE=contentTable(CLASS_IMPORT,'content/nq/rooms/lop_hoc.json');
const freeze=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
const box=(p,s,c,m='wood')=>({t:'box',p,s,c,m});
export function serviceCell(entry){
  const parts={desk:BASE.parts.desk,bench:BASE.parts.bench,
    shelf:[box([.9,.1,.2],[1.8,.2,.4],'#977249'),box([.9,1.6,.2],[1.8,.12,.4],'#977249'),...Array.from({length:8},(_,i)=>box([.12+i*.22,.88,.2],[.14,1.3,.32],['#476b73','#a16c55','#63805c'][i%3]))],
    cot:[box([1,.42,.45],[2,.12,.9],'#54746d','metal'),box([1,.53,.45],[1.95,.18,.85],'#eee9d9','fabric'),box([.3,.67,.45],[.42,.12,.65],'#fcf7e8','fabric')],
    gym:[box([.05,1.35,.4],[.1,2.7,.1],'#687a74','metal'),box([.05,2.7,.4],[.1,.5,.8],'#e8e6d6'),box([.32,2.45,.4],[.55,.06,.45],'#ba8050','metal')],
    line:[box([3,.008,.01],[6,.016,.02],'#eee8c8','matte')]};
  const rects=[],seats=[];
  const prop=(id,key,x,z,w,d)=>rects.push({id,prop:key,x,z,w,d,o:{kind:'solid'}});
  if(entry.type==='gym'){
    prop('hoop','gym',.6,3,.6,.85);
    for(const z of [1.5,6.5])rects.push({id:'line_'+z,prop:'line',x:1.5,z,w:6,d:.02,o:{kind:'decor'}});
  }else if(entry.type==='health'){
    prop('cot1','cot',1,2.5,2,.9);prop('cot2','cot',1,4.5,2,.9);prop('desk','desk',5,1.4,2.3,.45);
  }else if(entry.type==='library'){
    for(let i=0;i<3;i++)prop('shelf_'+i,'shelf',1+i*2.5,1,1.8,.4);
    prop('desk','desk',3,4,2.3,.45);
  }else{prop('desk','desk',3,2,2.3,.45);prop('shelf','shelf',1,.8,1.8,.4);}
  prop('bench','bench',3,6,2.3,.28);
  for(let i=0;i<4;i++)seats.push({id:'seat_'+i,x:3.3+i*.55,z:6.14,y:.43,yaw:180,approach:{x:2.5,z:6.14}});
  return assertCell({id:entry.cell,label:entry.label,W:9,D:8,H:3.4,walls:[],palette:BASE.palette,lights:BASE.lights,parts,rects,seats,
    pointsOut:[{id:'exit',act:'exit',x:8.3,z:7.2,yaw:90,o:{to:'world'}}]});
}
function serviceRoom(entry){
  const cell=freeze(serviceCell(entry)),variant=roomVariation(entry.id);
  return {cellData:()=>cell,buildCell(opts){
    const base=buildCellGroup(cell,opts),tracker=createTracker();let atlas;
    try{
      atlas=genericAtlas(entry,variant,{...opts,tracker});
      const face=atlasFaces([{key:'number',p:[4.5,2.5,.02],s:[1.4,.7,.01]}],atlas.texture,{...opts,tracker,keys:CLASSROOM_ATLAS_KEYS,regions:CLASSROOM_ATLAS_REGIONS});base.group.add(face);
      let dead=false;return {...base,ready:atlas.ready,stats:()=>measure(base.group),dispose(){if(dead)return;dead=true;atlas.dispose();base.dispose();tracker.dispose();}};
    }catch(error){atlas?.dispose();base.dispose();tracker.dispose();throw error;}
  }};
}
export async function loadCampusRoom(request,{rooms,tier=1,lang=()=> 'vi',night=()=>0,now=Date.now}={}){
  const entry=COPY.rooms.find(e=>e.id===request?.id);
  if(!entry||entry.cell!==request.cell)throw new TypeError('nq_unknown_campus_room');
  let module,decorated=false;
  if(entry.type==='namesake classroom'||entry.id==='P11'||entry.type==='hall'){
    module=await rooms.loadRoom(entry.cell);decorated=true;
  }else if(entry.type==='classroom'){
    const variant=roomVariation(entry.id),cell=freeze(assertCell(ordinaryCell(BASE,entry)));
    module=makeClassroom({id:entry.cell,cell,memoryKey:'hp3d.nq.'+entry.id+'.memory.v1',number:entry.number,
      createAtlas:opts=>genericAtlas(entry,variant,opts),createChalk:opts=>genericChalk(entry,variant,opts)});
  }else module=serviceRoom(entry);
  // Direct world entries leave through the originating doorway, never an unrelated corridor.
  const original=module.cellData(),cell=freeze(assertCell({...original,label:entry.label,
    pointsOut:original.pointsOut.map(p=>p.act==='cell_link'?{...p,act:'exit',o:{to:'world'}}:p)}));
  return {title:contentText(entry,'label',lang()),cellData:()=>cell,async buildCell(){
    const built=await module.buildCell({tier,lang:lang(),now});
    try{
      await built.ready;
      const row=decorated?rooms.live.get(entry.cell):{built,cell};
      if(!decorated)rooms.live.set(entry.cell,row);
      const levels=cell.lights;let dead=false;
      return {...built,cell,tick(dt,lights){
        built.tick?.(dt,lights);
        const n=Math.max(0,Math.min(1,night()));
        for(const [i,key]of ['hemi','sun'].entries())if(lights?.[i]){
          const k=key==='hemi'?2:1,day=levels.day[key]?.[k]??1,dark=levels.night[key]?.[k]??day;
          lights[i].intensity=(day+(dark-day)*n)*(built.state?.().lights?1.15:1);
        }
      },dispose(){if(dead)return;dead=true;if(rooms.live.get(entry.cell)===row)rooms.live.delete(entry.cell);built.dispose();}};
    }catch(error){built.dispose();throw error;}
  }};
}
