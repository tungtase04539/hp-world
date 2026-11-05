# XB5 handoff (work in progress)

Completed: normalized XD3 kit/rules/sign content; deterministic generator and check mode; runtime data (66,289 bytes); QA-gated flag/profile helpers; UTF-8 FNV-1a + per-slot sfc32; geometry for 67 items, LODs, material-class attributes, linear colour and metre UV. Focused tests passed.

The source data is immutable. `source.sha256` pins original attachments. `material_classes` insertion order is the aMat ABI. Three missing palette symbols use documented aliases in `parts.js` and the generator.

No session-2 placement passes have been implemented. They must append to the pass registry after wires. Rendering and browser acceptance are not yet established. See `docs/XB5_REPORT.md` and `/work/evidence/xb5/` for current evidence.

Update: passes 1–2, renderer, QA API, ribbon metric tool and isolated props hook now exist. Twenty focused tests pass, including worker determinism, profile subsets, synthetic costs and shadow variant collapse. Browser acceptance is still running. The initial base captures were superseded for C2 camera occlusion. T0 uses the explicit XD3 all-LOD1 pole cap to retain six calls in the synthetic fixture; the other profiles use three LOD bands.
