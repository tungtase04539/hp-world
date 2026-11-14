# RGCLEAN3b — port painter and service-prop wording

Local deliverable on `mac/RGCLEAN3b`. Pinned dispatch BASE: `c189e81ceb28a6e4f6498526b72524ed6d7530d2`. Historical expression anchor: `3ffc31524afddd9e4c6c9794f22722c3879ac5a1`. No push, install, fetch, deployment, release, child agent, flag rollout, or protected checker/baseline edit.

## Changes and commit SHAs

Finite buoy numbers use the existing registered nametags `disc` template, `contentText`, `uiFormat`, and `drawUiText`. North `N`, numeric stroke-before-fill, paint styles, geometry, buffers, cache contents, and RNG behavior are preserved. Invalid/nonfinite values do not paint numeric text. The forwarded `drawMap(s)` remains in place and now inherits the repaired painter authority.

The G6 generator projects the live ID/ref `wooden_river_boat` / `port.wooden_river_boat`, with `vi="thuyền gỗ"` and `en="wooden river boat"`. Fishing imports and registers the canonical whole service table and exposes `fishingPropText(id, lang)` as UiText. Dimensions, rank/budget/bow-eye contracts, tasks, payments, events, and RNG draws remain the same apart from the approved live ID/ref projection.

- `2a4f4efd0d5708763875e8e401a4b13bf7f4c2c3` — Chuẩn hóa chữ hoa tiêu và tên thuyền dịch vụ
- `99c9b14b1341ffa1dc7146fd4cbc2229933a8c08` — Khai báo đầu vào Git của hồi quy RGCLEAN3b trong census
- `09471debbae1ddbb98b89f0d2b9d472636066f33` — Giữ oracle lịch sử khi đổi mã thuyền dịch vụ

The report commit is subsequent to these validated implementation commits; its SHA is recorded in E/evidence/final-commit.json.

## Contracts and immutable inputs

`NOIBO_MERGED RGCLEAN3a a5ae80c2c46e0183054456b7cfeb8980614c297b ancestor-of c189e81ceb28a6e4f6498526b72524ed6d7530d2` is verified by Git ancestry. All required exports, flag defaults, sampler schema, Captain Hai copy, original fishing requirement, and final ID/dimension Provides are checked in [contracts.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/contracts.json). The final report Provides is independently checked after writing.

RGCLEAN-assets SHA256SUMS, snapshot and pin verified: commit `0120be106238e95d8db230ce960061a1defa15ec`, tree `c0a9e2c3996cea54c5028dd92120e601f9fa451e`, 2798 entries. Only the attached Git object alternates were used. Audio is unattached and its immutable pins remain untouched. Evidence: [assets-verify.log](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/assets-verify.log).

The exact neutral sRGB `#C9A86A` comes from BASE `js/gfx/street/street_data.js` → `STREET_KIT.colours["s.bamboo"]`, consumed by BASE `js/gfx/street/parts.js::colour`. Both old token and new literal resolve to linear RGB `[0.5840784178830671, 0.3915724777393922, 0.14412847084818123]`. Canopy material/texture/part description and basket geometry stay identical.

G6a attachment hashes and D5 SOURCE_INDEX/pointers remain immutable. Upstream `river_boat_ghe` references describe D5 provenance; they are retained, including vehicle_kit_data.js and gen_g3 exclusion. The only retained generated service occurrences are the source pointer, boatSource pointer and D5 selection pointer (retained-boat-provenance.json). The output rename is a projection and does not claim the upstream attachment used the new ID.

To regenerate without unrelated later map/spot authoring drift, the generator reads the two original NX128 authoring inputs at commit `c77bdf3495f90a2ba839ac80c8a05d753ca75177`, verifies their exact bytes, and retains their existing provenance hashes: mapdata `d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0`; fish_spots `6eeae5b92d9bc91f43f2ea190663a2b9baea6624a15a1ec70ef73182958f7e4b`. No source hash was rebaselined. The original authoring commit must exist in the local Git object store; missing or corrupt immutable inputs fail closed. Corruption of either the attachment hash or pinned authoring hash is rejected.

Required generation and `--check` both exit 0. Exactly two of 32 generated outputs differ from dispatch: jobs_service.json and service/design.js. All other generated outputs, including fish_river.json, are byte-identical. Full SHA inventory: [generated-byte-equality.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/generated-byte-equality.json).

## Painter, geometry, cache and deterministic replay

```json
{
  "pilotCases": 28,
  "pilotExact": true,
  "serviceTasks": 16,
  "serviceGeometryCases": 80,
  "serviceApprovedChanges": [
    "boat.id",
    "props[boat].id",
    "props[boat].ref"
  ],
  "serviceTaskReplayGeometryRNGExact": true,
  "palette": {
    "srgb": "#C9A86A",
    "canopyRGB": [
      0.5840784178830671,
      0.3915724777393922,
      0.14412847084818123
    ],
    "basketRGB": [
      0.5840784178830671,
      0.3915724777393922,
      0.14412847084818123
    ],
    "canopyDescription": [
      "canopy",
      "woven-cane canopy 1.6 m (Chủ boat only)",
      "cane"
    ],
    "basketGeometry": {
      "dims": {
        "dia": 0.35,
        "h": 0.3
      },
      "tris": {
        "T3": 140,
        "T2": 140,
        "T2M": 70,
        "T1": 36,
        "T0": 18
      },
      "calls": 0
    },
    "boatDims": {
      "LOA": 5.8,
      "beam": 1.4,
      "depth": 0.55
    }
  }
}
```

```json
{
  "profiles": [
    "T0",
    "T1",
    "T2M",
    "T2",
    "T3"
  ],
  "liveInstances": 10,
  "normalizations": [],
  "cacheKeysPoolsPayloadPaintBuffersRNGExact": true,
  "baseSHA256": "671415d97a37411ad05239fd44bbd8253b992d70f375780423347a647ffc3793",
  "candidateSHA256": "671415d97a37411ad05239fd44bbd8253b992d70f375780423347a647ffc3793"
}
```

RF pilot_parity.mjs was a starting point only; its 28 original cases were rerun against dispatch BASE and candidate. The new regression adds finite numeric bounds (including fractions, signed zero, extrema and safe-integer boundaries), NaN/Infinity/string/object/undefined rejection, real map forwarding, empty context, and repeated disposal. Real-import VM exercises four ranks and both languages without clock, RNG, Intl, fetch or DOM. No cache/request-key normalization is applied.

SENS1 tools were searched first; the only SENS1 writing tool found is the unrelated site_publication proposal redactor, not a preservation digest generator. After independent BASE/candidate parity, only the two allowed SHA values were refreshed from actual bytes. Every other fixture field and sensitive_sites source/negative control remains unchanged. Evidence: [sens1-generator-search.log](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/sens1-generator-search.log), [sens1-pins.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/sens1-pins.json).

## Raw dispatch, candidate and E-only RELEASE plans

E-only RELEASE rehearsal metadata (exclude its repository/commit from merge):
```json
{
  "repo": "/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/release-final.git",
  "candidate": "09471debbae1ddbb98b89f0d2b9d472636066f33",
  "release": "0956365402e264cc4fbfb2e887f0d8210e2a7475",
  "tree": "c65aed4c664f27672f0066961fc5789929b8e6e7",
  "changes": [
    "js/nq/flag.js",
    "js/schools/flag.js",
    "js/v2/flag.js"
  ],
  "NQ": true,
  "SCHOOLS": true,
  "V2": true,
  "SYNC": false,
  "v2defPin": {
    "file": "tests/v2/v2def_flag.test.mjs",
    "sha256": "b052af9a38e464dc1b4f71ac9172b6394e01ab70edefd3614b25d65ab2d0dfa5",
    "byteIdentical": true
  },
  "merge": false
}
```

Both project plans retain the complete dispatch multiset minus exactly the four owned occurrences. Source count is asserted relative to dispatch B (`B-4`), and total errors relative to dispatch (`total-4`); there is no serial-total oracle, coordinate stripping, filtering of siblings, or candidate-derived expectation. All reasons and duplicate occurrences are retained. The four facade occurrences remain, including `1207:26` twice. Export defaults remain OFF; rehearsal NQ/SCHOOLS/v2 are ON, sync OFF, v2def pin unchanged.

