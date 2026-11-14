// G23: Chợ Sắt, exactly one D3 wing/floor cell at a time.
import * as THREE from 'three';
import {DATA} from './data_chosat.js';
import {createKit,createView,shell,measure,rectMatrix} from './kit.js?d3=20261105-g23-r2';
import {stallSlots,stallVisualState} from './layout.js';
import {marketHoursState} from './places.js';
import {gameHourFloat} from '../../shared/v2/clock.js';
import {cleanQuanName} from '../../shared/quan.js';
import {isBrand,brandWatchHit} from '../../brands.js';

// Literal mirrors of the authored cell labels; the drift regression checks DATA.
const MARKET_SIGN = Object.freeze({
  "chosat_1A": {
    "vi": "Tầng 1 — Hải sản",
    "en": "Floor 1 — Seafood"
  },
  "chosat_1B": {
    "vi": "Tầng 1 — Rau củ, thịt",
    "en": "Floor 1 — Vegetables and meat"
  },
  "chosat_1C": {
    "vi": "Tầng 1 — Đồ ăn chín",
    "en": "Floor 1 — Cooked food"
  },
  "chosat_2A": {
    "vi": "Tầng 2 — Khô, gia vị",
    "en": "Floor 2 — Dried goods and spices"
  },
  "chosat_2B": {
    "vi": "Tầng 2 — Vải, quần áo",
    "en": "Floor 2 — Fabrics and clothing"
  },
  "chosat_2C": {
    "vi": "Tầng 2 — Gia dụng, hoa, đồ cũ",
    "en": "Floor 2 — Household goods, flowers and used items"
  }
});
const POINT_SIGN = Object.freeze({
  "floor_up": "Lên tầng",
  "floor_down": "Xuống tầng",
  "1A": "Khu 1A",
  "1B": "Khu 1B",
  "1C": "Khu 1C",
  "2A": "Khu 2A",
  "2B": "Khu 2B",
  "2C": "Khu 2C"
});

