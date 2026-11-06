import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const project = new URL('../../', import.meta.url);
const digest = b => createHash('sha256').update(b).digest('hex');
const need = (condition, message) => { if (!condition) throw new Error(message); };
const shapeNames = ['balls','blocks','cubes','discs','drizzle','ice','layer','line','liquid','nest','phin','pile','pillows','rafts','rings','rolls','side','slices','sprinkle','squares','stick','strips'];
const indices = { T3:3, T2:2, T2M:2, T1:1, T0:0 };

// All source I/O belongs to this offline generator. Runtime receives the table.
export function generateG4Look(input, { root = project } = {}) {
  const hashes = {};
  const read = p => { const bytes = fs.readFileSync(path.join(input, p)); hashes[p] = digest(bytes); return bytes.toString('utf8'); };
  const json = p => JSON.parse(read(p));
  const kitchen = json('D5/data/kitchen.json'), games = json('D5/data/minigames.json');
  const budgets = json('D5/data/budgets.json'), ids = json('g4_id_map.json');
  const layouts = json('D3/data/layouts.json'), materials = json('D3/data/materials.json');
  const glyphs = json('D5/data/icons_d5.json');
  read('D1/counter-excerpt.md');
  const roomSource = fs.readFileSync(new URL('js/shared/interior.js', root), 'utf8');
  const match = roomSource.match(/export const ROOM_BUDGETS\s*=\s*(\[[^;]+\])/);
  need(match, 'ROOM_BUDGETS missing');
  const rooms = JSON.parse(match[1].replace(/([a-zA-Z]+):/g, '"$1":'));
  const sprite = fs.readFileSync(new URL('assets/v2/d2-icons.svg', root), 'utf8');
  need(kitchen.foods.length === 30 && ids.rows.length === 30, 'canonical count');
  need(Object.keys(kitchen.stations).length === 16, 'station count');
  need(kitchen.rieu.stages.length === 5 && kitchen.phin.stages.length === 6, 'stage count');
  const anchors = {};
  for (const [shopId, shop] of Object.entries(layouts.shops)) for (const rect of shop.rects) {
    const stationId = rect.o?.station || (shopId === 'tra_da' && rect.id === 'urn' ? 'pha_tra' : null);
    if (!stationId || !kitchen.stations[stationId]) continue;
    const work = kitchen.stations[stationId].workRect;
    anchors[stationId] = { shopId, fixtureId:rect.id, fixture:rect.key, x:rect.x + rect.w/2, y:0, z:rect.z + rect.d/2,
      yaw:work[0] > rect.w && work[0] <= rect.d ? Math.PI/2 : 0, footprint:[rect.w,rect.d] };
  }
  const looks = Object.fromEntries(Object.entries(kitchen.states.plating).map(([id, description], i) => [id, {
    word:['Tạm được','Ổn','Khéo','Rất khéo'][i], shape:['dash','ring','check','check-disc'][i], description
  }]));
  const foods = kitchen.foods.map((food, i) => {
    const row = ids.rows.find(r => r.slot === food.slot);
    need(row && row.slot === i+1 && (row.id === food.id || row.legacyId === food.id), 'canonical slot '+food.id);
    const iconHref = `assets/v2/d2-icons.svg#d2-${food.icon}`;
    need(sprite.includes(`id="d2-${food.icon}"`), 'G16a symbol '+food.icon);
    need(kitchen.vessels[food.vessel], 'vessel '+food.vessel);
    for (const p of food.parts) {
      need(shapeNames.includes(p.shape), 'part '+p.shape);
      for (const token of p.token.match(/fd\.[a-z_]+/g) || []) need(kitchen.tokens[token], 'token '+token);
    }
    for (const id of food.steps) need(kitchen.stations[id], 'station '+id);
    return { ...food, id:row.id, iconHref, looks:Object.fromEntries(Object.keys(looks).map(k => [k,k])) };
  });
  const jobs = Object.fromEntries(games.jobs.map(j => [j.id, {
    name:foods.find(f => f.id === j.id)?.vi || 'Phụ bếp', iconHref:`assets/v2/d2-icons.svg#d2-${j.icon}`,
    stations:j.camera.stations || Object.entries(kitchen.stations).filter(([,s])=>s.job===j.id).map(([id])=>id), loop:j.loop, gauges:j.gauges, controls:j.controls, sfx:j.sfx || []
  }]));
  const stations=Object.fromEntries(Object.entries(kitchen.stations).map(([id,s])=>[id,{...s,
    camera:games.frame.cameras[games.jobs.find(j=>j.id===s.job).camera.default],
    dynamic:s.dynamic.flatMap(p=>p==='vessels'?['vs.to','vs.dia']:[p]),
    name:jobs[s.job]?.controls.touch.map.tabs?.split(' · ')[jobs[s.job].stations.indexOf(id)]||id.replaceAll('_',' ')
  }]));
  const symbols = glyphs.icons.map(g => {
    need(/^(?:rieu-|heat-|drip-|light-)[a-z-]+$/.test(g.id), 'food glyph '+g.id);
    const svg = read(`D5/${g.file}`), m = svg.match(/^<svg\b([^>]*)>([\s\S]*?)<\/svg>\s*$/);
    need(m && !/<(?:text|tspan|script|style|image|foreignObject)\b|\bon\w+\s*=|\bhref\s*=/i.test(svg), 'unsafe vector '+g.id);
    const attrs = [...m[1].matchAll(/([\w:-]+)="([^"]*)"/g)].filter(a => !['xmlns','width','height','id'].includes(a[1])).map(a => `${a[1]}="${a[2]}"`).join(' ');
    return `<symbol id="fd-${g.id}" ${attrs}>${m[2]}</symbol>`;
  });
  const rieu = { ...kitchen.rieu, stages:kitchen.rieu.stages.map(s => ({ ...s, glyph:`fd-rieu-${s.id.replaceAll('_','-')}` })) };
  const room = Object.fromEntries(Object.entries(indices).map(([profile, i]) => {
    const authored = layouts.budgets.room[profile === 'T2M' ? 'T2' : profile];
    need(rooms[i].calls === authored.calls && rooms[i].triangles === authored.tris, 'D3 room contract '+profile);
    return [profile, rooms[i]];
  }));
  const table = { version:1, source:{ package:'D5 / G4b revision 2', hashes, roomSourceHash:digest(roomSource), dishSpriteHash:digest(sprite) },
    tokens:kitchen.tokens, vessels:kitchen.vessels, cookware:kitchen.cookware, bepLine:kitchen.bepLine,
    stations, anchors, materials:{ classes:materials.classes, colours:Object.fromEntries(Object.entries(materials.colours).filter(([id])=>['m.inox','m.alu','m.black','m.steel','wd.light','wd.mid','wd.dark','fb.teal','fb.cream','g.tint','g.clear','l.warm','l.tube','l.amber'].includes(id))) }, ramps:kitchen.ramps, rieu, phin:kitchen.phin, states:kitchen.states, looks, partShapes:shapeNames, foods,
    jobs, frame:games.frame, budgets:{ profiles:budgets.classes.profiles, interior:budgets.classes.interior, room, roomProfileIndex:indices,
      roomDesignTarget:layouts.budgets.room.designTarget, tier0Drop:budgets.tier0Drop } };
  const resolveColour = (_key,value) => typeof value==='string' ? value.replace(/\bs\.([a-z]+)/g,(_all,suffix)=>materials.colours['wd.'+suffix] || _all) : value;
  return { 'content/v2/jobs_food_look.json':JSON.stringify(table,resolveColour,2)+'\n',
    'assets/v2/food/food-glyphs.svg':`<svg xmlns="http://www.w3.org/2000/svg">\n${symbols.join('\n')}\n</svg>\n` };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const args = process.argv.slice(2), index = args.indexOf('--input');
    need(index >= 0 && args[index+1], 'Usage: node tools/v2/gen_g4_look.mjs --input <attachment> [--check]');
    const outputs = generateG4Look(path.resolve(args[index+1]));
    const outIndex=args.indexOf('--out'),destination=outIndex>=0?path.resolve(args[outIndex+1]):fileURLToPath(project);
    for (const [p, bytes] of Object.entries(outputs)) {
      const url = path.join(destination,p);
      if (args.includes('--check')) need(fs.existsSync(url) && fs.readFileSync(url,'utf8') === bytes, 'OUTDATED '+p);
      else { fs.mkdirSync(path.dirname(url),{recursive:true}); fs.writeFileSync(url,bytes); }
      console.log(`PASS ${args.includes('--check') ? 'check' : 'write'} ${p} ${digest(bytes)}`);
    }
  } catch (error) { console.error(error.message); process.exitCode=1; }
}
