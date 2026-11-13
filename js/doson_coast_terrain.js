// Pure, unregistered shore decorator. M2d owns opt-in attachment and meshes.
// Shared pure geometry for the offline compiler and the unregistered decorator.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = v => {const t = clamp(v, 0, 1); return t * t * (3 - 2 * t);};
const mix = (a, b, t) => a + (b - a) * t;
export function profileHeight(knots, offset) {
  if (offset <= knots[0][0]) return knots[0][1];
  for (let i = 1; i < knots.length; i++) {
    const a = knots[i - 1], b = knots[i];
    if (offset <= b[0]) return mix(a[1], b[1], (offset - a[0]) / (b[0] - a[0]));
  }
  return knots.at(-1)[1];
}

const cross = (ax, az, bx, bz) => ax * bz - az * bx;
const normal = p => {const length = Math.hypot(p[2], p[3]); return [p[2] / length, p[3] / length];};
// Physical nearest-shore distance, also used by the offline 8 m water grid.
export function shoreNearest(beach, x, z) {
  let best = null;
  for (let i = 1; i < beach.coastline.length; i++) {
    const a = beach.coastline[i - 1], b = beach.coastline[i], tx = b[0] - a[0], tz = b[1] - a[1];
    const t = clamp(((x - a[0]) * tx + (z - a[1]) * tz) / (tx * tx + tz * tz), 0, 1);
    const px = a[0] + t * tx, pz = a[1] + t * tz, dx = x - px, dz = z - pz, distance2 = dx * dx + dz * dz;
    if (best && distance2 >= best.distance2) continue;
    const [anx, anz] = normal(a), [bnx, bnz] = normal(b);
    let nx = mix(anx, bnx, t), nz = mix(anz, bnz, t); const length = Math.hypot(nx, nz); nx /= length; nz /= length;
    best = {distance2, offsetM: (dx * nx + dz * nz < 0 ? -1 : 1) * Math.sqrt(distance2), nx, nz, segment: i - 1, t};
  }
  return best;
}

// Invert P(t,d)=lerp(coastA,coastB,t)+d*lerp(normalA,normalB,t).
// A nearest-point projection onto the unshifted line shortens oblique normal
// probes and clips promenade corners. The ruled strip retains the authored
// normals, the 2.8 m wall toe and widthM at every sample. Overlapping strips
// choose the nearer shore; malformed source topology is exposed by coast_bfs.
export function shoreProjection(beach, x, z) {
  let best = null;
  const points = beach.coastline;
  const accept = (d, t, i, capM = 0) => {
    if (!Number.isFinite(d) || t < -1e-7 || t > 1 + 1e-7) return;
    const a = points[i], b = points[i + 1], px = mix(a[0], b[0], t), pz = mix(a[1], b[1], t);
    const distance2 = (x - px) ** 2 + (z - pz) ** 2;
    if (!best || distance2 < best.distance2 - 1e-8) best = {offsetM: d, distance2, capM, segment: i, t};
  };
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], [nx, nz] = normal(a), [bnx, bnz] = normal(b);
    const vx = x - a[0], vz = z - a[1], tx = b[0] - a[0], tz = b[1] - a[1], dx = bnx - nx, dz = bnz - nz;
    const qa = -cross(nx, nz, dx, dz), qb = cross(vx, vz, dx, dz) - cross(nx, nz, tx, tz), qc = cross(vx, vz, tx, tz);
    const roots = [];
    if (Math.abs(qa) < 1e-10) {if (Math.abs(qb) > 1e-10) roots.push(-qc / qb);}
    else {
      const discriminant = qb * qb - 4 * qa * qc;
      if (discriminant >= -1e-8) {
        const sqrt = Math.sqrt(Math.max(0, discriminant)), q = -.5 * (qb + (qb >= 0 ? sqrt : -sqrt));
        if (q) roots.push(q / qa, qc / q); else roots.push(-qb / (2 * qa));
      }
    }
    for (const d of roots) {
      const wx = tx + d * dx, wz = tz + d * dz, length2 = wx * wx + wz * wz;
      if (length2 < 1e-10) continue;
      const t = ((vx - d * nx) * wx + (vz - d * nz) * wz) / length2;
      accept(d, t, i - 1);
    }
  }
  // End caps taper only along the tangent perpendicular to the endpoint
  // normal. A point on an endpoint normal therefore keeps its full profile.
  for (const end of [0, points.length - 1]) {
    const a = points[end], other = points[end === 0 ? 1 : end - 1], [nx, nz] = normal(a);
    const vx = x - a[0], vz = z - a[1], lateral = cross(vx, vz, nx, nz);
    const toward = cross(other[0] - a[0], other[1] - a[1], nx, nz);
    if (lateral * toward <= 1e-8) accept(vx * nx + vz * nz, end === 0 ? 0 : 1, end === 0 ? 0 : end - 1, Math.abs(lateral));
  }
  return best;
}