export const stallPlate=Object.freeze((slotId,name)=>{
  const clean=cleanQuanName(name),number=slotId.slice(3);
  return clean&&!isBrand(clean)&&!brandWatchHit(clean)?`${number}\n${clean}`:number;
});
function lookup(map,id){return map instanceof Map?map.get(id):map?.[id];}
export function createChosatScene({tier=1,cell='chosat_1A',lots={},now=0,npcFill=true,materialPort}={}){
  if(!Number.isFinite(now)||typeof npcFill!=='boolean')throw TypeError('invalid_market_options');
  let lotStates=lots,clock=now,lastHours=marketHoursState(gameHourFloat(clock)).state;
  function build(id,t,options){
    const c=DATA.market.cells.find(c=>c.id===id);if(!c)throw TypeError('unknown_market_cell');
    const kit=createKit(DATA,t,options),group=new THREE.Group(),hours=marketHoursState(gameHourFloat(clock)),states={},sellers=[],pools=[];
    function placeLabel(text,p,s,rotation={},options={}){
      const lines=String(text).split('\n'),len=Math.max(...lines.map(line=>line.length));
      const w=Math.min(s[0],s[1]*(len*.5+.6)),uv=kit.label(text,{...options,aspect:w/s[1]});
      kit.add({t:'p',p,s:[w,s[1]],m:'decal',c:'#ffffff',...rotation},undefined,uv);
    }
    try{
    shell(kit,c);group.add(kit.floor(c,c.floorFinish,c.floorFinish.split('.')[1]));
    for(const r of c.rects)if(r.key&&r.prop!=='decal'){
      if(r.prop==='stair_run')marketStair(kit,r,group);else kit.prop(r,{fade:r.prop==='market_column'?'column':false});
    }
    // Portal frames, lattice trusses and clerestory per D3 cell.structure.
    for(let x=3;x<c.W;x+=6){
      kit.add({t:'b',p:[x,5,6.75],s:[.16,.18,13.5],m:'metal',c:'m.iron_green',fade:'truss'});
      for(let z=.6;z<13;z+=1.8){kit.add({t:'b',p:[x,4.75,z],s:[.07,.07,1.9],rx:z%3<1.5?16:-16,m:'metal',c:'m.iron_green',fade:'truss'});}
    }
    for(let x=1;x<c.W;x+=3){
      kit.box([x,4.65,.14],[2.4,.8,.02],'emit',hours.state==='closed'?'#0e1b2a':'w.sky');
      for(let y=4.3;y<5.1;y+=.2)kit.box([x,y,.2],[2.4,.03,.1],'metal','m.iron_green');
    }
    // The skylight's underside faces the room. Its top is cut away, like the
    // front/right shell, so the follow camera can see the stalls below it.
    kit.add({t:'p',p:[c.W/2,5.5,8],s:[c.W,4],rx:90,m:'emit',c:hours.state==='closed'?'#0e1b2a':'w.sky'});
    if(t>=2)for(const x of [9,21])kit.add({t:'p',p:[x,1.5,6],s:[4,5],rx:-52,m:'emit',c:'#4a5145'});
    for(let i=0;i<10;i++)for(const z of [3.9,11.7])if(hours.tubeFraction===1||i%3===0)kit.box([1.5+i*3,4.3,z],[1.6,.07,.12],'emit','l.tube');
    for(const s of stallSlots().filter(s=>s.cell===id)){
      const info=lookup(lotStates,s.slotId)??null;
      const lot=info?{holder:info.holder??null,open:info.open===true,tempClosed:info.tempClosed===true}:null;
      const state=stallVisualState({slotId:s.slotId,lot,gameHour:gameHourFloat(clock),npcFill});states[s.slotId]=state;
      const level=Math.max(1,Math.min(3,Number(info?.level??3))),active=state==='npc'||state==='open',vacant=state==='vacant';
      const parent=rectMatrix({x:s.rect.x,z:s.rect.z,w:s.rect.w,d:s.rect.d,o:{rot:s.rect.rot}}),goods=DATA.market.goods[s.goods];
      const wet=['hai_san','thit','do_an','gia_dung'].includes(s.goods);
      for(const row of DATA.market.stallKit.parts){
        const [name,type,p,size,material,token,note='']=row;
        if(name==='plate')continue;
        if(['shelf','scale'].includes(name)&&level<2||['riser','signLight','helperStool'].includes(name)&&level<3)continue;
        if(!active&&['shelf','scale','riser','signLight','helperStool','bulb'].includes(name))continue;
        if(name==='posts×4'){
          for(const x of [.05,2.35])for(const z of [.05,2.35])kit.box([x,1.2,z],size,'metal','m.iron_green',parent);continue;
        }
        if(name==='shelf'){
          for(const y of [.8,1.4])kit.box([1.2,y,.25],[2.2,.06,.4],'wood','wd.light',parent);continue;
        }
        let colour=token,cls=material,position=[...p],scale=[...size],rx=0;
        if(name==='plinth')colour=s.goods==='hai_san'?'f.wet_tile':'f.cement_tile';
        if(name==='counter'){cls=wet?'metal':'wood';colour=wet?'m.inox':'wd.light';}
        if(name==='counterTop')colour=wet?'m.inox':'f.terrazzo';
        if(name==='canopy'){colour=vacant?'fb.grey':goods.tarp;if(vacant){scale[2]*=.3;position[2]=.3;}rx=-Math.atan(.15/2.6)*180/Math.PI;
          if(t>=2&&!vacant)kit.box([1.2,2.16,2.5],[2.5,.2,.02],'fabric',goods.tarp,parent);
        }
        kit.add({t:type,p:position,s:scale,m:cls,c:colour,rx,...(name==='canopy'?{}:{note})},parent);
      }
      const plate=stallPlate(s.slotId,info?.name);kit.add({t:'p',p:[.12,2.15,2.42],s:[.4,.18],m:'decal',c:'#ffffff'},parent,kit.label(vacant?plate+'\nTrống':plate,{bg:vacant?'fb.grey':'paper'}));
      if(active)dress(kit,s.goods,t,parent);
      if(state==='npc')sellers.push(s);
      if(state==='closed'||state==='temp_closed'){
        kit.box([1.2,1.03,1.9],[2.25,.025,.96],'fabric','fb.indigo',parent);
        kit.box([1.2,1.62,2.43],[2.4,1.25,.02],'fabric','fb.indigo',parent);
        if(state==='temp_closed')kit.add({t:'p',p:[1.2,1.55,2.45],s:[.55,.32],m:'decal',c:'#ffffff'},parent,kit.label('Tạm đóng'));
      }
      if(active)for(const [y,z,diameter] of [[.975,1.9,2.4],[.022,2.65,2.2]]){const p=new THREE.Vector3(1.2,y,z).applyMatrix4(parent);pools.push([p.x,p.y,p.z,diameter]);}
    }
    for(const wall of c.walls??[])if(wall[0].startsWith('sign'))kit.sign(MARKET_SIGN[c.id].vi,[14.8,3.5,.16],[21.6,.6],{},{bg:'m.iron_green',ink:'paper',font:'Baloo 2'});
    kit.sign('CHỢ SẮT',[1.8,2.2,.15],[2.8,.6],{},{bg:'m.iron_green',ink:'paper'});
    for(const p of c.pointsOut.filter(p=>['cell_link','floor_up','floor_down'].includes(p.act)))placeLabel(POINT_SIGN[p.act==='cell_link'?p.o.to:p.act],[p.x,1.5,p.z],[1.5,.35],{},{bg:'m.iron_green',ink:'paper'});
    // Sellers share the fixture's primitive/material batch; no draw per NPC.
    for(const s of sellers){const p=s.owner;for(const [y,w,h,d,colour]of [[.4,.3,.8,.28,'fb.indigo'],[1.06,.48,.56,.3,'fb.teal'],[1.53,.3,.36,.3,'wd.light']])kit.box([p.x,y,p.z],[w,h,d],'matte',colour);}
    kit.build(group);
    if(pools.length){const lights=kit.lightPools(pools,{opacity:hours.state==='early'?.6:.5});lights.name='special-stall-pools';group.add(lights);}
    const fade=[];for(const [p,s]of [[[c.W,.15,c.D/2],[.18,.3,c.D]],[[c.W/2,.15,c.D],[c.W,.3,.18]]]){
      const mat=kit.own(new THREE.MeshLambertMaterial({color:kit.colour('w.mint'),transparent:true,opacity:.25})),geo=kit.own(new THREE.BoxGeometry(...s)),m=new THREE.Mesh(geo,mat);m.position.set(...p);kit.bind(m,'matte',{feature:'cutaway'});group.add(m);fade.push(m);
    }
    const pointPositions=[[9,4,4],[21,4,11],[3,4,16],[27,4,16]].slice(0,DATA.lights.points['T'+t]);
    for(const p of pointPositions){const l=new THREE.PointLight(kit.colour(hours.bulbs?'l.warm':'l.tube'),1.2,7,2);l.position.set(...p);group.add(l);}
    const staticStats=measure(group);staticStats.triangles-=sellers.length*36;
    return {cell:c,group,fade,occlude:kit.occlude,occluders:kit.occluders,labels:kit.labels,staticStats,stats:()=>({...materialPort?kit.stats():{},stalls:states,npcSellers:sellers.length,hours:hours.state,poolStalls:pools.length/2,occlusion:Object.fromEntries(['column','truss'].map(kind=>[kind,kit.occluders.reduce((n,o)=>n+o.kinds.filter((k,i)=>k===kind&&o.opacity.getX(i)===.25).length,0)]))}),dispose(){try{kit.dispose();}finally{group.clear();}}};
    }catch(error){try{kit.dispose();}finally{group.clear();}throw error;}
  }
  const view=createView(DATA,{tier,cell,now,materialPort},build),baseUpdate=view.update;
  view.setLotStates=map=>{if(!map||typeof map!=='object')throw TypeError('invalid_lot_states');lotStates=map;view.rebuild();};
  view.update=state=>{
    if(Number.isFinite(state?.now))clock=state.now;
    const h=marketHoursState(gameHourFloat(clock));if(h.state!==lastHours){lastHours=h.state;view.rebuild();}
    const rig=h.state==='closed'?DATA.lights.night:DATA.lights.day;view.hemi.color.set(rig.hemi[0]);view.hemi.groundColor.set(rig.hemi[1]);view.hemi.intensity=rig.hemi[2];view.sun.intensity=h.state==='closed'?0:1;
    baseUpdate(state);
  };
  view.update({now});return view;
}