```json
[
  {
    "project": "phocang",
    "baseCommit": "c189e81ceb28a6e4f6498526b72524ed6d7530d2",
    "candidateCommit": "HEAD",
    "releaseCommit": "0956365402e264cc4fbfb2e887f0d8210e2a7475",
    "dispatchSourceCount": 37,
    "candidateSourceCount": 33,
    "releaseSourceCount": 33,
    "rule": "candidate and release source=B-4; total=dispatch total-4",
    "removed": [
      "js/jobs4/port/pilot.js:215:82: source-context: Unresolved scalar conversion",
      "js/jobs4/port/pilot.js:289:84: source-context: Unresolved scalar conversion",
      "js/jobs4/port/pilot_props.js:223:163: source-context: Branch-dependent sign text",
      "js/jobs4/port/pilot_props.js:223:244: source-context: Branch-dependent sign text"
    ],
    "added": [],
    "otherRemoved": [],
    "fullRawSortedMultisetExact": true,
    "facadeOccurrences": [
      "js/facade_atlas.js:417:16: source-context: Unresolved member t",
      "js/facade_atlas.js:417:64: source-context: Unresolved member t",
      "js/facade_atlas.js:1207:26: source-context: Unresolved member t",
      "js/facade_atlas.js:1207:26: source-context: Unresolved member t"
    ],
    "files": 4412,
    "assetsSha": "0120be106238e95d8db230ce960061a1defa15ec"
  },
  {
    "project": "haiphong3d",
    "baseCommit": "c189e81ceb28a6e4f6498526b72524ed6d7530d2",
    "candidateCommit": "HEAD",
    "releaseCommit": "0956365402e264cc4fbfb2e887f0d8210e2a7475",
    "dispatchSourceCount": 37,
    "candidateSourceCount": 33,
    "releaseSourceCount": 33,
    "rule": "candidate and release source=B-4; total=dispatch total-4",
    "removed": [
      "js/jobs4/port/pilot.js:215:82: source-context: Unresolved scalar conversion",
      "js/jobs4/port/pilot.js:289:84: source-context: Unresolved scalar conversion",
      "js/jobs4/port/pilot_props.js:223:163: source-context: Branch-dependent sign text",
      "js/jobs4/port/pilot_props.js:223:244: source-context: Branch-dependent sign text"
    ],
    "added": [],
    "otherRemoved": [],
    "fullRawSortedMultisetExact": true,
    "facadeOccurrences": [
      "js/facade_atlas.js:417:16: source-context: Unresolved member t",
      "js/facade_atlas.js:417:64: source-context: Unresolved member t",
      "js/facade_atlas.js:1207:26: source-context: Unresolved member t",
      "js/facade_atlas.js:1207:26: source-context: Unresolved member t"
    ],
    "files": 4412,
    "assetsSha": "0120be106238e95d8db230ce960061a1defa15ec"
  }
]
```

Explicit historical/dispatch → shifted candidate expression spans:
```json
[
  {
    "historicalAnchor": "3ffc31524afddd9e4c6c9794f22722c3879ac5a1",
    "dispatch": {
      "file": "js/jobs4/port/pilot.js",
      "line": 215,
      "column": 82,
      "start": 15299,
      "end": 15315,
      "expression": "String(b.number)",
      "reason": "Unresolved scalar conversion",
      "occurrence": 1
    },
    "candidate": {
      "expression": "contentText(NUMBERS,'disc')",
      "start": 15582,
      "end": 15609,
      "line": 219,
      "column": 122
    },
    "resolution": "registered contentText + uiFormat + drawUiText"
  },
  {
    "historicalAnchor": "3ffc31524afddd9e4c6c9794f22722c3879ac5a1",
    "dispatch": {
      "file": "js/jobs4/port/pilot.js",
      "line": 289,
      "column": 84,
      "start": 22303,
      "end": 22304,
      "expression": "s",
      "reason": "Unresolved scalar conversion",
      "occurrence": 1
    },
    "candidate": {
      "expression": "s",
      "start": 22611,
      "end": 22612,
      "line": 293,
      "column": 84
    },
    "resolution": "surviving drawMap(s) follows repaired numeric painter"
  },
  {
    "historicalAnchor": "3ffc31524afddd9e4c6c9794f22722c3879ac5a1",
    "dispatch": {
      "file": "js/jobs4/port/pilot_props.js",
      "line": 223,
      "column": 163,
      "start": 16930,
      "end": 16966,
      "expression": "p.number===null?'N':String(p.number)",
      "reason": "Branch-dependent sign text",
      "occurrence": 1
    },
    "candidate": {
      "expression": "contentText(NUMBERS,'disc')",
      "start": 17268,
      "end": 17295,
      "line": 228,
      "column": 110
    },
    "resolution": "registered contentText + uiFormat + drawUiText"
  },
  {
    "historicalAnchor": "3ffc31524afddd9e4c6c9794f22722c3879ac5a1",
    "dispatch": {
      "file": "js/jobs4/port/pilot_props.js",
      "line": 223,
      "column": 244,
      "start": 17011,
      "end": 17047,
      "expression": "p.number===null?'N':String(p.number)",
      "reason": "Branch-dependent sign text",
      "occurrence": 2
    },
    "candidate": {
      "expression": "contentText(NUMBERS,'disc')",
      "start": 17480,
      "end": 17507,
      "line": 230,
      "column": 108
    },
    "resolution": "registered contentText + uiFormat + drawUiText"
  }
]
```

### dispatch / phocang

Raw plan [dispatch-plan-phocang.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/dispatch-plan-phocang.json); SHA256 `66b2cf84a2ee2466c7271a0c385ea05ce066f99a89c0857bb6694678e2156a94`; commit `c189e81ceb28a6e4f6498526b72524ed6d7530d2`.

```text
js/cellsink.js:163:128: source-context: Unresolved signage callee binding
js/cellsink.js:163:134: source-context: Unresolved signage callee binding
js/cellsink.js:163:137: source-context: Unresolved signage callee binding
js/cellsink.js:164:57: source-context: Unresolved signage callee binding
js/cellsink.js:164:63: source-context: Unresolved signage callee binding
js/cellsink.js:164:85: source-context: Unresolved signage callee binding
js/facade_atlas.js:1207:26: source-context: Unresolved member t
js/facade_atlas.js:1207:26: source-context: Unresolved member t
js/facade_atlas.js:417:16: source-context: Unresolved member t
js/facade_atlas.js:417:64: source-context: Unresolved member t
js/interior/special/chosat.js:118:151: source-context: Non-string sign input
js/interior/special/kit.js:80:42: source-context: Unresolved binding line
js/interior/special/nhahat.js:45:88: source-context: Non-string sign input
js/interior/special/nhahat.js:84:102: source-context: Non-string sign input
js/interior/special/nhahat.js:84:37: source-context: Branch-dependent sign text
js/interior/special/nhahat.js:84:72: source-context: Non-string sign input
js/interior/special/nhahat.js:84:86: source-context: Branch-dependent sign text
js/jobs4/port/pilot.js:215:82: source-context: Unresolved scalar conversion
js/jobs4/port/pilot.js:289:84: source-context: Unresolved scalar conversion
js/jobs4/port/pilot_props.js:223:163: source-context: Branch-dependent sign text
js/jobs4/port/pilot_props.js:223:244: source-context: Branch-dependent sign text
js/jobs4/transport/route_sheet.js:42:247: source-context: Unresolved scalar conversion
js/life2.js:52:295: source-context: Unresolved scalar conversion
js/lm/buudien.js:93:52: source-context: Unresolved binding ch
js/lm/buudien.js:94:41: source-context: Unresolved binding ch
js/lm/bvviettiep.js:118:309: source-context: Unsupported call in text flow
js/lm/general_compound.js:158:69: source-context: Unresolved member text
js/lm/rap78.js:74:34: source-context: Non-string sign input
js/lm/rap78.js:76:40: source-context: Computed/spread/method object flow
js/lm/rap78.js:89:46: source-context: Non-string sign input
js/lm/school_kit.js:175:23: source-context: Unresolved member title
js/lm/school_kit.js:175:38: source-context: Non-string sign input
js/lm/ubnd.js:204:37: source-context: Non-string sign input
js/ui/tour-postcard.js:71:164: source-context: Unresolved scalar conversion
js/ui/tour-postcard.js:83:13: source-context: Unresolved scalar conversion
js/v2/street_events.js:119:60: source-context: Unresolved scalar conversion
js/v2/street_events.js:190:29: source-context: Unresolved scalar conversion
```

