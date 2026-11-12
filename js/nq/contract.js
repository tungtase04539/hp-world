// Metres; origin is the top-left corner. Rect x/z describe the minimum corner.
export const NQ_EVENT = 'hp3d:nq';
// gate_enter {gate}; flag_visit {flag}; exhibit_view {cell,exhibitId};
// seat {cell,seatId}; board_post {postId}; flower_given {flowerId};
// show_watched {showId}; ceremony_phase {phase}; photo_taken {photoId};
// badge_earned {badgeId}. Receivers get detail, including its authoritative type.
export const EVENT_TYPES = Object.freeze({
  gate_enter:'gate_enter', flag_visit:'flag_visit', exhibit_view:'exhibit_view',
  seat:'seat', board_post:'board_post', flower_given:'flower_given',
  show_watched:'show_watched', ceremony_phase:'ceremony_phase',
  photo_taken:'photo_taken', badge_earned:'badge_earned'
});
export const CELL_IDS = Object.freeze({HANH_LANG:'nq_hanh_lang',TRUYEN_THONG:'nq_truyen_thong',LOP_HOC:'nq_lop_hoc',HOI_TRUONG:'nq_hoi_truong'});
export const STORAGE_KEYS = Object.freeze({board:'hp3d.nq.board.v1',flowers:'hp3d.nq.flowers.v1',visit:'hp3d.nq.visit.v1',role:'hp3d.nq.role.v1',wall:'hp3d.nq.wall.v1'});
const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const CELL_ID = /^nq_[a-z0-9_]+$/;
const CLASSES = ['stucco','wood','metal','glass','fabric','floor','chalkboard','paper','plant','emissive','matte'];
const finite = Number.isFinite;
const positive = n => finite(n) && n > 0;

export function L(obj,lang) {
  if (!record(obj)) throw new TypeError('nq_label_object_required');
  const text = lang === 'en' && typeof obj.en === 'string' && obj.en ? obj.en : obj.vi;
  return (typeof text === 'string' ? text : '').normalize('NFC');
}
export function emit(type,detail={},target=globalThis.window) {
  if (!Object.hasOwn(EVENT_TYPES,type)) throw new TypeError('nq_unknown_event');
  if (!record(detail) || typeof target?.dispatchEvent !== 'function') throw new TypeError('nq_invalid_event_target_or_detail');
  const EventClass = target.CustomEvent ?? globalThis.CustomEvent;
  if (typeof EventClass !== 'function') throw new TypeError('nq_custom_event_unavailable');
  return target.dispatchEvent(new EventClass(NQ_EVENT,{detail:{...detail,type}}));
}
export function onNq(fn,target=globalThis.window) {
  if (typeof fn !== 'function' || typeof target?.addEventListener !== 'function' || typeof target?.removeEventListener !== 'function') throw new TypeError('nq_invalid_listener');
  const listener = event => fn(event.detail,event);
  target.addEventListener(NQ_EVENT,listener);
  let active = true;
  return () => {if(active){active=false;target.removeEventListener(NQ_EVENT,listener);}};
}

