// LMSIGN1 literal provenance: the only bytes LMSIGN1 adds to each landmark builder (shared with PARK1 byte pins).
export const LMSIGN1_BUILDER_ADDITIONS=Object.freeze({
  "nhahat": "entrance: { point: k.toWorld(0, 9.6), normal: [Math.sin(k.F.th), Math.cos(k.F.th)], approachClearance: 0.1 + 6 * 0.38 + 0.8 }, /* LMSIGN1: main doors; clear the six-step flight */ ",
  "buudien": "    inf.entrance = { point: k.toWorld(0, -zF), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }; // LMSIGN1: corner tower portal\n",
  "ga": "entrance: { point: k.toWorld((P0 + P1) / 2, PZ), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }, /* LMSIGN1: central hall */ ",
  "baotang": "entrance: { point: k.toWorld(cX, zF), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }, /* LMSIGN1: Dien Bien Phu gate */ ",
  "nhatho": "entrance: { point: k.toWorld(TX0, 0), normal: [-Math.cos(k.F.th), Math.sin(k.F.th)] }, /* LMSIGN1: tower portal */ ",
  "dennghe": "entrance: { point: k.toWorld(27.5, -.05), normal: [-Math.sin(k.F.th), -Math.cos(k.F.th)] }, /* LMSIGN1: public Le Chan gate */ ",
  "dentamky": "entrance: { point: k.toWorld(XM, FZ), normal: [Math.sin(k.F.th), Math.cos(k.F.th)], approachClearance: 1.15 + 2 * 0.34 + 0.8 }, /* LMSIGN1: main gate, beyond its two steps */ ",
  "dinhhk": "entrance: { point: k.toWorld(0, PZ), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }, /* LMSIGN1: west-facing main steps */ ",
  "chuahang": "entrance: { point: k.toWorld(0, GD + 0.6), normal: [Math.sin(k.F.th), Math.cos(k.F.th)], approachClearance: 3 * 0.32 + 0.8 }, /* LMSIGN1: public bell gate and its stair flight */ ",
  "nhnn": "entrance: { point: k.toWorld(xE - 1.2, zF - 1.2), normal: [Math.sin((fit?.th ?? k.F.th) + Math.PI / 4), Math.cos((fit?.th ?? k.F.th) + Math.PI / 4)] }, /* LMSIGN1: opening between the two corner gate piers */ ",
  "quanhoa": "entrance: { point: k.toWorld(0, KZ + KIOSKS[2].D / 2), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }, /* LMSIGN1: central kiosk frontage */ ",
  "nhaken": "entrance: { point: k.toWorld(0, 6), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }, /* LMSIGN1: main pavilion approach */ ",
  "trienlam": "entrance: { point: k.toWorld(bayC(ENT), zf), normal: [Math.sin(k.F.th), Math.cos(k.F.th)], approachClearance: 1.4 }, /* LMSIGN1: recessed public door bay */ ",
  "lechan": "entrance: { point: k.toWorld(0, PZ1), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }, /* LMSIGN1: plaza's public arrival edge, beyond statue steps */ "
});
export function beforeLmsign1(name, source) {
  const addition = LMSIGN1_BUILDER_ADDITIONS[name];
  if (!addition) return source;
  if (source.split(addition).length !== 2) throw new Error(name + ": one literal LMSIGN1 addition");
  return source.replace(addition, "");
}
