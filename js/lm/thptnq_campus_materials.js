// Original, deterministic artwork. Owner photographs are reference evidence only.
import {paintDetailAtlas} from './thptnq_detail.js';
import { HI } from './kit.js';
// NQROOMS2: use the same deterministic layout choice as the enterable cells.
import ENTRIES from '../../content/nq/entries.json' with {type:'json'};
import {roomVariation} from '../nq/rooms/variation.js';
import {uv,clip} from './thptnq_geometry.js'; // NQROOMS3: room coordinates, shared across apertures.
export const CAMPUS_COLOURS = Object.freeze({
  ochre: '#f3d9a4', cream: '#d8ccb2', trim: '#f3eee0', green: '#386b70',
  curb: '#dfb044', tread: '#722e29', drum: '#af2833', wood: '#38251d',
  board: '#24543b', soil: '#55633b', iron: '#283b35', white: '#ffffff',
  fascia: '#b66a4d', soffit: '#847d6a',
  // Median of the three unoccluded N124 upper-wall patches, not its dark
  // window recesses. Keep yellow in the shaded arcade instead of grey cream.
  shadedOchre: '#d1b989',
});
// The old street/sign texels occupy v>=2/3 and receive exactly zero added light.
// Standard emissiveMap + facadeMats survive worker and IndexedDB hydration.
// The existing city day/night system controls intensity; no campus callback.
export function lightCampusAtlas(m, W, THREE) {
  const cv=document.createElement('canvas');cv.width=W;cv.height=3*W;
  const g=cv.getContext('2d');paintCampusAtlas(g,W);
  // A separate night island lights the timber openings on both floors. Using
  // the green diffuse slats here absorbed almost all of the warm night fill.
  g.fillStyle='#ffe1a4';g.fillRect(.03*W,2.065*W,.37*W,.72*W);
  g.fillStyle='#b89b63';
  for(let i=1;i<6;i++)g.fillRect((.03+.37*i/6)*W,2.065*W,.006*W,.72*W);
  g.fillStyle='#000000';g.fillRect(0,0,W,W);
  // The gate shares the sign draw call, but never the warm window emission.
  // Mask the complete islands, including mip gutters, AFTER the night fill.
  for(const c of Object.values(GATE_CELLS))g.fillRect((c[0]-.004)*W,(c[1]-.004)*W,(c[2]+.008)*W,(c[3]+.008)*W);
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;
  m.emissiveMap=t;m.emissive.setRGB(.28,.266,.24);m.emissiveIntensity=0;
  return m;
}
const names = Object.keys(CAMPUS_COLOURS);
export function campusColourUV(name) {
  const i = names.indexOf(name);
  if (i < 0) throw new TypeError('unknown campus colour');
  return [(i + .5) / names.length, .018];
}
export const CAMPUS_UV = Object.freeze({
  yard: [[0, 1 / 3], [1, 1 / 3], [1, 2 / 3], [0, 2 / 3]],
  paving: [[0,1/3],[8/32.5,1/3],[8/32.5,2/3],[0,2/3]],
  door: [[.015, .053], [.415, .053], [.415, .325], [.015, .325]],
  rail: [[.45,.04],[.99,.04],[.99,.055],[.45,.055]],
  corridor: [[.45, .055], [.99, .055], [.99, .18], [.45, .18]],
});

// Reuse the unused timber-door rectangle on the bottom page. Nothing else
// samples it; middle-page DETAIL_CELLS and the street fence stay in place.
export const GATE_CELLS=Object.freeze({big:[.02,2.025,.205,.815],small:[.235,2.025,.175,.815]});
export const GATE_DESIGNS=Object.freeze({
  big:Object.freeze({width:2.06,height:2.96,hinge:2.35,crown:2.74,finial:.18,bars:14,rosettes:7,buds:7,swags:5,kick:.29}),
  small:Object.freeze({width:1.61,height:2.34,hinge:1.96,crown:2.12,finial:.195,bars:10,rosettes:5,buds:5,swags:3,kick:.31}),
});
export const GATE_OPEN_DEG=65;
export function gateLeafUV(kind){const [x,y,w,h]=GATE_CELLS[kind];return [[x,1-(y+h)/3],[x+w,1-(y+h)/3],[x+w,1-y/3],[x,1-y/3]];}
export function gateRailHeight(kind,x){
  const d=GATE_DESIGNS[kind],half=kind==='big'?d.width:d.width/2,rise=d.crown-d.hinge,R=(half*half+rise*rise)/(2*rise),dx=kind==='big'?d.width-x:x-half;
  return d.crown-R+Math.sqrt(Math.max(0,R*R-dx*dx));
}
export function gateBarX(kind,i){const d=GATE_DESIGNS[kind];return (kind==='big'?.225:.213)+i*(kind==='big'?.126:.132);}
export function gateKnuckleHeight(kind,i){return kind==='big'?[1.55,1.40,1.27,1.17,1.08,1.02,.91,.86,.84,.80,.78,.77,.76,.75][i]:[1.13,1.05,.96,.90,.84,.78,.72,.66,.64,.59][i];}
export function gateBarBottom(kind,x){
  const s=kind==='big'?1: .75,xx=x/s;
  return xx<1.15?Math.max(GATE_DESIGNS[kind].kick,s*(1.49-1.18*Math.pow(Math.max(0,(xx-.10)/1.05),.65))):GATE_DESIGNS[kind].kick;
}