### dispatch / haiphong3d

Raw plan [dispatch-plan-haiphong3d.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/dispatch-plan-haiphong3d.json); SHA256 `1abda0580ebc0a5a9af3a52359a81a0d358ef5fb1b418eea7a58a22ca08a91ea`; commit `c189e81ceb28a6e4f6498526b72524ed6d7530d2`.

```text
js/cellsink.js:163:128: source-context: Unresolved signage callee binding
js/cellsink.js:163:134: source-context: Unresolved signage callee binding
js/cellsink.js:163:137: source-context: Unresolved signage callee binding
js/cellsink.js:164:57: source-context: Unresolved signage callee binding
js/cellsink.js:164:63: source-context: Unresolved signage callee binding
js/cellsink.js:164:85: source-context: Unresolved signage callee binding
js/facade_atlas.js:1207:26: source-context: Unresolved member t
js/facade_atlas.js:1207:26: source-context: Unresolved member t
js/facade_atlas.js:417:16: source-context: Unresolved member t
js/facade_atlas.js:417:64: source-context: Unresolved member t
js/interior/special/chosat.js:118:151: source-context: Non-string sign input
js/interior/special/kit.js:80:42: source-context: Unresolved binding line
js/interior/special/nhahat.js:45:88: source-context: Non-string sign input
js/interior/special/nhahat.js:84:102: source-context: Non-string sign input
js/interior/special/nhahat.js:84:37: source-context: Branch-dependent sign text
js/interior/special/nhahat.js:84:72: source-context: Non-string sign input
js/interior/special/nhahat.js:84:86: source-context: Branch-dependent sign text
js/jobs4/port/pilot.js:215:82: source-context: Unresolved scalar conversion
js/jobs4/port/pilot.js:289:84: source-context: Unresolved scalar conversion
js/jobs4/port/pilot_props.js:223:163: source-context: Branch-dependent sign text
js/jobs4/port/pilot_props.js:223:244: source-context: Branch-dependent sign text
js/jobs4/transport/route_sheet.js:42:247: source-context: Unresolved scalar conversion
js/life2.js:52:295: source-context: Unresolved scalar conversion
js/lm/buudien.js:93:52: source-context: Unresolved binding ch
js/lm/buudien.js:94:41: source-context: Unresolved binding ch
js/lm/bvviettiep.js:118:309: source-context: Unsupported call in text flow
js/lm/general_compound.js:158:69: source-context: Unresolved member text
js/lm/rap78.js:74:34: source-context: Non-string sign input
js/lm/rap78.js:76:40: source-context: Computed/spread/method object flow
js/lm/rap78.js:89:46: source-context: Non-string sign input
js/lm/school_kit.js:175:23: source-context: Unresolved member title
js/lm/school_kit.js:175:38: source-context: Non-string sign input
js/lm/ubnd.js:204:37: source-context: Non-string sign input
js/ui/tour-postcard.js:71:164: source-context: Unresolved scalar conversion
js/ui/tour-postcard.js:83:13: source-context: Unresolved scalar conversion
js/v2/street_events.js:119:60: source-context: Unresolved scalar conversion
js/v2/street_events.js:190:29: source-context: Unresolved scalar conversion
```

### candidate / phocang

Raw plan [candidate-plan-phocang.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/candidate-plan-phocang.json); SHA256 `f87795fd4c902621df6108cde02b0377b68bef166e51bf87e349735a8bc17662`; commit `HEAD` (resolved at capture: `09471debbae1ddbb98b89f0d2b9d472636066f33`).

```text
js/cellsink.js:163:128: source-context: Unresolved signage callee binding
js/cellsink.js:163:134: source-context: Unresolved signage callee binding
js/cellsink.js:163:137: source-context: Unresolved signage callee binding
js/cellsink.js:164:57: source-context: Unresolved signage callee binding
js/cellsink.js:164:63: source-context: Unresolved signage callee binding
js/cellsink.js:164:85: source-context: Unresolved signage callee binding
js/facade_atlas.js:1207:26: source-context: Unresolved member t
js/facade_atlas.js:1207:26: source-context: Unresolved member t
js/facade_atlas.js:417:16: source-context: Unresolved member t
js/facade_atlas.js:417:64: source-context: Unresolved member t
js/interior/special/chosat.js:118:151: source-context: Non-string sign input
js/interior/special/kit.js:80:42: source-context: Unresolved binding line
js/interior/special/nhahat.js:45:88: source-context: Non-string sign input
js/interior/special/nhahat.js:84:102: source-context: Non-string sign input
js/interior/special/nhahat.js:84:37: source-context: Branch-dependent sign text
js/interior/special/nhahat.js:84:72: source-context: Non-string sign input
js/interior/special/nhahat.js:84:86: source-context: Branch-dependent sign text
js/jobs4/transport/route_sheet.js:42:247: source-context: Unresolved scalar conversion
js/life2.js:52:295: source-context: Unresolved scalar conversion
js/lm/buudien.js:93:52: source-context: Unresolved binding ch
js/lm/buudien.js:94:41: source-context: Unresolved binding ch
js/lm/bvviettiep.js:118:309: source-context: Unsupported call in text flow
js/lm/general_compound.js:158:69: source-context: Unresolved member text
js/lm/rap78.js:74:34: source-context: Non-string sign input
js/lm/rap78.js:76:40: source-context: Computed/spread/method object flow
js/lm/rap78.js:89:46: source-context: Non-string sign input
js/lm/school_kit.js:175:23: source-context: Unresolved member title
js/lm/school_kit.js:175:38: source-context: Non-string sign input
js/lm/ubnd.js:204:37: source-context: Non-string sign input
js/ui/tour-postcard.js:71:164: source-context: Unresolved scalar conversion
js/ui/tour-postcard.js:83:13: source-context: Unresolved scalar conversion
js/v2/street_events.js:119:60: source-context: Unresolved scalar conversion
js/v2/street_events.js:190:29: source-context: Unresolved scalar conversion
```

### candidate / haiphong3d

Raw plan [candidate-plan-haiphong3d.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/candidate-plan-haiphong3d.json); SHA256 `9f214f9842cc90148f12c5f45899fb63c6a2a9e4641dbc966fd954c849896602`; commit `HEAD` (resolved at capture: `09471debbae1ddbb98b89f0d2b9d472636066f33`).