export function validateCell(cell) {
  const errors=[];
  const fail=(at,reason)=>errors.push(at+': '+reason);
  if (!record(cell)) return {ok:false,errors:['cell: object required']};
  if (typeof cell.id !== 'string' || !CELL_ID.test(cell.id)) fail('id','invalid cell id');
  for (const key of ['W','D','H']) if (!positive(cell[key])) fail(key,'positive finite size required');
  const ids = new Set([cell.id]);
  const id=(v,at)=>{
    if (typeof v !== 'string' || !v.trim()) fail(at,'nonempty id required');
    else if (ids.has(v)) fail(at,'duplicate id');
    else ids.add(v);
  };
  const point=(p,at)=>{
    if (!finite(p.x)||!finite(p.z)||p.x<0||p.z<0||p.x>cell.W||p.z>cell.D) fail(at,'point outside cell');
    if (p.y !== undefined && (!finite(p.y)||p.y<0||p.y>cell.H)) fail(at+'.y','height outside cell');
  };
  const options=(o,at)=>{
    if (o !== undefined && !record(o)) {fail(at,'object required');return;}
    if (o?.rot !== undefined && !finite(o.rot)) fail(at+'.rot','finite degrees required');
    if (o?.y !== undefined && (!finite(o.y)||o.y<0||o.y>cell.H)) fail(at+'.y','height outside cell');
  };
  const palette=cell.palette ?? {};
  if (!record(palette)) fail('palette','object required');
  else for (const [key,value] of Object.entries(palette)) if(typeof value !== 'string'||!/^#[0-9a-f]{6}$/i.test(value)) fail('palette.'+key,'hex colour required');
  const colour=c=>typeof c==='string'&&(/^#[0-9a-f]{6}$/i.test(c)||(record(palette)&&Object.hasOwn(palette,c)));
  if (!record(cell.parts)) fail('parts','object required');
  else for (const [key,parts] of Object.entries(cell.parts)) {
    const at='parts.'+key;
    if(!Array.isArray(parts)||!parts.length){fail(at,'nonempty parts array required');continue;}
    parts.forEach((p,i)=>{
      const loc=at+'['+i+']';
      if(!record(p)){fail(loc,'object required');return;}
      if(!['box','cyl'].includes(p.t))fail(loc+'.t','box or cyl required');
      if(!Array.isArray(p.p)||p.p.length!==3||!p.p.every(finite))fail(loc+'.p','three finite coordinates required');
      if(!Array.isArray(p.s)||p.s.length!==3||!p.s.every(positive))fail(loc+'.s','three positive sizes required');
      if(!CLASSES.includes(p.m))fail(loc+'.m','unknown material class');
      if(!colour(p.c))fail(loc+'.c','unknown colour');
      for(const k of ['rx','ry','rz'])if(p[k]!==undefined&&!finite(p[k]))fail(loc+'.'+k,'finite degrees required');
    });
  }
  for(const key of ['walls','rects','pointsOut','seats']) {
    if(!Array.isArray(cell[key])){fail(key,'array required');continue;}
    cell[key].forEach((p,i)=>{
      const at=key+'['+i+']';
      if(!record(p)){fail(at,'object required');return;}
      id(p.id,at+'.id');options(p.o,at+'.o');
      if(key==='walls'){
        if(!['N','E','S','W'].includes(p.side))fail(at+'.side','cardinal side required');
        const length=p.side==='N'||p.side==='S'?cell.W:cell.D;
        if(!finite(p.from)||!finite(p.to)||p.from<0||p.to<=p.from||p.to>length)fail(at,'wall outside cell');
        if(p.h!==undefined&&(!positive(p.h)||p.h>cell.H))fail(at+'.h','wall height outside cell');
        if(p.y!==undefined&&(!finite(p.y)||p.y<0||p.y+(p.h??cell.H)>cell.H))fail(at+'.y','wall height outside cell');
      }else{
        point(p,at);
        if(key==='rects'){
          if(!positive(p.w)||!positive(p.d))fail(at,'positive rectangle size required');
          if(p.x+p.w>cell.W||p.z+p.d>cell.D)fail(at,'rectangle outside cell');
          const angle=(p.o?.rot??0)*Math.PI/180,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
          const hw=(p.w*c+p.d*s)/2,hd=(p.w*s+p.d*c)/2,x=p.x+p.w/2,z=p.z+p.d/2;
          if(x-hw < -1e-8||x+hw>cell.W+1e-8||z-hd < -1e-8||z+hd>cell.D+1e-8)fail(at,'rotated rectangle outside cell');
          if(typeof p.prop!=='string'||!p.prop)fail(at+'.prop','prop required');
          const partKey=p.key??p.prop;
          if(!record(cell.parts)||!Object.hasOwn(cell.parts,partKey))fail(at+'.key','missing parts');
          else if(Array.isArray(cell.parts[partKey]))for(const part of cell.parts[partKey]){
            if(!record(part)||!Array.isArray(part.p)||part.p.length!==3||!part.p.every(finite)||!Array.isArray(part.s)||part.s.length!==3||!part.s.every(positive))continue;
            const ax=(part.rx??0)*Math.PI/180,ay=(part.ry??0)*Math.PI/180,az=(part.rz??0)*Math.PI/180,rot=(p.o?.rot??0)*Math.PI/180;
            let outside=false;
            for(const sx of [-1,1])for(const sy of [-1,1])for(const sz of [-1,1]){
              let x=sx*part.s[0]/2,y=sy*part.s[1]/2,z=sz*part.s[2]/2;
              [x,y]=[x*Math.cos(az)-y*Math.sin(az),x*Math.sin(az)+y*Math.cos(az)];
              [x,z]=[x*Math.cos(ay)+z*Math.sin(ay),-x*Math.sin(ay)+z*Math.cos(ay)];
              [y,z]=[y*Math.cos(ax)-z*Math.sin(ax),y*Math.sin(ax)+z*Math.cos(ax)];
              x+=part.p[0]-p.w/2;z+=part.p[2]-p.d/2;y+=part.p[1]+(p.o?.y??0);
              [x,z]=[x*Math.cos(rot)+z*Math.sin(rot)+p.x+p.w/2,-x*Math.sin(rot)+z*Math.cos(rot)+p.z+p.d/2];
              if(x < -1e-8||x>cell.W+1e-8||z < -1e-8||z>cell.D+1e-8||y < -1e-8||y>cell.H+1e-8)outside=true;
            }
            if(outside)fail(at+'.parts','part bounds outside cell');
          }
        }else{
          if(!finite(p.yaw))fail(at+'.yaw','finite yaw required');
          if(key==='pointsOut'){
            if(typeof p.act!=='string'||!p.act)fail(at+'.act','action required');
            if(p.act==='cell_link'&&(typeof p.o?.to!=='string'||!CELL_ID.test(p.o.to)))fail(at+'.o.to','cell id required');
            if((p.act==='exit'||p.act==='leave')&&p.o?.to!=='world')fail(at+'.o.to','world required');
          }
        }
      }
    });
  }
  if(!record(cell.lights))fail('lights','object required');
  else for(const time of ['day','dusk','night'])if(!record(cell.lights[time]))fail('lights.'+time,'lighting object required');
  const visited=new WeakSet();
  function labels(value,at){
    if(!value||typeof value!=='object'||visited.has(value))return;visited.add(value);
    for(const [key,child]of Object.entries(value)){
      if(key==='label'&&(!record(child)||!['vi','en'].every(lang=>typeof child[lang]==='string'&&child[lang].trim())))fail(at+'.label','vi and en labels required');
      labels(child,at+'.'+key);
    }
  }
  labels(cell,'cell');
  return {ok:errors.length===0,errors};
}
export function assertCell(cell) {
  const result=validateCell(cell);
  if(!result.ok)throw new TypeError('nq_invalid_cell: '+result.errors.join('; '));
  return cell;
}
