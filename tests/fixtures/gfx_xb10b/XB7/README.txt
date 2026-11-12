XB7 attachments (copied 2026-11-05 from Claude Design packages; read-only inputs, never commit them verbatim except the values your generator extracts):
xd1/XD1_SPEC.md        XD1 look bible. READ §1 rules + §1.1 consistency sheet (skin roughness 0.45-0.55, cloth 0.7-0.9, contact shadow under feet on all tiers, N1 lit by the light grid at night).
xd1/materials_tk.json  = XD1 data/materials_tokens.json (renamed for the attach filename guard). Rows veh.paint, veh.plastic_black, veh.rubber, veh.glass (roughness ranges, wet blocks).
xd1/lamps.json         XD1 lamp catalogue (veh.headlight_halogen / veh.headlight_led / veh.tail). XD6 lamps.catalogue wins on conflict.
xd6/XD6_SPEC.md        XD6 light/weather look. READ §5.1 (wet formula), §7.1 (V_HEAD_HALOGEN / V_HEAD_LED / V_TAIL vs models_kit CH.HEAD/CH.TAIL), §7.2 (light-grid targets), §10 (tiers).
xd6/xd6_look.json      XD6 data. You need wet.model, wet.classes rows vehicle_paint, rubber_tyre, glass_window, plastic_stools_crates, cloth_actor; lamps.catalogue V_HEAD_*/V_TAIL; lamps light-grid targets.
MANIFEST.json          sha256 of every file above.
No images.
