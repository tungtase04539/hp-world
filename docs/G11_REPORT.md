# G11 report

## G11FU

### Baseline and blocker

The supplied checkout is `1a4fdabedc9dd5adfba0358f5f1cfb8e49d5082a`
(`base`), with a clean initial worktree and only the `main` branch. It does
not contain any of the four files named by the follow-up:

- `server/src/game/services.js`
- `server/test/services_v2_engine.test.js`
- `tests/v2/g11_property.test.mjs`
- `docs/G11_REPORT.md`

This report is therefore newly created; there was no original G11 report
to append to. The G11 attachments contain design/specification documents
only, with no implementation or patch. The primer explicitly requires
missing inputs/ancestors to be reported rather than reconstructed from
guesses. The merged G11 baseline is required to implement and verify this
follow-up. No server, test, G0, migration or client code was changed.

### Tasks 1 and 2 — pending on the merged G11 baseline

- Replace the duplicated premium in `settleWithOwnerBonus` with
  `floor(npc * (1 + realBonus))`, where `npc` is the NPC-equivalent
  `shiftPay` using the same counters and unmodified quality. Clamp eat
  payments to passive/till room. Add exact +20% eat / +10% ride regressions
  at quality 1 and 1.25, and update the property bound.
- Apply the ride bonus before the soft cap/dailyCap, or bound the result
  by the applicable `shiftPay(earnedToday)`. Add a regression proving
  counted rides cannot exceed the capped shift payment. The absent engine
  prevents checking its counter, wallet and receipt handling.

G0 owner reconciliation question: should the premium currently folded into
`servicePay` quality (eat ×1.2, ride ×1.1, then quality clamping) be removed
in favor of an explicit premium over NPC payment? How should the G0 and
G11 contracts agree at quality 1.25 and under wage caps so the premium is
applied once? G0 files remain outside this follow-up's scope.

### Validation and evidence

Command run from the repository root with Node `v24.21.0`:

```sh
node --test server/test/services_v2_*.test.js tests/v2/g11_*.test.mjs
```

Exit code 0; **0 tests, 0 suites, 0 pass, 0 fail, 0 skipped**. Neither glob
matches a file in this checkout. This is not passing regression evidence.

Evidence recorded outside the repository:

- `/work/evidence/g11fu/baseline.json`: initial HEAD/status, branches,
  Node version, missing target files and attachment inventory.
- `/work/evidence/g11fu/requested-tests.log`: exact command, output and
  exit code.

### Left for I1

- I1/G14: load the stylesheet defining `pc-btn` together with
  `css/v2/services.css`, then check secondary and disabled buttons once
  under a dark `data-theme`. This is a handoff note only; no UI/CSS check
  was performed in this follow-up.

STATUS: BLOCKED — the supplied baseline lacks the merged G11 implementation
and tests; Tasks 1 and 2 remain unimplemented and unverified.
