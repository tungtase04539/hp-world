function freeze(value) {
  for (const child of Object.values(value)) if (child && typeof child === 'object') freeze(child);
  return Object.freeze(value);
}

export const LEVELS = freeze(['mn', 'th', 'thcs', 'thpt', 'lc', 'voc']);

const upper = {
  storeyH: 3.6, floors: [3, 4], wingDepth: 9, gateW: 7,
  wall: 0xf0e9db, trim: 0x955449,
  roof: { kind: 'hip', color: 0x843f38, pitch: .2 },
  gate: { kind: 'tallPiers', h: 4.2 },
  fence: { kind: 'pierRail', h: 2.2, color: 0x52636b, stripColor: 0xf2ece0 },
  sign: { bg: 0x7f252b, fg: 0xf3d477 },
};

export const STYLES = freeze({
  mn: {
    storeyH: 3.3, floors: [1, 2], wingDepth: 7, gateW: 4,
    wall: 0xf3d9d3, trim: 0x68b6b6,
    roof: { kind: 'mono', color: 0xc86b4b, pitch: .12 },
    gate: { kind: 'arch', h: 2.6 },
    fence: { kind: 'rail', h: 1.4, color: 0x6da6a0, stripColor: 0xf7f1e1 },
    sign: { bg: 0x33734f, fg: 0xffffff },
  },
  th: {
    storeyH: 3.6, floors: [2, 3], wingDepth: 8, gateW: 5,
    wall: 0xe6ca85, trim: 0xf6efdc,
    roof: { kind: 'hip', color: 0xad4f3c, pitch: .2 },
    gate: { kind: 'piersRoof', h: 3.2 },
    fence: { kind: 'iron', h: 1.8, color: 0x3f6f62, stripColor: 0xf7f1e1 },
    sign: { bg: 0x28457d, fg: 0xffffff },
  },
  thcs: {
    storeyH: 3.6, floors: [3, 3], wingDepth: 9, gateW: 6,
    wall: 0xe9e3ca, trim: 0xf6efdc,
    roof: { kind: 'gable', color: 0x4f7b73, pitch: .22 },
    gate: { kind: 'piersLintel', h: 3.6 },
    fence: { kind: 'pierRail', h: 2, color: 0x52636b, stripColor: 0xf7f1e1 },
    sign: { bg: 0x28457d, fg: 0xfff0cf },
  },
  thpt: upper,
  lc: upper,
  voc: {
    storeyH: 3.6, floors: [3, 4], wingDepth: 9, gateW: 7,
    wall: 0xc5d1d5, trim: 0xf7f7f2,
    roof: { kind: 'mono', color: 0x838f92, pitch: .12 },
    gate: { kind: 'tallPiers', h: 4.2 },
    fence: { kind: 'pierRail', h: 2.2, color: 0x52636b, stripColor: 0xf8f8f4 },
    sign: { bg: 0x405c6b, fg: 0xffffff },
  },
});

export function styleFor(lv) {
  if (typeof lv !== 'string' || !Object.hasOwn(STYLES, lv)) throw new TypeError('school.lv: unknown level');
  return STYLES[lv];
}