// The D3 tread positions are unchanged. Replace the sawtooth side panels with
// two continuous, bevelled stringers following the same rise/run.
function marketStair(kit,record,group){
  const parts=DATA.props.parts[record.key],parent=rectMatrix(record),treads=parts.filter(p=>p.m==='wood');
  for(const p of parts)if(p.m!=='matte')kit.add(p,parent);
  const first=treads[0],last=treads.at(-1),run=last.p[0]-first.p[0],rise=last.p[1]-first.p[1],length=Math.hypot(run,rise)+.25;
  const section=new THREE.Shape();section.moveTo(-.045,-.09);section.lineTo(.045,-.09);section.lineTo(.045,.09);section.lineTo(-.045,.09);section.closePath();
  const geo=kit.own(new THREE.ExtrudeGeometry(section,{depth:length-.03,steps:1,bevelEnabled:true,bevelThickness:.015,bevelSize:.015,bevelSegments:1,curveSegments:1}));
  geo.translate(0,0,-(length-.03)/2);geo.rotateY(Math.PI/2);
  const mat=kit.own(new THREE.MeshStandardMaterial({color:kit.colour('m.iron_green'),roughness:.55,metalness:.25}));
  const stringers=kit.own(new THREE.InstancedMesh(geo,mat,2));stringers.name='special-stair-stringers';
  const dummy=new THREE.Object3D();[.04,record.d-.04].forEach((z,i)=>{dummy.position.set((first.p[0]+last.p[0])/2,(first.p[1]+last.p[1])/2-.12,z);dummy.rotation.z=Math.atan2(rise,run);dummy.updateMatrix();stringers.setMatrixAt(i,parent.clone().multiply(dummy.matrix));});stringers.computeBoundingSphere();kit.bind(stringers,'metal',{primitive:'stringer',paint:kit.colour('m.iron_green'),feature:'stringer'});group.add(stringers);
}

