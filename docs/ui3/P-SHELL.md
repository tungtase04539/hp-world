# P-SHELL implementation handoff

The public integration contract is in KNOWLEDGE.md, “UI v3 — P-SHELL API”.
App owners keep their bodies and register a controller with the existing mount
contract. Complete consolidated apps set `unified:true`; legacy controllers keep
compatibility tabs until replaced. Shell callbacks are invalidated on unmount.

Implementation: `js/phone/{registry,chrome,home,routes,summary}.js`,
`css/phone.css`. Original wallpapers and their generation metadata:
`docs/brand/ui3-phone-wallpapers.json`. Pages accepts exactly those two files
and checks their committed bytes against that ledger.

Functional evidence is external to Git:
`C:/Users/Admin/hp-world-work/phaseD/ui3/P-SHELL_REPORT.md` and `p-shell/`.
PC 1280×720 and touch 390×844, both themes, use real initial game state.
Short PC screens retain text/target sizes and scroll the 844px reference content.

Validation commands:

- `node --test tests/phone.test.mjs tests/phone_routes.test.mjs tests/phone_shell.test.mjs tests/phone_activities.test.mjs tests/ui3_tokens.test.mjs`
- `node --import ./tools/qa/ui3_pshell_ports.mjs --import ./tools/qa/c2a_loader.mjs --test --test-concurrency=1 tests/*.test.mjs`
- `node --test --test-concurrency=1 tests/pages/*.test.mjs`
- `node tools/qa/ui3_phone_shell.mjs <external-output>` (15100; openGame holds gpulock)
- `node tools/qa/ui3_phone_perf.mjs <external-output>` (15101; exact tonghop baseline and unchanged tools/perf sampler)

Three performance attempts were rejected by the existing 10% host CPU gate
(17–100% CPU on the shared machine). This handoff does not certify performance;
repeat the A/B on an idle machine before accepting “no slower than tonghop”.
No tests, thresholds, production authority, push or deployment were bypassed.
