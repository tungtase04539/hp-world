// G23: extrait D3, sans modifier la source. Output is relative to the caller's cwd.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const input = process.argv[2];
if (!input || process.argv.length !== 3) throw Error('Usage: node tools/v2/gen_special_g23.mjs <D3/data>');
const names = ['layouts', 'props', 'materials'];
const raw = Object.fromEntries(names.map(n => [n, fs.readFileSync(path.join(input, n + '.json'))]));
const [layouts, props, materials] = names.map(n => JSON.parse(raw[n]));
const hashes = Object.fromEntries(names.map(n => [n + '.json', createHash('sha256').update(raw[n]).digest('hex')]));
const prune = value => Array.isArray(value) ? value.map(prune) : value && typeof value === 'object'
  ? Object.fromEntries(Object.entries(value).filter(([k]) => k !== 'points_').map(([k,v]) => [k,prune(v)])) : value;
const header = '// SINH TỰ ĐỘNG bởi tools/v2/gen_special_g23.mjs từ Claude Design D3 (05/11/2026) — ĐỪNG SỬA TAY.';
for (const [file, field] of [['chosat','market'], ['nhahat','theatre']]) {
  const record = prune(layouts[field]), refs = new Set(), groups = new Set();
  function collect(v) {
    if (!v || typeof v !== 'object') return;
    if (typeof v.key === 'string') refs.add(v.key);
    if (typeof v.prop === 'string') refs.add(v.prop);
    if (typeof v.group === 'string') groups.add(v.group);
    if (Array.isArray(v) && typeof v[1] === 'string') refs.add(v[1]);
    for (const c of Object.values(v)) collect(c);
  }
  collect(record);
  const parts = Object.fromEntries(Object.entries(props.parts).filter(([k]) => refs.has(k) || refs.has(k.split('@')[0])).sort(([a],[b]) => a.localeCompare(b,'en')));
  const seatGroups = Object.fromEntries(Object.entries(props.seatGroups).filter(([k]) => groups.has(k)).sort(([a],[b]) => a.localeCompare(b,'en')));
  const common = {frame:layouts.frame, camera:layouts.camera, lights:layouts.lights, budgets:{[field]:layouts.budgets[field], cyl:layouts.budgets.cyl}};
  const referenced = JSON.stringify({record,parts,common});
  const classes = Object.fromEntries(Object.entries(materials.classes).filter(([k]) => new RegExp('\\b' + k + '\\b').test(referenced)));
  // Tokens needed by the procedural shell, state overlays, and instanced actors.
  const renderingTokens=['w.cream','w.mint','w.sky','fb.grey','fb.indigo','fb.petal','fb.teal','fb.phuong','fb.sun','fb.cream','fb.velvet','wd.light','wd.dark','wd.mid','m.brass','m.iron_green','m.steel','m.inox','m.black','paper','ink','g.tint','g.clear','f.marble_cream','f.marble_ochre','l.stage','l.stage_teal','l.stage_red','l.amber'];
  const colours = Object.fromEntries(Object.entries(materials.colours).filter(([k]) => referenced.includes(k)||renderingTokens.includes(k)));
  const data = {...common,[field]:record,props:{parts,seatGroups},materials:{classes,colours},sourceHashes:hashes};
  const content = `${header}\n// SHA256 ${JSON.stringify(hashes)}\nexport const DATA = Object.freeze(${JSON.stringify(data)});\nconst freeze = v => {if(v && typeof v === 'object' && !Object.isFrozen(v)) Object.freeze(v); if(v && typeof v === 'object') for(const c of Object.values(v)) if(c && typeof c === 'object' && !Object.isFrozen(c)) freeze(c); return v;};\nfreeze(DATA);\n`;
  const dir = path.resolve('js/interior/special');
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'data_' + file + '.js'),content);
  console.log(`data_${file}.js: ${Buffer.byteLength(content)} bytes`);
}
