# LTSTADaFU — recovered delivery record

Recovered by LTSTADaFUFU from `/Users/macstudio/hp-world-work/jobs-out/LTSTADaFU`.
The requested `mac/evidence` subdirectory is absent; the evidence files are at
that directory's root. The original evidence report remains unchanged there.
Current comparison base: `6dcafab2858787129359bef6e88e5fcb3623bca7`.

## Original work and merged result

LTSTADaFU code commit `775bab1912e2c48e14769292e7a057803e2948a6` used dispatch
base `35f7005f8ab3305ea7126ab2e4c3a51d706ba183`. Its completed work covered the following:

- Refresh CITYX traffic provenance and the NE/SW ring bridge/roadmark/roadnet
   pins using the in-repository generators. `artifact-payload-parity.json`,
   `cityx-rebake-comparison.json` and `ring-rebake.json` document the original
   unchanged payloads. Native generation had 97 last-bit numeric differences,
   so the delivered CITYX repair retained the shipped payload and updated only
   provenance, with portable gzip headers. No generator or validator changed.
- Add the saturated three-colour seat atlas, per-world serializable night
   material registration, four estimated lighting masts and lamp/glow cards,
   and W roof/tie art. Terrace, seat, zone and suppression descriptors stayed
   unchanged. Original arm64 raw descriptor hash was
   `8294ff1f99331d97d417ef348107af72ebff20125501ba62c245587ac8a350ae`.
- Record the owner's accepted LTSTADa deviations in `docs/LTSTADa_REPORT.md`,
   which ends `STATUS: GO`: site claiming also removes Google RB 30026, and
   T3 `lmproc=off` differences were below the BASE self-control render noise.

The review merge intentionally kept noibo's trsig traffic payload. Its current
payload hash is
`476a195a646be671bea0c2b7d5d6933618950a45666582b0d2caa27a8d7dc7b5`.
The rounded descriptor pin and narrowed ring source inventory checks were also
already present in the merged base. LTSTADaFUFU leaves the merged CITYX and
both ring descriptor files byte-identical to that base.

## Isolation and portability follow-up

The original E report ended NO-GO because it left four audit data rows pending
scope clarification. The standing specification explicitly authorizes these
data rows; LTSTADaFUFU re-derived and applied exactly the saved candidate:

| Audited source | LF SHA-256 |
|---|---|
| js/lm/index.js | `58ad95c030b1fb6c2caba0d54745e01f964339a3ece73e2075dc7ecd9098af34` |
| js/lm/registry.js | `09fa3271ebace8fe963f017cebdf04f141168a8e3f3e5019ac816e5b805c8304` |
| js/lm/idle_build.js | `da85492bbf0adfe27b4eb9236ca4c0a036b4f96a0b4d7f75d56f432143e42dcb` |

The fourth row adds `svd_lachtray` to the finite landmark target list. Native
re-derivation matches `isolation-data-only.patch` and the saved candidate byte
for byte. Each old pin matches the source before `69bb890f9`; every parsed
import expression/target is unchanged, and each current source equals that
commit's terrace/seat plumbing. Checker logic, guards and tolerance logic are
unchanged. Three unknown edges become zero, missing modules remain zero, all
guards verify, and the stadium is reachable without exposing I1 integration.

The review already replaced raw float hashing with recursive number rounding
to 1e-6. LTSTADaFUFU independently measures the same rounded hash on arm64:
`210745fd2d03ddf66e0649936ba91be5a87a1dd042168c7c6608f68f150bc03b`.
This matches the review's x64 Windows recompute. No new x64 execution is claimed.
The raw arm64 hash remains unchanged; no re-pin is needed.

## Original evidence and limitations

`selection.json` and `selection-current.json` record 706 selected files against
the original dispatch base. The completed raw footer in `test-select.log` is:

```text
TEST_SELECT pass=7479 fail=103 files=706 ms=6213787 skip=36
```

This historical run was not green. `base-failure-index.json` and
`dispatch-base-comparisons.json` retain baseline controls and failure locations;
the original report distinguishes environment issues, transient browser/port
failures, and the unresolved isolation failures. Those original isolation
failures are fixed by the data-only follow-up above. This record does not
reclassify all 103 historical failures as environment-only or as passing tests.

Original named results: stadium 12/12, A11 16/16, NX142 2/2, new artifact test
4/4 in plain/preloaded Node and TIER1. The original regression copied into its
dispatch base produced one pass and three expected failures. The follow-up's
required four files now pass 36/36, including two additional regression cases;
see `docs/LTSTADaFUFU_REPORT.md` for the current selector and base comparison.

Original native Metal frames and `night-contrast.json` measured concrete aisle
contrast W 6.094:1, E 6.021:1, NW 6.042:1, SE 6.094:1. That is historical
evidence for the earlier full-concrete emission, not the follow-up's edge-only
mask. The follow-up records fresh art and phone evidence separately.

Current all-landmark census totals are 296771 T3 / 128716 T1, as retained by the
review merge. Stadium geometry remains 14899 triangles / 5 calls at T3 and
3577 / 4 at T1; hard limits stay 15535 / 3647 triangles and 5 calls.

Đồ Sơn fixture generation and cell tests were already 17/17 and 9/9. The old
boot-byte snapshot failure is report-only: the data generator does not generate
`tests/fixtures/doson_m1c/boot_hashes.json`. NE/SW affected bridge/roadmark/roadnet
pins were repaired; unrelated stale source pins are inherited and were not
blindly refreshed. Current controls are in the follow-up report.

The original pending isolation and portable-hash items are closed. Further art
adjustments requested on 14/11 belong to LTSTADaFUFU's report. No push, deployment
or release occurred.

STATUS: GO