```text
js/cellsink.js:163:128: source-context: Unresolved signage callee binding
js/cellsink.js:163:134: source-context: Unresolved signage callee binding
js/cellsink.js:163:137: source-context: Unresolved signage callee binding
js/cellsink.js:164:57: source-context: Unresolved signage callee binding
js/cellsink.js:164:63: source-context: Unresolved signage callee binding
js/cellsink.js:164:85: source-context: Unresolved signage callee binding
js/facade_atlas.js:1207:26: source-context: Unresolved member t
js/facade_atlas.js:1207:26: source-context: Unresolved member t
js/facade_atlas.js:417:16: source-context: Unresolved member t
js/facade_atlas.js:417:64: source-context: Unresolved member t
js/interior/special/chosat.js:118:151: source-context: Non-string sign input
js/interior/special/kit.js:80:42: source-context: Unresolved binding line
js/interior/special/nhahat.js:45:88: source-context: Non-string sign input
js/interior/special/nhahat.js:84:102: source-context: Non-string sign input
js/interior/special/nhahat.js:84:37: source-context: Branch-dependent sign text
js/interior/special/nhahat.js:84:72: source-context: Non-string sign input
js/interior/special/nhahat.js:84:86: source-context: Branch-dependent sign text
js/jobs4/transport/route_sheet.js:42:247: source-context: Unresolved scalar conversion
js/life2.js:52:295: source-context: Unresolved scalar conversion
js/lm/buudien.js:93:52: source-context: Unresolved binding ch
js/lm/buudien.js:94:41: source-context: Unresolved binding ch
js/lm/bvviettiep.js:118:309: source-context: Unsupported call in text flow
js/lm/general_compound.js:158:69: source-context: Unresolved member text
js/lm/rap78.js:74:34: source-context: Non-string sign input
js/lm/rap78.js:76:40: source-context: Computed/spread/method object flow
js/lm/rap78.js:89:46: source-context: Non-string sign input
js/lm/school_kit.js:175:23: source-context: Unresolved member title
js/lm/school_kit.js:175:38: source-context: Non-string sign input
js/lm/ubnd.js:204:37: source-context: Non-string sign input
js/ui/tour-postcard.js:71:164: source-context: Unresolved scalar conversion
js/ui/tour-postcard.js:83:13: source-context: Unresolved scalar conversion
js/v2/street_events.js:119:60: source-context: Unresolved scalar conversion
js/v2/street_events.js:190:29: source-context: Unresolved scalar conversion
```

### release / phocang

Raw plan [release-plan-phocang.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/release-plan-phocang.json); SHA256 `fb2cd02f09aeb03c9eea6e6393bcc5a13537ad645e15e6ec2dba5e2fd3d07d2b`; commit `0956365402e264cc4fbfb2e887f0d8210e2a7475`.

```text
js/cellsink.js:163:128: source-context: Unresolved signage callee binding
js/cellsink.js:163:134: source-context: Unresolved signage callee binding
js/cellsink.js:163:137: source-context: Unresolved signage callee binding
js/cellsink.js:164:57: source-context: Unresolved signage callee binding
js/cellsink.js:164:63: source-context: Unresolved signage callee binding
js/cellsink.js:164:85: source-context: Unresolved signage callee binding
js/facade_atlas.js:1207:26: source-context: Unresolved member t
js/facade_atlas.js:1207:26: source-context: Unresolved member t
js/facade_atlas.js:417:16: source-context: Unresolved member t
js/facade_atlas.js:417:64: source-context: Unresolved member t
js/interior/special/chosat.js:118:151: source-context: Non-string sign input
js/interior/special/kit.js:80:42: source-context: Unresolved binding line
js/interior/special/nhahat.js:45:88: source-context: Non-string sign input
js/interior/special/nhahat.js:84:102: source-context: Non-string sign input
js/interior/special/nhahat.js:84:37: source-context: Branch-dependent sign text
js/interior/special/nhahat.js:84:72: source-context: Non-string sign input
js/interior/special/nhahat.js:84:86: source-context: Branch-dependent sign text
js/jobs4/transport/route_sheet.js:42:247: source-context: Unresolved scalar conversion
js/life2.js:52:295: source-context: Unresolved scalar conversion
js/lm/buudien.js:93:52: source-context: Unresolved binding ch
js/lm/buudien.js:94:41: source-context: Unresolved binding ch
js/lm/bvviettiep.js:118:309: source-context: Unsupported call in text flow
js/lm/general_compound.js:158:69: source-context: Unresolved member text
js/lm/rap78.js:74:34: source-context: Non-string sign input
js/lm/rap78.js:76:40: source-context: Computed/spread/method object flow
js/lm/rap78.js:89:46: source-context: Non-string sign input
js/lm/school_kit.js:175:23: source-context: Unresolved member title
js/lm/school_kit.js:175:38: source-context: Non-string sign input
js/lm/ubnd.js:204:37: source-context: Non-string sign input
js/ui/tour-postcard.js:71:164: source-context: Unresolved scalar conversion
js/ui/tour-postcard.js:83:13: source-context: Unresolved scalar conversion
js/v2/street_events.js:119:60: source-context: Unresolved scalar conversion
js/v2/street_events.js:190:29: source-context: Unresolved scalar conversion
```

### release / haiphong3d

Raw plan [release-plan-haiphong3d.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/release-plan-haiphong3d.json); SHA256 `78b7251ea0f44bfe4a04227f00e6cc75a657ecf715a92829a98357f36f4c725a`; commit `0956365402e264cc4fbfb2e887f0d8210e2a7475`.

```text
js/cellsink.js:163:128: source-context: Unresolved signage callee binding
js/cellsink.js:163:134: source-context: Unresolved signage callee binding
js/cellsink.js:163:137: source-context: Unresolved signage callee binding
js/cellsink.js:164:57: source-context: Unresolved signage callee binding
js/cellsink.js:164:63: source-context: Unresolved signage callee binding
js/cellsink.js:164:85: source-context: Unresolved signage callee binding
js/facade_atlas.js:1207:26: source-context: Unresolved member t
js/facade_atlas.js:1207:26: source-context: Unresolved member t
js/facade_atlas.js:417:16: source-context: Unresolved member t
js/facade_atlas.js:417:64: source-context: Unresolved member t
js/interior/special/chosat.js:118:151: source-context: Non-string sign input
js/interior/special/kit.js:80:42: source-context: Unresolved binding line
js/interior/special/nhahat.js:45:88: source-context: Non-string sign input
js/interior/special/nhahat.js:84:102: source-context: Non-string sign input
js/interior/special/nhahat.js:84:37: source-context: Branch-dependent sign text
js/interior/special/nhahat.js:84:72: source-context: Non-string sign input
js/interior/special/nhahat.js:84:86: source-context: Branch-dependent sign text
js/jobs4/transport/route_sheet.js:42:247: source-context: Unresolved scalar conversion
js/life2.js:52:295: source-context: Unresolved scalar conversion
js/lm/buudien.js:93:52: source-context: Unresolved binding ch
js/lm/buudien.js:94:41: source-context: Unresolved binding ch
js/lm/bvviettiep.js:118:309: source-context: Unsupported call in text flow
js/lm/general_compound.js:158:69: source-context: Unresolved member text
js/lm/rap78.js:74:34: source-context: Non-string sign input
js/lm/rap78.js:76:40: source-context: Computed/spread/method object flow
js/lm/rap78.js:89:46: source-context: Non-string sign input
js/lm/school_kit.js:175:23: source-context: Unresolved member title
js/lm/school_kit.js:175:38: source-context: Non-string sign input
js/lm/ubnd.js:204:37: source-context: Non-string sign input
js/ui/tour-postcard.js:71:164: source-context: Unresolved scalar conversion
js/ui/tour-postcard.js:83:13: source-context: Unresolved scalar conversion
js/v2/street_events.js:119:60: source-context: Unresolved scalar conversion
js/v2/street_events.js:190:29: source-context: Unresolved scalar conversion
```

Full frozen dispatch source expressions/spans/occurrences: [dispatch-source.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/dispatch-source.json). The committed whole-family regression freezes this complete multiset, rejects added/removed/changed/duplicate rows, and restoring EACH owned painter/forwarder expression fails.

## Registration, brand and i18n