// Three additional authored hues per wing, shared across its goods families.
// No texture downloads, separate material per colour, or changes to D3 data.
export const GOODS_COLOURS=Object.freeze(Object.fromEntries(Object.entries({
  hai_san:['p.blue','ice','food.crab','#b7d9d5','#d9b7a1','#92b6d2'],
  rau_cu:['food.green','p.red','fb.sun','#a9c86c','#d88a52','#9d79a7'],
  thit:['food.crab','wd.dark'],
  kho_gia_vi:['fb.canvas','fb.sun','wd.mid','#b87944','#cc754f','#91a85c'],
  vai:['fb.teal','fb.phuong','fb.sun','fb.petal','#a8bbdc','#a58bb7','#b5cf8f'],
  quan_ao:['fb.petal','fb.teal','fb.indigo','#a8bbdc','#a58bb7','#b5cf8f'],
  gia_dung:['m.steel','p.blue','p.red','#d1ae75','#9fc0ca','#c47961'],
  do_an:['m.inox','g.tint','#e8b358','#9bb956','#d36a49'],
  hoa:['flower.phuong','flower.paper','p.yellow','fb.cream','#d1ae75','#9fc0ca','#c47961'],
  do_cu:['fb.indigo','paper','fb.phuong','#d1ae75','#9fc0ca','#c47961']
}).map(([k,v])=>[k,Object.freeze(v)])));

