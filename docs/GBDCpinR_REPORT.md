# GBDCpinR — decal pin and r186 no-copy pool upload

BASE: bf2da305631605b4e6e8d0a0a6f0f0b15cde3e99
Merged tip: 354877946c75af7b387370bbdd748b3f8acb7267
Evidence: /Users/macstudio/hp-world-work/jobs-out/GBDCpinR

The publication branch merged without conflicts. The vendor change is limited
to compressed-array destination detection and destination colour-space format
conversion. Shared material libraries reload cached no-copy residents on canvas
context restoration; kits await the same restoration promise before coverage.
CPU-backed pools retain Three's recovery path. Budgets and street code are unchanged.

The new regression is red on BASE with the expected
`r186_array_copy_or_srgb_target` witness. Focused candidate tests and the initial
96-test regression group pass. `check_assets.mjs` passes at the published pin.

A5 cannot pass: both initial parity probes stop while loading the XD3D lite
decal, before returning the byte-comparison matrix. Its decoded dimensions are
256×256; the existing T2M texture loader requires 512×512. No completed pixel
parity or native GPU certificate is claimed, and Metal will not be retried.
Live A4 is not run after this mandatory stop. Remaining regression and scope
evidence is being recorded; the final report will replace this checkpoint.

## GBDCpinR (2026-11-13)

Validate the publication's actual variant dimensions before a parity probe.
A successful CPU accounting test does not certify live art or pixel parity.

STATUS: NO-GO: no-copy parity T2M/XD3D blocked by 256×256 versus 512×512 source-size mismatch
