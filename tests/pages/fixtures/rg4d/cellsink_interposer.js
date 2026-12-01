// A pass-through wrapper observes strings already checked at their origins.
export function runDraw(g, stats, draw, guardText) {
  const fill = g.fillText, stroke = g.strokeText;
  g.fillText = function (s0, ...a) { const s = guardText(s0, stats); return fill.call(this, s, ...a); };
  g.strokeText = function (s0, ...a) { const s = guardText(s0, stats); return stroke.call(this, s, ...a); };
  try { return draw(); }
  finally { g.fillText = fill; g.strokeText = stroke; }
}