// Hand-authored smooth ironwork, in metres, with independent big/small rails,
// counts and shield/half-moon proportions. No image input or traced pixels.
export function paintGateLeaf(g,W,kind){
  const d=GATE_DESIGNS[kind],[x,y,w,h]=GATE_CELLS[kind];
  const iron=HI?'#24272b':'#353b42',rim=HI?'#41413b':'#858984';
  const bronze=HI?'#8a7a62':'#b09a72',highlight=HI?'#b09a72':'#d2bd92',recess=HI?'#6c5c45':'#7d6a4f';
  g.save();g.translate(x*W,(y+h)*W);g.scale(w*W/d.width,-h*W/d.height);
  g.clearRect(0,0,d.width,d.height);g.lineJoin='round';g.lineCap='round';
  const path=commands=>{g.beginPath();for(const [op,...p]of commands)g[op](...p);};
  const stroke=(commands,width=.023)=>{
    if(!HI)width=Math.max(.022,width*2.1);
    path(commands);g.strokeStyle=HI?'#302b27':'#9b9e98';g.lineWidth=width+.013;g.stroke();
    g.strokeStyle=bronze;g.lineWidth=width;g.stroke();
    g.save();g.translate(-.003,.003);path(commands);g.strokeStyle=highlight;g.lineWidth=HI?width*.29:Math.max(.018,width*.4);g.stroke();g.restore();
  };
  const line=(x0,y0,x1,y1,ink,width)=>{g.strokeStyle=ink;g.lineWidth=width;g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke();};
  // T0/1 retains the stable opaque silhouette, but dark gaps and broad grey
  // bar rims preserve the open-work rhythm after minification. T2/3 is alpha.
  if(!HI){
    g.fillStyle='#101419';g.beginPath();g.moveTo(0,0);g.lineTo(d.width,0);
    for(let i=32;i>=0;i--)g.lineTo(d.width*i/32,gateRailHeight(kind,d.width*i/32));g.closePath();g.fill();
  }
  g.fillStyle='#24272b';g.fillRect(0,0,d.width,d.kick);
  for(const xx of [0,d.width-.095])g.fillRect(xx,0,.095,gateRailHeight(kind,xx));
  g.strokeStyle='#24272b';g.lineWidth=.10;g.beginPath();
  for(let i=0;i<=48;i++){const xx=d.width*i/48,yy=gateRailHeight(kind,xx)-.05;if(i)g.lineTo(xx,yy);else g.moveTo(xx,yy);}g.stroke();
  line(.02,.035,d.width-.02,.035,'#171b1f',.065);line(.02,d.kick-.025,d.width-.02,d.kick-.025,'#41403b',.028);
  // Deterministic dry rust, limited to the bottom rail; no bright gold wash.
  g.fillStyle='#4d3e3b';for(let i=0;i<39;i++){const xx=((i*37)%101)/101*d.width;g.fillRect(xx,.012+(i%4)*.012,.022+(i%3)*.013,.012);}
  function fleur(xx,yy){
    g.save();g.translate(xx,yy);const s=d.finial/.18;g.scale(s,s);
    const lance=[['moveTo',0,.18],['bezierCurveTo',-.037,.13,-.027,.09,0,.062],['bezierCurveTo',.027,.09,.037,.13,0,.18],['closePath']];
    path(lance);g.fillStyle=recess;g.fill();g.strokeStyle='#302b27';g.lineWidth=.007;g.stroke();
    line(0,.074,0,.165,'#aa9470',.004);
    for(const side of [-1,1]){
      stroke([['moveTo',0,.012],['bezierCurveTo',side*.022,.035,side*.004,.073,side*.034,.067],['bezierCurveTo',side*.056,.062,side*.043,.039,side*.036,.044]],.010);
      for(let j=0;j<4;j++)line(side*.003,.09+j*.015,side*.016,.107+j*.012,bronze,.0025);
    }g.restore();
  }
  for(let i=0;i<d.bars;i++){
    const xx=gateBarX(kind,i),top=gateRailHeight(kind,xx),bottom=gateBarBottom(kind,xx);
    line(xx,bottom,xx,top-.06,iron,HI?.028:.045);line(xx-.006,bottom,xx-.006,top-.07,rim,HI?.004:.016);
    fleur(xx,top+.005);
    const collar=top-(kind==='big'?.45:.33),knuckle=gateKnuckleHeight(kind,i);
    g.fillStyle=recess;g.fillRect(xx-.022,collar-.035,.044,.07);
    for(const dy of [-.026,.026]){g.beginPath();g.ellipse(xx,knuckle+dy,.024,.026,0,0,Math.PI*2);g.fill();}
    for(const yy of [collar-.026,collar+.025,knuckle])line(xx-.023,yy,xx+.023,yy,'#9b8868',.005);
    for(let j=-1;j<=1;j++)line(xx+j*.011,collar-.032,xx+j*.009,collar-.006,'#352e25',.003);
  }
  fleur(d.width-.065,gateRailHeight(kind,d.width-.065)+.005);
  for(let i=0;i<d.rosettes;i++){
    const xx=d.width*(.05+.92*i/(d.rosettes-1)),yy=gateRailHeight(kind,xx)-.05;
    for(let j=0;j<12;j++){const a=j*Math.PI/6;g.fillStyle=j%2?bronze:recess;g.beginPath();g.ellipse(xx+Math.cos(a)*.024,yy+Math.sin(a)*.024,.012,.006,a,0,Math.PI*2);g.fill();}
    g.beginPath();g.arc(xx,yy,.016,0,Math.PI*2);g.fillStyle='#3c342a';g.fill();g.beginPath();g.arc(xx-.003,yy+.003,.007,0,Math.PI*2);g.fillStyle='#9a896c';g.fill();
  }
  for(let i=0;i<d.buds;i++){
    const xx=gateBarX(kind,d.bars-d.buds+i)+.060,yy=d.kick+.13;
    line(xx,d.kick,xx,yy,iron,.018);g.fillStyle=recess;g.beginPath();g.moveTo(xx,yy+.045);g.quadraticCurveTo(xx-.038,yy+.005,xx,yy-.018);g.quadraticCurveTo(xx+.038,yy+.005,xx,yy+.045);g.fill();line(xx,yy-.005,xx,yy+.032,'#a08b69',.004);
  }
  // Swept hinge-side panel, with oval, ring, C scrolls and acanthus fronds.
  g.save();g.translate(.09,d.kick+.02);const cs=kind==='big'?1:.74;g.scale(cs,cs);
  const corner=[
    [['moveTo',0,1.10],['bezierCurveTo',.27,.76,.74,.83,.96,.49],['bezierCurveTo',1.13,.21,1.05,.02,.87,.02]],
    [['moveTo',.03,.96],['bezierCurveTo',-.08,.73,.17,.57,.20,.79],['bezierCurveTo',.23,1.00,.03,1.03,.03,.81],['bezierCurveTo',.02,.61,.29,.51,.35,.68],['bezierCurveTo',.40,.86,.13,.83,.22,.68]],
    [['moveTo',.05,.10],['bezierCurveTo',-.16,.27,.09,.52,.24,.37],['bezierCurveTo',.40,.22,.14,.15,.17,.30],['bezierCurveTo',.20,.43,.43,.28,.40,.14],['bezierCurveTo',.36,-.02,.11,-.03,.05,.10]],
    [['moveTo',.29,.50],['bezierCurveTo',.53,.68,.80,.55,.70,.36],['bezierCurveTo',.60,.18,.47,.40,.55,.45],['bezierCurveTo',.66,.51,.62,.29,.78,.28],['bezierCurveTo',1.07,.28,.96,-.06,.78,.06],['bezierCurveTo',.65,.15,.87,.21,.85,.12]],
    [['moveTo',.08,.49],['bezierCurveTo',.25,.49,.53,.59,.84,.16]],
    [['moveTo',.37,.50],['bezierCurveTo',.44,.40,.43,.25,.50,.18],['bezierCurveTo',.57,.12,.60,.24,.55,.29]],
    [['moveTo',.51,.46],['bezierCurveTo',.61,.42,.78,.48,.86,.36]],
    [['moveTo',.32,.20],['bezierCurveTo',.47,.07,.37,.03,.45,.02]],
  ];corner.forEach(p=>stroke(p,.025));
  for(let i=0;i<4;i++){
    const xx=.34+i*.095,yy=.51-i*.075;
    const frond=[['moveTo',xx,yy],['bezierCurveTo',xx-.03,yy+.11,xx-.12,yy+.12,xx-.13,yy+.20],['bezierCurveTo',xx+.03,yy+.14,xx+.12,yy+.03,xx,yy]];
    path(frond);g.fillStyle=recess;g.fill();stroke(frond,.014);
  }
  g.beginPath();g.ellipse(.052,.48,.055,.074,0,0,Math.PI*2);g.strokeStyle=bronze;g.lineWidth=.019;g.stroke();g.restore();
  // Big: half shield; small: lower, wider half-moon. Both point to the latch.
  g.save();g.translate(d.width-.095,kind==='big'?.88:.66);g.scale(kind==='big'?.48:.47,kind==='big'?1.75:1.39);
  const shield=[
    [['moveTo',0,0],['bezierCurveTo',-.35,.17,-.94,.27,-1,.53],['bezierCurveTo',-.74,.69,-.80,.88,-.80,1]],
    [['moveTo',-.10,.95],['bezierCurveTo',-.85,1.04,-.91,.79,-.47,.83],['bezierCurveTo',-.06,.86,-.11,.98,-.37,.95]],
    [['moveTo',-.39,.84],['bezierCurveTo',-.15,.65,-.99,.64,-.56,.56],['bezierCurveTo',-.30,.51,-.27,.64,-.51,.63]],
    [['moveTo',-.84,.53],['bezierCurveTo',-.52,.67,-.04,.45,-.32,.37],['bezierCurveTo',-.64,.30,-.67,.51,-.48,.49]],
    [['moveTo',-.81,.41],['bezierCurveTo',-.13,.44,-.17,.19,-.52,.25],['bezierCurveTo',-.76,.29,-.57,.40,-.42,.34]],
    [['moveTo',-.51,.21],['bezierCurveTo',-.20,.08,.15,.26,-.16,.30]],
  ];shield.forEach(p=>stroke(p,.045));
  for(let i=0;i<4;i++){
    const yy=.33+i*.047;
    const frond=[['moveTo',-.45,yy+.08],['bezierCurveTo',-.36,yy-.01,-.10,yy+.025,-.09,yy+.075],['bezierCurveTo',-.23,yy+.04,-.22,yy+.12,-.45,yy+.08]];
    path(frond);g.fillStyle=recess;g.fill();stroke(frond,.020);
  }g.restore();
  stroke([['moveTo',d.width-.09,1.02],['bezierCurveTo',d.width-.27,1.15,d.width-.07,1.28,d.width-.16,1.31]],.018);
  for(let i=0;i<d.swags;i++){
    const xx=(i+.75)*d.width/(d.swags+.5),yy=.16;
    for(const drop of [0,.02,.04])stroke([['moveTo',xx-.13,yy+.035],['bezierCurveTo',xx-.06,yy-.06-drop,xx+.06,yy-.06-drop,xx+.13,yy+.035]],.008);
    for(const side of [-1,1])stroke([['moveTo',xx,yy+.032],['bezierCurveTo',xx+side*.09,yy+.09,xx+side*.10,yy+.005,xx+side*.04,yy+.025]],.010);
    line(xx,yy+.01,xx,yy+.045,'#a08b69',.013);
  }g.restore();
}

