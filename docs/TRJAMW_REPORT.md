# TRJAMW — walker / vehicle mutual wait (M1 only)

Started: 2026-11-13 23:20:07 UTC / 2026-11-14 06:20:07 ICT.
Branch: fix/TRJAMW. BASE: d156b2031efdfe7d00693f38be6599e83f59fa9c.
Evidence: C:/Users/Admin/hp-world-work/jobs-out/TRJAMW.

## A0 / A1
All 15 BASE contracts pass (requires.json). Input, cand2 patch and tests archive
SHA-256 match all three dispatch pins. Safe regular archive members validated.
The preserved runtime test fixtures are byte-identical to BASE; the dedicated
walk graph is blob 5261dd0d4918f2f7329ad28e5cb23c43f033b2af with six import
paths adjusted. The shared historical graph remains unchanged.
Fresh Windows BASE rep1 is required. Mac base1 was copied for a cross-platform
check only. Envelope is not yet frozen and no candidate result is admitted.

## Frozen acceptance definitions
M1_S=20, only M1. No retirement, cycles, impossible-exit or replanning change.
No retune has been used. Target k is the count of the twelve P maxima <900 s.
8/12 is required for GO and is never relaxed. GO_PARTIAL requires 1<=k<8,
strictly lower P-maxima sum, every gate below, and A2/A5/A6 acceptance.
Every harness tier (27 bubbles summed) and each minutes/tier/seed headline unit
(three areas summed) episodes >120 s must be <= BASE + laptop envelope.
No BASE bubble <120 s may newly reach 120 s. Tier mean speed must be
>= BASE-envelope; stationary >10 s share <= BASE+envelope. Headline three-seed
mean lock max <=1.10 BASE per area/tier/minutes; unchanged D comparator and
DBP T3 seed3 must pass. Zero-activation cells must have identical raw scalars.
No new frozen-observer event per cell; walker overlap zero; no new kill.
Six interleaved CPU pairs, T1 seed1: median update ms <=+5%.
Host test override: test_select.mjs --base noibo --run plus new failing-first
tests; no full repository or wildcard traffic suite.
A6 functional GPU checks may be ENV-BLOCKED; page errors, wrong GPU or
missing gridlock stats fail. A7 carve, write set and merge check required.

## Progress
A2 / A3 / A5 / A6 / A7: in progress, unverified.
JAM_GATE_8_12: NOT_MET 0/12
TRJAMW_DECIDED: REVERTED
MERGE_ADVICE: HOLD in-progress
NEXT_INCREMENT: unmeasured; cycle/exit/walker/other classification pending.

## TRJAMW (2026-11-14)
Fresh host baseline and exact graph provenance precede acceptance claims.
Windows runner compatibility belongs in the new wrappers; frozen runners stay
read-only. No sub-agents, installs, downloads, paid API, push or deployment.

STATUS: NO-GO: in progress
