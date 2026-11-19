// Original, deterministic artwork. Owner photographs are reference evidence only.
import {paintDetailAtlas} from './thptnq_detail.js';
import { HI } from './kit.js';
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

// NQWIN1 — one shared cutout timber/room atlas and one true transparent glass.
// Procedural numeral stencils consume numeric room-map values, never photo pixels.
const WIN_PALETTE = ['#193e33','#eee8d6','#393b32','#393b32','#50483b','#777366','#48382b','#204739'];
export const openingColourUV = i => [(i+.5)/8, .375];
export function openingCellUV(cell){const x=cell/4;return [[x+.004,.504],[x+.246,.504],[x+.246,.996],[x+.004,.996]];}
export function openingPlateUV(room,door=false){const i=room-1+(door?32:0),x=i%16/16,y=.75+Math.floor(i/16)/16;return [[x+.002,1-y-.0605],[x+.0605,1-y-.0605],[x+.0605,1-y-.002],[x+.002,1-y-.002]];}
let winMaterials;
// NQWIN1: N047 has four panes stacked per door leaf and two lower timber panels.
export const OPENING_LEAF_LAYOUT=Object.freeze({window:[2,4],door:[1,4],doorPanels:2,fanlightBars:7});
export function campusOpeningMaterials(THREE){
  if(winMaterials)return winMaterials;
  const W=HI?1024:512,H=W/2,cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const g=cv.getContext('2d');g.clearRect(0,0,W,H);
  for(let cell=0;cell<4;cell++){
    const x=cell*W/4,w=W/4,h=H/2;g.save();g.translate(x,0);
    g.strokeStyle=WIN_PALETTE[0];g.lineWidth=w*.045;g.strokeRect(w*.025,h*.025,w*.95,h*.95);
    if(cell===3){
      g.fillStyle='#193e33';g.fillRect(0,0,w,h);g.fillStyle='#3a6553';
      for(let j=0;j<20;j++)g.fillRect(w*.08,h*(.04+j*.046),w*.84,h*.014);
    }else if(cell===2){
      g.fillStyle=WIN_PALETTE[0];for(let j=1;j<=OPENING_LEAF_LAYOUT.fanlightBars;j++)g.fillRect(w*j/8-w*.008,0,w*.016,h);
    }else{
      const glassBottom=cell===1?.64:.97;
      const [cols,rows]=OPENING_LEAF_LAYOUT[cell===1?'door':'window'];
      g.fillStyle=WIN_PALETTE[0];for(let j=1;j<cols;j++)g.fillRect(w*j/cols-w*.0125,0,w*.025,h*glassBottom);
      for(let j=1;j<rows;j++)g.fillRect(0,h*glassBottom*j/rows-h*.007,w,h*.014);
      if(cell===1){
        g.fillRect(0,h*.64,w,h*.36);g.strokeStyle='#428a7c';g.lineWidth=w*.013;
        for(let j=0;j<OPENING_LEAF_LAYOUT.doorPanels;j++)g.strokeRect(w*.10,h*(.70+j*.14),w*.8,h*.10);
      }
    }
    g.restore();
  }
  WIN_PALETTE.forEach((colour,i)=>{g.fillStyle=colour;g.fillRect(i*W/8,H*.5,W/8,H*.25);});
  const masks=[63,6,91,79,102,109,125,7,127,111];
  const segments=[[1,0,6,1],[7,1,1,6],[7,8,1,6],[1,14,6,1],[0,8,1,6],[0,1,1,6],[1,7,6,1]];
  for(let i=0;i<64;i++){
    const x=i%16*W/16,y=H*(.75+Math.floor(i/16)/16),w=W/16,h=H/16,room=i%32+1;
    g.fillStyle=i<32?'#172721':'#183b73';g.fillRect(x,y,w,h);
    g.strokeStyle='#d5dfd5';g.lineWidth=H/512;g.strokeRect(x+2,y+2,w-4,h-4);
    const digits=room<10?[room]:[Math.floor(room/10),room%10],sy=h*.72/15,sx=w*.24/8;
    g.fillStyle='#f2f0df';digits.forEach((d,j)=>segments.forEach(([a,b,c,e],bit)=>{
      if(masks[d]&(1<<bit))g.fillRect(x+w*(digits.length===1?.38:.20)+j*w*.33+a*sx,y+h*.14+b*sy,Math.max(sx*c,1),Math.max(sy*e,1));
    }));
  }
  const em=document.createElement('canvas');em.width=W;em.height=H;const eg=em.getContext('2d');eg.fillStyle='#000000';eg.fillRect(0,0,W,H);
  eg.fillStyle='#ffd494';eg.fillRect(W*3/8,H*.5,W/8,H*.25);
  const map=new THREE.CanvasTexture(cv),emissiveMap=new THREE.CanvasTexture(em);
  map.name='nqwin1_timber_room_atlas';emissiveMap.name='nqwin1_room_light_mask';
  for(const t of [map,emissiveMap]){t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;}
  const frame=new THREE.MeshLambertMaterial({map,emissiveMap,emissive:0xffffff,emissiveIntensity:0,alphaTest:.45,side:THREE.DoubleSide,vertexColors:true});
  frame.name='lm_nq_opening_frames';
  const glass=new THREE.MeshStandardMaterial({color:0x9dafaa,roughness:.16,metalness:.15,transparent:true,opacity:.22,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true});
  glass.name='lm_nq_opening_glass';glass.userData.nqwin1Glass=true;
  return winMaterials={frame,glass};
}
