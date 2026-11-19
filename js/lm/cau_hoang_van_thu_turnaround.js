import COPY from '../../content/traffic/hvt_turnaround.json' with { type: 'json' };
import { contentTable, contentText, drawUiText, setUiText } from '../shared/ui_text.js';

import { on } from '../gamehooks.js'; // HVTTURN2: rescue/lamps use the existing frame hook.
import { hvtRescueFrame } from '../hvt_turnaround.js';

const copy = contentTable(COPY, 'content/traffic/hvt_turnaround.json');

// Keep the deck index importable through the server's existing bridge aliases.
export function buildHvtTurnaround(scene, plan, roadMaterial, { THREE, mergeGeometries }) {
  if (!plan) return { triangles: 0, meshes: 0 };
  const groups = new Map(), materials = {
    road: roadMaterial, concrete: new THREE.MeshLambertMaterial({ color: 0xbab6ac }),
    white: new THREE.MeshLambertMaterial({ color: 0xf4edd8, emissive: 0x605a42, emissiveIntensity: .12 }),
    red: new THREE.MeshLambertMaterial({ color: 0xc33a2c, emissive: 0x703019, emissiveIntensity: .1 }),
    steel: new THREE.MeshLambertMaterial({ color: 0x657079 }),
    amber: new THREE.MeshBasicMaterial({ color: 0xffb526 }),
  };
  materials.paint = materials.white;
  const add = (kind, geometry) => { if (!groups.has(kind)) groups.set(kind, []); groups.get(kind).push(geometry.index ? geometry.toNonIndexed() : geometry); };
  const box = (kind, x, y, z, w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); add(kind, g); };
  function strip(kind, corners) {
    const g = new THREE.BufferGeometry(), indices = corners.length===3?[0,2,1]:[0, 2, 1, 0, 3, 2];
    g.setAttribute('position', new THREE.Float32BufferAttribute(indices.flatMap(i => corners[i]), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0,0,1,1,1,0,0,0,0,1,1,1].slice(0,indices.length*2), 2));g.computeVertexNormals();add(kind, g);
  }
  for (let z = plan.north; z < plan.south; z++) {
    const a = plan.section(z), b = plan.section(z + 1);
    strip('road', [[a.gapLeft,a.gapLeftY,z],[a.gapRight,a.gapRightY,z],[b.gapRight,b.gapRightY,z+1],[b.gapLeft,b.gapLeftY,z+1]]);
    box('concrete', (a.gapLeft+a.gapRight)/2, a.y-.45, z+.5, a.gapRight-a.gapLeft, .85, 1.02);
  }
  // A transverse crossing joins both outer pedestrian margins before the barrier.
  const walk = plan.section(plan.crossing);
  for (let x = walk.left + .7; x < walk.right - .7; x += 1.3) {
    const z0=plan.crossing-1.35,z1=plan.crossing+1.35;
    strip('paint',[[x,plan.section(z0).y+.035,z0],[x+.65,plan.section(z0).y+.035,z0],[x+.65,plan.section(z1).y+.035,z1],[x,plan.section(z1).y+.035,z1]]);
  }
  // Self-drawn U-turn guide, wide enough to read from either carriageway.
  const turn = plan.section(plan.turn), cx = (turn.east + turn.west) / 2, radius = 8.6 // HVTTURN2: car minimum radius (2.6/tan(.41)) + 1 m, with body clearance
  ;
  for (let i = 0; i < 32; i++) {
    if (i%4===3) continue; // HVTTURN2: dashed guide through the turn.
    const a = Math.PI*i/32, b = Math.PI*(i+1)/32;
    const p = (angle,r) => {const x=cx+r*Math.cos(angle),z=plan.turn-r*Math.sin(angle);return [x,plan.section(z).y+.04,z];};
    strip('paint',[p(a,radius+.13),p(a,radius-.13),p(b,radius-.13),p(b,radius+.13)]);
  }
  strip('paint',[[cx-radius-1.1,plan.section(plan.turn-.8).y+.05,plan.turn-.8],[cx-radius+1.1,plan.section(plan.turn-.8).y+.05,plan.turn-.8],[cx-radius,plan.section(plan.turn+1.8).y+.05,plan.turn+1.8]]);
  // Dashed 3.2 m pockets guide the single-lane merge before the return curve.
  for (let z = plan.turn + 3; z < -1525; z += 4) {
    const a=plan.section(z),b=plan.section(z+2);
    for (const lane of ['east','west']) for (const side of [-1,1]) {
      const x=a[lane]+side*1.6,q=b[lane]+side*1.6;
      strip('paint',[[x-.07,a.y+.035,z],[x+.07,a.y+.035,z],[q+.07,b.y+.035,z+2],[q-.07,b.y+.035,z+2]]);
    }
  }
  const boundary = plan.section(plan.barrier);
  for (let x = boundary.left; x < boundary.right; x += 1.2) {
    const w=Math.min(1.2,boundary.right-x),color=Math.round((x-boundary.left)/1.2)%2?'white':'red';
    box(color,x+w/2,boundary.y+.75,plan.barrier,w,1.5,.6);
    box('amber',x+w/2,boundary.y+1.65,plan.barrier+.34,.18,.18,.05);
  }
  for (const z of [plan.south, plan.north]) {
    const s=plan.section(z);
    for (const x of [s.gapLeft+.2,s.gapRight-.2]) {
      box('white',x,s.y+.48,z,.42,.96,.4);box('amber',x,s.y+1.1,z,.18,.25,.08);
    }
  }
  // HVTTURN2: two lamps on the parapets, outside all carriageway clearances.
  const lights=[];
  for(const side of ['left','right']){
    const z=plan.turn+4,s=plan.section(z),x=s[side]+(side==='left'?.21:-.21);
    box('steel',x,s.y+2.5,z,.1,5,.1);box('steel',x,s.y+5,z,.65,.14,.4);
    box('amber',x,s.y+4.9,z,.5,.05,.3);
    const light=new THREE.PointLight(0xffe0a2,0,23,2);light.position.set(x,s.y+4.65,z);light.name='hvtturn2_lamp_'+side;scene.add(light);lights.push(light);
  }
  // Closed median ends are the rounded ends of the same visible concrete rail.
  for(const z of [plan.south,plan.north]){const s=plan.section(z),w=s.gapRight-s.gapLeft+.84,x=(s.gapLeft+s.gapRight)/2;box('concrete',x,s.y+.48,z,w,.96,.5);box('steel',x,s.y+1.34,z,w,.08,.1);}
  const tip=plan.section(plan.south);
  for(const x of [tip.gapLeft-.21,tip.gapRight+.21]){box('concrete',x,tip.y+.48,plan.south,.42,.96,.42);box('steel',x,tip.y+1.34,plan.south,.42,.08,.42);}
  // Original chevrons, on the outer parapets and across the far edge of the curve.
  for(const x of [boundary.left+.6,(boundary.left+boundary.right)/2,boundary.right-.6]){
    box('steel',x,boundary.y+2.3,plan.barrier,.08,1.5,.08);box('amber',x,boundary.y+2.55,plan.barrier+.1,1.1,.65,.08);
    for(const sign of [-1,1]){const g=new THREE.BoxGeometry(.1,.42,.02);g.rotateZ(sign*Math.PI/4);g.translate(x,boundary.y+2.55+sign*.14,plan.barrier+.16);add('steel',g);}
  }
  const advance=document.createElement('canvas');advance.width=768;advance.height=256;
  const ac=advance.getContext('2d');ac.fillStyle='#183c4b';ac.fillRect(0,0,768,256);ac.fillStyle='#f7eed4';ac.textAlign='center';ac.textBaseline='middle';
  ac.font='700 62px "Be Vietnam Pro", sans-serif';drawUiText(ac,contentText(copy,'advance','vi'),384,82,730);
  ac.font='700 42px "Be Vietnam Pro", sans-serif';drawUiText(ac,contentText(copy,'advance','en'),384,175,730);
  const advanceTex=new THREE.CanvasTexture(advance);advanceTex.colorSpace=THREE.SRGBColorSpace;
  const advanceMat=new THREE.MeshLambertMaterial({map:advanceTex,emissiveMap:advanceTex,emissive:0xffffff,emissiveIntensity:.15,side:THREE.DoubleSide});
  const advanceSign=new THREE.Mesh(new THREE.PlaneGeometry(3.6,1.2),advanceMat),az=plan.south+80,as=plan.section(az);
  advanceSign.name='hvtturn2_advance_sign';advanceSign.position.set(as.right-.1,as.y+3,az);scene.add(advanceSign);box('steel',as.right-.1,as.y+1.8,az,.1,3.6,.1);
  on('frame',(_dt,_time,ctx)=>{
    if(ctx.scene!==scene)return;
    const h=ctx.dayNight?.hours??12,night=h<6||h>=18;
    for(const light of lights)light.intensity=night?28:0;
    if(hvtRescueFrame(ctx.world?.decks?.hvtEnd,ctx)){
      // Use the existing rescue/status surface, with audited content text.
      const notice=document.getElementById('toast');
      if(notice){setUiText(notice,contentText(copy,'rescue',document.documentElement.lang==='en'?'en':'vi'));notice.setAttribute('role','status');notice.classList.remove('hidden');setTimeout(()=>notice.classList.add('hidden'),3200);}
    }
  });
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#183c4b';ctx.fillRect(0,0,1024,512);
  ctx.strokeStyle='#f7eed4';ctx.lineWidth=15;ctx.strokeRect(12,12,1000,488);ctx.fillStyle='#f7eed4';ctx.textAlign='center';ctx.textBaseline='middle';
  for (const [key,lang,y,size] of [['works','vi',100,57],['works','en',171,40],['turn','vi',310,80],['turn','en',402,52]]) {
    ctx.font='700 '+size+'px "Be Vietnam Pro", sans-serif';drawUiText(ctx,contentText(copy,key,lang),512,y,950);
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const signMat=new THREE.MeshLambertMaterial({map:texture,emissiveMap:texture,emissive:0xffffff,emissiveIntensity:.3,side:THREE.DoubleSide});
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(6,3),signMat);
  sign.name='hvt1_turnaround_sign';sign.position.set((boundary.left+boundary.right)/2,boundary.y+3.4,plan.barrier+.38);scene.add(sign);
  for (const x of [sign.position.x-2,sign.position.x+2]) box('steel',x,boundary.y+2.2,plan.barrier,.12,4.4,.12);
  let triangles=4,meshes=2;
  for (const [kind,geometries] of groups) {
    const merged=mergeGeometries(geometries);for(const g of geometries)g.dispose();
    const mesh=new THREE.Mesh(merged,materials[kind]);mesh.name='hvt1_turnaround_'+kind;mesh.castShadow=!['road','white','paint'].includes(kind);mesh.receiveShadow=true;scene.add(mesh);
    triangles+=merged.attributes.position.count/3;meshes++;
  }
  return {triangles,meshes,opening:[plan.north,plan.south],boundary:plan.barrier,crossing:plan.crossing};
}
