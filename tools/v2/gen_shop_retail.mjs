#!/usr/bin/env node
// Compile only the D3 retail family. Generated runtime data has no dependencies.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const TYPES = ['tap_hoa', 'sap_cho', 'quan_ao'];
const FLOOR_RECIPES = {san_men_60: 'ceramic', san_xi_mang: 'concrete', san_da_mai: 'terrazzo'};
const CLASSES = ['matte', 'wood', 'fabric', 'plastic', 'metal', 'glass', 'emit', 'decal', 'finish'];
const fail = detail => { throw TypeError('invalid_d3_retail: ' + detail); };
const object = (value, at) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(at + ' must be an object');
  return value;
};
const array = (value, at) => { if (!Array.isArray(value)) fail(at + ' must be an array'); return value; };
const text = (value, at) => { if (typeof value !== 'string' || !value) fail(at + ' must be a nonempty string'); return value; };
const finite = (value, at) => { if (!Number.isFinite(value)) fail(at + ' must be finite'); return value; };
const positive = (value, at) => { if (!(finite(value, at) > 0)) fail(at + ' must be positive'); return value; };
const level = (value, at) => { if (!Number.isInteger(value) || value < 1 || value > 4) fail(at + ' must be a level 1..4'); };
function vector(value, length, at, sizes = false) {
  if (array(value, at).length !== length) fail(at + ' has the wrong length');
  value.forEach((n, i) => (sizes ? positive : finite)(n, `${at}[${i}]`));
}
function options(value, at) {
  object(value, at);
  if (value.level !== undefined) level(value.level, at + '.level');
  if (value.y !== undefined) finite(value.y, at + '.y');
  if (value.h !== undefined) positive(value.h, at + '.h');
  if (value.rot !== undefined && ![0, 90, 180, 270].includes(value.rot)) fail(at + '.rot must be 0/90/180/270');
}
function unique(rows, at, idOf = row => row.id) {
  const seen = new Set();
  for (const row of rows) {
    const id = text(idOf(row), at + '.id');
    if (seen.has(id)) fail(at + ': duplicate id ' + id);
    seen.add(id);
  }
}
function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(k => [k, stable(value[k])]));
  return value;
}
const literal = value => JSON.stringify(stable(value));

