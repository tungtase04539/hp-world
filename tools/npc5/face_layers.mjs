// NK1c. Original procedural layers in an anatomical frame, never in guessed UVs.
// All values are linear data. This module is inert and has no host dependencies.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const bump = (x, radius) => clamp(1 - Math.abs(x) / radius);
const ellipse = (x, y, rx, ry) => clamp((1 - (x / rx) ** 2 - (y / ry) ** 2) * 5);
const hash = (x, y, seed = 17) => {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ seed;
  n = Math.imul(n ^ n >>> 13, 1274126177);
  return ((n ^ n >>> 16) >>> 0) / 4294967296;
};
const option = (value, prefix, maximum) => {
  if (!new RegExp(`^${prefix}[0-${maximum}]$`).test(value)) throw new Error(`Invalid ${prefix} layer: ${value}`);
  return Number(value.slice(prefix.length));
};

/**
 * Sample a used face/preset combination. `uv` is an anatomical coordinate:
 * x=-1..1 across the measured head, y=0..1 from chin to crown; not TEXCOORD_0.
 * For hands, uv is measured wrist->fingertip / transverse hand coordinates.
 * The baker supplies those coordinates by interpolating actual bind-space points.
 * Brows/FH share slot 4; lip/iris/skin use 10/11/3. Age changes hand luma too.
 */
export function faceLayers({ sex, preset, overrides = {}, uv = [0, .5], region = 'face',
  normalLuma = .5, front = 1 } = {}) {
  if (!['M', 'F'].includes(sex) || !preset?.id?.startsWith(`F${sex}`)) throw new Error('Face preset/sex mismatch');
  const brow = overrides.brow ?? preset.brow, age = overrides.age ?? preset.age;
  const facialHair = overrides.facialHair ?? preset.facialHair, mark = overrides.mark ?? preset.mark;
  if (!/^BR[1-4]$/.test(brow)) throw new Error('Invalid BR layer');
  const ag = option(age, 'AG', 4), fh = option(facialHair, 'FH', 5), mk = option(mark, 'MK', 4);
  if (sex === 'F' && fh !== 0) throw new Error('Facial hair is forbidden on F');
  if (!['face', 'hand', 'scalp', 'neck'].includes(region) || !uv.every(Number.isFinite) || !Number.isFinite(normalLuma)) throw new Error('Invalid face sample');
  const [x, y] = uv, ax = Math.abs(x), visible = clamp(front);
  let lip = 0, hair = 0, iris = 0, BR = 0, AG = 0, FH = 0, MK = 0;
  if (region === 'hand') {
    // Thin creases over knuckles and wrist, plus age spots. Metre-derived hand
    // coordinates prevent the age layer from depending on an island's layout.
    const crease = Math.max(bump(y - .12, .035), bump(y - .53, .028), bump(y - .78, .023));
    const spot = hash(Math.floor(x * 31), Math.floor(y * 29), 73) > .94 ? .3 : 0;
    AG = clamp(ag / 4 * (crease * .65 + (ag >= 3 ? spot : 0)));
  } else if (region === 'face') {
    lip = ellipse(x, y - .305, .245, .027) * visible;
    const eyeY = .585 + (preset.morphs?.eyeS ?? 0) * .008;
    iris = Math.max(ellipse(x - .36, y - eyeY, .043, .021), ellipse(x + .36, y - eyeY, .043, .021)) * visible;
    const arch = brow === 'BR2' ? .028 * (1 - ((ax - .36) / .23) ** 2) : 0;
    const width = { BR1: .009, BR2: .014, BR3: .022, BR4: .012 }[brow];
    BR = bump(y - (.675 + arch), width) * clamp((ax - .12) / .05) * clamp((.63 - ax) / .07) * visible;
    if (brow === 'BR4') BR *= hash(Math.floor(x * 180), Math.floor(y * 150), 41) > .36 ? .8 : .1;
    const stubble = hash(Math.floor(x * 180), Math.floor(y * 180), 29) > .42 ? 1 : .3;
    if (fh === 1) FH = ellipse(x, y - .22, .64, .17) * .38 * stubble;
    if (fh === 2) FH = ellipse(x, y - .365, .30, .032);
    if (fh === 3) FH = ellipse(x, y - .13, .13, .145) * stubble;
    if (fh === 4) FH = Math.max(ellipse(x, y - .20, .68, .20), ellipse(x, y - .365, .31, .035)) * stubble;
    if (fh === 5) FH = ellipse(x, y - .20, .145, .055) * stubble;
    FH *= visible * (1 - lip);
    hair = Math.max(BR, FH);
    const forehead = Math.max(...[.74, .79, .835].map((h, i) => bump(y - h - .008 * x * x, .0035 + ag * .0008) * (i < ag ? 1 : 0))) * clamp((.68 - ax) * 4);
    const eyeLines = bump(Math.abs(y - eyeY) - .045, .007) * clamp((ax - .50) * 6) * clamp((.85 - ax) * 8);
    const nasolabial = bump(ax - (.22 + (.43 - y) * .58), .007) * clamp((.48 - y) * 10) * clamp((y - .26) * 12);
    AG = clamp((ag / 4) * Math.max(ag >= 2 ? forehead : 0, eyeLines, ag >= 2 ? nasolabial : 0)) * visible;
    if (ag >= 3 && hash(Math.floor(x * 65), Math.floor(y * 71), 97) > .975 && y > .32 && y < .8) AG = Math.max(AG, .16 * ag / 4 * visible);
    if (mk === 1 && y > .43 && y < .57 && ax > .13 && ax < .7) MK = (hash(Math.floor(x * 76), Math.floor(y * 93), 113) > .88 ? .23 : 0) * visible;
    if (mk === 2) MK = ellipse(x - .55, y - .44, .018, .012) * .55 * visible;
    if (mk === 3) MK = ellipse(x + .31, y - .23, .016, .011) * .55 * visible;
    if (mk === 4) MK = Math.max(ellipse(ax - .48, y - .47, .23, .08), ellipse(x, y - .49, .12, .055)) * .08 * visible;
  } else if (region === 'scalp') {
    hair = hash(Math.floor(x * 190), Math.floor(y * 170), 131) > .55 ? .12 : .02;
  }
  // Competing semantic masks form a simplex. Alpha is shading, never opacity.
  hair *= 1 - iris; lip *= (1 - hair) * (1 - iris);
  const weights = [lip, hair * (1 - lip), iris * (1 - lip) * (1 - hair)];
  const luma = clamp(normalLuma * (1 - AG * .30 - MK * .35), .20, .8);
  return { weights, luma, slots: [10, 4, 11, 3], channels: { BR, AG, FH, MK },
    key: `${preset.id}+${brow}+${age}+${facialHair}+${mark}` };
}
