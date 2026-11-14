// G23: D3 Nhà hát lobby and hall. No ticket price or economic authority here.
import * as THREE from 'three';
import {DATA} from './data_nhahat.js';
import {createKit,createView,shell,measure,rectMatrix} from './kit.js?d3=20261105-g23-r2';
// G23F: the show dimmer controls fixtures, never the navigation/readability floor.
export const HALL_READABILITY=Object.freeze({hemi:1.3,key:2.8,rim:1.4,floor:'#191615',seat:'#e8a18a',carpet:'#c0403a',seatRim:'#936d50'});
const COLOURS=['l.stage','l.stage_teal','l.stage_red','l.amber'];
const LOBBY_TEXT = Object.freeze({
  info_board:`Lịch diễn
Nhà hát lớn`,
  poster_board:`Đêm nhạc
Giai điệu phố cảng`,
});
const ROW_LETTERS = Object.freeze(["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"]);
const nameOf=s=>typeof s==='string'?s:s?.state??'idle';
export function createNhahatScene({tier=1,cell='nhahat_sanh',now=0,showState='idle',seating=true,materialPort}={}){
  if(!Number.isFinite(now)||typeof seating!=='boolean')throw TypeError('invalid_theatre_options');
  let state=nameOf(showState),clock=now,colourIndex=0,colourChangedAt=now,changes=0;
  if(!Object.hasOwn(DATA.theatre.hall.showStates,state))throw TypeError('invalid_show_state');
  function build(id,t,options){
    const c=Object.values(DATA.theatre).find(c=>c.id===id);if(!c)throw TypeError('unknown_theatre_cell');
    const hall=id==='nhahat_khan_phong',kit=createKit(DATA,t,options),group=new THREE.Group(),curtains=[],stageLights=[],houseLights=[];
    let curtainOpen=state==='show'?1:0,curtainTarget=curtainOpen,elapsed=0;
    function placeLabel(text,p,s,rotation={},options={}){
      const lines=String(text).split('\n'),len=Math.max(...lines.map(line=>line.length));
      const w=Math.min(s[0],s[1]*(len*.5+.6)),uv=kit.label(text,{...options,aspect:w/s[1]});
      kit.add({t:'p',p,s:[w,s[1]],m:'decal',c:'#ffffff',...rotation},undefined,uv);
    }
    try{
    shell(kit,c);
    const floor=kit.floor(c,hall?HALL_READABILITY.floor:'#ffffff',hall?'grain':'marble');floor.name='special-floor';group.add(floor);
    const fillLights=[];
    if(hall){
      // A warm key and opposing rim follow the actor's target; no shadow maps.
      for(const [name,intensity,offset] of [['key',HALL_READABILITY.key,[3,6,5]],['rim',HALL_READABILITY.rim,[-4,4,-5]]]){
        const light=new THREE.DirectionalLight(kit.colour('l.warm'),intensity);light.name='special-player-'+name;group.add(light,light.target);fillLights.push({light,offset});
      }
    }
    for(const r of c.rects)if(r.key&&r.prop!=='decal')kit.prop(r);
    if(hall){
      // Seat parts and exact 216 D3 positions/rake. Balcony boxes remain decor.
      if(seating)for(const seat of c.seatsOut){
        const parent=new THREE.Matrix4().makeTranslation(seat.x,seat.y-c.seating.seat.seatY,seat.z).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(new THREE.Matrix4().makeTranslation(-.3,0,-.3));
        const parts=t<=1?[{t:'b',p:[.3,.45,.3],s:[.5,.9,.5],m:'fabric',c:HALL_READABILITY.seat},{t:'b',p:[.3,.92,.3],s:[.5,.04,.5],m:'metal',c:'m.brass'}]
          :c.seating.seat.parts.slice(0,t===2?3:4).map(([,type,p,s,m,col])=>({t:type,p,s,m,c:col==='fb.velvet'?HALL_READABILITY.seat:col}));
        for(const p of parts)kit.add(p,parent);
        kit.box([.3,t<=1?.94:1.06,t<=1?.3:.06],[.5,.025,t<=1?.5:.085],'emitSeat',HALL_READABILITY.seatRim,parent);
      }
      // D3 row-end letters, not a seat at every sign.
      for(let i=0;i<c.seating.rows;i++)for(const x of [4,17.8])placeLabel(ROW_LETTERS[i],[x,.45+i*c.seating.rake,c.seating.z0+i*c.seating.rowPitch],[.22,.22]);
      for(const [name,prop,x,z,w,d,o]of c.stageProps){
        const r={id:name,prop,x,z,w,d,o,key:`${prop}@${w}x${d}`};
        if(prop==='main_curtain'){
          const parts=DATA.props.parts[r.key];for(const [i,p]of parts.entries()){
            if(i>=2){kit.add(p,rectMatrix(r));continue;}
            const geo=kit.own(new THREE.BoxGeometry(...p.s)),mat=kit.own(kit.material('fabric').clone());mat.color.set(kit.colour(p.c));
            // Base fixture materials use instance colours; individual animated curtains
            // use the same recipe without the instance-only shader attributes.
            mat.onBeforeCompile=()=>{};mat.vertexColors=false;mat.customProgramCacheKey=()=>`g23-curtain`;
            const m=new THREE.Mesh(geo,mat);m.position.set(x+p.p[0],o.y+p.p[1],z+p.p[2]);m.scale.x=1-.82*curtainOpen;m.position.x=(i===0?x:x+w)+(i===0?1:-1)*p.s[0]*m.scale.x/2;kit.bind(m,'fabric',{primitive:'curtain',paint:kit.colour(p.c),feature:'curtain'});group.add(m);curtains.push({mesh:m,edge:i===0?x:x+w,side:i===0?1:-1,width:p.s[0]});
          }
        }else if(prop==='backdrop_scrim'){
          const canvas=document.createElement('canvas');canvas.width=t<=1?1024:2048;canvas.height=t<=1?512:1024;const g=canvas.getContext('2d'),w0=canvas.width,h0=canvas.height;
          const grad=g.createLinearGradient(0,0,0,h0);grad.addColorStop(0,kit.colour('fb.indigo'));grad.addColorStop(.6,kit.colour('l.amber'));grad.addColorStop(1,kit.colour('fb.teal'));g.fillStyle=grad;g.fillRect(0,0,w0,h0);
          g.fillStyle=kit.colour('wd.dark');for(let i=0;i<12;i++){const xx=i*w0/12;g.fillRect(xx,h0*.62,w0/13,h0*.15);g.beginPath();g.moveTo(xx,h0*.62);g.lineTo(xx+w0/26,h0*.55);g.lineTo(xx+w0/13,h0*.62);g.fill();}
          for(const xx of [w0*.18,w0*.6,w0*.8]){g.fillRect(xx,h0*.28,6,h0*.38);g.beginPath();g.moveTo(xx,h0*.3);g.lineTo(xx+w0*.12,h0*.42);g.lineTo(xx,h0*.35);g.fill();}
          g.fillStyle=kit.colour('fb.teal');g.fillRect(0,h0*.77,w0,h0*.23);g.fillStyle=kit.colour('l.amber');for(let i=0;i<45;i++)g.fillRect(i*67%w0,h0*.8+i%5*9,20,2);
          const mat=kit.own(new THREE.MeshBasicMaterial({map:kit.texture(canvas),side:THREE.DoubleSide})),geo=kit.own(new THREE.PlaneGeometry(15,7)),m=new THREE.Mesh(geo,mat);m.name='special-harbour-backdrop';m.position.set(x+7.5,o.y+4.2,z+.05);kit.bind(m,'emit',{primitive:'p',feature:'backdrop'});group.add(m);stageLights.push({material:mat,painted:true});
        }else kit.prop(r);
      }
      for(const [z,y]of c.battens){kit.box([11,y,z],[16,.12,.12],'metal','m.black');for(let i=0;i<6;i++){kit.add({t:'c',p:[4.5+i*2.6,y-.18,z],s:[.14,.18,.35],m:'metal',c:'m.black',rx:35});}}
      // All 18 batten faces are a single instanced primitive, independently dimmable.
      const lampGeo=kit.own(new THREE.PlaneGeometry(.28,.28)),lampMat=kit.own(new THREE.MeshBasicMaterial({color:kit.colour(COLOURS[colourIndex]),toneMapped:false,side:THREE.DoubleSide})),lamps=kit.own(new THREE.InstancedMesh(lampGeo,lampMat,18));
      const dummy=new THREE.Object3D();let n=0;for(const [z,y]of c.battens)for(let i=0;i<6;i++){dummy.position.set(4.5+i*2.6,y-.34,z+.13);dummy.rotation.x=-.8;dummy.updateMatrix();lamps.setMatrixAt(n++,dummy.matrix);}lamps.computeBoundingSphere();kit.bind(lamps,'emit',{primitive:'p',feature:'stage-lamp'});group.add(lamps);stageLights.push({material:lampMat});
      for(const p of c.pointsOut.filter(p=>p.act==='perform')){kit.add({t:'c',p:[p.x,1.9,p.z],s:[.025,.025,1.6],m:'metal',c:'m.black'});kit.box([p.x,2.7,p.z],[.2,.06,.06],'metal','m.black');kit.add({t:'p',p:[p.x,1.12,p.z],s:[.35,.35],rx:-90,m:'emit',c:'l.amber'});}
      for(let z=9;z<=24;z+=3){kit.box([.2,4,z],[.22,.3,.22],'emit','l.warm');kit.box([.15,3.8,z],[.12,.4,.25],'metal','m.brass');}
      kit.box([11,.012,9.2],[22,.02,2],'fabric',HALL_READABILITY.carpet);
      // A visible central runner connects the standing strip to the rear aisle.
      kit.box([11,.012,17.6],[1.2,.02,14.8],'fabric',HALL_READABILITY.carpet);
      kit.sign('NHÀ HÁT LỚN',[11,9.3,.18],[9,.45],{},{bg:'w.cream',ink:'wd.lacquer'});
    }else{
      // D3 lobby red doors, brass panel insets, poster boards, cornice/pilasters.
      for(const wall of c.walls){const [id,prop,side,u0,u1,y0,y1]=wall,mid=(u0+u1)/2;
        if(prop==='door_leaf'){
          for(const z of [u0+(u1-u0)/4,u1-(u1-u0)/4]){kit.box([.03,(y0+y1)/2,z],[.12,y1-y0,(u1-u0)/2-.04],'wood','wd.lacquer');kit.box([.1,1.6,z],[.035,.14,.12],'metal','m.brass');}
        }else if(prop==='poster_board'||prop==='info_board'){
          const left=side==='L',p=left?[.16,(y0+y1)/2,mid]:[mid,(y0+y1)/2,.16];
          kit.box(p,left?[.12,y1-y0+.08,u1-u0+.08]:[u1-u0+.08,y1-y0+.08,.12],'metal','m.brass');
          placeLabel(LOBBY_TEXT[prop],left?[.24,p[1],mid]:[mid,p[1],.24],[u1-u0,y1-y0],left?{ry:90}:{},{bg:id.endsWith('2')?'fb.teal':'fb.velvet',ink:'paper'});
        }
      }
      kit.sign('Quầy vé',[4.5,2.55,.05],[1.8,.4],{},{bg:'m.brass',ink:'ink'});
      kit.box([6.5,.012,5.5],[13,.02,1.6],'fabric','fb.phuong');for(const z of [4.71,6.29])kit.box([6.5,.028,z],[13,.02,.025],'metal','m.brass');
      for(let x=1;x<20;x+=3.3)kit.box([x,3.25,.08],[.3,6.5,.2],'matte','f.marble_ochre');
      for(const [,prop,x,z,o]of c.ceiling){const parts=Object.entries(DATA.props.parts).find(([key])=>key.startsWith(prop+'@'))?.[1];for(const p of parts??[])kit.add(p,new THREE.Matrix4().makeTranslation(x,o.y,z));}
      kit.sign('Sảnh Nhà hát',[9,6.1,.18],[6,.5],{},{bg:'w.cream',ink:'wd.lacquer',font:'Baloo 2'});
    }
    kit.build(group);
    if(hall)for(const mesh of group.children)if(mesh.name==='d3:b:emit'||mesh.name==='d3:c:emit')houseLights.push({material:mesh.material});
    const cap=DATA.lights.points['T'+t];
    if(hall){
      // Soft stage pools also read on T0/1, which have no local lights.
      const pools=kit.lightPools(c.pointsOut.filter(p=>p.act==='perform').map(p=>[p.x,1.135,p.z,2.4]),{colour:'l.stage',opacity:.3});
      pools.name='special-stage-pools';group.add(pools);stageLights.push({pool:pools});
      const beamGeo=kit.own(new THREE.CylinderGeometry(.08,1.2,6.8,DATA.budgets.cyl['T'+t],1,true));
      const beamMat=kit.own(new THREE.MeshBasicMaterial({color:kit.colour('l.stage'),transparent:true,opacity:.055,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,toneMapped:false}));
      const beams=kit.own(new THREE.InstancedMesh(beamGeo,beamMat,5));beams.name='special-stage-beams';
      c.pointsOut.filter(p=>p.act==='perform').forEach((p,i)=>beams.setMatrixAt(i,new THREE.Matrix4().makeTranslation(p.x,4.55,p.z)));beams.computeBoundingSphere();kit.bind(beams,'emit',{primitive:'c',feature:'stage-beam'});group.add(beams);stageLights.push({beam:beams});
    }
    const positions=hall?[[11,8,3],[11,5,16],[5,5,20],[17,5,20]]:[[6.5,5.7,5.5],[11,5.7,5.5],[4.5,4,1],[17,5,6]];
    for(let i=0;i<cap;i++){
      const stage=hall&&i===0,light=stage?new THREE.SpotLight(kit.colour('l.stage'),240,18,Math.PI/3,.65,2):new THREE.PointLight(kit.colour('l.warm'),hall?30:1.2,hall?12:7,2);
      light.position.set(...positions[i]);if(stage){light.name='special-stage-key';light.target.position.set(11,1.1,3.7);group.add(light.target);}group.add(light);
      (stage?stageLights:houseLights).push({light,base:stage?240:hall?30:1.2});
    }
    const fade=[];for(const [p,s]of [[[c.W,.15,c.D/2],[.18,.3,c.D]],[[c.W/2,.15,c.D],[c.W,.3,.18]]]){const geo=kit.own(new THREE.BoxGeometry(...s)),mat=kit.own(new THREE.MeshLambertMaterial({color:kit.colour('w.cream'),transparent:true,opacity:.25})),m=new THREE.Mesh(geo,mat);m.position.set(...p);kit.bind(m,'matte',{feature:'cutaway'});group.add(m);fade.push(m);}
    const staticStats=measure(group);
    const lightState=()=>hall?DATA.theatre.hall.showStates[state]:{house:1,stage:1};
    function update(s={}){
      const dt=Number.isFinite(s.dt)?Math.max(0,Math.min(s.dt,10)):0;elapsed+=dt;
      curtainTarget=state==='show'?1:0;curtainOpen+=Math.sign(curtainTarget-curtainOpen)*Math.min(Math.abs(curtainTarget-curtainOpen),dt/2.5);
      for(const c of curtains){c.mesh.scale.x=1-.82*curtainOpen;c.mesh.position.x=c.edge+c.side*c.width*c.mesh.scale.x/2;}
      const p=s.player??{x:11,z:9.2,y:0};for(const {light,offset} of fillLights){light.target.position.set(p.x,(p.y??0)+1,p.z);light.position.set(p.x+offset[0],(p.y??0)+1+offset[1],p.z+offset[2]);}
      const lights=lightState();for(const o of houseLights){if(o.light)o.light.intensity=o.base*lights.house;if(o.material)o.material.color.setScalar(lights.house);}
      for(const o of stageLights){
        if(o.pool){o.pool.material.opacity=.3*lights.stage;o.pool.material.color.set(kit.colour(COLOURS[colourIndex]));}
        if(o.beam){o.beam.material.opacity=.055*lights.stage;o.beam.material.color.set(kit.colour(COLOURS[colourIndex]));}
        if(o.light){o.light.intensity=o.base*lights.stage;o.light.color.set(kit.colour(COLOURS[colourIndex]));}if(o.material){if(o.painted)o.material.color.setScalar(lights.stage);else o.material.color.set(kit.colour(COLOURS[colourIndex])).multiplyScalar(lights.stage);}}
    }
    update();return {cell:c,group,fade,labels:kit.labels,staticStats,update,stats:()=>({...materialPort?kit.stats():{},showState:state,house:lightState().house,stage:lightState().stage,curtain:curtainOpen,battenColour:COLOURS[colourIndex],colourChanges:changes}),dispose(){try{kit.dispose();}finally{group.clear();}}};
    }catch(error){try{kit.dispose();}finally{group.clear();}throw error;}
  }
  const view=createView(DATA,{tier,cell,now,materialPort},build),baseUpdate=view.update;
  view.setShowState=s=>{const value=nameOf(s);if(!Object.hasOwn(DATA.theatre.hall.showStates,value))throw TypeError('invalid_show_state');state=value;view.update({dt:0});};
  view.update=s=>{
    if(Number.isFinite(s?.now))clock=s.now;
    if(state==='show'&&clock-colourChangedAt>=8000){colourChangedAt=clock;colourIndex=(colourIndex+1)%COLOURS.length;changes++;}
    const rig=DATA.theatre.hall.showStates[state];view.hemi.intensity=view.cell?.id==='nhahat_khan_phong'?Math.max(HALL_READABILITY.hemi,DATA.lights.day.hemi[2]*rig.house):.9;view.sun.intensity=view.cell?.id==='nhahat_khan_phong'?.25:1;
    baseUpdate(s);
  };
  view.update({now});return view;
}