```json
[
  {
    "owner": "js/jobs4/port/pilot.js",
    "span": {
      "start": 15582,
      "end": 15609,
      "line": 219,
      "column": 122
    },
    "fingerprint": "5f6cac4fdd15b652abd69e3d07b39ad3eeebd744de135ecb85374e3eb12405d0",
    "fingerprintRule": "registered-content (evidence identity, not a finding)",
    "occurrence": 1,
    "table": "content/v2/ui/nametags.json",
    "key": [
      "disc"
    ],
    "vi": "{d}",
    "en": "{d}",
    "existingLanguageNeutralTemplate": true,
    "callsite": "drawUiText map buoy via uiFormat({d:b.number}); forwarded drawMap(s)"
  },
  {
    "owner": "js/jobs4/port/pilot_props.js",
    "span": {
      "start": 17268,
      "end": 17295,
      "line": 228,
      "column": 110
    },
    "fingerprint": "f15b008119ed6786eb63384b6413573cda2c67eef87222688ed82677050ebdd4",
    "fingerprintRule": "registered-content (evidence identity, not a finding)",
    "occurrence": 1,
    "table": "content/v2/ui/nametags.json",
    "key": [
      "disc"
    ],
    "vi": "{d}",
    "en": "{d}",
    "existingLanguageNeutralTemplate": true,
    "callsite": "drawUiText numeric stroke via uiFormat({d:p.number})"
  },
  {
    "owner": "js/jobs4/port/pilot_props.js",
    "span": {
      "start": 17480,
      "end": 17507,
      "line": 230,
      "column": 108
    },
    "fingerprint": "93da919aa204162be66db3edf0b88d0cc47380cc2f6ac46f89fca1b6f76060c9",
    "fingerprintRule": "registered-content (evidence identity, not a finding)",
    "occurrence": 2,
    "table": "content/v2/ui/nametags.json",
    "key": [
      "disc"
    ],
    "vi": "{d}",
    "en": "{d}",
    "existingLanguageNeutralTemplate": true,
    "callsite": "drawUiText numeric fill via uiFormat({d:p.number})"
  },
  {
    "owner": "js/shared/v2/jobs/service/fishing.js",
    "span": {
      "start": 833,
      "end": 882,
      "line": 13,
      "column": 67
    },
    "fingerprint": "bf6cae41957e8e102affd216b1fc0dbc869fa9db51304652ee2f518700e631fb",
    "fingerprintRule": "registered-content (evidence identity, not a finding)",
    "occurrence": 1,
    "table": "content/v2/jobs_service.json",
    "key": [
      "props",
      "wooden_river_boat"
    ],
    "vi": "thuyền gỗ",
    "en": "wooden river boat",
    "callsite": "fishingPropText(id,lang), canonical table registered at import/consumption"
  }
]
```

The existing nametags `disc` leaf is the unchanged language-neutral `{d}` template; its effective vi/en values and placeholders are identical. The new service leaf has nonblank paired vi/en in the canonical JSON. No duplicate JS display label, sibling table/API import, debt exemption, or baseline allowance was added.

The ENTIRE jobs_service.json and nametags.json tables are explicitly scanned with scanContentJson and scanContentPairs, independently of registration discovery. ci_brand_grep exits 0 with no hits or stale allowances. Every changed/new JS file is scanned; the existing g6a "Bamboo Airways" negative-control hit remains exactly as on BASE, with zero new hits and zero production hits. Unregistered-table, forged-table and missing-language mutations are rejected. Evidence: [explicit-brand-content.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/explicit-brand-content.json), [brand.log](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/brand.log).

```json
{
  "jsAdded": [],
  "jsRemoved": [],
  "ownerDelta": [],
  "jsBaseTotal": 9050,
  "jsCandidateTotal": 9050,
  "contentByteIdenticalInventory": true,
  "baseCI": true,
  "candidateCI": true
}
```

BASE and candidate JS/content CI commands each exit 0. Added/removed JS finding fingerprints and owner deltas are empty. All baselines, content allowances, checker/UI/manifest sources, sensitive-site tests and historic NX128 fixtures are byte-identical to dispatch; raw hashes: [protected-hashes.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/protected-hashes.json).

## Test oracles updated

The owner’s 14/11 TEST ORACLES OUTSIDE WRITE_SET exception authorizes minimal assertions that pin exactly the old behavior mandated by this task. No test was deleted and unrelated negative controls remain intact. The exact owner decisions are Task 2, "rename runtime props/river_boat_ghe and all live service references to wooden_river_boat", and Task 5, "Register the canonical content/v2/jobs_service.json via contentTable at its fishing.js import/consumption site".

| File:line | Before → after | Cited decision |
|---|---|---|
| tests/i18n/nx128_jobs_service_en.test.mjs:12,31,69,74 (BASE:11,56,61) | Historical boat pointer/pair and whole expected snapshots → in-memory copies with only approved output ID/ref/pair/two colors projected. Historical fixtures and source pointers untouched; all non-target comparisons retained. | Task 2/3, approved output rename and exact color projection. |
| tests/v2/contracts.test.mjs:63,67 (BASE:50) | purity.ok=true, no diagnostics → exact list of only three diagnostics/chains from required JSON/UiText import; purity.ok=false. | Task 5 mandates canonical contentTable registration at fishing import/consumption. |
| tests/v2/nx12_purity.test.mjs:275 (BASE:262) | accepted(checkPurity(...)) → exact complete {ok:false, violations:[three diagnostics]} plus all existing read-coverage/negative controls. | Same Task 5 requirement; checker remains read-only. |
| tests/v2/nx02_service_records.test.mjs:356 | Immutable wrapper fixture expected literal old id/ref → JSON reviver projects only exact id/ref field values; complete returns/store/payment/events/reloads assertion unchanged. Full independent old assertion diff is exactly 13 IDs + 13 refs. | Task 2 mandates all live boat references renamed. |

The purity diagnostics are openly retained: fishing.js:9:1 dependency-boundary for `../../../../../content/v2/jobs_service.json`; ui_text.js:193:21 ambient-reference `Intl` and `Intl.Segmenter`. The conservative checker follows shared registration writers into uiWrap, although the required contentTable/contentText execution path does not call that ambient API. Complete diagnostic chains are pinned in both tests, not suppressed in checker logic. Independent real-import VM succeeds with Intl/clock/RNG/fetch/DOM unavailable. Original BASE purity tests and candidate purity tests both pass 135/135.

NX02 full old-oracle before/after field diff: [nx02-approved-oracle-diff.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/nx02-approved-oracle-diff.json).

## Incidental

tests/e10_hermetic_census.test.mjs adds two registry rows for the new immutable-Git regression inputs and removes two blank lines to retain original assertion coordinates. This is four changed lines total, within the owner’s ≤10-line incidental census allowance; no census assertion logic changes. Two dispatch-existing misses (gfx_gfx2fixa_draw host-path data and nqo/nqocq3_quality pinned input) remain visible and reproduce on BASE.

## Required tests, selector and BASE replays

Required five-file focused gate: 109/109 pass, 0 skipped. Same final test set over BASE production: 95 pass / 14 expected new-behavior failures. New regression plain node --test: 9/9 pass; register-preloaded run also passes. Purity pair: 135/135 pass. NX02 supplemental whole-file check: 34/34 pass after the approved oracle projection.

Every command is wrapped by E/run.py using timeout -k 5s; command/limit/cwd/exit/elapsed and complete output are in the paired .json/.log artifacts. Test_select commands use ≥5400 s as required by the Mac-wide slot rule. No full suite is run.

`SELECTOR_FULL_SKIPPED`: SENS1_preservation.json is consumed by 66 tests (>40), causing FULL promotion. Because the full suite is forbidden, the fallback reproduces ALL original reach/modes/name coverage, adds every required witness, applies loadDarwinTests/applyDarwinQuarantine with ORIGINAL changed files, then re-previews --files-from with full=false. The planned selection is 811/1822; the final graph coverage proof drops no selected file. This proves selection coverage, and does not claim that an interrupted execution completed every file.

Literal selector result:
```text
ABSENT — original selector timed out (exit 124)
```

Selector command: `timeout -k 5s 5400s node <MAC_ATTACH>/box-attach/primer/test_select.mjs --base c189e81ceb28a6e4f6498526b72524ed6d7530d2 --files-from /Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/selector-files.txt --run --no-cache --concurrency 2 --test-timeout 180000`. The Mac-wide slot wait/overflow is recorded and is not treated as a failure. Darwin quarantine: tests/fix2fu_watchdog.test.mjs (/proc watchdog), base/env; laptop CI reruns on Linux. Existing selected browser tests run as selected in headless mode.

Full selected-file and mode coverage: [selector-fallback.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/selector-fallback.json), [selector-final-coverage.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/selector-final-coverage.json). Literal full run: [selector-run.log](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/selector-run.log).

