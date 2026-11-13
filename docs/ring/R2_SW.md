# R2c — SW ring B, blocked upstream

The proposed index contract is `hp.ring-b.sector/1`. No sector index or payload
is certified by this job. Generation stopped at TASK 1's upstream capability
gate on pinned base `fcfceecdf2ff6e93d58dfa6e1137716461986da7`.

## Ownership

Select R0 sectors with `ring === 'B'`, `world !== 'out'`, `rMin > 6000`,
`x < 0`, `z >= 0`; sort by numeric `(z,x)`. SHA-256 of the keys joined with
LF, including the final LF, is
`33d68c42829fe8114bf9497afec0e357c0e53b0dc460d5336d010f1fbe160c9b`.
There are 183 keys: 166 in WORLD and 17 partial. They are disjoint from every
committed R1 quadrant. Together with R1c's 13 source-ring-B keys they cover
all 196 in/partial SW ring-B cells. Twenty OWN cells share an edge with R1c.

CSV SHA-256 is
`32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`;
the attachment is read only. No runtime source, R1 index, generator, budget,
classifier or terrain code was changed.

## Blocking fixture: R1c/XB8c1

`buildRingASector({ownedKeys:['-14,10'], ring:'B', out})` rejects with
`input, out and scratch required`; its API is specific to the R1 input bundle.
The allowed fallback was then exercised through the same `measureCell` path
used by R1c, with `resolveRingRegion({ring:'B'})` and an owned-key extension.

The repo-only regression supplies the real R0 graph polyline of bridge
425523898 in OWN cell `-14,10`. Empty building rows isolate the mandatory
full-square surface requirement. The result is one deep-valid
`hp.gfx.cityx/1` tile with `meshes: {}` and zero surface geometry. Passing
road/bridge source data to the shared cell path does not construct ground,
roads, water or a deck. The schema permits this empty result.

The R1c documentation independently records this limitation in
[R1_SW.md](R1_SW.md#cổng-còn-mở-cho-r1e): its cells contain buildings only,
with bridges `rendered:false`. R2c cannot add a local surface/deck generator
or change the shared builder under its write fence. XB8c1 owns the missing
full-square surface capability; R1c owns the sector adapter/handoff.

## Blocking seam contract: R1c

The pinned R1c `seams.json` has 116 cell-boundary ports facing OWN. Every
port records a two-coordinate point without height; the file has no recorded
endpoint/height tolerance fields. R1c's SW document/report supplies no such
tolerances. Source way IDs and planar points alone cannot certify the requested
height match. Reverse obligations and a `RING_B_SEAM6K: PASS` claim are withheld
until R1c supplies this contract. The evidence lists every affected port ID.

## Reproduction and handoff

Run either command from the repository root:

```sh
node --test tests/ring_b_sw.test.mjs
node --import ./tests/net/register.mjs --test tests/ring_b_sw.test.mjs
```

Both intentionally fail the missing-183 coverage assertion, the actual shared
surface fixture and the missing R1c seam-height assertion. These are semantic
failures, with no module-load failure or skip. The ownership pin test passes.
The first statement self-loads the test register; all repo module imports are
dynamic and no missing transitive import is swallowed.

Evidence is in `/Users/macstudio/hp-world-work/jobs-out/R2c`: `requires.json`,
`own.json`, `red.tap`, `upstream-fixture.json`, `base-fixtures.tap`,
`final-plain.tap`, `final-preload.tap`, `seam.json` and `R2c_REPORT.md`.
No content files, production driver, costs, cell-mix certificate or partial
payload are published. After the upstream owners provide the missing
capabilities, rerun the full R2c contract, including independent generation,
partial-WORLD sampling, bridge/water checks, five-profile cost measurement
and XB1R strict audit. This checkpoint is not resumable generated data.
