// Deterministic D9 site extraction. Prints the complete, import-free site module.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ROOT = new URL('../../', import.meta.url);
const read = p => fs.readFileSync(new URL(p, ROOT), 'utf8');
const coastPath = 'docs/v2/design/D9/data/coast.json';
const landmarksPath = 'docs/v2/design/D9/data/landmarks.json';
const coast = JSON.parse(read(coastPath)), landmarks = JSON.parse(read(landmarksPath));
const beach = coast.beaches.find(b => b.id === 'ds_beach_khu2');
const landmark = landmarks.landmarks.find(l => l.id === 'ds_lm_ben_nghieng');
const unit = a => a.map(x => x / Math.hypot(...a));
const clearance = (a, g) => Math.abs((a[0]-g.root[0])*g.dir[1]-(a[1]-g.root[1])*g.dir[0])/Math.hypot(...g.dir);
const candidates = beach.coastline.filter(a => beach.groynesProposal.every(g => clearance(a,g) >= 30));
candidates.sort((a,b) => Math.hypot(a[0]-landmark.pos[0],a[1]-landmark.pos[1])-Math.hypot(b[0]-landmark.pos[0],b[1]-landmark.pos[1]));
if (!candidates.length) throw Error('no coastline sample clears every groyne by 30 m');
const sample = candidates[0], anchor = sample.slice(0,2), axis = unit(sample.slice(2));
const backLine = anchor.map((v,i) => v-beach.widthM*axis[i]);
const lateral = [axis[1],-axis[0]];
const nearest = [...beach.groynesProposal].sort((a,b) => clearance(sample,a)-clearance(sample,b))[0];
const side = Math.sign(-((nearest.root[0]-anchor[0])*lateral[0]+(nearest.root[1]-anchor[1])*lateral[1]));
const pts = coast.profiles[beach.profile].pts;
const crossing = pts.findIndex((p,i) => i>0 && p[1]<=1 && pts[i-1][1]>1);
if (crossing<1) throw Error('profile does not cross +1 m');
const [a,b] = [pts[crossing-1],pts[crossing]];
const profileCoastS = a[0]+(1-a[1])*(b[0]-a[0])/(b[1]-a[1]);
const SITE = { anchor, axis, backLine, side, widthM: beach.widthM, seaY: coast.seaLevelY,
  clearanceM: 30, groyneClearanceM: beach.groynesProposal.map(g=>clearance(sample,g)),
  profileCoastS, profileScale: beach.widthM/profileCoastS, profilePts: pts };