The original 5400-second selector process exited 124 during the server group and produced no final TEST_SELECT line. Its interruption is retained as an acceptance gap. Supplemental selection resumes all 124 whole server files from nx110_ownership onward; its graph adds 68 upstream/meta witnesses and remains full=false. The supplemental result is independent and does not replace the missing original result.
```json
{
  "started": true,
  "completed": true,
  "literal": "TEST_SELECT pass=2223 fail=47 files=191 ms=1494562 skip=12",
  "process": {
    "command": [
      "node",
      "/Users/macstudio/hp-world-work/macq/jobs/RGCLEAN3b/incoming/inputs/box-attach/primer/test_select.mjs",
      "--base",
      "c189e81ceb28a6e4f6498526b72524ed6d7530d2",
      "--files-from",
      "/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/selector-continuation-files.txt",
      "--run",
      "--no-cache",
      "--concurrency",
      "2",
      "--test-timeout",
      "180000"
    ],
    "timeoutS": 5400,
    "cwd": "/Users/macstudio/hp-world-work/macq/wt/RGCLEAN3b",
    "exit": 1,
    "elapsedS": 1496.403
  },
  "evidence": "selector-continuation-run.log"
}
```

Supplemental literal (when completed):
```text
TEST_SELECT pass=2223 fail=47 files=191 ms=1494562 skip=12
```

