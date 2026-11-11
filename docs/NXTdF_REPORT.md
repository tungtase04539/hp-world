# NXTdF — A14 fixture compatibility fix

This fix round is recorded in the existing NXTd report at [docs/NX87_REPORT.md](NX87_REPORT.md). The separate filename is the report entry point required by the `NXTdF` acceptance tag.

The first A14 run found exactly one hit:

```text
tests/fixtures/nx87/samples/A1.md:8
```

The `Must NOT touch` bullet keeps its permission meaning while replacing the obsolete icon directory with `assets/uikit/<old-icon-dir>/**`. The corresponding excerpt checksum and byte count are updated in `tests/fixtures/nx87/samples.json`.

Validation recorded in the canonical report: A14 9/9; NXTd consumer and regression tests 107/107; determinism 20/20 for each suite; WRITE_SET audit clean; secscan hard=0 and soft=0. Selector failures were reproduced on BASE and are pre-existing.

STATUS: GO: NXTdF A14 fixture compatibility fix validated; see docs/NX87_REPORT.md for the complete evidence and limitations.