const origin = (kind, path, field) => ({kind,path,field});
const SOURCES = {
  anchor: origin('osm_geometry',coastPath,`beaches.ds_beach_khu2.coastline[${beach.coastline.indexOf(sample)}][0:2]`),
  axis: origin('osm_geometry',coastPath,'beaches.ds_beach_khu2.coastline[12][2:4], normalized'),
  backLine: origin('d9',coastPath,'anchor - widthM * axis'),
  side: origin('design',coastPath,'lateral sign away from nearest groyne centreline'),
  widthM: origin('d9',coastPath,'beaches.ds_beach_khu2.widthM'),
  seaY: origin('d9',coastPath,'seaLevelY'),
  clearanceM: origin('design','M2L5 task 1','minimum perpendicular clearance 30 m'),
  groyneClearanceM: origin('osm_geometry',coastPath,'distance to groynesProposal root/dir centrelines'),
  profileCoastS: origin('d9',coastPath,'bp_wide_groynes interpolated y=+1'),
  profileScale: origin('d9',coastPath,'profileFit: widthM / profileCoastS; seaward slopes unchanged'),
  profilePts: origin('d9',coastPath,'profiles.bp_wide_groynes.pts'),
  dimensions: {
    ramp: origin('d9',landmarksPath,'look.massing: width 6, length 40, slope 1/8'),
    jetty: origin('d9',landmarksPath,'look.massing: length 25, width 4'),
    stele: origin('d9',landmarksPath,'look.massing: width 1.2, depth 0.3, height 2.0'),
    plinth: origin('d9',landmarksPath,'look.massing: width 3, depth 3'),
    budget: origin('d9',landmarksPath,'budget: T3 8000, T1 3000, calls 3'),
    algaeY: origin('d9',landmarksPath,'look.surface: world y below +0.6'),
    concreteColour: origin('d9','docs/v2/design/D9/data/materials_coast.json','prop.tetrapod_concrete: #A39C8C'),
    algaeColour: origin('d9','docs/v2/design/D9/data/materials_coast.json','ground.rock_wet: #4E4A3E'),
    rampDetail: origin('design','M2L5 task 2a','slab .25; kerb .25 x .30; clearance .15; ribs every .6; filled side webs follow profileY'),
    jettyDetail: origin('design','M2L5 task 2b','deck +1.6; slab .35; beam .30; three .15 steps; piles to -1.5 every 5 x two rows; four bollards'),
    plinthDetail: origin('design','M2L5 task 2c','height .45 in two .225 treads, upper width 2.6; centre s -6, l side*5.5; granite #4A4A48; .04 chamfer/cap'),
    lamps: origin('design','M2L5 task 2d','two lamps s -1.5, l +/-4, 6 m poles; emissive heads and plinth uplight'),
    collision: origin('design','M2L5 task 2f','solid 2.45; lamp radius .15; bollard radius .2; no ramp/jetty solid'),
    integration: origin('design','M2L5 task 2g','sign 3 m landward; boat 6 m beyond jetty head; parapet gap 6 m'),
    title: origin('d9',landmarksPath,'name and facts date 13/5/1955; OQ7 permits only the game-drawn place title/date'),
    presentation: origin('design','M2L5 presentation','atlas inset .012, span .476; title face .005 forward; plinth night wash .001 above tread; fixed grain, trim and lamp diffuser styling'),
    atlas: origin('design','M2L5 task 2e','1024 high / 512 low, four equal regions; deterministic grain and .6 m rib texture'),
    details: origin('design','M2L5 procedural detail','pile .34 square with .05 chamfers; ladder .35 wide at s 62, rails .035; bollard .16 radius, .55 high; ribs .018 high, .04 long; lamp cap .5 x .08 x .9; diffuser .44 x .12 x .82; same atlas on night title wash'),
  },
};
const hashes = ['docs/v2/design/D9/SPEC.md',landmarksPath,coastPath].map(p => `// D9 sha256 ${createHash('sha256').update(read(p)).digest('hex')}  ${p}`).join('\n');
const output = `// Generated: node tools/lm/m2l5_site.mjs > js/lm/ds_ben_nghieng_site.js\n${hashes}\n// Coordinates are metres; +X east, +Z south, sea datum y=0.\nfunction freeze(value) {\n  if (value && typeof value === 'object') { for (const v of Object.values(value)) freeze(v); Object.freeze(value); }\n  return value;\n}\nexport const SITE = freeze(${JSON.stringify(SITE,null,2)});\nexport const SOURCES = freeze(${JSON.stringify(SOURCES,null,2)});\n\n// s is metres seaward of the back line, l is kit-local +X.\nexport function toWorld(s, l = 0) {\n  const [nx,nz] = SITE.axis;\n  return [SITE.backLine[0]+s*nx+l*nz, SITE.backLine[1]+s*nz-l*nx];\n}\nexport function toLocal(x, z) {\n  const dx=x-SITE.backLine[0], dz=z-SITE.backLine[1], [nx,nz]=SITE.axis;\n  return [dx*nx+dz*nz, dx*nz-dz*nx];\n}\nexport function profileY(s) {\n  // Scale only the landward band. Beyond OSM +1, preserve the D9 slopes.\n  const t=s<=SITE.widthM?s/SITE.profileScale:SITE.profileCoastS+s-SITE.widthM;\n  const p=SITE.profilePts;\n  if(t<=p[0][0])return p[0][1];\n  for(let i=1;i<p.length;i++)if(t<=p[i][0]) {\n    const a=p[i-1],b=p[i];return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0]);\n  }\n  return p.at(-1)[1];\n}\n`;
const file = new URL('js/lm/ds_ben_nghieng_site.js', ROOT);
if (process.argv.includes('--check')) {
  if (!fs.existsSync(file) || fs.readFileSync(file,'utf8') !== output) { console.error('M2L5 site differs: regenerate with the header command');process.exitCode=1; }
  else console.log('M2L5 site: reproducible');
} else process.stdout.write(output);