// Replace only the map of the registered nq_louvres material. Four authored
// cells: rectangular shutters, segmental shutters, green glass, blind panel.
export function campusWindowMap(THREE){
  const cv=document.createElement('canvas'),S=HI?512:256;cv.width=2*S;cv.height=2*S;
  const g=cv.getContext('2d');
  for(let cell=0;cell<4;cell++){
    const x=(cell%2)*S,y=Math.floor(cell/2)*S;
    g.save();g.translate(x,y);g.scale(S/256,S/256);
    g.fillStyle='#e5c994';g.fillRect(0,0,256,256);
    // The shaded inner rim, pale archivolt and lower sill read at T1 too.
    g.fillStyle='#f3edda';g.fillRect(8,8,240,240);
    g.fillStyle='#8a7b60';g.fillRect(18,18,220,220);
    g.fillStyle=cell===3?'#d7b870':'#183e38';g.fillRect(26,26,204,204);
    if(cell===1){
      g.fillStyle='#d7bd87';g.beginPath();g.moveTo(8,8);g.lineTo(248,8);g.lineTo(248,57);
      g.quadraticCurveTo(128,-7,8,57);g.closePath();g.fill();
      g.strokeStyle='#f6f0dd';g.lineWidth=11;g.beginPath();g.moveTo(18,61);g.quadraticCurveTo(128,-3,238,61);g.stroke();
      g.fillStyle='#fff5dd';g.fillRect(121,15,14,31);
    }
    if(cell<2){
      for(let leaf=0;leaf<2;leaf++){
        const lx=30+leaf*101;g.fillStyle='#386f58';g.fillRect(lx,56,95,166);
        g.fillStyle='#1d4b3c';for(let i=0;i<17;i++)g.fillRect(lx+7,61+i*9,81,4);
        g.fillStyle='#619077';for(let i=0;i<17;i++)g.fillRect(lx+7,60+i*9,81,2);
        g.strokeStyle='#95ad87';g.lineWidth=3;g.strokeRect(lx+3,56,89,166);
      }
      g.fillStyle='#153f33';g.fillRect(125,48,6,180);
    }else if(cell===2){
      g.fillStyle='#547d78';g.fillRect(30,30,196,196);
      g.fillStyle='#7da29a';g.beginPath();g.moveTo(34,34);g.lineTo(222,34);g.lineTo(34,190);g.fill();
      g.fillStyle='#244d43';for(let i=0;i<4;i++)g.fillRect(28+i*65,27,6,202);g.fillRect(27,124,202,7);
    }else{
      g.fillStyle='#f3edda';g.fillRect(32,31,192,6);g.fillRect(32,219,192,6);g.fillRect(32,31,6,194);g.fillRect(218,31,6,194);
    }
    g.fillStyle='#fff3d8';g.fillRect(7,235,242,9);g.fillStyle='#8c7855';g.fillRect(14,244,228,6);
    g.restore();
  }
  const map=new THREE.CanvasTexture(cv);map.name='nq_b3_window_panels';map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;return map;
}
export function campusPanelUV(cell=0){
  const u=cell%2*.5,v=cell<2?.5:0;
  return [[u+.004,v+.004],[u+.496,v+.004],[u+.496,v+.496],[u+.004,v+.496]];
}

// The old square occupies the top third without resampling. Its UV transform
// is v'=(2+v)/3; the new yard and detail pages share its existing draw call.
export function paintCampusAtlas(g, W) {
  // One guard row also contains GPU Canvas2D's antialiased clip edge in the
  // main-thread fallback. No paving stroke reaches the street's last texel.
  g.save();g.beginPath();g.rect(0,W+1,W,2*W-1);g.clip();
  g.save();
  g.translate(0, W); g.scale(W / 52, W / 32);
  g.fillStyle = '#ddc1ac'; g.fillRect(0, 0, 52, 32);
  // Two cement motifs: inset squares and interlocking quarter-circle ribbons.
  for (let x = 0; x < 52; x += .5) for (let y = 0; y < 32; y += .5) {
    let hash=(Math.imul(Math.round(x*2)+17,73856093)^Math.imul(Math.round(y*2)+23,19349663))>>>0;
    hash=Math.imul(hash^(hash>>>13),1274126177)>>>0;
    const odd = (hash>>>8)%2;
    g.fillStyle = ['#ddc1ac','#d6c1b2','#e5c0b0','#dbbba4'][hash%4]; g.fillRect(x, y, .5, .5);
    g.strokeStyle = '#938475'; g.lineWidth = .025;
    g.strokeRect(x + .012, y + .012, .476, .476);
    g.save();g.translate(x+.25,y+.25);g.rotate((hash%4)*Math.PI/2);g.translate(((hash>>>12)%3-1)*.025,((hash>>>17)%3-1)*.025);g.translate(-x-.25,-y-.25);
    g.lineWidth=.032;
    if (odd) { g.strokeRect(x + .10, y + .10, .30, .30); g.strokeRect(x + .16, y + .16, .18, .18); }
    else { for (const r of [.11, .18]) { g.beginPath(); g.arc(x + .25, y + .25, r, 0, Math.PI * 2); g.stroke(); } }
    g.restore();
  }
  g.strokeStyle = '#f7f4e7'; g.lineWidth = .05;
  // The long court axis runs from the west clock block toward the main gate.
  const x = 36 - 23, y = 46.5 - 40;
  g.strokeRect(x, y, 28, 15); g.beginPath();
  g.moveTo(x + 14, y); g.lineTo(x + 14, y + 15); g.stroke();
  g.beginPath(); g.arc(x + 14, y + 7.5, 1.8, 0, Math.PI * 2); g.stroke();
  for (const sx of [x, x + 28 - 5.8]) g.strokeRect(sx, y + 5.05, 5.8, 4.9);
  g.restore();
  g.save(); g.translate(0, 2 * W);
  g.fillStyle = CAMPUS_COLOURS.cream; g.fillRect(0, 0, W, W);
  // Green timber panels, slats and a fanlight; no text or photographic pixels.
  const dx = .015 * W, dy = .025 * W, dw = .4 * W, dh = .815 * W;
  g.fillStyle = '#21434a'; g.fillRect(dx, dy, dw, dh);
  g.fillStyle = '#386b70';
  for (let leaf = 0; leaf < 2; leaf++) {
    const lx = dx + dw * (.035 + leaf * .49), lw = dw * .44;
    g.fillRect(lx, dy + dh * .035, lw, dh * .92);
    g.fillStyle = '#284e57';
    for (let j = 0; j < 17; j++) g.fillRect(lx + lw * .08, dy + dh * (.045 + j * .031), lw * .84, dh * .015);
    g.strokeStyle = '#63858a'; g.lineWidth = Math.max(1, W * .002);
    for (const yy of [.65, .80]) g.strokeRect(lx + lw * .12, dy + dh * yy, lw * .76, dh * .12);
    g.fillStyle = '#386b70';
  }
  g.fillStyle = '#163b42'; g.fillRect(dx + dw * .04, dy + dh * .025, dw * .92, dh * .15);
  g.strokeStyle = '#708d93'; g.lineWidth = Math.max(1, W * .004);
  for (let i = 1; i < 7; i++) { g.beginPath(); g.moveTo(dx + dw * i / 7, dy + dh * .025); g.lineTo(dx + dw * i / 7, dy + dh * .175); g.stroke(); }
  // N116's unoccluded tiles have amber bounce; N043 supplies layout only
  // because its attached image is AI-cleaned. Both tiers use the same paint.
  g.fillStyle = '#947540'; g.fillRect(.44 * W, .445 * W, .56 * W, .39 * W);
  g.strokeStyle = '#7b633d'; g.lineWidth = Math.max(1, W * .0015);
  for (let i = 0; i <= 12; i++) { g.beginPath(); g.moveTo((.44 + .56 * i / 12) * W, .445 * W); g.lineTo((.44 + .56 * i / 12) * W, .835 * W); g.stroke(); }
  for (let i = 0; i <= 18; i++) { g.beginPath(); g.moveTo(.44 * W, (.445 + .39 * i / 18) * W); g.lineTo(W, (.445 + .39 * i / 18) * W); g.stroke(); }
  // White segmental archivolt: one atlas island shared by every open bay.
  const ax=.445*W,ay=.015*W,aw=.55*W,ah=.42*W;
  g.clearRect(ax,ay,aw,ah);
  const curve=t=>HI?.95-.45*4*t*(1-t):.25-.11*4*t*(1-t);
  g.fillStyle=CAMPUS_COLOURS.ochre;g.beginPath();g.moveTo(ax,ay);g.lineTo(ax+aw,ay);
  for(let i=48;i>=0;i--){const t=i/48;g.lineTo(ax+t*aw,ay+curve(t)*ah);}g.closePath();g.fill();
  g.strokeStyle=CAMPUS_COLOURS.trim;g.lineWidth=.035*ah;g.beginPath();
  for(let i=0;i<=48;i++){const t=i/48,x=ax+t*aw,y=ay+curve(t)*ah;if(i)g.lineTo(x,y);else g.moveTo(x,y);}g.stroke();
  if(!HI){g.fillStyle=CAMPUS_COLOURS.trim;g.fillRect(ax,ay,aw*.045,ah);g.fillRect(ax+aw*.955,ay,aw*.045,ah);}
  g.fillStyle=CAMPUS_COLOURS.trim;g.fillRect(.45*W,.84*W,.54*W,.04*W);
  g.fillStyle=CAMPUS_COLOURS.ochre;g.fillRect(.47*W,.847*W,.50*W,.026*W);
  names.forEach((name, i) => { g.fillStyle = CAMPUS_COLOURS[name]; g.fillRect(i * W / names.length, .89 * W, W / names.length + 1, .11 * W); });
  g.restore();
  for(const kind of Object.keys(GATE_CELLS))paintGateLeaf(g,W,kind);
  if(typeof paintDetailAtlas==='function')paintDetailAtlas(g,W);
  g.restore();
}