export function createCoastTerrain(shore) {
  const beaches = shore.beaches.filter(b => b.coastline.length > 1);
  function locate(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    let best = null;
    for (const beach of beaches) {
      const bounds = beach.bounds;
      if (bounds && (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ)) continue;
      const p = shoreProjection(beach, x, z);
      if (!p || p.offsetM < -beach.inlandM - beach.blendM || p.offsetM > beach.offshoreM || p.capM > beach.blendM) continue;
      if (!best || p.distance2 < best.distance2) best = {...p, beach};
    }
    return best;
  }
  function coastBand(x, z) {
    const hit = locate(x, z);
    return hit ? {inBand: true, beachId: hit.beach.id, profile: hit.beach.profile, offsetM: hit.offsetM}
      : {inBand: false, beachId: null, profile: null, offsetM: null};
  }
  function coastHeight(x, z, base) {
    if (base === null || base === undefined || !Number.isFinite(base)) return base;
    const hit = locate(x, z);
    if (!hit) return base;
    const {beach, offsetM, capM} = hit;
    const weight = smooth((offsetM + beach.inlandM + beach.blendM) / beach.blendM) * (1 - smooth(capM / beach.blendM));
    return mix(base, profileHeight(beach.knots, offsetM), weight);
  }
  return {coastBand, coastHeight, isCoastWater: (x, z) => {const h = coastHeight(x, z, 0); return coastBand(x, z).inBand && h < 0;}};
}