export function generateRetailData({sourceDir, out}) {
  text(sourceDir, '--source-dir'); text(out, '--out');
  const files = {}, sourceHashes = {};
  for (const name of ['layouts', 'props', 'materials', 'furniture']) {
    const rel = `data/${name}.json`, bytes = fs.readFileSync(path.join(sourceDir, rel));
    sourceHashes[rel] = createHash('sha256').update(bytes).digest('hex');
    try { files[name] = object(JSON.parse(bytes.toString('utf8')), rel); }
    catch (error) { fail(rel + ': ' + error.message); }
  }
  const {layouts, props, materials, furniture} = files;
  const classes = object(materials.classes, 'materials.classes'), colours = object(materials.colours, 'materials.colours');
  for (const cls of CLASSES) {
    const row = object(classes[cls], 'materials.classes.' + cls);
    text(row.three, 'materials.classes.' + cls + '.three');
    for (const key of ['roughness', 'metalness']) if (row[key] !== undefined && !(Number.isFinite(row[key]) && row[key] >= 0 && row[key] <= 1)) fail(`materials.classes.${cls}.${key}`);
  }
  for (const [token, value] of Object.entries(colours)) if (!/^#[0-9a-f]{6}$/i.test(value)) fail('materials.colours.' + token);
  const colour = (value, at) => {
    if (typeof value !== 'string' || !(Object.hasOwn(colours, value) || /^#[0-9a-f]{6}$/i.test(value))) fail(at + ': undefined colour ' + value);
  };
  for (const token of ['w.cream', 'm.alu', 'f.concrete', 'g.tint', 'g.clear', 'paper']) colour(token, 'shell colour');
  function part(p, at) {
    object(p, at);
    if (!['b', 'c', 'p'].includes(p.t)) fail(at + '.t');
    vector(p.p, 3, at + '.p'); vector(p.s, p.t === 'p' ? 2 : 3, at + '.s');
    if (p.t === 'c') {
      if (p.s[0] < 0 || p.s[1] <= 0 || p.s[2] <= 0) fail(at + '.s cylinder radii/height');
    } else if (p.s.some(n => n <= 0)) fail(at + '.s must be positive');
    if (!CLASSES.includes(p.m ?? 'matte') || !Object.hasOwn(classes, p.m ?? 'matte')) fail(at + '.m');
    colour(p.c ?? 'paper', at + '.c');
    for (const axis of ['rx', 'ry', 'rz']) if (p[axis] !== undefined) finite(p[axis], at + '.' + axis);
    if (p.note !== undefined && typeof p.note !== 'string') fail(at + '.note');
  }
  const allParts = object(props.parts, 'props.parts');
  object(props.seatGroups, 'props.seatGroups');
  const allShops = object(layouts.shops, 'layouts.shops'), items = array(furniture.items, 'furniture.items');
  const shops = {}, parts = {}, finishes = {};
  for (const type of TYPES) {
    const shop = object(allShops[type], 'shops.' + type);
    if (shop.type !== type) fail('shops.' + type + '.type');
    const at = 'shops.' + type;
    for (const key of ['W', 'D', 'H']) positive(shop[key], at + '.' + key);
    if (!Object.hasOwn(object(layouts.lights?.rigs, 'lights.rigs'), shop.light)) fail(at + '.light');
    const rects = array(shop.rects, at + '.rects'); unique(rects, at + '.rects');
    for (const r of rects) {
      const rat = at + '.rects.' + r.id;
      text(r.prop, rat + '.prop'); options(r.o, rat + '.o');
      finite(r.x, rat + '.x'); finite(r.z, rat + '.z'); positive(r.w, rat + '.w'); positive(r.d, rat + '.d');
      if (r.o.group !== undefined || r.o.kind === 'seats') fail(rat + ': no seat-group recipe in this retail family');
      if (r.prop === 'decor' || r.o.kind === 'zone') continue;
      text(r.key, rat + '.key');
      if (r.key !== `${r.prop}@${r.w}x${r.d}${r.o.h === undefined ? '' : 'x' + r.o.h}`) fail(rat + '.key does not match prop/size');
      const recipe = array(allParts[r.key], 'props.parts.' + r.key);
      if (!recipe.length) fail('props.parts.' + r.key + ' is empty');
      recipe.forEach((p, i) => part(p, `props.parts.${r.key}[${i}]`));
      parts[r.key] = recipe;
    }
    const points = array(shop.points, at + '.points'); unique(points, at + '.points');
    for (const p of points) {
      const pat = at + '.points.' + p.id;
      text(p.act, pat + '.act'); options(p.o, pat + '.o');
      for (const key of ['x', 'z', 'yaw']) finite(p[key], pat + '.' + key);
    }
    const walls = array(shop.walls, at + '.walls'); unique(walls, at + '.walls', w => w?.[0]);
    for (const w of walls) {
      if (!Array.isArray(w) || w.length !== 8 || !['B', 'L'].includes(w[2])) fail(at + '.walls row');
      text(w[1], at + '.walls.prop'); options(w[7], at + '.walls.options');
      for (const n of w.slice(3, 7)) finite(n, at + '.walls interval');
      if (!(w[3] >= 0 && w[4] > w[3] && w[4] <= (w[2] === 'B' ? shop.W : shop.D) && w[5] >= 0 && w[6] > w[5] && w[6] <= shop.H)) fail(at + '.walls interval');
      if (!(w[1].startsWith('slot:') || ['decal', 'wall_mirror'].includes(w[1]))) fail(at + '.walls missing recipe: ' + w[1]);
      if (w[1] === 'wall_mirror' && w[2] !== 'B') fail(at + '.walls: retail mirror belongs on the back wall');
    }
    const levels = object(shop.levels, at + '.levels');
    if (Object.keys(levels).sort().join(',') !== '1,2,3,4') fail(at + '.levels must contain exactly 1..4');
    for (let L = 1; L <= 4; L++) {
      const l = object(levels[L], at + '.levels.' + L), seats = array(l.seatList, at + '.seatList');
      unique(seats, at + '.seatList');
      if (!Number.isInteger(l.seats) || l.seats !== seats.length || seats.length) fail(at + ': retail seatList must match the empty authored seating');
      for (const key of ['helpers', 'decorFloor', 'decorWall']) if (!Number.isInteger(l[key]) || l[key] < 0) fail(at + '.levels.' + L + '.' + key);
      if (points.filter(p => p.act === 'enter' && (p.o.level ?? 1) <= L).length !== 1) fail(at + ': exactly one entrance required at L' + L);
    }
    for (const kind of ['wall', 'floor']) {
      const id = text(shop[kind + 'Finish'], at + '.' + kind + 'Finish');
      const matches = items.filter(i => i?.id === id);
      if (matches.length !== 1) fail('furniture: missing/duplicate finish ' + id);
      const row = matches[0], flags = object(row.flags, 'furniture.' + id + '.flags');
      if (row.family !== 'finish' || row.mount !== 'finish' || flags.finish !== kind) fail('furniture.' + id + ': wrong finish type');
      colour(flags.colour, 'furniture.' + id + '.flags.colour');
      array(row.parts, 'furniture.' + id + '.parts').forEach((p, i) => part(p, `furniture.${id}.parts[${i}]`));
      if (kind === 'floor' && !Object.hasOwn(FLOOR_RECIPES, id)) fail('furniture.' + id + ': missing floor recipe');
      finishes[id] = kind === 'floor' ? {...row, recipe: FLOOR_RECIPES[id]} : row;
    }
    shops[type] = shop;
  }
  const cyl = object(layouts.budgets?.cyl, 'budgets.cyl');
  for (const [tier, segments] of [6, 8, 10, 12].entries()) if (cyl['T' + tier] !== segments) fail('budgets.cyl.T' + tier);
  const lights = object(layouts.lights, 'lights'), camera = object(layouts.camera, 'camera');
  const data = {materials: {classes, colours}, props: {parts}, budgets: {cyl}, lights, camera, sourceHashes};
  const output = `// Generated by tools/v2/gen_shop_retail.mjs from the approved D3 retail projection. Do not edit.\n\n` +
`const deepFreeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const child of Object.values(value))deepFreeze(child);Object.freeze(value);}return value;};
export const SHOP_KIT_DTO=Object.freeze({version:1,units:'m',yaw:'deg',ownership:'kit'});
export const SHOP_KIT_TYPES=Object.freeze(${literal(TYPES)});
export const KIT_DATA=deepFreeze(${literal(data)});
const SHOPS=deepFreeze(${literal(shops)});
const FINISHES=deepFreeze(${literal(finishes)});
export function getShopKitLayout(shopType,level){
  if(typeof shopType!=='string'||!SHOP_KIT_TYPES.includes(shopType)||!Number.isInteger(level)||level<1||level>4)throw TypeError('invalid_shop_kit');
  const shop=SHOPS[shopType],{W,D,H}=shop,active=o=>(o?.level??1)<=level;
  const rects=shop.rects.filter(r=>active(r.o)),walls=shop.walls.filter(w=>active(w[7]));
  const points=shop.points.filter(p=>active(p.o)).map(p=>({id:p.id,act:p.act,x:p.x,y:p.o.y??0,z:p.z,yaw:p.yaw,o:p.o}));
  const solids=rects.filter(r=>r.prop!=='decor'&&!['seats','zone'].includes(r.o.kind)&&KIT_DATA.props.parts[r.key]?.some(p=>p.m!=='decal'))
    .map(r=>({id:r.id,x:r.x,z:r.z,w:r.w,d:r.d,yaw:r.o.rot??0}));
  return deepFreeze({version:1,units:'m',yaw:'deg',shopType,designType:shopType,level,room:{W,D,H},bounds:{min:[-2,0,0],max:[W,H,D]},
    entry:points.find(p=>p.act==='enter'),points,seats:shop.levels[level].seatList,rects,walls,solids,
    finish:{wall:FINISHES[shop.wallFinish],floor:FINISHES[shop.floorFinish]},light:shop.light});
}
`;
  // All parsing, selection, validation and serialization precede the only write.
  fs.writeFileSync(out, output);
  return {types: [...TYPES], props: Object.keys(parts).length, bytes: Buffer.byteLength(output), sourceHashes};
}

function main(args) {
  const values = {};
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i];
    if (!['--source-dir', '--out'].includes(key) || Object.hasOwn(values, key) || !args[i + 1] || args[i + 1].startsWith('--')) fail('usage: --source-dir <D3> --out <file>');
    values[key] = args[i + 1];
  }
  console.log('NX52_GENERATED ' + JSON.stringify(generateRetailData({sourceDir: values['--source-dir'], out: values['--out']})));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