let paving;
// One baked, world-aligned night map supplies the four local light pools.
// Its independent UV transform preserves the metre-scale diffuse paving.
// The existing facadeMats switch drives it in worker/cache/fallback builds.
export function lightCampusPaving(m,THREE,plan){
  if(m.userData.nqLampUV)return;
  const W=256,P=plan.lot,x0=Math.min(...P.map(p=>p[0])),z0=Math.min(...P.map(p=>p[1])),dx=Math.max(...P.map(p=>p[0]))-x0,dz=Math.max(...P.map(p=>p[1]))-z0;
  const cv=document.createElement('canvas');cv.width=cv.height=W;const g=cv.getContext('2d');
  const emission=[1.75,1.4,.9],background=new THREE.Color().setRGB(.025/emission[0],.023/emission[1],.018/emission[2]).getStyle();
  g.fillStyle=background;g.fillRect(0,0,W,W);
  for(const id of ['Q1','Q2','Q3','T7']){
    const p=plan.elements[id].point,x=(p[0]-x0)/dx*W,y=(p[1]-z0)/dz*W,r=id==='T7'?4.6:4.4;
    g.save();g.translate(x,y);g.scale(W/dx,W/dz);
    const glow=g.createRadialGradient(0,0,0,0,0,r);glow.addColorStop(0,'#b5aa8a');glow.addColorStop(.28,'#9b927b');glow.addColorStop(.65,'#625f55');glow.addColorStop(1,background);
    g.fillStyle=glow;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill();g.restore();
  }
  // The NW corner of the lot's bounding box is outside the lot. Reserve its
  // texels for lamp diffusers; no ground triangle samples this white patch.
  g.fillStyle='#fff2ce';g.fillRect(0,0,6,6);
  const map=new THREE.CanvasTexture(cv);map.name='nq_local_night_pools';map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;map.repeat.set(1/dx,1/dz);map.offset.set(-x0/dx,(z0+dz)/dz);
  m.emissiveMap=map;m.emissive.setRGB(...emission);m.emissiveIntensity=0;
  m.userData.nqLampUV=[x0+3*dx/W,-z0-3*dz/W];
}
export function campusPavingMaterial(THREE){
  if(paving)return paving;
  const cv=document.createElement('canvas'),W=HI?512:256;cv.width=cv.height=W;const g=cv.getContext('2d');
  g.fillStyle='#deded8';g.fillRect(0,0,W,W);g.strokeStyle='#96988f';g.lineWidth=W*.008;
  // Authored cement interlock, one repeat per metre, no photographic pixels.
  for(let row=-1;row<3;row++)for(let col=-1;col<3;col++){
    const x=(col+(row&1)*.5)*W/2,y=row*W/2,s=W/2;
    g.beginPath();g.moveTo(x,y);g.lineTo(x+s*.38,y);g.lineTo(x+s*.38,y+s*.18);g.lineTo(x+s*.62,y+s*.18);g.lineTo(x+s*.62,y);g.lineTo(x+s,y);g.lineTo(x+s,y+s*.38);g.lineTo(x+s*.82,y+s*.38);g.lineTo(x+s*.82,y+s*.62);g.lineTo(x+s,y+s*.62);g.lineTo(x+s,y+s);g.lineTo(x,y+s);g.closePath();g.stroke();
  }
  const map=new THREE.CanvasTexture(cv);map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;
  paving=new THREE.MeshLambertMaterial({map,vertexColors:true});paving.name='lm_nq_paving';return paving;
}

