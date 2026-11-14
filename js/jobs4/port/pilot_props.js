import numberCopy from '../../../content/v2/ui/nametags.json' with { type: 'json' };
import { contentTable, contentText, uiFormat, drawUiText } from '../../../js/shared/ui_text.js';
const NUMBER_COPY = contentTable(numberCopy, 'content/v2/ui/nametags.json');
// Original procedural D5 vessels. Model coordinates: +Z bow, +X port, +Y up.
// The training task uses +X starboard; this view converts x/yaw at its boundary.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPortProps } from './props.js';
import { PORT_DESIGN } from '../../shared/v2/jobs/port/design.js';
import { freezeData } from '../../shared/v2/econ.js';

export const PORT_CONSUMER_MATERIAL_VERSION = 1;
export const createPilotProps = Object.freeze(({task,profile='T1',design=PORT_DESIGN,materialFactory,materialPort,canvasFactory}={}) => {
  if(!task?.vessel||!design.budgets.classes.profiles.includes(profile)) throw TypeError('invalid_pilot_props');
  const thenable=value=>value!=null&&typeof value.then==='function';
  if(materialPort!=null&&(thenable(materialPort)||materialPort.version!==1||typeof materialPort.bind!=='function'||typeof materialPort.dispose!=='function'))throw TypeError('invalid_material_port');
  if(materialPort!=null&&materialFactory!=null)throw TypeError('exclusive_material_ports');
  if(materialPort!=null&&'profile'in materialPort&&materialPort.profile!==profile)throw TypeError('material_port_profile');
  const routes=new WeakMap(),commonPort=materialPort==null?undefined:{version:1,dispose:materialPort.dispose,bind(mesh,descriptor){
    const binding=materialPort.bind(mesh,descriptor);routes.set(mesh,{name:descriptor.id,binding});return binding;
  }};
  const root=new THREE.Group(); root.name='port-pilot-scene';
  const geometries=new Set(),materials=new Set(),textures=new Set(), perProp=[];
  let disposed=false;
  let common;
  const drop=g=>{geometries.delete(g);g.dispose();};
  const dispose=()=>{
    if(disposed)return;disposed=true;
    const errors=[],attempt=fn=>{try{fn();}catch(error){errors.push(error);}};
    attempt(()=>root.removeFromParent());attempt(()=>root.clear());attempt(()=>common?.dispose());
    for(const g of geometries)attempt(()=>g.dispose());for(const t of textures)attempt(()=>t.dispose());for(const m of materials)attempt(()=>m.dispose());
    geometries.clear();materials.clear();textures.clear();
    if(errors.length)throw new AggregateError(errors,'pilot_dispose_cleanup');
  };
  try{
  const low=profile==='T0', fine=['T3','T2'].includes(profile), count={calls:0,tris:0,texMiB:0,particles:0,lights:0};
  const colour=id=>design.props.colours[id] ?? ({'wd.light':'#B89466','s.bamboo':'#B89466','fb.cream':'#E6E4DE','fb.sun':'#E8B13A'}[id] ?? id);
  const paint=(geometry,col)=>{
    geometries.add(geometry);
    const c=new THREE.Color(colour(col)), arr=[];
    for(let i=0;i<geometry.attributes.position.count;i++) arr.push(c.r,c.g,c.b);
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(arr,3)); return geometry;
  };
  const box=(w,h,l,x,y,z,col)=>{
    const g=new THREE.BoxGeometry(w,h,l); g.translate(x,y,z); return paint(g,col);
  };
  const cylinder=(r1,r2,h,x,y,z,col,segments=low?4:fine?12:6)=>{
    const g=new THREE.CylinderGeometry(r1,r2,h,segments,1); g.translate(x,y,z); return paint(g,col);
  };
  function material(id,emissive=false,map=null) {
    const token=design.materials[id];
    const offered=materialFactory?.({id,profile,token,vertexColors:true,map,emissive});
    if(materialFactory&&!offered?.material?.isMaterial) throw TypeError('invalid_material_factory');
    const m=offered?.material ?? (emissive ? new THREE.MeshBasicMaterial({vertexColors:true,map,transparent:Boolean(map),side:THREE.DoubleSide})
      : new THREE.MeshStandardMaterial({vertexColors:true,roughness:(token.roughness[0]+token.roughness[1])/2,metalness:token.metalness,map}));
    if(!offered||offered.owned===true) materials.add(m);
    return m;
  }
  function mesh(parts,mat,parent,name) {
    if(!parts.length) return null;
    const g=mergeGeometries(parts); if(g)geometries.add(g);for(const p of parts)drop(p);
    if(!g) throw Error('pilot_geometry_merge');
    geometries.add(g);
    const m=new THREE.Mesh(g,mat); m.name=name; parent.add(m);
    const tris=g.index ? g.index.count/3 : g.attributes.position.count/3;
    count.calls++; count.tris+=tris; return m;
  }
  // All painted surfaces share a material; vertex colours retain D5 liveries.
  const paintMat=material('metal.steel_painted'), lampMat=low?paintMat:material('metal.steel_painted',true);
  function hull(d,cols,kind) {
    const {LOA:L,beam:B,draft:D,freeboard:F}=d;
    // A fuller coastal bow, finer cargo entrance and boxier feeder shoulders.
    // All silhouettes retain the authored LOA/beam/draft and the same topology.
    const [transom,shoulder,neck]=kind==='cargo_ship_60'?[.9,.28,.44]:kind==='cargo_ship_98'?[.86,.16,.4]:kind==='feeder_120'?[1,.34,.46]:[1,.25,.44];
    const outline=[[-B/2*transom,-L/2],[B/2*transom,-L/2],[B/2,L*shoulder],[B/4,L*neck],[0,L/2],[-B/4,L*neck],[-B/2,L*shoulder]];
    const positions=[],colours=[];
    const triangle=(a,b,c,ink)=>{const color=new THREE.Color(colour(ink));for(const p of [a,b,c]){positions.push(...p);colours.push(color.r,color.g,color.b);}};
    // Wound both tops and sides; normals generated after conversion to indexed mesh.
    for(let i=0;i<outline.length;i++) {
      const a=outline[i],b=outline[(i+1)%outline.length];
      const A=[a[0],F,a[1]], C=[b[0],F,b[1]], A0=[a[0]*.7,-D,a[1]*.9],C0=[b[0]*.7,-D,b[1]*.9];
      triangle(A,[0,F,0],C,cols.deck); triangle(A0,C0,[0,-D,0],cols.bootTop);
      const W=[a[0],F/6,a[1]],V=[b[0],F/6,b[1]];
      triangle(A,V,W,cols.hull);triangle(A,C,V,cols.hull);
      triangle(W,C0,A0,cols.bootTop);triangle(W,V,C0,cols.bootTop);
    }
    const g=new THREE.BufferGeometry();geometries.add(g);g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));g.computeVertexNormals();
    // match primitive geometries' indexed attribute layout for merging
    g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(positions.length/3*2),2));
    g.setIndex(Array.from({length:positions.length/3},(_,i)=>i)); return g;
  }
  function shipModel(kind) {
    const row=design.props.props[kind], d={...row.dims}, isPilot=kind==='pilot_boat', isTug=kind==='tug_24';
    d.freeboard ??= d.draft/2;
    const group=new THREE.Group();group.name=kind;
    group.userData.dimensions={...row.dims};group.userData.bowEyes=false;group.userData.blankBoards=true;
    const cols=isPilot ? {hull:'port.hull_navy',bootTop:'port.pilot_orange',deck:'port.pilot_orange',house:'port.super_white'}
      : isTug ? {hull:'port.hull_red',bootTop:'port.fender_black',deck:'port.deck_green',house:'port.super_white'} : row.colours;
    const parts=[hull(d,cols,kind)], lights=[];
    const hs=isPilot?row.dims.wheelhouse:isTug?[d.LOA/3,d.beam*.65,d.draft*1.5]:row.dims.superstructure;
    const [houseL,houseB,houseH]=hs, z=-d.LOA/2+houseL/2+(isPilot?d.LOA/2:0), y=d.freeboard+houseH/2;
    parts.push(box(houseB,houseH,houseL,0,y,z,cols.house),box(houseB*1.02,houseH/6,houseL*1.02,0,y+houseH/4,z,'port.hull_navy'));
    // Blank name/IMO/draft plates; no logos, names or eye motifs.
    parts.push(box(d.beam/3,d.freeboard/6,.04,0,d.freeboard/2,-d.LOA/2-.02,'port.super_white'));
    if(isPilot) {
      parts.push(box(d.beam*1.02,.35,d.LOA*.65,0,d.freeboard-.2,-d.LOA*.12,'port.fender_black'));
      const mast=row.dims.mastM;
      parts.push(box(.08,mast,.08,0,d.freeboard+mast/2,z,'port.super_white'));
      // H flag: original white/red halves, no lettering.
      parts.push(box(.4,.5,.03,.2,d.freeboard+mast-.4,z,'port.super_white'),box(.4,.5,.03,.6,d.freeboard+mast-.4,z,'port.buoy_red'));
      lights.push(box(.16,.16,.16,0,d.freeboard+mast,z,'port.super_white'),box(.16,.16,.16,0,d.freeboard+mast-.5,z,'port.buoy_red'));
    } else if(isTug) {
      parts.push(box(3,d.freeboard,1.2,0,d.freeboard/2,d.LOA/2-.5,'port.fender_black'));
      if(!low) for(const x of [-1,1]) parts.push(box(.6,1.2,d.LOA*.6,x*d.beam/2,d.freeboard/2,0,'port.fender_black'));
      parts.push(box(.08,houseH/2,.08,0,d.freeboard+houseH*1.25,z,'port.super_white'));
      lights.push(box(.16,.16,.16,0,d.freeboard+houseH*1.5,z,'port.super_white'));
    } else {
      for(let i=0;i<(row.hatches??0);i++) parts.push(box(d.beam*.7,.3,d.LOA/(row.hatches+2),0,d.freeboard+.15,-d.LOA*.1+i*d.LOA/(row.hatches+2),'port.deck_green'));
      parts.push(box(houseB/3,houseH/3,houseL/3,0,d.freeboard+houseH+houseH/6,z,cols.funnelBand));
      // Wheelhouse wings; deckhouse includes the bridge camera's simple console.
      if(!low) {
        parts.push(box(d.beam,.3,houseL/3,0,d.freeboard+houseH*.75,z+houseL/3,cols.house));
        parts.push(box(houseB*.7,.6,.5,0,d.freeboard+houseH*.8,z+houseL*.3,'port.deck_green'));
      }
      if(kind==='cargo_ship_98'&&!low) for(const t of [-1,1]) {
        parts.push(cylinder(.5,.6,3,t*d.beam/3,d.freeboard+1.5,d.LOA*.1,'port.super_white'));
        parts.push(box(.5,.5,18,t*d.beam/3,d.freeboard+3,d.LOA*.1+9,'port.super_white'));
      }
      for(const mz of [-d.LOA/3,d.LOA/4]) lights.push(box(.25,.25,.25,0,d.freeboard+houseH,mz,'port.super_white'));
    }
    // Sidelights: +X is port, red; -X starboard, green. Stern white.
    lights.push(box(.2,.2,.2,d.beam/2,d.freeboard+1,z,'port.buoy_red'),box(.2,.2,.2,-d.beam/2,d.freeboard+1,z,'port.buoy_green'),
      box(.2,.2,.2,0,d.freeboard+1,-d.LOA/2,'port.super_white'));
    const start=count.tris;
    mesh(low?parts.concat(lights):parts,paintMat,group,'steel-and-blank-boards');
    if(!low) mesh(lights,lampMat,group,'nautical-lights');
    if(!low&&!isPilot&&!isTug) {
      const g=paint(new THREE.TorusGeometry(.35,.04,4,12),'port.hull_black');
      const wheel=mesh([g],paintMat,group,'bridge-wheel');wheel.position.set(0,d.freeboard+houseH*.8,z+houseL*.3);
      const handle=mesh([box(.1,.5,.1,0,.25,0,'port.fender_black')],paintMat,group,'bridge-telegraph');handle.position.set(.8,d.freeboard+houseH*.8,z+houseL*.3);
    }
    const tris=count.tris-start;
    if(tris>row.tris[profile]) throw Error('ship_prop_budget:'+kind);
    perProp.push({kind,tris,ceiling:row.tris[profile]});
    root.add(group);return group;
  }
  const ship=shipModel(task.vessel.kind),pilotBoat=shipModel('pilot_boat'),tug=shipModel('tug_24');
  const sharedAllowance={...design.budgets.classes.outdoor};
  const cap=Object.fromEntries(Object.entries(sharedAllowance).map(([k,v])=>[k,v[profile]]));
  // Reserve the complete own scene before handing the remaining share to common props.
  // No factory receives a second, independent whole-scene budget.
  common=createPortProps({profile,design,materialFactory,materialPort:commonPort,canvasFactory,
    remainingBudget:{calls:cap.calls-count.calls-(low?4:5),tris:cap.tris-count.tris-design.props.props.pilot_ladder.tris[profile]-task.buoys.length*design.props.props.buoy_port.tris[profile],texMiB:cap.texMiB,particles:0,lights:0}});
  root.add(common.root);
  const quay=common.quay({lengthM:task.berth.quayLengthM,withFenders:false});
  quay.rotation.y=-Math.PI/2;quay.position.set(-task.berth.planeX-design.tuning.props.quayWidthM/2,0,task.berth.position.z);
  if(quay.userData.cut) throw Error('pilot_quay_budget');
  const bollardSegments=low?4:fine?12:6;
  const bollardCount=low?1:Math.ceil(task.berth.quayLengthM/30);
  const bollardTris=bollardCount*4*bollardSegments;
  const fenderTris=4*design.tuning.props.fenderSegments[profile];
  const fenderCount=Math.min(Math.ceil(task.berth.quayLengthM/12),Math.floor((design.props.props.quay.tris[profile]-24-bollardTris)/fenderTris));
  const fenders=common.fenders({positions:Array.from({length:fenderCount},(_,i)=>[-task.berth.planeX,-.7,task.berth.minZ+(i+.5)*task.berth.quayLengthM/fenderCount])});
  if(fenders.userData.cut) throw Error('pilot_fender_budget');
  perProp.push({kind:'quay',tris:24+bollardTris+fenderCount*fenderTris,ceiling:design.props.props.quay.tris[profile]});
  if(task.vessel.kind==='feeder_120') {
    const d=design.props.iso.c40, instances=[];
    // T1/T0 remove the second tier before any scene/prop ceiling can be exceeded.
    for(let layer=0;layer<(fine?2:1);layer++) for(let bay=0;bay<6;bay++) for(let row=0;row<6;row++)
      instances.push({position:[(row-2.5)*d.W,task.vessel.freeboardM+layer*d.H,(bay-2.5)*d.L+task.vessel.lengthM/12]});
    const boxes=common.container({size:'c40',instances});ship.add(boxes);
    const own=perProp.find(p=>p.kind==='feeder_120');own.tris+=instances.length*12;
    if(own.tris>own.ceiling||boxes.userData.cut) throw Error('pilot_deckload_budget');
  }
  const buoyGroup=new THREE.Group();buoyGroup.name='iala-a-buoys';root.add(buoyGroup);
  const bodies=[],lamps=[], labelPositions=[];
  for(let i=0;i<bollardCount;i++) bodies.push(cylinder(.25,.25,.7,-task.berth.planeX-1,.35,task.berth.minZ+(i+.5)*task.berth.quayLengthM/bollardCount,'port.hazard_black',bollardSegments));
  const source=[...task.buoys,{id:'cardinal_n',number:null,side:'north',position:{x:task.channel.leftX-task.berth.radiusM,z:task.channel.route.at(-1).z},radiusM:design.props.props.buoy_cardinal_n.dims.bodyDia/2}];
  for(const b of source) {
    const start=bodies.reduce((n,g)=>n+(g.index?.count??g.attributes.position.count)/3,0), x=-b.position.x,z=b.position.z, r=b.radiusM;
    const red=b.side==='port', north=b.side==='north', ink=north?'port.buoy_yellow':red?'port.buoy_red':'port.buoy_green';
    bodies.push(cylinder(r,r,1,x,.5,z,ink));
    if(north) {
      bodies.push(cylinder(0,.25,.5,x,2.6,z,'port.fender_black'),cylinder(0,.25,.5,x,3.15,z,'port.fender_black'));
    } else bodies.push(cylinder(red?.25:0,.25,.5,x,2.55,z,ink));
    const top=north?3.4:2.8;
    const lamp=box(.3,.3,.3,x,top,z,north?'port.super_white':ink);
    // At T0 a two-triangle lens replaces a box, keeping every buoy under 40 tris.
    if(low) {drop(lamp); const lens=new THREE.PlaneGeometry(.2,.2);lens.translate(x,top,z);bodies.push(paint(lens,north?'port.super_white':ink));}
    else lamps.push(lamp);
    labelPositions.push({x,y:top+.4,z,number:b.number,side:b.side});
    const total=bodies.reduce((n,g)=>n+(g.index?.count??g.attributes.position.count)/3,0)-start+(low?0:12)+2;
    const kind=north?'buoy_cardinal_n':red?'buoy_port':'buoy_stbd';
    if(total>design.props.props[kind].tris[profile]) throw Error('buoy_prop_budget');
    perProp.push({kind,tris:total,ceiling:design.props.props[kind].tris[profile]});
  }
  mesh(bodies,paintMat,buoyGroup,'iala-colours-and-topmarks');
  if(!low) mesh(lamps,lampMat,buoyGroup,'buoy-flash-lenses');
  // Reuse the single two-triangle label batch, including at T0. Original IALA
  // symbols have a white keyline, dark outline, number and a dusk light lens.
  // Physical bodies, collisions and channel distances retain their metre sizes.
  const canvas=canvasFactory?.() ?? globalThis.document?.createElement?.('canvas'), ctx=canvas?.getContext?.('2d');
  let marks,lit=false;
  if(ctx) {
    const size=design.tuning.props.atlasSizePx,cell=size/4;canvas.width=size*2;canvas.height=size;ctx.clearRect(0,0,canvas.width,canvas.height);
    const labels=[];
    for(let light=0;light<2;light++)labelPositions.forEach((p,i)=>{
      const index=i+light*labelPositions.length;ctx.save();ctx.translate(index%8*cell,Math.floor(index/8)*cell);ctx.scale(cell/32,cell/32);
      // Screen marks need stronger chroma than the metre-sized painted bodies.
      const north=p.side==='north',red=p.side==='port',ink=north?colour('port.buoy_yellow'):red?'#F0443C':'#20C878';
      if(light){
        // Bake a ~2x topmark halo into this cell: no extra quad/material/pass.
        // Clip this cell so filtering cannot leak into adjacent labels.
        ctx.save();ctx.beginPath();ctx.rect(0,0,32,32);ctx.clip();ctx.globalCompositeOperation='lighter';
        const glow=ctx.createRadialGradient(16,11,0,16,11,11),glowInk=north?'#FFFFFF':ink;
        glow.addColorStop(0,'#FFFFFF');glow.addColorStop(.25,glowInk+'EE');glow.addColorStop(.6,glowInk+'88');glow.addColorStop(1,glowInk+'00');
        ctx.fillStyle=glow;ctx.fillRect(4,0,24,22);ctx.restore();
      }
      ctx.lineJoin='round';ctx.beginPath();ctx.rect(6,14,20,16);
      if(north){for(const y of [2,8]){ctx.moveTo(16,y);ctx.lineTo(21,y+5);ctx.lineTo(11,y+5);ctx.closePath();}}
      else if(red)ctx.rect(11,4,10,7);
      else{ctx.moveTo(16,3);ctx.lineTo(22,11);ctx.lineTo(10,11);ctx.closePath();}
      ctx.strokeStyle='#FFFFFF';ctx.lineWidth=4;ctx.stroke();ctx.strokeStyle='#10252F';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle=ink;ctx.fill();
      if(north){ctx.fillStyle='#10252F';ctx.fillRect(7,15,18,6);ctx.beginPath();for(const y of [2,8]){ctx.moveTo(16,y);ctx.lineTo(21,y+5);ctx.lineTo(11,y+5);ctx.closePath();}ctx.fill();}
      if(light){ctx.beginPath();ctx.arc(16,5,2,0,Math.PI*2);ctx.fillStyle='#FFFFFF';ctx.fill();}
      ctx.font='700 13px "Saira Condensed", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=3;ctx.strokeStyle='#10252F';if(p.number===null)ctx.strokeText('N',16,23);else if(Number.isSafeInteger(p.number)&&p.number>=0)drawUiText(ctx,uiFormat(contentText(NUMBER_COPY,'disc'),{d:p.number}),16,23,undefined,{stroke:true});ctx.fillStyle='#FFFFFF';if(p.number===null)ctx.fillText('N',16,23);else if(Number.isSafeInteger(p.number)&&p.number>=0)drawUiText(ctx,uiFormat(contentText(NUMBER_COPY,'disc'),{d:p.number}),16,23);ctx.restore();
    });
    for(const p of labelPositions){const g=new THREE.PlaneGeometry(1.2,1.8);g.translate(p.x,p.y+.9,p.z);labels.push(paint(g,'port.super_white'));}
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;textures.add(texture);
    count.texMiB+=canvas.width*canvas.height*4*4/3/1048576;
    marks=mesh(labels,material('metal.steel_painted',true,texture),buoyGroup,'game-buoy-digits');
    if(materials.has(marks.material))marks.material.forceSinglePass=true;
    marks.userData.minScreenHeightPx=36;
  }
  const right=new THREE.Vector3(),up=new THREE.Vector3(),centre=new THREE.Vector3(),viewPoint=new THREE.Vector3();
  const updateView=({camera,height,touch=globalThis.navigator?.maxTouchPoints>0||globalThis.matchMedia?.('(pointer:coarse)')?.matches}={})=>{
    if(disposed||!marks||!camera?.isPerspectiveCamera||!(height>0))return;
    camera.updateMatrixWorld();root.updateWorldMatrix(true,false);
    const inverse=new THREE.Matrix4().copy(root.matrixWorld).invert(),pos=marks.geometry.attributes.position,uv=marks.geometry.attributes.uv;
    right.setFromMatrixColumn(camera.matrixWorld,0);up.setFromMatrixColumn(camera.matrixWorld,1);
    const minHeight=touch?45:36;marks.userData.minScreenHeightPx=minHeight;
    labelPositions.forEach((p,i)=>{
      centre.set(p.x,p.y,p.z).applyMatrix4(root.matrixWorld);viewPoint.copy(centre).applyMatrix4(camera.matrixWorldInverse);
      const h=Math.max(1.8,minHeight*2*Math.tan(camera.fov*Math.PI/360)*Math.max(camera.near,-viewPoint.z)/camera.zoom/height),w=h*2/3;
      const cell=i+(lit?labelPositions.length:0),col=cell%8,row=Math.floor(cell/8);
      for(let k=0;k<4;k++){
        const sx=k%2,sy=k<2?1:0;
        viewPoint.copy(centre).addScaledVector(right,(sx-.5)*w).addScaledVector(up,sy*h).applyMatrix4(inverse);
        pos.setXYZ(i*4+k,viewPoint.x,viewPoint.y,viewPoint.z);uv.setXY(i*4+k,(col+sx)/8,1-(row+1-sy)/4);
      }
    });
    pos.needsUpdate=true;uv.needsUpdate=true;marks.geometry.computeBoundingSphere();
  };
  const ladder=new THREE.Group();ladder.name='pilot_ladder';root.add(ladder);
  ladder.rotation.y=Math.PI/2; // rungs run along the hull, rather than into its side
  const ld=design.props.props.pilot_ladder.dims, parts=[];
  const rungs=Math.min(Math.floor(task.vessel.freeboardM/ld.pitchM),Math.floor(design.props.props.pilot_ladder.tris[profile]/12));
  for(let i=0;i<rungs;i++) parts.push(box((i+1)%ld.spreaderEvery===0?ld.spreaderW:ld.stepW,ld.stepT,ld.stepD,0,.5+i*ld.pitchM,0,'wd.light'));
  const rungMesh=mesh(parts,paintMat,ladder,'ladder-rungs');
  // Rope lines are part of this mesh budget at higher profiles; T0 drops them.
  if(!low&&rungs*12+24<=design.props.props.pilot_ladder.tris[profile]) {
    // Merge ropes into the same draw as the rungs, not additional rope objects.
    const old=rungMesh.geometry;
    const rope=[box(ld.ropeDia,task.vessel.freeboardM,ld.ropeDia,-ld.stepW/2,task.vessel.freeboardM/2,0,'s.bamboo'),box(ld.ropeDia,task.vessel.freeboardM,ld.ropeDia,ld.stepW/2,task.vessel.freeboardM/2,0,'s.bamboo')];
    const merged=mergeGeometries([old,...rope]);geometries.add(merged);drop(old);rope.forEach(drop);rungMesh.geometry=merged;count.tris+=24;
  }
  perProp.push({kind:'pilot_ladder',tris:rungMesh.geometry.index.count/3,ceiling:design.props.props.pilot_ladder.tris[profile]});
  const water=new THREE.Group();root.add(water);water.name='stage-local-water';
  mesh([box(task.channel.widthM*2,.04,task.channel.route.at(-1).z+task.vessel.lengthM*3,-task.vessel.start.x,-.07,task.channel.route.at(-1).z/2,'port.hull_navy')],paintMat,water,'training-water');
  let predicted;
  if(!low&&task.prediction) {
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(task.physics.design.predictionS*12),3));
    geometries.add(g);const m=new THREE.LineBasicMaterial({color:design.props.colours['port.buoy_green'],transparent:true,opacity:.85,depthTest:true});materials.add(m);
    predicted=new THREE.LineSegments(g,m);predicted.name='predicted-beam-60s';root.add(predicted);count.calls++;
  }
  const update=(state,{reducedMotion=false}={})=>{
    if(disposed||!state?.ship) return;
    ship.position.set(-state.ship.x,0,state.ship.z);ship.rotation.y=-state.ship.yawRad;
    const wheel=ship.getObjectByName('bridge-wheel'),handle=ship.getObjectByName('bridge-telegraph');
    if(wheel)wheel.rotation.z=-state.ship.commandRudderDeg*Math.PI/180;
    if(handle)handle.rotation.x=(state.ship.telegraph-1)*task.physics.design.rudderLimitDeg*Math.PI/180;
    const alongside=state.phase==='pilot_boat'||state.phase==='ladder';
    pilotBoat.visible=alongside;ladder.visible=alongside;
    tug.visible=task.role==='tau_keo'||['tug','berth','complete'].includes(state.phase);
    pilotBoat.position.set(-state.ship.x-task.vessel.beamM/2-design.props.props.pilot_boat.dims.beam/2-.6,
      reducedMotion?0:Math.cos((state.atMs-task.ladder.rideMs)/1000/swellSeconds()*Math.PI*2)*.25,state.ship.z-design.props.props.pilot_boat.dims.LOA/2);
    ladder.position.set(-state.ship.x-task.vessel.beamM/2-.05,0,state.ship.z);
    if(state.tug&&task.role==='tau_keo') {tug.position.set(-state.tug.x,0,state.tug.z);tug.rotation.y=-state.tug.yawRad;}
    else {tug.position.set(-state.ship.x-task.vessel.beamM/2-design.props.props.tug_24.dims.LOA/2,0,state.ship.z);tug.rotation.y=-Math.PI/2;}
    const flash=task.gameHour>=17||task.gameHour<6;
    lit=flash&&(reducedMotion||state.atMs%4000<2000);
    buoyGroup.getObjectByName('buoy-flash-lenses')?.scale.setScalar(reducedMotion||!flash||state.atMs%4000<2000?1:0);
    if(predicted) {
      predicted.visible=['channel','tug','berth'].includes(state.phase);
      const pos=predicted.geometry.attributes.position;let index=0,near=false,out=false;
      // An estimate only: current velocity/yaw rate, same metre/radian convention.
      // Both beam edges are shown; T0 deliberately uses the DOM strip instead.
      for(const side of [-1,1])for(let t=0;t<task.physics.design.predictionS;t++)for(const dt of [0,1]) {
        const time=t+dt,a=state.ship.yawRad+state.ship.yawRateRadS*time;
        const x=state.ship.x+state.ship.vx*time+side*task.vessel.beamM/2*Math.cos(a),z=state.ship.z+state.ship.vz*time-side*task.vessel.beamM/2*Math.sin(a);
        const clearance=Math.min(x-task.channel.leftX,task.channel.rightX-x);
        near ||= clearance<design.tuning.beats.hoa_tieu.buoy.bands.perfect.min.clearanceM;out ||= clearance<0;
        pos.setXYZ(index++,-x,.08,z);
      }
      pos.needsUpdate=true;predicted.geometry.computeBoundingSphere();
      predicted.material.color.set(out?'#C2302A':near?'#E8B13A':'#2F7A48');
    }
  };
  function swellSeconds(){return task.ladder.periodMs/1000;}
  const stats=()=>{
    const c=common.stats(),unsupported=new Set();let surfaces=0;
    root.traverse(mesh=>{if(!mesh.isMesh&&!mesh.isLine&&!mesh.isPoints)return;const binding=routes.get(mesh);if(binding?.binding.route==='converted')return;
      unsupported.add(binding?.name??(mesh.name||mesh.parent?.name||mesh.type));if(!binding)surfaces++;});
    const materialCoverage={version:PORT_CONSUMER_MATERIAL_VERSION,bindings:c.bindings??0,converted:c.routes?.converted??0,
      local:{bindings:c.routes?.local??0,surfaces,routes:[...unsupported]},unsupported:[...unsupported]};
    return freezeData({profile,...Object.fromEntries(Object.keys(count).map(k=>[k,count[k]+c[k]])),perProp:structuredClone(perProp),disposed,materialCoverage});
  };
  const budget=stats();for(const k of Object.keys(count)) if(budget[k]>cap[k]) throw Error('pilot_scene_budget:'+k);
  return Object.freeze({root,ship,pilotBoat,tug,ladder,update:Object.freeze(update),updateView:Object.freeze(updateView),stats:Object.freeze(stats),dispose:Object.freeze(dispose)});
  }catch(error){try{dispose();}catch(cleanup){throw new AggregateError([error,cleanup],'pilot_build_cleanup');}throw error;}
});