// BEGIN M2A GENERATED SHORE
const SHORE = {"beaches":[{"backLine":[[12395.723,15186.538],[12370.723,15196.538],[12336.763,15230.669],[12318.763,15254.669],[12299.763,15277.669],[12281.763,15301.669],[12262.763,15324.669],[12244.763,15348.669],[12225.763,15371.669],[12206.864,15400.93],[12192.864,15425.93],[12177.864,15450.93],[12163.864,15475.93],[12150.292,15506.36],[12140.292,15532.36],[12130.292,15558.36],[12120.292,15584.36],[12111.802,15616.442],[12106.802,15642.442],[12100.802,15668.442],[12098,15704],[12098,15733],[12098,15762],[12104.841,15794.737],[12109.841,15820.737],[12119.496,15848.171],[12121.581,15848.557],[12117.666,15846.47],[12095.666,15866.47]],"blendM":25,"bounds":{"maxX":12996.222,"maxZ":16480.222,"minX":11532.778,"minZ":14632.778},"coastline":[[12409,15220,0.369,0.93],[12384,15230,0.369,0.93],[12365,15253,0.784,0.62],[12347,15277,0.784,0.62],[12328,15300,0.784,0.62],[12310,15324,0.784,0.62],[12291,15347,0.784,0.62],[12273,15371,0.784,0.62],[12254,15394,0.784,0.62],[12238,15419,0.865,0.502],[12224,15444,0.865,0.502],[12209,15469,0.865,0.502],[12195,15494,0.865,0.502],[12184,15519,0.936,0.351],[12174,15545,0.936,0.351],[12164,15571,0.936,0.351],[12154,15597,0.936,0.351],[12147,15624,0.978,0.21],[12142,15650,0.978,0.21],[12136,15676,0.978,0.21],[12134,15704,1,0],[12134,15733,1,0],[12134,15762,1,0],[12140,15787,0.977,-0.215],[12145,15813,0.977,-0.215],[12153,15835,0.931,-0.366],[12157,15855,0.984,0.179],[12142,15873,0.676,0.737],[12120,15893,0.676,0.737]],"id":"ds_beach_hai_son","inlandM":76,"knots":[[-76,3],[-36,2.6],[-26.471,2.2],[-2.647,1.1],[0,1],[25,0],[37.222,-0.3],[162.222,-2.5],[562.222,-5]],"offshoreM":562.222,"osm":"way/992234116","polygon":[[12123,15851],[12124,15861],[12123,15869],[12120,15893],[12156,15860],[12158,15849],[12147,15821],[12134,15762],[12134,15685],[12151,15606],[12190,15502],[12248,15402],[12384,15230],[12362,15240],[12343,15243],[12322,15247],[12303,15255],[12255,15295],[12225,15334],[12188,15384],[12147,15469],[12132,15519],[12120,15582],[12128,15586],[12125,15598],[12117,15597],[12109,15651],[12106,15706],[12112,15706],[12114,15718],[12107,15720],[12123,15826],[12130,15825],[12134,15836],[12124,15840],[12123,15851]],"profile":"bp_natural","reason":null,"sourceCoastOffsetM":37.778,"status":"osm-samples","wall":false,"wetBandM":25,"widthM":36},{"backLine":[[11634.729,16640.379],[11626.621,16649.678],[11595.3,16667.07],[11581.3,16693.07],[11566.3,16718.07],[11552.3,16744.07],[11538.3,16769.07],[11523.3,16795.07],[11509.3,16820.07],[11506.414,16854.525],[11512.352,16860.371]],"blendM":25,"bounds":{"maxX":12052,"maxZ":17272,"minX":11104,"minZ":16237},"coastline":[[11643,16646,0.827,0.562],[11623,16659,-0.362,0.932],[11604,16672,0.87,0.493],[11590,16698,0.87,0.493],[11575,16723,0.87,0.493],[11561,16749,0.87,0.493],[11547,16774,0.87,0.493],[11532,16800,0.87,0.493],[11518,16825,0.87,0.493],[11513,16847,0.659,-0.753],[11522,16863,0.965,0.263]],"id":"ds_beach_khu1_a","inlandM":22,"knots":[[-22,4],[-10,4],[-9.2,4],[-7.2,1.6],[-2.182,1.2],[0,1],[25,0],[29,-0.3],[104,-2],[384,-5]],"offshoreM":384,"osm":"way/693082800","polygon":[[11496,16841],[11609,16638],[11619,16646],[11614,16655],[11508,16842],[11506,16846],[11496,16841]],"profile":"bp_seawall_narrow","reason":null,"sourceCoastOffsetM":16,"status":"osm-samples","wall":true,"wetBandM":25,"widthM":10},{"backLine":[[11526.541,17497.464],[11509.326,17521.248],[11502.848,17573.548],[11508.848,17599.548],[11512.354,17625.894],[11521.55,17661.92],[11532.55,17689.92],[11543.55,17716.92],[11568.958,17751.042],[11588.958,17771.042],[11604.669,17788.679],[11647.596,17807.369],[11666.78,17814.095],[11690.655,17819.691],[11732.592,17821.619]],"blendM":25,"bounds":{"maxX":12132,"maxZ":18198,"minX":11127,"minZ":17111},"coastline":[[11552,17520,0.749,0.663],[11537,17541,0.814,0.581],[11536,17566,0.975,-0.222],[11542,17592,0.975,-0.222],[11546,17621,0.99,-0.144],[11553,17649,0.925,-0.38],[11564,17677,0.925,-0.38],[11575,17704,0.925,-0.38],[11593,17727,0.707,-0.707],[11613,17747,0.707,-0.707],[11630,17766,0.745,-0.667],[11658,17775,0.306,-0.952],[11678,17782,0.33,-0.944],[11700,17787,0.275,-0.962],[11723,17789,-0.282,-0.959]],"id":"ds_beach_khu1_b","inlandM":46,"knots":[[-46,4],[-34,4],[-33.2,4],[-31.2,1.6],[-9.455,1.2],[0,1],[25,0],[29,-0.3],[104,-2],[384,-5]],"offshoreM":384,"osm":"way/693082797","polygon":[[11586,17786],[11537,17708],[11525,17630],[11521,17556],[11524,17557],[11541,17706],[11618,17803],[11650,17821],[11638,17826],[11622,17824],[11606,17812],[11586,17786]],"profile":"bp_seawall_narrow","reason":null,"sourceCoastOffsetM":16,"status":"osm-samples","wall":true,"wetBandM":25,"widthM":34},{"backLine":[[11798.389,18622.438],[11794.389,18650.438],[11790.389,18679.438],[11788.104,18709.119],[11786.104,18737.119],[11784.104,18765.119],[11784.075,18798.44],[11786.075,18825.44],[11788.075,18853.44],[11789.075,18881.44],[11791.075,18909.44],[11799.064,18945.164],[11806.064,18973.164],[11812.064,19002.164],[11819.064,19031.164],[11826.064,19059.164],[11839.12,19094.68],[11852.12,19119.68],[11864.12,19144.68],[11895.832,19175.09],[11904.791,19195.328],[11921.791,19214.328],[11957.363,19227.951],[11973.36,19236.6]],"blendM":25,"bounds":{"maxX":12406.286,"maxZ":19624.286,"minX":11396.714,"minZ":18200.714},"coastline":[[11838,18628,0.99,0.139],[11834,18656,0.99,0.139],[11830,18685,0.99,0.139],[11828,18712,0.997,0.072],[11826,18740,0.997,0.072],[11824,18768,0.997,0.072],[11824,18796,0.998,-0.061],[11826,18823,0.998,-0.061],[11828,18851,0.998,-0.061],[11829,18879,0.998,-0.061],[11831,18907,0.998,-0.061],[11838,18936,0.973,-0.229],[11845,18964,0.973,-0.229],[11851,18993,0.973,-0.229],[11858,19022,0.973,-0.229],[11865,19050,0.973,-0.229],[11875,19077,0.897,-0.442],[11888,19102,0.897,-0.442],[11900,19127,0.897,-0.442],[11921,19144,0.629,-0.777],[11934,19168,0.73,-0.683],[11951,19187,0.73,-0.683],[11970,19190,0.316,-0.949],[11979,19197,0.141,-0.99]],"id":"ds_beach_khu2","inlandM":50,"knots":[[-50,4],[-40,4],[-39.2,4],[-37.2,2],[-9.073,1.4],[0,1],[25,0],[38,-0.2],[128,-2],[402.286,-5]],"offshoreM":402.286,"osm":"way/693082790","polygon":[[11858,19147],[11809,19023],[11785,18898],[11787,18795],[11796,18772],[11808,18646],[11815,18645],[11805,18771],[11816,18913],[11884,19141],[11929,19188],[11896,19176],[11858,19147]],"profile":"bp_wide_groynes","reason":null,"sourceCoastOffsetM":52,"status":"osm-samples","wall":true,"wetBandM":25,"widthM":40},{"backLine":[],"blendM":25,"coastline":[],"id":"ds_beach_khu3_a","inlandM":20,"knots":[[-20,6],[-14,3.5],[-8.4,2],[0,1],[25,0],[80,-2.5],[222.857,-5]],"offshoreM":222.857,"osm":"way/693082794","polygon":[[12145,19416],[12186,19412],[12242,19429],[12301,19454],[12346,19511],[12285,19465],[12145,19416]],"profile":"bp_cove","reason":"no OSM coastline within 90 m of this beach polygon (OSM beach drawn 167 m from the coastline): M2 checks the shoreline on captures before placing furniture","sourceCoastOffsetM":20,"status":"no-coastline","wall":false,"wetBandM":25,"widthM":14},{"backLine":[[12793.459,19539.74],[12799.459,19510.74],[12806.459,19481.74],[12837.001,19437.635],[12813.044,19570.236],[12866.001,19445.635],[12876.001,19447.635],[12847.044,19599.236],[12869.239,19608.823],[12892.239,19616.823],[12926.18,19616.965],[12943.18,19615.965],[12976.717,19530.721],[12982.296,19541.741],[12984.296,19549.741],[12976.264,19601.526],[12983.264,19596.526],[12970.19,19576.796]],"blendM":25,"bounds":{"maxX":13236.857,"maxZ":19845.857,"minX":12565.143,"minZ":19209.143},"coastline":[[12813,19544,0.977,0.213],[12819,19515,0.977,0.213],[12826,19486,0.977,0.213],[12832,19457,-0.25,0.968],[12826,19555,0.648,-0.762],[12861,19465,-0.25,0.968],[12871,19467,-0.25,0.968],[12860,19584,0.648,-0.762],[12876,19590,0.338,-0.941],[12899,19598,0.338,-0.941],[12925,19597,-0.059,-0.998],[12942,19596,-0.059,-0.998],[12959,19540,-0.886,0.464],[12963,19547,-0.965,0.263],[12965,19555,-0.965,0.263],[12965,19585,-0.563,-0.826],[12972,19580,-0.563,-0.826],[12989,19570,0.941,-0.34]],"id":"ds_beach_khu3_b","inlandM":26,"knots":[[-26,6],[-20,3.5],[-12,2],[0,1],[25,0],[80,-2.5],[222.857,-5]],"offshoreM":222.857,"osm":"way/693082795","polygon":[[12809,19555],[12815,19578],[12829,19592],[12851,19600],[12916,19616],[12949,19611],[12977,19605],[12973,19582],[12948,19597],[12909,19600],[12863,19588],[12811,19544],[12809,19555]],"profile":"bp_cove","reason":null,"sourceCoastOffsetM":20,"status":"osm-samples","wall":false,"wetBandM":25,"widthM":20}],"offsetConvention":"positive seaward from OSM y=+1; negative inland","profileFit":"wall unchanged; dry sand scaled to widthM; 25 m wet slope; deep offsets relative to source y=+1 crossing","profiles":{"bp_cove":{"bands":{"back":[-6,0],"drySand":[0,22],"surf":[42,80],"swash":[36,48],"wetBand":[22,42]},"headlands":"ground.rock_headland both ends, rock platform ground.rock_wet below +0.8","pts":[[-6,6],[0,3.5],[8,2],[20,1],[32,0.2],[42,-0.3],[100,-2.5],[300,-6]]},"bp_natural":{"bands":{"casuarinaBelt":[-40,0],"drySand":[0,45],"surf":[75,130],"swash":[68,82],"wetBand":[45,75]},"pts":[[-40,3],[0,2.6],[10,2.2],[35,1.1],[60,0.2],[75,-0.3],[200,-2.5],[600,-5]]},"bp_seawall_narrow":{"bands":{"drySand":[2.8,22],"promenade":[-12,0],"seawall":[0.8,2.8],"surf":[45,90],"swash":[38,52],"wetBand":[22,45]},"pts":[[-12,4],[0,4],[0.4,4.9],[0.8,4],[2.8,1.6],[12,1.2],[30,0.3],[45,-0.3],[120,-2],[400,-5]]},"bp_wide_groynes":{"bands":{"drySand":[2.8,60],"promenade":[-10,0],"seawall":[0.8,2.8],"surf":[90,150],"swash":[80,98],"wetBand":[60,90]},"groynes":{"lengthM":[50,80],"spacingM":[150,220]},"pts":[[-10,4],[0,4],[0.4,4.9],[0.8,4],[2.8,2],[40,1.4],[70,0.4],[90,-0.2],[180,-2],[500,-5.5]]},"rocky_headland":{"material":"ground.rock_headland above +0.8, ground.rock_wet below; boulders ds_rock_boulder (instanced, 0.6–3 m) on the toe","pts":[[-20,15],[0,6],[6,2],[12,0.6],[20,-0.5],[60,-4]]}},"schema":"hp.doson.shore/1","seaLevelY":0};
// END M2A GENERATED SHORE

const terrain = createCoastTerrain(SHORE);
export function coastHeight(x, z, base) { return terrain.coastHeight(x, z, base); }
export function coastBand(x, z) { return terrain.coastBand(x, z); }
export function isCoastWater(x, z) {
  return terrain.coastBand(x, z).inBand && terrain.coastHeight(x, z, 0) < 0;
}
export function coastGroundAt(baseFn) {
  return (x, z, yRef) => coastHeight(x, z, baseFn(x, z, yRef));
}