// NQWIN2: opaque room/glass artwork and painted members share ONE batch. The
// scene's existing sky PMREM supplies view-dependent Fresnel reflection; no
// cube capture, transparent pass, callback or per-room backing is introduced.
export const OPENING_PAINT=Object.freeze({frame:'#245b43',shade:'#153d2d',edge:'#39765a',bead:'#36b9ad',glass:'#829b93'});
// NQROOMS2 C: compensate the direct phone lighting path, leaving PC paint intact.
const PHONE_OPENING_PAINT=Object.freeze({...OPENING_PAINT,frame:'#05382b',shade:'#061f18',edge:'#0c4738',bead:'#2a9288'});
export const openingPaintForTier=tier=>tier<2?PHONE_OPENING_PAINT:OPENING_PAINT;
const openingPaint=openingPaintForTier(HI?3:1);
export const OPENING_LEAF_LAYOUT=Object.freeze({window:[2,4],door:[1,4],doorPanels:2,fanlightBars:7});
const WIN_COLS=8,WIN_ROWS=16;
export const openingTransomY=o=>o.v1-(o.rise||0)-Math.max((o.v1-o.v0)*9/124,(o.v1-o.v0-(o.rise||0))*.17);
let winMaterials;
const winUV=(cell,x=0,y=0)=>[(cell%WIN_COLS+(2+x*252)/256)/WIN_COLS,1-(Math.floor(cell/WIN_COLS)+(2+y*124)/128)/WIN_ROWS];
export const openingColourUV=i=>winUV(127,(i+.5)/8,.5);
const roomCell=(span=1)=>{
  for(let cell=0;cell+8*(span-1)<127;cell++)if(!winMaterials.used.has(cell)&&(span===1||!winMaterials.used.has(cell+8))){
    winMaterials.used.add(cell);if(span===2)winMaterials.used.add(cell+8);return cell;
  }
  throw Error('NQROOMS2 atlas capacity');
};
// NQROOMS2: no scene objects or callbacks per room. These are atlas layers in
// the existing merged opening batch, including on worker/cache hydration.
export function openingRoom(o,elements){
  const candidates=ENTRIES.rooms.filter(e=>e.host===o.host);
  const x=(o.u0+o.u1)/2,px=o.frame.a[0]+o.frame.u[0]*x,pz=o.frame.a[1]+o.frame.u[1]*x;
  const entry=(o.room&&candidates.find(e=>e.id==='P'+o.room))||candidates.slice().sort((a,b)=>{
    const score=e=>Math.hypot(px-e.door.x,pz-e.door.z)+Math.abs((o.floor||0)+2.08-e.door.y)*4;
    return score(a)-score(b);
  })[0];
  // NQROOMS3: unnumbered service bays must not inherit a neighbouring class.
  const service=o.host==='D7'&&o.row===1&&o.bay===11;
  // Owner facts: D3 is gym space with a south-end meeting room. Its last
  // surveyed west bay is the rendering division, not a new masonry wall.
  const d3=elements?.D3,meeting=o.host==='D3'&&o.row===0&&d3&&d3Along(d3,[px,pz])>.8;
  const id=service?'D7-service-1-11':o.host==='D3'?(meeting?'D3-meeting':'D3-gym-'+o.row):entry?.id||o.host+'-service-'+o.row,variant=roomVariation(id);
  const type=service?'service':o.host==='D3'?(meeting?'hall':'gym'):entry?.type||'office',classroom=type.includes('classroom');
  const roomId=id+(['D1','D4'].includes(o.host)?'/row'+(o.host==='D1'&&o.row===1?0:o.row):'');
  return {entryId:id,roomId,type:classroom?'classroom':type,number:classroom?entry.number:entry?.number||null,columns:classroom?(id==='P11'||type==='namesake classroom'?2:variant.columns):0,seed:roomVariation(roomId).seed,boardSide:classroom?'right':null};
}
const d3Along=(q,p)=>{const [a,b]=q.poly,dx=b[0]-a[0],dz=b[1]-a[1];return ((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz);};

// NQROOMS3: one volume per mapped room. Classroom bounds are the existing
// D6CORE1 partitions; unsurveyed service divisions use gaps between apertures.
export function roomSpacePlan(openings,features,elements){
  const groups=new Map();
  for(const o of openings.filter(o=>o.roomView)){
    const id=o.roomView.roomId;
    if(!groups.has(id))groups.set(id,{...o.roomView,id,host:o.host,row:o.row,openings:[]});
    groups.get(id).openings.push(o);
  }
  const rooms=[...groups.values()];
  for(const r of rooms){
    const q=elements[r.host],o=r.openings.find(o=>o.door)||r.openings[0];
    const primary=r.type==='classroom'?o:openings.filter(o=>o.host===r.host&&o.roomView).sort((a,b)=>b.frame.L-a.frame.L)[0];
    const f=primary.frame,shell=r.type==='classroom'&&features.find(s=>s.kind==='classroom-shell'&&s.room===Number(r.number));
    let P=shell?.footprint||q.poly;
    if(!shell&&r.host==='D7'){
      // Bay 11 is service/health; bay 12 belongs to S8, including its void.
      const lo=o.bay*f.L/q.bays,hi=(o.bay+1)*f.L/q.bays;
      P=clip(clip(clip(P,p=>uv(f,p)[0]-lo),p=>hi-uv(f,p)[0]),p=>-.225-uv(f,p)[1]);
    }else if(r.host==='D3'&&r.row===0){
      const span=type=>rooms.filter(s=>s.host==='D3'&&s.row===0&&s.type===type).flatMap(s=>s.openings.flatMap(o=>[o.u0,o.u1].map(u=>d3Along(q,o.frame.a.map((p,i)=>p+o.frame.u[i]*u)))));
      const boundary=(Math.max(...span('gym'))+Math.min(...span('hall')))/2;
      P=clip(P,p=>r.type==='hall'?d3Along(q,p)-boundary:boundary-d3Along(q,p));
    }else if(!shell&&r.type!=='gym'){
      const peers=rooms.filter(s=>s.host===r.host&&s.row===r.row),span=s=>{
        const front=s.openings.filter(o=>o.frame.n[0]*f.n[0]+o.frame.n[1]*f.n[1]>.95),a=front.length?front:s.openings;
        const x=a.flatMap(o=>[o.u0,o.u1].map(u=>uv(f,[o.frame.a[0]+o.frame.u[0]*u,o.frame.a[1]+o.frame.u[1]*u])[0]));
        return [Math.min(...x),Math.max(...x)];
      };
      peers.sort((a,b)=>span(a)[0]-span(b)[0]);const i=peers.indexOf(r),[lo,hi]=span(r);
      if(i)P=clip(P,p=>uv(f,p)[0]-(lo+span(peers[i-1])[1])/2);
      if(i<peers.length-1)P=clip(P,p=>(hi+span(peers[i+1])[0])/2-uv(f,p)[0]);
    }
    const points=P.map(p=>uv(f,p)),xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
    const lo=Math.min(...xs),hi=Math.max(...xs),near=Math.min(-.24,Math.max(...zs)-.02),far=Math.min(...zs)+.025;
    const nextFloor=r.host==='D1'&&r.row<3?Math.min(...openings.filter(o=>o.host==='D1'&&o.row===(r.row<2?2:3)).map(o=>o.floor)):null;
    Object.assign(r,{frame:f,footprint:P,u0:lo,u1:hi,near,far,depth:near-far,
      floor:shell?shell.floor+.095:r.host==='D2'?.095:Math.min(...r.openings.map(o=>o.floor))+.095,
      ceiling:shell?shell.ceiling-.02:r.host==='D2'?q.eave-.24:nextFloor!==null?nextFloor-.04:Math.min(...r.openings.map(o=>o.ceiling))-.04,
      lit:!!(r.seed%2===0),partitions:[lo,hi],blackboards:r.type==='classroom'?1:0,
      platform:r.type==='classroom'?{wall:'right',u:hi-.9,height:.15}:null,
      doors:r.openings.filter(o=>o.door).map(o=>o.id),openingIds:r.openings.map(o=>o.id)});
  }
  return rooms;
}

// Orthographic ink lives on actual room-space planes. A window never gets
// its own perspective, board, fan set or desk origin.
export function roomSpaceUV(r,layer){
  const key='room-space/'+(layer==='back'||r.type==='gym'&&layer==='floor'?r.type:'shared')+'/'+layer+'/'+Number(r.lit);
  let cell=winMaterials.cells.get(key);
  if(cell===undefined){
    cell=roomCell();winMaterials.cells.set(key,cell);
    const m=winMaterials,s=m.size/2048,x=cell%8*256+2,y=Math.floor(cell/8)*128+2,g=m.g;
    g.save();g.scale(s,s);g.translate(x,y);g.beginPath();g.rect(0,0,252,124);g.clip();
    const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
    if(layer==='desks'){
      const count=6;
      for(let i=0;i<count;i++){
        const x=12+i*32;
        rect(x,91,26,4,'#9d794d');rect(x+2,95,2,23,'#43392b');rect(x+22,95,2,23,'#43392b');
        rect(x-4,106,22,3,'#ac8858');rect(x-2,109,2,10,'#4f3b2b');rect(x+14,109,2,10,'#4f3b2b');
      }
      for(const x of [48,118,185]){rect(x,0,1,19,'#929580');rect(x-15,19,31,2,'#cbd0bc');rect(x-3,19,7,4,'#a8ad9e');}
    }else{
      rect(0,0,252,124,layer==='floor'?'#bab59e':layer==='ceiling'?'#cdcebb':'#d1bf8d');
      if(layer==='floor'){
        for(let x=0;x<252;x+=21)rect(x,0,.7,124,'#94917c');
        for(let y=0;y<124;y+=20)rect(0,y,252,.7,'#94917c');
        if(r.type==='gym'){g.strokeStyle='#eee6b8';g.lineWidth=1.5;g.strokeRect(32,20,188,84);g.beginPath();g.arc(126,62,20,0,Math.PI*2);g.stroke();}
      }else if(layer!=='ceiling'){
        rect(0,83,252,41,'#b2ac8e');rect(0,121,252,3,'#857c61');
        if(layer==='teaching'){
          rect(42,31,168,48,'#aa9a72');rect(45,34,162,42,'#284d3d');
          rect(0,119,252,5,'#c3b99a');rect(24,99,32,4,'#81978a');rect(27,103,26,16,'#57766c');
          rect(119,8,14,19,'#8a7650');rect(122,11,8,13,'#d4c9a3');
        }else if(layer==='back'){
          if(r.type==='classroom'||r.type==='office'||r.type==='library'){
            for(const x of r.type==='library'?[12,66,120,174]:[12]){
              rect(x,42,40,78,'#7d6443');rect(x+3,45,34,71,'#48564a');
              for(let y=51;y<113;y+=18){rect(x,y,40,2,'#b69a69');for(let i=0;i<6;i++)rect(x+5+i*5,y-5,3,5,['#b19d76','#8a6751','#829787'][i%3]);}
            }
          }else if(r.type==='hall'){rect(25,20,202,89,'#744536');rect(53,27,145,78,'#a69c7c');rect(17,109,218,12,'#9b7955');}
          else if(r.type==='health'){rect(35,97,116,10,'#eee4c8');rect(38,107,4,15,'#6c8074');rect(143,107,4,15,'#6c8074');}
          else if(r.type==='gym'){rect(98,24,56,30,'#d9d6bd');rect(116,46,20,3,'#914d34');}
        }
      }
    }
    g.restore();
    m.e.drawImage(g.canvas,(x-2)*s,(y-2)*s,256*s,128*s,(x-2)*s,(y-2)*s,256*s,128*s);
    m.e.save();m.e.globalCompositeOperation='source-atop';m.e.fillStyle=r.lit?'rgba(83,57,22,.45)':'rgba(0,0,0,.96)';m.e.fillRect((x-2)*s,(y-2)*s,256*s,128*s);m.e.restore();
    m.p.fillStyle='#00e500';m.p.fillRect((x-2)*s,(y-2)*s,256*s,128*s);
    for(const t of m.textures)t.needsUpdate=true;
  }
  return [winUV(cell,0,1),winUV(cell,1,1),winUV(cell,1,0),winUV(cell,0,0)];
}
export function roomLayerUV(o,layer){
  const r=o.roomView,key='room/'+layer+'/'+(layer==='back'||layer==='furniture'?r.type+'/'+r.columns:'shared')+'/'+Number(o.lit)+(r.type==='classroom'&&layer==='back'&&!HI&&!o.door?'/flat':'');
  const span=r.type==='classroom'&&layer==='back'?2:1;
  let cell=winMaterials.cells.get(key);
  if(cell===undefined){
    cell=roomCell(span);
    winMaterials.cells.set(key,cell);paintRoomLayer(winMaterials,cell,o,layer,span);
    for(const t of winMaterials.textures)t.needsUpdate=true;
  }
  const point=(x,y)=>[(cell%8*256+2+x*252)/2048,1-(Math.floor(cell/8)*128+2+y*(span*128-4))/2048];
  return [point(0,1),point(1,1),point(1,0),point(0,0)];
}
// NQROOMS2: project the cell's metre-scale layout to ink once. In particular,
// desk feet, seats and platform share one floor; no hand-positioned floating rows.
function paintClassroomView(g,room,layer,flatten){
  const faces=[],eye=8.5,project=([x,y,z])=>[126+(2.625-z)*96/(eye-x),62+(1.65-y)*66/(eye-x)];
  const face=(P,c)=>faces.push({P,c,depth:P.reduce((s,p)=>s+p[0]/P.length,0)});
  const box=(x,y,z,w,h,d,c)=>{
    face([[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]],c[0]);
    face([[x+w,y,z],[x+w,y,z+d],[x+w,y+h,z+d],[x+w,y+h,z]],c[1]||c[0]);
    face([[x+w,y,z+d],[x,y,z+d],[x,y+h,z+d],[x+w,y+h,z+d]],c[1]||c[0]);
    face([[x,y+h,z],[x+w,y+h,z],[x+w,y+h,z+d],[x,y+h,z+d]],c[2]||c[0]);
  };
  const wood=['#684630','#423428','#96714d'],leg=['#3a3028'];
  if(layer==='back'){
    g.fillStyle='#bdb28d';g.fillRect(0,0,252,124);
    face([[0,0,0],[0,3.4,0],[0,3.4,7.6],[0,0,7.6]],'#d1bd83');
    face([[0,0,0],[7.4,0,0],[7.4,3.4,0],[0,3.4,0]],'#dbc78c');
    face([[0,0,7.6],[0,3.4,7.6],[7.4,3.4,7.6],[7.4,0,7.6]],'#c8ba92');
    face([[0,3.4,0],[7.4,3.4,0],[7.4,3.4,7.6],[0,3.4,7.6]],'#d1d1c4');
    for(let x=0;x<7.4;x+=.6)for(let z=0;z<7.6;z+=.6){const w=Math.min(.6,7.4-x),d=Math.min(.6,7.6-z);face([[x,0,z],[x+w,0,z],[x+w,0,z+d],[x,0,z+d]],'#aaa58f');face([[x+.012,.001,z+.012],[x+w-.012,.001,z+.012],[x+w-.012,.001,z+d-.012],[x+.012,.001,z+d-.012]],'#d0cab5');}
    for(const [i,f]of faces.entries())f.depth=-100+i*.0001;
    box(0,0,0,7.4,.15,1,['#9d997e','#9d997e','#c5bda1']);
    for(const f of faces.slice(-4))f.depth=-50;
    box(2.6,1.05,.015,3.8,1.35,.05,['#b6ab82']);
    face([[2.67,1.12,.08],[6.33,1.12,.08],[6.33,2.33,.08],[2.67,2.33,.08]],'#254c3d');
    box(.22,.15,.2,1.1,.72,.6,['#71928a','#4b6d64','#9ba795']);
    for(const x of [2.8,5.6])box(x,2.65,.025,.75,.32,.04,['#7f6945','#7f6945','#c8b997']);
    box(4.45,2.55,.02,.32,.55,.04,['#7f6945']);
    face([[4.48,2.6,.07],[4.74,2.6,.07],[4.74,3.05,.07],[4.48,3.05,.07]],'#d5cba5');
    box(.1,0,6.55,.6,1.8,.8,['#84704c','#736348','#b39b73']);
    for(let z=1.2;z<6.8;z+=2.1){box(.012,.9,z,.025,1.8,1.4,['#285346']);face([[.04,1,z+.09],[.04,2.6,z+.09],[.04,2.6,z+1.3],[.04,1,z+1.3]],'#a8bfad');}
  }
  const rows=room.columns===2?6:4;
  for(let row=0;row<rows;row++)for(let col=0;col<room.columns;col++){
    const w=room.columns===2?2.3:1.3,x=room.columns===2?1.2+col*2.5:.85+col*2.2,z=room.columns===2?1.6+row*.9:1.85+row*1.2,near=x>3.6;
    if(layer==='back'&&near&&!flatten||layer==='furniture'&&(!near||flatten))continue;
    box(x,.76,z,w,.04,.45,wood);box(x,.62,z+.02,w,.14,.045,wood);
    for(const dx of [.07,w-.12])for(const dz of [.06,.35])box(x+dx,0,z+dz,.05,.76,.05,leg);
    box(x,.42,z+.6,w,.04,.28,['#93784b','#685334','#b39762']);
    for(const dx of [.09,w-.15])box(x+dx,0,z+.64,.06,.42,.18,leg);
  }
  for(const x of [1.8,3.7,5.6])for(const z of [2.6,5]){
    const near=x>4;
    if(layer==='back'&&near&&!flatten||layer==='furniture'&&(!near||flatten))continue;
    box(x,2.8,z,.025,.6,.025,['#a3a693']);
    box(x-.08,2.75,z-.08,.16,.09,.16,['#c7c9b9']);
    box(x-.6,2.77,z-.045,1.2,.025,.09,['#b8bdab']);box(x-.045,2.77,z-.6,.09,.025,1.2,['#cfd1c0']);
  }
  faces.sort((a,b)=>a.depth-b.depth);
  for(const {P,c}of faces){g.fillStyle=c;g.beginPath();P.map(project).forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();}
}
function paintRoomLayer(m,cell,o,layer,span){
  const scale=m.size/2048,x=cell%8*256+2,y=Math.floor(cell/8)*128+2;
  const g=m.g;g.save();g.scale(scale,scale);g.translate(x,y);g.scale(1,(span*128-4)/124);g.beginPath();g.rect(0,0,252,124);g.clip();
  const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  const poly=(points,c)=>{g.fillStyle=c;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();};
  const line=(points,c,w=1)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();};
  const r=o.roomView;
  const desk=(x,y,s)=>{
    poly([[x,y],[x+28*s,y-3*s],[x+40*s,y+4*s],[x+10*s,y+8*s]],'#916346');
    poly([[x+10*s,y+8*s],[x+40*s,y+4*s],[x+40*s,y+8*s],[x+10*s,y+12*s]],'#4c3025');
    for(const dx of [11,37])rect(x+dx*s,y+9*s,1.8*s,14*s,'#302b26');
    poly([[x-4*s,y+14*s],[x+23*s,y+11*s],[x+29*s,y+15*s],[x+2*s,y+19*s]],'#a88454');
    for(const dx of [2,24])rect(x+dx*s,y+18*s,2*s,10*s,'#43392c');
  };
  const shelf=(x,y,w,h)=>{
    rect(x,y,w,h,'#73543a');rect(x+2,y+2,w-4,h-4,'#273b35');
    for(let row=0;row<3;row++){for(let i=0;i<7;i++)rect(x+4+i*(w-8)/7,y+3+row*h/3,(w-12)/7,h/3-5,['#a89066','#586e67','#9b6b50','#d0bc8e'][i%4]);rect(x,y+(row+1)*h/3-2,w,2,'#ae8758');}
  };
  if(r.type==='classroom'&&(layer==='back'||layer==='furniture'))paintClassroomView(g,r,layer,!HI&&!o.door);
  else if(layer==='furniture'){
    if(r.type==='classroom')for(let row=0;row<2;row++)for(let col=0;col<r.columns;col++)desk(18+col*67+row*5,69+row*21,1.05+row*.17);
    else if(r.type==='hall')for(let row=0;row<3;row++)for(let col=0;col<7;col++){const x=12+col*32,y=72+row*16;rect(x,y,17,9,'#886443');rect(x+2,y+9,2,7,'#42372c');rect(x+13,y+9,2,7,'#42372c');}
    else if(r.type==='library')shelf(12,46,42,65);
    else if(r.type==='health'){rect(26,81,89,11,'#ded9bf');rect(26,92,5,17,'#536c63');rect(109,92,5,17,'#536c63');}
    else if(r.type!=='gym')desk(60,83,1.7);
    // Fan silhouettes and suspension rods occupy the same alpha-tested layer.
    if(r.type!=='gym')for(const [x,y,s] of [[72,23,1],[163,15,.65]]){
      rect(x,y-11,1,10,'#817d69');poly([[x,y],[x-24*s,y-5*s],[x-26*s,y-2*s],[x-3*s,y+2*s]],'#dddcc9');poly([[x,y],[x+20*s,y-6*s],[x+25*s,y-3*s],[x+3*s,y+3*s]],'#b7b9aa');poly([[x,y],[x-4*s,y+12*s],[x-8*s,y+12*s],[x-3*s,y]],'#babba8');rect(x-3,y-1,7,4,'#e0dfcd');
    }
  }else if(layer==='floor'){
    rect(0,0,252,124,'#b1ab92');for(let x=0;x<=252;x+=28)line([[x,0],[x,124]],'#827e6a',.6);for(let y=0;y<=124;y+=20)line([[0,y],[252,y]],'#827e6a',.6);
  }else if(layer==='ceiling'){
    rect(0,0,252,124,'#c9c8b6');for(let x=0;x<252;x+=42)line([[x,0],[x,124]],'#aeae9c',.5);for(const y of [28,83]){rect(55,y,143,5,'#777c72');rect(59,y,135,2,'#e4e5cb');}
  }else if(layer==='side'){
    rect(0,0,252,124,'#cebd88');rect(0,79,252,45,'#b2ab89');rect(0,119,252,5,'#857b5e');
  }else{
    rect(0,0,252,124,'#c5b780');rect(0,79,252,45,'#a9a38a');
    poly([[0,95],[252,95],[252,124],[0,124]],'#b7b19e');
    for(let x=0;x<252;x+=30)line([[126+(x-126)*.65,95],[x,124]],'#888776',.6);
    if(r.type==='classroom'){
      // N047/N048/N050: the teaching wall is to the right from the door.
      poly([[137,38],[247,26],[247,80],[137,76]],'#d9cfaa');poly([[140,40],[244,29],[244,77],[140,73]],'#21483c');
      line([[143,69],[242,73]],'#afba9d',1);for(let i=0;i<5;i++)line([[151+i*16,49-i],[158+i*16,47-i],[162+i*16,51-i]],'#9da994',.6);
      poly([[126,98],[252,102],[252,114],[125,106]],'#827f6c');
      rect(128,83,22,14,'#54746a');rect(125,81,28,3,'#a49f7e');
      // Original portrait-shaped artwork and two slogan boards; no copied text.
      rect(193,9,14,17,'#745d3c');rect(195,11,10,13,'#ddd1aa');g.fillStyle='#8b7b61';g.beginPath();g.arc(200,15,2.4,0,Math.PI*2);g.fill();poly([[197,19],[203,19],[205,23],[195,23]],'#8b7b61');
      for(const x of [150,218]){rect(x,16,25,10,'#745d3c');rect(x+1,17,23,8,'#d9caaa');line([[x+4,20],[x+20,20]],'#795244',1.2);}
      shelf(9,47,25,44);for(let row=0;row<3;row++)for(let col=0;col<r.columns;col++)desk(36+col*29+row*2,77+row*7,.43+row*.09);
    }else if(r.type==='library'){for(const x of [12,84,156])shelf(x,22,53,65);desk(75,96,1);}
    else if(r.type==='hall'){
      rect(18,15,216,68,'#79554d');for(let x=23;x<234;x+=13)rect(x,17,3,64,'#986858');rect(18,81,216,8,'#5f5140');rect(14,89,224,5,'#9f8b64');
      for(let row=0;row<3;row++)for(let col=0;col<9;col++)rect(14+col*25,99+row*8,13,5,'#72563d');
    }else if(r.type==='gym'){
      rect(104,20,44,26,'#dddcc7');g.strokeStyle='#876b48';g.lineWidth=2;g.strokeRect(120,31,15,9);line([[119,43],[137,43],[134,49],[122,49],[119,43]],'#a27e58',2);line([[18,115],[68,95],[187,95],[234,115]],'#e2dfb9',2);
    }else if(r.type==='health'){rect(14,68,72,10,'#eee7ce');rect(22,78,3,18,'#5b6e61');rect(76,78,3,18,'#5b6e61');shelf(196,33,36,58);desk(100,88,.8);}
    else{shelf(13,24,46,67);desk(92,82,1.4);rect(172,22,48,24,'#536c5c');rect(177,27,38,14,'#c8c5a6');}
  }
  g.restore();
  // Night uses the same ink, so desks remain readable instead of a solid glow.
  m.e.drawImage(m.g.canvas,(x-2)*scale,(y-2)*scale,256*scale,128*span*scale,(x-2)*scale,(y-2)*scale,256*scale,128*span*scale);
  m.e.save();m.e.globalCompositeOperation='source-atop';m.e.fillStyle=o.lit?'rgba(83,57,22,.45)':'rgba(0,0,0,.96)';m.e.fillRect((x-2)*scale,(y-2)*scale,256*scale,128*span*scale);m.e.restore();
  m.p.fillStyle='#00e500';m.p.fillRect((x-2)*scale,(y-2)*scale,256*scale,128*span*scale);
}
export function openingAtlasUV(o,{leaf=false,interior=false,night=false}={}){
  const kind=night?'leaf-night-door':interior?'interior':leaf?(o.door?'leaf-door':o.type==='shutter'?'leaf-shutter':'leaf-window'):o.type;
  const shape=leaf||interior?'leaf':Math.round((o.rise||0)/(o.v1-o.v0)*1000)+'/'+(o.door?Math.round((o.clearDoor??1.4)/(o.u1-o.u0)*1000):0);
  const key=kind+'/'+(leaf||interior?0:o.room||0)+'/'+(o.lit?1:0)+'/'+shape+(o.grille&&!night?'/grille':'')+(o.corridor?'/corridor':''); // D6CORE1: corridor glass has no classroom projection.
  let cell=winMaterials.cells.get(key);
  if(cell===undefined){
    cell=roomCell();
    winMaterials.cells.set(key,cell);paintOpeningCell(winMaterials,cell,night?{...o,grille:false}:o,kind);
    for(const t of winMaterials.textures)t.needsUpdate=true;
  }
  return [winUV(cell,0,1),winUV(cell,1,1),winUV(cell,1,0),winUV(cell,0,0)];
}
function paintOpeningCell(m,cell,o,kind){
  const scale=m.size/2048,xx=cell%8*256,yy=Math.floor(cell/8)*128;
  const contexts=[m.g,m.e,m.p];
  for(const c of contexts){c.save();c.scale(scale,scale);c.translate(xx+2,yy+2);c.beginPath();c.rect(0,0,252,124);c.clip();}
  const [g,e,p]=contexts,w=252,h=124,leaf=kind.startsWith('leaf'),interior=kind==='interior',shutter=kind.includes('shutter'),door=kind.includes('door');
  const arch=!leaf&&!interior&&!!o.arch,ratio=arch?o.rise/(o.v1-o.v0):0,spring=h*ratio;
  // Glass is opaque, with the room suggested in its diffuse map. The alpha
  // outside the arched outline is the only discarded region.
  for(const c of contexts){c.beginPath();c.moveTo(0,h);c.lineTo(w,h);c.lineTo(w,spring);
    if(arch){const rw=o.u1-o.u0,R=(rw*rw/4+o.rise*o.rise)/(2*o.rise),a=Math.asin(rw/2/R);
      for(let j=0;j<=32;j++){const t=Math.PI/2-a+2*a*j/32;c.lineTo((rw/2+R*Math.cos(t))/rw*w,(R-R*Math.sin(t))/(o.v1-o.v0)*h);}}
    else c.lineTo(w,0);
    c.lineTo(0,spring);c.closePath();c.clip();}
  const grad=g.createLinearGradient(0,0,w*.25,h);grad.addColorStop(0,'#a7bbb4');grad.addColorStop(.28,'#708d83');grad.addColorStop(.68,'#62766a');grad.addColorStop(1,'#a19b7e');g.fillStyle=grad;g.fillRect(0,0,w,h);
  // Authored room perspective, blackboard and desk silhouettes. No text, no
  // actual furniture replacement and no additional meshes behind the panes.
  g.globalAlpha=.38;g.fillStyle='#4b6251';g.fillRect(w*.25,h*.26,w*.50,h*.42);g.fillStyle='#304c3b';g.fillRect(w*.31,h*.34,w*.38,h*.19);
  g.strokeStyle='#a7aa8c';g.lineWidth=1;g.beginPath();g.moveTo(0,h);g.lineTo(w*.25,h*.68);g.lineTo(w*.75,h*.68);g.lineTo(w,h);g.stroke();
  g.fillStyle='#6b6950';for(const y of [.72,.84])for(const x of [.24,.56]){g.fillRect(w*x,h*y,w*.18,h*.04);g.fillRect(w*(x+.02),h*(y+.04),w*.012,h*.06);}
  g.globalAlpha=1;
  // A subdued wall/sky reflection is baked beneath the live sky reflection.
  g.fillStyle='rgba(225,208,150,.19)';g.beginPath();g.moveTo(w*.08,0);g.lineTo(w*.28,0);g.lineTo(w*.66,h);g.lineTo(w*.48,h);g.closePath();g.fill();
  e.fillStyle=o.lit?'#b68a4d':'#020403';e.fillRect(0,0,w,h);
  // G = roughness. Both glass and painted timber are dielectrics: use
  // Standard Fresnel with the existing sky, saving a metallic-map sampler.
  p.fillStyle='#00384d';p.fillRect(0,0,w,h);
  // NQROOMS2: cut glass texels reveal the layered room in this same batch.
  if(!shutter)for(const c of [g,e])c.clearRect(0,0,w,h);
  // D6CORE1: sparse reflected strips leave the actual enclosed corridor visible.
  if(o.corridor){g.fillStyle='rgba(181,205,198,.62)';g.fillRect(w*.12,0,w*.018,h);g.fillRect(w*.71,0,w*.009,h);}
  const timber=(x,y,ww,hh)=>{g.fillStyle=openingPaint.frame;g.fillRect(x,y,ww,hh);g.fillStyle=openingPaint.edge;g.fillRect(x,y,Math.min(1,ww),hh);e.fillStyle='#020503';e.fillRect(x,y,ww,hh);p.fillStyle=HI?'#009408':'#00f008';p.fillRect(x,y,ww,hh);}; // NQROOMS2 C: suppress the unshadowed phone specular highlight.
  const pane=(x0,x1,y0,y1,isDoor)=>{
    timber(x0,y0,3,y1-y0);timber(x1-3,y0,3,y1-y0);timber(x0,y0,x1-x0,2.5);timber(x0,y1-3,x1-x0,3);
    if(shutter){timber(x0,y0,x1-x0,y1-y0);for(let y=y0+5;y<y1-3;y+=5){g.fillStyle=openingPaint.shade;g.fillRect(x0+4,y,x1-x0-8,2);g.fillStyle=openingPaint.edge;g.fillRect(x0+4,y-1,x1-x0-8,1);}return;}
    const bottom=isDoor?y0+(y1-y0)*.64:y1;
    if(!isDoor)timber((x0+x1)/2-1,y0,2,bottom-y0);
    for(let j=1;j<4;j++)timber(x0,y0+(bottom-y0)*j/4-1,x1-x0,2);
    // NQEND1 B: original nested-rectangle ironwork for the A3 corridor
    // doors seen in N101/N103; painted into the existing opaque batch.
    if(isDoor&&o.grille)for(const [c,ink] of [[g,'#52988a'],[e,'#020503'],[p,'#009408']]){
      c.strokeStyle=ink;c.lineWidth=.8;
      for(let j=0;j<4;j++){
        const cy=y0+(bottom-y0)*(j+.5)/4,cx=(x0+x1)/2,ww=(x1-x0)*.62,hh=(bottom-y0)*.18;
        c.strokeRect(cx-ww/2,cy-hh/2,ww,hh);c.strokeRect(cx-ww*.22,cy-hh*.28,ww*.44,hh*.56);
      }
    }
    if(isDoor){timber(x0,bottom,x1-x0,y1-bottom);g.strokeStyle=openingPaint.bead;g.lineWidth=.55; // NQROOMS2 C: thin N047 turquoise beading.
      for(let j=0;j<2;j++)g.strokeRect(x0+5,bottom+4+j*(y1-bottom)*.45,x1-x0-10,(y1-bottom)*.34);}
  };
  if(!interior){
    if(leaf){if(kind==='leaf-night-door'){pane(0,w/2,0,h,true);pane(w/2,w,0,h,true);}else pane(0,w,0,h,door);}
    else{
      const sy=(o.v1-openingTransomY(o))/(o.v1-o.v0)*h,count=kind==='tall-arch'?2:4;
      if(door){
        // Match the surveyed clear width, including the wider hall portals.
        const half=Math.min(.5,(o.clearDoor??1.4)/(o.u1-o.u0)/2),left=w*(.5-half),right=w*(.5+half);
        if(left>3)pane(0,left,sy,h,true);if(w-right>3)pane(right,w,sy,h,true);
      }else for(let j=0;j<count;j++)pane(j*w/count,(j+1)*w/count,sy,h,false);
      timber(0,sy-2,w,4);for(let j=1;j<=7;j++)timber(w*j/8-1,0,2,sy);
      for(const x of [0,w-4])timber(x,spring,4,h-spring);timber(0,h-3,w,3);
      g.strokeStyle=openingPaint.frame;g.lineWidth=6;g.beginPath();g.moveTo(0,spring);
      if(arch)g.quadraticCurveTo(w/2,-spring,w,spring);else g.lineTo(w,0);g.stroke();
      if(o.room){
        const pw=24,ph=11,px=w/2-pw/2,py=sy-11;g.fillStyle=door?'#183b73':'#15372b';g.fillRect(px,py,pw,ph);g.strokeStyle='#e5ead9';g.lineWidth=.6;g.strokeRect(px+1,py+1,pw-2,ph-2);
        // Numeric plan fields, original seven-segment stencils (not content).
        const masks=[63,6,91,79,102,109,125,7,127,111],segments=[[1,0,6,1],[7,1,1,6],[7,8,1,6],[1,14,6,1],[0,8,1,6],[0,1,1,6],[1,7,6,1]],digits=String(o.room).split('').map(Number);
        g.fillStyle='#f2efdc';digits.forEach((d,j)=>segments.forEach(([x,y,a,b],bit)=>{if(masks[d]&(1<<bit))g.fillRect(px+(digits.length===1?9:5)+j*8+x*.65,py+1+y*.55,Math.max(.65,a*.65),Math.max(.55,b*.55));}));
        e.fillStyle='#000000';e.fillRect(px,py,pw,ph);p.fillStyle='#009408';p.fillRect(px,py,pw,ph);
      }
    }
  }
  for(const c of contexts)c.restore();
}
export function campusOpeningMaterials(THREE){
  if(winMaterials)return winMaterials;
  const size=HI?2048:1024,canvas=()=>{const c=document.createElement('canvas');c.width=c.height=size;return c;};
  const cv=canvas(),em=canvas(),properties=canvas(),g=cv.getContext('2d'),e=em.getContext('2d'),p=properties.getContext('2d');
  const textures=[cv,em,properties].map((c,i)=>{const t=new THREE.CanvasTexture(c);t.colorSpace=i<2?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;t.anisotropy=HI?4:2;return t;});
  const [map,emissiveMap,surfaceMap]=textures;
  map.name='nqwin2_opening_atlas';emissiveMap.name='nqwin2_stable_room_lights';
  const frame=new THREE.MeshStandardMaterial({map,emissiveMap,emissive:0xffffff,emissiveIntensity:0,roughness:1,roughnessMap:surfaceMap,metalness:0,envMapIntensity:HI?.7:.25,alphaTest:.45,side:THREE.DoubleSide,vertexColors:true}); // NQROOMS2 C: phone reflection compensation.
  frame.name='lm_nq_opening_glass_atlas';frame.userData.nqwin2={interior:'opaque-atlas',reflection:'scene-environment',version:2};
  frame.userData.nqrooms2={version:1,representation:'merged-layered-atlas',roomPixels:HI?[252,252]:[126,126]}; // NQROOMS2
  const palette=[openingPaint.frame,'#eee8d6'];
  palette.forEach((c,i)=>{g.fillStyle=c;g.fillRect((7+(i/8))*size/8,15*size/16,size/64,size/16);});
  return winMaterials={frame,g,e,p,size,textures,cells:new Map(),used:new Set()};
}

