# G15R report

Pinned base: `b7f925934f9b4da9f634fa4f67edb824efaefef8`. Branch: `mac/G15R`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/G15R`.

Receiving modules, fixtures, failing-first tests and contract documentation are
implemented. The final 86 tests pass plain Node and with the register, and all
86 fail on the detached pinned base (zero skips). Thirteen source contract
gates and seven Provides pass. Four protected runtime hashes match the base;
there are no runtime consumers. All 14 changes are additions in WRITE_SET.

Contracts and the UNAPPLIED post-freeze hunk list are in
`docs/v2/G15R_DESTINATIONS.md`. Fixtures contain ten accepted destinations,
four synthetic stop rows and rejected batches for all 31/29 validator codes.

The named v2 regression group passes 47/47 with its existing register. Its
plain command reproduces the existing missing-three loader failure on base.
The staged test census passes 16/16; i18n and brand gates exit 0.

`SELECTOR_FULL_SKIPPED`: raw selection escalates because the new fixture is
reachable by 45 census tests. The authorized per-file union was run through
the unchanged selector with `full=false`, selecting 397 of 1665 files. The
initial 1800-second run reached server tests; its unfinished serial server
suffix continues in bounded batches. No full suite ran.

The first server continuation returned:
`TEST_SELECT pass=751 fail=9 files=105 ms=1256154 skip=1`.
Existing Linux-path and release-guard failures have base comparisons under E.
Three server files require the staged source additions to be present in HEAD;
their source-integrity checks will be rerun after the implementation commit.

This intermediate report records completed code without a final acceptance
claim. The final report and self-review will replace it after the remaining
selected tests and committed-source checks complete. No runtime rows, policy
numbers, routes or owner decisions were added. No push or deployment occurred.

## G15R (2026-11-13)

Receiving contracts must compare route distance with snapped access and an
explicit graph origin. Geometry errors that depend only on x/z remain
measurable even when yaw is invalid. Tests that hash tracked sources require
a committed snapshot; preserve those checks and verify again after committing
the implementation rather than weakening the fingerprint.

STATUS: NO-GO: final verification pending