function dress(k,goods,t,parent){
  const b=(p,s,m,c)=>k.box(p,s,m,c,parent),c=(p,s,m,col)=>k.add({t:'c',p,s,m,c:col},parent);
  // D3 T0/1: at most six merged goods boxes per stall.
  const palette=GOODS_COLOURS[goods],colour=i=>palette[i%palette.length];
  if(t<=1){for(let i=0;i<6;i++)b([.3+i*.36,1.08,1.88],[.32,.22,.65],goods==='vai'||goods==='quan_ao'?'fabric':'matte',colour(i));return;}

  switch(goods){
    case 'hai_san':for(let i=0;i<3;i++){c([.5+i*.7,1.05,1.9],[.25,.22,.2],'plastic','p.blue');b([.5+i*.7,1.16,1.9],[.36,.035,.32],'matte','ice');for(let j=0;j<3;j++)b([.4+i*.7+j*.1,1.2,1.9],[.09,.05,.22],'matte',['food.crab','m.steel',...palette.slice(-3)][(i*3+j)%5]);}break;
    case 'rau_cu':for(let i=0;i<6;i++){b([.3+i*.36,1.04,1.9],[.34,.15,.65],'wood','wd.rattan');for(let j=0;j<3;j++)b([.3+i*.36,1.17,1.65+j*.2],[.25,.16,.17],'matte',colour(i));}for(const x of [.4,2])c([x,.2,.45],[.25,.2,.4],'wood','wd.rattan');break;
    case 'thit':b([.7,1,1.9],[.5,.12,.4],'wood','wd.dark');b([1.2,1.9,1.65],[2,.03,.03],'metal','m.inox');for(const x of [.6,1.2,1.8])b([x,1.6,1.65],[.2,.5,.14],'matte','food.crab');break;
    case 'kho_gia_vi':for(let i=0;i<6;i++){c([.3+i*.36,1.17,1.9],[.16,.13,.4],'fabric','fb.canvas');c([.3+i*.36,1.38,1.9],[.14,.14,.02],'matte',colour(i));}for(let j=0;j<2;j++)for(let i=0;i<5;i++)c([.3+i*.4,.9+j*.6,.25],[.08,.08,.16],'glass','g.clear');break;
    case 'vai':for(let i=0;i<8;i++)b([.4+(i%4)*.5,1.03+Math.floor(i/4)*.1,1.9],[.44,.08,.65],'fabric',colour(i));for(let i=0;i<3;i++)c([.6+i*.5,.75,.45],[.08,.08,1.4],'fabric',['fb.teal','fb.phuong','fb.sun'][i]);break;
    case 'quan_ao':b([1.2,2.1,1.65],[2.1,.04,.04],'metal','m.steel');for(let i=0;i<6;i++)b([.35+i*.34,1.77,1.65],[.26,.6,.08],'fabric',colour(i));for(let i=0;i<4;i++)b([.4+i*.5,1.03,2.1],[.4,.1,.35],'fabric','fb.petal');break;
    case 'gia_dung':for(let i=0;i<3;i++){c([.5+i*.65,1.15,1.9],[.23,.19,.35],'metal',palette[i+3]);c([.5+i*.65,1.35,1.9],[.23,.23,.04],'metal',palette[i+3]);}for(const x of [.3,2.1])c([x,.3,.4],[.2,.16,.5],'plastic','p.blue');break;
    case 'do_an':for(let i=0;i<3;i++)b([1.15+i*.32,1.08,1.9],[.28,.16,.4],'matte',palette[i+2]);c([.6,1.12,1.9],[.2,.2,.3],'metal','m.inox');b([1.5,1.25,1.9],[1.1,.6,.6],'glass','g.clear');for(const x of [.4,1.9])b([x,.21,.9],[.3,.42,.3],'plastic','p.red');break;
    case 'hoa':for(let i=0;i<8;i++){const x=.35+(i%4)*.55,z=1.6+Math.floor(i/4)*.45;c([x,1.15,z],[.16,.12,.35],'plastic','p.white');for(let j=0;j<3;j++)b([x+(j-1)*.08,1.5,z],[.12,.15,.12],'matte',colour(i));}break;
    case 'do_cu':for(let i=0;i<6;i++)for(let j=0;j<2;j++)b([.35+i*.34,1+j*.07,1.85],[.3,.06,.5],'matte',colour(i));b([.6,1.3,1.9],[.4,.3,.2],'plastic','fb.grey');break;
  }
}