// NQROOMS2 B: the codec retains these small descriptors. Vertex arrays are
// prepared once after hydration; day/night changes only existing attributes.
export function recordOpeningNight(material,B,openings){
  material.userData.nqrooms2.leaves=openings.flatMap(o=>o.leaves.map(l=>({
    ranges:B.nqCampusFeatures.find(f=>f.id===o.id+'_leaf').ranges.map(r=>[r.start,r.count]),
    frame:o.frame,pivot:l.pivot,z:l.planeZ??o.planeZ+.012,width:l.x1-l.x0,door:l.door,
    eventRoom:['hall','gym'].includes(o.roomView?.type),
    dayUV:openingAtlasUV(o,{leaf:true}),nightUV:openingAtlasUV(o,{leaf:true,night:l.door})
  })));
}
export const openingNight=hour=>Number.isFinite(hour)&&(((hour%24+24)%24)>=18.5||((hour%24+24)%24)<6);
export function installOpeningNight(mesh,hours){
  const descriptors=mesh.material?.userData?.nqrooms2?.leaves;
  if(!descriptors||mesh.userData.nqrooms2Night)return null;
  const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
  const rows=descriptors.filter(d=>!d.eventRoom).map(d=>{
    const indices=[...new Set(d.ranges.flatMap(([start,count])=>Array.from(g.index.array.slice(start,start+count))))];
    const day=[],night=[];
    for(const i of indices){
      day.push(p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i),uv.getX(i),uv.getY(i));
      const u=(uv.getX(i)-d.dayUV[0][0])/(d.dayUV[1][0]-d.dayUV[0][0]),v=(uv.getY(i)-d.dayUV[0][1])/(d.dayUV[3][1]-d.dayUV[0][1]);
      const x=d.pivot+Math.max(0,Math.min(1,u))*d.width*(d.door?2:1);
      night.push(d.frame.a[0]+d.frame.u[0]*x+d.frame.n[0]*d.z,p.getY(i),d.frame.a[1]+d.frame.u[1]*x+d.frame.n[1]*d.z,
        d.frame.n[0],0,d.frame.n[1],d.nightUV[0][0]+u*(d.nightUV[1][0]-d.nightUV[0][0]),d.nightUV[0][1]+v*(d.nightUV[3][1]-d.nightUV[0][1]));
    }
    return {indices,day:new Float32Array(day),night:new Float32Array(night)};
  });
  let last=false,changes=0;
  const update=()=>{
    const closed=openingNight(hours());if(closed===last)return false;
    for(const row of rows){const a=closed?row.night:row.day;for(let k=0;k<row.indices.length;k++){
      const i=row.indices[k],j=k*8;p.setXYZ(i,a[j],a[j+1],a[j+2]);n.setXYZ(i,a[j+3],a[j+4],a[j+5]);uv.setXY(i,a[j+6],a[j+7]);
    }}
    p.needsUpdate=n.needsUpdate=uv.needsUpdate=true;last=closed;changes++;return true;
  };
  const prior=mesh.onBeforeRender;
  mesh.onBeforeRender=function(renderer,...args){prior?.call(this,renderer,...args);if(update()&&renderer?.shadowMap)renderer.shadowMap.needsUpdate=true;};
  mesh.userData.nqrooms2Night={update,state:()=>({closed:last,changes,leaves:rows.length})};
  update();return mesh.userData.nqrooms2Night;
}
// Main-thread import already belongs to the campus loader. Wait for its real
// publication (worker or fallback), then attach only to the named campus batch.
if(!globalThis.__LM_WORKER&&!globalThis.process?.versions?.node&&typeof globalThis.window?.addEventListener==='function'){
  const start=()=>{
    const game=window.__hp;if(!game?.world?.lmProc)return;
    Promise.resolve(game.world.lmProc.done).then(()=>game.scene.traverse(mesh=>{
      if(mesh.name==='lmp_thptnq_nq_opening_frames')installOpeningNight(mesh,()=>game.dayNight.hours);
    }));
  };
  if(window.__hp?.world?.lmProc)start();else window.addEventListener('hp3d:world-started',start,{once:true});
}

