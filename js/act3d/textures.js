// Claude Design, Phố Cảng, self-made. Port of runtime/act3d-textures.js, 31/10.
import * as THREE from 'three';
import { GLYPHS, side } from '../shared/xiangqi.js';
import XQ_LABELS from '../../content/act3d/xiangqi_labels.json' with {type:'json'};
import { contentTable, contentText, drawUiText, uiPlain } from '../shared/ui_text.js';
import { recoverFaces } from '../shared/font_guard.js';

const T = contentTable(XQ_LABELS, 'content/act3d/xiangqi_labels.json');
// Fonts (all SIL OFL 1.1, already bundled in assets/fonts): 'Noto Serif TC Chess' 900 (14 glyphs),
// 'Be Vietnam Pro' 700, 'Saira Condensed' 700. Await document.fonts.load(...) before drawing.

const SIDE = { red: '#A8261B', black: '#1E1A18' };
const FACE_WOOD = ['#F1DFB6', '#E8D2A2', '#D9BC86'];
// Label ink is independent of the carved ring's side colour.
const LABEL = { red: '#7C0A04', black: '#1E1A18' };

function rng(seed) { let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

export function drawXiangqiFace(ctx, size, opts) {
  if (!opts || !FACE_KEYS.includes(opts.piece)) throw new TypeError('xiangqi_piece');
  const R = size / 2, c = R, col = opts.night && opts.side === 'red' ? '#C23A2A' : SIDE[opts.side] || SIDE.red;
  ctx.save();
  const g = ctx.createRadialGradient(c - R * .3, c - R * .35, R * .1, c, c, R);
  g.addColorStop(0, FACE_WOOD[0]); g.addColorStop(.7, FACE_WOOD[1]); g.addColorStop(1, FACE_WOOD[2]);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, R, 0, Math.PI * 2); ctx.fill(); ctx.save(); ctx.clip();
  const r = rng(GLYPHS[opts.piece].charCodeAt(0));
  ctx.strokeStyle = 'rgba(140,100,50,.18)'; ctx.lineWidth = Math.max(1, size / 200);
  for (let i = 0; i < 6; i++) { const y = c - R + R * 2 * (i + .5) / 6 + (r() - .5) * R * .2; ctx.beginPath(); ctx.moveTo(c - R, y); ctx.bezierCurveTo(c - R * .3, y + R * .08, c + R * .3, y - R * .08, c + R, y + (r() - .5) * R * .1); ctx.stroke(); }
  ctx.restore();
  // carved groove, outer ring, inner ring
  ctx.lineWidth = R * .02; ctx.strokeStyle = '#8E6A3E'; ctx.beginPath(); ctx.arc(c, c, R * .965, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = R * .035; ctx.beginPath(); ctx.arc(c, c, R * .93 - R * .0175, 0, Math.PI * 2); ctx.stroke();
  if (opts.label !== 'viet') { ctx.globalAlpha = .8; ctx.lineWidth = R * .018; ctx.beginPath(); ctx.arc(c, c, R * .8, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
  const ink = LABEL[opts.side] || LABEL.red;
  ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeStyle = ink; ctx.lineWidth = R * .035;
  if (opts.label === 'viet') {
    // Preserve letter height for long names too: maxWidth condenses only x.
    // A common horizontal scale clears the rim at full em, including accents.
    ctx.font = `800 ${R * 1.05}px "Be Vietnam Pro", sans-serif`;
    ctx.lineWidth = R * .045;
    ctx.save();
    ctx.translate(c, 0); ctx.scale(.92, 1); ctx.translate(-c, 0);
    const t = contentText(T, opts.piece.toLowerCase(), 'vi'), y = c + R * .04;
    drawUiText(ctx, t, c, y, 1.7 * R, {stroke:true});
    drawUiText(ctx, t, c, y, 1.7 * R);
    ctx.restore();
  } else {
    ctx.font = `900 ${R * 1.02}px "Noto Serif TC Chess", serif`;
    const t = contentText(T, [opts.piece, 'han']), y = c + R * .04;
    drawUiText(ctx, t, c, y, undefined, {stroke:true});
    drawUiText(ctx, t, c, y);
  }
  if (opts.general) { ctx.strokeStyle='#C9A23A'; ctx.lineWidth=R*.026; ctx.beginPath(); ctx.arc(c,c,R*.985,0,Math.PI*2); ctx.stroke(); }
  ctx.restore();
}

function granite(ctx, w, h, seed, base) {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  const r = rng(seed), n = Math.round(w * h / 90);
  for (let i = 0; i < n; i++) { const v = r(); ctx.fillStyle = v < .45 ? 'rgba(60,58,52,.20)' : v < .8 ? 'rgba(255,255,250,.22)' : 'rgba(120,96,70,.20)'; const s = 1 + r() * 2.4; ctx.fillRect(r() * w, r() * h, s, s); }
}
function carved(ctx, draw, px) {
  ctx.save(); ctx.lineCap = 'round';
  ctx.translate(0, px * .8); ctx.strokeStyle = 'rgba(255,255,248,.55)'; ctx.lineWidth = px; draw(); // lower lit edge
  ctx.translate(0, -px * .8); ctx.strokeStyle = '#3B3934'; ctx.lineWidth = px; draw();
  ctx.restore();
}

// Xiangqi grid centred on a 1.2 × .95 m stone tabletop.
export function drawXiangqiBoard(ctx, w, opts = {}) {
  const h = Math.round(w * .95 / 1.2), m = w / 1.2; // px per metre
  granite(ctx, w, h, 11, opts.stone || '#B9B4A4');
  const p = .08 * m, gx = w / 2 - 4 * p, gy = h / 2 - 4.5 * p, X = f => gx + f * p, Y = r => gy + r * p, lw = Math.max(2, w / 340);
  ctx.fillStyle = 'rgba(70,64,54,.10)'; ctx.fillRect(w / 2 - .37 * m, h / 2 - .41 * m, .74 * m, .82 * m);
  carved(ctx, () => { ctx.strokeRect(X(0) - p * .25, Y(0) - p * .25, p * 8.5, p * 9.5); }, lw * 1.6);
  carved(ctx, () => {
    ctx.beginPath();
    for (let r = 0; r < 10; r++) { ctx.moveTo(X(0), Y(r)); ctx.lineTo(X(8), Y(r)); }
    for (let f = 0; f < 9; f++) { if (f === 0 || f === 8) { ctx.moveTo(X(f), Y(0)); ctx.lineTo(X(f), Y(9)); } else { ctx.moveTo(X(f), Y(0)); ctx.lineTo(X(f), Y(4)); ctx.moveTo(X(f), Y(5)); ctx.lineTo(X(f), Y(9)); } }
    for (const r of [0, 7]) { ctx.moveTo(X(3), Y(r)); ctx.lineTo(X(5), Y(r + 2)); ctx.moveTo(X(5), Y(r)); ctx.lineTo(X(3), Y(r + 2)); }
    const t = p * .1, l = p * .2;
    for (const [f, r] of [[1, 2], [7, 2], [1, 7], [7, 7], [0, 3], [2, 3], [4, 3], [6, 3], [8, 3], [0, 6], [2, 6], [4, 6], [6, 6], [8, 6]]) for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      if ((f === 0 && sx < 0) || (f === 8 && sx > 0)) continue; const x = X(f) + sx * t, y = Y(r) + sy * t; ctx.moveTo(x + sx * l, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * l);
    }
    ctx.stroke();
  }, lw);
  return { h, pitchPx: p, origin: [gx, gy] };
}

// Folding chess board: .66 m square with border.
export function drawChessBoard(ctx, s) {
  const b = s * .03 / .66, q = (s - 2 * b) / 8, r = rng(5);
  ctx.fillStyle = '#5A3420'; ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const light = (i + j) % 2 === 0; ctx.fillStyle = light ? '#E3C48E' : '#89532F'; ctx.fillRect(b + i * q, b + j * q, q, q);
    ctx.strokeStyle = light ? 'rgba(170,120,60,.22)' : 'rgba(40,20,10,.25)'; ctx.lineWidth = 1;
    for (let k = 0; k < 4; k++) { const y = b + j * q + q * (k + r()) / 4; ctx.beginPath(); ctx.moveTo(b + i * q, y); ctx.lineTo(b + i * q + q, y + (r() - .5) * 4); ctx.stroke(); }
  }
  ctx.fillStyle = '#F0DDB4'; ctx.font = `700 ${b * .62}px "Saira Condensed", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < 8; i++) { ctx.fillText('abcdefgh'[i], b + q * (i + .5), s - b / 2); ctx.fillText(String(8 - i), b / 2, b + q * (i + .5)); }
}

// Board marks: transparent decals, depthWrite false, y + 1 mm.
// theme: 'day'|'night'. kind: 'select'|'legal'|'capture'|'last-from'|'last-to'|'check'
export const MARK_COLORS = { day: { select: '#CF2B1B', legal: '#1B7A80', capture: '#CF2B1B', last: '#F6B93B', check: '#B3261E', halo: '#FFF6E6' }, night: { select: '#FFB347', legal: '#3DD6C6', capture: '#FFB347', last: '#FFD27A', check: '#FF5A4D', halo: '#0E1B2A' } };
export function drawMark(ctx, s, kind, theme = 'day', disc = false) {
  const C = MARK_COLORS[theme], c = s / 2;
  ctx.clearRect(0, 0, s, s); ctx.lineCap = 'round';
  const ring = (rad, wdt, col, dash) => { ctx.setLineDash(dash || []); ctx.lineWidth = wdt + 4; ctx.strokeStyle = C.halo; ctx.globalAlpha = .7; ctx.beginPath(); ctx.arc(c, c, rad, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = wdt; ctx.strokeStyle = col; ctx.stroke(); ctx.setLineDash([]); };
  if (kind === 'legal') { ctx.fillStyle = C.halo; ctx.beginPath(); ctx.arc(c, c, s * .16, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = C.legal; ctx.beginPath(); ctx.arc(c, c, s * .12, 0, Math.PI * 2); ctx.fill(); }
  else if (kind === 'select') ring(s * (disc?.45:.44), s * (disc?.09:.06), C.select);
  else if (kind === 'capture') { ring(s * (disc?.45:.44), s * (disc?.09:.08), C.capture); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; ctx.fillStyle = C.capture; ctx.beginPath(); ctx.arc(c + Math.cos(a) * s * .44, c + Math.sin(a) * s * .44, s * .05, 0, Math.PI * 2); ctx.fill(); } }
  else if (kind === 'last-from') ring(s * .36, s * .04, C.last, [s * .07, s * .06]);
  else if (kind === 'last-to') { ctx.fillStyle = C.last; ctx.globalAlpha = .28; ctx.beginPath(); ctx.arc(c, c, s * .47, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
  else if (kind === 'check') ring(s * .45, s * (disc?.09:.07), C.check);
}

// UiText effect word on a paper slip; returns canvas.
// style: check, win, lose or draw.
export function drawEffectWord(t, style, scale = 1) {
  const cv = document.createElement('canvas'), W = Math.round(512 * scale), H = Math.round(200 * scale); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const muted = style === 'lose' || style === 'draw', fill = style === 'win' ? '#F6B93B' : muted ? '#E9E1D2' : '#FFF6E6', ink = style === 'win' ? '#2A1B17' : muted ? '#4A4038' : '#B3261E', edge = style === 'win' ? '#CF2B1B' : style === 'draw' ? '#1B7A80' : style === 'lose' ? '#9A8E80' : '#CF2B1B';
  ctx.fillStyle = fill; ctx.strokeStyle = edge; ctx.lineWidth = 8 * scale;
  const x = 16 * scale, y = 24 * scale, w = W - 32 * scale, h = H - 48 * scale;
  ctx.beginPath(); ctx.moveTo(x + 18 * scale, y); ctx.lineTo(x + w - 18 * scale, y); ctx.lineTo(x + w, y + h / 2); ctx.lineTo(x + w - 18 * scale, y + h); ctx.lineTo(x + 18 * scale, y + h); ctx.lineTo(x, y + h / 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let fs = 92 * scale; ctx.font = `800 ${fs}px "Baloo 2", "Be Vietnam Pro", sans-serif`;
  const tw = ctx.measureText(uiPlain(t)).width; if (tw > w - 70 * scale) { fs *= (w - 70 * scale) / tw; ctx.font = `800 ${fs}px "Baloo 2", "Be Vietnam Pro", sans-serif`; }
  ctx.save(); ctx.translate(W / 2, H / 2 + 6 * scale); ctx.transform(1, 0, -.12, 1, 0, 0); drawUiText(ctx, t, 0, 0, Infinity); ctx.restore();
  return cv;
}

const textures = new Map(), redraws = new Set();
let fontsReady = null, fontsRecovery = null;
// FONT2 19/11: font failure must degrade, not reject (NQVERIFY4 H1): warn once, paint with the fallback,
// and let the next seat ask again. NQV5FIX (NQVERIFY5 M1): the shared retry reloads the failed faces and
// redraws every board texture once (800 Be Vietnam Pro resolves to the declared 700 face).
export function loadBoardFonts() {
  if (!fontsReady) fontsReady = Promise.all([
    document.fonts.load('900 64px "Noto Serif TC Chess"', '帥將仕士相象俥車炮砲傌馬兵卒'),
    document.fonts.load('800 32px "Be Vietnam Pro"'), document.fonts.load('700 32px "Saira Condensed"'),
    document.fonts.load('800 64px "Baloo 2"'),
  ]).then(() => { document.fonts.addEventListener('loadingdone', () => { for (const draw of redraws) draw(); }); }, error => {
    fontsReady = null;
    fontsRecovery ??= recoverFaces({ set: document.fonts, tag: 'board', failed: error,
      faces: [['Noto Serif TC Chess', 900], ['Be Vietnam Pro', 700], ['Saira Condensed', 700], ['Baloo 2', 800]],
      onReady: () => { for (const draw of redraws) draw(); } });
  });
  return fontsReady;
}
export function canvasTexture(key, width, height, paint) {
  if (textures.has(key)) return textures.get(key);
  const cv = document.createElement('canvas'); cv.width=width;cv.height=height;
  const texture = new THREE.CanvasTexture(cv); texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  const draw=()=>{const ctx=cv.getContext('2d');ctx.clearRect(0,0,width,height);ctx.save();paint(ctx,width,height);ctx.restore();texture.needsUpdate=true;};
  draw();redraws.add(draw);textures.set(key,texture);return texture;
}
export const FACE_KEYS = ['K','A','E','R','C','H','P','k','a','e','r','c','h','p'];
export function faceAtlas(tier, labels='han', night=false) {
  const size=tier>=1?1024:512, cell=size/4;
  return canvasTexture('faces:'+size+':'+labels+':'+night,size,size,ctx=>{
    FACE_KEYS.forEach((key,i)=>{ctx.save();ctx.translate(i%4*cell,Math.floor(i/4)*cell);drawXiangqiFace(ctx,cell,{piece:key,side:side(key),label:labels,night,general:key.toLowerCase()==='k'});ctx.restore();});
  });
}
export function stoneTexture(tier) { const w=tier>=2?1024:512;return canvasTexture('stone:'+w,w,Math.round(w*.95/1.2),drawXiangqiBoard); }
export function foldTexture(tier) { const s=tier>=2?1024:512;return canvasTexture('fold:'+s,s,s,drawChessBoard); }
export const MARK_KINDS=['select','legal','capture','last-from','last-to','check','cursor','shadow','last-square','to-square','calm','impact'];
export function markAtlas(night=false,disc=true) {
  return canvasTexture('marks:'+night+':'+disc,512,384,ctx=>{
    for(let i=0;i<MARK_KINDS.length;i++){
      const tile=document.createElement('canvas');tile.width=tile.height=128;const g=tile.getContext('2d'),kind=MARK_KINDS[i],C=MARK_COLORS[night?'night':'day'];
      if(kind==='shadow'){const grad=g.createRadialGradient(64,64,24,64,64,62);grad.addColorStop(0,'rgba(20,14,9,.28)');grad.addColorStop(1,'rgba(20,14,9,0)');g.fillStyle=grad;g.fillRect(0,0,128,128);}
      else if(kind==='cursor'){g.strokeStyle=C.teal||C.legal;g.lineWidth=5;g.setLineDash([12,6]);g.strokeRect(10,10,108,108);}
      else if(kind==='last-square'||kind==='to-square'){g.fillStyle=C.last;g.globalAlpha=kind==='last-square'?.35:.28;g.fillRect(0,0,128,128);}
      else if(kind==='calm'){g.strokeStyle=C.legal;g.lineWidth=disc?128*.09:7;g.beginPath();g.arc(64,64,disc?128*.45:56,0,Math.PI*2);g.stroke();}
      else drawMark(g,128,kind==='impact'?'select':kind,night?'night':'day',disc);
      ctx.drawImage(tile,i%4*128,Math.floor(i/4)*128);
    }
  });
}
// Cached UiText word or win banner.
export function wordTexture(t,style,tier) {
  const scale=tier>=2?1:.5,W=512*scale,H=200*scale;
  return canvasTexture('word:'+uiPlain(t)+':'+style+':'+scale,W,H,ctx=>{
    if(style!=='banner'){ctx.drawImage(drawEffectWord(t,style,scale),0,0);return;}
    ctx.fillStyle='#F6B93B';ctx.fillRect(20*scale,8*scale,W-40*scale,H-16*scale);ctx.strokeStyle='#CF2B1B';ctx.lineWidth=6*scale;ctx.strokeRect(27*scale,12*scale,W-54*scale,H-24*scale);ctx.fillStyle='#7A4A2A';ctx.fillRect(0,0,W,14*scale);ctx.fillRect(0,H-14*scale,W,14*scale);ctx.fillStyle='#2A1B17';ctx.font='800 '+(92*scale)+'px "Baloo 2"';ctx.textAlign='center';ctx.textBaseline='middle';ctx.translate(W/2,H/2+6*scale);ctx.transform(1,0,-.12,1,0,0);drawUiText(ctx, t, 0, 0, W-70*scale);
  });
}
export function dustTexture() {
  return canvasTexture('dust',64,64,ctx=>{const g=ctx.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,.8)');g.addColorStop(.4,'rgba(255,255,255,.5)');g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);});
}
export function tubeTexture(){return canvasTexture('paper-tube',128,512,(ctx,w,h)=>{ctx.fillStyle='#C8321F';ctx.fillRect(0,0,w,h);ctx.fillStyle='#F2B53A';ctx.fillRect(0,h*.25,w,h*.1);ctx.fillStyle='#FFF1DC';ctx.fillRect(0,0,w,h/30);});}
// Instance atlas UVs: separate from world geometry so one draw covers every face/mark.
export function installAtlas(material, columns, rows) {
  material.onBeforeCompile = shader => {
    shader.vertexShader='attribute vec2 atlasCell;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv=(uv+atlasCell)/vec2('+columns+'.0,'+rows+'.0);\n#endif\n#ifdef USE_EMISSIVEMAP\nvEmissiveMapUv=(uv+atlasCell)/vec2('+columns+'.0,'+rows+'.0);\n#endif');
  };
  material.customProgramCacheKey=()=> 'board-atlas-'+columns+'x'+rows;
}
