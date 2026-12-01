Read attached G3_RULES.md, BASE_FACTS.md, INPUTS.md; they are part of this spec.
## Write scope and hard limits
Allowlist (CREATE only): `content/v2/jobs_port.json`; `js/shared/v2/jobs/port/{design,common}.js`; `js/jobs4/port/{frame,props}.js`; `css/v2/port.css`; `tools/v2/gen_g3_design.mjs`; `docs/v2/G3_PORT_CONTRACTS.md`; `tests/v2/g3a_*.test.mjs`; `tests/v2/fixtures/g3a_*.json`; `tools/qa/g3a_{shots.mjs,stage.html}`; `docs/G3a_REPORT.md`.
Existing-file exception: append ONLY `## G3a (<date>)` at KNOWLEDGE.md EOF. Every other
existing file, other G3 part and queued job is denied; explicit denylist in G3_RULES.md.
Run every shared command/test in G3_RULES.md and the additions above, replacing <tag>