// INTEG2: NQWIN1 had appended these opening rules to the GENERATED js/lm/thptnq_plan.js (tools/nq/plan_from_v2b.mjs, "do not edit"),
// which broke its byte-reproducibility test. They are hand-authored rules, so they live with the other opening helpers here; values unchanged.
// NQWIN1 — opening rules only. Coordinates, room/door anchors and massing stay fixed.
// Arrays follow the outward veranda frame: D7 west→east, D8 east→west.
// 0 = unnumbered/service; stair bays never receive a screen.
export const NQ_OPENINGS = Object.freeze({
  D6: {rooms:[[6,6,7,0,0,0,8,9,9],[27,27,26,0,0,0,25,24,24]]},
  reveal: .225, bayFill: .74, archRatio: .13, clearDoor: 1.4,
  D7: { stairs:[2,12], doors:[[0,1,4,6,7,9,10,11],[0,1,4,6,7,9,10]],
    rooms:[[10,11,0,12,12,13,13,14,15,15,16,0,0],[23,22,0,21,21,20,20,19,18,18,17,0,0]] },
  D8: { stairs:[0], doors:[[1,4,7,10,11],[1,4,7,10,11]],
    rooms:[[0,1,1,2,2,2,3,3,3,4,4,5,5],[0,32,32,31,31,31,30,30,30,29,29,28,28]] },
});