```json
[
  {
    "label": "root-failures",
    "normalizations": [
      "exact source checkout root prefixes (BASE is an E-only temporary checkout)",
      "owned test temporary directory suffixes",
      "reported durations",
      "Node PID prefixes"
    ],
    "candidateCases": 48,
    "baseCases": 48,
    "candidateFailures": 14,
    "baseFailures": 14,
    "identical": true,
    "additionalBaseOnlyFailures": [],
    "approvedProductionDeltasPreserved": [],
    "newCandidateFailureSkipTimeoutDifferences": [],
    "evidence": "root-failures-case-comparison.json"
  },
  {
    "label": "isolation",
    "normalizations": [
      "exact source checkout root prefixes (BASE is an E-only temporary checkout)",
      "owned test temporary directory suffixes",
      "reported durations",
      "Node PID prefixes"
    ],
    "candidateCases": 27,
    "baseCases": 27,
    "candidateFailures": 7,
    "baseFailures": 7,
    "identical": true,
    "additionalBaseOnlyFailures": [],
    "approvedProductionDeltasPreserved": [],
    "newCandidateFailureSkipTimeoutDifferences": [],
    "evidence": "isolation-case-comparison.json"
  },
  {
    "label": "i1e",
    "normalizations": [
      "exact source checkout root prefixes (BASE is an E-only temporary checkout)",
      "owned test temporary directory suffixes",
      "reported durations",
      "Node PID prefixes"
    ],
    "candidateCases": 11,
    "baseCases": 11,
    "candidateFailures": 1,
    "baseFailures": 1,
    "identical": true,
    "additionalBaseOnlyFailures": [],
    "approvedProductionDeltasPreserved": [],
    "newCandidateFailureSkipTimeoutDifferences": [],
    "evidence": "i1e-case-comparison.json"
  },
  {
    "label": "v2-rest-final",
    "normalizations": [
      "exact source checkout root prefixes (BASE is an E-only temporary checkout)",
      "owned test temporary directory suffixes",
      "reported durations and owner exit timestamps",
      "Node PID prefixes"
    ],
    "candidateCases": 102,
    "baseCases": 102,
    "candidateFailures": 55,
    "baseFailures": 55,
    "identical": true,
    "additionalBaseOnlyFailures": [],
    "approvedProductionDeltasPreserved": [],
    "newCandidateFailureSkipTimeoutDifferences": [],
    "evidence": "v2-rest-final-case-comparison.json"
  },
  {
    "label": "pages-final",
    "candidateSource": "pages-failures-candidate",
    "baseSource": "pages-retry-base",
    "normalizations": [
      "exact source checkout root prefixes (BASE is an E-only temporary checkout)",
      "owned test temporary directory suffixes",
      "reported durations and owner exit timestamps",
      "Node PID prefixes"
    ],
    "candidateCases": 4,
    "baseCases": 4,
    "candidateFailures": 1,
    "baseFailures": 2,
    "identical": false,
    "additionalBaseOnlyFailures": [
      {
        "file": "<CHECKOUT>/tests/pages/nx83_release_fixture_lifetime.test.mjs",
        "name": "NX83 interruption fails the owned child and reaps descendants before scratch deletion",
        "candidate": "PASS",
        "base": {
          "name": "Error",
          "message": "test timed out after 180000ms",
          "code": "ERR_TEST_FAILURE",
          "failureType": "testTimeoutFailure",
          "cause": "test timed out after 180000ms"
        },
        "classification": "BASE-only failure; preserved without outcome normalization"
      }
    ],
    "approvedProductionDeltasPreserved": [],
    "newCandidateFailureSkipTimeoutDifferences": [],
    "evidence": "pages-final-case-comparison.json"
  },
  {
    "label": "skips-register",
    "normalizations": [
      "exact source checkout root prefixes (BASE is an E-only temporary checkout)",
      "owned test temporary directory suffixes",
      "reported durations and owner exit timestamps",
      "Node PID prefixes"
    ],
    "candidateCases": 53,
    "baseCases": 53,
    "candidateFailures": 0,
    "baseFailures": 0,
    "identical": true,
    "additionalBaseOnlyFailures": [],
    "approvedProductionDeltasPreserved": [],
    "newCandidateFailureSkipTimeoutDifferences": [],
    "evidence": "skips-register-case-comparison.json"
  },
  {
    "label": "skips-plain",
    "normalizations": [
      "exact source checkout root prefixes (BASE is an E-only temporary checkout)",
      "owned test temporary directory suffixes",
      "reported durations and owner exit timestamps",
      "Node PID prefixes"
    ],
    "candidateCases": 1,
    "baseCases": 1,
    "candidateFailures": 0,
    "baseFailures": 0,
    "identical": true,
    "additionalBaseOnlyFailures": [],
    "approvedProductionDeltasPreserved": [],
    "newCandidateFailureSkipTimeoutDifferences": [],
    "evidence": "skips-plain-case-comparison.json"
  },
  {
    "label": "skips-other",
    "candidateSource": "skips-other-candidate",
    "baseSource": "skips-other-base",
    "normalizations": [
      "exact source checkout root prefixes (BASE is an E-only temporary checkout)",
      "owned test temporary directory suffixes",
      "reported durations and owner exit timestamps",
      "Node PID prefixes"
    ],
    "candidateCases": 79,
    "baseCases": 79,
    "candidateFailures": 0,
    "baseFailures": 0,
    "identical": true,
    "additionalBaseOnlyFailures": [],
    "approvedProductionDeltasPreserved": [],
    "newCandidateFailureSkipTimeoutDifferences": [],
    "evidence": "skips-other-case-comparison.json"
  },
  {
    "label": "server-i1a",
    "candidateSource": "server-i1a-candidate",
    "baseSource": "server-i1a-base",
    "normalizations": [
      "exact source checkout root prefixes (BASE is an E-only temporary checkout)",
      "owned test temporary directory suffixes",
      "reported durations and owner exit timestamps",
      "Node PID prefixes"
    ],
    "candidateCases": 7,
    "baseCases": 7,
    "candidateFailures": 1,
    "baseFailures": 1,
    "identical": true,
    "additionalBaseOnlyFailures": [],
    "approvedProductionDeltasPreserved": [],
    "newCandidateFailureSkipTimeoutDifferences": [],
    "evidence": "server-i1a-case-comparison.json"
  },
  {
    "label": "server-rest",
    "candidateSource": "server-rest-candidate",
    "baseSource": "server-rest-base",
    "normalizations": [
      "exact source checkout root prefixes (BASE is an E-only temporary checkout)",
      "owned test temporary directory suffixes",
      "reported durations and owner exit timestamps",
      "Node PID prefixes and /proc/self/task/<PID>/children"
    ],
    "candidateCases": 8,
    "baseCases": 8,
    "candidateFailures": 1,
    "baseFailures": 1,
    "identical": true,
    "additionalBaseOnlyFailures": [],
    "approvedProductionDeltasPreserved": [],
    "newCandidateFailureSkipTimeoutDifferences": [],
    "evidence": "server-rest-case-comparison.json"
  },
  {
    "label": "pages-other-rest",
    "candidateSource": "pages-other-rest-candidate",
    "baseSource": "pages-other-rest-base",
    "normalizations": [
      "exact source checkout root prefixes (BASE is an E-only temporary checkout)",
      "owned test temporary directory suffixes",
      "reported durations, semaphore wait/held durations and owner/semaphore timestamps",
      "Node PID prefixes and /proc/self/task/<PID>/children"
    ],
    "candidateCases": 68,
    "baseCases": 68,
    "candidateFailures": 5,
    "baseFailures": 5,
    "identical": false,
    "additionalBaseOnlyFailures": [],
    "approvedProductionDeltasPreserved": [
      {
        "file": "<CHECKOUT>/tests/pages/build_pages.test.mjs",
        "name": "deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản",
        "rawComparisonIdentical": false,
        "productionDelta": "exact four Task 1 diagnostic removals; all other values and full outcome inventory unchanged",
        "witness": "pages-other-rest-approved-delta.json",
        "changes": [
          {
            "path": "case/0/error/message",
            "type": "failure-message",
            "removed": [
              "js/jobs4/port/pilot.js:215:82: source-context: Unresolved scalar conversion",
              "js/jobs4/port/pilot.js:289:84: source-context: Unresolved scalar conversion",
              "js/jobs4/port/pilot_props.js:223:163: source-context: Branch-dependent sign text",
              "js/jobs4/port/pilot_props.js:223:244: source-context: Branch-dependent sign text"
            ],
            "added": []
          },
          {
            "path": "case/0/error/cause/message",
            "type": "failure-message",
            "removed": [
              "js/jobs4/port/pilot.js:215:82: source-context: Unresolved scalar conversion",
              "js/jobs4/port/pilot.js:289:84: source-context: Unresolved scalar conversion",
              "js/jobs4/port/pilot_props.js:223:163: source-context: Branch-dependent sign text",
              "js/jobs4/port/pilot_props.js:223:244: source-context: Branch-dependent sign text"
            ],
            "added": []
          }
        ]
      },
      {
        "file": "<CHECKOUT>/tests/pages/build_pages.test.mjs",
        "name": "kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD",
        "rawComparisonIdentical": false,
        "productionDelta": "exact four Task 1 diagnostic removals; all other values and full outcome inventory unchanged",
        "witness": "pages-other-rest-approved-delta.json",
        "changes": [
          {
            "path": "case/0/error/message",
            "type": "failure-message",
            "removed": [
              "js/jobs4/port/pilot.js:215:82: source-context: Unresolved scalar conversion",
              "js/jobs4/port/pilot.js:289:84: source-context: Unresolved scalar conversion",
              "js/jobs4/port/pilot_props.js:223:163: source-context: Branch-dependent sign text",
              "js/jobs4/port/pilot_props.js:223:244: source-context: Branch-dependent sign text"
            ],
            "added": []
          },
          {
            "path": "case/0/error/cause/message",
            "type": "failure-message",
            "removed": [
              "js/jobs4/port/pilot.js:215:82: source-context: Unresolved scalar conversion",
              "js/jobs4/port/pilot.js:289:84: source-context: Unresolved scalar conversion",
              "js/jobs4/port/pilot_props.js:223:163: source-context: Branch-dependent sign text",
              "js/jobs4/port/pilot_props.js:223:244: source-context: Branch-dependent sign text"
            ],
            "added": []
          },
          {
            "path": "case/0/error/cause/actual",
            "type": "actual-array",
            "removed": [
              "js/jobs4/port/pilot.js:215:82: source-context: Unresolved scalar conversion",
              "js/jobs4/port/pilot.js:289:84: source-context: Unresolved scalar conversion",
              "js/jobs4/port/pilot_props.js:223:163: source-context: Branch-dependent sign text",
              "js/jobs4/port/pilot_props.js:223:244: source-context: Branch-dependent sign text"
            ],
            "added": []
          }
        ]
      },
      {
        "file": "<CHECKOUT>/tests/pages/glb_parts.test.mjs",
        "name": "kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB",
        "rawComparisonIdentical": false,
        "productionDelta": "exact four Task 1 diagnostic removals; all other values and full outcome inventory unchanged",
        "witness": "pages-other-rest-approved-delta.json",
        "changes": [
          {
            "path": "case/0/error/message",
            "type": "failure-message",
            "removed": [
              "js/jobs4/port/pilot.js:215:82: source-context: Unresolved scalar conversion",
              "js/jobs4/port/pilot.js:289:84: source-context: Unresolved scalar conversion",
              "js/jobs4/port/pilot_props.js:223:163: source-context: Branch-dependent sign text",
              "js/jobs4/port/pilot_props.js:223:244: source-context: Branch-dependent sign text"
            ],
            "added": []
          },
          {
            "path": "case/0/error/cause/message",
            "type": "failure-message",
            "removed": [
              "js/jobs4/port/pilot.js:215:82: source-context: Unresolved scalar conversion",
              "js/jobs4/port/pilot.js:289:84: source-context: Unresolved scalar conversion",
              "js/jobs4/port/pilot_props.js:223:163: source-context: Branch-dependent sign text",
              "js/jobs4/port/pilot_props.js:223:244: source-context: Branch-dependent sign text"
            ],
            "added": []
          },
          {
            "path": "case/0/error/cause/actual",
            "type": "actual-array",
            "removed": [
              "js/jobs4/port/pilot.js:215:82: source-context: Unresolved scalar conversion",
              "js/jobs4/port/pilot.js:289:84: source-context: Unresolved scalar conversion",
              "js/jobs4/port/pilot_props.js:223:163: source-context: Branch-dependent sign text",
              "js/jobs4/port/pilot_props.js:223:244: source-context: Branch-dependent sign text"
            ],
            "added": []
          }
        ]
      }
    ],
    "newCandidateFailureSkipTimeoutDifferences": [],
    "evidence": "pages-other-rest-case-comparison.json"
  },
  {
    "label": "server-nx140",
    "candidateSource": "server-nx140-candidate",
    "baseSource": "server-nx140-base",
    "normalizations": [
      "exact source checkout root prefixes (BASE is an E-only temporary checkout)",
      "owned test temporary directory suffixes",
      "reported durations, semaphore wait/held durations and owner/semaphore timestamps",
      "Node PID prefixes and /proc/self/task/<PID>/children"
    ],
    "candidateCases": 3,
    "baseCases": 3,
    "candidateFailures": 3,
    "baseFailures": 3,
    "identical": true,
    "additionalBaseOnlyFailures": [],
    "approvedProductionDeltasPreserved": [],
    "newCandidateFailureSkipTimeoutDifferences": [],
    "evidence": "server-nx140-case-comparison.json"
  },
  {
    "label": "server-skips",
    "candidateSource": "server-skips-candidate",
    "baseSource": "server-skips-base",
    "normalizations": [
      "exact source checkout root prefixes (BASE is an E-only temporary checkout)",
      "owned test temporary directory suffixes",
      "reported durations, semaphore wait/held durations and owner/semaphore timestamps",
      "Node PID prefixes and /proc/self/task/<PID>/children"
    ],
    "candidateCases": 14,
    "baseCases": 14,
    "candidateFailures": 0,
    "baseFailures": 0,
    "identical": true,
    "additionalBaseOnlyFailures": [],
    "approvedProductionDeltasPreserved": [],
    "newCandidateFailureSkipTimeoutDifferences": [],
    "evidence": "server-skips-case-comparison.json"
  }
]
```

