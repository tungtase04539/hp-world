# GBDC source-loader fixtures

These six 64 x 64 RGBA PNGs are synthetic test data, with distinct flat colours,
a soft elliptical matte, and a transparent border. They are not the supplied
2048 x 2048 generated art. The prompt strings explicitly identify test data;
their ledger exercises the production checksum and prompt-provenance format.

Tests create one temporary 2048 image for the source-hash check. Production
encoding refuses these small fixtures. No production source PNG is committed.