Complete failed CASES are replayed on pinned BASE with identical loaders/resources and ≤1200 s bounds, comparing assertion names, errors, actual/expected values and skip/todo inventory. Only timing (including owner-exit timestamps), owned temporary suffixes, Node PID prefixes and the exact E-only BASE checkout prefix are normalized. No filename, early-assertion, cache-key, source-coordinate, semantic value, or RNG waiver. The additional NX02 oracle repair is separately evidenced, not called base/env. All four publication cases are retained in pages-final-case-comparison.json: the candidate’s original-consumer timeout exactly reproduces on BASE; the interruption case passes on candidate while BASE alone times out, including its repeat. That additional BASE-only timeout is preserved without normalizing pass/fail outcomes (pages-zero-new-delta.json).

The final additional four-file replay covers all 68 cases in build_pages, glb_parts, rg4c_effect_word and tsport_test_select, with five failures on both sides. The two TSPORT failures match after timing/PID normalization. RG4c passes on both repeated whole-file runs. Three publication failure payloads remain nonidentical: each loses exactly the four approved pilot diagnostics, and nothing else. The original expected=[] or status2 assertions still fail on the unrelated remaining errors on both trees. Complete messages, actual/expected, operators, coordinates and outcomes are retained; an independent recursive delta control verifies every changed field and the full outcome/skip/timeout inventory (pages-other-rest-approved-delta.json). These are documented intended production deltas, not an assertion-identity or base/env claim.

The three NX140 server failures are replayed as a whole file on both trees: three cases and three identical assertion failures each. The valid-sequence case fails child-rss-ceiling/resource-baseline on native arm64 Node24; the two injected-fault cases fail the same minimizedReplay.verified assertion. No server or fuzzer source is changed. Raw error/actual/expected comparison: server-nx140-case-comparison.json. This is a reproduced BASE/environment limitation, not an owned regression.

An initial BASE replay lacked the worktree’s existing server/QA dependency links; the final paired replay uses symlinks through this worktree to the identical preinstalled dependencies, with no install. Any superseded comparison remains saved. Shared-host load caused one earlier /bin/ps timeout; final paired results and every remaining gap are reported below.

I1e’s existing Linux-only descendant supervisor left interval workers alive on Mac after assertions. Only explicitly identified descendants of this session’s shell were signaled after fresh PID start-time, ancestry and cwd checks, leaf first. Evidence: [i1e-owned-process-dry-run.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/i1e-owned-process-dry-run.json), [i1e-owned-signals.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/i1e-owned-signals.json). No shared process/port/name cleanup, SIGKILL fallback, or foreign temp deletion. Both BASE/candidate runs completed and their cases match. A second selector invocation needed the same leaf-first cleanup; its fresh PID/start/ancestry/cwd verification is retained in continuation-owned-descendants.json, continuation-owned-ancestry.json and continuation-owned-signals.json.

## Diagnostics, pins, scope and limitations

waterbfs exits 0. diag uses an owned ephemeral 127.0.0.1 port and the unchanged tool with --software --quality lite; tier 1, SwiftShader software renderer, 0 JS errors on the supported saved-muted preference path (hpReady 15963 ms, start 35057 ms). This is a software boot check, with no GPU/performance claim. The default-audio attempt exits 1 from two 404s for unattached immutable audio; it is retained in evidence. The muted rerun supplies only the existing saved preference in an E-only preload and has zero missing requests. The same saved-muted BASE boot also exits 0 with zero JS errors (diag-base-muted.log); shared-host timings differ and are not a performance comparison. BASE also exits 1 with two missing ambience requests; weather selected rain on BASE and street on candidate, so exact request paths differ and are recorded without normalization in diag-audio-base-comparison.json. No production code/tool change masks the missing audio. One pre-existing traffic parkHit is diagnostic output and remains outside this slice.

All changed-source hash references were searched; only unchanged historical reports retain the old digests (changed-source-pin-search.log). Canonical generated source pins are compared with raw binary bytes. No new stale pin is introduced. The two pre-existing original authoring hashes (mapdata/fish_spots) remain provenance; pinned inputs are verified from the original commit rather than silently refreshed to current authoring. Evidence: [source-pin-delta.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/source-pin-delta.json).

Syntax, git diff --check/stat/name-only, untracked scope, protected raw-byte hashes, all required contracts and Provides are checked by final audit. Only WRITE_SET files, the four specifically authorized oracle files and the four-line census incidental differ. No flag, asset/audio, manifest, helper, checker, facade/RING/AO/GSAMP/traffic, generated map/building/herokit data, other baseline or KNOWLEDGE change.

Changed source inventory (SHA256 of actual bytes):

| Path | SHA256 |
|---|---|
| content/v2/jobs_service.json | `40ab8df28f5083be4d3945c61c7ded5d149d133d1a389325d5c26b20a34e2de1` |
| js/jobs4/port/pilot.js | `9ab698d050ee4ac7a533e4633110f835e9226ee3f912d944c5c24b0dced5ddbe` |
| js/jobs4/port/pilot_props.js | `9648e9ce7c6e7859e3252cef845df4d28566d40a026bbd37f269fd670d0a5993` |
| js/shared/v2/jobs/service/design.js | `0eb48fc716bbf852308dfbe2b56708a5cf0c4d59555a405c0d33e7441d741f7c` |
| js/shared/v2/jobs/service/fishing.js | `cc9de8cedd358ffe6380c72620358c7cecf4a2fffb2ed3fa219dcc75408a0329` |
| tests/e10_hermetic_census.test.mjs | `fed3adeb40e1b9c88368f136217307f5732120f776634349b478d385342008fc` |
| tests/fixtures/SENS1_preservation.json | `add013ac8da1c82eb0336ced62cf438501710f05567996c006ec7b22bc8496b4` |
| tests/i18n/nx128_jobs_service_en.test.mjs | `bad4f949f6dc59a28b7d2bad79ddb3968a7aba0004489799fc4f4933c0fa9e77` |
| tests/pages/rgclean3b_slice.test.mjs | `2883ab7d7b2b84c6890f7be730e24299f09207842a03ca1243051de6dd7468b4` |
| tests/v2/contracts.test.mjs | `64cf5697e02d521a607b29df42c298617c3c37a50927b92da1cf9a3a93580df5` |
| tests/v2/g6a_design.test.mjs | `e9cf217b20aace09144a88974652f9df4f9089cbf6b38a7837f7d2f0bf7be8c5` |
| tests/v2/g6e_rules.test.mjs | `fc0a6aa1bb9e91b0f8cb8df1b4875cc6f2566a14c70bf6eaf88b3b73906ec9d3` |
| tests/v2/nx02_service_records.test.mjs | `fa156a6c92ca63b6e1fc0703a16ccd6f5f0d03c036551320d6a3560d4988a1de` |
| tests/v2/nx12_purity.test.mjs | `45761e81d71c870e990c06058db71afb86cce9545526835d6d51dca94ea7df9c` |
| tools/v2/gen_g6_design.mjs | `d975fa1cb730d9d5d72857343b71ed5966579bf0b87ad9a6cf2ef9d96dc4e21e` |

Full scope/pins/audit: [scope-final.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/scope-final.json), [protected-hashes.json](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/protected-hashes.json), [final-audit-final.log](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/evidence/final-audit-final.log). The report copy in E is byte-identical to docs/RGCLEAN3b_REPORT.md.

## Gaps and lessons

- Required original 811-file selector timed out after 5400s (exit 124); no final TEST_SELECT line.

Lessons: project immutable inputs before applying a wording-only rename; verify generation against all outputs, not only the renamed table. Content registration is part of the rule graph and may require tightly scoped historical-oracle updates plus a real-import ambient-free VM check. Painter parity must include real material cache keys, pools and release payloads, with no normalization of semantic state.

## MERGE_ADVICE

Hold merge: the implementation and focused regression pass, but the unresolved acceptance gaps above prevent GO. Do not merge E-only RELEASE commits/repositories or enable their flags. Keep Linux CI replays for the documented base/env cases. No KNOWLEDGE append in this parallel slice. Acceptance-by-acceptance commands, exit codes and evidence are recorded in /Users/macstudio/hp-world-work/jobs-out/RGCLEAN3b/self_review.md.

STATUS: NO-GO: Required original 811-file selector timed out after 5400s (exit 124); no final TEST_SELECT line.
